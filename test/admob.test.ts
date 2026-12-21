import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  requestConsentInfo: vi.fn(), showConsentForm: vi.fn(), showPrivacyOptionsForm: vi.fn(),
  initialize: vi.fn(), prepareRewardVideoAd: vi.fn(), showRewardVideoAd: vi.fn(), addListener: vi.fn(),
}));
vi.mock('@capacitor-community/admob', () => ({
  AdMob: sdk, MaxAdContentRating: { General: 'General' },
  RewardAdPluginEvents: { Showed: 'showed', Rewarded: 'rewarded', Dismissed: 'dismissed', FailedToShow: 'failedToShow' },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED', OBTAINED: 'OBTAINED', NOT_REQUIRED: 'NOT_REQUIRED' },
}));

describe('native ad safety', () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.stubEnv('VITE_AD_MODE', 'test');
    sdk.prepareRewardVideoAd.mockResolvedValue(undefined);
  });

  it('does not touch the SDK by default', async () => {
    vi.stubEnv('VITE_AD_MODE', '');
    const ads = await import('../src/platform/admob');
    await ads.initAdMob();
    ads.preloadRewardedAd();
    expect(sdk.requestConsentInfo).not.toHaveBeenCalled();
    expect(sdk.prepareRewardVideoAd).not.toHaveBeenCalled();
  });

  it('blocks every load path after an error or unresolved form', async () => {
    const ads = await import('../src/platform/admob');
    sdk.requestConsentInfo.mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ status: 'REQUIRED' });
    sdk.showConsentForm.mockResolvedValue({ status: 'OBTAINED', canRequestAds: false });
    for (let i = 0; i < 2; i++) {
      expect(await ads.initAdMob()).toBe(false);
      ads.preloadRewardedAd();
      expect(await ads.showRewardedAd()).toBe('unavailable');
    }
    expect(sdk.initialize).not.toHaveBeenCalled();
    expect(sdk.prepareRewardVideoAd).not.toHaveBeenCalled();
  });

  it('only loads general non-personalized ads and discards stale inventory', async () => {
    const ads = await import('../src/platform/admob');
    sdk.requestConsentInfo.mockResolvedValueOnce({ status: 'OBTAINED', canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' })
      .mockRejectedValueOnce(new Error('offline'));
    expect(await ads.initAdMob()).toBe(true);
    expect(ads.needsPrivacyOptions()).toBe(true);
    expect(sdk.initialize).toHaveBeenCalledWith({ initializeForTesting: true, maxAdContentRating: 'General' });
    ads.preloadRewardedAd();
    await vi.waitFor(() => expect(ads.isRewardedAdReady()).toBe(true));
    expect(sdk.prepareRewardVideoAd).toHaveBeenCalledWith(expect.objectContaining({ npa: true }));
    expect(await ads.initAdMob(true)).toBe(false);
    expect(ads.isRewardedAdReady()).toBe(false);
    expect(await ads.showRewardedAd()).toBe('unavailable');
  });

  it('keeps the reward of an ad that stays on screen past a minute', async () => {
    const ads = await import('../src/platform/admob');
    const on: Record<string, () => void> = {};
    sdk.addListener.mockImplementation(async (event: string, fn: () => void) => {
      on[event] = fn;
      return { remove: async () => {} };
    });
    sdk.showRewardVideoAd.mockReturnValue(new Promise(() => {})); // settles only through events
    sdk.requestConsentInfo.mockResolvedValue({ status: 'NOT_REQUIRED', canRequestAds: true });
    expect(await ads.initAdMob()).toBe(true);
    ads.preloadRewardedAd();
    await vi.waitFor(() => expect(ads.isRewardedAdReady()).toBe(true));

    vi.useFakeTimers();
    try {
      let result: string | undefined;
      void ads.showRewardedAd().then((r) => { result = r; });
      await vi.waitFor(() => expect(sdk.showRewardVideoAd).toHaveBeenCalled());
      on.showed!();
      await vi.advanceTimersByTimeAsync(90_000); // a long ad plus its end card
      expect(result).toBeUndefined();
      on.rewarded!();
      on.dismissed!();
      await vi.advanceTimersByTimeAsync(0);
      expect(result).toBe('rewarded');
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([['dismissed', 'dismissed'], ['failedToShow', 'unavailable']])('gives no reward when the ad ends with %s', async (end, result) => {
    const ads = await import('../src/platform/admob');
    const on: Record<string, () => void> = {};
    sdk.addListener.mockImplementation(async (event: string, fn: () => void) => {
      on[event] = fn;
      return { remove: async () => {} };
    });
    sdk.showRewardVideoAd.mockReturnValue(new Promise(() => {}));
    sdk.requestConsentInfo.mockResolvedValue({ status: 'NOT_REQUIRED', canRequestAds: true });
    await ads.initAdMob();
    ads.preloadRewardedAd();
    await vi.waitFor(() => expect(ads.isRewardedAdReady()).toBe(true));
    const shown = ads.showRewardedAd();
    await vi.waitFor(() => expect(sdk.showRewardVideoAd).toHaveBeenCalled());
    on[end]!();
    expect(await shown).toBe(result);
  });
});
