'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import anchors from '@/data/anchors/ch6.json';
import MathText from '@/components/MathText';
import { extractValues, urlForTemplate } from '@/lib/falstad';
import { loadPending, upsertCard } from '@/lib/store';
import { loadCapture } from '@/lib/store';
import type { Anchor, Card, CircuitNet } from '@/lib/types';

function dueAfter(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export default function CardPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [flipped, setFlipped] = useState(false);
  const [net, setNet] = useState<CircuitNet | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [region, setRegion] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const anchor = (anchors as Anchor[]).find((a) => a.id === params.id);

  // 参考电路：优先用学生图里标出的 R、C 数值，没有就用示例值
  const extracted = extractValues(net);
  const usingDefaults = extracted.r === null || extracted.c === null;
  const simUrl = anchor
    ? urlForTemplate(anchor.falstadTemplate, {
        r: extracted.r ?? 1000,
        c: extracted.c ?? 5.8e-6,
      })
    : null;

  useEffect(() => {
    const p = loadPending();
    setNet(p?.net ?? null);
    const cap = loadCapture();
    if (cap) {
      setPhoto(`data:image/jpeg;base64,${cap.imageBase64}`);
      setRegion(cap.region ?? null);
    }
  }, []);

  if (!anchor) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p>没找到这个锚点。</p>
        <a href="/capture" className="text-emerald-700 underline">
          重新来一次
        </a>
      </main>
    );
  }

  function selfEval(known: boolean) {
    const card: Card = {
      id: `c_${anchor!.id}_${Date.now()}`,
      anchorId: anchor!.id,
      front: anchor!.cardFront,
      back: anchor!.cardBack,
      sourcePage: anchor!.page,
      falstadUrl: simUrl,
      state: known ? 'known' : 'learning',
      dueAt: known ? null : dueAfter(1),
      selfEval: known ? 'known' : 'unknown',
      createdAt: new Date().toISOString(),
      photoRef: null,
    };
    upsertCard(card);
    router.push('/review');
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-5 p-6">
      <header className="flex items-baseline justify-between">
        <span className="text-xs tracking-widest text-neutral-400">复习卡</span>
        <a href="/result" className="text-sm text-neutral-500 underline">
          返回
        </a>
      </header>

      <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
        <p className="text-xs text-neutral-400">卡点</p>

        {photo && (
          <div className="relative mt-2 overflow-hidden rounded-xl bg-neutral-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="你的草稿" className="block w-full" />
            {region && (
              <div
                className="pointer-events-none absolute border-2 border-emerald-400"
                style={{
                  left: `${region.x * 100}%`,
                  top: `${region.y * 100}%`,
                  width: `${region.w * 100}%`,
                  height: `${region.h * 100}%`,
                }}
              />
            )}
          </div>
        )}

        <h1 className="mt-2 text-lg font-medium leading-relaxed">{anchor.cardFront}</h1>

        {!flipped && (
          <button
            onClick={() => setFlipped(true)}
            className="mt-6 w-full rounded-xl bg-neutral-900 px-5 py-3 text-sm text-white"
          >
            翻面看教材
          </button>
        )}

        {flipped && (
          <div className="mt-6 border-t border-dashed border-neutral-200 pt-5">
            <p className="text-xs text-neutral-400">教材锚点</p>
            <p className="mt-1 text-sm font-medium">
              §{anchor.section} {anchor.title}
              {anchor.page ? ` · P${anchor.page}` : ''}
            </p>
            <MathText text={anchor.cardBack} className="mt-3 space-y-1 text-sm text-neutral-700" />

            {simUrl && (
              <div className="mt-4">
                <a
                  href={simUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block rounded-lg border border-emerald-600 px-4 py-2 text-sm text-emerald-800"
                >
                  看看接上之后会怎样 ↗
                </a>
                <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                  这是 §{anchor.section} 的标准电路（参考版本）。
                  {usingDefaults
                    ? '你的草稿里没标数值，参数用示例值 1kΩ / 5.8μF。'
                    : '参数取自你草稿里标注的数值。'}
                </p>
              </div>
            )}

            {net && (
              <p className="mt-4 text-xs text-neutral-400">
                你画的结构：输入 {net.topology.inputSeries.join('+') || '—'} · 反馈{' '}
                {net.topology.feedback.join('+') || '空'}
              </p>
            )}
          </div>
        )}
      </div>

      {flipped && (
        <div className="flex gap-3">
          <button
            onClick={() => selfEval(false)}
            className="flex-1 rounded-xl border border-neutral-300 px-5 py-3 text-sm"
          >
            没会，明天再问
          </button>
          <button
            onClick={() => selfEval(true)}
            className="flex-1 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-medium text-white"
          >
            会了
          </button>
        </div>
      )}

      <p className="text-xs text-neutral-400">
        出处：{anchor.book}
      </p>
    </main>
  );
}
