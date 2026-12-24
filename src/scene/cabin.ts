import { BoxGeometry, type BufferGeometry } from 'three';
import { cabinPaint } from './airframe';
import { MeshBuilder, type Vec3 } from './meshKit';
import { lit } from './surface';
import { SEAT } from './views';

/**
 * Inside the aircraft: panel, pedestal, seats, controls. Same space as `airframe.ts`.
 *
 * The panel stops short of the pilot's left knee on purpose. That gap, and the window at
 * their feet behind it, is where the pad is during the last thirty metres.
 */

/** Centre and lean of the panel's face. The screens are placed in this frame too. */
export const PANEL_AT: Vec3 = [0, 1.375, -3.42];
export const PANEL_TILT: Vec3 = [-0.36, 0, 0]; // rad, leaning back toward the pilot

export interface Screen {
  readonly x: number; // m from the panel's centre
  readonly w: number; // m
  readonly h: number; // m
}
/** The chapter display. Its shape is the shape of the page: see `chapter.css`. */
export const MAIN_SCREEN: Screen = { x: 0, w: 0.3, h: 0.2125 };
export const ATTITUDE_SCREEN: Screen = { x: -0.254, w: 0.15, h: 0.2125 };
export const MAP_SCREEN: Screen = { x: 0.254, w: 0.15, h: 0.2125 };
const SCREENS = [MAIN_SCREEN, ATTITUDE_SCREEN, MAP_SCREEN];

const BEZEL = 0.02; // m wide
/** How far the bezel stands proud of the glass, which is what seats a screen in a panel. */
const RECESS = 0.014; // m

const CASE = cabinPaint('#25292c');
const FRAME = cabinPaint('#121416');
const KEY = cabinPaint('#33383c');
const FABRIC = cabinPaint('#2f2823');
const FLOOR = cabinPaint('#1c1f21');
const AMBER = lit('#ff8a1c', 0.55);
const RED = cabinPaint('#6d1812');
const STEEL = cabinPaint('#5d6468');
/** Backlighting: the pale legend on a key, and the green of a system that is on. */
const LEGEND = lit('#cfe6df', 0.3);
const GREEN = lit('#39d98a', 0.45);

export function addCabin(b: MeshBuilder): void {
  b.within(PANEL_AT, PANEL_TILT, () => {
    b.round([0.72, 0.3, 0.12], [0, 0, -0.061], CASE);
    for (const x of [-0.345, 0.345]) {
      for (const y of [-0.135, 0, 0.115]) b.tube([x, y, -0.002], [x, y, 0.003], 0.006, STEEL, 8);
    }
    // Hood: keeps the sky off the glass, and its edge is the pilot's horizon line.
    b.round([0.78, 0.034, 0.25], [0, 0.166, -0.012], FRAME, [0.12, 0, 0]);
    for (const s of SCREENS) {
      const w = s.w + BEZEL * 2;
      const across = (s.h + BEZEL) / 2;
      const up = (s.w + BEZEL) / 2;
      b.box([w, BEZEL, RECESS], [s.x, across, RECESS / 2], FRAME);
      b.box([w, BEZEL, RECESS], [s.x, -across, RECESS / 2], FRAME);
      b.box([BEZEL, s.h, RECESS], [s.x - up, 0, RECESS / 2], FRAME);
      b.box([BEZEL, s.h, RECESS], [s.x + up, 0, RECESS / 2], FRAME);
      const keys = s === MAIN_SCREEN ? 8 : 4;
      for (let i = 0; i < keys; i++) {
        const x = s.x + ((i + 0.5) / keys - 0.5) * s.w;
        b.box([0.02, 0.011, 0.007], [x, -across, RECESS + 0.002], KEY);
        b.box([0.011, 0.0022, 0.001], [x, -across, RECESS + 0.0062], (i + keys) % 5 === 0 ? GREEN : LEGEND);
      }
    }
  });
  b.within(PANEL_AT, PANEL_TILT, () => {
    // A rotary either side of the main display, and the master caution above them.
    for (const x of [-0.1735, 0.1735]) {
      for (const y of [-0.07, 0.0]) {
        b.tube([x, y, 0], [x, y, 0.02], 0.0072, KEY, 14, 0.0062);
        b.box([0.0014, 0.006, 0.001], [x, y + 0.002, 0.0205], LEGEND);
      }
      b.box([0.011, 0.007, 0.006], [x, 0.075, 0.003], x < 0 ? AMBER : GREEN);
    }
  });
  b.tube([0, 1.28, -3.55], [0, 0.75, -3.6], 0.09, CASE, 8);

  // Pedestal between the seats.
  b.within([0, 1.0, -2.98], [0.2, 0, 0], () => {
    b.round([0.24, 0.46, 0.72], [0, -0.2, 0], CASE);
    for (let row = 0; row < 7; row++) {
      for (let i = 0; i < 4; i++) {
        const paint = row === 2 && i === 0 ? RED : (row * 3 + i) % 7 === 0 ? AMBER : (row + i) % 5 === 0 ? GREEN : LEGEND;
        b.box([0.036, 0.012, 0.03], [(i - 1.5) * 0.05, 0.036, -0.3 + row * 0.05], KEY);
        b.box([0.018, 0.001, 0.005], [(i - 1.5) * 0.05, 0.0426, -0.3 + row * 0.05], paint);
      }
    }
    b.box([0.19, 0.01, 0.13], [0, 0.034, 0.13], FRAME);
    for (const x of [-0.05, 0.05]) {
      b.tube([x, 0.03, 0.27], [x, 0.11, 0.25], 0.008, STEEL, 6);
      b.add(new BoxGeometry(0.035, 0.03, 0.03).translate(x, 0.12, 0.25), x < 0 ? RED : AMBER);
    }
  });

  b.box([1.36, 0.03, 2.5], [0, 0.66, -2.1], FLOOR);
  b.box([1.6, 1.62, 0.04], [0, 1.5, -0.98], FLOOR);

  for (const x of [SEAT.x, -SEAT.x]) {
    b.round([0.44, 0.12, 0.46], [x, 0.98, -2.5], FABRIC);
    b.box([0.4, 0.26, 0.38], [x, 0.8, -2.5], CASE);
    b.round([0.42, 0.62, 0.1], [x, 1.32, -2.2], FABRIC, [0.12, 0, 0]);
    b.round([0.24, 0.17, 0.08], [x, 1.76, -2.13], FABRIC, [0.12, 0, 0]);
    // Collective, left of each seat.
    b.tube([x - 0.27, 0.72, -2.35], [x - 0.27, 0.98, -2.82], 0.016, STEEL, 8);
    b.tube([x - 0.27, 0.97, -2.8], [x - 0.27, 1.03, -2.92], 0.025, FRAME, 10);
    for (const foot of [-0.1, 0.1]) {
      b.box([0.09, 0.14, 0.02], [x + foot, 0.82, -3.42], STEEL, [-0.4, 0, 0]);
      b.tube([x + foot, 0.68, -3.36], [x + foot, 0.8, -3.42], 0.01, FRAME, 6);
    }
  }
  // Rear bench, for whoever looks in from outside.
  b.round([1.3, 0.14, 0.5], [0, 0.98, -1.35], FABRIC);
  b.round([1.3, 0.62, 0.1], [0, 1.32, -1.08], FABRIC, [0.1, 0, 0]);

  // Overhead switches, on the lining between the crew.
  b.within([0, 2.44, -2.5], [-0.2, 0, 0], () => {
    b.round([0.26, 0.05, 0.34], [0, 0, 0], CASE);
    for (let i = 0; i < 12; i++) {
      b.box([0.012, 0.02, 0.012], [((i % 4) - 1.5) * 0.055, -0.03, (Math.floor(i / 4) - 1) * 0.09], STEEL);
    }
  });
}

// Plain colours: the stick has its own origin, so `cabinPaint` would misread its height.
const GRIP = '#121416';
const SHAFT = '#99a2a8';

/** Where the stick meets the floor; it leans about this point. */
export const STICK_AT: Vec3 = [SEAT.x, 0.7, -2.98];

export function buildStick(): BufferGeometry {
  const b = new MeshBuilder();
  b.tube([0, 0, 0], [0, 0.2, 0.03], 0.035, GRIP, 10, 0.014);
  b.tube([0, 0.2, 0.03], [0, 0.42, 0], 0.013, SHAFT, 8);
  b.tube([0, 0.4, 0], [0, 0.54, -0.02], 0.02, GRIP, 10, 0.024);
  b.box([0.05, 0.035, 0.045], [0, 0.55, -0.02], GRIP);
  b.box([0.012, 0.012, 0.01], [-0.012, 0.565, 0.006], '#b3261e');
  return b.build();
}
