import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_SENSITIVITY, DEFAULT_SPEED, PRESET_LEVELS, type PresetLevel } from '../sim/presets';
import { oneOf, safeStorage } from './persistence';

/** The overhead panel. Everything on it survives a reload, when storage exists. */
export type Quality = 'auto' | 'high' | 'medium' | 'low';
export const QUALITIES: readonly Quality[] = ['auto', 'high', 'medium', 'low'];

export interface Settings {
  quality: Quality;
  hud: boolean;
  subtitles: boolean;
  sound: boolean;
  sensitivity: PresetLevel;
  speed: PresetLevel;
}

const DEFAULTS: Settings = {
  quality: 'auto',
  hud: true,
  subtitles: true,
  sound: true,
  sensitivity: DEFAULT_SENSITIVITY,
  speed: DEFAULT_SPEED,
};

/** Storage is a trust boundary: it can hold an older build's shape, or a hand edit. */
export function readSettings(saved: unknown): Settings {
  const s = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  const flag = (key: 'hud' | 'subtitles' | 'sound') =>
    typeof s[key] === 'boolean' ? (s[key] as boolean) : DEFAULTS[key];
  return {
    quality: oneOf(s.quality, QUALITIES, DEFAULTS.quality),
    hud: flag('hud'),
    subtitles: flag('subtitles'),
    sound: flag('sound'),
    sensitivity: oneOf(s.sensitivity, PRESET_LEVELS, DEFAULTS.sensitivity),
    speed: oneOf(s.speed, PRESET_LEVELS, DEFAULTS.speed),
  };
}

export const useSettings = create<Settings>()(
  persist((): Settings => DEFAULTS, {
    name: 'flight-settings',
    storage: createJSONStorage(() => safeStorage),
    merge: (saved) => readSettings(saved),
  }),
);
