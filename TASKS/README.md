# TASKS · 五人并行任务包

> 每个包都是**自包含**的：目标、可改目录、输入、输出、验收、禁止。拿着这一份就能开工，不需要读别人的代码。
> 契约见 `lib/types.ts` 与 `PRD.md §4`。**契约是只读的**——要改，先找主开发。

## 全局铁律

1. **目录即边界**：只改任务包"可改目录"里列出的东西。需要别人的文件，提 PR 说明，不要直接改。
2. **锁版本**：`pnpm-lock.yaml` 只有主开发能动。新增依赖必须先在群里说，由主开发装。
3. **每天 22:00 前**跑一次 `pnpm build`，红了当天修完，不允许带着红叉睡觉。
4. **分支**：`feat/T<n>` → PR → 主开发合并。不要直接推 `main`。
5. **验收标准是硬的**：达不到就是没做完，不许"差不多"。
6. 不许引入新的 UI 框架、状态库、图表库。这个项目靠 Next.js + Tailwind 就够。

## 路由归属

| 路由 | 归属 | 说明 |
|---|---|---|
| `/` | 主开发 | 落地页 |
| `/capture` | T2 | 拍照 / 上传 / 圈选 |
| `/result` | T3 | 识别结果 + 表单修正 |
| `/result/card/[id]` | T4 | 卡片正反面 |
| `/review` | T5 | 今日队列 + 历史卡组 |

## 环境准备（每人都要做一遍）

```powershell
# 把 node 加进 PATH（DSH 自带运行时，不在系统 PATH 里）
$env:PATH = 'C:\Users\wangz\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin;' + $env:PATH

cd 'F:\02_Design products\hackthon\“Practical traces” review cards for theory courses'
node 'C:\Users\wangz\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs' install --store-dir 'F:\02_Design products\hackthon\.pnpm-store'
node 'C:\Users\wangz\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs' dev
```

看到 `▲ Next.js 15.5.29` 和 `Local: http://localhost:3000` 就是成功。

## 任务一览

| # | 任务 | 目录 | 难度 | 依赖 |
|---|---|---|---|---|
| T1 | 部署与预览链接 | `vercel.json`, `.env.example`, `README.md` | 低 | 无 |
| T2 | 拍照上传 + 圈选 | `app/capture/`, `components/upload/`, `lib/image.ts` | 中 | 无 |
| T3 | 识别接口 + 修正表单 | `app/api/recognize/`, `app/result/`, `components/edit/`, `lib/vlm.ts` | 高 | T4 的 types |
| T4 | 锚点库 + 匹配 + 卡片 | `data/anchors/`, `lib/match.ts`, `app/api/match/`, `app/result/card/` | 高 | 无 |
| T5 | 队列 + 自评 + 历史 | `lib/srs.ts`, `components/queue/`, `app/review/` | 中 | 无 |
