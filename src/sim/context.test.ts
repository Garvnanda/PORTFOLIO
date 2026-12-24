import { describe, expect, it } from 'vitest';
import { contextAction } from './context';
import { flight, resetFlight, type Flight } from './state';

function airborne(alt: number, vs = -3): Flight {
  const f = flight;
  resetFlight(f);
  f.pos.y = alt;
  f.vs = vs;
  f.onGround = false;
  return f;
}

function landed(speed = 0, latSpeed = 0): Flight {
  const f = flight;
  resetFlight(f);
  f.onGround = true;
  f.speed = speed;
  f.latSpeed = latSpeed;
  return f;
}

describe('contextAction', () => {
  it('offers START during the briefing, whatever the aircraft is doing', () => {
    expect(contextAction(airborne(600), 'briefing')).toBe('START');
  });

  it('offers nothing while a chapter is open', () => {
    expect(contextAction(landed(), 'chapter')).toBeNull();
  });

  /**
   * GEAR UP and GEAR DOWN are gone with the pivot — the aircraft has skids, so
   * both prompts were describing a control the aircraft does not have. Nothing
   * has earned the freed slot, so in the air there is simply nothing to say.
   */
  it('says nothing at all in flight, at any altitude, climbing or descending', () => {
    for (const alt of [100, 500, 900, 3000]) {
      for (const vs of [-5, 0, 5]) {
        expect(contextAction(airborne(alt, vs), 'flying')).toBeNull();
      }
    }
  });

  it('offers the chapter once settled, and not before', () => {
    expect(contextAction(landed(6), 'landed')).toBeNull();
    expect(contextAction(landed(0.5), 'landed')).toBe('OPEN CHAPTER');
  });

  it('moves on to DEPART once this landing has been read', () => {
    expect(contextAction(landed(), 'landed', true)).toBe('DEPART');
  });

  it('is silent while nobody is flying', () => {
    for (const phase of ['boot', 'board', 'cruise'] as const) {
      expect(contextAction(landed(), phase)).toBeNull();
    }
  });

  /**
   * A helicopter can be stationary on its nose axis while sliding sideways off
   * the pad, which the fixed-wing check — forward speed only — called stopped.
   */
  it('counts sideways drift as still moving', () => {
    expect(contextAction(landed(0, 6), 'landed')).toBeNull();
  });

  it('never offers two things at once', () => {
    // Whatever the state, the prompt is one label or nothing — that is the
    // entire premise of a single context key.
    for (const alt of [100, 900, 3000]) {
      for (const vs of [-5, 0, 5]) {
        const label = contextAction(airborne(alt, vs), 'flying');
        expect(label === null || typeof label === 'string').toBe(true);
      }
    }
  });
});
