import { CDU_PAGES, type Choice } from '../content/cockpit';
import { CONTACT, PROFILE, PROJECTS, SECTIONS, SKILLS } from '../content/portfolio';
import { cardOf, HOURS, INK, PAPER, SLATE, SUN } from '../palette';
import { windAt } from '../sim/conditions';
import { groundDrift } from '../sim/flightModel';
import { DECK_RADIUS, distanceTo, PADS, type Pad } from '../sim/pad';
import { groundHeight, ISLAND, ISLANDS, RIVER_HALF } from '../sim/site';
import { flight } from '../sim/state';
import type { GlobalLogbook } from '../store/globalLogbook';
import { CAREER, ENTRIES, labelOf, sectionAt, skillName, written } from '../store/library';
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
export const W = 512; // px, every screen but two
export const H = 358; // px
export const MAIN_W = 768; // px
export const MAIN_H = 544; // px
export const WARN_W = 1024; // px
export const WARN_H = 152; // px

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
/** deg, clockwise. The sim's own heading grows to the left. */
const bearingOf = (rad: number): number => ((-rad * DEG) % 360 + 360) % 360;
const compass = (): number => bearingOf(flight.heading);
/** The one it is at, or on its way to. */
const bound = (): Pad => PADS[useGame.getState().pad];
const rangeToPad = (): number => distanceTo(bound(), flight.pos.x, flight.pos.z);
/** Into the aircraft's own axes: ahead, and to the pilot's right. */
function toAircraft(x: number, z: number): [number, number] {
  const [dx, dz] = [x - flight.pos.x, z - flight.pos.z];
  const [sin, cos] = [Math.sin(flight.heading), Math.cos(flight.heading)];
  return [dx * sin + dz * cos, -dx * cos + dz * sin];
}

export function drawFlight(ctx: Ctx): void {
  const [cx, cy] = [W / 2, H / 2];
  const perDeg = 7.2; // px
  ctx.save();
  ctx.translate(cx, cy);
  // Positive roll is right side down, so the world outside turns the other way.
  ctx.rotate(-flight.roll);
  ctx.translate(0, flight.pitch * DEG * perDeg);
  const sky = ctx.createLinearGradient(0, -260, 0, 0);
  sky.addColorStop(0, HOURS.day.side);
  sky.addColorStop(1, HOURS.day.middle);
  ctx.fillStyle = sky;
  ctx.fillRect(-W, -H * 2, W * 2, H * 2);
  const land = ctx.createLinearGradient(0, 0, 0, 260);
  land.addColorStop(0, '#4a4742');
  land.addColorStop(1, '#17171a');
  ctx.fillStyle = land;
  ctx.fillRect(-W, 0, W * 2, H * 2);
  ctx.fillStyle = PAPER;
  ctx.fillRect(-W, -1.5, W * 2, 3);
  for (let d = -30; d <= 30; d += 5) {
    if (d === 0) continue;
    const half = d % 10 ? 26 : 52;
    ctx.fillRect(-half, -d * perDeg - 1, half * 2, 2);
    if (d % 10 === 0) text(ctx, String(Math.abs(d)), half + 8, -d * perDeg, 15, PAPER);
  }
  ctx.restore();

  // Bank scale.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2;
  for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) {
    const s = Math.sin(a / DEG);
    const c = -Math.cos(a / DEG);
    const long = a % 30 === 0 ? 16 : 9;
    ctx.beginPath();
    ctx.moveTo(s * 140, c * 140);
    ctx.lineTo(s * (140 + long), c * (140 + long));
    ctx.stroke();
  }
  ctx.rotate(-flight.roll);
  ctx.fillStyle = SUN;
  ctx.beginPath();
  ctx.moveTo(0, -138);
  ctx.lineTo(9, -122);
  ctx.lineTo(-9, -122);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = SUN;
  ctx.fillRect(cx - 78, cy - 3, 48, 6);
  ctx.fillRect(cx + 30, cy - 3, 48, 6);
  ctx.fillRect(cx - 4, cy - 4, 8, 8);

  // Tapes: numbers slide past a fixed window.
  const tape = (x: number, wide: number, value: number, step: number, px: number, side: 1 | -1) => {
    ctx.fillStyle = 'rgb(2 6 8 / 72%)';
    ctx.fillRect(x, 0, wide, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, wide, H);
    ctx.clip();
    const first = Math.floor((value - 200 / px) / step) * step;
    for (let v = first; v < value + 200 / px; v += step) {
      const y = cy + (value - v) * px;
      ctx.fillStyle = GREY;
      ctx.fillRect(side > 0 ? x + wide - 12 : x, y - 1, 12, 2);
      if (v >= 0) text(ctx, String(v), side > 0 ? x + wide - 18 : x + 18, y, 19, GREY, side > 0 ? 'right' : 'left');
    }
    ctx.restore();
    ctx.fillStyle = '#000';
    ctx.fillRect(x, cy - 20, wide, 40);
    ctx.strokeStyle = PAPER;
    ctx.strokeRect(x + 1, cy - 20, wide - 2, 40);
  };
  const [speedUnit, heightUnit] = [choice('speedUnit'), choice('heightUnit')];
  tape(0, 84, Math.max(Number(speed()), 0), 10, 4, 1);
  text(ctx, speed(), 74, cy + 1, 30, PAPER, 'right');
  tape(W - 96, 96, Number(height(flight.pos.y)), heightUnit === 'FT' ? 50 : 20, heightUnit === 'FT' ? 0.9 : 2.2, -1);
  text(ctx, height(flight.pos.y), W - 10, cy + 1, 28, PAPER, 'right');
  text(ctx, speedUnit, 42, 16, 16, mint(), 'center');
  text(ctx, heightUnit, W - 48, 16, 16, mint(), 'center');

  // Climb, as a bar beside the height.
  const climb = Math.max(-1, Math.min(1, (flight.vs * MS_TO_FPM) / 1200));
  ctx.fillStyle = Math.abs(climb) > 0.75 && climb < 0 ? SUN : PAPER;
  ctx.fillRect(W - 106, cy, 7, -climb * 130);

  ctx.fillStyle = 'rgb(2 6 8 / 72%)';
  ctx.fillRect(cx - 40, H - 32, 80, 32);
  text(ctx, compass().toFixed(0).padStart(3, '0'), cx, H - 15, 24, PAPER, 'center');
}

/** Rotor speed as a percentage of what it flies at. */
const rotorPercent = (): number => flight.rotor * 100;

/** One group of skills. The keys under it are the groups. */
export function drawSkills(ctx: Ctx): void {
  wipe(ctx, W, H, field());
  const { group } = useCockpit.getState();
  const before = SKILLS.slice(0, group).reduce((sum, g) => sum + g.skills.length, 0);
  heading(ctx, 'SKILLS', `${group + 1}/${SKILLS.length}`);
  text(ctx, ENTRIES.skills[group].name.toUpperCase(), 18, 96, 40, PAPER, 'left', W - 36);
  SKILLS[group].skills.slice(0, 5).forEach((_, i) => {
    ctx.fillStyle = mint();
    ctx.fillRect(18, 143 + i * 42, 10, 10);
    text(ctx, skillName(before + i).toUpperCase(), 42, 149 + i * 42, 32, mint(), 'left', W - 60);
  });
}

/** One project, short. Its key again, or a click, goes in to read the rest. */
export function drawProject(ctx: Ctx): void {
  const { project } = useCockpit.getState();
  const [paper, ink] = cardOf(project, PROJECTS.length);
  wipe(ctx, W, H, paper === PAPER ? SHEET : paper);
  const entry = ENTRIES.projects[project];
  heading(ctx, 'PROJECT', `${written(PROJECTS[project].year)}  ${project + 1}/${PROJECTS.length}`.trim(), ink);
  const y = paragraph(ctx, entry.name.toUpperCase(), 18, 100, 46, ink, W - 36, 2);
  paragraph(ctx, entry.note, 18, y + 14, 28, ink, W - 36, 3);
  pill(ctx, 'READ', W - 18, H - 32, 22, ink, paper);
}

/** Jobs and studies, one at a time. */
export function drawCareer(ctx: Ctx): void {
  wipe(ctx, W, H, field());
  const { career } = useCockpit.getState();
  const entry = CAREER[career];
  heading(ctx, labelOf(entry.section), `${career + 1}/${CAREER.length}`);
  const y = paragraph(ctx, entry.name.toUpperCase(), 18, 100, 46, PAPER, W - 36, 2);
  paragraph(ctx, entry.note, 18, y + 14, 28, mint(), W - 36, 2);
  pill(ctx, 'READ', W - 18, H - 32, 22);
}

/** Map scales, metres from the aircraft to the top edge. */
const RANGES = [100, 300, 800] as const;
/** Nearer the pad than this, a map says less than the deck seen from above. */
const HOVER_WITHIN = 60; // m

/** The map on the way there, the deck from above once it is close. A range picked by hand keeps the map. */
export const drawNav = (ctx: Ctx): void => (rangeToPad() < HOVER_WITHIN && choice('range') === 'AUTO' ? drawHover(ctx) : drawMap(ctx));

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
    ctx.arc(x, y, Math.max(DECK_RADIUS * k, 8), 0, Math.PI * 2);
    ctx.fill();
    if (p !== bound() || distance > 20) text(ctx, sectionAt(i).label, Math.min(Math.max(x, 60), W - 60), y - 22, 21, PAPER, 'center');
  });
  const [px, py] = at(bound());
  ctx.strokeStyle = distance <= DECK_RADIUS ? PAPER : SUN;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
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
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 13);
  ctx.lineTo(0, 6);
  ctx.lineTo(-11, 13);
  ctx.fill();
  ctx.restore();
  text(ctx, `${range} M`, 14, 24, 24, mint());
  text(ctx, set ? '' : 'AUTO', 14, 52, 18, GREY);
  text(ctx, `${sectionAt(useGame.getState().pad).label}  ${distance.toFixed(0)} M`, W - 14, 24, 24, SUN, 'right');
}

export function drawCompass(ctx: Ctx): void {
  wipe(ctx);
  const [cx, cy, r] = [W / 2, H / 2 + 12, 148];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.heading);
  ctx.strokeStyle = PAPER;
  for (let a = 0; a < 360; a += 5) {
    ctx.save();
    ctx.rotate(a / DEG);
    ctx.lineWidth = a % 30 ? 1.5 : 3;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, -r + (a % 10 ? 8 : 15));
    ctx.stroke();
    if (a % 30 === 0) text(ctx, ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'][a / 30], 0, -r + 32, 24, a % 90 ? PAPER : SUN, 'center');
    ctx.restore();
  }
  ctx.restore();
  // The needle finds the pad, wherever it is.
  const [ahead, right] = toAircraft(bound().x, bound().z);
  const bearing = Math.atan2(right, ahead);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bearing);
  ctx.strokeStyle = ctx.fillStyle = SUN;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 86);
  ctx.lineTo(0, -80);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.lineTo(13, -74);
  ctx.lineTo(-13, -74);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PAPER;
  ctx.fillRect(cx - 3, cy - 20, 6, 44);
  ctx.fillRect(cx - 20, cy - 4, 40, 6);
  ctx.fillRect(cx - 9, cy + 18, 18, 5);
  text(ctx, compass().toFixed(0).padStart(3, '0'), 14, 28, 34, PAPER);
  text(ctx, 'HEADING', 14, 58, 17, GREY);
  text(ctx, bearingOf(flight.heading - bearing).toFixed(0).padStart(3, '0'), W - 14, 28, 34, SUN, 'right');
  text(ctx, 'TO PAD', W - 14, 58, 17, GREY, 'right');
  text(ctx, speed(), 14, H - 46, 34, mint());
  text(ctx, choice('speedUnit'), 14, H - 16, 17, GREY);
  text(ctx, rangeToPad().toFixed(0), W - 14, H - 46, 34, mint(), 'right');
  text(ctx, 'M AWAY', W - 14, H - 16, 17, GREY, 'right');
}

/** The deck from straight above with the aircraft fixed in the middle: how you put it down. */
function drawHover(ctx: Ctx): void {
  wipe(ctx);
  const [cx, cy] = [W / 2 - 60, H / 2];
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
  text(ctx, height(above), W - 14, 56, 60, above < 4 ? SUN : PAPER, 'right');
  text(ctx, `${choice('heightUnit')} UP`, W - 14, 98, 20, GREY, 'right');
  text(ctx, groundDrift(flight).toFixed(1), W - 14, 170, 46, groundDrift(flight) > 1 ? SUN : PAPER, 'right');
  text(ctx, 'M/S DRIFT', W - 14, 204, 20, GREY, 'right');
  const fpm = -flight.vs * MS_TO_FPM;
  text(ctx, Math.max(fpm, 0).toFixed(0), W - 14, 276, 46, fpm > 450 ? RED : fpm > 250 ? SUN : PAPER, 'right');
  text(ctx, 'FPM DOWN', W - 14, 310, 20, GREY, 'right');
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
  wipe(ctx, WARN_W, WARN_H);
  const { read } = useLogbook.getState();
  const { section } = useGame.getState();
  const h = WARN_H / 2;
  const lamp = (i: number, of: number, row: number, name: string, face: string, ink: string) => {
    const w = WARN_W / of;
    ctx.fillStyle = face;
    ctx.fillRect(i * w + 4, row * h + 4, w - 8, h - 8);
    text(ctx, name, (i + 0.5) * w, (row + 0.5) * h + 1, of > 6 ? 24 : 27, ink, 'center', w - 16);
  };
  SECTIONS.forEach((s, i) => {
    const w = WARN_W / SECTIONS.length;
    lamp(i, SECTIONS.length, 0, s.label, read[i] ? SHEET : SLATE, read[i] ? INK : PAPER);
    if (s.id !== section) return;
    ctx.strokeStyle = SUN;
    ctx.lineWidth = 5;
    ctx.strokeRect(i * w + 5, 5, w - 10, h - 10);
  });
  warnings().forEach(([name, color, on], i, all) => lamp(i, all.length, 1, name, on ? color : '#141518', on ? INK : '#55575c'));
}

/**
 * The main display: the section it is turned to, short, in type big enough to read from the
 * seat. The whole of it is a page laid over this screen when somebody goes in: `ui/Page.tsx`.
 */
export function drawMain(ctx: Ctx, world: GlobalLogbook | null): void {
  const { phase, pad, onPad, lastGrade, section, item } = useGame.getState();
  const [left, room] = [36, MAIN_W - 72];
  wipe(ctx, MAIN_W, MAIN_H, field());
  if (phase === 'boot') return;
  const list = ENTRIES[section];
  text(ctx, labelOf(section), left, 48, 46, PAPER);
  text(ctx, list.length > 1 && section !== 'contact' ? `${item + 1}/${list.length}` : clockFace(), MAIN_W - left, 48, 34, SOFT, 'right');
  ctx.fillStyle = RULE;
  ctx.fillRect(left, 86, room, 3);

  if (section === 'contact') {
    CONTACT.slice(0, 5).forEach((c, i) => {
      text(ctx, c.label, left, 140 + i * 70, 30, SOFT);
      text(ctx, written(c.value, '-'), left + 210, 140 + i * 70, 38, PAPER, 'left', room - 210);
    });
  } else {
    const { name, note } = list[item];
    let y = paragraph(ctx, name.toUpperCase(), left, 146, 72, PAPER, room, 2) + 6;
    y = paragraph(ctx, note, left, y, 38, mint(), room, section === 'about' ? 1 : 4) + 10;
    if (section === 'about') paragraph(ctx, written(PROFILE.summary), left, y, 32, SOFT, room, 4);
  }

  // Along the bottom: where the aircraft is, and that there is more behind the glass.
  ctx.fillStyle = 'rgb(0 0 0 / 28%)';
  ctx.fillRect(0, MAIN_H - 66, MAIN_W, 66);
  const best = useLogbook.getState().best[pad];
  const where =
    phase === 'flying' || !onPad ? `${useCockpit.getState().auto ? 'FLYING TO ' : ''}${sectionAt(pad).label}, ${Math.round(rangeToPad() / 10) * 10} M`
    : lastGrade ? `LANDING ${lastGrade.score}, BEST ${best ?? lastGrade.score}${world ? `, ALL PILOTS ${world.best}` : ''}`
    : `STANDING AT ${sectionAt(pad).label}`;
  text(ctx, where, left, MAIN_H - 32, 28, SOFT, 'left', 500);
  pill(ctx, 'READ', MAIN_W - left, MAIN_H - 33, 24);
}

/** Five round faces side by side, drawn once: what moves is the needle, and a shader draws that. */
export const GAUGE = 256; // px
export const GAUGES: readonly { name: string; unit: string; marks: readonly string[]; read: () => number }[] = [
  { name: 'SPEED', unit: 'KT', marks: ['0', '20', '40', '60', '80', '100', '120'], read: () => Math.abs(flight.speed * MS_TO_KT) / 120 },
  { name: 'HEIGHT', unit: 'FT x100', marks: ['0', '2', '4', '6', '8', '10'], read: () => (flight.pos.y * M_TO_FT) / 1000 },
  { name: 'CLIMB', unit: 'FPM x100', marks: ['-12', '-8', '-4', '0', '4', '8', '12'], read: () => 0.5 + (flight.vs * MS_TO_FPM) / 2400 },
  { name: 'ROTOR', unit: '%', marks: ['0', '20', '40', '60', '80', '100'], read: () => rotorPercent() / 100 },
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
    const minor = (marks.length - 1) * 4;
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
