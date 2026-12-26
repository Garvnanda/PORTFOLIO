import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Vector3, type Color } from 'three';
import { AWARDS, EDUCATION, EXPERIENCE, PLACES, PROFILE, PROJECTS, SKILLS, WON, type SectionId } from '../content/portfolio';
import { setLine } from '../letters';
import { awardRow, ENTRIES, written } from '../store/library';
import { HALL } from './city';
import { outlines } from './lettering';
import { hex, MeshBuilder } from './meshKit';
import { lit } from './surface';

/**
 * What there is to land for: at each pad a small terminal, with a split-flap board across its
 * front like the ones that used to hang in every airport. The board lists what is kept there,
 * one thing to a row, and the name of the place stands on the roof in letters.
 *
 * One building, four times. Its own space: the middle of the pad on the ground is the origin,
 * +X is to the right of whoever stands on the pad looking at it, and it is ahead, along -Z.
 */

// --- What the board says --------------------------------------------------

export const COLUMNS = 26;
export const ROWS = 6;

export interface Row {
  readonly text: string;
  /** From this column on, and up to that one, paler: what goes with the rest of the row. */
  readonly less: readonly [number, number];
  readonly open: { readonly section: SectionId; readonly item: number } | null;
  /** In yellow: there is one such row in the city. */
  readonly gold?: boolean;
}
type Open = Row['open'];

const cut = (value: string, room: number): string => (value.length <= room ? value : `${value.slice(0, Math.max(room - 2, 0)).trimEnd()}..`);
/** One thing at each end of the row. The right end stays whole, but of dates that leave no room for the left one, only the last year. */
function ends(left: string, right: string, open: Open, lessLeft = 0): Row {
  const tight = left.length + 1 + right.length > COLUMNS;
  const end = cut(((tight && right.match(/\d{4}/g)?.at(-1)) || right).toUpperCase(), COLUMNS - 8);
  const start = cut(left.toUpperCase(), COLUMNS - (end ? end.length + 1 : 0));
  return { text: start.padEnd(COLUMNS - end.length) + end, less: lessLeft ? [0, lessLeft] : [COLUMNS - end.length, COLUMNS], open };
}

/** Broken between words into at most so many rows. Of what is too long, as many clauses as fit: a board does not stop in the middle of a word. */
export function wrap(value: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of value.toUpperCase().split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= COLUMNS) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(cut(word, COLUMNS));
  }
  const shorter = lines.length > most && value.match(/^(.+)(?:[,;:.] | and ).+$/is)?.[1];
  if (shorter) return wrap(shorter, most);
  if (lines.length > most) lines[most - 1] = cut(`${lines[most - 1]} ${lines[most]}`, COLUMNS);
  return lines.slice(0, most);
}

function about(): Row[] {
  const open: Open = { section: 'about', item: 0 };
  const line = (text: string, paler: boolean): Row => ({ text, less: paler ? [0, COLUMNS] : [0, 0], open });
  const [{ name, note }] = ENTRIES.about;
  const rows = [...wrap(name, 2).map((t) => line(t, false)), ...wrap(note, 2).map((t) => line(t, true))];
  // Whole ones only, and of the first group, which is the one it is about.
  const skills = (SKILLS[0]?.skills ?? []).map((s) => written(s)).filter(Boolean)
    .reduce((all, s) => (all.length + 1 + s.length > COLUMNS - 7 ? all : `${all} ${s}`.trim()), '');
  const left = ROWS - rows.length - 1;
  rows.push(...wrap(written(PROFILE.summary, 'One or two sentences on what you do go here'), left).map((t) => line(t, false)));
  while (rows.length < ROWS - 1) rows.push(line('', false));
  return [...rows, { ...ends('Skills', '', { section: 'skills', item: 0 }), text: cut(`SKILLS ${skills || 'ALL OF THEM'}`.toUpperCase(), COLUMNS), less: [7, COLUMNS] }];
}

/** A row each, and a second for as many as there is room for. What does not fit is still on the page, and the last row says how much that is. */
function list(rows: readonly Row[], notes: readonly string[], what: string, section: SectionId): Row[] {
  const spare = ROWS - rows.length;
  if (spare >= 0) return rows.flatMap((r, i): Row[] => (i < spare ? [r, { text: cut(`  ${notes[i].toUpperCase()}`, COLUMNS), less: [0, COLUMNS], open: r.open }] : [r]));
  return [...rows.slice(0, ROWS - 1), ends(`And ${rows.length - ROWS + 1} more ${what}`, '', { section, item: ROWS - 1 })];
}

const BLANK: Row = { text: '', less: [0, 0], open: null };
export const BOARDS: readonly (readonly Row[])[] = [
  about(),
  list(
    [
      ...EDUCATION.map((p, item) => ends(ENTRIES.education[item].name, written(p.when), { section: 'education', item })),
      ...EXPERIENCE.map((p, item) => ends(ENTRIES.experience[item].name, written(p.when), { section: 'experience', item })),
    ],
    [...EDUCATION, ...EXPERIENCE].map((p) => written(p.where, 'Where it was')), 'here', 'education',
  ),
  list(PROJECTS.map((p, item) => ends(`${item + 1} ${ENTRIES.projects[item].name}`, written(p.year), { section: 'projects', item })), PROJECTS.map((p) => written(p.summary, 'One line on what it is')), 'projects', 'projects'),
  // The page has all of them, the board as many as there is room for.
  AWARDS.slice(0, ROWS).map((a, item) => ({ ...ends(...awardRow(item, COLUMNS), { section: 'awards', item }), gold: a.what === WON })),
].map((rows) => Array.from({ length: ROWS }, (_, i) => rows[i] ?? BLANK));

// --- What it is built of ---------------------------------------------------

/** The board: its left foot, and the size of one flap. */
export const BOARD = { x: -21.7, y: 4.95, z: -HALL.front + 0.14, w: 0.94, h: 1.35 } as const; // m
export const BOARD_SIZE = [COLUMNS * BOARD.w, ROWS * BOARD.h] as const; // m
const [WIDE, TALL] = BOARD_SIZE;
const { left: L, right: R, front, depth, top: TOP } = HALL;
const CANOPY = 4.3; // m, its underside
/** What the upper windows start from: right of the board. */
const BAY = BOARD.x + WIDE + 0.75; // m

const STONE = '#99958b';
const PAVING = '#77746d';
const BRONZE = '#231f1c';
const METAL = '#7b8287';
const TIMBER = '#7d5433';
const LETTERS = 1.95; // m, the capitals, or what the roof has room for
const GLOWING = lit('#fff6ec', 0.74);
/** Lit in front, and a metal can behind. */
const LETTER = (_at: Vector3, n: Vector3): Color => (n.z > 0.9 ? GLOWING() : hex(BRONZE));

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function building(pad: number): BufferGeometry {
  const b = new MeshBuilder();
  const [mid, wide] = [(L + R) / 2, R - L];
  const down = (x: number, y: number, z: number, w: number, d: number, paint: Color) =>
    b.quad([v(x - w / 2, y, z - d / 2), v(x + w / 2, y, z - d / 2), v(x + w / 2, y, z + d / 2), v(x - w / 2, y, z + d / 2)], () => paint);

  // The body, with the upper floor standing out over the lower.
  b.box([wide, TOP, depth - 1.3], [mid, TOP / 2, -front - 1.3 - (depth - 1.3) / 2], STONE);
  b.box([wide, TOP - CANOPY, 1.1], [mid, (TOP + CANOPY) / 2, -front - 0.8], BRONZE);
  // Two walls that hold it at the ends, and a roof that floats past them.
  for (const x of [L - 0.35, R + 0.35]) b.box([0.7, TOP + 0.4, depth + 2.4], [x, (TOP + 0.4) / 2, -front - depth / 2 + 0.6], STONE);
  b.box([wide + 4, 0.42, depth + 4], [mid, TOP + 0.4, -front - depth / 2 + 0.7], METAL);
  b.box([wide + 3.6, 0.08, depth + 3.6], [mid, TOP + 0.16, -front - depth / 2 + 0.7], TIMBER);
  const lamp = lit('#ffd9a0', 2.2)();
  for (let x = L + 1.1; x < R; x += 2.2) down(x, TOP + 0.11, -front + 1.5, 0.3, 0.3, lamp);
  // The canopy over the doors, and the terrace under it.
  b.box([wide, 0.32, 3.4], [mid, CANOPY + 0.16, -front + 1.2], METAL);
  b.box([wide - 0.2, 0.06, 3.2], [mid, CANOPY - 0.03, -front + 1.2], TIMBER);
  for (let x = L + 1.6; x < R; x += 3.2) {
    down(x, CANOPY - 0.07, -front + 1.7, 0.3, 0.3, lamp);
    down(x, CANOPY - 0.07, -front + 0.2, 0.3, 0.3, lamp);
  }
  for (let x = L + 3.4; x < R; x += 6.3) b.tube([x, 0, -front + 2.4], [x, CANOPY, -front + 2.4], 0.15, METAL, 8);
  b.box([wide + 2, 0.1, 6.6], [mid, 0.05, -front + 1.9], PAVING);

  // The case of the board, and the bar of lamps that lights it from above.
  const [cx, cy] = [BOARD.x + WIDE / 2, BOARD.y + TALL / 2];
  for (const s of [-1, 1]) {
    b.box([WIDE + 1, 0.42, 0.62], [cx, cy + s * (TALL / 2 + 0.21), -front + 0.08], METAL);
    b.box([0.42, TALL, 0.62], [cx + s * (WIDE / 2 + 0.21), cy, -front + 0.08], METAL);
  }
  b.box([WIDE, 0.12, 0.26], [cx, TOP - 0.02, -front + 1.9], BRONZE);
  for (let i = 0; i <= 6; i++) b.tube([BOARD.x + (i / 6) * WIDE, TOP, -front + 1.9], [BOARD.x + (i / 6) * WIDE, TOP - 0.25, -front + 0.3], 0.035, BRONZE, 4);
  // Blades in front of the windows beside it.
  for (let x = BAY + 0.2; x < R; x += 1.15) b.box([0.1, TOP - CANOPY - 0.9, 0.7], [x, (TOP + CANOPY) / 2 + 0.05, -front + 0.2], METAL);

  // The name, in letters on a rail along the edge of the roof.
  const foot = TOP + 0.95;
  const name = setLine(PLACES[pad].toUpperCase());
  // Two names in one line are smaller, or they would be longer than the roof.
  const k = Math.min(LETTERS / 100, (R - BOARD.x) / name.w);
  const length = name.w * k;
  b.within([BOARD.x, foot, -front + 1.2], [0, 0, 0], () => {
    for (const { d, x } of name.letters) b.add(new ExtrudeGeometry(outlines(d), { depth: 0.32 / k, bevelEnabled: false, curveSegments: 4 }).translate(x, 0, 0).scale(k, k, k), LETTER);
  });
  b.box([length + 0.6, 0.1, 0.12], [BOARD.x + length / 2, foot - 0.12, -front + 1.3], BRONZE);
  for (let x = 0.4; x < length; x += 2.6) {
    b.tube([BOARD.x + x, TOP + 0.5, -front + 1.2], [BOARD.x + x, foot + k * 80, -front + 1.15], 0.05, BRONZE, 4);
    b.tube([BOARD.x + x, TOP + 0.5, -front - 0.7], [BOARD.x + x, foot + k * 80, -front + 1.15], 0.04, BRONZE, 4);
  }
  // On the roof behind it, what every roof has.
  b.box([5, 1.5, 3], [R - 6, TOP + 1.3, -front - depth / 2 - 1], METAL);
  b.box([2.4, 1, 2], [R - 11, TOP + 1.1, -front - depth / 2 - 1.4], STONE);
  return b.build();
}

/** The windows: front below, front beside the board, and all along the back. `Terminal.tsx` looks into them. */
export function windows(): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const pane: number[] = []; // m along it and up it, then its own width and height
  const index: number[] = [];
  const add = (x0: number, x1: number, y0: number, y1: number, z: number, way: 1 | -1) => {
    const first = position.length / 3;
    const [w, h] = [Math.abs(x1 - x0), y1 - y0];
    for (const [x, y, across, up] of [[x0, y0, 0, 0], [x1, y0, w, 0], [x1, y1, w, h], [x0, y1, 0, h]]) {
      position.push(x, y, z);
      normal.push(0, 0, way);
      pane.push(across, up, w, h);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  add(L, R, 0.1, CANOPY, -front - 1.28, 1);
  add(BAY, R, CANOPY + 0.5, TOP - 0.35, -front - 0.22, 1);
  add(R - 0.6, L + 0.6, 0.6, CANOPY - 0.4, -front - depth - 0.02, -1);
  add(R - 0.6, L + 0.6, CANOPY + 1, TOP - 1, -front - depth - 0.02, -1);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('pane', new Float32BufferAttribute(pane, 4));
  g.setIndex(index);
  return g;
}
