/**
 * 数据契约（冻结版）—— 与 PRD.md §4 一一对应。
 * 改动这里之前，先在群里说，由主开发统一改。
 */

export type ComponentType = 'resistor' | 'capacitor' | 'inductor' | 'opamp' | 'vsource' | 'ground';

export type ComponentRole = 'input' | 'feedback' | 'load' | 'bias' | 'core' | 'unknown';

export interface NetComponent {
  /** 元件编号，如 R1 / C1 / U1 */
  id: string;
  type: ComponentType;
  /** 归一化后的值，如 "10k" / "0.1u"；无法识别时为 null */
  value: string | null;
  /** 在电路里的语义位置：输入串/反馈/负载… */
  role: ComponentRole;
}

export interface NetNode {
  id: string;
  /** 学生能看懂的标签：uI / 反相输入端 / uO */
  label: string;
}

/** 连接的两端，元件端子用 "R1.1" 表示 */
export interface NetConnection {
  from: string;
  to: string;
}

export interface NetTopology {
  hasOpamp: boolean;
  /** 输入串联元件类型，如 ["R"] */
  inputSeries: ComponentType[];
  /** 反馈支路元件类型，如 ["C"] */
  feedback: ComponentType[];
  /** 同相端是否接地 */
  groundedNoninverting: boolean;
}

export interface CircuitNet {
  components: NetComponent[];
  nodes: NetNode[];
  connections: NetConnection[];
  opamp: {
    id: string;
    inverting: string;
    noninverting: string;
    output: string;
  } | null;
  topology: NetTopology;
  /** 图上缺失的部件，如 ["feedback"] */
  missing: Array<'feedback' | 'ground' | 'opamp' | 'output'>;
  /** 0–1，模型自评置信度；低于 0.6 时前端必须提示"请核对" */
  confidence: number;
  notes: string;
}

export interface Anchor {
  /** 稳定 id，如 tb6-6.1.4 */
  id: string;
  book: string;
  chapter: number;
  section: string;
  /** 教材页码；未知时为 null */
  page: number | null;
  title: string;
  formulas: string[];
  topology: NetTopology;
  /** 前置锚点 id */
  prereq: string[];
  /** 后继锚点 id */
  next: string[];
  /** 一句话讲解（人工写，不让模型现编） */
  plain: string;
  cardFront: string;
  cardBack: string;
  /** 常见踩坑，用于关键词匹配 */
  pitfalls: string[];
  /** 该锚点对应的 CircuitJS 模板 key */
  falstadTemplate: string | null;
}

export type CardState = 'new' | 'learning' | 'known';

export interface Card {
  id: string;
  anchorId: string;
  front: string;
  back: string;
  sourcePage: number | null;
  falstadUrl: string | null;
  state: CardState;
  /** 下次该复习的时间（ISO），new 状态为 null */
  dueAt: string | null;
  selfEval: 'known' | 'unknown' | null;
  createdAt: string;
  /** 原始照片的缩略图 dataURL（可选） */
  photoRef: string | null;
}

/** 用户水平：只做排序偏置，不做能力评估 */
export type Level = 'novice' | 'once' | 'reviewing';

export interface MatchRequest {
  circuitNet: CircuitNet;
  /** 学生圈选卡点处写的一句话 */
  hint?: string;
  level?: Level;
}

export interface MatchCandidate {
  anchor: Anchor;
  /** 0–1 */
  score: number;
  /** 给学生看的命中理由，如 "检测到 R 在输入、C 在反馈、同相端接地" */
  reason: string;
}

export interface MatchResponse {
  candidates: MatchCandidate[];
}
