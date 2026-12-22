import type { MolaItem, UiLang } from '../types';

export interface FlagItem {
  readonly id: string;
  readonly code: string;
  readonly emoji: string;
  readonly name: {
    readonly tr: string;
    readonly en: string;
  };
}

const REGIONAL_INDICATOR_A = 0x1f1e6;

/** Converts a 2-letter ASCII ISO 3166-1 alpha-2 code (e.g. 'JP') to its flag emoji. */
export function isoToFlag(code: string): string {
  const upper = code.trim().toUpperCase();
  if (upper.length !== 2) return '';
  const a = upper.charCodeAt(0) - 65;
  const b = upper.charCodeAt(1) - 65;
  if (a < 0 || a > 25 || b < 0 || b > 25) return '';
  return String.fromCodePoint(REGIONAL_INDICATOR_A + a, REGIONAL_INDICATOR_A + b);
}

function flag(code: string, tr: string, en: string): FlagItem {
  return {
    id: code,
    code,
    emoji: isoToFlag(code),
    name: { tr, en },
  };
}

export const FLAG_ITEMS: readonly FlagItem[] = [
  flag('JP', 'Japonya', 'Japan'),
  flag('TR', 'Türkiye', 'Turkey'),
  flag('BR', 'Brezilya', 'Brazil'),
  flag('CA', 'Kanada', 'Canada'),
  flag('GB', 'Birleşik Krallık', 'United Kingdom'),
  flag('US', 'ABD', 'United States'),
  flag('CH', 'İsviçre', 'Switzerland'),
  flag('KR', 'Güney Kore', 'South Korea'),
  flag('GR', 'Yunanistan', 'Greece'),
  flag('SE', 'İsveç', 'Sweden'),
  flag('DE', 'Almanya', 'Germany'),
  flag('FR', 'Fransa', 'France'),
  flag('IT', 'İtalya', 'Italy'),
  flag('ES', 'İspanya', 'Spain'),
  flag('CN', 'Çin', 'China'),
  flag('IN', 'Hindistan', 'India'),
  flag('AU', 'Avustralya', 'Australia'),
  flag('MX', 'Meksika', 'Mexico'),
  flag('AR', 'Arjantin', 'Argentina'),
  flag('ZA', 'Güney Afrika', 'South Africa'),
  flag('EG', 'Mısır', 'Egypt'),
  flag('NO', 'Norveç', 'Norway'),
  flag('FI', 'Finlandiya', 'Finland'),
  flag('PT', 'Portekiz', 'Portugal'),
  flag('VN', 'Vietnam', 'Vietnam'),
  flag('NL', 'Hollanda', 'Netherlands'),
  flag('PL', 'Polonya', 'Poland'),
  flag('IE', 'İrlanda', 'Ireland'),
  flag('ID', 'Endonezya', 'Indonesia'),
  flag('RO', 'Romanya', 'Romania'),
] as const;

export function flagItems(lang: UiLang): readonly MolaItem[] {
  return FLAG_ITEMS.map((f) => ({
    id: f.id,
    prompt: f.emoji,
    promptKind: 'flag',
    answer: f.name[lang],
    pair: `${f.emoji} = ${f.name[lang]}`,
    speechPrompt: lang === 'tr' ? 'Bayrak' : 'Flag',
  }));
}
