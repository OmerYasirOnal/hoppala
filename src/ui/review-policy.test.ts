import { describe, it, expect } from 'vitest';
import {
  shouldRequestReview,
  recordLaunch,
  recordGame,
  markRequested,
  isHappyMoment,
  parseReviewState,
  emptyReviewState,
  REVIEW_RULES,
  type ReviewState,
  type ReviewContext,
} from './review-policy';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 4, 12);

/** A player who opened the app on 2 days and finished 5 runs. */
const eligible = (): ReviewState => {
  let s = emptyReviewState();
  s = recordLaunch(s, '2026-12-01');
  s = recordLaunch(s, '2026-12-03');
  for (let i = 0; i < 5; i++) s = recordGame(s);
  return s;
};
const ctx = (over: Partial<ReviewContext> = {}): ReviewContext => ({
  now: NOW, version: '1.11.0', native: true, happy: true, adOpen: false, ...over,
});

describe('recordLaunch / recordGame', () => {
  it('counts sessions every launch but days only once per calendar day', () => {
    let s = emptyReviewState();
    s = recordLaunch(s, '2026-12-01');
    s = recordLaunch(s, '2026-12-01');
    expect(s).toMatchObject({ sessions: 2, days: 1 });
    s = recordLaunch(s, '2026-12-02');
    expect(s).toMatchObject({ sessions: 3, days: 2, lastDay: '2026-12-02' });
  });
  it('counts games', () => {
    expect(recordGame(recordGame(emptyReviewState())).games).toBe(2);
  });
});

describe('isHappyMoment', () => {
  it('a beaten existing best is happy', () => expect(isHappyMoment(true, 120, false)).toBe(true));
  it('a first-ever score is not a record moment', () => expect(isHappyMoment(true, 0, false)).toBe(false));
  it('a new zone is happy even without a record', () => expect(isHappyMoment(false, 300, true)).toBe(true));
  it('an ordinary death is not happy', () => expect(isHappyMoment(false, 300, false)).toBe(false));
});

describe('shouldRequestReview', () => {
  it('asks an eligible player at a happy moment', () => {
    expect(shouldRequestReview(eligible(), ctx())).toBe(true);
  });
  it('never on web / PWA', () => {
    expect(shouldRequestReview(eligible(), ctx({ native: false }))).toBe(false);
  });
  it('never on a non-happy game over', () => {
    expect(shouldRequestReview(eligible(), ctx({ happy: false }))).toBe(false);
  });
  it('never while an ad is open', () => {
    expect(shouldRequestReview(eligible(), ctx({ adOpen: true }))).toBe(false);
  });
  it('never within 20 s after a rewarded ad, fine after', () => {
    expect(shouldRequestReview(eligible(), ctx({ lastAdAt: NOW - 19_999 }))).toBe(false);
    expect(shouldRequestReview(eligible(), ctx({ lastAdAt: NOW - REVIEW_RULES.adQuietMs }))).toBe(true);
  });
  it('needs at least 2 distinct days', () => {
    let s = emptyReviewState();
    for (let i = 0; i < 4; i++) s = recordLaunch(s, '2026-12-04');
    for (let i = 0; i < 20; i++) s = recordGame(s);
    expect(shouldRequestReview(s, ctx())).toBe(false);
  });
  it('needs at least 5 games', () => {
    const s = { ...eligible(), games: 4 };
    expect(shouldRequestReview(s, ctx())).toBe(false);
  });
  it('once per version', () => {
    const s = markRequested(eligible(), NOW - 400 * DAY, '1.11.0');
    expect(shouldRequestReview(s, ctx())).toBe(false);
    expect(shouldRequestReview(s, ctx({ version: '1.12.0' }))).toBe(true);
  });
  it('at least 30 days between requests, even across versions', () => {
    const s = markRequested(eligible(), NOW - 29 * DAY, '1.10.0');
    expect(shouldRequestReview(s, ctx())).toBe(false);
    const t = markRequested(eligible(), NOW - 30 * DAY, '1.10.0');
    expect(shouldRequestReview(t, ctx())).toBe(true);
  });
});

describe('parseReviewState', () => {
  it('round-trips', () => {
    const s = markRequested(eligible(), NOW, '1.11.0');
    expect(parseReviewState(JSON.stringify(s))).toEqual(s);
  });
  it('bad / missing input → fresh state', () => {
    expect(parseReviewState(null)).toEqual(emptyReviewState());
    expect(parseReviewState('{not json')).toEqual(emptyReviewState());
    expect(parseReviewState('{"days":-3,"games":"x"}')).toEqual(emptyReviewState());
  });
});
