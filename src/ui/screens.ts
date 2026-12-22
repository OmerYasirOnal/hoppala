import type { GameMode } from '../platform/bridge';
import type { MolaAttempt, MolaSet } from '../mola/types';
import type { Goal } from './next-goal';
import { icon, mascot, wordmark, type IconName } from './icons';

const STRINGS = {
  tr: {
    title: 'Hoppala', play: 'Başla', again: 'Tekrar', share: 'Paylaş', best: 'Rekor', record: 'Yeni rekor!', today: 'Bugün', goal_record: 'Rekora {m} m kaldı', goal_zone: 'Sonraki bölgeye {m} m kaldı',
    copied: 'Kopyalandı!', hint: 'Sürükleyerek yönlendir', free: 'Serbest', daily: 'Günlük', dailyPlay: 'Bugünün parkuru', signIn: 'Sıralama için Game Center’a giriş yap', dailyBest: 'Günün rekoru',
    leaderboard: 'Sıralama', global: 'Global', rank: 'Sıralaman', players: 'oyuncu', syncPending: 'senkron bekliyor',
    settings: 'Ayarlar', sound: 'Ses', music: 'Müzik', haptics: 'Titreşim', language: 'Dil', system: 'Sistem', nickname: 'Takma ad',
    enterName: 'Takma adını seç', save: 'Kaydet', cancel: 'Vazgeç', reset: 'Kaydı sıfırla', privacy: 'Gizlilik ve silme talebi', options: 'Reklam tercihleri', report: 'Reklam bildir', unavailable: 'Tercihler kullanılamıyor. Reklamlar kapalı.',
    resetConfirm: 'Bu cihazdaki oyun kaydı ve bekleyen skorlar silinsin mi? Bulut kayıtları ve sıralamalar kalır. Veriler tekrar eşitlenebilir.', offline: 'çevrimdışı', refresh: 'Yenile', loading: 'Yükleniyor…',
    close: 'Kapat', you: 'Sen', version: 'Sürüm', credits: 'Künye', invalidName: '3–16 karakter, uygun bir ad gir',
    sensitivity: 'Hassasiyet', coach: 'Yükseğe tırman · Sürükle, platforma in',
    reached: 'Ulaşılan', zone_meadow: 'Çayır', zone_sky: 'Gökyüzü', zone_clouds: 'Bulutlar', zone_dawn: 'Şafak', zone_aurora: 'Kutup', zone_strato: 'Stratosfer', zone_space: 'Uzay', zone_cosmos: 'Kozmos', newZone: 'Yeni bölge',
    stage_1: 'Kanatlandın! Yavaş süzülürsün', stage_2: 'Roket! Her 7 platformda bir fırla', stage_3: 'Yerçekimi azaldı! Zıplayışın uzadı',
    bestCombo: 'En yüksek combo',
    journey: 'Yolculuk', climbForever: 'sonsuza dek tırman', start: 'başlangıç',
    watchContinue: 'Reklam izle ve devam et', adUnavailable: 'Reklam kullanılamıyor', continueOnce: 'Bir kez devam et',
    pause: 'Durdur', resume: 'Devam', mainMenu: 'Ana menü', paused: 'Durduruldu',
    molaTopic: 'Molada ne sorulsun?', molaSet_en: 'İngilizce', molaSet_flags: 'Bayraklar', molaSet_kana: 'Japon harfleri',
    molaResult: 'Molada {ok} / {total} bildin',
  },
  en: {
    title: 'Hoppala', play: 'Play', again: 'Again', share: 'Share', best: 'Best', record: 'New record!', today: 'Today', goal_record: '{m} m to your best', goal_zone: '{m} m to the next zone',
    copied: 'Copied!', hint: 'Drag to steer', free: 'Free', daily: 'Daily', dailyPlay: "Today's course", signIn: 'Sign in to Game Center for rankings', dailyBest: "Today's best",
    leaderboard: 'Leaderboard', global: 'Global', rank: 'Your rank', players: 'players', syncPending: 'sync pending',
    settings: 'Settings', sound: 'Sound', music: 'Music', haptics: 'Haptics', language: 'Language', system: 'System', nickname: 'Nickname',
    enterName: 'Pick your nickname', save: 'Save', cancel: 'Cancel', reset: 'Reset save', privacy: 'Privacy & deletion', options: 'Ad choices', report: 'Report ad', unavailable: 'Choices unavailable. Ads are off.',
    resetConfirm: 'Clear the game save and pending scores on this device? Cloud saves and rankings remain. Sync may restore data.', offline: 'offline', refresh: 'Refresh', loading: 'Loading…',
    close: 'Close', you: 'You', version: 'Version', credits: 'Credits', invalidName: 'Enter a valid 3–16 char name',
    sensitivity: 'Sensitivity', coach: 'Climb high · Drag to land on platforms',
    reached: 'Reached', zone_meadow: 'Meadow', zone_sky: 'Sky', zone_clouds: 'Clouds', zone_dawn: 'Dawn', zone_aurora: 'Aurora', zone_strato: 'Stratosphere', zone_space: 'Space', zone_cosmos: 'Cosmos', newZone: 'New zone',
    stage_1: 'Wings! You fall slower', stage_2: 'Rocket! Lift-off every 7 new platforms', stage_3: 'Low gravity! Longer jumps',
    bestCombo: 'Best combo',
    journey: 'Journey', climbForever: 'climb forever', start: 'start',
    watchContinue: 'Watch ad to continue', adUnavailable: 'Ad unavailable', continueOnce: 'Continue once',
    pause: 'Pause', resume: 'Resume', mainMenu: 'Main menu', paused: 'Paused',
    molaTopic: 'Rest cloud topic?', molaSet_en: 'English', molaSet_flags: 'Flags', molaSet_kana: 'Japanese',
    molaResult: '{ok} / {total} right on clouds',
  },
} as const;

export function lang(): 'tr' | 'en' {
  return navigator.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export let t = STRINGS[lang()];

/** Re-point the active string table. Called at boot from the saved override (main.ts). */
export function setLang(l: 'tr' | 'en'): void {
  t = STRINGS[l];
}

/** Localized zone name for a zones.ts key. */
export function zoneLabel(key: string): string {
  return (t as Record<string, string>)[`zone_${key}`] ?? key;
}

/** What reaching a transformation stage gives the player. */
export function stageLabel(stage: 1 | 2 | 3): string {
  return t[`stage_${stage}`];
}

export function createUI(
  root: HTMLElement,
  handlers: { onPlay(mode: GameMode): void; onShare(): void; onToggleMute(): boolean; hasLeaderboard(): boolean; onLeaderboard(): void; onSettings(): void; onZones(): void; onPause(): void; onMainMenu(): void },
): {
  showMenu(best: number, dailyBest: number, rank?: string, mola?: { set: MolaSet; onSelect(set: MolaSet): void }): void;
  showGameOver(score: number, best: number, isRecord: boolean, daily?: { day: number; best: number }, bestCombo?: number, onRevive?: (() => void) | null, rewarded?: boolean, goal?: Goal | null, molaAttempts?: readonly MolaAttempt[]): void;
  setRank(rank: string): void;
  showHud(daily?: { day: number }): void;
  setScore(m: number): void;
  setMuted(muted: boolean): void;
  toast(msg: string): void;
  showOnboardingTip(): void;
  setZone(name: string, progress: number): void;
  showZoneBanner(name: string, detail?: string): void;
  setCombo(combo: number, fraction: number): void;
  clearCombo(): void;
  showPause(cbs: { onResume(): void; onMainMenu(): void }): void;
  screen(): 'menu' | 'over' | null;
} {
  root.innerHTML = `
    <div class="hud hidden"><div class="pill"><span id="score">0 m</span><span class="where"><span id="zone"></span><span id="daybadge" class="hidden"></span></span><div class="zonebar"><div id="zonebar-fill"></div></div></div></div>
    <div class="combo-meter" id="combo-meter"><span id="combo-x"></span><div class="combo-bar"><div id="combo-fill"></div></div></div>
    <button class="mute" id="mute" aria-label="sound"></button>
    <button class="pause hidden" id="pause" aria-label="pause">${icon('pause')}</button>
    <div class="panel" id="panel"></div>
    <div class="toast hidden" id="toast"></div>
  `;
  const hud = root.querySelector('.hud') as HTMLElement;
  const scoreEl = root.querySelector('#score') as HTMLElement;
  const dayBadge = root.querySelector('#daybadge') as HTMLElement;
  const zoneEl = root.querySelector('#zone') as HTMLElement;
  const zoneFill = root.querySelector('#zonebar-fill') as HTMLElement;
  const comboMeter = root.querySelector('#combo-meter') as HTMLElement;
  const comboX = root.querySelector('#combo-x') as HTMLElement;
  const comboFill = root.querySelector('#combo-fill') as HTMLElement;
  const panel = root.querySelector('#panel') as HTMLElement;
  const muteBtn = root.querySelector('#mute') as HTMLButtonElement;
  const toastEl = root.querySelector('#toast') as HTMLElement;
  let lastScore = -1;

  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMuted(handlers.onToggleMute());
  });

  const pauseBtn = root.querySelector('#pause') as HTMLButtonElement;
  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onPause();
  });

  function setMuted(muted: boolean): void {
    muteBtn.innerHTML = icon(muted ? 'mute' : 'sound');
  }

  function button(label: string, ghost: boolean, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    if (ghost) b.className = 'ghost';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  /** A compact circular icon button (leaderboard/journey/settings/share). */
  function iconButton(name: IconName, label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = 'icon-btn';
    b.innerHTML = icon(name);
    b.setAttribute('aria-label', label);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  let currentScreen: 'menu' | 'over' | null = null;
  /** Swap the panel to a poster screen; play the entrance animation only on a genuine screen change
   *  (not on in-place data updates like a menu rank update). */
  function swapPanel(screen: 'menu' | 'over', build: (head: HTMLElement, body: HTMLElement) => void): void {
    root.querySelectorAll('.coach-tip, .zone-banner').forEach((el) => el.remove());
    panel.classList.remove('hidden');
    const animate = currentScreen !== screen;
    currentScreen = screen;
    const poster = document.createElement('div');
    poster.className = `poster ${screen}${animate ? ' enter' : ''}`;
    // two halves, so a phone on its side can show them next to each other
    const head = document.createElement('div');
    head.className = 'poster-head';
    const body = document.createElement('div');
    body.className = 'poster-body';
    build(head, body);
    poster.append(head, body);
    panel.replaceChildren(poster);
  }

  function showMenu(best: number, dailyBest: number, rank?: string, mola?: { set: MolaSet; onSelect(set: MolaSet): void }): void {
    clearCombo();
    hud.classList.add('hidden');
    pauseBtn.classList.add('hidden');
    swapPanel('menu', (head, body) => {
      head.innerHTML = `${mascot('calm')}${wordmark(t.title)}<div class="tagline">${t.hint}</div>`;
      const actions = document.createElement('div');
      actions.className = 'poster-actions';
      actions.append(button(t.play, false, () => handlers.onPlay('free')));
      actions.append(button(t.dailyPlay, true, () => handlers.onPlay('daily')));
      body.append(actions);
      if (mola) {
        const picker = document.createElement('div');
        picker.className = 'mola-picker';
        const label = document.createElement('div');
        label.className = 'mola-picker-label';
        label.textContent = t.molaTopic;
        const row = document.createElement('div');
        row.className = 'mola-picker-row';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', t.molaTopic);
        const sets: readonly MolaSet[] = ['en', 'flags', 'kana'];
        const btns: HTMLButtonElement[] = [];
        for (const s of sets) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `mola-pick${s === mola.set ? ' active' : ''}`;
          b.setAttribute('aria-pressed', String(s === mola.set));
          b.textContent = t[`molaSet_${s}`];
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            for (let i = 0; i < sets.length; i++) {
              const on = sets[i] === s;
              btns[i]!.classList.toggle('active', on);
              btns[i]!.setAttribute('aria-pressed', String(on));
            }
            mola.onSelect(s);
          });
          btns.push(b);
          row.append(b);
        }
        picker.append(label, row);
        body.append(picker);
      }
      const icons = document.createElement('div');
      icons.className = 'icon-row';
      if (handlers.hasLeaderboard()) icons.append(iconButton('trophy', t.leaderboard, handlers.onLeaderboard));
      icons.append(iconButton('map', t.journey, handlers.onZones));
      icons.append(iconButton('gear', t.settings, handlers.onSettings));
      body.append(icons);
      const parts = [
        rank ? `${t.best}: ${best} m · ${rank}` : best > 0 ? `${t.best}: ${best} m` : '',
        dailyBest > 0 ? `${t.dailyBest}: ${dailyBest} m` : '',
      ].filter(Boolean);
      if (parts.length) {
        const chip = document.createElement('div');
        chip.className = 'stat-chip';
        chip.textContent = parts.join(' · ');
        body.append(chip);
      }
    });
  }

  function showGameOver(score: number, best: number, isRecord: boolean, daily?: { day: number; best: number }, bestCombo = 0, onRevive?: (() => void) | null, rewarded = false, goal: Goal | null = null, molaAttempts?: readonly MolaAttempt[]): void {
    clearCombo();
    pauseBtn.classList.add('hidden');
    hud.classList.add('hidden');
    swapPanel('over', (head, body) => {
      const subLine = isRecord
        ? `<div class="sub record">${t.record}</div>`
        : daily
          ? `<div class="sub">${t.dailyBest}: ${daily.best} m</div>`
          : `<div class="sub">${t.best}: ${best} m</div>`;
      const goalLine = goal ? `<div class="sub goal">${t[`goal_${goal.kind}`].replace('{m}', String(goal.meters))}</div>` : '';
      const rankLine = '<div id="run-rank" class="sub"></div>';
      const comboLine = bestCombo >= 2 ? `<div class="sub">${t.bestCombo}: ×${bestCombo}</div>` : '';
      head.innerHTML = `${mascot(isRecord ? 'happy' : 'sad')}<div class="score-big">${score} m</div>${subLine}${goalLine}${rankLine}${comboLine}`;
      if (molaAttempts && molaAttempts.length > 0) {
        const right = molaAttempts.filter((a) => a.correct).length;
        const summary = document.createElement('div');
        summary.className = 'sub mola-summary';
        summary.textContent = t.molaResult.replace('{ok}', String(right)).replace('{total}', String(molaAttempts.length));
        const chips = document.createElement('div');
        chips.className = 'mola-chips';
        const ordered = [...molaAttempts.filter((a) => a.correct), ...molaAttempts.filter((a) => !a.correct)];
        for (const a of ordered) {
          const chip = document.createElement('span');
          chip.className = `mola-chip${a.correct ? ' ok' : ''}`;
          chip.textContent = a.pair;
          chips.append(chip);
        }
        head.append(summary, chips);
      }
      const actions = document.createElement('div');
      actions.className = 'poster-actions';
      actions.append(button(t.again, false, () => handlers.onPlay(daily ? 'daily' : 'free')));
      if (onRevive) {
        const resume = button(rewarded ? t.watchContinue : t.continueOnce, true, onRevive);
        resume.id = 'revive';
        actions.append(resume);
      }
      actions.append(button(t.mainMenu, true, handlers.onMainMenu));
      body.append(actions);
      const icons = document.createElement('div');
      icons.className = 'icon-row';
      if (handlers.hasLeaderboard()) icons.append(iconButton('trophy', t.leaderboard, handlers.onLeaderboard));
      icons.append(iconButton('share', t.share, handlers.onShare));
      body.append(icons);
    });
  }

  function showHud(daily?: { day: number }): void {
    setZone('', 0);
    clearCombo();
    currentScreen = null; // next menu/game-over is a genuine screen change → animate its entrance
    panel.classList.add('hidden');
    panel.replaceChildren();
    hud.classList.remove('hidden');
    pauseBtn.classList.remove('hidden');
    if (daily) {
      dayBadge.textContent = `#${daily.day}`;
      dayBadge.classList.remove('hidden');
    } else {
      dayBadge.classList.add('hidden');
    }
  }

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function toast(msg: string): void {
    clearTimeout(toastTimer); // an earlier toast must not cut this one short
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 1600);
  }

  function showOnboardingTip(): void {
    const tip = document.createElement('div');
    tip.className = 'coach-tip';
    tip.innerHTML = `${icon('drag')}<span>${t.coach}</span>`;
    root.parentElement?.addEventListener('pointermove', (event) => {
      if (event.buttons) tip.remove();
    }, { once: true });
    root.append(tip);
    setTimeout(() => tip.classList.add('fade'), 2000);
    setTimeout(() => tip.remove(), 2900);
  }

  let lastZoneName = '';
  let lastPct = -1;
  function setZone(name: string, progress: number): void {
    if (name !== lastZoneName) {
      lastZoneName = name;
      zoneEl.textContent = name;
    }
    const pct = Math.round(progress * 100);
    if (pct !== lastPct) {
      lastPct = pct;
      zoneFill.style.width = `${pct}%`;
    }
  }

  function showZoneBanner(name: string, detail?: string): void {
    root.querySelector('.zone-banner')?.remove();
    const b = document.createElement('div');
    b.className = 'zone-banner';
    const title = document.createElement('b');
    title.textContent = name;
    b.append(title);
    if (detail) {
      const line = document.createElement('div');
      line.className = 'stage-line';
      line.textContent = detail;
      b.append(line);
    }
    root.append(b);
    const hold = detail ? 2000 : 900; // two lines need longer to read
    setTimeout(() => b.classList.add('fade'), hold);
    setTimeout(() => b.remove(), hold + 700);
  }

  function showPause(cbs: { onResume(): void; onMainMenu(): void }): void {
    root.querySelector('.pause-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay pause-overlay';
    overlay.innerHTML = `<div class="modal"><h2>${t.paused}</h2></div>`;
    const modal = overlay.querySelector('.modal') as HTMLElement;
    const resume = button(t.resume, false, () => {
      overlay.remove();
      cbs.onResume();
    });
    const menu = button(t.mainMenu, true, () => {
      overlay.remove();
      cbs.onMainMenu();
    });
    const actions = document.createElement('div');
    actions.className = 'modal-actions';
    actions.append(menu, resume);
    modal.append(actions);
    root.append(overlay);
  }

  function setCombo(combo: number, fraction: number): void {
    comboMeter.classList.add('on');
    comboX.textContent = `×${combo}`;
    comboX.style.fontSize = `${18 + Math.min(combo, 8) * 2}px`;
    comboX.classList.toggle('hot', combo >= 5);
    comboFill.style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
  }
  function clearCombo(): void {
    comboMeter.classList.remove('on');
  }

  return {
    showMenu,
    showGameOver,
    setRank(rank) {
      const row = panel.querySelector('#run-rank');
      if (row) row.textContent = `${t.rank}: ${rank}`;
    },
    showHud,
    setScore: (m) => {
      if (m === lastScore) return;
      lastScore = m;
      scoreEl.textContent = `${m} m`;
    },
    setMuted,
    toast,
    showOnboardingTip,
    setZone,
    showZoneBanner,
    setCombo,
    clearCombo,
    showPause,
    screen: () => currentScreen,
  };
}
