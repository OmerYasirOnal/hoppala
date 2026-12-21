export interface Zone {
  key: string;
  meters: number;
}

// Boundaries in meters (score units). Exponential-ish spacing: early zones close (quick wins),
// later zones far (aspirational). Their colors live in render/look.ts.
export const ZONES: Zone[] = [
  { key: 'meadow', meters: 0 },
  { key: 'sky', meters: 100 },
  { key: 'clouds', meters: 250 },
  { key: 'dawn', meters: 450 },
  { key: 'aurora', meters: 700 },
  { key: 'strato', meters: 1100 },
  { key: 'space', meters: 1700 },
  { key: 'cosmos', meters: 2500 },
];

/** Highest zone whose lower boundary is <= meters, clamped to [0, ZONES.length-1]. */
export function zoneIndexAt(meters: number): number {
  let i = 0;
  for (let j = 0; j < ZONES.length; j++) {
    if (meters >= ZONES[j]!.meters) i = j;
    else break;
  }
  return i;
}

/** 0..1 within the current zone toward the next boundary; 1 once in the last zone. */
export function zoneProgress(meters: number): number {
  const i = zoneIndexAt(meters);
  if (i >= ZONES.length - 1) return 1;
  const lo = ZONES[i]!.meters;
  const hi = ZONES[i + 1]!.meters;
  return Math.min(1, Math.max(0, (meters - lo) / (hi - lo)));
}
