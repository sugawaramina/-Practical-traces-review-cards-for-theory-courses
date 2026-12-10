import type { Anchor, CircuitNet, Level, MatchCandidate } from './types';

/**
 * 结构化匹配（PRD §5）。刻意不引入向量库：
 * 只有约 40 个锚点，可解释性比召回率更值钱——命中时必须能说出"为什么"。
 *
 * 权重：拓扑 0.65 / 关键词 0.25 / 前置偏置 0.10
 * 拓扑必须是主导项：结构对了，答案基本就定了；关键词只用来区分同构的锚点。
 */

const STOP_BIGRAMS = new Set([
  '的是', '了这', '这个', '那个', '一个', '就是', '不知', '知道', '怎么', '什么',
  '可以', '应该', '我没', '我是', '有点', '这里', '那里', '不对', '不会',
]);

const TOP_N = 3;
const MIN_SCORE = 0.35;

/** 学生自己在图上写了电路名称（如"积分电路"），这是很强的证据，单独加分 */
function studentLabelBoost(net: CircuitNet, anchor: Anchor): number {
  const m = /图上标注[：:]\s*([^\s，。；;]+)/.exec(net.notes ?? '');
  if (!m) return 0;
  const label = m[1];
  const head = label.slice(0, 2);
  return head.length >= 2 && anchor.title.startsWith(head) ? 0.08 : 0;
}

function tokens(text: string): string[] {
  const out: string[] = [];
  for (const w of text.toLowerCase().match(/[a-z][a-z0-9.]*|\d+[a-z]*/g) ?? []) out.push(w);
  const zh = text.replace(/[^\u4e00-\u9fa5]/g, '');
  for (let i = 0; i + 1 < zh.length; i++) {
    const bigram = zh.slice(i, i + 2);
    if (!STOP_BIGRAMS.has(bigram)) out.push(bigram);
  }
  return out;
}

function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  return inter / (setA.size + setB.size - inter);
}

/** 两个元件类型数组的相似度：完全一致 1，部分重合按最短匹配比例 */
function seriesSimilarity(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  // 取两边的交集大小：4 个输入电阻和 1 个输入电阻不能算"完全一致"
  const inter = Math.min(a.filter((x) => setB.has(x)).length, b.filter((x) => setA.has(x)).length);
  return inter / Math.max(a.length, b.length);
}

function topologySimilarity(net: CircuitNet, anchor: Anchor): number {
  const t = net.topology;
  const at = anchor.topology;
  let score = 0;

  // 输入支路比的是"几路输入"这个语义，不是精确条数：
  // 学生画了四路加法，教材那节写的是两路，仍然是同一节。
  const bothMulti = t.inputSeries.length >= 2 && at.inputSeries.length >= 2;
  score += 0.25 * (bothMulti ? 1 : seriesSimilarity(t.inputSeries, at.inputSeries));

  // 学生反馈支路空白时，没法比元件类型；改为奖励"锚点里确实有反馈元件"，
  // 因为那正是他缺的那根线。
  const feedbackMissing = net.missing.includes('feedback');
  score += 0.35 * (feedbackMissing ? (at.feedback.length ? 1 : 0.25) : seriesSimilarity(t.feedback, at.feedback));

  score += 0.20 * (t.groundedNoninverting === at.groundedNoninverting ? 1 : 0);
  score += 0.20 * (t.hasOpamp === at.hasOpamp ? 1 : 0);

  return score;
}

function keywordSimilarity(net: CircuitNet, anchor: Anchor, hint?: string): number {
  // 没写卡点描述时给中性分，避免变相惩罚"懒得打字"的学生
  if (!hint) return 0.4;
  const query = tokens(`${hint} ${net.notes ?? ''}`);
  const doc = tokens([anchor.title, anchor.plain, ...anchor.pitfalls].join(' '));
  return jaccard(query, doc);
}

function prerequisitesWeight(anchorId: string, prereqIds: Set<string>, level?: Level): number {
  switch (level) {
    case 'novice':
      // 新手往后排前置知识点：先补最基础的
      return prereqIds.has(anchorId) ? 1 : 0.15;
    case 'reviewing':
      return prereqIds.has(anchorId) ? 0.4 : 0.75;
    default:
      return 0.5;
  }
}

function buildReason(net: CircuitNet, anchor: Anchor): string {
  const bits: string[] = [];
  if (net.missing.includes('feedback')) bits.push('反馈支路是空的');
  else if (net.topology.feedback.length) bits.push(`反馈是 ${net.topology.feedback.join(' + ')}`);
  if (net.topology.inputSeries.length) bits.push(`输入串了 ${net.topology.inputSeries.join(' + ')}`);
  if (net.topology.groundedNoninverting) bits.push('同相端接地');

  const structure = bits.length ? bits.join('、') : '电路结构';

  // 候选和学生的图有差别时，把差别说出来——不然三个候选的理由长得一模一样
  const diff: string[] = [];
  if (seriesSimilarity(net.topology.feedback, anchor.topology.feedback) < 1) {
    diff.push(`本节反馈是 ${anchor.topology.feedback.join(' + ') || '空'}`);
  }
  if (net.topology.inputSeries.length && seriesSimilarity(net.topology.inputSeries, anchor.topology.inputSeries) < 1) {
    diff.push(`本节输入是 ${anchor.topology.inputSeries.join(' + ') || '同相端'}`);
  }
  const suffix = diff.length ? `（${diff.join('，')}）` : '';
  const page = anchor.page ? ` · P${anchor.page}` : '';
  return `${structure}${suffix} —— 对应「${anchor.title}」（第 ${anchor.chapter} 章 ${anchor.section}${page}）`;
}

export function matchAnchors(
  net: CircuitNet,
  anchors: Anchor[],
  hint?: string,
  level?: Level,
): MatchCandidate[] {
  const prereqIds = new Set(anchors.flatMap((a) => a.prereq));

  const scored = anchors
    // 硬不兼容直接排除：有没有运放都对不上，就不是同一类电路
    .filter((a) => a.topology.hasOpamp === net.topology.hasOpamp)
    .map((anchor) => {
      const score =
        0.65 * topologySimilarity(net, anchor) +
        0.25 * keywordSimilarity(net, anchor, hint) +
        0.10 * prerequisitesWeight(anchor.id, prereqIds, level) +
        studentLabelBoost(net, anchor);
      return { anchor, score, reason: buildReason(net, anchor) };
    });

  return scored
    .filter((c) => c.score >= MIN_SCORE)
    // 先抹平亚百分之一的噪声（关键词分词的偶然重合不应该决定第一名），
    // 再按教材页码靠后优先排序：学生卡住的地方通常是他正在学的，而不是前置章节
    .map((c) => ({ ...c, score: Math.round(c.score * 100) / 100 }))
    .sort((a, b) => b.score - a.score || (b.anchor.page ?? 0) - (a.anchor.page ?? 0))
    .slice(0, TOP_N);
}
