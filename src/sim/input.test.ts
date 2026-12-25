import { afterEach, expect, it } from 'vitest';
import { holdKey, isAsked, letGo, readInput, setHeldForTest, type FlownWith } from './input';
import { flight } from './state';

const KEYS: readonly FlownWith[] = ['Q', 'W', 'E', 'A', 'S', 'D'];
const asked = () => {
  readInput(flight);
  return KEYS.filter((key) => isAsked(flight, key));
};
afterEach(() => {
  setHeldForTest([]);
  letGo();
});

it('takes a key on the screen for the same key on the keyboard, and only that one', () => {
  expect(asked()).toEqual([]);
  for (const key of KEYS) {
    setHeldForTest([`Key${key}`]);
    expect(asked()).toEqual([key]);
    const typed = [flight.inPitch, flight.inRoll, flight.inThrottle];
    setHeldForTest([]);
    holdKey(key, true);
    expect(asked()).toEqual([key]);
    expect([flight.inPitch, flight.inRoll, flight.inThrottle]).toEqual(typed);
    holdKey(key, false);
    expect(asked()).toEqual([]);
  }
});
