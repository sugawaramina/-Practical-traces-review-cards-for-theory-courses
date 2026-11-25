'use client';

import type { Card, CircuitNet, MatchCandidate } from './types';

const CAPTURE_KEY = 'pt:capture';
const CARDS_KEY = 'pt:cards';
const PENDING_KEY = 'pt:pending';

export interface CapturePayload {
  imageBase64: string;
  region: { x: number; y: number; w: number; h: number } | null;
  hint: string;
  createdAt: string;
}

export function saveCapture(p: CapturePayload) {
  sessionStorage.setItem(CAPTURE_KEY, JSON.stringify(p));
}

export function loadCapture(): CapturePayload | null {
  const raw = sessionStorage.getItem(CAPTURE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CapturePayload;
  } catch {
    return null;
  }
}

/** 从 /result 跳到卡片页时，把识别结果和命中候选一起带过去 */
export function savePending(net: CircuitNet, candidates: MatchCandidate[]) {
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ net, candidates }));
}

export function loadPending(): { net: CircuitNet; candidates: MatchCandidate[] } | null {
  const raw = sessionStorage.getItem(PENDING_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadCards(): Card[] {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(CARDS_KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as Card[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveCards(cards: Card[]) {
  localStorage.setItem(CARDS_KEY, JSON.stringify(cards));
}

export function upsertCard(card: Card) {
  const list = loadCards().filter((c) => c.id !== card.id);
  list.push(card);
  saveCards(list);
}
