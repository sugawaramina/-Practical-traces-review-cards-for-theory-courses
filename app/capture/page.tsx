'use client';

import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveCapture } from '@/lib/store';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

async function compress(file: File, maxEdge = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 canvas');
  ctx.drawImage(bitmap, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return dataUrl.split(',')[1] ?? '';
}

export default function CapturePage() {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const [rect, setRect] = useState<Rect | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const fileRef = useRef<File | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  const onPick = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    setRect(null);
    fileRef.current = file;
    setPreview(URL.createObjectURL(file));
  }, []);

  function pos(e: React.PointerEvent) {
    const el = boxRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  }

  function down(e: React.PointerEvent) {
    const p = pos(e);
    if (!p) return;
    dragRef.current = p;
    setRect({ x: p.x, y: p.y, w: 0, h: 0 });
  }

  function move(e: React.PointerEvent) {
    const start = dragRef.current;
    const p = pos(e);
    if (!start || !p) return;
    setRect({
      x: Math.min(start.x, p.x),
      y: Math.min(start.y, p.y),
      w: Math.abs(p.x - start.x),
      h: Math.abs(p.y - start.y),
    });
  }

  function up() {
    dragRef.current = null;
    setRect((r) => (r && (r.w < 0.02 || r.h < 0.02) ? null : r));
  }

  async function submit() {
    const file = fileRef.current;
    if (!file) {
      setErr('先选一张照片');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const imageBase64 = await compress(file);
      saveCapture({
        imageBase64,
        region: rect,
        hint: hint.trim(),
        createdAt: new Date().toISOString(),
      });
      router.push('/result');
    } catch (e) {
      setErr(e instanceof Error ? e.message : '处理图片失败');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 p-6">
      <header className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">拍下来，圈出卡住的地方</h1>
        <a href="/" className="text-sm text-neutral-500 underline">
          返回
        </a>
      </header>

      {!preview && (
        <label className="flex h-64 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 bg-white text-neutral-500">
          <span className="text-3xl">＋</span>
          <span className="text-sm">拍一张，或从相册选</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => onPick(e.target.files?.[0])}
          />
        </label>
      )}

      {preview && (
        <div
          ref={boxRef}
          className="relative touch-none select-none overflow-hidden rounded-2xl bg-neutral-900"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="手绘电路" className="block w-full" draggable={false} />
          {rect && (
            <div
              className="pointer-events-none absolute border-2 border-emerald-400 bg-emerald-400/15"
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.w * 100}%`,
                height: `${rect.h * 100}%`,
              }}
            />
          )}
        </div>
      )}

      {preview && (
        <p className="text-xs text-neutral-500">
          在图上拖一个框，圈出你不确定的地方（可以只圈那一根线）。不圈也能继续。
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label className="text-sm text-neutral-600">哪里卡住了？（可不填）</label>
        <input
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder='比如"这里不知道该接什么"'
          className="rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500"
          maxLength={80}
        />
      </div>

      {err && <p className="text-sm text-red-600">{err}</p>}

      <div className="mt-auto flex gap-3">
        {preview && (
          <button
            onClick={() => {
              setPreview(null);
              setRect(null);
              fileRef.current = null;
            }}
            className="rounded-xl border border-neutral-300 px-5 py-3 text-sm"
          >
            重选
          </button>
        )}
        <button
          onClick={submit}
          disabled={busy || !preview}
          className="flex-1 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? '处理中…' : '识别这张图'}
        </button>
      </div>
    </main>
  );
}
