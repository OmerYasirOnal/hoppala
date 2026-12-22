import { mulberry32, type Rng } from '../core/rng';
import { loadMolaItems } from './content';
import { nextQuestion, recordAnswer } from './scheduler';
import { loadSetProgress, saveSetProgress } from './storage';
import type { MolaAttempt, MolaItem, MolaSet, UiLang } from './types';
import { createMolaUI } from './ui';

export interface MolaRuntime {
  preload(set: MolaSet, lang: UiLang): void;
  startRun(): void;
  openQuestion(opts: {
    set: MolaSet;
    lang: UiLang;
    isDragging(): boolean;
    onComplete(correct: boolean): void;
  }): void;
  setPaused(paused: boolean): void;
  hide(): void;
  attempts(): readonly MolaAttempt[];
}

/** Lazy runtime loaded only when ?mola is present. Keeps its own RNG, progress, and UI. */
export function createMolaRuntime(root: HTMLElement): MolaRuntime {
  const ui = createMolaUI(root);
  const rng: Rng = mulberry32(((Date.now() ^ 0x5f3759df) >>> 0) || 1);
  const cache = new Map<string, Promise<readonly MolaItem[]>>();
  let runAttempts: MolaAttempt[] = [];
  let openGen = 0;
  let paused = false;

  function fetchItems(set: MolaSet, lang: UiLang): Promise<readonly MolaItem[]> {
    const key = `${set}:${lang}`;
    let p = cache.get(key);
    if (!p) {
      p = loadMolaItems(set, lang);
      cache.set(key, p);
    }
    return p;
  }

  return {
    preload(set, lang) {
      void fetchItems(set, lang).catch(() => {});
    },
    startRun() {
      openGen++;
      paused = false;
      runAttempts = [];
      ui.hide();
    },
    openQuestion(opts) {
      const gen = ++openGen;
      void fetchItems(opts.set, opts.lang).then((items) => {
        if (gen !== openGen) return;
        if (items.length === 0) throw new Error('empty set');
        const progress = loadSetProgress(opts.set);
        const question = nextQuestion(items, progress, rng);
        ui.show({
          set: opts.set,
          lang: opts.lang,
          question,
          isDragging: opts.isDragging,
          onAnswer(correct) {
            const next = recordAnswer(items, loadSetProgress(opts.set), question.item.id, correct);
            saveSetProgress(opts.set, next);
            runAttempts.push({ id: question.item.id, pair: question.item.pair, correct });
          },
          onComplete(correct) {
            opts.onComplete(correct);
          },
        });
        if (paused) ui.setPaused(true);
      }).catch(() => {
        cache.delete(`${opts.set}:${opts.lang}`);
        if (gen === openGen) opts.onComplete(false); // no question to show: never leave the player stuck on the cloud
      });
    },
    setPaused(next) {
      paused = next;
      ui.setPaused(next);
    },
    hide() {
      openGen++;
      paused = false;
      ui.hide();
    },
    attempts: () => runAttempts,
  };
}
