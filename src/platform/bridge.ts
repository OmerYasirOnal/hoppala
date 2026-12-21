import type { SimEvent } from '../game/types';

export type GameMode = 'free' | 'daily';

/** 'dismissed': the player closed the ad before the reward. 'unavailable': there was no ad to watch. */
export type AdResult = 'rewarded' | 'dismissed' | 'unavailable';

/** Seam for sub-project B (Capacitor): haptics + Game Center attach here. */
export interface PlatformBridge {
  onEvent(event: SimEvent | 'record'): void;
  submitScore(score: number, mode: GameMode, day?: number): void;
  /** Open the platform's own leaderboards (Game Center). Resolves false when the player is not signed in. Absent elsewhere. */
  showLeaderboard?(): Promise<boolean>;
  /** Native rewarded ad (AdMob). Native only. */
  showRewardedAd?(): Promise<AdResult>;
  /** Whether a native rewarded ad is preloaded and ready to show instantly. Absent on web. */
  isRewardedAdReady?(): boolean;
  /** Ask the native layer to (re)preload a rewarded ad in the background. Absent on web. */
  preloadRewardedAd?(): void;
  privacyOptions?(): Promise<boolean>;
  /** Ask the OS for its native store-review sheet (it may show nothing). Absent on web. */
  requestReview?(): void;
}

let current: PlatformBridge = {
  onEvent() {},
  submitScore() {},
};

let hapticsOn = true;

export function setBridge(b: PlatformBridge): void {
  current = b;
}

/** Player's Haptics setting. Applied on the next event, so toggling it mid-session takes effect at once. */
export function setHapticsEnabled(on: boolean): void {
  hapticsOn = on;
}

/** Stable import for main.ts — delegates to whatever bridge is installed. */
export const bridge: PlatformBridge = {
  onEvent: (e) => { if (hapticsOn) current.onEvent(e); },
  submitScore: (score, mode, day) => current.submitScore(score, mode, day),
  get showLeaderboard() {
    return current.showLeaderboard ? () => current.showLeaderboard!() : undefined;
  },
  get privacyOptions() { return current.privacyOptions; },
  get showRewardedAd() {
    return current.showRewardedAd ? () => current.showRewardedAd!() : undefined;
  },
  get isRewardedAdReady() {
    return current.isRewardedAdReady ? () => current.isRewardedAdReady!() : undefined;
  },
  get preloadRewardedAd() {
    return current.preloadRewardedAd ? () => current.preloadRewardedAd!() : undefined;
  },
  get requestReview() {
    return current.requestReview ? () => current.requestReview!() : undefined;
  },
};
