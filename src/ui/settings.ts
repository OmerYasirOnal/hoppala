import { askConfirm } from './confirm';
import { t } from './screens';

export interface SettingsState {
  muted: boolean;
  music: boolean;
  haptics: boolean;
  lang: 'tr' | 'en' | 'system';
  ranked: boolean; // nickname row only when the build has online rankings
  name: string | null;
  native: boolean; // haptics row only shown on native
  version: string;
  sensitivity: number;
}

export interface SettingsCallbacks {
  onMute(muted: boolean): void;
  onMusic(on: boolean): void;
  onHaptics(on: boolean): void;
  onLang(lang: 'tr' | 'en' | 'system'): void;
  onEditName(): Promise<string | null>;
  onReset(): void;
  privacyOptions?: () => Promise<boolean>;
  onNotice(message: string): void;
  onClose(): void;
  onSensitivity(n: number): void;
}

/** Renders the settings overlay. Replaces any existing settings overlay under root. */
export function renderSettings(root: HTMLElement, state: SettingsState, cbs: SettingsCallbacks): void {
  root.querySelector('.settings-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay settings-overlay';
  const tr = document.documentElement.lang === 'tr';
  overlay.innerHTML = `
    <div class="modal">
      <h2>${t.settings}</h2>
      <label class="row"><span>${t.sound}</span><input type="checkbox" id="set-sound" ${state.muted ? '' : 'checked'} /></label>
      <label class="row"><span>${t.music}</span><input type="checkbox" id="set-music" ${state.music ? 'checked' : ''} /></label>
      ${state.native ? `<label class="row"><span>${t.haptics}</span><input type="checkbox" id="set-haptics" ${state.haptics ? 'checked' : ''} /></label>` : ''}
      <label class="row"><span>${t.language}</span>
        <select id="set-lang">
          <option value="system" ${state.lang === 'system' ? 'selected' : ''}>${t.system}</option>
          <option value="tr" ${state.lang === 'tr' ? 'selected' : ''}>Türkçe</option>
          <option value="en" ${state.lang === 'en' ? 'selected' : ''}>English</option>
        </select>
      </label>
      <label class="row"><span>${t.sensitivity}</span><input type="range" id="set-sens" min="0.5" max="2" step="0.1" value="${state.sensitivity}" /></label>
      ${state.ranked ? `<div class="row"><span>${t.nickname}</span><button class="ghost" id="set-name"></button></div>` : ''}
      <div class="row"><span>${t.version}</span><span class="dim">${state.version}</span></div>
      <div class="row"><a href="/privacy.html${tr ? '' : '#en'}">${t.privacy}</a></div>
      ${cbs.privacyOptions ? `<div class="row"><button class="ghost" id="ad-options">${t.options}</button></div>` : ''}
      ${state.native ? `<div class="row"><a href="/privacy.html#${tr ? 'silme' : 'deletion'}">${t.report}</a></div>` : ''}
      <div class="modal-actions">
        <button class="ghost danger" id="set-reset">${t.reset}</button>
        <button id="set-close">${t.close}</button>
      </div>
    </div>`;

  (overlay.querySelector('#set-sound') as HTMLInputElement).addEventListener('change', (e) => {
    cbs.onMute(!(e.target as HTMLInputElement).checked);
  });
  (overlay.querySelector('#set-music') as HTMLInputElement).addEventListener('change', (e) => {
    cbs.onMusic((e.target as HTMLInputElement).checked);
  });
  const hapt = overlay.querySelector('#set-haptics') as HTMLInputElement | null;
  hapt?.addEventListener('change', (e) => cbs.onHaptics((e.target as HTMLInputElement).checked));
  (overlay.querySelector('#set-lang') as HTMLSelectElement).addEventListener('change', (e) => {
    cbs.onLang((e.target as HTMLSelectElement).value as 'tr' | 'en' | 'system');
  });
  (overlay.querySelector('#set-sens') as HTMLInputElement).addEventListener('input', (e) => {
    cbs.onSensitivity(parseFloat((e.target as HTMLInputElement).value));
  });
  const name = overlay.querySelector<HTMLButtonElement>('#set-name');
  if (name) {
    name.textContent = state.name ?? '-';
    name.addEventListener('click', () => {
      void cbs.onEditName().then((n) => { name.textContent = n ?? '-'; });
    });
  }
  overlay.querySelector('#ad-options')?.addEventListener('click', async () => {
    if (!await cbs.privacyOptions?.()) cbs.onNotice(t.unavailable);
  });
  (overlay.querySelector('#set-reset') as HTMLButtonElement).addEventListener('click', () => {
    void askConfirm(root, t.resetConfirm, t.reset).then((yes) => { if (yes) cbs.onReset(); });
  });
  (overlay.querySelector('#set-close') as HTMLButtonElement).addEventListener('click', () => {
    overlay.remove();
    cbs.onClose();
  });
  root.append(overlay);
}
