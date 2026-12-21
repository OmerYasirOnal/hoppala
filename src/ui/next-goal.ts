import { ZONES, zoneIndexAt } from '../game/zones';

export interface Goal {
  kind: 'record' | 'zone';
  meters: number; // still to climb
}

/** The one nearest reason to go again: the best when it was close (within 20%), otherwise the next zone. */
export function nextGoal(score: number, best: number): Goal | null {
  const gap = best - score;
  const next = ZONES[zoneIndexAt(score) + 1];
  if (gap >= 0 && best > 0 && (gap <= best * 0.2 || !next)) return { kind: 'record', meters: Math.max(1, gap) };
  return next ? { kind: 'zone', meters: next.meters - score } : null;
}
