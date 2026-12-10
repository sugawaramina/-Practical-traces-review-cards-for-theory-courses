/**
 * 视觉模型横评：同一批手绘照片，跑多个模型，输出对比表。
 *
 * 用法：
 *   node scripts/bench-vlm.mjs --base https://api.siliconflow.cn/v1 --key sk-xxx \
 *     --models "Qwen/Qwen2.5-VL-7B-Instruct,THUDM/GLM-4.1V-9B-Thinking" \
 *     --images "A=路径1.jpg,B=路径2.jpg" [--runs 2]
 *
 * 只关心四件事：JSON 是否合法、虚线框是否判为未连接、是否命中正确锚点、耗时。
 */
import fs from 'node:fs';
import { RECOGNIZE_PROMPT } from '../lib/prompt.ts';
import { matchAnchors } from '../lib/match.ts';

const args = process.argv.slice(2);
function arg(name, def) {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
}

const base = (arg('base') || '').replace(/\/$/, '');
const key = arg('key') || process.env.BENCH_KEY || '';
const models = (arg('models') || '').split(',').map((s) => s.trim()).filter(Boolean);
const imagesSpec = (arg('images') || '').split(',').map((s) => s.trim()).filter(Boolean);
const runs = Number(arg('runs', '1'));

if (!base || !key || !models.length || !imagesSpec.length) {
  console.error('缺少参数。示例见文件顶部注释。');
  process.exit(1);
}

const images = imagesSpec.map((s) => {
  const [name, path] = s.split('=');
  return { name: name.trim(), path: path.trim(), b64: fs.readFileSync(path.trim()).toString('base64') };
});

const anchors = JSON.parse(
  fs.readFileSync(new URL('../data/anchors/ch6.json', import.meta.url), 'utf8'),
);

function extractJson(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('no json');
  return JSON.parse(t.slice(s, e + 1));
}

const rows = [];

for (const img of images) {
  for (const model of models) {
    for (let run = 1; run <= runs; run++) {
      const t0 = Date.now();
      let rec = { jsonOk: false, missingFeedback: null, conf: null, top: '-', ms: 0, note: '' };
      try {
        const res = await fetch(base + '/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({
            model,
            temperature: 0,
            max_tokens: 1200,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: RECOGNIZE_PROMPT },
                  { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + img.b64 } },
                ],
              },
            ],
          }),
        });
        rec.ms = Date.now() - t0;
        if (!res.ok) {
          rec.note = 'HTTP ' + res.status + ' ' + (await res.text()).slice(0, 80);
        } else {
          const j = await res.json();
          const parsed = extractJson(j?.choices?.[0]?.message?.content);
          rec.jsonOk = true;
          rec.conf = parsed.confidence;
          rec.missingFeedback = Array.isArray(parsed.missing) ? parsed.missing.includes('feedback') : null;
          if (parsed.topology) {
            if (parsed.missing?.includes('feedback')) parsed.topology.feedback = [];
            const cands = matchAnchors(parsed, anchors).filter(Boolean);
            rec.top = cands.length ? cands[0].anchor.section + ' ' + cands[0].anchor.title : '(空)';
          }
          rec.note = String(parsed.notes || '').slice(0, 30);
        }
      } catch (e) {
        rec.ms = Date.now() - t0;
        rec.note = 'ERR ' + e.message.slice(0, 60);
      }
      rows.push({ img: img.name, model, run, ...rec });
      console.log(
        `${img.name} | ${model} | #${run} | json=${rec.jsonOk ? 'Y' : 'N'} | missingFeedback=${rec.missingFeedback} | conf=${rec.conf} | ${rec.ms}ms | ${rec.top}`,
      );
    }
  }
}

console.log('\n===== 汇总 =====');
const byModel = new Map();
for (const r of rows) {
  if (!byModel.has(r.model)) byModel.set(r.model, []);
  byModel.get(r.model).push(r);
}
for (const [model, list] of byModel) {
  const jsonRate = list.filter((r) => r.jsonOk).length + '/' + list.length;
  const dashOk = list.filter((r) => r.img === 'B' && r.missingFeedback === true).length;
  const dashTotal = list.filter((r) => r.img === 'B').length;
  const mainOk = list.filter((r) => r.img === 'A' && r.top.includes('6.1.4')).length;
  const mainTotal = list.filter((r) => r.img === 'A').length;
  const avgMs = Math.round(list.reduce((s, r) => s + r.ms, 0) / list.length);
  console.log(
    `${model}\n  JSON合法 ${jsonRate} | A图命中6.1.4 ${mainOk}/${mainTotal} | B图判未连接 ${dashOk}/${dashTotal} | 平均 ${avgMs}ms`,
  );
}
