export type MolaSet = 'en' | 'flags' | 'kana';
export type UiLang = 'tr' | 'en';

export interface MolaItem {
  readonly id: string;
  readonly prompt: string;
  readonly promptKind: 'word' | 'flag' | 'kana';
  readonly answer: string;
  readonly pair: string;
  readonly speechPrompt: string;
}

export interface MolaQuestion {
  readonly item: MolaItem;
  readonly choices: readonly [string, string];
  readonly correctIndex: 0 | 1;
}

export interface CardState {
  readonly streak: number;
  readonly dueAt: number;
}

export interface SetProgress {
  readonly asked: number;
  readonly nextNew: number;
  readonly lastId: string | null;
  readonly cards: Readonly<Record<string, CardState>>;
}

export interface MolaAttempt {
  readonly id: string;
  readonly pair: string;
  readonly correct: boolean;
}
