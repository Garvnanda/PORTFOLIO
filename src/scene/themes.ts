import { Color } from 'three';
import type { Weather } from '../sim/conditions';

/**
 * One lighting treatment per pad. Same geometry, same materials — ARCHITECTURE.md
 * calls these re-dressings, and this table is the whole of the difference.
 *
 * `horizon` doubles as the fog colour. That identity is what makes the
 * draw-distance cut read as atmosphere rather than as a wall, so there is one
 * value here and never two.
 */
export interface Theme {
  horizon: Color;
  zenith: Color;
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
  fogNear: number; // m
  fogFar: number; // m
  clouds: number;
  stars: number;
  /** Pad, approach and window lights, 0..1. */
  lamps: number;
}

const c = (hex: string) => new Color(hex);

/**
 * All four are dark, by the owner's choice: from the last hour before sunrise to full
 * night. What changes is where the remaining light comes from.
 */
export const THEMES: readonly Theme[] = [
  {
    // Before dawn, clear: a strip of sun under a cold sky. The one everybody sees first.
    horizon: c('#333f4d'),
    zenith: c('#0c1522'),
    sunX: 0.3, sunY: 0.035, sunZ: 0.95,
    sun: c('#ff9558'), sunLight: 0.9, halo: 0.75,
    fill: c('#6d86a6'), bounce: c('#15171a'), fillLight: 0.75,
    ambient: 0.12, environment: 0.9,
    fieldA: c('#1f2a1f'), fieldB: c('#38352a'),
    fogNear: 350, fogFar: 5200,
    clouds: 0.85, stars: 0.3, lamps: 0.8,
  },
  {
    // Last light, haze: embers on the horizon and everything else already gone.
    horizon: c('#58392b'),
    zenith: c('#131824'),
    sunX: 0.34, sunY: 0.05, sunZ: 0.92,
    sun: c('#ff7032'), sunLight: 1.3, halo: 1,
    fill: c('#7d6a70'), bounce: c('#1c1512'), fillLight: 0.65,
    ambient: 0.1, environment: 0.9,
    fieldA: c('#2b2519'), fieldB: c('#40301f'),
    fogNear: 200, fogFar: 3400,
    clouds: 0.9, stars: 0.05, lamps: 0.85,
  },
  {
    // Fog after dusk: no sky to speak of, and the pad arrives late as a glow.
    horizon: c('#38424d'),
    zenith: c('#1b232d'),
    sunX: -0.6, sunY: 0.1, sunZ: 0.8,
    sun: c('#8ea2bf'), sunLight: 0.35, halo: 0,
    fill: c('#75879c'), bounce: c('#191d21'), fillLight: 0.7,
    ambient: 0.12, environment: 0.8,
    fieldA: c('#1d2623'), fieldB: c('#2c302b'),
    fogNear: 40, fogFar: 1100,
    clouds: 0.25, stars: 0, lamps: 1,
  },
  {
    // Night, crosswind: moonlight, and the lamps do the work.
    horizon: c('#121c2a'),
    zenith: c('#03060d'),
    sunX: -0.45, sunY: 0.5, sunZ: 0.72,
    sun: c('#a9c0ea'), sunLight: 0.45, halo: 0.3,
    fill: c('#40587d'), bounce: c('#0b0d11'), fillLight: 0.5,
    ambient: 0.08, environment: 0.9,
    fieldA: c('#0e1512'), fieldB: c('#191b19'),
    fogNear: 250, fogFar: 4200,
    clouds: 0.5, stars: 1, lamps: 1,
  },
];

/** The board's override only ever touches visibility; the time of day is the pad's. */
export function fogNear(theme: Theme, weather: Weather): number {
  return weather === 'fog' ? 50 : weather === 'clear' ? 700 : theme.fogNear;
}
export function fogFar(theme: Theme, weather: Weather): number {
  return weather === 'fog' ? 950 : weather === 'clear' ? 6000 : theme.fogFar;
}
