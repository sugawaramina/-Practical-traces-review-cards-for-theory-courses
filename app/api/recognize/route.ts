import { NextResponse } from 'next/server';
import type { CircuitNet } from '@/lib/types';
import { cacheKeyOf, readCache, writeCache } from '@/lib/recognize-cache';
import { RECOGNIZE_PROMPT } from '@/lib/prompt';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** 没配 key 时的演示样例：一个反馈支路空着的反相积分器 */
const DEMO_NET: CircuitNet = {
  components: [
    { id: 'R1', type: 'resistor', value: '10k', role: 'input' },
    { id: 'U1', type: 'opamp', value: null, role: 'core' },
  ],
  nodes: [
    { id: 'n_in', label: 'uI' },
    { id: 'n_minus', label: '反相输入端' },
    { id: 'n_out', label: 'uO' },
  ],
  connections: [
    { from: 'n_in', to: 'R1.1' },
    { from: 'R1.2', to: 'n_minus' },
    { from: 'n_minus', to: 'U1.inverting' },
    { from: 'U1.output', to: 'n_out' },
  ],
  opamp: { id: 'U1', inverting: 'n_minus', noninverting: 'gnd', output: 'n_out' },
  topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: [], groundedNoninverting: true },
  missing: ['feedback'],
  confidence: 0.3,
  notes: '演示样例：未配置 OPENAI_API_KEY，返回固定的"反馈支路空白"网表。',
};

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('模型返回里没有 JSON');
  return JSON.parse(trimmed.slice(start, end + 1));
}

export async function POST(req: Request) {
  let body: { imageBase64?: string; hint?: string; region?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'BAD_JSON', message: '请求体不是合法 JSON' } }, { status: 400 });
  }

  if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
    return NextResponse.json({ error: { code: 'NO_IMAGE', message: '缺少 imageBase64' } }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(DEMO_NET);
  }

  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai-next.com/v1').replace(/\/$/, '');
  const model = process.env.VISION_MODEL || 'gpt-4.1-mini';
  const hintText = body.hint ? `\n\n学生在这张图旁边写了一句提示：「${body.hint}」` : '';
  const cacheKey = cacheKeyOf(body.imageBase64, model);

  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 1200,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: RECOGNIZE_PROMPT + hintText },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${body.imageBase64}` } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      // 模型不可用时回落到本地缓存：同一张图成功识别过，就能继续演示
      const cached = readCache(cacheKey);
      if (cached) {
        return NextResponse.json({
          ...cached,
          notes: `${cached.notes ?? ''}（模型接口暂不可用，本结果来自本地缓存）`.trim(),
        });
      }
      return NextResponse.json(
        { error: { code: 'MODEL_HTTP_' + res.status, message: detail.slice(0, 400) } },
        { status: 502 },
      );
    }

    const data = await res.json();
    const text: string | undefined = data?.choices?.[0]?.message?.content;
    if (!text) {
      return NextResponse.json({ error: { code: 'EMPTY_RESPONSE', message: '模型没有返回内容' } }, { status: 502 });
    }

    const parsed = extractJson(text) as CircuitNet;
    if (!parsed.topology || !Array.isArray(parsed.components)) {
      return NextResponse.json({ error: { code: 'BAD_SHAPE', message: '模型返回的结构不完整' } }, { status: 502 });
    }

    // 兜底：模型说反馈没定，但 topology 里还写了反馈元件，以 missing 为准
    if (parsed.missing?.includes('feedback')) {
      parsed.topology.feedback = [];
    }
    writeCache(cacheKey, parsed);
    return NextResponse.json(parsed);
  } catch (err) {
    const cached = readCache(cacheKey);
    if (cached) {
      return NextResponse.json({
        ...cached,
        notes: `${cached.notes ?? ''}（模型接口暂不可用，本结果来自本地缓存）`.trim(),
      });
    }
    const message = err instanceof Error ? err.message : '未知错误';
    return NextResponse.json({ error: { code: 'RECOGNIZE_FAILED', message } }, { status: 502 });
  }
}
