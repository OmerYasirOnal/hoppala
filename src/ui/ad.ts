import type { GameMode } from '../platform/bridge';

// Give players a full run to learn. Never move the buttons after a late fill.
export function eligibleForAd(mode: GameMode, priorBest: number, score: number): boolean {
  return mode === 'free' && priorBest > 0 && score >= 100;
}
