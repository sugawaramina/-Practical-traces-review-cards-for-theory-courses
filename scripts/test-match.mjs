import { matchAnchors } from '../lib/match.ts';

/** 最小可用锚点集，仅用于验证匹配逻辑；真实锚点在 data/anchors/ */
const anchors = [
  {
    id: 'tb6-6.1.4',
    book: '童诗白《模拟电子技术基础》第6版',
    chapter: 6,
    section: '6.1.4',
    page: 265,
    title: '积分运算电路',
    formulas: ['u_O = -(1/RC)∫u_I dt'],
    topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: ['capacitor'], groundedNoninverting: true },
    prereq: ['tb6-6.1.3'],
    next: ['tb6-6.1.5'],
    plain: '输入电阻 R、反馈电容 C，输出是输入的积分取反。',
    cardFront: '把反相比例电路的反馈电阻换成电容，输出会变成什么样？',
    cardBack: 'x',
    pitfalls: ['漏负号', '把积分器和微分器的 R、C 位置弄反'],
    falstadTemplate: 'integrator',
  },
  {
    id: 'tb6-6.1.5',
    book: '童诗白《模拟电子技术基础》第6版',
    chapter: 6,
    section: '6.1.5',
    page: 266,
    title: '微分运算电路',
    formulas: ['u_O = -RC du_I/dt'],
    topology: { hasOpamp: true, inputSeries: ['capacitor'], feedback: ['resistor'], groundedNoninverting: true },
    prereq: ['tb6-6.1.4'],
    next: [],
    plain: '输入电容、反馈电阻，输出是输入的导数取反。和积分器正好 R、C 互换。',
    cardFront: '为什么把积分器的 R、C 换个位置，输出就从积分变成微分？',
    cardBack: 'x',
    pitfalls: ['和积分器搞混', '以为只是元件换了个名字'],
    falstadTemplate: 'differentiator',
  },
  {
    id: 'tb6-6.1.3',
    book: '童诗白《模拟电子技术基础》第6版',
    chapter: 6,
    section: '6.1.3',
    page: 262,
    title: '反相比例运算电路',
    formulas: ['u_O = -(R_f/R_1)u_I'],
    topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: ['resistor'], groundedNoninverting: true },
    prereq: [],
    next: ['tb6-6.1.4'],
    plain: '输入电阻 R1、反馈电阻 Rf，靠虚短虚断得到放大倍数。',
    cardFront: '虚短虚断各自对应运放的什么理想特性？',
    cardBack: 'x',
    pitfalls: ['把虚短当成短路', '忘记同相端经电阻接地时 u_P=0'],
    falstadTemplate: 'inverting-amp',
  },
];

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
  {
    name: '完整反相积分器 → 必须命中 §6.1.4',
    input: net({}),
    expectTop: 'tb6-6.1.4',
  },
  {
    name: '画反了（C 输入 / R 反馈）→ 必须命中微分',
    input: net({ topology: { hasOpamp: true, inputSeries: ['capacitor'], feedback: ['resistor'], groundedNoninverting: true } }),
    expectTop: 'tb6-6.1.5',
  },
  {
    name: '反馈支路空白（主 demo）→ 必须命中 §6.1.4，且理由提到反馈是空的',
    input: net({ topology: { hasOpamp: true, inputSeries: ['resistor'], feedback: [], groundedNoninverting: true }, missing: ['feedback'] }),
    expectTop: 'tb6-6.1.4',
    expectReasonIncludes: '反馈支路是空的',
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
    console.log('  期望:', c.expectTop ?? (c.expectEmpty ? '空数组' : '?'), '实际:', got.map((x) => `${x.anchor.id}(${x.score})`).join(', ') || '[]');
  }
}

const r = matchAnchors(net({}), anchors, '这接什么', 'novice')[0];
console.log('\n示例理由:', r.reason);
console.log(`\n${failed === 0 ? '全部通过' : failed + ' 个用例失败'}`);
process.exit(failed === 0 ? 0 : 1);
