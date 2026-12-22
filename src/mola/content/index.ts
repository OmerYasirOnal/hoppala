import type { MolaItem, MolaSet, UiLang } from '../types';

/** Load a question set on demand so the core game bundle stays small. */
export async function loadMolaItems(set: MolaSet, lang: UiLang): Promise<readonly MolaItem[]> {
  if (set === 'flags') {
    const m = await import('./flags');
    return m.flagItems(lang);
  }
  if (set === 'kana') {
    const m = await import('./kana');
    return m.kanaItems();
  }
  const m = await import('./en');
  return m.englishItems();
}
