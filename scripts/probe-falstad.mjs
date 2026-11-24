import zlib from 'node:zlib';

const url = process.argv[2];
const raw = decodeURIComponent(url.match(/[?&]ctz=([^&]+)/)[1]);
const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
const buf = Buffer.from(b64, 'base64');

console.log('前 24 字节 hex:', buf.subarray(0, 24).toString('hex'));

function revByte(b) {
  let r = 0;
  for (let i = 0; i < 8; i++) r |= ((b >> i) & 1) << (7 - i);
  return r;
}
const reversed = Buffer.from(buf.map(revByte));

const attempts = [
  ['原样 inflateRaw', () => zlib.inflateRawSync(buf)],
  ['原样 inflate', () => zlib.inflateSync(buf)],
  ['位反转 inflateRaw', () => zlib.inflateRawSync(reversed)],
  ['位反转 inflate', () => zlib.inflateSync(reversed)],
  ['跳过 2 字节 inflateRaw', () => zlib.inflateRawSync(buf.subarray(2))],
  ['跳过 1 字节 inflateRaw', () => zlib.inflateRawSync(buf.subarray(1))],
  ['raw + 前置 0x78 9c', () => zlib.inflateSync(Buffer.concat([Buffer.from([0x78, 0x9c]), buf]))],
];

for (const [name, fn] of attempts) {
  try {
    const out = fn();
    console.log(`\n== ${name} 成功 (${out.length} 字节) ==\n`);
    console.log(out.toString('utf8'));
    process.exit(0);
  } catch (e) {
    console.log(`${name}: ${e.message}`);
  }
}

// 自定义 base64 字母表（很多 GWT 项目把 +/ 换成别的）
const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const rev = {};
[...alpha].forEach((c, i) => (rev[c] = i));

const bits = [];
for (const ch of raw) {
  const v = rev[ch];
  if (v === undefined) continue;
  for (let i = 5; i >= 0; i--) bits.push((v >> i) & 1);
}
const out = [];
for (let i = 0; i + 8 <= bits.length; i += 8) {
  let b = 0;
  for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
  out.push(b);
}
const custom = Buffer.from(out);
console.log('\n自定义字母表解出前 8 字节:', custom.subarray(0, 8).toString('hex'));
for (const [name, fn] of [['custom inflateRaw', () => zlib.inflateRawSync(custom)], ['custom inflate', () => zlib.inflateSync(custom)]]) {
  try {
    const o = fn();
    console.log(`\n== ${name} 成功 ==\n${o.toString('utf8')}`);
    process.exit(0);
  } catch (e) {
    console.log(name + ': ' + e.message);
  }
}
