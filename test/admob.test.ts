import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  requestConsentInfo: vi.fn(), showConsentForm: vi.fn(), showPrivacyOptionsForm: vi.fn(),
  initialize: vi.fn(), prepareRewardVideoAd: vi.fn(), showRewardVideoAd: vi.fn(),
}));
vi.mock('@capacitor-community/admob', () => ({
  AdMob: sdk, MaxAdContentRating: { General: 'General' },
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
      expect(await ads.showRewardedAd()).toBe(false);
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
    expect(await ads.showRewardedAd()).toBe(false);
  });
});
