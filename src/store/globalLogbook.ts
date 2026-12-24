import type { Grade } from '../sim/grading';

/**
 * The optional backend's client. Fire and forget in one direction, best effort in
 * the other: with no API, a broken one or a slow one, every function here ends in
 * silence and the site is unchanged.
 */
export interface GlobalLogbook {
  landings: number;
  best: number;
  average: number;
}

/** Off in dev and on any host without the API unless it is asked for at build time. */
const ENABLED = import.meta.env.VITE_LOGBOOK_API === '1';
const TIMEOUT = 4000; // ms

/** Never awaited. `keepalive` lets it finish if the visitor leaves straight after. */
export function reportLanding(pad: number, g: Grade, durationMs: number): void {
  if (!ENABLED) return;
  fetch('/api/flights', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      pad,
      score: g.score,
      fpm: g.fpm,
      offset: g.offset,
      drift: g.drift,
      durationMs: Math.round(durationMs),
    }),
  }).catch(() => undefined);
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Null means "say nothing about it", which is what every consumer does. */
export async function fetchGlobalLogbook(): Promise<GlobalLogbook | null> {
  if (!ENABLED) return null;
  try {
    const res = await fetch('/api/logbook', { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<Record<keyof GlobalLogbook, unknown>> | null;
    if (!body || !isCount(body.landings) || !isCount(body.best) || !isCount(body.average)) return null;
    return { landings: body.landings, best: body.best, average: body.average };
  } catch {
    return null;
  }
}
