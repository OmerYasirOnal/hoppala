/**
 * Native store-review sheet (iOS AppStore/SKStoreReviewController, Android Play In-App Review) via
 * @capawesome/capacitor-app-review. The plugin JS is dynamic-imported on first use, so it stays out of
 * the core bundle and is never loaded on web. WHEN to ask is decided by src/ui/review-policy.ts.
 * Fire-and-forget: the OS may silently decide not to show anything, and nothing here ever throws.
 */
export function requestStoreReview(): void {
  void import('@capawesome/capacitor-app-review')
    .then(({ AppReview }) => AppReview.requestReview())
    .catch(() => {});
}
