/**
 * Decided once, at load. A visitor without a keyboard gets the on-rails build:
 * the aircraft flies itself and they look around. `?rails` forces it on a desktop
 * so it can be tested without a phone.
 *
 * "Touch and nothing finer" rather than a width check — a small laptop window can
 * still fly, and a large tablet still cannot.
 */
export const RAILS: boolean =
  new URLSearchParams(window.location.search).has('rails') ||
  (window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches);

/** Read live rather than cached: a visitor can change it while the tab is open. */
export const reducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
