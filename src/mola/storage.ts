import { emptyProgress } from './scheduler';
import type { CardState, MolaSet, SetProgress } from './types';

const SET_KEY = 'hoppala:mola:set:v1';
const PROGRESS_PREFIX = 'hoppala:mola:progress:v1:';

const VALID_SETS: readonly MolaSet[] = ['en', 'flags', 'kana'];

let memSet: MolaSet | null = null;
const memProgress: Partial<Record<MolaSet, string>> = {};

function whole(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : undefined;
}

export function isMolaSet(v: unknown): v is MolaSet {
  return typeof v === 'string' && (VALID_SETS as readonly string[]).includes(v);
}

export function loadMolaSet(): MolaSet {
  if (memSet) return memSet;
  try {
    const raw = localStorage.getItem(SET_KEY);
    if (isMolaSet(raw)) return raw;
  } catch {
    /* private mode */
  }
  return 'en';
}

export function saveMolaSet(set: MolaSet): void {
  memSet = set;
  try {
    localStorage.setItem(SET_KEY, set);
  } catch {
    /* private mode / quota */
  }
}

export function parseSetProgress(raw: string | null): SetProgress {
  if (!raw) return emptyProgress();
  try {
    const v = JSON.parse(raw) as Partial<SetProgress>;
    if (!v || typeof v !== 'object') return emptyProgress();
    const asked = whole(v.asked) ?? 0;
    const nextNew = whole(v.nextNew) ?? 0;
    const lastId = typeof v.lastId === 'string' && v.lastId.length > 0 ? v.lastId : null;
    const cards: Record<string, CardState> = {};
    if (v.cards && typeof v.cards === 'object') {
      for (const [id, c] of Object.entries(v.cards)) {
        if (!c || typeof c !== 'object') continue;
        const streak = whole((c as Partial<CardState>).streak);
        const dueAt = whole((c as Partial<CardState>).dueAt);
        if (streak !== undefined && dueAt !== undefined) cards[id] = { streak, dueAt };
      }
    }
    return { asked, nextNew, lastId, cards };
  } catch {
    return emptyProgress();
  }
}

export function loadSetProgress(set: MolaSet): SetProgress {
  try {
    const raw = memProgress[set] ?? localStorage.getItem(PROGRESS_PREFIX + set);
    return parseSetProgress(raw);
  } catch {
    return parseSetProgress(memProgress[set] ?? null);
  }
}

export function saveSetProgress(set: MolaSet, progress: SetProgress): void {
  const json = JSON.stringify(progress);
  try {
    localStorage.setItem(PROGRESS_PREFIX + set, json);
    delete memProgress[set];
  } catch {
    memProgress[set] = json;
  }
}

/** Test helper: drop in-memory fallback between isolated cases. */
export function clearMolaMemory(): void {
  memSet = null;
  delete memProgress.en;
  delete memProgress.flags;
  delete memProgress.kana;
}
