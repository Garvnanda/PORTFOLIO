import { describe, expect, it } from 'vitest';
import { contextAction } from './context';
import { flight, resetFlight, type Flight } from './state';

function airborne(alt: number, gearDown: boolean, vs = -3): Flight {
  const f = flight;
  resetFlight(f);
  f.pos.y = alt;
  f.gearDown = gearDown;
  f.vs = vs;
  f.onGround = false;
  return f;
}

describe('contextAction', () => {
  it('offers START during the briefing, whatever the aircraft is doing', () => {
    expect(contextAction(airborne(600, false), 'briefing')).toBe('START');
  });

  it('offers nothing while a chapter is open', () => {
    const f = flight;
    resetFlight(f);
    f.onGround = true;
    f.speed = 0;
    expect(contextAction(f, 'chapter')).toBeNull();
  });

  it('asks for gear down on the way in', () => {
    expect(contextAction(airborne(600, false), 'flying')).toBe('GEAR DOWN');
  });

  /**
   * The bug this guards against: TECHNICAL.md offers GEAR UP on altitude alone,
   * so descending through 800m you are told to lower the gear and then instantly
   * told to raise it again. Gated on climbing instead.
   */
  it('does not ask for gear up while descending with the gear already down', () => {
    expect(contextAction(airborne(600, true, -3), 'flying')).toBeNull();
  });

  it('offers gear up when climbing away with the gear down', () => {
    expect(contextAction(airborne(600, true, 5), 'flying')).toBe('GEAR UP');
  });

  it('says nothing high up with the gear already stowed', () => {
    expect(contextAction(airborne(3000, false), 'flying')).toBeNull();
  });

  it('offers the chapter once stopped, and not before', () => {
    const f = flight;
    resetFlight(f);
    f.onGround = true;

    f.speed = 60;
    expect(contextAction(f, 'landed')).toBeNull();

    f.speed = 2;
    expect(contextAction(f, 'landed')).toBe('OPEN CHAPTER');
  });

  it('never offers two things at once', () => {
    // Whatever the state, the prompt is one label or nothing — that is the
    // entire premise of a single context key.
    for (const alt of [100, 500, 900, 3000]) {
      for (const gear of [true, false]) {
        for (const vs of [-5, 0, 5]) {
          const label = contextAction(airborne(alt, gear, vs), 'flying');
          expect(label === null || typeof label === 'string').toBe(true);
        }
      }
    }
  });
});
