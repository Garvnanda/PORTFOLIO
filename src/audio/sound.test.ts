import { expect, test, vi } from 'vitest';

/** Fails at once, like a file behind an ad blocker, and like Howler goes on calling itself loading. */
class Howl {
  readonly on: Record<string, (() => void)[]> = {};
  constructor({ onloaderror }: { onloaderror?: () => void }) {
    setTimeout(() => [onloaderror, ...(this.on.loaderror ?? [])].forEach((f) => f?.()));
  }
  once(name: string, f: () => void) {
    (this.on[name] ??= []).push(f);
  }
  state() {
    return 'loading';
  }
}
vi.mock('howler', () => ({ Howl, Howler: {} }));

test('sounds that failed before anybody asked do not hold the start up', async () => {
  const { loadAudio } = await import('./sound');
  await new Promise((r) => setTimeout(r, 30));
  const late = new Promise((r) => setTimeout(() => r('still waiting'), 300));
  expect(await Promise.race([loadAudio(['a line']).then(() => 'ready'), late])).toBe('ready');
});
