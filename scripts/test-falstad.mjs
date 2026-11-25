import { integratorUrl, differentiatorUrl } from '../lib/falstad.ts';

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
