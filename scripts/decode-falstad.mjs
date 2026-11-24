import zlib from 'node:zlib';

/**
 * CircuitJS 的 ctz 用的是 LZString 的 compressToBase64 格式（不是 deflate）。
 * 这里按 LZString 的解码算法实现，先把链接还原成 netlist 文本。
 */

const ALPHABETS = {
  '标准 base64': 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=',
  'url-safe': 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_=',
};

function decompressFromBase64(input, alphabet) {
  if (!input) return null;
  let pos = 0;

  function getNextValue(index) {
    if (index >= input.length) return 0;
    const v = alphabet.indexOf(input.charAt(index));
    return v < 0 ? 0 : v;
  }

  const dictionary = [];
  let enlargeIn = 4;
  let dictSize = 4;
  let numBits = 3;
  let entry = '';
  const result = [];

  const data = { val: getNextValue(0), position: 32, index: 1 };

  function readBits(count) {
    let bits = 0;
    let maxpower = Math.pow(2, count);
    let power = 1;
    while (power !== maxpower) {
      const resb = data.val & data.position;
      data.position >>= 1;
      if (data.position === 0) {
        data.position = 32;
        data.val = getNextValue(data.index++);
      }
      bits |= (resb > 0 ? 1 : 0) * power;
      power <<= 1;
    }
    return bits;
  }

  for (let i = 0; i < 3; i++) dictionary[i] = i;

  let next = readBits(2);
  if (next === 0) {
    next = String.fromCharCode(readBits(8));
  } else if (next === 1) {
    next = String.fromCharCode(readBits(16));
  } else if (next === 2) {
    return '';
  } else {
    return null;
  }

  dictionary[3] = next;
  let w = next;
  result.push(next);

  let guard = 0;
  while (data.index <= input.length && guard++ < 200000) {
    const c = readBits(numBits);

    if (c === 0) {
      dictionary[dictSize++] = String.fromCharCode(readBits(8));
      numBits = Math.ceil(Math.log2(dictSize + 1));
      continue;
    }
    if (c === 1) {
      dictionary[dictSize++] = String.fromCharCode(readBits(16));
      numBits = Math.ceil(Math.log2(dictSize + 1));
      continue;
    }
    if (c === 2) break;
    if (dictionary[c] === undefined) return null;

    entry = String(dictionary[c]);
    result.push(entry);
    dictionary[dictSize++] = w + entry.charAt(0);
    numBits = Math.ceil(Math.log2(dictSize + 1));
    w = entry;
    if (enlargeIn-- === 0) {
      enlargeIn = dictSize;
    }
  }

  return result.join('');
}

const url = process.argv[2];
if (!url) {
  console.error('用法: node scripts/decode-falstad.mjs "<url>"');
  process.exit(1);
}
const raw = decodeURIComponent(url.match(/[?&]ctz=([^&]+)/)[1]);

for (const [name, alphabet] of Object.entries(ALPHABETS)) {
  const text = decompressFromBase64(raw, alphabet);
  if (text && text.length > 1) {
    console.log(`== ${name} 解出 ${text.length} 字符 ==\n`);
    console.log(text);
    process.exit(0);
  }
  console.log(`${name}: 失败`);
}

console.log('\nLZString 解码失败，需要用户导出纯文本电路。');
process.exit(1);
