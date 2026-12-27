import { create } from 'zustand';
import { playFound, playSwitch, playVoice, readAloud, type Feel } from '../audio/sound';
import {
  CDU_PAGES, CHOICES, CONTROLS, PRESETS, type Act, type CduLine, type CduPage, type Choice, type Command, type Control, type List, type Preset,
} from '../content/cockpit';
import { TOUR } from '../content/discover';
import { AWARDS, EDUCATION, EXPERIENCE, OWN, PROFILE, PROJECTS, SECTIONS, SKILLS, CONTACT, type SectionId } from '../content/portfolio';
import { RADIO, type RadioLine } from '../content/radio';
import { switches, type SwitchName } from '../scene/switches';
import type { ViewId } from '../scene/views';
import { wind } from '../sim/conditions';
import { press } from '../sim/input';
import { lookAhead } from '../sim/look';
import { cruising } from '../sim/route';
import { CAREER, ENTRIES, find, labelOf, sectionAt, skillName, SKILL_LIST, usedIn, written, type Entry } from './library';
import { byClock, outside } from './sky';
import { useGame } from './useGame';
import { aboutHere } from './pilot';
import { markTried, nextStop, useLogbook } from './useLogbook';
import { useSettings, type Settings } from './useSettings';

/**
 * The cockpit's switchgear: where every control stands, and what working one does.
 *
 * Discrete state, so it lives in zustand; what the controls *drive* are the plain numbers in
 * `scene/switches.ts`, written here once per click and read by shaders after that.
 */
const PAGES = Object.keys(CDU_PAGES) as CduPage[];
/** Clicks from one end of a knob to the other. */
const DETENTS = 8;
const SCRATCH_LENGTH = 18;

interface CockpitState {
  /** What each knob asks for, whether or not its switch lets it through. */
  readonly amount: Readonly<Record<SwitchName, number>>;
  /** Switched off. */
  readonly cut: Readonly<Partial<Record<SwitchName, boolean>>>;
  /** Everything with named settings, except what other stores keep: see `chosen`. */
  readonly choice: Readonly<Record<Choice, string>>;
  /** Which one of each its screen shows. */
  readonly project: number;
  readonly career: number;
  readonly group: number;
  readonly page: CduPage;
  readonly scratch: string;
  /** What the computer last answered. Shown until the next key. */
  readonly answer: string;
  /** What was last searched for, and what was found. */
  readonly sought: string;
  readonly found: readonly Entry[];
  /** Who does the flying, picked on the way in. Touching the controls takes them over. */
  readonly auto: boolean;
  /** Flying by hand: whether arrows show the way to the next place, or nobody says anything about where to go. */
  readonly arrows: boolean;
  /** Everything stopped where it is. */
  readonly hold: boolean;
  /** The last control worked, for the note beside the pointer. */
  readonly worked: number | null;
  /** What is under the pointer: c + piece number, p + pane, l + lever, or d for the lower panel. */
  readonly hover: string | null;
  /** The control that is being pointed out, and whether the head goes there to look at it. */
  readonly shown: { readonly id: number; readonly near: boolean } | null;
  /** How far round the cockpit somebody is being shown, -1 for being asked whether to, or null. */
  readonly tour: number | null;
}

const start = Object.fromEntries(Object.entries(switches).map(([k, v]) => [k, v.value])) as Record<SwitchName, number>;
/** Off when the visitor sits down, but at full when switched on. */
const OFF_AT_START: readonly SwitchName[] = ['search', 'nightVision'];
for (const name of OFF_AT_START) start[name] = 1;

export const useCockpit = create<CockpitState>(() => ({
  amount: start,
  cut: Object.fromEntries(OFF_AT_START.map((name) => [name, true])),
  choice: Object.fromEntries(Object.entries(CHOICES).map(([k, v]) => [k, v[0]])) as Record<Choice, string>,
  project: 0,
  career: 0,
  group: 0,
  page: 'index',
  scratch: '',
  answer: '',
  sought: '',
  found: [],
  auto: true,
  arrows: true,
  hold: false,
  worked: null,
  hover: null,
  shown: null,
  tour: null,
}));

const { getState: read, setState: write } = useCockpit;
const game = useGame.getState;
const answer = (text: string) => write({ answer: text });

/** Sends what the controls now ask for to whatever it is they drive. */
function drive(change: Preset, cut: Partial<Record<SwitchName, boolean>> = {}): void {
  const state = read();
  const amount = { ...state.amount, ...change };
  const off = { ...state.cut, ...cut };
  write({ amount, cut: off });
  for (const name of [...Object.keys(change), ...Object.keys(cut)] as SwitchName[]) switches[name].value = off[name] ? 0 : amount[name];
  wind.x = switches.gust.value;
  cruising.speed = switches.cruise.value;
}

/** An unwritten line stays off the air. See content/radio.ts. */
export function transmit(line: RadioLine): void {
  if (line.text === 'PLACEHOLDER') return;
  playVoice(line.audio);
  game().say(line.text, 5000);
}

// --- Choices, wherever each is kept.

const KEPT: readonly Choice[] = ['quality', 'sensitivity', 'speed', 'time', 'weather'];
const TOGGLED: readonly Choice[] = ['subtitles', 'hud', 'sound', 'live'];

export function chosen(which: Choice): string {
  const settings = useSettings.getState();
  if (KEPT.includes(which)) return String(settings[which as keyof Settings]).toUpperCase();
  if (TOGGLED.includes(which)) return settings[which as keyof Settings] ? 'ON' : 'OFF';
  return read().choice[which];
}

function choose(which: Choice, to: string): void {
  // Picking one by hand is the end of LIVE.
  if (which === 'time' || which === 'weather') useSettings.setState({ live: false });
  if (KEPT.includes(which)) useSettings.setState({ [which]: to.toLowerCase() });
  else if (which === 'live') void goLive(to === 'ON');
  else if (TOGGLED.includes(which)) useSettings.setState({ [which]: to === 'ON' });
  else write((s) => ({ choice: { ...s.choice, [which]: to } }));
  const preset = (PRESETS as Partial<Record<Choice, readonly Preset[]>>)[which]?.[(CHOICES[which] as readonly string[]).indexOf(to)];
  if (preset) drive(preset, Object.fromEntries(Object.keys(preset).map((n) => [n, false])));
}

/**
 * Turns the sky into the one outside, or lets go of it. The hour changes at once; the weather
 * once it is known, if the visitor says where they are and is still waiting for it by then.
 */
export async function goLive(on: boolean): Promise<void> {
  useSettings.setState({ live: on });
  if (!on) return;
  useSettings.setState({ time: byClock(new Date()) });
  const { time, weather, cover, how } = await outside();
  if (!useSettings.getState().live) return;
  useSettings.setState({ time, weather });
  drive({ clouds: round(0.15 + cover * 1.35) }, { clouds: false });
  game().say(`SKY: ${time}, ${weather}, ${how}`.toUpperCase(), 4000);
}

/** The pad the next flight goes to: the one dialled in, or the first with something unread. */
export function destination(): number {
  const { pad } = game();
  const dialled = (CHOICES.destination as readonly string[]).indexOf(read().choice.destination) - 1;
  return dialled >= 0 && dialled !== pad ? dialled : nextStop(useLogbook.getState(), pad);
}

// --- What there is to read aloud.

function script(section: SectionId, item: number): string {
  const words =
    section === 'about' ? [PROFILE.name, PROFILE.role, PROFILE.summary, ...PROFILE.about]
    : section === 'awards' ? AWARDS.map((a) => [a.what, a.event, a.by].filter(Boolean).join(', '))
    : section === 'projects' ? [PROJECTS[item].name, PROJECTS[item].summary, PROJECTS[item].role, ...PROJECTS[item].body]
    : section === 'skills' ? SKILLS.flatMap((g) => [g.name, g.skills.map((s) => written(s)).filter(Boolean).join(', ')])
    : section === 'contact' ? CONTACT.flatMap((c) => (written(c.value) ? [`${c.label}: ${c.value}`] : []))
    : (section === 'experience' ? EXPERIENCE : section === 'education' ? EDUCATION : OWN.find((s) => s.id === section)!.entries).flatMap((p) => [p.what, p.where, p.when, ...p.body]);
  const said = words.map((w) => written(w)).filter(Boolean).join('. ');
  return said || `${labelOf(section)}. Nothing written here yet.`;
}

/** Sets off for a place, whoever is flying. From behind a page as well: closing it is part of leaving. */
export function flyTo(pad: number): void {
  if (game().phase === 'boot') return;
  write({ hold: false });
  game().depart(pad);
  transmit(RADIO[pad].cleared);
}

/**
 * What clicking the name of a place does. It goes there; and at the place, or on the way to
 * it already, it opens what is kept there. Behind a page it turns to that page.
 */
export function goTo(pad: number): void {
  const { phase, pad: at, onPad } = game();
  if (phase === 'page' || (pad === at && (onPad || phase === 'flying'))) game().open(sectionAt(pad).id);
  else flyTo(pad);
}

const mayFly = (): boolean => ['flying', 'landed'].includes(game().phase);
const wrap = (i: number, count: number): number => ((i % count) + count) % count;

const COMMANDS: Record<Command, (arg?: number | string) => void> = {
  exec: () => {
    const typed = read().scratch.trim();
    if (!typed) return answer('TYPE SOMETHING FIRST');
    write({ scratch: '' });
    const act = understand(typed);
    if (act) return perform(act);
    const found = find(typed);
    write({ page: 'find', sought: typed, found, answer: found.length ? `${found.length} FOUND` : 'NOTHING FOUND' });
  },
  delete: () => write((s) => ({ scratch: s.scratch.slice(0, -1) })),
  clear: () => write({ scratch: '', answer: '' }),
  pageBack: () => write((s) => ({ page: PAGES[wrap(PAGES.indexOf(s.page) - 1, PAGES.length)] })),
  pageOn: () => write((s) => ({ page: PAGES[wrap(PAGES.indexOf(s.page) + 1, PAGES.length)] })),
  auto: () => {
    const auto = !read().auto;
    write({ auto, hold: false });
    answer(auto ? 'AUTOPILOT ON' : 'YOU HAVE CONTROL');
  },
  rewind: () => {
    if (!mayFly()) return answer('NOT NOW');
    write({ hold: false });
    press('KeyR');
  },
  view: (arg) => game().choose(arg as ViewId),
  centre: () => lookAhead(),
  hold: () => write((s) => ({ hold: !s.hold })),
  depart: (arg) => (mayFly() ? goTo(arg === undefined ? destination() : Number(arg)) : answer('NOT NOW')),
  read: () => game().open(),
  next: () => {
    const at = SECTIONS.findIndex((s) => s.id === game().section);
    game().open(SECTIONS[wrap(at + 1, SECTIONS.length)].id);
  },
  cv: () => {
    if (!PROFILE.cv) return answer('NO CV YET');
    window.open(PROFILE.cv, '_blank', 'noopener');
  },
  aloud: () => {
    const { section, item, say } = game();
    const reading = readAloud(script(section, item));
    if (reading === null) answer('NO VOICE IN THIS BROWSER');
    else say(reading ? `READING ${labelOf(section)} ALOUD` : 'STOPPED READING', 2500);
  },
  replay: () => {
    const { lastCaption, say } = game();
    playVoice(undefined);
    if (lastCaption) say(lastCaption, 4000);
    else answer('NOTHING SAID YET');
  },
  briefing: () => game().say(aboutHere(game().pad, game().onPad), 6000),
  overhead: () => game().setOverhead(true),
  fullScreen: () => {
    // Refused outside a click, on phones, and by some browsers altogether.
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    void done?.catch(() => answer('NOT AVAILABLE'));
  },
  leave: () => location.assign('/portfolio'),
};

/** What somebody typed into the computer, when it is an order and not something to look for. */
export function understand(typed: string): Act | null {
  const words = typed.toUpperCase().replace(/\s+/g, ' ').trim();
  const stop = /^(?:PLACE ?)?([1-4])$/.exec(words);
  if (stop) return { run: 'depart', arg: Number(stop[1]) - 1 };
  const section = SECTIONS.find((s) => s.label === words || s.id === words.toLowerCase());
  if (section) return { open: section.id };
  if (words === 'LIVE') return { set: 'live', to: 'ON' };
  if ((CHOICES.weather as readonly string[]).includes(words)) return { set: 'weather', to: words };
  if ((CHOICES.time as readonly string[]).includes(words)) return { set: 'time', to: words };
  const plain = words.toLowerCase();
  if (['auto', 'rewind', 'hold', 'cv', 'next', 'read'].includes(plain)) return { run: plain as Command };
  return PAGES.includes(plain as CduPage) ? { page: plain as CduPage } : null;
}

/** The lines of a computer page, with what has to be looked up filled in. */
export function cduLines(page: CduPage): readonly (CduLine | null)[] {
  if (page === 'find') return read().found.map((e) => ({ text: e.name.toUpperCase(), act: { open: e.section, item: e.item } }));
  if (page === 'stops') return CDU_PAGES.stops.lines.map((l, i) => l && { ...l, text: `${i + 1} ${sectionAt(i).label}` });
  return CDU_PAGES[page].lines;
}

const COUNTS: Record<List, () => number> = {
  section: () => SECTIONS.length,
  item: () => ENTRIES[game().section].length,
  project: () => PROJECTS.length,
  career: () => CAREER.length,
  group: () => SKILLS.length,
};
const placeIn = (list: List): number =>
  list === 'section' ? SECTIONS.findIndex((s) => s.id === game().section) : list === 'item' ? game().item : read()[list];

const round = (v: number) => Math.round(v * 1000) / 1000;

function perform(act: Act, way: 1 | -1 = 1): void {
  if ('open' in act) {
    if (act.item !== undefined && act.item >= ENTRIES[act.open].length) answer('NOTHING THERE YET');
    else game().open(act.open, act.item);
  } else if ('turn' in act) {
    const to = wrap(placeIn(act.turn) + way, COUNTS[act.turn]());
    if (act.turn === 'section') game().show(SECTIONS[to].id);
    else if (act.turn === 'item') game().show(game().section, to);
    else write({ [act.turn]: to });
  } else if ('show' in act) {
    if (act.to >= COUNTS[act.show]()) return answer('NOTHING THERE YET');
    // The second press on a key that is already lit goes in to read it.
    if (read()[act.show] !== act.to) return write({ [act.show]: act.to });
    const entry = act.show === 'career' ? CAREER[act.to] : ENTRIES[act.show === 'project' ? 'projects' : 'skills'][act.to];
    game().open(entry.section, entry.item);
  } else if ('skill' in act) {
    if (act.skill >= SKILL_LIST.length) return answer('NOTHING THERE YET');
    const found = usedIn(SKILL_LIST[act.skill]);
    write({ page: 'find', sought: skillName(act.skill), found, answer: found.length ? 'USED IN THESE' : 'NOT IN A PROJECT YET' });
  } else if ('flip' in act) {
    const off = !read().cut[act.flip[0]];
    drive({}, Object.fromEntries(act.flip.map((n) => [n, off])));
  } else if ('dial' in act) {
    const step = (act.to - act.from) / DETENTS;
    // To the nearest click first, so that a preset's odd value does not knock it out of step.
    const at = Math.round((read().amount[act.dial] - act.from) / step) + way;
    // Round again from the end: with a click for a hand, a knob that stops is a knob that is stuck.
    drive({ [act.dial]: round(act.from + wrap(at, DETENTS + 1) * step) }, { [act.dial]: false });
  } else if ('pick' in act) {
    const options: readonly string[] = CHOICES[act.pick];
    choose(act.pick, options[wrap(options.indexOf(chosen(act.pick)) + way, options.length)]);
  } else if ('set' in act) {
    choose(act.set, act.to);
    answer(act.to);
  } else if ('type' in act) {
    write((s) => ({ scratch: (s.scratch + act.type).slice(-SCRATCH_LENGTH), answer: '' }));
  } else if ('line' in act) {
    const line = cduLines(read().page)[act.line];
    if (line?.act) perform(line.act);
    else answer('NOTHING ON THAT LINE');
  } else if ('page' in act) {
    write({ page: act.page, answer: '' });
  } else {
    COMMANDS[act.run](act.arg);
  }
}

/** Works a control. `way` is -1 to go back a step, for the ones that have steps. */
export function operate(id: number, way: 1 | -1 = 1, feel: Feel = 'key'): void {
  playSwitch(feel);
  write({ worked: id, answer: '' });
  perform(CONTROLS[id].act, way);
  const found = markTried(id);
  if (found) playFound(found);
}

/** Points a control out: the head goes round to it, and it is marked until it has been worked or let be. */
export function pointOut(id: number): void {
  if (game().phase === 'page') game().close();
  game().choose('first');
  write({ shown: { id, near: true } });
}

/**
 * Round the cockpit, one thing at a time: see `ui/Tour.tsx`. -1 is the question whether to. In the
 * air everything waits for as long as it takes.
 */
export function showRound(at: number | null = 0): void {
  if (at === null || at >= TOUR.length) return write({ tour: null, shown: null, hold: false });
  write({ tour: at, worked: null, hold: game().phase === 'flying' });
  if (at >= 0) pointOut(TOUR[at].id);
}

/** Clicking a screen that is about the owner goes in to read it. False for the ones that are not. */
export function readPane(index: number): boolean {
  const { project, career, group } = read();
  if (index === 0) game().open();
  else if (index === 2) game().open('skills', group);
  else if (index === 3) game().open('projects', project);
  else if (index === 4) game().open(CAREER[career].section, CAREER[career].item);
  else return false;
  playSwitch();
  return true;
}

/** Whether a control is one that is turned, and so can be dragged round. */
export const turns = ({ act }: Control): boolean => 'dial' in act || 'pick' in act || 'turn' in act;

/** 0..1, how far round or down a control stands. Null for the ones that spring back. */
export function standing(id: number): number | null {
  const { act } = CONTROLS[id];
  const s = read();
  if ('flip' in act) return s.cut[act.flip[0]] ? 0 : 1;
  if ('dial' in act) return Math.min(Math.max((s.amount[act.dial] - act.from) / (act.to - act.from), 0), 1);
  if ('pick' in act) return (CHOICES[act.pick] as readonly string[]).indexOf(chosen(act.pick)) / (CHOICES[act.pick].length - 1);
  if ('turn' in act) return placeIn(act.turn) / Math.max(COUNTS[act.turn]() - 1, 1);
  if ('show' in act) return act.to < COUNTS[act.show]() ? Number(s[act.show] === act.to) : 0;
  if ('page' in act) return Number(s.page === act.page);
  if ('open' in act) return Number(game().phase === 'page' && game().section === act.open && (act.item === undefined || game().item === act.item));
  if ('skill' in act) return Number(s.page === 'find' && s.sought === skillName(act.skill));
  if ('run' in act) {
    if (act.run === 'auto') return Number(s.auto);
    if (act.run === 'hold') return Number(s.hold);
    if (act.run === 'view') return Number(game().view === act.arg);
  }
  return null;
}

/** The same in words: how it is set, or what is behind it. */
export function reading(id: number): string {
  const { act } = CONTROLS[id];
  const s = read();
  if ('open' in act && act.item !== undefined) return ENTRIES[act.open][act.item]?.name.toUpperCase() ?? 'NOTHING THERE YET';
  if ('show' in act) return (act.show === 'career' ? CAREER : ENTRIES[act.show === 'project' ? 'projects' : 'skills'])[act.to]?.name.toUpperCase() ?? 'NOTHING THERE YET';
  if ('skill' in act) {
    if (act.skill >= SKILL_LIST.length) return 'NOTHING THERE YET';
    const used = usedIn(SKILL_LIST[act.skill]).length;
    return used ? `USED IN ${used} PROJECT${used === 1 ? '' : 'S'}` : '';
  }
  if ('turn' in act) {
    const at = placeIn(act.turn);
    const list = act.turn === 'item' ? ENTRIES[game().section] : act.turn === 'project' ? ENTRIES.projects : act.turn === 'career' ? CAREER : ENTRIES.skills;
    return act.turn === 'section' ? SECTIONS[at].label : list[at].name.toUpperCase();
  }
  if ('pick' in act) return act.pick === 'destination' ? `${sectionAt(destination()).label}${chosen('destination') === 'NEXT UNREAD' ? ', NEXT UNREAD' : ''}` : chosen(act.pick);
  if ('dial' in act) {
    const value = act.unit ? `${s.amount[act.dial].toFixed(Math.abs(act.to) > 4 ? 0 : 2)}${act.unit}` : `${Math.round(s.amount[act.dial] * 100)}%`;
    return s.cut[act.dial] ? `${value}, SWITCHED OFF` : value;
  }
  const at = standing(id);
  if (at === null || 'open' in act) return '';
  if ('page' in act) return at ? 'SHOWING' : '';
  return at ? 'ON' : 'OFF';
}

/** What a control is called, by its content where it has some. */
export const nameOf = (id: number): string => {
  const { act, label } = CONTROLS[id];
  return 'skill' in act && act.skill < SKILL_LIST.length ? skillName(act.skill).toUpperCase() : label;
};
/** And the lettering on it. */
export const markOf = (id: number): string => {
  const { act, mark } = CONTROLS[id];
  return 'skill' in act && written(SKILL_LIST[act.skill] ?? '') ? skillName(act.skill).toUpperCase().slice(0, 9) : mark;
};
