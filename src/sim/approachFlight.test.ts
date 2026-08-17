import { describe, expect, it } from 'vitest';
import { correct, idealAltitude } from './approach';
import { stepFlight } from './flightModel';
import { grade } from './grading';
import { checkGround } from './ground';
import { PAD } from './pad';
import { applyDefaults } from './presets';
import { flight, resetFlight, type Flight } from './state';

const STEP = 1 / 60;

/**
 * Flies the whole approach, start to skids-down, and checks it can be done.
 *
 * The unit tests either side of this one check that each piece behaves; none of
 * them answers the question that actually matters after a flight-model rewrite,
 * which is whether the pieces add up to something landable. Approach geometry,
 * top speed, drag, collective authority and the funnel all have to agree — and
 * any one of them being wrong shows up here as an aircraft that arrives over
 * the pad still doing 30 m/s, or runs out of descent rate, or never gets there
 * at all.
 *
 * **It does not prove a human can land it.** Only a person at the keyboard can
 * say whether it *feels* right, and IMPLEMENTATION.md is explicit that Phase 1's
 * exit criterion has to be re-run against the arcade model by the owner. What
 * this proves is the weaker, necessary thing: the numbers are self-consistent
 * and there is a way down.
 */

/**
 * A deliberately crude pilot. Bang-bang on every axis, because that is exactly
 * what a keyboard gives you — `inSpeed`, `inAltitude` and `inLateral` are only
 * ever -1, 0 or 1, and any control law that needs finer input than that is one
 * a player cannot fly.
 */
function autopilot(f: Flight): void {
  const dist = f.distToPad;
  const height = f.pos.y - PAD.elevation;

  // `inSpeed` only ever pushes toward MAX_SPEED or toward a dead stop — there
  // is no intermediate throttle setting, and critically, *releasing* it does
  // not coast: neutral re-targets CRUISE_SPEED (see flightModel.ts), so
  // letting go re-accelerates rather than holding. Tapping the brake on and
  // off right at a speed threshold is what a keyboard player does instead,
  // and re-run every physics step it settles into the same kind of relay
  // control a thermostat uses — chattering tightly around the threshold
  // rather than genuinely holding it, but close enough to fly a staged
  // deceleration down through several target speeds.
  const wantSpeed =
    dist > 500 ? 40 : dist > 150 ? 18 : dist > 40 ? 8 : dist > 10 ? 3 : dist > 2 ? 0.5 : 0.05;
  f.inSpeed = f.speed > wantSpeed ? -1 : 0;

  if (dist > 4) {
    // Fly the path down.
    const err = f.pos.y - idealAltitude(PAD, dist);
    f.inAltitude = err > 2 ? -1 : err < -2 ? 1 : 0;
  } else {
    // Over the pad: a steady descent, feathered for the last few metres.
    const wantVs = height > 5 ? -2 : -0.5;
    f.inAltitude = f.vs < wantVs ? 1 : f.vs > wantVs + 0.15 ? -1 : 0;
  }

  f.inLateral = 0;
}

function flyApproach(): { f: Flight; seconds: number } {
  applyDefaults();
  resetFlight(flight);
  const f = flight;

  let steps = 0;
  const limit = Math.round(300 / STEP); // 5 simulated minutes is a generous cap
  while (!f.onGround && steps < limit) {
    autopilot(f);
    stepFlight(f, STEP);
    correct(f, PAD, STEP);
    checkGround(f);
    steps++;
  }
  return { f, seconds: steps * STEP };
}

describe('a whole approach', () => {
  it('gets from the start to the skids down on the pad', () => {
    const { f, seconds } = flyApproach();

    expect(f.onGround).toBe(true);

    const g = grade(f, PAD);
    expect(g.onPad).toBe(true);
    // Not a greaser — a bang-bang autopilot should not out-fly a person — but
    // it has to be an arrival rather than an impact.
    expect(g.fpm).toBeLessThan(250);
    expect(g.drift).toBeLessThan(2);
    expect(g.score).toBeGreaterThan(60);

    // Long enough to be an approach, short enough to be a portfolio. If this
    // ever creeps past a couple of minutes the approach has stopped being an
    // experience and started being a commute.
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThan(150);
  });

  it('never leaves the funnel while flying it properly', () => {
    applyDefaults();
    resetFlight(flight);
    const f = flight;
    let worst = 0;
    for (let i = 0; i < Math.round(60 / STEP) && !f.onGround; i++) {
      autopilot(f);
      stepFlight(f, STEP);
      correct(f, PAD, STEP);
      checkGround(f);
      if (f.distToPad > 30) worst = Math.max(worst, f.funnelDev);
    }
    // Inside the funnel the correction is exactly zero, so a flown approach
    // must never need it. If this trips, the guidance is fighting the pilot.
    expect(worst).toBeLessThan(1);
  });
});
