import { Color } from 'three';
import { HOURS } from '../palette';
import type { Time, Weather } from '../store/useSettings';

/**
 * One city in three lights, and three kinds of air to see it through. Same geometry, same
 * materials: these two tables are the whole of the difference.
 *
 * `horizon` doubles as the fog colour. That identity is what makes the draw-distance cut read
 * as atmosphere rather than as a wall, so there is one value here and never two.
 */
export interface Theme {
  horizon: Color;
  zenith: Color;
  /** The pair the hour is painted in: see `palette.ts`. */
  side: Color;
  middle: Color;
  /** Sun or moon: direction it comes *from*, its colour, and how hard it hits. */
  sunX: number;
  sunY: number;
  sunZ: number;
  sun: Color;
  sunLight: number;
  /** Strength of the disc and halo in the sky, separate from the light it casts. */
  halo: number;
  fill: Color;
  bounce: Color;
  fillLight: number;
  ambient: number;
  /** Reflections off the airframe and the instrument panel. */
  environment: number;
  fieldA: Color;
  fieldB: Color;
  /** 0..1, how far it is from evening. */
  day: number;
  stars: number;
  /** Street, pad and window lights, 0..1. */
  lamps: number;
}

const c = (hex: string) => new Color(hex);
const pair = (time: Time) => ({ side: c(HOURS[time].side), middle: c(HOURS[time].middle) });

/** Where the sun is by day. The shadows on the ground are drawn for it: see Ground.tsx. */
export const DAY_SUN = { x: 0.62, y: 0.6, z: -0.5 } as const;

export const THEMES: Readonly<Record<Time, Theme>> = {
  day: {
    ...pair('day'),
    // Mid-morning, the sun over the pilot's shoulder and on the fronts of everything.
    horizon: c('#b4c6d2'), zenith: c('#2f68ac'),
    sunX: DAY_SUN.x, sunY: DAY_SUN.y, sunZ: DAY_SUN.z,
    sun: c('#ffedd0'), sunLight: 3.4, halo: 0.45,
    fill: c('#b9c8d8'), bounce: c('#6b655a'), fillLight: 1.2,
    ambient: 0.16, environment: 0.75,
    fieldA: c('#33482a'), fieldB: c('#5a6a3c'),
    day: 1, stars: 0, lamps: 0,
  },
  dusk: {
    ...pair('dusk'),
    // A strip of sun under a cold sky. The one everybody sees first.
    horizon: c('#333f4d'), zenith: c('#0c1522'),
    sunX: 0.3, sunY: 0.035, sunZ: 0.95,
    sun: c('#ff9558'), sunLight: 0.9, halo: 0.75,
    fill: c('#6d86a6'), bounce: c('#15171a'), fillLight: 0.75,
    ambient: 0.12, environment: 0.9,
    fieldA: c('#1f2a1f'), fieldB: c('#38352a'),
    day: 0, stars: 0.3, lamps: 0.8,
  },
  night: {
    ...pair('night'),
    // Moonlight, and the lamps do the work.
    horizon: c('#121c2a'), zenith: c('#03060d'),
    sunX: -0.45, sunY: 0.5, sunZ: 0.72,
    sun: c('#a9c0ea'), sunLight: 0.45, halo: 0.3,
    fill: c('#40587d'), bounce: c('#0b0d11'), fillLight: 0.5,
    ambient: 0.08, environment: 0.9,
    fieldA: c('#0e1512'), fieldB: c('#191b19'),
    day: 0, stars: 1, lamps: 1,
  },
};

export interface Air {
  near: number; // m, where things begin to fade
  far: number; // m, where they are gone
  /** Share of the usual cloud. */
  clouds: number;
  /** Share of the sun that gets through. */
  sun: number;
  /** 0..1, how far the colour has gone out of the sky, and the top of it down to the horizon. */
  dull: number;
  rain: number;
  /** Added to the lamps: people put lights on in bad weather. */
  lamps: number;
}

export const AIR: Readonly<Record<Weather, Air>> = {
  clear: { near: 420, far: 5600, clouds: 0.85, sun: 1, dull: 0, rain: 0, lamps: 0 },
  haze: { near: 0, far: 760, clouds: 0.25, sun: 0.45, dull: 0.55, rain: 0, lamps: 0.35 },
  rain: { near: 110, far: 2300, clouds: 1.5, sun: 0.12, dull: 0.9, rain: 1, lamps: 0.6 },
};
