# Practical Traces · 手迹卡

> 模电学生画电路卡住的那一刻，拍一张照片，圈出卡住的那根线 —— 它会落到童诗白教材的某一节，然后给你一张会追着你复习的卡。

参赛作品 · 夏野 AI 黑客松 2026 · 赛道「AI × 知识与探索」

---

## 它解决什么

模电的难点很少在"这道题不会做"，而在**画到一半，不知道下一根线接哪**：

- 反馈支路空着，不知道接电阻还是电容
- 画了个虚线框，里面 R 和 C 并排，自己还没想好
- 同相端要不要接地、经不经电阻

这类卡点有两个特点：**说不清楚**（所以搜题搜不到）、**课本上就在旁边**（所以需要的不是答案，是定位）。

手迹卡做的事：把"卡住的那 5 秒"变成一张卡 —— 正面是你自己拍的草稿和那句"这里不知道该接什么"，背面是教材第 6 章第几节、讲解、公式、页码，还有一个能在浏览器里跑起来的电路。

## 它不做什么

- 不判对错，不给标准答案
- 不做手写公式识别（只认电路结构）
- 不做整本教材导入（锚点是人工校对的）

---

## 在线体验

**生产环境**：https://practical-traces-review-cards-for-theory-courses-sugawara1.vercel.app

> ⚠️ `*.vercel.app` 在中国大陆网络下可能被 DNS 污染打不开。打不开时请用下面的「本地运行」，功能完全一致。

---

## 本地运行

需要 Node.js 20+ 与 pnpm。

```bash
# 1. 安装依赖
pnpm install

# 2. 配模型（不配也能跑，识别接口会返回演示样例）
cp .env.example .env.local
# 编辑 .env.local，填入 OPENAI_API_KEY

# 3. 开发模式
pnpm dev          # http://localhost:3000

# 或生产模式（更快，演示用这个）
pnpm build && pnpm start
```

Windows 用户可以直接双击仓库根目录的 **`start.cmd`**，它会自动开浏览器。

### 环境变量

| 变量 | 说明 | 示例 |
|---|---|---|
| `OPENAI_BASE_URL` | OpenAI 兼容接口地址 | `https://api.openai-next.com/v1` |
| `OPENAI_API_KEY` | 视觉模型 key | `sk-...` |
| `VISION_MODEL` | 模型名 | `gpt-4.1-mini` |

**不配 key 也能完整体验**：识别接口会返回一份固定的"反馈支路空白"网表，后面的匹配、卡片、复习队列全部照常工作。页面上会标注「演示样例」。

---

## 怎么用

1. 首页 →「拍一张，圈出卡点」
2. 选一张手绘电路照片，在图上**拖一个框**圈出不确定的地方，可再补一句话
3. 「识别这张图」→ 约 5–10 秒
4. 右侧是可编辑的元件表（改数值、删元件），认错了就改
5. 「确认，找教材锚点」→ 最多 3 个候选，按"你现在大概学到哪"排序，每个都带命中理由
6. 点进卡片 → 正面是你的草稿 + 提问，翻面是讲解、公式、页码，底部有「在浏览器里跑一遍这个电路」
7. 「没会」→ 明天再问；「会了」→ 进历史卡组

---

## 目录结构

```
app/
  page.tsx                 落地页
  capture/                 拍照 + 圈选（客户端压缩到 1600px）
  result/                  识别结果 + 表单修正 + 候选锚点
  result/card/[id]/        复习卡（正面卡点 / 背面教材）
  review/                  今日队列 + 历史卡组
  api/recognize/           视觉模型调用（服务端，key 不落前端）
  api/match/               结构化匹配
components/
  MathText.tsx             KaTeX 行内公式渲染
lib/
  types.ts                 数据契约（CircuitNet / Anchor / Card）
  match.ts                 匹配引擎（纯函数，可单测）
  falstad.ts               CircuitJS 链接生成
  store.ts                 sessionStorage / localStorage
data/anchors/ch6.json      教材锚点（第 6 章）
scripts/                   锚点校验、匹配用例、Falstad 链接自检
docs/DEMO.md               3 分钟演示脚本
```

---

## 数据：教材锚点

`data/anchors/ch6.json`，每条对应教材一节：

```jsonc
{
  "id": "tb6-6.1.4",
  "section": "6.1.4", "page": 265,
  "title": "积分运算电路",
  "formulas": ["u_O = -\\frac{1}{RC}\\int u_I\\,dt"],
  "topology": { "hasOpamp": true, "inputSeries": ["resistor"], "feedback": ["capacitor"], "groundedNoninverting": true },
  "prereq": ["tb6-6.1.1"], "next": ["tb6-6.1.5"],
  "cardFront": "把反相比例电路的反馈电阻换成电容，输出会变成什么样？",
  "cardBack": "...",
  "pitfalls": ["漏负号", "把积分器和微分器的 R、C 位置弄反"]
}
```

校验：`node scripts/validate-anchors.mjs`（id 唯一、prereq 指向存在、topology 完整、公式非空）。

目前覆盖 §6.1.1–6.1.5 五节。扩充只需往 JSON 里加，代码不用动。

---

## 设计取舍

**为什么不用 RAG / 向量库？**

只有约 40 个锚点，而且是我们人工精炼过的结构化数据。用拓扑相似度 + 关键词 + 前置依赖打分，好处是**命中时能当场说出为什么**：

> 反馈支路是空的、输入串了电阻、同相端接地 —— 对应「积分运算电路」（第 6 章 6.1.4 · P265）

这句话向量检索给不出来。评委和用户要的恰恰是这句。

**为什么要求模型"虚线不算连接"？**

学生画虚线框的意思是"我还没决定"。模型默认会替他把线补上，输出一个完整电路 —— 那正好抹掉了产品的全部价值。所以提示词里写死了规则，并配了标准答案示例。

**为什么公式和讲解是人工写的？**

让模型现写传递函数，出现一个错的符号，懂行的人一眼就看出，整个项目可信度归零。模型只负责"把图读成结构"，不负责"讲对不对"。

---

## 已知局限

1. **对构图敏感**：正对着拍、元件舒展时很稳；竖拍、元件挤成一团时容易把输入/反馈读反。同一张微分电路，标准朝向 2/2 命中，竖拍版本会读错。
2. **一页画了多个电路**时，会把几个电路的元素混在一起，需要用户手动删。
3. **过暗、过曝**的照片置信度不准。
4. 只覆盖童诗白第 6 版第 6 章 §6.1，其它章节未入库。
5. 无账号体系，卡片存在浏览器 localStorage，换设备不同步。

---

## 测试

```bash
node scripts/validate-anchors.mjs   # 锚点库校验
node scripts/test-match.mjs         # 匹配引擎 6 个用例
node scripts/test-falstad.mjs       # CircuitJS 链接自检
```

CI（`.github/workflows/ci.yml`）在每次 push 和 PR 上跑这三项 + `pnpm build`。

匹配用例覆盖：

- 完整反相积分器 → §6.1.4
- 画反了（C 输入 / R 反馈）→ §6.1.5
- 反馈支路空白（主 demo）→ §6.1.4，且理由包含"反馈支路是空的"
- 反相比例（R/R）→ §6.1.1 而不是积分器
- 四路输入加法 → §6.1.3 而不是反相比例
- 没有运放的电路 → 返回空，不瞎给

---

## 部署到 Vercel

1. Import 仓库 → Framework 自动识别 Next.js
2. 环境变量填上面三个
3. Deploy
4. 如果项目开了 Deployment Protection，要在 `Settings → Deployment Protection` 里关掉 **Vercel Authentication**，否则外部访问会跳到 Vercel 登录页

> 仓库若在组织下，Vercel 免费版无法连接，需转到个人账号或升级 Pro。

---

## 路线图

- [ ] 首页内置"用示例图试试"，让没拍照的人也能 10 秒跑通
- [ ] 一页多电路时自动拆分
- [ ] 锚点扩到第 6 章全章、第 7 章
- [ ] 用户自建锚点（上传自己的教材页）
- [ ] 移动端拍照后直接框选、本地缓存

---

## 致谢

- 教材锚点依据：童诗白、华成英《模拟电子技术基础》第 6 版，高等教育出版社
- 电路仿真：[Falstad CircuitJS](https://www.falstad.com/circuit/)
- 主办：河北工程大学计算机协会 / 夏野黑客松
