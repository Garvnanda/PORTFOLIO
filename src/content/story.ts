import type { ViewId } from '../scene/views';
import type { FlownWith } from '../sim/input';
import type { Time } from '../store/useSettings';

/**
 * The story: what is told before setting off, and what the pilot says on the way. A key in what is said stands in
 * square brackets, and is drawn as one. It is about
 * the city and the helicopter. About the owner it says nothing: `{words}` in curly brackets are
 * names and numbers out of `portfolio.ts`, filled in by `store/pilot.ts`.
 */

/** Read before the first flight. */
export const STORY = {
  lead: 'A helicopter stands by the river with its engine running. There is a pilot in the right-hand seat. The left one is yours.',
  why: 'The city around it is {name}’s portfolio. It is not one long page. It is spread over four helipads, and at each stands a board as tall as a house. Your job is to get round all four.',
  todo: [
    { what: 'Get off the ground', how: 'The pilot can do the flying, or you can. You cannot crash, so try things.' },
    { what: 'Find the four pads', how: 'About, Projects, Achievements and Experience. Their names stand over the roofs, and the order is up to you.' },
    { what: 'Land and explore', how: 'On every pad you are asked what next: explore it, or fly on to another one.' },
    { what: 'Play with the cockpit', how: '{controls} knobs, keys and switches, and every one of them does something. One puts out the lights of the whole city.' },
  ],
  end: 'There is no clock and no way to lose. Once all four are read, the city is yours to fly around in.',
} as const;

/** Where to watch it from. Each has a picture in `public/views/`. */
export const SEATS: Readonly<Record<ViewId, { readonly name: string; readonly what: string }>> = {
  first: { name: '1st person', what: 'In the seat, with the cockpit in front of you.' },
  heli: { name: '2nd person', what: 'The helicopter’s own view, from its nose.' },
  third: { name: '3rd person', what: 'From behind, with all of the helicopter in the picture.' },
};

/** Who flies, and whether anybody says where to. */
export const WAYS = [
  { id: 'ride', auto: true, arrows: true, name: 'The pilot flies', what: 'Sit back. You are flown from pad to pad, and only say which to explore. Take over whenever you like.' },
  { id: 'guided', auto: false, arrows: true, name: 'You fly, arrows show the way', what: 'Six keys, and the pilot teaches you them on the way up. Yellow arrows lead to the next pad.' },
  { id: 'free', auto: false, arrows: false, name: 'You fly, and explore', what: 'The same six keys, no arrows, and nowhere you have to be. The city is open.' },
] as const;
export type Way = (typeof WAYS)[number];

/** What it is flown with, as the keys lie on a keyboard. */
export const KEYS = [
  { key: 'Q', what: 'Down' },
  { key: 'W', what: 'Forward' },
  { key: 'E', what: 'Up' },
  { key: 'A', what: 'Turn left' },
  { key: 'S', what: 'Slower' },
  { key: 'D', what: 'Turn right' },
] as const satisfies readonly { key: FlownWith; what: string }[];
export const OTHER_KEYS = [
  { key: 'Space', what: 'Whatever makes sense just then: explore, fly on, or be set down' },
  { key: 'Mouse', what: 'Drag to look round, wheel to lean in' },
  { key: 'R', what: 'Practise a landing' },
] as const;
export const HANDS_OFF = 'Let go of everything and it hovers where it is.';

/** What the pilot says. One or two short sentences at a time. */
export const PILOT = {
  hello: { day: 'Good morning.', dusk: 'Good evening.', night: 'Good evening.' } as const satisfies Record<Time, string>,
  again: 'Good to have you back.',
  ride: 'Make yourself comfortable. This first pad is About. Have a look round it, or tell me where to.',
  guided: 'You have control. The arrows know the way.',
  free: 'You have control. I will not say where to.',
  /** The first flight by hand. Each stays up until every key in it has been used. */
  lesson: [
    'You have control. Hold [E], and we lift off.',
    'There we go. Now hold [W], and we fly forward.',
    'Hold [A] to turn left and [D] to turn right. Try them both.',
    'Now [S], which slows us down, and [Q], which takes us lower.',
  ],
  learnt: { guided: 'That is all of it. Let go of everything and we hover. The yellow arrows lead to {place}.', free: 'That is all of it. Let go of everything and we hover. Where to is up to you.' },
  mine: 'I have control.',
  yours: 'You have control.',
  /** Leaving for each of the four, in the order of `PADS`. */
  leaving: [
    'Back to About, by the river where we started.',
    'Projects is on a roof. It is the only one of the four that is.',
    'Achievements has an island to itself, up the river.',
    'Experience is down in the park.',
  ],
  ahead: 'What is there: {holds}.',
  near: 'There is the H. Over it, slowly, and then all the way down.',
  landed: [
    'About. Who built all this, and what with.',
    'Projects. Pick a name off the board, or read the lot.',
    'Achievements. Hackathons, all of them, and what was won. Do not skip this one.',
    'Experience. The jobs, the degree and the courses, and how to get in touch.',
  ],
  roof: 'Not a pad, this. But I have parked on worse.',
  /** Landed by hand: from this score up. */
  marks: [
    { from: 90, says: 'I could not have put it down softer.' },
    { from: 70, says: 'That will do nicely.' },
    { from: 0, says: 'We are down, and that is what counts.' },
  ],
  score: '{score} out of 100.',
  all: 'That was the last of the four. The city is still here, if you want to look around.',
  found: { 1: 'That is one. {left} to go, and no hurry.', 25: 'Twenty-five already. You like buttons.', 75: 'Seventy-five. I had to look some of these up myself.', 150: 'A hundred and fifty. Nobody is going to believe this.', 196: 'That was every last one. The aircraft is yours, by rights.' } as Readonly<Record<number, string>>,
  /** When nobody has done anything for a while. The control it is about lights up. */
  idle: [
    { id: 12, says: 'That knob marked CITY has a setting called POWER CUT. You did not hear that from me.' },
    { id: 84, says: 'NVG is night vision. It turns everything green, me included.' },
    { id: 30, says: 'FILM makes an old movie of all this.' },
    { id: 93, says: 'TIME moves the whole city from day to dusk to night.' },
    { id: 38, says: 'Try EARS some time. DOORS OFF, if you want to hear it properly.' },
    { id: 15, says: 'PACE is for when the traffic is too slow for you.' },
    { id: 296, says: 'SAY reads the screen out loud, for tired eyes.' },
    { id: 63, says: 'CABIN picks the colour of the light in here. Red is the one we use at night.' },
  ],
} as const;
