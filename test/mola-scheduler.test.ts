import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../src/core/rng';
import { ENGLISH_WORDS, englishItems } from '../src/mola/content/en';
import { FLAG_ITEMS, flagItems } from '../src/mola/content/flags';
import { KANA_ITEMS, kanaItems } from '../src/mola/content/kana';
import { loadMolaItems } from '../src/mola/content';
import { emptyProgress, nextQuestion, pickDistractor, recordAnswer } from '../src/mola/scheduler';
import type { SetProgress } from '../src/mola/types';
import { clearMolaMemory, loadMolaSet, loadSetProgress, parseSetProgress, saveMolaSet, saveSetProgress } from '../src/mola/storage';

describe('mola content', () => {
  it('has 48 unique English concrete nouns with one emoji and one Turkish translation, fitting 320 px buttons', () => {
    expect(ENGLISH_WORDS).toHaveLength(48);
    const ids = new Set(ENGLISH_WORDS.map((w) => w.id));
    const ens = new Set(ENGLISH_WORDS.map((w) => w.en.toLowerCase()));
    const trs = new Set(ENGLISH_WORDS.map((w) => w.tr.toLowerCase()));
    const emojis = new Set(ENGLISH_WORDS.map((w) => w.emoji));
    expect(ids.size).toBe(48);
    expect(ens.size).toBe(48);
    expect(trs.size).toBe(48);
    expect(emojis.size).toBe(48);
    for (const w of ENGLISH_WORDS) {
      expect(w.emoji.trim().length).toBeGreaterThan(0);
      expect(w.tr.trim().length).toBeGreaterThan(0);
      expect(w.en.trim().length).toBeGreaterThan(0);
      expect(w.en.includes(' ')).toBe(false);
      expect(w.en.length).toBeLessThanOrEqual(11);
    }
  });

  it('loads all three sets lazily in both Turkish and English', async () => {
    expect(FLAG_ITEMS.length).toBe(30);
    expect(KANA_ITEMS.length).toBe(15);
    const enTr = await loadMolaItems('en', 'tr');
    const flagsTr = await loadMolaItems('flags', 'tr');
    const flagsEn = await loadMolaItems('flags', 'en');
    const kana = await loadMolaItems('kana', 'en');
    expect(enTr).toHaveLength(48);
    expect(flagsTr[0]!.answer).toBe('Japonya');
    expect(flagsEn[0]!.answer).toBe('Japan');
    expect(kana).toHaveLength(15);
    expect(enTr.find((i) => i.id === 'bridge')?.pair).toBe('bridge = köprü');
  });
});

describe('mola scheduler', () => {
  const items = englishItems();

  it('brings a wrong item back after exactly two other questions', () => {
    const rng = mulberry32(1);
    let prog = emptyProgress();
    const q0 = nextQuestion(items, prog, rng);
    expect(q0.item.id).toBe(items[0]!.id);
    prog = recordAnswer(items, prog, q0.item.id, false); // wrong

    const q1 = nextQuestion(items, prog, rng);
    expect(q1.item.id).toBe(items[1]!.id);
    prog = recordAnswer(items, prog, q1.item.id, true);

    const q2 = nextQuestion(items, prog, rng);
    expect(q2.item.id).toBe(items[6]!.id); // q1 was right at first sight: five steps harder
    prog = recordAnswer(items, prog, q2.item.id, true);

    // Two other questions (q1, q2) passed: item 0 is due now!
    const q3 = nextQuestion(items, prog, rng);
    expect(q3.item.id).toBe(items[0]!.id);
  });

  /** Other questions asked (all answered right) before `id` comes up again. */
  function othersUntil(id: string, start: SetProgress): { others: number; prog: SetProgress } {
    const rng = mulberry32(2);
    let prog = start;
    for (let others = 0; others < 60; others++) {
      const q = nextQuestion(items, prog, rng);
      if (q.item.id === id) return { others, prog };
      prog = recordAnswer(items, prog, q.item.id, true);
    }
    throw new Error('never came back');
  }

  it('brings a missed item back after 2 others, then 4, 8 and 16 as it is answered right', () => {
    const id = items[0]!.id;
    let prog = recordAnswer(items, emptyProgress(), id, false);
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      const next = othersUntil(id, prog);
      gaps.push(next.others);
      prog = recordAnswer(items, next.prog, id, true);
    }
    expect(gaps.slice(0, 3)).toEqual([2, 4, 8]);
    expect(gaps[3]).toBeGreaterThanOrEqual(16); // may wait a little behind items that were due earlier
    expect(gaps[3]).toBeLessThanOrEqual(24);
  });

  it('moves a player who knows the easy words to the hard ones soon, and still comes back for the rest', () => {
    const rng = mulberry32(5);
    let prog = emptyProgress();
    const seen: number[] = [];
    for (let i = 0; i < 200; i++) {
      const q = nextQuestion(items, prog, rng);
      seen.push(items.findIndex((it) => it.id === q.item.id));
      prog = recordAnswer(items, prog, q.item.id, true);
    }
    expect(seen.slice(0, 5)).toEqual([0, 5, 10, 15, 20]);
    expect(seen.indexOf(45)).toBeLessThan(20);
    expect(new Set(seen).size).toBe(items.length);
  });

  it('never asks the same item twice in a row, even across long runs on the smallest set', () => {
    const kana = kanaItems();
    const rng = mulberry32(99);
    let prog = emptyProgress();
    let prev: string | null = null;
    for (let i = 0; i < 120; i++) {
      const q = nextQuestion(kana, prog, rng);
      expect(q.item.id).not.toBe(prev);
      prev = q.item.id;
      prog = recordAnswer(kana, prog, q.item.id, i % 3 !== 0);
    }
  });

  it('picks a distractor near the same difficulty, never a duplicate answer, and randomizes left/right', () => {
    const rng = mulberry32(7);
    let leftCount = 0;
    let rightCount = 0;
    let prog = emptyProgress();
    for (let i = 0; i < 40; i++) {
      const q = nextQuestion(items, prog, rng);
      expect(q.choices[0]).not.toBe(q.choices[1]);
      expect(q.choices[q.correctIndex]).toBe(q.item.answer);
      const targetIdx = items.findIndex((it) => it.id === q.item.id);
      const wrongLabel = q.choices[q.correctIndex === 0 ? 1 : 0];
      const wrongIdx = items.findIndex((it) => it.answer === wrongLabel);
      expect(Math.abs(wrongIdx - targetIdx)).toBeLessThanOrEqual(8);
      if (q.correctIndex === 0) leftCount++;
      else rightCount++;
      prog = recordAnswer(items, prog, q.item.id, true);
    }
    expect(leftCount).toBeGreaterThan(8);
    expect(rightCount).toBeGreaterThan(8);

    // Also works on flags
    const flags = flagItems('tr');
    const d = pickDistractor(flags, 0, mulberry32(11));
    expect(d.id).not.toBe(flags[0]!.id);
    expect(d.answer).not.toBe(flags[0]!.answer);
  });

  it('is deterministic for the same seed', () => {
    const run = () => {
      const rng = mulberry32(1234);
      let prog = emptyProgress();
      const seq: string[] = [];
      for (let i = 0; i < 20; i++) {
        const q = nextQuestion(items, prog, rng);
        seq.push(`${q.item.id}:${q.choices.join('/')}:${q.correctIndex}`);
        prog = recordAnswer(items, prog, q.item.id, i % 4 !== 0);
      }
      return seq;
    };
    expect(run()).toEqual(run());
  });
});

describe('mola storage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    clearMolaMemory();
  });

  it('persists selected set and progress per set, and survives corrupt or missing data', () => {
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
      removeItem: (k: string) => { delete store[k]; },
    });

    expect(loadMolaSet()).toBe('en');
    saveMolaSet('kana');
    clearMolaMemory();
    expect(loadMolaSet()).toBe('kana');

    const p = { asked: 5, nextNew: 3, lastId: 'ka', cards: { a: { streak: 2, dueAt: 13 } } };
    saveSetProgress('kana', p);
    expect(loadSetProgress('kana')).toEqual(p);
    expect(loadSetProgress('en')).toEqual(emptyProgress());

    // Corrupt saves fall back safely.
    store['hoppala:mola:progress:v1:en'] = '{broken';
    expect(loadSetProgress('en')).toEqual(emptyProgress());
    expect(parseSetProgress('{"asked":-5,"nextNew":"bad","cards":{"x":{"streak":"nope","dueAt":2},"ok":{"streak":1,"dueAt":5}}}')).toEqual({
      asked: 0,
      nextNew: 0,
      lastId: null,
      cards: { ok: { streak: 1, dueAt: 5 } },
    });
  });

  it('falls back to in-memory state when localStorage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
    });
    expect(loadMolaSet()).toBe('en');
    saveMolaSet('flags');
    expect(loadMolaSet()).toBe('flags');
    const p = { asked: 2, nextNew: 2, lastId: 'JP', cards: { JP: { streak: 1, dueAt: 6 } } };
    saveSetProgress('flags', p);
    expect(loadSetProgress('flags')).toEqual(p);
  });
});
