import type { PluginListenerHandle } from '@capacitor/core';
import { AdMob, AdmobConsentStatus, MaxAdContentRating, RewardAdPluginEvents, type AdOptions } from '@capacitor-community/admob';
import type { AdResult } from './bridge';
import { ADS_ENABLED, REWARDED_AD_UNIT_ID, TESTING } from './admob-config';

const AD_OPTS: AdOptions = { adId: REWARDED_AD_UNIT_ID, isTesting: TESTING, npa: true };

let allowed = false;
let generation = 0;
let initialized = false;
let busy = false;
let optionsRequired = false;
let loadedAt = 0;

export function needsPrivacyOptions(): boolean { return optionsRequired; }

function preload(): void {
  if (!allowed || busy || isRewardedAdReady()) return;
  const request = generation;
  busy = true;
  void AdMob.prepareRewardVideoAd(AD_OPTS)
    .then(() => { if (request === generation && allowed) loadedAt = Date.now(); })
    .catch(() => { loadedAt = 0; })
    .finally(() => { busy = false; });
}

export function isRewardedAdReady(): boolean {
  const age = Date.now() - loadedAt;
  return allowed && loadedAt > 0 && age >= 0 && age < 55 * 60_000;
}

export function preloadRewardedAd(): void {
  preload();
}

// Every entry point fails closed. Changing preferences invalidates even an in-flight load.
export async function initAdMob(changePreferences = false): Promise<boolean> {
  if (!ADS_ENABLED) return false;
  const request = ++generation;
  allowed = false;
  loadedAt = 0;
  try {
    if (changePreferences) await AdMob.showPrivacyOptionsForm();
    let info = await AdMob.requestConsentInfo();
    if (request !== generation) return false;
    optionsRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
    if (info.status === AdmobConsentStatus.REQUIRED) {
      info = await AdMob.showConsentForm();
      if (request !== generation) return false;
      optionsRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
    }
    if (request !== generation || info.canRequestAds !== true ||
        (info.status !== AdmobConsentStatus.OBTAINED && info.status !== AdmobConsentStatus.NOT_REQUIRED)) return false;
    if (!initialized) {
      await AdMob.initialize({ initializeForTesting: TESTING, maxAdContentRating: MaxAdContentRating.General });
      initialized = true;
    }
    if (request !== generation) return false;
    allowed = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Show a rewarded ad: 'rewarded' ONLY when the user earns the reward, 'dismissed' when they closed it
 * early, 'unavailable' on any failure. Guaranteed to resolve (never hangs the caller).
 *
 * IMPORTANT: the native plugin's showRewardVideoAd() only RESOLVES when a reward is earned and only
 * REJECTS when no ad is loaded — on a plain dismiss (the common case) it never settles. So we derive
 * the result from the terminal EVENTS (Rewarded / Dismissed / FailedToShow), never from awaiting the
 * show call, plus a safety timeout so the caller can never hang.
 */
export async function showRewardedAd(): Promise<AdResult> {
  if (!isRewardedAdReady() || busy) return 'unavailable';
  const request = generation;
  loadedAt = 0;
  busy = true;

  return new Promise<AdResult>((resolve) => {
    let rewarded = false;
    let settled = false;
    const subs: PluginListenerHandle[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;

    const settle = (result: AdResult): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      for (const s of subs) void s.remove().catch(() => {});
      busy = false;
      resolve(result);
    };

    // Safety net: never leave the caller hanging even if no terminal event ever arrives.
    // Once the ad is on screen Dismissed follows, so allow for long ads and end cards
    // instead of ending the revive while the player is still watching.
    const arm = (ms: number): void => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => settle(rewarded ? 'rewarded' : 'unavailable'), ms);
    };
    arm(60_000);

    void (async () => {
      try {
        subs.push(await AdMob.addListener(RewardAdPluginEvents.Showed, () => arm(10 * 60_000)));
        subs.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true; }));
        subs.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => settle(rewarded ? 'rewarded' : 'dismissed')));
        subs.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => settle('unavailable')));
        if (settled || !allowed || request !== generation) return settle('unavailable');
        await AdMob.showRewardVideoAd().catch(() => settle('unavailable')); // rejects only when no ad is loaded
      } catch {
        settle('unavailable'); // addListener or show setup failed — resolve gracefully, never throw
      }
    })();
  });
}
