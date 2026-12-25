/** The loader is in `index.html`, where it can be seen before any of this has arrived. */
const loader = (): HTMLElement | null => document.getElementById('loader');

/** @param done 0 to 1 */
export const setLoaded = (done: number): void => loader()?.style.setProperty('--done', String(done));

/** Nothing behind it can be reached, or is read out, for as long as `on`: it is only being rehearsed. */
export function holdBehind(on: boolean): void {
  document.getElementById('root')!.inert = on;
}

/** Fades, and is then out of the way of everything. At once, for whoever has nothing to wait for. */
export function liftLoader(atOnce = false): void {
  const el = loader();
  if (!el) return;
  if (atOnce) return el.remove();
  el.dataset.done = '';
  // The bar on it is still filling up, and tells of that here as well.
  el.addEventListener('transitionend', (e) => e.target === el && el.remove());
}
