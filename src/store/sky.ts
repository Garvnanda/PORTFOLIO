import { SKY_AT } from '../content/portfolio';
import type { Time, Weather } from './useSettings';

/**
 * The sky as it is outside: the hour from the clock and the sun, the rest from Open-Meteo,
 * which is free, wants no key and keeps no account. Every way this can go wrong ends in what
 * the clock alone can tell, so LIVE always does something.
 */
export interface Outside {
  readonly time: Time;
  readonly weather: Weather;
  /** 0 to 1 of the sky covered. */
  readonly cover: number;
  /** For the note beside the control. */
  readonly how: string;
}

const TWILIGHT = 50 * 60; // s either side of the sun crossing the horizon
const TIMEOUT = 6000; // ms

/** Without knowing where, an ordinary day: up at half past six, down at half past six. */
export function byClock(at: Date): Time {
  const hour = at.getHours() + at.getMinutes() / 60;
  return hour >= 7.5 && hour < 17.5 ? 'day' : (hour >= 5.5 && hour < 7.5) || (hour >= 17.5 && hour < 19.5) ? 'dusk' : 'night';
}

const number = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const first = (v: unknown): number | null => (Array.isArray(v) ? number(v[0]) : null);

/** Null for anything that is not the answer that was asked for. Codes are the WMO's. */
export function fromReport(body: unknown): Omit<Outside, 'how'> | null {
  const { current, daily } = (typeof body === 'object' && body !== null ? body : {}) as Record<string, Record<string, unknown> | undefined>;
  const [now, code, cover] = [number(current?.time), number(current?.weather_code), number(current?.cloud_cover)];
  const [up, down] = [first(daily?.sunrise), first(daily?.sunset)];
  if (now === null || code === null || cover === null || up === null || down === null) return null;
  const near = Math.min(Math.abs(now - up), Math.abs(now - down)) < TWILIGHT;
  const wet = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const thick = code === 45 || code === 48 || (code >= 71 && code <= 77) || code === 85 || code === 86;
  return {
    time: near ? 'dusk' : now > up && now < down ? 'day' : 'night',
    weather: wet ? 'rain' : thick ? 'haze' : 'clear',
    cover: Math.min(Math.max(cover / 100, 0), 1),
  };
}

/** To a tenth of a degree, some ten kilometres: enough for the weather, and not an address. */
const coarse = (degrees: number): string => degrees.toFixed(1);

const locate = (): Promise<{ latitude: number; longitude: number } | null> =>
  new Promise((done) => {
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition(({ coords }) => done(coords), () => done(null), { maximumAge: 3600_000, timeout: 20_000 });
  });

export async function outside(): Promise<Outside> {
  const clock: Outside = { time: byClock(new Date()), weather: 'clear', cover: 0.5, how: 'BY YOUR CLOCK' };
  const at = SKY_AT ?? (await locate());
  if (!at) return clock;
  try {
    const query = new URLSearchParams({
      latitude: coarse(at.latitude), longitude: coarse(at.longitude), current: 'weather_code,cloud_cover', daily: 'sunrise,sunset',
      timeformat: 'unixtime', timezone: 'auto', forecast_days: '1',
    });
    const answer = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal: AbortSignal.timeout(TIMEOUT), referrerPolicy: 'no-referrer' });
    const report = answer.ok ? fromReport(await answer.json()) : null;
    return report ? { ...report, how: SKY_AT ? `AS IT IS OVER ${SKY_AT.name}` : 'AS IT IS OUTSIDE' } : clock;
  } catch {
    return clock;
  }
}
