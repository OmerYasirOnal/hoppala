import type { MolaItem } from '../types';

export interface KanaItem {
  readonly id: string;
  readonly kana: string;
  readonly reading: string;
}

export const KANA_ITEMS: readonly KanaItem[] = [
  { id: 'a', kana: 'あ', reading: 'a' },
  { id: 'i', kana: 'い', reading: 'i' },
  { id: 'u', kana: 'う', reading: 'u' },
  { id: 'e', kana: 'え', reading: 'e' },
  { id: 'o', kana: 'お', reading: 'o' },
  { id: 'ka', kana: 'か', reading: 'ka' },
  { id: 'ki', kana: 'き', reading: 'ki' },
  { id: 'ku', kana: 'く', reading: 'ku' },
  { id: 'ke', kana: 'け', reading: 'ke' },
  { id: 'ko', kana: 'こ', reading: 'ko' },
  { id: 'sa', kana: 'さ', reading: 'sa' },
  { id: 'shi', kana: 'し', reading: 'shi' },
  { id: 'su', kana: 'す', reading: 'su' },
  { id: 'se', kana: 'せ', reading: 'se' },
  { id: 'so', kana: 'そ', reading: 'so' },
] as const;

export function kanaItems(): readonly MolaItem[] {
  return KANA_ITEMS.map((k) => ({
    id: k.id,
    prompt: k.kana,
    promptKind: 'kana',
    answer: k.reading,
    pair: `${k.kana} = ${k.reading}`,
    speechPrompt: k.kana,
  }));
}
