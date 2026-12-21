import { t } from './screens';

/** Yes/no card in the game's own look, instead of the system dialog. Resolves false when declined. */
export function askConfirm(root: HTMLElement, message: string, yes: string): Promise<boolean> {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay confirm-overlay';
    overlay.innerHTML = '<div class="modal" role="alertdialog" aria-modal="true"><p></p><div class="modal-actions"><button class="ghost danger"></button><button></button></div></div>';
    overlay.querySelector('p')!.textContent = message;
    const [ok, cancel] = overlay.querySelectorAll('button');
    ok!.textContent = yes;
    cancel!.textContent = t.cancel;
    const done = (v: boolean) => (): void => {
      overlay.remove();
      resolve(v);
    };
    ok!.addEventListener('click', done(true));
    cancel!.addEventListener('click', done(false));
    root.append(overlay);
  });
}
