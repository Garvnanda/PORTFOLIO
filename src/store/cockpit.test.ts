import { afterEach, describe, expect, it, vi } from 'vitest';
import { byClock, fromReport } from './sky';

const heard: string[] = [];
vi.mock('../audio/sound', () => ({
  playSwitch: () => {},
  playVoice: () => heard.push('voice'),
  playCallout: (name: string) => heard.push(name),
  readAloud: () => (heard.push('aloud'), true),
}));
const gone: string[] = [];
// These two are carried out by the next frame, and there are no frames here.
vi.mock('../sim/input', () => ({ press: (code: string) => gone.push(code) }));
vi.mock('../sim/look', () => ({ lookAhead: () => gone.push('ahead'), resetLook: () => {} }));
vi.stubGlobal('location', { assign: (to: string) => gone.push(to), search: '' });
vi.stubGlobal('window', { open: (to: string) => gone.push(to) });
vi.stubGlobal('document', { fullscreenElement: null, documentElement: { requestFullscreen: () => (gone.push('full'), undefined) } });

const { CONTROLS, CDU_PAGES } = await import('../content/cockpit');
const { default: model } = await import('../scene/aircraft.json');
const { switches } = await import('../scene/switches');
const { useGame } = await import('./useGame');
const { useSettings } = await import('./useSettings');
const { cduLines, flyTo, goLive, goTo, markOf, nameOf, operate, readPane, reading, standing, understand, useCockpit } = await import('./useCockpit');
const { AWARDS, PROJECTS, SECTIONS, SKILLS } = await import('../content/portfolio');
const { CAREER, KEPT_AT } = await import('./library');
const { PADS } = await import('../sim/pad');

const ids = Object.keys(CONTROLS).map(Number);
const FRESH = { cockpit: useCockpit.getState(), game: useGame.getState(), settings: useSettings.getState() };
const seen = () =>
  JSON.stringify([useCockpit.getState(), useGame.getState(), useSettings.getState(), Object.values(switches).map((s) => s.value), heard.length, gone.length]);
const reset = () => {
  useCockpit.setState(FRESH.cockpit, true);
  useGame.setState(FRESH.game, true);
  useSettings.setState(FRESH.settings, true);
};
afterEach(reset);

describe('the cockpit', () => {
  it('has a control for every moving piece of the model, and none left over', () => {
    expect(ids.toSorted((a, b) => a - b)).toEqual(model.controls.map((c) => c.id).toSorted((a, b) => a - b));
  });

  it('gives every control its own name and its own job', () => {
    expect(new Set(ids.map((id) => CONTROLS[id].label)).size).toBe(ids.length);
    expect(new Set(ids.map((id) => JSON.stringify(CONTROLS[id].act))).size).toBe(ids.length);
  });

  it.each(ids)('control %i does something, whichever phase it is worked in', (id) => {
    const { act } = CONTROLS[id];
    const did = (['flying', 'landed'] as const).map((phase) => {
      reset();
      // Somewhere else to start from, or a key for the page already showing has nothing to do.
      useGame.setState({ phase, view: 'third', lastCaption: 'X' });
      useCockpit.setState({ page: 'data', scratch: 'HAZE', project: 1, career: 1, group: 1, sought: 'X' });
      if ('page' in act && act.page === 'data') useCockpit.setState({ page: 'index' });
      if ('show' in act) useCockpit.setState({ [act.show]: act.to === 0 ? 1 : 0 });
      if ('run' in act && act.run === 'view' && act.arg === 'third') useGame.setState({ view: 'first' });
      const before = seen();
      operate(id);
      return seen() !== before;
    });
    expect(did).toContain(true);
  });

  it('brings every knob back to where it was after a full turn', () => {
    for (const id of ids.filter((i) => 'dial' in CONTROLS[i].act)) {
      operate(id);
      const at = reading(id);
      operate(id);
      expect(reading(id), CONTROLS[id].label).not.toBe(at);
      for (let i = 0; i < 8; i++) operate(id);
      expect(reading(id), CONTROLS[id].label).toBe(at);
      operate(id, 1);
      operate(id, -1);
      expect(reading(id), CONTROLS[id].label).toBe(at);
    }
  });

  it('puts a lamp out and brings it back as bright as it was left', () => {
    switches.landing.value = 1;
    operate(74);
    expect(switches.landing.value).toBe(0);
    operate(74);
    expect(switches.landing.value).toBe(1);
  });

  it('understands an order typed into the computer, and looks up anything else', () => {
    expect(understand(' place  2 ')).toEqual({ run: 'depart', arg: 1 });
    expect(understand('3')).toEqual({ run: 'depart', arg: 2 });
    expect(understand('Haze')).toEqual({ set: 'weather', to: 'HAZE' });
    expect(understand('live')).toEqual({ set: 'live', to: 'ON' });
    expect(understand('night')).toEqual({ set: 'time', to: 'NIGHT' });
    expect(understand('projects')).toEqual({ open: 'projects' });
    for (const typed of ['5', 'PLACE 0', '', 'constructor', 'LEAVE']) expect(understand(typed), typed).toBeNull();

    useGame.setState({ phase: 'flying' });
    useCockpit.setState({ scratch: 'EXPERIENCE 1' });
    operate(280);
    expect(useCockpit.getState().page).toBe('find');
    useCockpit.setState({ scratch: 'email' });
    operate(280);
    expect(cduLines('find')[0]?.text).toBe('EMAIL'); // the way to write one, before any job that had to do with it
    operate(227); // the line it is on
    expect(useGame.getState()).toMatchObject({ phase: 'page', section: 'contact' });
  });

  it('opens a section from anywhere, and leaves whoever closes it standing where it is kept', () => {
    for (const phase of ['flying', 'landed'] as const) {
      for (const { id, pad } of SECTIONS) {
        useGame.setState({ phase, view: 'third', overhead: true, onPad: false });
        useGame.getState().open(id);
        expect(useGame.getState()).toMatchObject({ phase: 'page', section: id, item: 0, view: 'stand', overhead: false, pad });
        useGame.getState().close();
        expect(useGame.getState()).toMatchObject({ phase: 'landed', pad, onPad: true, stopRead: true });
      }
    }
    useGame.setState({ phase: 'boot' });
    useGame.getState().open('about');
    expect(useGame.getState().phase).toBe('boot');
  });

  it('flies to a place when its name is clicked, and opens it when already there or on the way', () => {
    useGame.setState({ phase: 'landed', pad: 0, onPad: true });
    useGame.setState({ caught: 3, rings: 4 });
    useCockpit.setState({ auto: false, hold: true });
    goTo(1);
    expect(useGame.getState()).toMatchObject({ phase: 'flying', pad: 1, onPad: false, section: 'projects', caught: 0, rings: 0 });
    // Whoever chose to fly still does. Going somewhere else is not changing their mind.
    expect(useCockpit.getState()).toMatchObject({ auto: false, hold: false });
    goTo(1);
    expect(useGame.getState()).toMatchObject({ phase: 'page', section: 'projects' });
    goTo(3); // Behind a page it turns the page.
    expect(useGame.getState()).toMatchObject({ phase: 'page', section: 'contact', pad: 3 });
    flyTo(2);
    expect(useGame.getState()).toMatchObject({ phase: 'flying', pad: 2 });
    useGame.getState().land(-1); // On some roof.
    expect(useGame.getState()).toMatchObject({ phase: 'landed', pad: 2, onPad: false });
    goTo(2);
    expect(useGame.getState().phase).toBe('flying');
    useGame.setState({ phase: 'boot' });
    flyTo(1);
    expect(useGame.getState().phase).toBe('boot');
  });

  it('keeps the view that was picked, and lets go of it on request', () => {
    const { choose } = useGame.getState();
    choose('heli');
    expect(useGame.getState()).toMatchObject({ view: 'heli', chosen: 'heli' });
    choose(null);
    expect(useGame.getState().chosen).toBeNull();
    useGame.getState().setView('first');
  });

  it('has a line for a ring at each of the four places', () => {
    expect(KEPT_AT).toHaveLength(PADS.length);
    KEPT_AT.forEach((entries, pad) => {
      expect(entries.length).toBeGreaterThan(0);
      for (const e of entries) {
        expect(SECTIONS.find((s) => s.id === e.section)!.pad).toBe(pad);
        expect(e.name).not.toContain('PLACEHOLDER');
      }
    });
  });

  it('has the same project behind its key, its knob and its screen', () => {
    useGame.setState({ phase: 'flying' });
    operate(308); // P2, once to show it
    expect([useCockpit.getState().project, standing(308), standing(307), useGame.getState().phase]).toEqual([1, 1, 0, 'flying']);
    operate(308); // and again to read it
    expect(useGame.getState()).toMatchObject({ phase: 'page', section: 'projects', item: 1 });
    useGame.getState().close();
    operate(87); // the knob, on to the third
    expect(readPane(3)).toBe(true);
    expect(useGame.getState()).toMatchObject({ phase: 'page', section: 'projects', item: 2 });
    expect(readPane(1)).toBe(false); // the flight screen has nothing to read
  });

  it('says so when a key has nothing behind it, and does nothing', () => {
    useGame.setState({ phase: 'flying' });
    const spare = ids.find((id) => { const { act } = CONTROLS[id]; return 'open' in act && act.item === PROJECTS.length; })!;
    operate(spare);
    expect(useGame.getState().phase).toBe('flying');
    expect(useCockpit.getState().answer).toBe('NOTHING THERE YET');
    expect(reading(spare)).toBe('NOTHING THERE YET');
  });

  it('turns every list right round, both ways', () => {
    for (const [id, count] of [[87, PROJECTS.length], [88, CAREER.length], [91, SECTIONS.length]] as const) {
      const at = reading(id);
      operate(id, -1);
      operate(id, 1);
      expect(reading(id)).toBe(at);
      for (let i = 0; i < count; i++) operate(id);
      expect(reading(id)).toBe(at);
    }
  });

  it('never writes the word PLACEHOLDER on a key or a tip', () => {
    for (const id of ids) expect(`${markOf(id)} ${nameOf(id)} ${reading(id)}`).not.toContain('PLACEHOLDER');
  });

  it('follows the sky outside, by the clock alone if that is all there is, until one is picked by hand', async () => {
    // No geolocation and no network here: the least a visitor can have.
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network')));
    await goLive(true);
    expect(useSettings.getState()).toMatchObject({ live: true, time: byClock(new Date()), weather: 'clear' });
    operate(93);
    expect(useSettings.getState().live).toBe(false);
    await goLive(false);
    expect(useSettings.getState().live).toBe(false);
  });

  it('answers on every line of every page', () => {
    const LINE = ids.filter((i) => 'line' in CONTROLS[i].act);
    expect(LINE).toHaveLength(12);
    for (const [name, { lines }] of Object.entries(CDU_PAGES)) {
      expect(lines.length, name).toBeLessThanOrEqual(12);
    }
  });
});

// One is found from the other by its name, so a name spelled two ways is a link that goes nowhere.
it('every skill a project used is in the list, and every award is for a project that is', () => {
  const skills = SKILLS.flatMap((g) => g.skills);
  expect(new Set(skills).size).toBe(skills.length);
  for (const p of PROJECTS) for (const skill of p.skills) expect(skills, p.name).toContain(skill);
  for (const a of AWARDS) expect(PROJECTS.map((p) => p.name)).toContain(a.project);
});

describe('the sky outside', () => {
  const report = (over: object = {}, sun: object = {}) => ({
    current: { time: 50_000, weather_code: 0, cloud_cover: 40, ...over }, daily: { sunrise: [20_000], sunset: [70_000], ...sun },
  });

  it('is read off a report', () => {
    expect(fromReport(report())).toEqual({ time: 'day', weather: 'clear', cover: 0.4 });
    expect(fromReport(report({ time: 71_000, weather_code: 63, cloud_cover: 100 }))).toEqual({ time: 'dusk', weather: 'rain', cover: 1 });
    expect(fromReport(report({ time: 5_000, weather_code: 45 }))).toMatchObject({ time: 'night', weather: 'haze' });
  });

  it('is not made up from half of one', () => {
    for (const junk of [null, 'x', 7, [], {}, report({ time: 'now' }), report({ weather_code: undefined }), report({}, { sunset: [] }), { current: {}, daily: null }]) {
      expect(fromReport(junk)).toBeNull();
    }
  });

  it('goes by the hour when there is no report', () => {
    const at = (hour: number) => byClock(new Date(2030, 5, 1, hour));
    expect([at(3), at(6), at(12), at(18), at(23)]).toEqual(['night', 'dusk', 'day', 'dusk', 'night']);
  });
});
