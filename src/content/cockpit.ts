import type { SwitchName } from '../scene/switches';
import type { SectionId } from './portfolio';

/**
 * What every control in the cockpit is called and what it does. Data only: the doing is in
 * `store/useCockpit.ts`, and the numbers are piece numbers in the aircraft model.
 *
 * The front of the cockpit is the portfolio: its knobs and keys choose, open and search what
 * is in `portfolio.ts`. Behind the computer are the world outside, the camera and the picture.
 * No control only makes something brighter. Nothing here is about the owner.
 */

/** Things with a few named settings. The first of each is what a visitor starts with, except the ones kept in `useSettings`. */
export const CHOICES = {
  speedUnit: ['KT', 'KM/H', 'MPH'],
  heightUnit: ['FT', 'M'],
  time: ['DAY', 'DUSK', 'NIGHT'],
  weather: ['CLEAR', 'HAZE', 'RAIN'],
  /** The two above as they are outside right now. */
  live: ['OFF', 'ON'],
  range: ['AUTO', '100 M', '300 M', '800 M'],
  mapTop: ['HEADING', 'NORTH'],
  clock: ['24 HOUR', '12 HOUR'],
  cabin: ['AMBER', 'RED', 'BLUE', 'GREEN', 'WHITE'],
  paint: ['GUNMETAL', 'SILVER', 'COPPER', 'MIDNIGHT', 'OXIDE', 'FOREST', 'SAND'],
  ink: ['WHITE', 'AMBER', 'ICE', 'MINT'],
  film: ['NORMAL', 'OLD FILM', 'COLD', 'BLACK + WHITE', 'CLEAN'],
  city: ['NORMAL', 'RUSH HOUR', 'SMALL HOURS', 'POWER CUT'],
  ears: ['NORMAL', 'HEADSET', 'DOORS OFF'],
  textSize: ['NORMAL', 'LARGE', 'LARGER'],
  destination: ['NEXT UNREAD', 'ABOUT', 'EDUCATION', 'PROJECTS', 'ACHIEVEMENTS'],
  quality: ['AUTO', 'HIGH', 'MEDIUM', 'LOW'],
  sensitivity: ['LOW', 'MEDIUM', 'HIGH'],
  speed: ['LOW', 'MEDIUM', 'HIGH'],
  subtitles: ['OFF', 'ON'],
  hud: ['OFF', 'ON'],
  sound: ['OFF', 'ON'],
} as const satisfies Record<string, readonly string[]>;
export type Choice = keyof typeof CHOICES;

/** What some of those choices stand for, in `scene/switches.ts`. */
export type Preset = Readonly<Partial<Record<SwitchName, number>>>;
const CITY = { windows: 1, streetLights: 1, traffic: 1, pace: 1, beacons: 1, distantLights: 1, bridgeLights: 1 } as const;
export const PRESETS = {
  film: [
    { contrast: 1, saturation: 1, warmth: 0, bloom: 1, grain: 1, vignette: 1 },
    { contrast: 1.4, saturation: 0.6, warmth: 0.5, bloom: 1.5, grain: 3.5, vignette: 1.6 },
    { contrast: 1.2, saturation: 0.8, warmth: -0.7, bloom: 1, grain: 1, vignette: 1 },
    { contrast: 1.4, saturation: 0, warmth: 0, bloom: 1, grain: 2, vignette: 1 },
    { contrast: 0.6, saturation: 1, warmth: 0, bloom: 0.4, grain: 0, vignette: 0 },
  ],
  city: [
    CITY,
    { ...CITY, pace: 0.4, windows: 1.6 },
    { ...CITY, traffic: 0.12, pace: 1.6, windows: 0.4 },
    { ...CITY, traffic: 0.5, windows: 0, streetLights: 0, bridgeLights: 0, distantLights: 0, beacons: 0 },
  ],
  ears: [
    { volRotor: 1, volWind: 1, volBlades: 1 },
    { volRotor: 0.25, volWind: 0.25, volBlades: 0.25 },
    { volRotor: 1.75, volWind: 2, volBlades: 1.75 },
  ],
} as const satisfies Partial<Record<Choice, readonly Preset[]>>;

export type Command =
  | 'exec' | 'delete' | 'clear' | 'pageBack' | 'pageOn'
  | 'auto' | 'rewind' | 'view' | 'centre' | 'hold' | 'depart'
  | 'read' | 'next' | 'cv' | 'aloud' | 'replay' | 'briefing'
  | 'overhead' | 'fullScreen' | 'leave';
/** Lists a knob steps through: the sections, and what is in them. */
export type List = 'section' | 'item' | 'project' | 'career' | 'group';
export type CduPage = 'index' | 'find' | 'stops' | 'weather' | 'time' | 'data';

export type Act =
  | { readonly open: SectionId; readonly item?: number }
  | { readonly turn: List }
  | { readonly show: 'project' | 'career' | 'group'; readonly to: number }
  | { readonly skill: number }
  | { readonly flip: readonly SwitchName[] }
  | { readonly dial: SwitchName; readonly from: number; readonly to: number; readonly unit?: string }
  | { readonly pick: Choice }
  | { readonly set: Choice; readonly to: string }
  | { readonly type: string }
  | { readonly line: number }
  | { readonly page: CduPage }
  | { readonly run: Command; readonly arg?: number | string };

export interface Control {
  readonly label: string;
  /** Lettering on or above it. */
  readonly mark: string;
  readonly act: Act;
}

const flip = (label: string, mark: string, ...names: SwitchName[]): Control => ({ label, mark, act: { flip: names } });
const dial = (label: string, mark: string, name: SwitchName, from: number, to: number, unit?: string): Control => ({ label, mark, act: { dial: name, from, to, unit } });
const pick = (label: string, mark: string, which: Choice): Control => ({ label, mark, act: { pick: which } });
const run = (label: string, mark: string, command: Command, arg?: number | string): Control => ({ label, mark, act: { run: command, arg } });
const type = (mark: string, char = mark): Control => ({ label: `KEYPAD ${mark}`, mark, act: { type: char } });
const page = (label: string, mark: string, to: CduPage): Control => ({ label: `COMPUTER: ${label}`, mark, act: { page: to } });
const turn = (label: string, mark: string, list: List): Control => ({ label, mark, act: { turn: list } });
const open = (label: string, mark: string, section: SectionId, item?: number): Control => ({ label, mark, act: { open: section, item } });
const line = (n: number): Control => ({ label: `COMPUTER LINE ${n < 6 ? 'LEFT' : 'RIGHT'} ${(n % 6) + 1}`, mark: '-', act: { line: n } });

/** The two banks of twelve keys over the computer, left to right, top row first. */
const PROJECT_KEYS = [194, 195, 196, 197, 198, 199, 184, 185, 186, 187, 188, 189];
const SKILL_KEYS = [210, 211, 212, 213, 214, 215, 200, 201, 202, 203, 204, 205];

export const CONTROLS: Readonly<Record<number, Control>> = {
  // --- Round the screens.
  91: turn('SECTION ON THE MAIN SCREEN', 'SECTION', 'section'),
  95: turn('ENTRY ON THE MAIN SCREEN', 'ENTRY', 'item'),
  92: pick('SPEED IN', 'SPEED', 'speedUnit'),
  96: pick('HEIGHT IN', 'HEIGHT', 'heightUnit'),
  90: pick('WHERE TO FLY NEXT', 'FLY TO', 'destination'),
  93: pick('TIME OF DAY', 'TIME', 'time'),
  89: pick('MAP RANGE', 'RANGE', 'range'),
  94: pick('WEATHER', 'WEATHER', 'weather'),
  87: turn('PROJECT ON THE CENTRE SCREEN', 'PROJ', 'project'),
  88: turn('JOB OR STUDY ON THE LOWER SCREEN', 'CAREER', 'career'),
  ...Object.fromEntries([303, 304, 305, 306].map((id, i) => [id, { label: `SKILL GROUP ${i + 1}`, mark: `SET ${i + 1}`, act: { show: 'group', to: i } } as Control])),
  ...Object.fromEntries([307, 308, 309, 310, 311].map((id, i) => [id, { label: `SHOW PROJECT ${i + 1}`, mark: `P${i + 1}`, act: { show: 'project', to: i } } as Control])),
  ...Object.fromEntries([312, 313, 315, 314, 316].map((id, i) => [id, { label: `SHOW JOB OR STUDY ${i + 1}`, mark: `C${i + 1}`, act: { show: 'career', to: i } } as Control])),
  295: run('OPEN THE CV', 'CV', 'cv'),
  296: run('READ THIS SECTION ALOUD', 'SAY', 'aloud'),

  // --- Under the screens.
  74: flip('LANDING LIGHT', 'LAND LT', 'landing'),
  71: flip('SEARCHLIGHT', 'SEARCH', 'search'),
  76: pick('SOUND', 'SOUND', 'sound'),
  78: flip('LIGHTS ON THE AIRCRAFT', 'NAV', 'navLeft', 'navRight', 'navTail', 'beaconTop', 'beaconBelly', 'strobe'),
  80: flip('LIGHTS ON THE HELIPAD', 'PAD', 'deckLights', 'compound'),
  82: flip('CABIN LIGHT', 'CABIN', 'flood'),
  84: flip('NIGHT VISION', 'NVG', 'nightVision'),
  86: pick('PANEL ON THE WINDOW', 'HUD', 'hud'),
  68: run('LEAVE FOR THE PLAIN PAGE', 'PLAIN', 'leave'),
  144: dial('LEFT AIR VENT', 'AIR', 'ventLeft', 0, 1),
  142: dial('RIGHT AIR VENT', 'AIR', 'ventRight', 0, 1),

  // --- Over the computer: a key for every project, a key for every skill.
  ...Object.fromEntries(PROJECT_KEYS.map((id, i) => [id, open(`PROJECT ${i + 1}`, `P${i + 1}`, 'projects', i)])),
  ...Object.fromEntries(SKILL_KEYS.map((id, i) => [id, { label: `SKILL ${i + 1}`, mark: `S${i + 1}`, act: { skill: i } } as Control])),
  40: dial('MASTER VOLUME', 'MASTER', 'volMaster', 0, 1),
  39: dial('ROTOR VOLUME', 'ROTOR', 'volRotor', 0, 2),
  42: dial('AIRFLOW VOLUME', 'WIND', 'volWind', 0, 2),
  41: dial('BLADE SLAP VOLUME', 'BLADES', 'volBlades', 0, 2),
  45: dial('CALLOUT VOLUME', 'CALLS', 'volCallouts', 0, 1),
  44: dial('RADIO VOLUME', 'RADIO', 'volRadio', 0, 1),
  47: dial('TOUCHDOWN VOLUME', 'SKIDS', 'volSkids', 0, 1),
  46: dial('SWITCH CLICK VOLUME', 'CLICKS', 'volClicks', 0, 1),
  43: run('ASK THE PILOT', 'ASK', 'briefing'),
  48: run('SAY THAT AGAIN', 'AGAIN', 'replay'),

  // --- Beside the computer.
  236: run('AUTOPILOT', 'AUTO', 'auto'),
  237: run('LAND IT YOURSELF', 'BY HAND', 'rewind'),
  229: run('VIEW FROM THE SEAT', 'SEAT', 'view', 'first'),
  230: run('VIEW FROM THE NOSE', 'NOSE', 'view', 'heli'),
  228: run('VIEW FROM OUTSIDE', 'CHASE', 'view', 'third'),
  232: run('LOOK STRAIGHT AHEAD', 'CENTRE', 'centre'),
  233: run('HOLD EVERYTHING STILL', 'HOLD', 'hold'),
  234: run('READ WHAT IS ON THE MAIN SCREEN', 'READ', 'read'),
  235: run('FLY THERE', 'FLY', 'depart'),
  231: run('READ THE NEXT SECTION', 'NEXT', 'next'),
  50: dial('SEAT HEIGHT', 'SEAT', 'seatHeight', -0.12, 0.12, ' M'),
  49: dial('SEAT REACH', 'REACH', 'seatReach', -0.15, 0.15, ' M'),
  69: pick('TEXT SIZE ON THE PAGE', 'TEXT', 'textSize'),
  287: run('MENU', 'MENU', 'overhead'),
  286: run('FULL SCREEN', 'FULL', 'fullScreen'),

  // --- The computer: line keys either side of its screen, then the keyboard.
  227: line(0), 226: line(1), 225: line(2), 224: line(3), 222: line(4), 223: line(5),
  221: line(6), 220: line(7), 219: line(8), 218: line(9), 216: line(10), 217: line(11),
  278: run('COMPUTER: PREVIOUS PAGE', 'PREV', 'pageBack'),
  279: run('COMPUTER: NEXT PAGE', 'NEXT', 'pageOn'),
  280: run('COMPUTER: SEARCH FOR WHAT IS TYPED', 'EXEC', 'exec'),
  272: open('ABOUT', 'ABOUT', 'about'),
  273: open('PROJECTS', 'PROJ', 'projects'),
  274: open('SKILLS', 'SKILLS', 'skills'),
  275: open('EXPERIENCE', 'EXPER', 'experience'),
  276: open('ACHIEVEMENTS', 'AWARDS', 'awards'),
  277: open('CONTACT', 'CONTACT', 'contact'),
  266: page('INDEX', 'INDEX', 'index'),
  267: page('SEARCH', 'FIND', 'find'),
  268: page('PLACES', 'PLACES', 'stops'),
  269: page('WEATHER', 'WX', 'weather'),
  270: page('TIME OF DAY', 'TIME', 'time'),
  271: page('FLIGHT DATA', 'DATA', 'data'),
  59: type('1'), 60: type('2'), 61: type('3'),
  51: type('4'), 58: type('5'), 62: type('6'),
  52: type('7'), 57: type('8'), 56: type('9'),
  53: type('.'), 54: type('0'), 55: type('-'),
  282: run('COMPUTER: RUB OUT ONE LETTER', 'DEL', 'delete'),
  281: run('COMPUTER: CLEAR THE LINE', 'CLR', 'clear'),
  239: type('A'), 240: type('B'), 241: type('C'), 242: type('D'), 243: type('E'), 244: type('F'), 238: type('G'),
  246: type('H'), 247: type('I'), 248: type('J'), 249: type('K'), 250: type('L'), 251: type('M'), 245: type('N'),
  253: type('O'), 254: type('P'), 255: type('Q'), 256: type('R'), 257: type('S'), 258: type('T'), 252: type('U'),
  260: type('V'), 261: type('W'), 262: type('X'), 263: type('Y'), 264: type('Z'), 265: type('SP', ' '), 259: type('/'),

  // --- Rear pedestal, front row to back: sky, street, flight.
  9: dial('HEIGHT OF THE SUN', 'SUN UP', 'sunHeight', -0.1, 0.7),
  8: dial('WHERE THE SUN IS', 'SUN TO', 'sunBearing', -180, 180, ' DEG'),
  5: dial('CLOUD COVER', 'CLOUD', 'clouds', 0, 1.6),
  6: dial('SPEED OF THE CLOUDS', 'DRIFT', 'cloudSpeed', 0, 12),
  7: dial('HOW FAR YOU CAN SEE', 'VISIB', 'haze', 0.2, 1.8),
  4: dial('EXTRA CROSSWIND', 'GUST', 'gust', -3, 3, ' M/S'),
  3: dial('SWELL ON THE RIVER', 'RIVER', 'swell', 0, 3),
  16: dial('CARS ON THE ROAD', 'CARS', 'traffic', 0, 1),
  15: dial('SPEED OF THE TRAFFIC', 'PACE', 'pace', 0, 4),
  12: pick('THE CITY', 'CITY', 'city'),
  13: dial('SEARCHLIGHT UP AND DOWN', 'TILT', 'searchPan', 0, 1.3, ' RAD'),
  14: dial('SEARCHLIGHT LEFT AND RIGHT', 'PAN', 'searchTurn', -1, 1, ' RAD'),
  11: dial('HOW OFTEN THE STROBE FLASHES', 'STROBE', 'flashRate', 0.25, 4),
  10: dial('ROTOR SPEED', 'ROTOR', 'rotorSpeed', 0.6, 1.1),
  2: pick('RESPONSE OF THE CONTROLS', 'FEEL', 'sensitivity'),
  1: pick('TOP SPEED', 'FAST', 'speed'),
  0: dial('CRUISING SPEED OF THE AUTOPILOT', 'CRUISE', 'cruise', 14, 54, ' M/S'),
  63: pick('COLOUR OF THE CABIN LIGHT', 'CABIN', 'cabin'),
  65: pick('PAINT ON THE AIRCRAFT', 'PAINT', 'paint'),
  // --- The camera, the picture, and what is written on the screens.
  23: dial('FIELD OF VIEW', 'LENS', 'fieldOfView', -20, 20, ' DEG'),
  22: dial('SEAT LEFT AND RIGHT', 'SIDE', 'seatSide', -0.2, 0.2, ' M'),
  19: dial('HOW FAR BEHIND THE CHASE VIEW IS', 'CHASE', 'chase', 0.6, 2.2),
  20: dial('HOW HIGH THE CHASE VIEW IS', 'ABOVE', 'chaseAngle', -12, 40, ' DEG'),
  21: dial('LOOK SPEED', 'LOOK', 'lookSpeed', 0.25, 2),
  18: dial('TOUCHDOWN JOLT', 'JOLT', 'shake', 0, 3),
  17: pick('SHARPNESS OF THE PICTURE', 'SHARP', 'quality'),
  30: pick('FILM IN THE CAMERA', 'FILM', 'film'),
  29: dial('CONTRAST', 'CONTR', 'contrast', 0, 2),
  26: dial('COLOUR', 'COLOUR', 'saturation', 0, 1.8),
  27: dial('WARMTH', 'WARMTH', 'warmth', -1, 1),
  28: dial('GLOW ROUND LIGHTS', 'GLOW', 'bloom', 0, 3),
  25: dial('FILM GRAIN', 'GRAIN', 'grain', 0, 4),
  24: dial('DARK CORNERS', 'CORNERS', 'vignette', 0, 2),
  33: pick('COLOUR OF THE SCREENS', 'SCREENS', 'ink'),
  32: pick('TOP OF THE MAP', 'MAP UP', 'mapTop'),
  31: pick('CLOCK', 'CLOCK', 'clock'),
  35: dial('READING VOICE: SPEED', 'VOICE', 'voiceRate', 0.6, 1.4),
  36: dial('READING VOICE: PITCH', 'PITCH', 'voicePitch', 0.4, 1.6),
  34: pick('SUBTITLES', 'SUBS', 'subtitles'),
  38: pick('WHAT YOU HEAR IT THROUGH', 'EARS', 'ears'),
  37: dial('READING VOICE: WHICH ONE', 'WHO', 'voiceWho', 0, 8, ''),
};

/** The glass itself, by piece number. Clicking a portfolio screen reads it; clicking an instrument leans in. */
export const GLASS_LABELS: Readonly<Record<number, string>> = {
  301: 'MAIN SCREEN', 302: 'FLIGHT SCREEN', 135: 'SKILLS SCREEN', 298: 'PROJECTS SCREEN', 300: 'COMPASS SCREEN', 299: 'MAP SCREEN',
  317: 'COMPUTER SCREEN', 297: 'SECTIONS', 136: 'AIRSPEED GAUGE', 137: 'HEIGHT GAUGE', 138: 'CLIMB GAUGE', 139: 'ROTOR GAUGE', 140: 'WIND GAUGE',
};
/** The twin frame is one piece of the aircraft and two screens. */
export const CAREER_SCREEN = 'CAREER SCREEN';

/** And what the instruments among them tell whoever does not fly helicopters. */
export const GLASS_SAYS: Readonly<Record<number, string>> = {
  302: 'Which way up we are. Pale is sky, dark is ground. How fast is on the left, and how high on the right.',
  300: 'Which way we are heading. The yellow needle points to where we are going.',
  299: 'You are the arrow in the middle. The yellow dot is where we are going.',
  317: 'The computer. Everything on it is worked with the keys round it.',
  136: 'How fast we are going forward.',
  137: 'How high we are above the river.',
  138: 'Whether we are going up or down, and how fast.',
  139: 'How fast the rotor turns.',
  140: 'How hard the wind pushes, and from which side.',
};

export const LEVER_LABELS = { cyclic: 'STICK', collective: 'COLLECTIVE LEVER', pedals: 'PEDALS' } as const;
export const LEVER_HINTS = { cyclic: 'DRAG TO STEER', collective: 'DRAG UP TO CLIMB, DOWN TO SINK', pedals: 'DRAG TO TURN' } as const;

export interface CduLine {
  readonly text: string;
  readonly act?: Act;
}
export interface CduLayout {
  readonly title: string;
  /** Up to six down the left, then six down the right. Holes are blank lines. */
  readonly lines: readonly (CduLine | null)[];
}

const go = (text: string, act: Act): CduLine => ({ text, act });
/** `find` and `data` are filled in when they are drawn. */
export const CDU_PAGES: Readonly<Record<CduPage, CduLayout>> = {
  index: {
    title: 'INDEX',
    lines: [
      go('ABOUT', { open: 'about' }), go('EXPERIENCE', { open: 'experience' }), go('PROJECTS', { open: 'projects' }),
      go('ACHIEVEMENTS', { open: 'awards' }), go('SKILLS', { open: 'skills' }), go('CONTACT', { open: 'contact' }),
      go('SEARCH', { page: 'find' }), go('PLACES', { page: 'stops' }), go('WEATHER', { page: 'weather' }), go('TIME', { page: 'time' }), go('DATA', { page: 'data' }), go('CV', { run: 'cv' }),
    ],
  },
  find: { title: 'SEARCH', lines: [] },
  stops: { title: 'FLY TO', lines: [0, 1, 2, 3].map((n) => go(`PLACE ${n + 1}`, { run: 'depart', arg: n })) },
  weather: { title: 'WEATHER', lines: [...CHOICES.weather.map((w) => go(w, { set: 'weather', to: w })), go('LIVE', { set: 'live', to: 'ON' })] },
  time: { title: 'TIME OF DAY', lines: [...CHOICES.time.map((t) => go(t, { set: 'time', to: t })), go('LIVE', { set: 'live', to: 'ON' })] },
  data: { title: 'FLIGHT DATA', lines: [] },
};
