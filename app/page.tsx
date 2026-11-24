export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 p-8">
      <p className="text-sm tracking-widest text-neutral-500">PRACTICAL TRACES</p>
      <h1 className="text-3xl font-semibold leading-snug">
        画电路卡住的那一刻，
        <br />
        把它变成一张明天还会看的卡。
      </h1>
      <p className="text-neutral-600">
        脚手架已就绪。T2 上传 / T3 识别 / T4 锚点 / T5 队列 按 TASKS/ 里的任务包并行开发。
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-neutral-700">
        <li>拍照 → 圈出卡点</li>
        <li>识别电路 → 可表单修正</li>
        <li>匹配 ≤3 个教材锚点</li>
        <li>正面一句提问 / 背面讲解</li>
        <li>自评 → 1 / 3 / 7 天后再问</li>
      </ol>
    </main>
  );
}
