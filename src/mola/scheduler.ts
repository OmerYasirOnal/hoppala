import type { Rng } from '../core/rng';
import type { CardState, MolaItem, MolaQuestion, SetProgress } from './types';

const WRONG_GAP = 2;
const RIGHT_GAP = 4; // doubles with every right answer in a row, without a cap: a capped gap lets reviews crowd out new items
/** Right at first sight: probably known already, so the set moves on to harder items; the passed ones come at the end. */
const KNOWN_SKIP = 5;

export function emptyProgress(): SetProgress {
  return { asked: 0, nextNew: 0, lastId: null, cards: {} };
}

/** Pick the next item index: due cards first (earliest due), otherwise the next unseen item in order.
 *  Never repeats the item that was just asked when the set has at least two items. */
export function pickNextIndex(items: readonly MolaItem[], progress: SetProgress): number {
  if (items.length <= 1) return 0;

  let dueIdx = -1;
  let earliestDue = Infinity;
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    if (item.id === progress.lastId) continue;
    const card = progress.cards[item.id];
    if (card && card.dueAt <= progress.asked && card.dueAt < earliestDue) {
      earliestDue = card.dueAt;
      dueIdx = i;
    }
  }
  if (dueIdx >= 0) return dueIdx;

  // No due card: next unseen item in difficulty order.
  const start = Math.max(0, Math.min(progress.nextNew, items.length));
  for (let offset = 0; offset < items.length; offset++) {
    const i = (start + offset) % items.length;
    const item = items[i]!;
    if (!progress.cards[item.id] && item.id !== progress.lastId) return i;
  }

  // Every item has been seen and none are due yet: pick the soonest scheduled item that is not lastId.
  let soonestIdx = -1;
  let soonestDue = Infinity;
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    if (item.id === progress.lastId) continue;
    const due = progress.cards[item.id]?.dueAt ?? 0;
    if (due < soonestDue) {
      soonestDue = due;
      soonestIdx = i;
    }
  }
  return soonestIdx >= 0 ? soonestIdx : 0;
}

/** Pick a wrong option from the same set near the same difficulty, never another valid answer. */
export function pickDistractor(items: readonly MolaItem[], targetIndex: number, rng: Rng): MolaItem {
  const target = items[targetIndex]!;
  const targetAns = target.answer.trim().toLowerCase();
  const valid: number[] = [];
  for (let i = 0; i < items.length; i++) {
    if (i === targetIndex) continue;
    const cand = items[i]!;
    if (cand.id === target.id) continue;
    if (cand.answer.trim().toLowerCase() === targetAns) continue;
    valid.push(i);
  }
  if (valid.length === 0) return target;

  // Prefer neighbors within a small difficulty band; widen only if needed.
  const radius = Math.min(6, Math.max(4, Math.ceil(items.length / 6)));
  const near = valid.filter((i) => Math.abs(i - targetIndex) <= radius);
  const pool = near.length >= 2 ? near : valid;
  const pick = pool[Math.floor(rng() * pool.length)]!;
  return items[pick]!;
}

/** Build the next two-choice question using its own RNG stream (never the world's). */
export function nextQuestion(items: readonly MolaItem[], progress: SetProgress, rng: Rng): MolaQuestion {
  const idx = pickNextIndex(items, progress);
  const item = items[idx]!;
  const wrong = pickDistractor(items, idx, rng);
  const correctIndex: 0 | 1 = rng() < 0.5 ? 0 : 1;
  const choices: readonly [string, string] = correctIndex === 0
    ? [item.answer, wrong.answer]
    : [wrong.answer, item.answer];
  return { item, choices, correctIndex };
}

/** Advance spacing state after an answer. Wrong returns after 2 others; right after 4, 8, 16 and so on. */
export function recordAnswer(
  items: readonly MolaItem[],
  progress: SetProgress,
  itemId: string,
  correct: boolean,
): SetProgress {
  const asked = progress.asked + 1;
  const prev = progress.cards[itemId];
  let streak = 0;
  let gap = WRONG_GAP;
  if (correct) {
    streak = (prev?.streak ?? 1) + 1; // known at first sight: skips the shortest gap
    gap = RIGHT_GAP * 2 ** (streak - 1);
  }
  const cards: Record<string, CardState> = {
    ...progress.cards,
    [itemId]: { streak, dueAt: asked + gap },
  };
  const known = correct && !prev ? items.findIndex((item) => item.id === itemId) + KNOWN_SKIP : 0;
  let nextNew = Math.max(known, Math.min(progress.nextNew, items.length));
  while (nextNew < items.length && cards[items[nextNew]!.id]) nextNew++;
  return { asked, nextNew, lastId: itemId, cards };
}
