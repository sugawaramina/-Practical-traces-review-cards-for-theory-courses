'use client';

import { useEffect, useState } from 'react';
import { loadCards } from '@/lib/store';
import type { Card } from '@/lib/types';

function dueList(cards: Card[], now = new Date()): Card[] {
  return cards.filter((c) => c.state === 'learning' && c.dueAt && new Date(c.dueAt) <= now);
}

export default function ReviewPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [tab, setTab] = useState<'today' | 'history'>('today');

  useEffect(() => {
    setCards(loadCards());
  }, []);

  const due = dueList(cards);
  const known = cards.filter((c) => c.state === 'known');

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 p-6">
      <header className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">复习</h1>
        <a href="/capture" className="text-sm text-neutral-500 underline">
          画一道新的
        </a>
      </header>

      <div className="flex gap-2 text-sm">
        <button
          onClick={() => setTab('today')}
          className={`rounded-full px-4 py-1.5 ${tab === 'today' ? 'bg-emerald-700 text-white' : 'border border-neutral-300'}`}
        >
          今日队列 {due.length}
        </button>
        <button
          onClick={() => setTab('history')}
          className={`rounded-full px-4 py-1.5 ${tab === 'history' ? 'bg-emerald-700 text-white' : 'border border-neutral-300'}`}
        >
          历史卡组 {known.length}
        </button>
      </div>

      {tab === 'today' &&
        (due.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-300 bg-white/60 p-10 text-center">
            <p className="text-sm text-neutral-600">今天没有要复习的卡。</p>
            <p className="mt-1 text-xs text-neutral-400">去画一道题吧。</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {due.map((c) => (
              <li key={c.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <p className="text-sm">{c.front}</p>
                <p className="mt-1 text-xs text-neutral-400">{c.anchorId}</p>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'history' &&
        (known.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-300 bg-white/60 p-10 text-center">
            <p className="text-sm text-neutral-600">还没有"会了"的卡。</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {known.map((c) => (
              <li key={c.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <p className="text-sm">{c.front}</p>
                <p className="mt-1 text-xs text-neutral-400">
                  {c.sourcePage ? `P${c.sourcePage}` : ''} · {c.anchorId}
                </p>
              </li>
            ))}
          </ul>
        ))}
    </main>
  );
}
