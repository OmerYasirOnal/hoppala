import type { MolaQuestion, MolaSet, UiLang } from './types';

export const TAP_GUARD_MS = 350;
export const RIGHT_HOLD_MS = 700;

const COPY = {
  tr: {
    region: 'Mola sorusu',
    continue: 'Devam',
    right: 'Doğru',
    correctIs: 'Doğru cevap',
    caption: {
      en: 'İngilizcesi hangisi?',
      flags: 'Hangi ülkenin bayrağı?',
      kana: 'Nasıl okunur?',
    } as Record<MolaSet, string>,
  },
  en: {
    region: 'Rest question',
    continue: 'Continue',
    right: 'Correct',
    correctIs: 'Correct answer',
    caption: {
      en: 'Which word in English?',
      flags: "Which country's flag?",
      kana: 'How is it read?',
    } as Record<MolaSet, string>,
  },
} as const;

export interface ShowQuestionOptions {
  set: MolaSet;
  lang: UiLang;
  question: MolaQuestion;
  isDragging?: () => boolean;
  now?: () => number;
  onAnswer(correct: boolean): void;
  onComplete(correct: boolean): void;
}

export interface MolaUI {
  show(opts: ShowQuestionOptions): void;
  setPaused(paused: boolean): void;
  hide(): void;
  isOpen(): boolean;
}

export function createMolaUI(root: HTMLElement): MolaUI {
  let layer: HTMLElement | null = null;
  let paused = false;
  let answered = false;
  let waitingContinue = false;
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let holdEndsAt = 0;
  let holdRemaining = 0;
  let pendingComplete: (() => void) | null = null;
  let clock: () => number = () => performance.now();

  function clearTimer(): void {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  function hide(): void {
    clearTimer();
    holdRemaining = 0;
    pendingComplete = null;
    answered = false;
    waitingContinue = false;
    paused = false;
    if (keyHandler) {
      window.removeEventListener('keydown', keyHandler);
      keyHandler = null;
    }
    if (layer) {
      layer.remove();
      layer = null;
    }
  }

  function startHold(ms: number, done: () => void): void {
    clearTimer();
    pendingComplete = done;
    holdRemaining = ms;
    if (paused) return;
    holdEndsAt = clock() + ms;
    holdTimer = setTimeout(() => {
      holdTimer = null;
      holdRemaining = 0;
      const fn = pendingComplete;
      pendingComplete = null;
      fn?.();
    }, ms);
  }

  function setPaused(next: boolean): void {
    if (!layer || paused === next) return;
    paused = next;
    layer.classList.toggle('mola-paused', paused);
    if (paused) {
      if (holdTimer !== null) {
        holdRemaining = Math.max(0, holdEndsAt - clock());
        clearTimer();
      }
    } else if (pendingComplete) {
      const done = pendingComplete;
      if (holdRemaining <= 0) {
        pendingComplete = null;
        done();
      } else {
        startHold(holdRemaining, done);
      }
    }
  }

  function show(opts: ShowQuestionOptions): void {
    hide();
    clock = opts.now ?? (() => performance.now());
    const copy = COPY[opts.lang];
    const openedAt = clock();
    const { question } = opts;

    const el = document.createElement('div');
    el.className = 'mola-layer';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', copy.region);

    const top = document.createElement('div');
    top.className = 'mola-top';

    const caption = document.createElement('div');
    caption.className = 'mola-caption';
    caption.textContent = copy.caption[opts.set];

    const prompt = document.createElement('div');
    prompt.className = `mola-prompt kind-${question.item.promptKind}`;
    if (question.item.promptKind === 'flag') {
      prompt.setAttribute('aria-label', question.item.speechPrompt);
      const glyph = document.createElement('span');
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = question.item.prompt;
      prompt.append(glyph);
    } else {
      prompt.textContent = question.item.prompt;
    }

    const pair = document.createElement('div');
    pair.className = 'mola-pair hidden';
    pair.setAttribute('aria-live', 'polite');

    top.append(caption, prompt, pair);

    const bottom = document.createElement('div');
    bottom.className = 'mola-bottom';

    const choicesWrap = document.createElement('div');
    choicesWrap.className = 'mola-choices';

    const buttons: HTMLButtonElement[] = [];
    const armedPointer: (number | null)[] = [null, null];

    const contBtn = document.createElement('button');
    contBtn.type = 'button';
    contBtn.className = 'mola-continue hidden';
    contBtn.textContent = copy.continue;
    let contArmedPointer: number | null = null;
    let contShownAt = 0; // it appears under the thumb that just answered: a double tap must not skip the answer
    const finishWrong = (): void => {
      if (!waitingContinue) return;
      waitingContinue = false;
      hide();
      opts.onComplete(false);
    };
    contBtn.addEventListener('pointerdown', (e) => {
      if (paused || clock() - contShownAt < TAP_GUARD_MS) return;
      contArmedPointer = e.pointerId;
    });
    contBtn.addEventListener('pointercancel', () => { contArmedPointer = null; });
    contBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (paused || !waitingContinue) return;
      if (e.detail > 0 && contArmedPointer === null) return;
      contArmedPointer = null;
      finishWrong();
    });

    const choose = (index: 0 | 1): void => {
      if (answered || paused) return;
      if (clock() - openedAt < TAP_GUARD_MS) return;
      answered = true;
      const correct = index === question.correctIndex;
      for (const b of buttons) b.disabled = true;
      el.classList.add('answered'); // the thumb may go straight back to steering where the buttons are

      pair.textContent = question.item.pair;
      pair.classList.remove('hidden');
      opts.onAnswer(correct);

      const rightBtn = buttons[question.correctIndex]!;
      const tick = document.createElement('span');
      tick.className = 'mola-tick';
      tick.setAttribute('aria-hidden', 'true');
      tick.textContent = '✓';

      if (correct) {
        rightBtn.classList.add('correct');
        rightBtn.append(tick);
        rightBtn.setAttribute('aria-label', `${question.choices[question.correctIndex]} (${copy.right})`);
        startHold(RIGHT_HOLD_MS, () => {
          hide();
          opts.onComplete(true);
        });
      } else {
        buttons[index]!.classList.add('dimmed');
        rightBtn.classList.add('reveal');
        rightBtn.append(tick);
        rightBtn.setAttribute('aria-label', `${question.choices[question.correctIndex]} (${copy.correctIs})`);
        waitingContinue = true;
        contShownAt = clock();
        contBtn.classList.remove('hidden');
        contBtn.focus();
      }
    };

    ([0, 1] as const).forEach((index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mola-btn';
      const label = document.createElement('span');
      label.className = 'mola-btn-label';
      label.textContent = question.choices[index];
      btn.append(label);

      // Ignore taps during the first 350 ms and never accept a finger lifting from a prior drag.
      btn.addEventListener('pointerdown', (e) => {
        if (answered || paused) return;
        if (clock() - openedAt < TAP_GUARD_MS) return;
        if (opts.isDragging?.()) return;
        armedPointer[index] = e.pointerId;
      });
      btn.addEventListener('pointercancel', () => { armedPointer[index] = null; });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (answered || paused) return;
        if (clock() - openedAt < TAP_GUARD_MS) return;
        if (e.detail > 0 && armedPointer[index] === null) return;
        armedPointer[index] = null;
        choose(index);
      });
      buttons.push(btn);
      choicesWrap.append(btn);
    });

    bottom.append(choicesWrap, contBtn);
    el.append(top, bottom);

    keyHandler = (e: KeyboardEvent) => {
      if (paused) return;
      if (waitingContinue) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          finishWrong();
        }
        return;
      }
      if (answered) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        buttons[0]?.focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        buttons[1]?.focus();
      } else if (e.key === 'Enter') {
        const active = document.activeElement;
        const idx = active === buttons[0] ? 0 : active === buttons[1] ? 1 : -1;
        if (idx === 0 || idx === 1) {
          e.preventDefault();
          choose(idx);
        }
      }
    };
    window.addEventListener('keydown', keyHandler);

    layer = el;
    root.append(el);
  }

  return {
    show,
    setPaused,
    hide,
    isOpen: () => layer !== null,
  };
}
