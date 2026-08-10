import { clamp } from './flightModel';
import type { Runway } from './runway';
import type { Flight } from './state';

/**
 * Landing quality is the variable; landing success is not. There is no fail
 * state anywhere in this project — a visitor who rage-quits leaves with a worse
 * impression of the owner than a visitor who greases it on the first go.
 */

/** m/s to feet per minute — the unit every pilot judges a landing in. */
const MS_TO_FPM = 196.85;

/** The touchdown zone: aiming point on a real runway is about 300m in. */
const IDEAL_TOUCHDOWN = 300; // m past the threshold

/** Below this sink rate nothing is deducted — a firm arrival is not a bad one. */
const FREE_FPM = 100;

/** Nose-up attitude that counts as having flared at all. */
const FLARE_PITCH = 0.02; // rad

export interface Grade {
  score: number; // 0..100
  fpm: number;
  centreline: number; // m, absolute offset
  fromThreshold: number; // m
  flared: boolean;
  verdict: string;
}

/**
 * Dry ATC register throughout. Restraint reads as authentic here; a joke would
 * cheapen the whole thing.
 */
export function verdictFor(fpm: number): string {
  if (fpm < 100) return 'GREASER.';
  if (fpm < 250) return 'GOOD LANDING.';
  if (fpm < 450) return 'FIRM.';
  if (fpm < 700) return 'HARD LANDING. INSPECTION REQUIRED.';
  return 'THAT WAS A CONTROLLED CRASH.';
}

/**
 * Called once, on touchdown — allocating a result object here is fine, it
 * happens a handful of times a session and never inside the frame loop.
 */
export function grade(f: Flight, rw: Runway): Grade {
  const fpm = Math.abs(f.vs) * MS_TO_FPM;
  const centreline = Math.abs(f.pos.x - rw.x);
  const fromThreshold = f.pos.z - rw.z;
  const flared = f.pitch > FLARE_PITCH;

  let score = 100;
  score -= Math.max(0, fpm - FREE_FPM) * 0.08;
  score -= centreline * 1.5;
  score -= Math.abs(fromThreshold - IDEAL_TOUCHDOWN) * 0.03;
  if (!flared) score -= 15;

  return {
    score: clamp(Math.round(score), 0, 100),
    fpm,
    centreline,
    fromThreshold,
    flared,
    verdict: verdictFor(fpm),
  };
}
