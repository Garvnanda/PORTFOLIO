import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_SENSITIVITY, DEFAULT_SPEED, PRESET_LEVELS, type PresetLevel } from '../sim/presets';
import { oneOf, safeStorage } from './persistence';

/** What a visitor has set, and finds again after a reload when storage exists. */
export type Quality = 'auto' | 'high' | 'medium' | 'low';
export const QUALITIES: readonly Quality[] = ['auto', 'high', 'medium', 'low'];

/** The sky over the city. `live` keeps the other two as they are outside. */
export const TIMES = ['day', 'dusk', 'night'] as const;
export const WEATHERS = ['clear', 'haze', 'rain'] as const;
export type Time = (typeof TIMES)[number];
export type Weather = (typeof WEATHERS)[number];

export interface Settings {
  time: Time;
  weather: Weather;
  live: boolean;
  quality: Quality;
  hud: boolean;
  subtitles: boolean;
  sound: boolean;
  /** The keys it is flown with stand on the window while somebody flies by hand. */
  keys: boolean;
  /** Has been taught them once. */
  taught: boolean;
  sensitivity: PresetLevel;
  speed: PresetLevel;
}

const DEFAULTS: Settings = {
  time: 'night',
  weather: 'clear',
  live: false,
  quality: 'auto',
  hud: false,
  subtitles: true,
  sound: true,
  keys: true,
  taught: false,
  sensitivity: DEFAULT_SENSITIVITY,
  speed: DEFAULT_SPEED,
};

/** Storage is a trust boundary: it can hold an older build's shape, or a hand edit. */
export function readSettings(saved: unknown): Settings {
  const s = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  const flag = (key: 'hud' | 'subtitles' | 'sound' | 'live' | 'keys' | 'taught') =>
    typeof s[key] === 'boolean' ? (s[key] as boolean) : DEFAULTS[key];
  return {
    time: oneOf(s.time, TIMES, DEFAULTS.time),
    weather: oneOf(s.weather, WEATHERS, DEFAULTS.weather),
    live: flag('live'),
    quality: oneOf(s.quality, QUALITIES, DEFAULTS.quality),
    hud: flag('hud'),
    subtitles: flag('subtitles'),
    sound: flag('sound'),
    keys: flag('keys'),
    taught: flag('taught'),
    sensitivity: oneOf(s.sensitivity, PRESET_LEVELS, DEFAULTS.sensitivity),
    speed: oneOf(s.speed, PRESET_LEVELS, DEFAULTS.speed),
  };
}

export const useSettings = create<Settings>()(
  persist((): Settings => DEFAULTS, {
    name: 'flight-settings',
    storage: createJSONStorage(() => safeStorage),
    merge: (saved) => readSettings(saved),
    // Night, and no numbers on the window, also for whoever was here when it was dusk with them.
    version: 1,
    migrate: (saved) => ({ ...readSettings(saved), time: DEFAULTS.time, live: false, hud: DEFAULTS.hud }),
  }),
);
