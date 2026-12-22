/** Relative-drag steering: the finger moves the target by its delta —
 *  it never needs to sit on the character. 1:1 in logical pixels,
 *  measured against the RENDERED canvas width (measureEl), which is
 *  narrower than the drag surface whenever the viewport is letterboxed. */
export function attachDrag(
  el: HTMLElement,
  logicalWidth: number,
  measureEl: HTMLElement = el,
  sensitivity: () => number = () => 1,
): { targetX(): number; reset(x: number): void; isDragging(): boolean } {
  let target = logicalWidth / 2;
  let lastClientX: number | null = null;
  let activePointerId: number | null = null;

  /** Buttons and modal controls (sliders, links, checkboxes) handle their own input: starting a
   *  drag, and so pointer capture, from them would swallow the click or the slider move. */
  const onControl = (e: PointerEvent): boolean =>
    e.target instanceof Element && e.target.closest('button, .modal-overlay, .mola-layer') !== null;

  const scale = () => logicalWidth / measureEl.clientWidth;

  el.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return; // right-click / secondary pointers never start a drag
    if (onControl(e)) return;
    if (activePointerId !== null) return; // one steering finger at a time
    activePointerId = e.pointerId;
    lastClientX = e.clientX;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    // No finger is steering (the first of two lifted, or a new run began under a held finger):
    // the touch that is still moving takes over from where it is, without a jump.
    if (activePointerId === null && e.pointerType === 'touch' && !onControl(e)) {
      activePointerId = e.pointerId;
      lastClientX = e.clientX;
      el.setPointerCapture(e.pointerId);
      return;
    }
    if (e.pointerId !== activePointerId || lastClientX === null) return;
    target += (e.clientX - lastClientX) * scale() * sensitivity();
    lastClientX = e.clientX;
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    lastClientX = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    targetX: () => target,
    reset(x: number) {
      target = x;
      lastClientX = null;
      activePointerId = null;
    },
    isDragging: () => activePointerId !== null,
  };
}
