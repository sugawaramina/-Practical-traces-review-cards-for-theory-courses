import { NextResponse } from 'next/server';
import type { CircuitNet } from '@/lib/types';
import { cacheKeyOf, readCache, writeCache } from '@/lib/recognize-cache';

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

const PROMPT = `你是模电课程的手绘电路识别器。输入是一张学生手绘的电路照片，可能潦草、有涂改。

只输出一个 JSON 对象，不要 markdown，不要解释。字段：
{"components":[{"id":"R1","type":"resistor|capacitor|inductor|opamp|vsource|ground","value":null,"role":"input|feedback|load|bias|core|unknown"}],
 "nodes":[{"id":"n_in","label":"uI"}],
 "connections":[{"from":"n_in","to":"R1.1"}],
 "opamp":{"id":"U1","inverting":"n_minus","noninverting":"gnd","output":"n_out"} 或 null,
 "topology":{"hasOpamp":true,"inputSeries":["resistor"],"feedback":["capacitor"],"groundedNoninverting":true},
 "missing":["feedback"|"ground"|"opamp"|"output"],
 "confidence":0.0,
 "notes":"一句中文"}

最重要的规则（必须遵守）：
1. 虚线、浅色笔、被方框/圈圈起来的元件，表示学生**还没决定**要不要接。一律视为**未连接**：不写进 connections，不写进 topology 对应数组，并在 missing 里记上它所在的位置（反馈位置→"feedback"），notes 写明"虚线/框内未确定"。
2. 画到一半、线没接上、留白的地方，同样进 missing，**绝对不要替学生把线补上**。
3. 认不出数值就写 null。绝对不编数值、不编元件。
4. topology 必须与你给出的 connections 一致：feedback 只填真正连通的反馈元件。
5. 只要有虚线、涂改、模糊、遮挡，confidence 不得超过 0.6。
6. 只描述电路，不评价对错，不给答案。
7. 如果照片过暗、过糊、离得太远，主要元件根本看不清，confidence 必须 ≤ 0.3，notes 第一句写「照片看不清，建议重拍」，**不要凭猜测把电路补全**。
8. **多路输入必须数清楚**：每一路从信号源串到反相端（或同相端）的元件，都要单独列进 components（role="input"），并按个数写进 inputSeries。四路输入各串一个电阻，就是 ["resistor","resistor","resistor","resistor"]，不能只写一个。
9. **输入支路和反馈支路不要搞混**：输入支路是从信号源接到运放输入端的那条；反馈支路是从输出接回输入端的那条。电容在输入端、电阻在反馈端，那就是微分电路，不要写成"输入电阻、反馈电容"。

示例 A（反馈处是虚线框，这是最重要的一种情况）：
学生在输出与反相端之间画了一个方框，框里并列写了 R 和 C，连线是虚线。此时 R 和 C 都属于"还没决定"，反馈支路算未连接：
{"components":[{"id":"R","type":"resistor","value":null,"role":"input"},{"id":"U1","type":"opamp","value":null,"role":"core"}],"nodes":[{"id":"n_in","label":"uI"},{"id":"n_minus","label":"反相端"},{"id":"n_out","label":"uO"}],"connections":[{"from":"n_in","to":"R.1"},{"from":"R.2","to":"n_minus"},{"from":"n_minus","to":"U1.inverting"},{"from":"U1.output","to":"n_out"}],"opamp":{"id":"U1","inverting":"n_minus","noninverting":"gnd","output":"n_out"},"topology":{"hasOpamp":true,"inputSeries":["resistor"],"feedback":[],"groundedNoninverting":true},"missing":["feedback"],"confidence":0.4,"notes":"反馈处是虚线框，R 与 C 并列但未确定，未计入连接"}

示例 B（微分：电容在输入、电阻在反馈）：
uI 经一个电容接到反相端，反馈支路是一个电阻，同相端经电阻接地：
{"components":[{"id":"C1","type":"capacitor","value":null,"role":"input"},{"id":"Rf","type":"resistor","value":null,"role":"feedback"},{"id":"Rp","type":"resistor","value":null,"role":"bias"},{"id":"U1","type":"opamp","value":null,"role":"core"}],"nodes":[{"id":"n_in","label":"uI"},{"id":"n_minus","label":"反相端"},{"id":"n_out","label":"uO"}],"connections":[{"from":"n_in","to":"C1.1"},{"from":"C1.2","to":"n_minus"},{"from":"n_minus","to":"U1.inverting"},{"from":"U1.output","to":"Rf.1"},{"from":"Rf.2","to":"n_minus"},{"from":"U1.noninverting","to":"Rp.1"},{"from":"Rp.2","to":"gnd"},{"from":"U1.output","to":"n_out"}],"opamp":{"id":"U1","inverting":"n_minus","noninverting":"gnd","output":"n_out"},"topology":{"hasOpamp":true,"inputSeries":["capacitor"],"feedback":["resistor"],"groundedNoninverting":true},"missing":[],"confidence":0.8,"notes":"输入串联电容、反馈电阻，是微分电路"}

示例 C（四路加法：每个输入端各串一个电阻）：
uI1、uI2、uI3 各经一个电阻接到反相端，反馈支路一个电阻，同相端经电阻接地：
{"components":[{"id":"R1","type":"resistor","value":null,"role":"input"},{"id":"R2","type":"resistor","value":null,"role":"input"},{"id":"R3","type":"resistor","value":null,"role":"input"},{"id":"Rf","type":"resistor","value":null,"role":"feedback"},{"id":"Rp","type":"resistor","value":null,"role":"bias"},{"id":"U1","type":"opamp","value":null,"role":"core"}],"nodes":[{"id":"n_in","label":"uI1"},{"id":"n_minus","label":"反相端"},{"id":"n_out","label":"uO"}],"connections":[{"from":"n_in","to":"R1.1"},{"from":"R1.2","to":"n_minus"},{"from":"n_minus","to":"U1.inverting"},{"from":"U1.output","to":"Rf.1"},{"from":"Rf.2","to":"n_minus"},{"from":"U1.noninverting","to":"Rp.1"},{"from":"Rp.2","to":"gnd"},{"from":"U1.output","to":"n_out"}],"opamp":{"id":"U1","inverting":"n_minus","noninverting":"gnd","output":"n_out"},"topology":{"hasOpamp":true,"inputSeries":["resistor","resistor","resistor"],"feedback":["resistor"],"groundedNoninverting":true},"missing":[],"confidence":0.8,"notes":"三路输入各串电阻，反相加法电路"}`;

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
              { type: 'text', text: PROMPT + hintText },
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
