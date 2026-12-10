/**
 * 校验锚点的卡片内容：Markdown 结构 + $...$ 公式能否被 KaTeX 解析。
 * 卡片背面是演示里最重要的一屏，任何一处写错都会在台上暴露。
 */
import fs from 'node:fs';
import katex from 'katex';

const anchors = JSON.parse(fs.readFileSync(new URL('../data/anchors/ch6.json', import.meta.url), 'utf8'));

let problems = 0;

for (const a of anchors) {
  const text = a.cardBack || '';
  const parts = text.split(/\$([^$]+)\$/g);
  for (let i = 1; i < parts.length; i += 2) {
    try {
      katex.renderToString(parts[i], { throwOnError: true });
    } catch (e) {
      problems++;
      console.log(`❌ ${a.id} 公式解析失败: ${parts[i].slice(0, 40)} | ${String(e.message).slice(0, 60)}`);
    }
  }
  if ((text.match(/\$/g) || []).length % 2 !== 0) {
    problems++;
    console.log(`❌ ${a.id} 公式 $ 未闭合`);
  }
  if (!a.cardFront || !a.cardFront.trim()) {
    problems++;
    console.log(`❌ ${a.id} 缺 cardFront`);
  }
}

console.log(problems === 0 ? `✅ ${anchors.length} 个锚点的卡片内容全部正常` : `${problems} 处问题`);
process.exit(problems === 0 ? 0 : 1);
