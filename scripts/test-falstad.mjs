import { integratorUrl, differentiatorUrl, parseComponentValue } from '../lib/falstad.ts';

const i = integratorUrl();
const d = differentiatorUrl();

console.log('积分器链接长度:', i.length);
console.log(i);
console.log('\n微分器链接长度:', d.length);
console.log(d);

// 基本自检：链接里必须带 cct=，且解码后能还原出 netlist 行
for (const [name, url] of [['积分器', i], ['微分器', d]]) {
  const m = url.match(/\?cct=(.+)$/);
  if (!m) throw new Error(`${name} 缺少 cct 参数`);
  const text = decodeURIComponent(m[1]);
  const lines = text.split('\n');
  if (!lines[0].startsWith('$ 1 ')) throw new Error(`${name} 首行不是 header`);
  if (!lines.some((l) => l.startsWith('a '))) throw new Error(`${name} 没有运放`);
  if (!lines.some((l) => l.startsWith('c '))) throw new Error(`${name} 没有电容`);
  if (!lines.some((l) => l.startsWith('r '))) throw new Error(`${name} 没有电阻`);
  console.log(`\n${name}: ${lines.length} 行，自检通过`);
}

// 元件数值解析：μ(U+03BC) 与 µ(U+00B5) 必须都能认
const expect = {
  '10k': 1e4,
  '1kΩ': 1e3,
  '100': 100,
  '1M': 1e6,
  '0.1uF': 1e-7,
  '5.8μF': 5.8e-6,
  '5.8µF': 5.8e-6,
  '2.2n': 2.2e-9,
  '0.01u': 1e-8,
};
let bad = 0;
for (const [raw, want] of Object.entries(expect)) {
  const got = parseComponentValue(raw);
  const ok = got !== null && Math.abs(got - want) / want < 1e-6;
  if (!ok) {
    bad++;
    console.log(`❌ 解析 ${raw} 得到 ${got}，期望 ${want}`);
  }
}
for (const raw of [null, '', 'abc']) {
  if (parseComponentValue(raw) !== null) {
    bad++;
    console.log(`❌ ${raw} 应该解析为 null`);
  }
}
console.log(bad === 0 ? '\n✅ 元件数值解析全部通过' : `\n${bad} 个解析用例失败`);
process.exit(bad === 0 ? 0 : 1);
