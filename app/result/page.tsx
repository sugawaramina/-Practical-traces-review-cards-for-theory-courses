'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { loadCapture, savePending } from '@/lib/store';
import type { CapturePayload } from '@/lib/store';
import type { CircuitNet, Level, MatchCandidate } from '@/lib/types';

const LEVELS: { id: Level; label: string }[] = [
  { id: 'novice', label: '刚学' },
  { id: 'once', label: '学过一遍' },
  { id: 'reviewing', label: '在复习' },
];

export default function ResultPage() {
  const router = useRouter();
  const [payload, setPayload] = useState<CapturePayload | null>(null);
  const [net, setNet] = useState<CircuitNet | null>(null);
  const [level, setLevel] = useState<Level>('novice');
  const [candidates, setCandidates] = useState<MatchCandidate[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setTick((t) => t + 1), 3000);
    return () => clearInterval(id);
  }, [loading]);

  const imageUrl = useMemo(
    () => (payload ? `data:image/jpeg;base64,${payload.imageBase64}` : null),
    [payload],
  );

  useEffect(() => {
    const p = loadCapture();
    if (!p) {
      router.replace('/capture');
      return;
    }
    setPayload(p);
    (async () => {
      try {
        const res = await fetch('/api/recognize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: p.imageBase64, hint: p.hint, region: p.region }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message ?? '识别失败');
        setNet(data as CircuitNet);
      } catch (e) {
        setErr(e instanceof Error ? e.message : '识别失败');
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  async function findAnchors() {
    if (!net) return;
    setMatching(true);
    setErr(null);
    try {
      const res = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circuitNet: net, hint: payload?.hint, level }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? '匹配失败');
      setCandidates(data.candidates as MatchCandidate[]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '匹配失败');
    } finally {
      setMatching(false);
    }
  }

  function openCard(c: MatchCandidate) {
    if (!net) return;
    savePending(net, candidates ?? [c]);
    router.push(`/result/card/${c.anchor.id}`);
  }

  if (loading) {
    const hints = [
      '正在读你画的线…',
      '正在确认哪几根线是连上的…',
      '正在比对教材里的电路结构…',
      '快了，模型在逐条核对连接…',
    ];
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center gap-5 p-6">
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="你上传的电路" className="max-h-56 w-auto rounded-2xl opacity-95" />
        )}
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" />
          <span className="text-sm text-neutral-600">{hints[tick % hints.length]}</span>
        </div>
        {tick >= 3 && <p className="text-xs text-neutral-400">已经等了约 {tick * 3} 秒，第一次识别会慢一些</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 p-6">
      <header className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">识别结果</h1>
        <a href="/capture" className="text-sm text-neutral-500 underline">
          重拍
        </a>
      </header>

      {err && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="overflow-hidden rounded-2xl bg-neutral-900">
          {imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="原图" className="block w-full" />
          )}
        </div>

        {net && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              识别置信度 {Math.round(net.confidence * 100)}%，改动后以你改的为准
            </div>

            {net.missing.length > 0 && (
              <p className="text-xs text-neutral-600">
                图上缺失：{net.missing.join('、')}
              </p>
            )}
            {net.notes && <p className="text-xs text-neutral-500">{net.notes}</p>}

            <ul className="space-y-1">
              {net.components.map((c, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-10 font-mono text-xs">{c.id}</span>
                  <span className="w-16 text-xs text-neutral-500">{c.type}</span>
                  <input
                    value={c.value ?? ''}
                    placeholder="值"
                    onChange={(e) => {
                      const next = structuredClone(net);
                      next.components[i].value = e.target.value || null;
                      setNet(next);
                    }}
                    className="w-20 rounded border border-neutral-300 px-2 py-1 text-xs"
                  />
                  <button
                    onClick={() => {
                      const next = structuredClone(net);
                      next.components.splice(i, 1);
                      setNet(next);
                    }}
                    className="text-xs text-neutral-400 hover:text-red-600"
                  >
                    删
                  </button>
                </li>
              ))}
            </ul>

            <p className="text-xs text-neutral-500">
              反馈支路：{net.topology.feedback.length ? net.topology.feedback.join('+') : '空'}
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 text-sm">
        <span className="text-neutral-600">你的水平：</span>
        {LEVELS.map((l) => (
          <button
            key={l.id}
            onClick={() => setLevel(l.id)}
            className={`rounded-full px-3 py-1 text-xs ${
              level === l.id ? 'bg-emerald-700 text-white' : 'border border-neutral-300 text-neutral-600'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <button
        onClick={findAnchors}
        disabled={!net || matching}
        className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
      >
        {matching ? '匹配中…' : '确认，找教材锚点'}
      </button>

      {candidates && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-neutral-600">
            {candidates.length ? '可能是这几节' : '没匹配到，换个说法或重新圈一下'}
          </h2>
          {candidates.map((c) => (
            <button
              key={c.anchor.id}
              onClick={() => openCard(c)}
              className="w-full rounded-2xl border border-neutral-200 bg-white p-4 text-left hover:border-emerald-500"
            >
              <div className="flex items-baseline justify-between">
                <span className="font-medium">{c.anchor.title}</span>
                <span className="text-xs text-neutral-400">{Math.round(c.score * 100)}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600">{c.reason}</p>
              <p className="mt-1 text-xs text-neutral-400">
                §{c.anchor.section} · {c.anchor.page ? `P${c.anchor.page}` : '页码待补'}
              </p>
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
