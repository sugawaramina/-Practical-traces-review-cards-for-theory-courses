import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { matchAnchors } from '../lib/match.ts';

const here = dirname(fileURLToPath(import.meta.url));
const anchors = JSON.parse(readFileSync(join(here, '..', 'data', 'anchors', 'ch6.json'), 'utf8'));

function net(overrides) {
  return {
    components: [],
    nodes: [],
    connections: [],
    opamp: { id: 'U1', inverting: 'n_minus', noninverting: 'gnd', output: 'n_out' },
    topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: ['capacitor'], groundedNoninverting: true },
    missing: [],
    confidence: 0.9,
    notes: '',
    ...overrides,
  };
}

const cases = [
  { name: '完整反相积分器 → §6.1.4', input: net({}), expectTop: 'tb6-6.1.4' },
  {
    name: '画反了（C 输入 / R 反馈）→ §6.1.5 微分',
    input: net({ topology: { hasOpamp: true, inputSeries: ['capacitor'], feedback: ['resistor'], groundedNoninverting: true } }),
    expectTop: 'tb6-6.1.5',
  },
  {
    name: '反馈支路空白（主 demo）→ §6.1.4，且理由是"反馈支路是空的"',
    input: net({ topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: [], groundedNoninverting: true }, missing: ['feedback'] }),
    expectTop: 'tb6-6.1.4',
    expectReasonIncludes: '反馈支路是空的',
  },
  {
    name: '反相比例（R 输入 / R 反馈）→ §6.1.1 而不是积分器',
    input: net({ topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: ['resistor'], groundedNoninverting: true } }),
    expectTop: 'tb6-6.1.1',
  },
  {
    name: '四路输入加法 → §6.1.3 而不是反相比例',
    input: net({ topology: { hasOpamp: true, inputSeries: ['resistor', 'resistor', 'resistor', 'resistor'], feedback: ['resistor'], groundedNoninverting: true } }),
    expectTop: 'tb6-6.1.3',
  },
  {
    name: '跟运放无关的电路 → 不许瞎给',
    input: net({ topology: { hasOpamp: false, inputSeries: ['resistor'], feedback: ['capacitor'], groundedNoninverting: false }, opamp: null }),
    expectEmpty: true,
  },
];

let failed = 0;
for (const c of cases) {
  const got = matchAnchors(c.input, anchors, '这里不知道该接什么', 'novice');
  const top = got[0];
  const okEmpty = c.expectEmpty ? got.length === 0 : true;
  const okTop = c.expectTop ? top?.anchor.id === c.expectTop : true;
  const okReason = c.expectReasonIncludes ? (top?.reason ?? '').includes(c.expectReasonIncludes) : true;
  const pass = okEmpty && okTop && okReason;
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${c.name}`);
  if (!pass) {
    console.log('  期望:', c.expectTop ?? (c.expectEmpty ? '空数组' : '?'));
    console.log('  实际:', got.map((x) => `${x.anchor.id}(${x.score})`).join(', ') || '[]');
  }
}

const demo = matchAnchors(net({}), anchors, '这里不知道该接什么', 'novice');
console.log('\n主 demo 的三个候选：');
for (const c of demo) console.log(`  ${c.score}  ${c.anchor.id}  ${c.reason}`);
console.log(`\n${failed === 0 ? '全部通过' : failed + ' 个用例失败'}`);
process.exit(failed === 0 ? 0 : 1);
