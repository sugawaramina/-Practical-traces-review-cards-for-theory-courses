import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', 'data', 'anchors');

const TEMPLATES = new Set(['inverting-amp', 'noninverting-amp', 'summing-amp', 'integrator', 'differentiator']);

const problems = [];
const all = [];

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const list = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  if (!Array.isArray(list)) {
    problems.push(`${file}: 顶层必须是数组`);
    continue;
  }
  for (const a of list) all.push({ ...a, __file: file });
}

const ids = new Set();
for (const a of all) {
  const where = `${a.__file}#${a.id ?? '?'}`;
  if (!a.id) problems.push(`${where}: 缺 id`);
  else if (ids.has(a.id)) problems.push(`${where}: id 重复`);
  else ids.add(a.id);
}

for (const a of all) {
  const where = `${a.__file}#${a.id}`;
  if (!/^tb\d-\d+\.\d+(\.\d+)?$/.test(a.id ?? '')) problems.push(`${where}: id 格式不对（期望 tb6-6.1.4）`);
  if (!a.title) problems.push(`${where}: 缺 title`);
  if (!Array.isArray(a.formulas) || a.formulas.length === 0) problems.push(`${where}: formulas 不能为空`);
  const t = a.topology ?? {};
  const filled = ['hasOpamp', 'inputSeries', 'feedback', 'groundedNoninverting'].filter((k) => t[k] !== undefined);
  if (filled.length < 3) problems.push(`${where}: topology 至少要有 3 个字段`);
  for (const p of a.prereq ?? []) if (!ids.has(p)) problems.push(`${where}: prereq 指向不存在的 ${p}`);
  for (const n of a.next ?? []) if (!ids.has(n)) problems.push(`${where}: next 指向不存在的 ${n}`);
  if (a.falstadTemplate && !TEMPLATES.has(a.falstadTemplate)) problems.push(`${where}: 未知 falstadTemplate ${a.falstadTemplate}`);
  if (a.page !== null && typeof a.page !== 'number') problems.push(`${where}: page 必须是数字或 null`);
}

console.log(`锚点 ${all.length} 个，来自 ${new Set(all.map((a) => a.__file)).size} 个文件`);
for (const a of all) console.log(`  ${a.id}  §${a.section}  ${a.page ? 'P' + a.page : 'P?'}  ${a.title}`);

if (problems.length) {
  console.error('\n问题：');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log('\n校验通过');
