import { expect, it } from 'vitest';
import { nextGoal } from '../src/ui/next-goal';

it.each([
  // score, best before the run, goal
  [80, 0, { kind: 'zone', meters: 20 }], // first run
  [80, 100, { kind: 'record', meters: 20 }], // within 20% of the best
  [79, 100, { kind: 'zone', meters: 21 }],
  [100, 100, { kind: 'record', meters: 1 }], // level with the best
  [300, 120, { kind: 'zone', meters: 150 }], // new record
  [2600, 9000, { kind: 'record', meters: 6400 }], // last zone: only the record is left
  [2600, 2000, null],
])('after %i m with a best of %i m', (score, best, goal) => {
  expect(nextGoal(score, best)).toEqual(goal);
});
