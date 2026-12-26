function parseCssTime(value) {
  const time = String(value || '').trim();
  const amount = Number.parseFloat(time) || 0;
  return time.endsWith('ms') ? amount : amount * 1000;
}

export function prefersReducedMotion(view = globalThis) {
  return Boolean(view?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

export function readMotionDuration(name, view = globalThis, element = view?.document?.documentElement) {
  if (!element) return 0;
  return parseCssTime(view?.getComputedStyle?.(element)?.getPropertyValue?.(name));
}

export function whenMotionEnds(element, options) {
  const animations = element?.getAnimations?.(options) || [];
  return Promise.allSettled(animations.map((animation) => animation.finished));
}

export function holdDialogSize(dialog) {
  const { width, height } = dialog.getBoundingClientRect();
  if (!width || !height) return;
  dialog.style.minWidth = `${width}px`;
  dialog.style.minHeight = `${height}px`;
  void whenMotionEnds(dialog).then(() => {
    dialog.style.minWidth = '';
    dialog.style.minHeight = '';
  });
}
