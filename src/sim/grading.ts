import { clamp } from './flightModel';
import type { Pad } from './pad';
import type { Flight } from './state';

/**
 * Landing quality is the variable; landing success is not. There is no fail
 * state anywhere in this project — a visitor who rage-quits leaves with a worse
 * impression of the owner than a visitor who greases it on the first go.
 *
 * Rewritten for the pad. Sink rate survives unchanged; centreline offset and
 * the flare do not apply to a helicopter, and two rotary-specific terms take
 * their place:
 *
 * | Term | Why it is in |
 * |---|---|
 * | Sink rate | The same instinct as before, and still the main one |
 * | Offset from the pad centre | Replaces centreline. A pad has a circle to hit |
 * | Drift | The rotary failure mode: touching down while still sliding |
 * | Heading vs the pad's marking | Cheap, readable, rewards a tidy approach |
 */

/** m/s to feet per minute — the unit every pilot judges a landing in. */
const MS_TO_FPM = 196.85;

/** Below this sink rate nothing is deducted — a firm arrival is not a bad one. */
const FREE_FPM = 100;

/** Below this drift nothing is deducted. Nobody puts it down perfectly still. */
const FREE_DRIFT = 1; // m/s

const OFFSET_WEIGHT = 3; // points per metre from the centre
const DRIFT_WEIGHT = 8; // points per m/s over the free allowance
const HEADING_WEIGHT = 0.12; // points per degree off the pad's marking
const OFF_PAD_PENALTY = 25; // points for not being on the deck at all

export interface Grade {
  score: number; // 0..100
  fpm: number;
  offset: number; // m from the pad centre
  drift: number; // m/s horizontal at touchdown
  headingError: number; // rad, signed, -PI..PI
  onPad: boolean;
  verdict: string;
}

/** Shortest signed angle to zero. Landing 350° off is 10° off, not 350°. */
function normaliseAngle(a: number): number {
  const wrapped = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  return wrapped - Math.PI;
}

/**
 * Dry ATC register throughout. Restraint reads as authentic here; a joke would
 * cheapen the whole thing.
 *
 * These five bands are specified in TECHNICAL.md and are deliberately left
 * exactly as they were — they speak only to how hard the touchdown was, which
 * is honest even when the aircraft is nowhere near the pad. **A line for
 * missing the pad entirely is content, not engineering**, so it is the owner's
 * to write in Phase 8; `onPad` is on the Grade so the UI can say something the
 * moment there is something to say. Score already reflects it.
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
export function grade(f: Flight, pad: Pad): Grade {
  const fpm = Math.abs(f.vs) * MS_TO_FPM;

  // Radial, not lateral: a pad can be missed long and short as easily as left
  // and right, which was never true of a 3km runway.
  const dx = f.pos.x - pad.x;
  const dz = f.pos.z - pad.z;
  const offset = Math.sqrt(dx * dx + dz * dz);

  const drift = Math.sqrt(f.speed * f.speed + f.latSpeed * f.latSpeed);
  const headingError = normaliseAngle(f.heading - pad.heading);
  const onPad = offset <= pad.deckRadius;

  let score = 100;
  score -= Math.max(0, fpm - FREE_FPM) * 0.08;
  score -= offset * OFFSET_WEIGHT;
  score -= Math.max(0, drift - FREE_DRIFT) * DRIFT_WEIGHT;
  score -= Math.abs((headingError * 180) / Math.PI) * HEADING_WEIGHT;
  if (!onPad) score -= OFF_PAD_PENALTY;

  return {
    score: clamp(Math.round(score), 0, 100),
    fpm,
    offset,
    drift,
    headingError,
    onPad,
    verdict: verdictFor(fpm),
  };
}
