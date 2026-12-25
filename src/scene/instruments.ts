import { CDU_PAGES, type Choice } from '../content/cockpit';
import { AWARDS, AWARDS_LINE, CONTACT, PROJECTS, SECTIONS, SKILLS } from '../content/portfolio';
import { cardOf, HOURS, INK, PAPER, SLATE, SUN } from '../palette';
import { windAt } from '../sim/conditions';
import { groundDrift } from '../sim/flightModel';
import { DECK_RADIUS, distanceTo, PADS, type Pad } from '../sim/pad';
import { groundHeight, ISLAND, ISLANDS, RIVER_HALF } from '../sim/site';
import { flight } from '../sim/state';
import type { GlobalLogbook } from '../store/globalLogbook';
import { awardRow, CAREER, ENTRIES, labelOf, sectionAt, skillName, written } from '../store/library';
import { cduLines, chosen, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { AVENUE, BRIDGES, QUAY, STREET } from './city';
import { switches } from './switches';

/**
 * What is on every screen in the cockpit. Each function paints one canvas; when, and where
 * it goes, is `Displays.tsx`. Ten times a second at most, so nothing here is frame-loop code.
 */
export const W = 512; // px, the computer's
export const H = 358; // px
/**
 * The three large ones. From the seat they are some 230 pixels wide in a window of a laptop, so nothing
 * on them that is there to be read may be smaller than 40.
 */
export const MAIN_W = 768; // px
export const MAIN_H = 544; // px
export const STRIP_W = 2048; // px
export const STRIP_H = 110; // px

export const MS_TO_KT = 1.94384;
const M_TO_FT = 3.28084;
const MS_TO_FPM = 196.85;
const DEG = 180 / Math.PI;
const TO_UNIT = { KT: MS_TO_KT, 'KM/H': 3.6, MPH: 2.23694 } as const;

const GLASS = '#0b0c0e';
/** What most of the writing is in. There is a knob for it. */
export const INKS: Readonly<Record<string, string>> = { MINT: '#9fe3cf', ICE: '#9ec5ff', AMBER: SUN, WHITE: PAPER };
/** Paper as a lamp: a whole screen of it as bright as the writing would light up the cabin. */
const SHEET = '#c9c5bb';
const RED = HOURS.dusk.middle;
const GREY = '#a5a29a';
const LINE = '#3b3d42';
/** On a painted screen, where grey would be mud. */
const SOFT = 'rgb(244 241 234 / 80%)';
const RULE = 'rgb(244 241 234 / 30%)';
const FONT = 'ui-monospace, Consolas, monospace';
/** For what stands outside: a sign and not an instrument. */
export const SIGN = "'Segoe UI', system-ui, sans-serif";

type Ctx = CanvasRenderingContext2D;
const choice = (which: Choice): string => useCockpit.getState().choice[which];
const mint = (): string => INKS[choice('ink')];
/** The screens that are read and not flown by are painted like everything else that is read. */
const field = (): string => HOURS[useSettings.getState().time].side;

export function text(ctx: Ctx, value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', room?: number, font = FONT): void {
  ctx.font = `600 ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y, room);
}
/** Breaks a text into at most so many lines, ending in dots when there is more. Leaves the next line's y. */
export function paragraph(ctx: Ctx, value: string, x: number, y: number, size: number, color: string, room: number, most: number, font = FONT): number {
  ctx.font = `600 ${size}px ${font}`;
  const lines = [''];
  for (const word of value.split(' ')) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim();
    if (ctx.measureText(longer).width <= room || lines[lines.length - 1] === '') lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  const more = lines.length > most;
  lines.slice(0, most).forEach((l, i) => text(ctx, more && i === most - 1 ? `${l} ...` : l, x, y + i * size * 1.28, size, color, 'left', room, font));
  return y + Math.min(lines.length, most) * size * 1.28;
}
function wipe(ctx: Ctx, w = W, h = H, color = GLASS): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}
function heading(ctx: Ctx, title: string, right = '', ink = PAPER): void {
  text(ctx, title, 18, 28, 26, ink);
  text(ctx, right, W - 18, 28, 22, ink, 'right');
  ctx.globalAlpha = 0.3;
  ctx.fillRect(18, 50, W - 36, 2);
  ctx.globalAlpha = 1;
}
/** What can be pressed, as it looks everywhere else. By its right end. */
function pill(ctx: Ctx, label: string, right: number, y: number, size: number, face = PAPER, ink = INK): void {
  ctx.font = `600 ${size}px ${FONT}`;
  const wide = ctx.measureText(label).width + size * 1.6;
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(right - wide, y - size, wide, size * 2, size);
  ctx.fill();
  text(ctx, label, right - wide / 2, y + 1, size, ink, 'center');
}
const speed = (): string => Math.abs(flight.speed * TO_UNIT[choice('speedUnit') as keyof typeof TO_UNIT]).toFixed(0);
const height = (m: number): string => (choice('heightUnit') === 'FT' ? m * M_TO_FT : m).toFixed(0);
const clockFace = (): string => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: choice('clock') === '12 HOUR' });
/** The one it is at, or on its way to. */
const bound = (): Pad => PADS[useGame.getState().pad];
const rangeToPad = (): number => distanceTo(bound(), flight.pos.x, flight.pos.z);
/** Into the aircraft's own axes: ahead, and to the pilot's right. */
function toAircraft(x: number, z: number): [number, number] {
  const [dx, dz] = [x - flight.pos.x, z - flight.pos.z];
  const [sin, cos] = [Math.sin(flight.heading), Math.cos(flight.heading)];
  return [dx * sin + dz * cos, -dx * cos + dz * sin];
}

/** Rotor speed as a percentage of what it flies at. */
const rotorPercent = (): number => flight.rotor * 100;

const LEFT = 36; // px
const ROOM = MAIN_W - LEFT * 2; // px

/** The head of a large screen: what it is about, how many there are, and a line under both. */
function head(ctx: Ctx, title: string, right: string, ink: string): void {
  text(ctx, title, LEFT, 46, 44, ink);
  text(ctx, right, MAIN_W - LEFT, 46, 40, ink, 'right');
  ctx.globalAlpha = 0.3;
  ctx.fillRect(LEFT, 82, ROOM, 3);
  ctx.globalAlpha = 1;
}
const read = (ctx: Ctx, face = PAPER, ink = INK): void => pill(ctx, 'READ', MAIN_W - LEFT, MAIN_H - 50, 38, face, ink);

/** The one in the middle: an award, a project, a job or a group of skills, whichever was asked for last. */
export function drawCard(ctx: Ctx): void {
  const { card, award, project, career, group } = useCockpit.getState();
  if (card === 'award') {
    wipe(ctx, MAIN_W, MAIN_H, '#e0ae14');
    if (award < 0) {
      text(ctx, AWARDS_LINE.toUpperCase(), LEFT, 54, 60, INK, 'left', ROOM);
      ctx.fillRect(LEFT, 98, ROOM, 5);
      AWARDS.slice(0, 5).forEach((_, i) => {
        const [event, what] = awardRow(i, 26);
        text(ctx, event.toUpperCase(), LEFT, 148 + i * 74, 45, INK, 'left', ROOM - 260);
        text(ctx, what.toUpperCase(), MAIN_W - LEFT, 148 + i * 74, 45, INK, 'right', 250);
      });
      return;
    }
    const { what, event, by, project: won } = AWARDS[award];
    head(ctx, 'ACHIEVEMENT', `${award + 1}/${AWARDS.length}`, INK);
    text(ctx, what.toUpperCase(), LEFT, 154, 96, INK, 'left', ROOM);
    const y = paragraph(ctx, event, LEFT, 246, 58, INK, ROOM, 2);
    paragraph(ctx, by, LEFT, y + 6, 42, INK, ROOM, 1);
    text(ctx, `WITH ${won.toUpperCase()}`, LEFT, MAIN_H - 50, 42, INK, 'left', ROOM - 200);
    read(ctx, INK, PAPER);
  } else if (card === 'project') {
    const [paper, ink] = cardOf(project, PROJECTS.length);
    wipe(ctx, MAIN_W, MAIN_H, paper === PAPER ? SHEET : paper);
    const { name, note } = ENTRIES.projects[project];
    head(ctx, 'PROJECT', `${project + 1}/${PROJECTS.length}`, ink);
    text(ctx, name, LEFT, 158, 108, ink, 'left', ROOM, SIGN);
    paragraph(ctx, note, LEFT, 256, 56, ink, ROOM, 3);
    read(ctx, ink, paper);
  } else if (card === 'career') {
    wipe(ctx, MAIN_W, MAIN_H, field());
    const { section, name, note } = CAREER[career];
    head(ctx, labelOf(section), `${career + 1}/${CAREER.length}`, PAPER);
    const y = paragraph(ctx, name, LEFT, 146, 68, PAPER, ROOM, 2);
    paragraph(ctx, note, LEFT, y + 14, 46, mint(), ROOM, 3);
    read(ctx);
  } else {
    wipe(ctx, MAIN_W, MAIN_H, field());
    const before = SKILLS.slice(0, group).reduce((sum, g) => sum + g.skills.length, 0);
    head(ctx, 'SKILLS', `${group + 1}/${SKILLS.length}`, PAPER);
    text(ctx, ENTRIES.skills[group].name, LEFT, 136, 60, PAPER, 'left', ROOM);
    SKILLS[group].skills.slice(0, 5).forEach((_, i) => {
      ctx.fillStyle = SUN;
      ctx.fillRect(LEFT, 197 + i * 66, 16, 16);
      text(ctx, skillName(before + i), LEFT + 40, 206 + i * 66, 48, mint(), 'left', ROOM - 40);
    });
  }
}

/** Map scales, metres from the aircraft to the top edge. */
const RANGES = [100, 300, 800] as const;
/** Nearer the pad than this, a map says less than the deck seen from above. */
const HOVER_WITHIN = 60; // m

/** The map on the way there, the deck from above once it is close. A range picked by hand keeps the map. */
export function drawNav(ctx: Ctx): void {
  // Both were drawn for a small screen, and are only made larger.
  ctx.setTransform(MAIN_W / W, 0, 0, MAIN_H / H, 0, 0);
  if (rangeToPad() < HOVER_WITHIN && choice('range') === 'AUTO') drawHover(ctx);
  else drawMap(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawMap(ctx: Ctx): void {
  wipe(ctx);
  const distance = rangeToPad();
  const set = parseInt(choice('range'), 10) || 0;
  const range = set || (RANGES.find((r) => distance < r * 0.95) ?? RANGES[RANGES.length - 1]);
  /** How far the world is turned on the screen, and with it the aircraft. */
  const turn = choice('mapTop') === 'NORTH' ? 0 : flight.heading;
  const [cx, cy] = [W / 2, H * 0.74];
  const k = (H * 0.68) / range;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.save();
  // World to screen: X runs to the pilot's left, so the map is mirrored as well as turned.
  ctx.translate(cx, cy);
  ctx.rotate(turn);
  ctx.scale(-k, -k);
  ctx.translate(-flight.pos.x, -flight.pos.z);
  const far = range * 2.2;
  const near = (v: number) => flight.pos.z + v;
  ctx.fillStyle = '#17181b';
  ctx.fillRect(flight.pos.x - far, near(-far), far * 2, far * 2);
  ctx.fillStyle = HOURS.day.side;
  ctx.fillRect(-RIVER_HALF, near(-far), RIVER_HALF * 2, far * 2);
  ctx.strokeStyle = '#3c3f45';
  for (const side of [-1, 1]) {
    for (let c = 0; c < 8; c++) {
      ctx.lineWidth = c === 0 ? 14 : 8;
      const x = side * (QUAY + c * AVENUE);
      if (Math.abs(x - flight.pos.x) > far) continue;
      ctx.beginPath();
      ctx.moveTo(x, near(-far));
      ctx.lineTo(x, near(far));
      ctx.stroke();
    }
    ctx.lineWidth = 7;
    for (let z = Math.ceil(near(-far) / STREET) * STREET; z < near(far); z += STREET) {
      ctx.beginPath();
      ctx.moveTo(side * QUAY, z);
      ctx.lineTo(side * 900, z);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#8f9197';
  ctx.lineWidth = 12;
  for (const z of BRIDGES) {
    ctx.beginPath();
    ctx.moveTo(-QUAY, z);
    ctx.lineTo(QUAY, z);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c2f34';
  for (const mid of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(0, mid, ISLAND.half, ISLAND.half + ISLAND.reach, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  /** Where on the screen a point of the city is. */
  const at = ({ x, z }: Pad): [number, number] => {
    const [dx, dz] = [(x - flight.pos.x) * k, (z - flight.pos.z) * k];
    return [cx - dx * Math.cos(turn) + dz * Math.sin(turn), cy - dx * Math.sin(turn) - dz * Math.cos(turn)];
  };
  // All four, by name: this is the map of the portfolio.
  PADS.forEach((p, i) => {
    const [x, y] = at(p);
    ctx.fillStyle = ctx.strokeStyle = p === bound() ? SUN : PAPER;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(DECK_RADIUS * k, 11), 0, Math.PI * 2);
    ctx.fill();
    if (p !== bound() || distance > 20) text(ctx, sectionAt(i).label, Math.min(Math.max(x, 104), W - 104), y - 30, 30, p === bound() ? SUN : PAPER, 'center', 200);
  });
  const [px, py] = at(bound());
  ctx.strokeStyle = distance <= DECK_RADIUS ? PAPER : SUN;
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 9]);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 2;
  for (const f of [0.5, 1]) {
    ctx.beginPath();
    ctx.arc(cx, cy, range * k * f, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(turn - flight.heading);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(17, 20);
  ctx.lineTo(0, 10);
  ctx.lineTo(-17, 20);
  ctx.fill();
  ctx.restore();
  text(ctx, `${Math.round(distance / 10) * 10} M`, W - 16, 30, 42, SUN, 'right');
  text(ctx, 'TO GO', W - 16, 66, 26, GREY, 'right');
  text(ctx, speed(), 16, H - 62, 42, mint());
  text(ctx, choice('speedUnit'), 16, H - 24, 26, GREY);
  text(ctx, height(flight.pos.y), W - 16, H - 62, 42, mint(), 'right');
  text(ctx, `${choice('heightUnit')} UP`, W - 16, H - 24, 26, GREY, 'right');
}

/** The deck from straight above with the aircraft fixed in the middle: how you put it down. */
function drawHover(ctx: Ctx): void {
  wipe(ctx);
  const [cx, cy] = [W / 2 - 74, H / 2];
  const distance = rangeToPad();
  const reach = distance > 60 ? 120 : distance > 22 ? 50 : 20; // m to the edge
  const k = (H / 2 - 10) / reach;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, H / 2 - 8, 0, Math.PI * 2);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();
  const [ahead, right] = toAircraft(bound().x, bound().z);
  const over = distance <= DECK_RADIUS;
  ctx.translate(cx + right * k, cy - ahead * k);
  ctx.rotate(flight.heading);
  ctx.fillStyle = over ? '#3a3c41' : '#1d1f23';
  ctx.strokeStyle = over ? PAPER : SUN;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, DECK_RADIUS * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = Math.max(2, 0.6 * k);
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(s * 1.35 * k, -2 * k);
    ctx.lineTo(s * 1.35 * k, 2 * k);
  }
  ctx.moveTo(-1.35 * k, 0);
  ctx.lineTo(1.35 * k, 0);
  ctx.stroke();
  ctx.restore();
  // Which way it is sliding, and how fast.
  const sin = Math.sin(flight.heading);
  const cos = Math.cos(flight.heading);
  const [vx, vz] = [(flight.pos.x - flight.prevPos.x) * 60, (flight.pos.z - flight.prevPos.z) * 60];
  const v = [vx * sin + vz * cos, -vx * cos + vz * sin];
  ctx.strokeStyle = SUN;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.max(-150, Math.min(150, v[1] * 18)), cy - Math.max(-150, Math.min(150, v[0] * 18)));
  ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 12, cy, 24, 0);
  ctx.strokeRect(cx, cy - 12, 0, 24);
  const above = Math.max(0, flight.pos.y - groundHeight(flight.pos.x, flight.pos.z));
  text(ctx, height(above), W - 14, 44, 64, above < 4 ? SUN : PAPER, 'right');
  text(ctx, `${choice('heightUnit')} UP`, W - 14, 90, 28, GREY, 'right');
  text(ctx, groundDrift(flight).toFixed(1), W - 14, 164, 54, groundDrift(flight) > 1 ? SUN : PAPER, 'right');
  text(ctx, 'M/S ASIDE', W - 14, 204, 26, GREY, 'right', 150);
  const fpm = -flight.vs * MS_TO_FPM;
  text(ctx, Math.max(fpm, 0).toFixed(0), W - 14, 278, 54, fpm > 450 ? RED : fpm > 250 ? SUN : PAPER, 'right');
  text(ctx, 'FT/MIN DOWN', W - 14, 318, 26, GREY, 'right', 150);
}

export function drawComputer(ctx: Ctx): void {
  wipe(ctx);
  const { page, scratch, answer, sought, found } = useCockpit.getState();
  const pages = Object.keys(CDU_PAGES);
  const lines = cduLines(page);
  heading(ctx, page === 'find' && sought ? `"${sought.toUpperCase()}"` : CDU_PAGES[page].title, `${pages.indexOf(page) + 1}/${pages.length}`);
  const row = (i: number) => 78 + (i % 6) * 38;
  const room = lines.length > 6 ? W / 2 - 18 : W - 24;
  lines.forEach((l, i) => {
    if (!l) return;
    const on = l.act !== undefined && 'set' in l.act && chosen(l.act.set) === l.act.to;
    text(ctx, i < 6 ? `<${l.text}` : `${l.text}>`, i < 6 ? 12 : W - 12, row(i), 25, on ? PAPER : PAPER, i < 6 ? 'left' : 'right', room);
  });
  if (page === 'find' && found.length === 0) {
    text(ctx, sought ? 'NOTHING WITH THAT IN IT' : 'TYPE A WORD ON THE KEYS', W / 2, 150, 28, mint(), 'center');
    text(ctx, sought ? 'TRY ANOTHER WORD' : 'THEN PRESS EXEC', W / 2, 196, 28, GREY, 'center');
  }
  const facts: readonly [string, string][] = page !== 'data' ? [] : [
    ['TO PAD', `${rangeToPad().toFixed(0)} M`], ['HEIGHT', `${height(flight.pos.y)} ${choice('heightUnit')}`], ['SPEED', `${speed()} ${choice('speedUnit')}`],
    ['CLIMB', `${(flight.vs * MS_TO_FPM).toFixed(0)} FPM`], ['ROTOR', `${rotorPercent().toFixed(0)} %`], ['WIND', `${Math.abs(windAt(flight.pos.y) * MS_TO_KT).toFixed(1)} KT`],
  ];
  facts.forEach(([name, value], i) => {
    text(ctx, name, 12, row(i), 25, GREY);
    text(ctx, value, W - 12, row(i), 25, mint(), 'right');
  });
  ctx.fillStyle = LINE;
  ctx.fillRect(12, H - 52, W - 24, 2);
  text(ctx, answer || `[${scratch.padEnd(18, '_')}]`, 12, H - 25, 28, answer ? SUN : mint(), 'left', W - 24);
}

/** Lit when its test is true. Red wants doing something about; the rest just say so. */
function warnings(): [string, string, boolean][] {
  const { auto, hold } = useCockpit.getState();
  const flying = useGame.getState().phase === 'flying' && !flight.onGround;
  return [
    ['SINK RATE', RED, flying && !auto && flight.vs * MS_TO_FPM < -900],
    ['TOO LOW', RED, flying && !auto && flight.distToPad > 40 && flight.pos.y - groundHeight(flight.pos.x, flight.pos.z) < 12],
    ['AUTOPILOT', SHEET, auto],
    ['HOLD', SUN, hold],
    ['ON DECK', SHEET, flight.onGround && rangeToPad() <= DECK_RADIUS],
    ['NIGHT VIS', SHEET, switches.nightVision.value > 0],
  ];
}

/**
 * The strip along the top of the panel. Its upper row is the way round the portfolio: one
 * lamp for each section, lit once it has been read, and clicking one opens it.
 */
export function drawWarnings(ctx: Ctx): void {
  wipe(ctx, STRIP_W, STRIP_H);
  const { read: opened } = useLogbook.getState();
  const { section } = useGame.getState();
  const h = STRIP_H / 2;
  const lamp = (i: number, of: number, row: number, name: string, face: string, ink: string) => {
    const w = STRIP_W / of;
    ctx.fillStyle = face;
    ctx.fillRect(i * w + 4, row * h + 3, w - 8, h - 6);
    text(ctx, name, (i + 0.5) * w, (row + 0.5) * h + 2, 38, ink, 'center', w - 20);
    return w;
  };
  SECTIONS.forEach((s, i) => {
    const w = lamp(i, SECTIONS.length, 0, s.label, opened[i] ? SHEET : SLATE, opened[i] ? INK : PAPER);
    if (s.id !== section) return;
    ctx.strokeStyle = SUN;
    ctx.lineWidth = 5;
    ctx.strokeRect(i * w + 6, 5, w - 12, h - 10);
  });
  const lamps = warnings();
  lamps.forEach(([name, color, on], i) => lamp(i, lamps.length, 1, name, on ? color : '#141518', on ? INK : '#55575c'));
}

/**
 * The main display: the section it is turned to, short, in type big enough to read from the
 * seat. The whole of it is a page laid over this screen when somebody goes in: `ui/Page.tsx`.
 */
export function drawMain(ctx: Ctx, world: GlobalLogbook | null): void {
  const { phase, pad, onPad, lastGrade, section, item } = useGame.getState();
  wipe(ctx, MAIN_W, MAIN_H, field());
  if (phase === 'boot') return;
  const list = ENTRIES[section];
  head(ctx, labelOf(section), list.length > 1 && section !== 'contact' ? `${item + 1}/${list.length}` : clockFace(), PAPER);

  if (section === 'contact') {
    CONTACT.slice(0, 4).forEach((c, i) => {
      text(ctx, c.label, LEFT, 118 + i * 104, 36, SOFT);
      text(ctx, written(c.value, '-'), LEFT, 164 + i * 104, 48, PAPER, 'left', ROOM);
    });
  } else if (section === 'awards') {
    const { what, event, by } = AWARDS[item];
    text(ctx, what.toUpperCase(), LEFT, 146, 88, SUN, 'left', ROOM);
    const y = paragraph(ctx, event, LEFT, 234, 60, PAPER, ROOM, 2);
    paragraph(ctx, by, LEFT, y + 8, 44, mint(), ROOM, 1);
  } else {
    const { name, note } = list[item];
    const y = paragraph(ctx, name.toUpperCase(), LEFT, 142, 80, PAPER, ROOM, 2) + 8;
    paragraph(ctx, note, LEFT, y, 52, mint(), ROOM, 4 - Math.round((y - 142) / 102));
    if (section === 'about') text(ctx, AWARDS_LINE.toUpperCase(), LEFT, 398, 54, SUN, 'left', ROOM);
  }

  // Along the bottom: where the aircraft is, and that there is more behind the glass.
  ctx.fillStyle = 'rgb(0 0 0 / 28%)';
  ctx.fillRect(0, MAIN_H - 100, MAIN_W, 100);
  const best = useLogbook.getState().best[pad];
  const where =
    phase === 'flying' || !onPad ? `${sectionAt(pad).label} ${Math.round(rangeToPad() / 10) * 10} M`
    : lastGrade ? `LANDING ${lastGrade.score}, BEST ${best ?? lastGrade.score}${world ? `, ALL ${world.best}` : ''}`
    : `AT ${sectionAt(pad).label}`;
  text(ctx, where, LEFT, MAIN_H - 48, 42, SOFT, 'left', 500);
  read(ctx);
}

/** Five round faces side by side, drawn once: what moves is the needle, and a shader draws that. */
export const GAUGE = 256; // px
export const GAUGES: readonly { name: string; unit: string; marks: readonly string[]; read: () => number }[] = [
  { name: 'SPEED', unit: 'KT', marks: ['0', '20', '40', '60', '80', '100', '120'], read: () => Math.abs(flight.speed * MS_TO_KT) / 120 },
  { name: 'HEIGHT', unit: 'FT x100', marks: ['0', '2', '4', '6', '8', '10'], read: () => (flight.pos.y * M_TO_FT) / 1000 },
  // The third is a ball and not a needle: `Displays.tsx` turns it.
  { name: '', unit: '', marks: [], read: () => 0 },
  { name: 'CLIMB', unit: 'FPM x100', marks: ['-12', '-8', '-4', '0', '4', '8', '12'], read: () => 0.5 + (flight.vs * MS_TO_FPM) / 2400 },
  { name: 'WIND', unit: 'KT', marks: ['R', '4', '2', '0', '2', '4', 'L'], read: () => 0.5 - (windAt(flight.pos.y) * MS_TO_KT) / 12 },
];
export const SWEEP = 270 / DEG; // rad, centred on straight up

export function drawGauges(ctx: Ctx): void {
  GAUGES.forEach(({ name, unit, marks }, i) => {
    ctx.save();
    ctx.translate((i + 0.5) * GAUGE, GAUGE / 2);
    const face = ctx.createRadialGradient(0, -30, 10, 0, 0, GAUGE / 2);
    face.addColorStop(0, '#1a1b1e');
    face.addColorStop(1, '#070708');
    ctx.fillStyle = face;
    ctx.fillRect(-GAUGE / 2, -GAUGE / 2, GAUGE, GAUGE);
    const minor = marks.length ? (marks.length - 1) * 4 : -1;
    for (let m = 0; m <= minor; m++) {
      const a = (m / minor - 0.5) * SWEEP;
      const major = m % 4 === 0;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = major ? PAPER : GREY;
      ctx.fillRect(major ? -2 : -1, -116, major ? 4 : 2, major ? 20 : 11);
      ctx.restore();
      if (major) text(ctx, marks[m / 4], Math.sin(a) * 78, -Math.cos(a) * 78, 23, PAPER, 'center');
    }
    text(ctx, name, 0, 48, 20, PAPER, 'center');
    text(ctx, unit, 0, 74, 14, GREY, 'center');
    ctx.restore();
  });
}
