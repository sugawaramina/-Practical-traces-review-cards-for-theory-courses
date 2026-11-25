import { NextResponse } from 'next/server';
import anchors from '@/data/anchors/ch6.json';
import { matchAnchors } from '@/lib/match';
import type { Anchor, CircuitNet } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  let body: { circuitNet?: CircuitNet; hint?: string; level?: 'novice' | 'once' | 'reviewing' };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'BAD_JSON', message: '请求体不是合法 JSON' } }, { status: 400 });
  }

  if (!body.circuitNet?.topology) {
    return NextResponse.json({ error: { code: 'NO_NET', message: '缺少 circuitNet' } }, { status: 400 });
  }

  const candidates = matchAnchors(body.circuitNet, anchors as Anchor[], body.hint, body.level);
  return NextResponse.json({ candidates });
}
