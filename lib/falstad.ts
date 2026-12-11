/**
 * Falstad CircuitJS 链接生成。
 *
 * 关键事实（实测得出，不要凭猜改动）：
 * 1. 分享链接用 `?cct=` 参数，内容**整体 percent-encode**，不需要压缩；
 *    `ctz=` 那套压缩格式我们解不开，但也不需要解。
 * 2. 这些模板来自用户在 CircuitJS 里真实导出的文本（"输出为文本"），
 *    元件行字段顺序就是 CircuitJS 自己的 dump 格式：
 *      r x1 y1 x2 y2 flags 阻值
 *      c x1 y1 x2 y2 flags 容值 iv sr
 *      a x1 y1 x2 y2 flags maxOut minOut gbw v0 v1 gain
 *      v x1 y1 x2 y2 flags waveform maxV ...
 *      g x1 y1 x2 y2 flags 0        地
 *      w x1 y1 x2 y2 flags          导线
 *   改模板时只动数值，不要动坐标和字段个数。
 */

const HEADER = '$ 1 0.000005 10.20027730826997 57 5 50 5e-11';

const INTEGRATOR_LINES = [
  HEADER,
  'g 96 224 96 272 0 0',
  'w 336 112 336 160 0',
  'w 192 80 192 112 0',
  'w 192 112 192 144 0',
  'w 192 176 192 224 0',
  'a 192 160 336 160 8 15 -15 1000000 0 0 100000',
  'c 192 112 336 112 0 {{C}} 0 0.001',
  'O 336 160 400 160 0 0',
  'v 96 224 96 144 0 2 40 5 0 3.141592653589793 0.5',
  'v 96 144 96 80 0 2 80 2 0 0 0.5',
  // 电压探针：input 通道靠它取信号，删掉输入电压就会一直是 0
  'p 128 224 128 80 0 0 0',
  'w 96 224 128 224 0',
  'w 128 224 192 224 0',
  'w 96 80 128 80 0',
  'r 128 80 192 80 0 {{R}}',
  'o 10 32 0 4098 10 0.00009765625 0 1 input',
  'o 7 32 0 4098 11 0.00009765625 1 1 integral',
];

const DIFFERENTIATOR_LINES = [
  HEADER,
  'g 96 224 96 272 0 0',
  'w 336 112 336 160 0',
  'w 192 80 192 112 0',
  'w 192 112 192 144 0',
  'w 192 176 192 224 0',
  'a 192 160 336 160 8 15 -15 1000000 0 0 100000',
  'r 192 112 336 112 0 {{R}}',
  'O 336 160 400 160 0 0',
  'v 96 224 96 144 0 2 40 5 0 3.141592653589793 0.5',
  'v 96 144 96 80 0 2 80 2 0 0 0.5',
  'p 128 224 128 80 0 0 0',
  'w 96 224 128 224 0',
  'w 128 224 192 224 0',
  'w 96 80 128 80 0',
  'c 128 80 192 80 0 {{C}} 0 0.001',
  'o 10 32 0 4098 10 0.00009765625 0 1 input',
  'o 7 32 0 4098 11 0.00009765625 1 1 derivative',
];

export interface CircuitValues {
  /** 欧姆 */
  r: number;
  /** 法拉 */
  c: number;
}

const DEFAULT_VALUES: CircuitValues = { r: 1000, c: 5.8e-6 };

function render(lines: string[], v: CircuitValues): string {
  return lines
    .map((line) => line.replace('{{R}}', String(v.r)).replace('{{C}}', String(v.c)))
    .join('\n');
}

export function buildCctUrl(netlistText: string): string {
  return `https://www.falstad.com/circuit/circuitjs.html?cct=${encodeURIComponent(netlistText)}`;
}

export function integratorUrl(v: CircuitValues = DEFAULT_VALUES): string {
  return buildCctUrl(render(INTEGRATOR_LINES, v));
}

export function differentiatorUrl(v: CircuitValues = DEFAULT_VALUES): string {
  return buildCctUrl(render(DIFFERENTIATOR_LINES, v));
}

/** 按锚点的 falstadTemplate 生成链接；没有对应模板就返回 null */
export function urlForTemplate(template: string | null, v: CircuitValues = DEFAULT_VALUES): string | null {
  switch (template) {
    case 'integrator':
      return integratorUrl(v);
    case 'differentiator':
      return differentiatorUrl(v);
    default:
      return null;
  }
}

const PRE: Record<string, number> = {
  p: 1e-12,
  n: 1e-9,
  u: 1e-6,
  µ: 1e-6,
  m: 1e-3,
  k: 1e3,
  K: 1e3,
  M: 1e6,
  G: 1e9,
};

/** 把 "10k" / "0.1uF" / "5.8μF" / "1kΩ" 这类写法解析成数值，解析不出返回 null */
export function parseComponentValue(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const s = String(raw)
    .trim()
    // 希腊字母 μ (U+03BC) 与微符号 µ (U+00B5) 是两个字符，统一成后者
    .replace(/μ/g, 'µ')
    .replace(/[ΩΩFf]$/, '')
    .replace(/\s+/g, '');
  const m = s.match(/^([0-9]*\.?[0-9]+)([pnumkKMGµ]?)/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const mult = m[2] ? PRE[m[2]] ?? 1 : 1;
  const v = num * mult;
  return Number.isFinite(v) && v > 0 ? v : null;
}

export interface ExtractedValues {
  r: number | null;
  c: number | null;
}

/** 从识别结果里取电阻、电容的值；多数手绘没有标数值，这时返回 null */
export function extractValues(net: { components?: Array<{ type: string; value: string | null }> } | null): ExtractedValues {
  if (!net?.components) return { r: null, c: null };
  const r = net.components.find((x) => x.type === 'resistor' && x.value);
  const c = net.components.find((x) => x.type === 'capacitor' && x.value);

  const rv = parseComponentValue(r?.value ?? null);
  const cv = parseComponentValue(c?.value ?? null);

  // 合理区间校验：模型偶尔会编出"1f"这种值，直接拿去做电路会跑不出波形。
  // 超出范围一律当作没标，退回示例值。
  const rOk = rv !== null && rv >= 1 && rv <= 1e7;
  const cOk = cv !== null && cv >= 1e-12 && cv <= 1e-3;

  return { r: rOk ? rv : null, c: cOk ? cv : null };
}
