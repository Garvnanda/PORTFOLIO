import { autopilot } from './autopilot';
import { correct } from './approach';
import { clamp, stepFlight } from './flightModel';
import { PAD, START_DISTANCE } from './pad';
import { resetFlight, type Flight } from './state';

/**
 * The calm segment between two pads.
 *
 * The aircraft lifts off, climbs into cloud, and comes out of it on the next
 * approach. All four pads are the same kit at the same origin, so there is no
 * geometry to stream: what changes — palette, tree and building layout, wind —
 * changes while the cloud is solid. That is the whole trick, and it is why there
 * is no load hitch between pads: there is no load.
 */
const OUT = 6; // s, lift-off to the middle of the cloud
const IN = 5; // s, middle of the cloud to handing the controls back
const HAZE_IN = 2.5; // s, when the cloud starts to close in
const PLATEAU = 1; // s either side of the middle where the light changes
const MARGIN = 0.25; // s the cloud stays solid beyond that, so no change is ever seen

export const cruise = {
  t: 0, // s since departure
  /** 0 = clear, 1 = inside solid cloud. */
  haze: 0,
  /** 0 = the old pad's light, 1 = the new one's. Only moves while haze is 1. */
  mix: 1,
  /** True once the aircraft has been moved to the new approach. */
  arrived: true,
};

export function startCruise(): void {
  cruise.t = 0;
  cruise.haze = 0;
  cruise.mix = 0;
  cruise.arrived = false;
}

/** Settled conditions — call when nothing is changing (boot, rewind). */
export function endCruise(): void {
  cruise.haze = 0;
  cruise.mix = 1;
  cruise.arrived = true;
}

export const cruiseDone = (): boolean => cruise.t >= OUT + IN;

export function stepCruise(f: Flight, dt: number): void {
  cruise.t += dt;
  const t = cruise.t;

  const closing = (t - HAZE_IN) / (OUT - PLATEAU - MARGIN - HAZE_IN);
  const opening = (OUT + IN - t) / (IN - PLATEAU - MARGIN);
  cruise.haze = clamp(Math.min(closing, opening), 0, 1);
  cruise.mix = clamp((t - (OUT - PLATEAU)) / (2 * PLATEAU), 0, 1);

  if (t < OUT) {
    // Straight up off the deck first, so the skids clear the stairs.
    f.inThrottle = 1;
    f.inPitch = t < 1.6 ? 0 : -0.6;
    f.inRoll = 0;
    stepFlight(f, dt);
    return;
  }

  if (!cruise.arrived) {
    cruise.arrived = true;
    // Far enough out that the autopilot hands over about where a session starts.
    resetFlight(f, START_DISTANCE + 170);
  }
  autopilot(f, PAD);
  stepFlight(f, dt);
  correct(f, PAD, dt);
}
