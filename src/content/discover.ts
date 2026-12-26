/**
 * What every control in the cockpit is for, in a sentence, for whoever points at it. The numbers
 * are those of `CONTROLS` in `cockpit.ts`. Data only, and nothing here is about the owner.
 *
 * True first, and dry if there is room for it: a test sees to it that none is missing or too long
 * to be read while the pointer rests on a knob.
 */
const all = (ids: readonly number[], says: string): Record<number, string> => Object.fromEntries(ids.map((id) => [id, says]));
const run = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const LETTERS = run(238, 265);
const DIGITS = run(51, 62);
const LINES = run(216, 227);

export const SAYS: Readonly<Record<number, string>> = {
  91: 'Takes the main screen through the seven parts of the portfolio.',
  95: 'Takes the main screen through what is in one part, an entry at a time.',
  92: 'Knots, kilometres or miles an hour. The helicopter does not mind which.',
  96: 'Feet or metres. It is the same drop.',
  90: 'Where the FLY key goes. Left alone, it picks something you have not read.',
  93: 'Day, dusk or night. The city changes its lights, and the helicopter its paint.',
  89: 'How much of the city fits on the map.',
  94: 'Clear, haze or rain. The one knob nobody should really have.',
  87: 'Takes the centre screen through the projects.',
  88: 'Takes the lower screen through jobs and studies.',
  ...all(run(303, 306), 'Puts this group of skills on its screen. A second press opens it.'),
  ...all(run(307, 311), 'Puts this project on its screen. A second press opens it.'),
  ...all(run(312, 316), 'Puts this job or study on its screen. A second press opens it.'),
  295: 'Opens the CV in a new tab, for whoever has to file one.',
  296: 'Your browser reads this part out loud, in its own voice.',

  74: 'The big lamp under the nose. Best at night, low over a street.',
  71: 'A beam you can aim. TILT and PAN, further back, move it.',
  76: 'Turns all the sound off, engine included. We keep flying.',
  78: 'Red left, green right, white behind: how others see which way we are going.',
  80: 'Lights up the H you are aiming for.',
  82: 'A lamp in the roof, for finding dropped pens.',
  84: 'Night vision. The city goes green, and so does the river.',
  86: 'Speed, height and climb, written on the window. Off, because you came for the view.',
  68: 'Leaves the helicopter behind, and puts everything on one plain page.',
  ...all([144, 142], 'An air vent. It turns. The air you have to imagine.'),

  ...all([...run(194, 199), ...run(184, 189)], 'A key for every project. It opens the page at once.'),
  ...all([...run(210, 215), ...run(200, 205)], 'A key for every skill. The computer lists the projects it was used in.'),
  40: 'How loud everything is.',
  39: 'How loud the engine and the rotor are.',
  42: 'The wind outside. The faster we go, the more there is.',
  41: 'The slap of the blades: what you hear long before you see a helicopter.',
  45: 'The voice that counts the height down on the way in.',
  44: 'How loud the radio is.',
  47: 'The thud of the skids on the deck. How you land matters more.',
  46: 'How loud these switches are.',
  43: 'Ask the pilot where we are, and what there is to see.',
  48: 'For when you were not listening.',

  236: 'Hands the stick to the pilot, or takes it back.',
  237: 'Puts you a short way out with the pad dead ahead. The landing is yours.',
  229: 'Back into the seat.',
  230: 'A camera on the nose, with nothing in front of it but air.',
  228: 'A camera behind us, for seeing what everybody else sees.',
  232: 'Turns your head to the front.',
  233: 'Stops us where we are, in the middle of the air if need be.',
  234: 'Opens whatever the main screen is showing.',
  235: 'Leaves for wherever FLY TO points.',
  231: 'Opens the next part of the portfolio, without going anywhere.',
  50: 'Seat up, seat down. How much you see over the panel goes with it.',
  49: 'Seat forward, seat back.',
  69: 'Makes the writing on every page larger.',
  287: 'Who flies, the view, the sky, the sound: all in one place.',
  286: 'Fills your whole screen with helicopter.',

  ...all(LINES, 'Picks the line beside it on the computer.'),
  278: 'Back one page on the computer.',
  279: 'On one page on the computer. There are six.',
  280: 'Looks for what you typed in the whole portfolio.',
  ...all(run(272, 277), 'Opens this part at once, wherever we are.'),
  266: 'The front page of the computer: everything it can do.',
  267: 'Whatever was looked for last, and what came of it.',
  268: 'The four helipads. Pick one, and we go.',
  269: 'Weather, to order.',
  270: 'Day, dusk and night, from a list.',
  271: 'The instruments as plain numbers, for people who like those.',
  ...all([...DIGITS, ...LETTERS], 'Types into the computer. Try a skill or a project, and then EXEC.'),
  282: 'Rubs out one letter.',
  281: 'Wipes the line.',

  9: 'Lifts the sun, or sinks it. Whatever the clock says.',
  8: 'Slides the sun round the horizon.',
  5: 'From an empty sky to a lid on the city.',
  6: 'How fast the clouds go by. At the top of it, an afternoon takes a minute.',
  7: 'How far you can see before the haze takes over.',
  4: 'Blows us sideways. More than it sounds, when you are landing.',
  3: 'The river, from flat calm to choppy.',
  16: 'How many cars are on the road.',
  15: 'How fast they drive. There are no speed cameras.',
  12: 'Rush hour, small hours, or a power cut. Keep the last one for the night.',
  13: 'Aims the searchlight up and down. SEARCH turns it on.',
  14: 'Aims the searchlight left and right. SEARCH turns it on.',
  11: 'How often the lights outside flash.',
  10: 'How fast the rotor turns. You hear it before you see it.',
  2: 'How quickly the helicopter answers to your hand.',
  1: 'How fast it will go with you flying.',
  0: 'How fast the pilot takes it from pad to pad.',
  63: 'The colour of the light in here. Red is what crews use at night.',
  65: 'Seven coats of paint. The CHASE key shows you the result.',
  23: 'A wider lens for your eyes, or a longer one.',
  22: 'Slides your seat towards the door, or towards the pilot.',
  19: 'How far behind us the outside camera flies.',
  20: 'How high above us the outside camera flies.',
  21: 'How far your head turns when you drag.',
  18: 'How much a landing shakes you.',
  17: 'How sharp the picture is. AUTO keeps it smooth on your machine.',
  30: 'The film in the camera: old, cold, or black and white.',
  29: 'Blacker blacks and whiter whites, or neither.',
  26: 'From no colour at all to far too much.',
  27: 'Cold one way, warm the other.',
  28: 'The glow round every lamp. At nothing, it is a very sober city.',
  25: 'Grain, as if there were real film in here.',
  24: 'Darkens the corners, the way old lenses do.',
  33: 'What colour the screens write in.',
  32: 'The map turns with us, or north stays at the top.',
  31: 'Twelve hours or twenty-four.',
  35: 'How fast the reading voice reads. SAY starts it.',
  36: 'How deep the reading voice is.',
  34: 'What the pilot says, written out below.',
  38: 'As it is, through a headset, or with the doors off.',
  37: 'Somebody else does the reading. Your browser knows a few.',
};

/** All of them, by where they are, for the list in the menu. */
export const GROUPS: readonly { readonly name: string; readonly ids: readonly number[] }[] = [
  { name: 'Round the screens', ids: [91, 95, 92, 96, 90, 93, 89, 94, 87, 88, ...run(303, 311), 312, 313, 315, 314, 316, 295, 296] },
  { name: 'Under the screens', ids: [74, 71, 76, 78, 80, 82, 84, 86, 68, 144, 142] },
  { name: 'Projects and skills', ids: [...run(194, 199), ...run(184, 189), ...run(210, 215), ...run(200, 205)] },
  { name: 'What you hear', ids: [40, 39, 42, 41, 45, 44, 47, 46, 43, 48, 38, 34, 35, 36, 37] },
  { name: 'Beside the computer', ids: [236, 237, 229, 230, 228, 232, 233, 234, 235, 231, 50, 49, 69, 287, 286] },
  { name: 'The computer', ids: [...run(266, 282), ...[227, 226, 225, 224, 222, 223, 221, 220, 219, 218, 216, 217], 59, 60, 61, 51, 58, 62, 52, 57, 56, 53, 54, 55, ...run(239, 244), 238, ...run(246, 251), 245, ...run(253, 258), 252, ...run(260, 265), 259] },
  { name: 'The sky and the city', ids: [9, 8, 5, 6, 7, 4, 3, 16, 15, 12] },
  { name: 'The helicopter', ids: [13, 14, 11, 10, 2, 1, 0, 63, 65] },
  { name: 'The camera and the picture', ids: [23, 22, 19, 20, 21, 18, 17, 30, 29, 26, 27, 28, 25, 24, 33, 32, 31] },
];

/** The lower panel as a whole, where the number of a control is asked for. */
export const LOWER_PANEL = -1;
/** What it says from where it is too far away to pick out a key. */
export const DESK_SAYS = 'Projects, skills, the autopilot, the views, the sky, the city and the picture.';

/** Asked in the seat, every time, before anything is explained. */
export const ASK = {
  says: 'Would you like a quick look at the cockpit buttons? {count} short steps, less than a minute.',
  yes: 'Yes, show me',
  no: 'No, just fly',
  /** On the button that is there afterwards. */
  later: 'What do these do?',
} as const;

/** The ones that matter, one at a time, and each is there to be tried. */
export const TOUR: readonly { readonly id: number; readonly name: string; readonly says: string }[] = [
  { id: 91, name: 'Section', says: 'Turn it to take the main screen to the next part of the portfolio. Click the screen to read that part.' },
  // The second, as the first is already up: pressing that opens its page.
  { id: 308, name: 'P1 to P5', says: 'Each shows a project on the screen beside it. A second press opens the project.' },
  { id: 90, name: 'Fly to', says: 'Chooses the next helipad.' },
  { id: 93, name: 'Time', says: 'Day, dusk or night. The Weather knob, two below it, brings haze or rain.' },
  { id: LOWER_PANEL, name: 'The lower panel', says: 'Click anywhere on it to see it close, like this. Click beside it to sit back again.' },
  { id: 194, name: 'Projects and skills', says: 'On the left a key for every project, on the right a key for every skill.' },
  { id: 236, name: 'Autopilot', says: 'Gives the controls to the pilot, or takes them back.' },
  { id: 229, name: 'Views', says: 'From the seat, from the nose or from behind. For any other button, rest the mouse on it, and it says what it does.' },
];
