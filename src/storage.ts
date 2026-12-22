import type { CloudSave } from './online/types';
import { ZONES } from './game/zones';
import { parseReviewState, type ReviewState } from './ui/review-policy';

const DEFAULT_KEY = 'hoppala:v1';
let saveKey = DEFAULT_KEY;
/** Store-review counters live under their own key: local-only, never cloud-synced, kept across resetSave. */
const REVIEW_KEY = 'hoppala:review:v1';

/** The session's save while localStorage rejects writes (private mode, full quota). */
let unsaved: string | null = null;

/** Switch the localStorage key (e.g. separate key for ?mola runs). */
export function setSaveKey(key: string): void {
  saveKey = key;
  unsaved = null;
}

export interface Save {
  best: number;
  muted: boolean;
  dailyBest?: { key: string; score: number };
  todayBest?: { key: string; score: number }; // best free run of one day; local only
  name?: string;
  onboarded?: boolean;
  lang?: 'tr' | 'en' | 'system';
  haptics?: boolean;
  music?: boolean;
  sensitivity?: number;
  maxZone?: number;
  updatedAt?: number;
}

/** A usable whole number from a possibly damaged save; undefined when there is none. */
function count(v: unknown, max = Number.MAX_SAFE_INTEGER): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : undefined;
}

function read(): Save {
  try {
    const raw = unsaved ?? localStorage.getItem(saveKey);
    if (!raw) return { best: 0, muted: false };
    const v = JSON.parse(raw) as Partial<Save>;
    const save: Save = { best: count(v.best) ?? 0, muted: v.muted === true };
    for (const field of ['dailyBest', 'todayBest'] as const) {
      const db = v[field];
      const score = db && typeof db === 'object' ? count(db.score) : undefined;
      if (db && typeof db.key === 'string' && score !== undefined) save[field] = { key: db.key, score };
    }
    if (typeof v.name === 'string') save.name = v.name;
    if (v.onboarded === true) save.onboarded = true;
    if (v.lang === 'tr' || v.lang === 'en' || v.lang === 'system') save.lang = v.lang;
    if (typeof v.haptics === 'boolean') save.haptics = v.haptics;
    if (typeof v.music === 'boolean') save.music = v.music;
    // the settings slider's range: 0 would freeze steering
    if (typeof v.sensitivity === 'number' && Number.isFinite(v.sensitivity)) {
      save.sensitivity = Math.min(2, Math.max(0.5, v.sensitivity));
    }
    const maxZone = count(v.maxZone, ZONES.length - 1);
    if (maxZone !== undefined) save.maxZone = maxZone;
    if (typeof v.updatedAt === 'number') save.updatedAt = v.updatedAt;
    return save;
  } catch {
    return { best: 0, muted: false };
  }
}

function write(save: Save): void {
  const json = JSON.stringify(save);
  try {
    localStorage.setItem(saveKey, json);
    unsaved = null;
  } catch {
    unsaved = json; // private mode / quota — play on, and retry with the next write
  }
}

export function loadSave(): Save {
  return read();
}

export function saveBest(best: number): void {
  const s = read();
  write({ ...s, best: Math.max(best, s.best) }); // a cloud sync may have raised it mid-run
}

export function saveMuted(muted: boolean): void {
  write({ ...read(), muted });
}

function saveDayBest(field: 'dailyBest' | 'todayBest', key: string, score: number): void {
  const s = read();
  const prior = s[field]?.key === key ? s[field].score : 0;
  write({ ...s, [field]: { key, score: Math.max(score, prior) } });
}

/** Best score on the daily course of day `key`. */
export function saveDailyBest(key: string, score: number): void {
  saveDayBest('dailyBest', key, score);
}

/** Best free run of day `key`. */
export function saveTodayBest(key: string, score: number): void {
  saveDayBest('todayBest', key, score);
}

export function saveName(name: string): void {
  write({ ...read(), name, updatedAt: Date.now() });
}

export function saveOnboarded(): void {
  write({ ...read(), onboarded: true });
}

export function saveLang(lang: 'tr' | 'en' | 'system'): void {
  write({ ...read(), lang });
}

export function saveHaptics(on: boolean): void {
  write({ ...read(), haptics: on });
}

export function saveMusic(on: boolean): void {
  write({ ...read(), music: on });
}

export function saveSensitivity(sensitivity: number): void {
  write({ ...read(), sensitivity });
}

export function saveMaxZone(maxZone: number): void {
  const s = read();
  write({ ...s, maxZone: Math.max(maxZone, s.maxZone ?? 0) });
}

export function resetSave(): void {
  unsaved = null;
  try {
    localStorage.removeItem(saveKey);
  } catch {
    /* ignore */
  }
}

export function loadReview(): ReviewState {
  try {
    return parseReviewState(localStorage.getItem(REVIEW_KEY));
  } catch {
    return parseReviewState(null);
  }
}

export function saveReview(state: ReviewState): void {
  try {
    localStorage.setItem(REVIEW_KEY, JSON.stringify(state));
  } catch {
    /* private mode / quota — ignore */
  }
}

/** Snapshot of the cloud-syncable fields. */
export function toCloudSave(): CloudSave {
  const s = read();
  return { name: s.name ?? '', best: s.best, dailyBest: s.dailyBest, maxZone: s.maxZone ?? 0, updatedAt: s.updatedAt ?? 0 };
}

/** Write an already-merged CloudSave back, preserving local-only fields (muted/onboarded/lang/haptics/music). */
export function writeCloudSave(c: CloudSave): void {
  const s = read();
  write({
    ...s,
    name: c.name || s.name,
    best: Math.max(c.best, s.best),
    dailyBest: c.dailyBest,
    maxZone: Math.max(c.maxZone ?? 0, s.maxZone ?? 0),
    updatedAt: c.updatedAt,
  });
}
