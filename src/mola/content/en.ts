import type { MolaItem } from '../types';

export interface EnglishWord {
  readonly id: string;
  readonly emoji: string;
  readonly tr: string;
  readonly en: string;
}

/** 48 concrete everyday nouns ordered from A1 (easy) to B1 (harder), one clear emoji and one Turkish translation each. */
export const ENGLISH_WORDS: readonly EnglishWord[] = [
  // A1 (1-16)
  { id: 'apple', emoji: '🍎', tr: 'elma', en: 'apple' },
  { id: 'house', emoji: '🏠', tr: 'ev', en: 'house' },
  { id: 'tree', emoji: '🌳', tr: 'ağaç', en: 'tree' },
  { id: 'book', emoji: '📖', tr: 'kitap', en: 'book' },
  { id: 'bread', emoji: '🍞', tr: 'ekmek', en: 'bread' },
  { id: 'key', emoji: '🔑', tr: 'anahtar', en: 'key' },
  { id: 'fish', emoji: '🐟', tr: 'balık', en: 'fish' },
  { id: 'bird', emoji: '🐦', tr: 'kuş', en: 'bird' },
  { id: 'chair', emoji: '🪑', tr: 'sandalye', en: 'chair' },
  { id: 'bed', emoji: '🛏️', tr: 'yatak', en: 'bed' },
  { id: 'cloud', emoji: '☁️', tr: 'bulut', en: 'cloud' },
  { id: 'star', emoji: '⭐', tr: 'yıldız', en: 'star' },
  { id: 'window', emoji: '🪟', tr: 'pencere', en: 'window' },
  { id: 'spoon', emoji: '🥄', tr: 'kaşık', en: 'spoon' },
  { id: 'scarf', emoji: '🧣', tr: 'atkı', en: 'scarf' },
  { id: 'bridge', emoji: '🌉', tr: 'köprü', en: 'bridge' },

  // A2 (17-32)
  { id: 'mirror', emoji: '🪞', tr: 'ayna', en: 'mirror' },
  { id: 'candle', emoji: '🕯️', tr: 'mum', en: 'candle' },
  { id: 'scissors', emoji: '✂️', tr: 'makas', en: 'scissors' },
  { id: 'ladder', emoji: '🪜', tr: 'merdiven', en: 'ladder' },
  { id: 'bucket', emoji: '🪣', tr: 'kova', en: 'bucket' },
  { id: 'envelope', emoji: '✉️', tr: 'zarf', en: 'envelope' },
  { id: 'hammer', emoji: '🔨', tr: 'çekiç', en: 'hammer' },
  { id: 'basket', emoji: '🧺', tr: 'sepet', en: 'basket' },
  { id: 'tent', emoji: '⛺', tr: 'çadır', en: 'tent' },
  { id: 'mushroom', emoji: '🍄', tr: 'mantar', en: 'mushroom' },
  { id: 'turtle', emoji: '🐢', tr: 'kaplumbağa', en: 'turtle' },
  { id: 'fox', emoji: '🦊', tr: 'tilki', en: 'fox' },
  { id: 'whale', emoji: '🐳', tr: 'balina', en: 'whale' },
  { id: 'crab', emoji: '🦀', tr: 'yengeç', en: 'crab' },
  { id: 'kite', emoji: '🪁', tr: 'uçurtma', en: 'kite' },
  { id: 'castle', emoji: '🏰', tr: 'kale', en: 'castle' },

  // B1 (33-48)
  { id: 'anchor', emoji: '⚓', tr: 'çapa', en: 'anchor' },
  { id: 'compass', emoji: '🧭', tr: 'pusula', en: 'compass' },
  { id: 'magnet', emoji: '🧲', tr: 'mıknatıs', en: 'magnet' },
  { id: 'feather', emoji: '🪶', tr: 'tüy', en: 'feather' },
  { id: 'broom', emoji: '🧹', tr: 'süpürge', en: 'broom' },
  { id: 'garlic', emoji: '🧄', tr: 'sarımsak', en: 'garlic' },
  { id: 'wheat', emoji: '🌾', tr: 'buğday', en: 'wheat' },
  { id: 'chestnut', emoji: '🌰', tr: 'kestane', en: 'chestnut' },
  { id: 'snail', emoji: '🐌', tr: 'salyangoz', en: 'snail' },
  { id: 'owl', emoji: '🦉', tr: 'baykuş', en: 'owl' },
  { id: 'swan', emoji: '🦢', tr: 'kuğu', en: 'swan' },
  { id: 'deer', emoji: '🦌', tr: 'geyik', en: 'deer' },
  { id: 'hedgehog', emoji: '🦔', tr: 'kirpi', en: 'hedgehog' },
  { id: 'squirrel', emoji: '🐿️', tr: 'sincap', en: 'squirrel' },
  { id: 'fountain', emoji: '⛲', tr: 'çeşme', en: 'fountain' },
  { id: 'hourglass', emoji: '⏳', tr: 'kum saati', en: 'hourglass' },
] as const;

export function englishItems(): readonly MolaItem[] {
  return ENGLISH_WORDS.map((w) => ({
    id: w.id,
    prompt: `${w.emoji} ${w.tr}`,
    promptKind: 'word',
    answer: w.en,
    pair: `${w.en} = ${w.tr}`,
    speechPrompt: w.tr,
  }));
}
