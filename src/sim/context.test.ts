import { describe, expect, it } from 'vitest';
import { contextAction } from './context';
import { PADS } from './pad';
import { flight, park, startApproach, type Flight } from './state';

function airborne(): Flight {
  startApproach(flight, PADS[1], 300);
  return flight;
}

function landed(speed = 0, latSpeed = 0): Flight {
  park(flight, PADS[1]);
  flight.speed = speed;
  flight.latSpeed = latSpeed;
  return flight;
}

describe('contextAction', () => {
  it('opens the place at once for whoever would rather not wait for the flight', () => {
    expect(contextAction(airborne(), 'flying', false, false, false)).toBe('OPEN NOW');
  });

  it('offers the autopilot to whoever is flying by hand, or came down somewhere else', () => {
    expect(contextAction(airborne(), 'flying', false, true, false)).toBe('AUTOPILOT');
    expect(contextAction(landed(), 'landed', false, true, false)).toBe('AUTOPILOT');
  });

  it('offers to set it down once that is all there is left to do', () => {
    const f = airborne();
    f.distToPad = 20;
    expect(contextAction(f, 'flying', false, true, false)).toBe('LAND');
    expect(contextAction(f, 'flying', false, false, false)).toBe('OPEN NOW');
    f.distToPad = 60;
    expect(contextAction(f, 'flying', false, true, false)).toBe('AUTOPILOT');
  });

  it('offers what is at the pad, and then the next one', () => {
    expect(contextAction(landed(), 'landed', false, false, true)).toBe('READ');
    expect(contextAction(landed(), 'landed', false, true, true)).toBe('READ');
    expect(contextAction(landed(), 'landed', true, false, true)).toBe('NEXT');
  });

  /** A helicopter can be stationary on its nose axis while sliding sideways off the pad. */
  it('waits for it to stop, sideways too', () => {
    expect(contextAction(landed(6), 'landed', false, true, true)).toBeNull();
    expect(contextAction(landed(0, 6), 'landed', false, true, true)).toBeNull();
    expect(contextAction(landed(0.5), 'landed', false, true, true)).toBe('READ');
  });

  it('is silent on the start screen and behind a page', () => {
    for (const phase of ['boot', 'page'] as const) expect(contextAction(landed(), phase, false, false, true)).toBeNull();
  });
});
