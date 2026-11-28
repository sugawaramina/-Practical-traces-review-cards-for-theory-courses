'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { loadCards, saveCapture } from '@/lib/store';
import type { Card } from '@/lib/types';

export default function Home() {
  const router = useRouter();
  const [cards, setCards] = useState<Card[]>([]);
  const [sampling, setSampling] = useState(false);

  useEffect(() => {
    setCards(loadCards());
  }, []);

  async function trySample() {
    setSampling(true);
    try {
      const res = await fetch('/sample.jpg');
      const blob = await res.blob();
      const dataUrl: string = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = reject;
        fr.readAsDataURL(blob);
      });
      saveCapture({
        imageBase64: dataUrl.split(',')[1] ?? '',
        region: null,
        hint: '这里不知道该接什么',
        createdAt: new Date().toISOString(),
      });
      router.push('/result');
    } catch {
      setSampling(false);
    }
  }

  const due = cards.filter(
    (c) => c.state === 'learning' && c.dueAt && new Date(c.dueAt) <= new Date(),
  ).length;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 p-6">
      <header className="pt-8">
        <p className="text-xs tracking-[0.3em] text-neutral-400">PRACTICAL TRACES · 手迹卡</p>
        <h1 className="mt-4 text-3xl font-semibold leading-snug">
          画电路卡住的那一刻，
          <br />
          把它变成一张明天还会看的卡。
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-neutral-600">
          不用打字描述整道题。拍张照片，圈出你不确定的那根线，
          它会告诉你这是童诗白第几章的哪个知识点 —— 然后给你一张卡。
        </p>
      </header>

      <div className="flex flex-col gap-3">
        <a
          href="/capture"
          className="rounded-xl bg-emerald-700 px-5 py-4 text-center text-sm font-medium text-white"
        >
          拍一张，圈出卡点
        </a>
        <a
          href="/review"
          className="rounded-xl border border-neutral-300 px-5 py-4 text-center text-sm text-neutral-700"
        >
          {due > 0 ? `今天有 ${due} 张要复习` : '看看复习队列'}
        </a>
        <button
          onClick={trySample}
          disabled={sampling}
          className="text-center text-xs text-neutral-500 underline underline-offset-4 disabled:opacity-50"
        >
          {sampling ? '正在准备示例…' : '没有手绘照片？用一张示例草稿试试 →'}
        </button>
      </div>

      <section className="mt-4 space-y-5 border-t border-neutral-200 pt-6">
        <h2 className="text-xs tracking-widest text-neutral-400">它是怎么做的</h2>

        <div className="flex gap-4">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs text-white">
            1
          </span>
          <div>
            <p className="text-sm font-medium">拍下来，只圈那一处</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              圈住你不确定的那根线就行，不用描述整道题。可以再补一句话。
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs text-white">
            2
          </span>
          <div>
            <p className="text-sm font-medium">它认出电路的结构</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              输入电阻、反馈电容、同相端接地 —— 认错的地方你可以直接改。
              虚线、留白的地方它不会替你补。
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs text-white">
            3
          </span>
          <div>
            <p className="text-sm font-medium">落到教材的某一节</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              最多三个候选，按"你现在大概学到哪"排序，并说明为什么是它。
              翻面是讲解、公式、页码，还有一个能在浏览器里跑起来的电路。
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-auto pb-4 text-xs text-neutral-400">
        锚点基于 童诗白《模拟电子技术基础》第 6 版 · 第 6 章
      </footer>
    </main>
  );
}
