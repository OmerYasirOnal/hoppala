/**
 * When to ask the OS for its native store-review sheet (SKStoreReviewController / Play In-App Review).
 * Pure + DOM-free so the whole policy is unit-tested; persistence and the native call live elsewhere.
 *
 * Store rules this encodes: system sheet only (no "do you like it?" gating, no custom stars, no reward),
 * asked only at a happy, natural pause, never right after an ad, after real usage, at most once per app
 * version and never more often than every 30 days (Apple additionally caps it at 3 shows a year).
 */

export interface ReviewState {
  /** Distinct local calendar days the app was opened on. */
  days: number;
  /** Last day key (YYYY-MM-DD) counted in `days`. */
  lastDay?: string;
  /** App launches (sessions). */
  sessions: number;
  /** Finished runs (game-overs), any mode. */
  games: number;
  /** Epoch ms of the last review request we made, if any. */
  lastRequestAt?: number;
  /** App version the last request was made in. */
  lastRequestVersion?: string;
}

export const REVIEW_RULES = {
  minDays: 2,
  minSessions: 2,
  minGames: 5,
  cooldownMs: 30 * 24 * 60 * 60 * 1000,
  /** No request within this long after a rewarded ad closed. */
  adQuietMs: 20_000,
} as const;

export const emptyReviewState = (): ReviewState => ({ days: 0, sessions: 0, games: 0 });

/** Count an app launch: one more session, and one more day if this calendar day is new. */
export function recordLaunch(s: ReviewState, dayKey: string): ReviewState {
  const newDay = s.lastDay !== dayKey;
  return { ...s, sessions: s.sessions + 1, days: newDay ? s.days + 1 : s.days, lastDay: dayKey };
}

/** Count a finished run. */
export function recordGame(s: ReviewState): ReviewState {
  return { ...s, games: s.games + 1 };
}

/** Remember that we asked (call right before the native request). */
export function markRequested(s: ReviewState, now: number, version: string): ReviewState {
  return { ...s, lastRequestAt: now, lastRequestVersion: version };
}

/**
 * Whether this run's end is a "happy moment": a genuine new personal best (beating an existing one,
 * not a first-ever score) or reaching a zone never reached before.
 */
export function isHappyMoment(isRecord: boolean, previousBest: number, newZoneThisRun: boolean): boolean {
  return (isRecord && previousBest > 0) || newZoneThisRun;
}

export interface ReviewContext {
  now: number;
  version: string;
  /** A native store-review API is available (false on web / PWA). */
  native: boolean;
  happy: boolean;
  /** A rewarded ad is currently on screen / in flight. */
  adOpen: boolean;
  /** Epoch ms the last rewarded ad closed, if any this session. */
  lastAdAt?: number;
}

export function shouldRequestReview(s: ReviewState, c: ReviewContext): boolean {
  if (!c.native || !c.happy || c.adOpen) return false;
  if (c.lastAdAt !== undefined && c.now - c.lastAdAt < REVIEW_RULES.adQuietMs) return false;
  if (s.days < REVIEW_RULES.minDays || s.sessions < REVIEW_RULES.minSessions) return false;
  if (s.games < REVIEW_RULES.minGames) return false;
  if (s.lastRequestVersion === c.version) return false;
  if (s.lastRequestAt !== undefined && c.now - s.lastRequestAt < REVIEW_RULES.cooldownMs) return false;
  return true;
}

/** Defensive parse of a persisted state (bad/old JSON → fresh state, never throws). */
export function parseReviewState(raw: string | null): ReviewState {
  try {
    if (!raw) return emptyReviewState();
    const v = JSON.parse(raw) as Partial<ReviewState>;
    const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
    const s: ReviewState = { days: n(v.days), sessions: n(v.sessions), games: n(v.games) };
    if (typeof v.lastDay === 'string') s.lastDay = v.lastDay;
    if (typeof v.lastRequestAt === 'number' && Number.isFinite(v.lastRequestAt)) s.lastRequestAt = v.lastRequestAt;
    if (typeof v.lastRequestVersion === 'string') s.lastRequestVersion = v.lastRequestVersion;
    return s;
  } catch {
    return emptyReviewState();
  }
}
