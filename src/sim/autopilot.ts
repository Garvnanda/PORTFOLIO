import { idealAltitude } from './approach';
import { windAt } from './conditions';
import { BACK_SPEED, clamp, LATERAL_GAIN, MAX_BANK, TUNING, turnAuthority } from './flightModel';
import type { Pad } from './pad';
import type { Flight } from './state';

/**
 * Flies the approach through the same three inputs the keyboard writes.
 *
 * Used by the mobile build, where the visitor only looks around, and by the
 * cruise segment. Unlike the bang-bang pilot in `approachFlight.test.ts` — which
 * exists to prove a *keyboard* can land this — it uses proportional inputs,
 * because here the only thing that matters is that the ride looks smooth.
 */

const CRUISE_SPEED = 34; // m/s
/** Speed asked for per metre still to go. Sets how early it starts slowing. */
const SPEED_PER_METRE = 0.13; // 1/s
/** Close enough to the pad centre to start straight down. */
const OVER_PAD = 2.5; // m

export function autopilot(f: Flight, pad: Pad): void {
  const dist = pad.z - f.pos.z;
  const dx = f.pos.x - pad.x;
  const height = f.pos.y - pad.elevation;

  // Ground velocity wanted, then the airspeed that gives it: the wind comes off
  // here once, and everything below works in the aircraft's own axes.
  const drift = windAt(f.pos.y);
  const creep = Math.abs(dist) > 1.5 ? Math.sign(dist) * 0.8 : 0;
  const wantVz = clamp(dist * SPEED_PER_METRE + creep, -2, CRUISE_SPEED);
  const wantVx = clamp(-dx * 0.3, -4, 4);
  const airX = wantVx - drift;
  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);

  // --- Speed. Feed-forward plus a correction, since cyclic commands a speed.
  const wantSpeed = clamp(wantVz * cos + airX * sin, -BACK_SPEED, CRUISE_SPEED);
  const authority = wantSpeed >= 0 ? TUNING.MAX_SPEED : BACK_SPEED;
  f.inPitch = clamp(-(wantSpeed / authority + (wantSpeed - f.speed) * 0.08), -1, 1);

  // --- Height: down the path, then straight down once stopped over the pad.
  let wantVs: number;
  const settled = Math.abs(dist) < OVER_PAD && Math.abs(dx) < OVER_PAD && Math.abs(f.speed) < 1.5;
  if (settled || height < 12) {
    wantVs = height > 10 ? -2.4 : height > 3 ? -1.2 : -0.45;
  } else {
    // Follow the slope, plus a correction back onto it.
    const slope = dist > 0 ? -f.speed * Math.tan((6 * Math.PI) / 180) : 0;
    wantVs = clamp(slope + (idealAltitude(pad, dist) - f.pos.y) * 0.4, -4.5, 4.5);
  }
  f.inThrottle = clamp(wantVs / TUNING.COLLECTIVE_K + (wantVs - f.vs) * 0.15, -1, 1);

  // --- Lateral: point into the wind while moving, lean into it when stopped —
  //     the same split `flightModel` makes for bank.
  const turning = turnAuthority(f.speed);
  const crab = turning * Math.asin(clamp(airX / Math.max(f.speed, 12), -0.5, 0.5));
  const steer = (f.heading - crab) * 2.5;
  // latSpeed runs along the pilot's right, which is (-cos, sin) in the world.
  const slide = (wantVz * sin - airX * cos) / (LATERAL_GAIN * MAX_BANK);
  f.inRoll = clamp(steer * turning + slide * (1 - turning), -1, 1);
}
