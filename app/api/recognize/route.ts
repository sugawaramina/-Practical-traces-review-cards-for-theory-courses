import { NextResponse } from 'next/server';
import type { CircuitNet } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 30;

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
  notes: '演示样例：未配置 GEMINI_API_KEY，返回固定的"反馈支路空白"网表。',
};

const PROMPT = `你是模电课程的手绘电路识别器。输入是一张学生手绘的电路照片，可能很潦草。

只输出一个 JSON 对象，不要 markdown 代码块，不要任何解释文字。字段：

{
  "components": [{"id": "R1", "type": "resistor|capacitor|inductor|opamp|vsource|ground", "value": "10k" 或 null, "role": "input|feedback|load|bias|core|unknown"}],
  "nodes": [{"id": "n_in", "label": "uI"}],
  "connections": [{"from": "n_in", "to": "R1.1"}],
  "opamp": {"id": "U1", "inverting": "n_minus", "noninverting": "gnd", "output": "n_out"} 或 null,
  "topology": {"hasOpamp": true, "inputSeries": ["resistor"], "feedback": ["capacitor"], "groundedNoninverting": true},
  "missing": ["feedback" | "ground" | "opamp" | "output"],
  "confidence": 0.0 到 1.0,
  "notes": "一句中文说明你看到什么、哪里不确定"
}

规则：
1. value 认不出就写 null，绝对不要编造数值。
2. 学生画到一半、那根线不存在时，把缺失部件写进 missing，不要替他把线补上。
3. 反馈支路（从输出绕回反相端的那条）为空或中断时，missing 里要包含 "feedback"，且 topology.feedback 为空数组。
4. topology 是给匹配用的结构摘要，必须和你给出的连线一致。
5. confidence 要诚实：潦草、光线差、笔迹遮挡，都要扣分。
6. 只描述电路，不要评价对错，不要给答案。`;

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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(DEMO_NET);
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const hintText = body.hint ? `\n\n学生在这张图旁边写了一句提示：「${body.hint}」` : '';

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: PROMPT + hintText },
              { inline_data: { mime_type: 'image/jpeg', data: body.imageBase64 } },
            ],
          },
        ],
        generationConfig: { temperature: 0.1, response_mime_type: 'application/json' },
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return NextResponse.json(
        { error: { code: 'MODEL_HTTP_' + res.status, message: detail.slice(0, 400) } },
        { status: 502 },
      );
    }

    const data = await res.json();
    const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return NextResponse.json({ error: { code: 'EMPTY_RESPONSE', message: '模型没有返回内容' } }, { status: 502 });
    }

    const parsed = extractJson(text) as CircuitNet;
    if (!parsed.topology || !Array.isArray(parsed.components)) {
      return NextResponse.json({ error: { code: 'BAD_SHAPE', message: '模型返回的结构不完整' } }, { status: 502 });
    }
    return NextResponse.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : '未知错误';
    return NextResponse.json({ error: { code: 'RECOGNIZE_FAILED', message } }, { status: 502 });
  }
}
