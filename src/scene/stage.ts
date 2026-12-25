import { Euler, Vector3, type Camera, type Group } from 'three';
import { reducedMotion } from '../device';
import { HOURS } from '../palette';
import { damp } from '../sim/flightModel';
import { useSettings, type Time } from '../store/useSettings';
import { useCockpit } from '../store/useCockpit';
import { lacquer, PAINTS } from './aircraft';
import { seat } from './cameras';
import { rush, unroll } from './ribbon';
import { SEAT } from './views';

/**
 * What goes on on the start screen, which is a studio and not the city: a coloured backdrop,
 * the owner's name, and the aircraft in front of it. While there is something to read, the name
 * is gone and the aircraft has moved over. Drawn by `Studio.tsx`. The three hours of the day
 * are three colours and three coats of paint, and whichever is up is what the city will have.
 *
 * One clock for each thing that moves, counted in seconds from when it was set going.
 */
const LEAVING = 0.46; // s
const SHUTTING = 0.5; // s
const OPENING = 0.95; // s
/** How far from the middle the two sides stand, in halves of the window's height. */
export const STANDS = 0.34;
const SHUT = -0.5;

export const stage = {
  hour: useSettings.getState().time,
  /** There is a sheet to read over the right of it. */
  aside: false,
  /** s since the name began to come in, and since it began to go, or -1. */
  shown: 0,
  gone: -1,
  /** Where the sides are, and what is in front of the aircraft: nothing, or the sides. */
  open: SHUT,
  over: false,
  /** What it is seen by. */
  camera: null as Camera | null,
  pointerX: 0,
  pointerY: 0,
};

/** s since the aircraft began to come in, and since it began to go, or -1. */
let came = 0;
let went = -1;
/** Which side it comes in from: 1 is the right. It leaves by the other. */
let side = 1;
let then: (() => void) | null = null;
let shutting = -1; // s
let opening = -1; // s
let clock = 0; // s
let wantX = 0;
let wantY = 0;

const cubic = (t: number): number => 1 - (1 - t) ** 3;
const quint = (t: number): number => 1 - (1 - t) ** 5;
const part = (t: number, of: number): number => Math.min(Math.max(t / of, 0), 1);

window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  wantX = (e.clientX / window.innerWidth) * 2 - 1;
  wantY = (e.clientY / window.innerHeight) * 2 - 1;
});

/** The aircraft in the colour of that hour, on the start screen or over the city. */
export function repaint(hour: Time): void {
  stage.hour = hour;
  const { choice } = useCockpit.getState();
  useCockpit.setState({ choice: { ...choice, paint: HOURS[hour].paint } });
  lacquer.value.copy(PAINTS[HOURS[hour].paint]);
}

/** Everything comes in: the loader has gone. */
export function raise(): void {
  came = stage.shown = opening = 0;
  went = stage.gone = -1;
  unroll(true, true);
  if (reducedMotion()) came = stage.shown = opening = 60;
}

/** Room for something to read, or the name back. */
export function makeRoom(aside: boolean): void {
  if (aside === stage.aside) return;
  stage.aside = aside;
  unroll(!aside);
  if (aside) stage.gone = 0;
  else [stage.shown, stage.gone] = [reducedMotion() ? 60 : 0, -1];
}

/** Off with the one that is up, and in with the same in another coat of paint. */
export function turnTo(hour: Time, way: 1 | -1): void {
  if (hour === stage.hour) return;
  stage.hour = hour;
  side = way;
  rush();
  then = () => {
    repaint(hour);
    // LIVE has been there already.
    if (useSettings.getState().time !== hour) useSettings.setState({ time: hour, live: false });
  };
  if (went < 0) went = 0;
}

/** Off for good. The sides close behind it, `go` is called, and they open on whatever that brought up. */
export function leave(go: () => void): void {
  if (reducedMotion()) return go();
  if (went < 0) went = 0;
  if (stage.gone < 0) stage.gone = 0;
  unroll(false);
  shutting = 0;
  after = go;
  document.documentElement.dataset.shut = '';
}
let after: (() => void) | null = null;

/** Once a frame, on the start screen and for as long as the sides are still going apart after it. */
export function stepStudio(dt: number): void {
  clock += dt;
  const calm = reducedMotion();
  stage.pointerX = calm ? 0 : damp(stage.pointerX, wantX, 5, dt);
  stage.pointerY = calm ? 0 : damp(stage.pointerY, wantY, 5, dt);
  stage.shown += dt;
  if (stage.gone >= 0) stage.gone += calm ? 60 : dt;
  back = damp(back, stage.aside ? 1 : 0, calm ? 1000 : 3.2, dt);
  came += dt;
  if (went >= 0 && (went += dt) > (calm ? 0 : LEAVING)) {
    then?.();
    then = null;
    if (shutting < 0) {
      went = -1;
      came = calm ? 60 : 0;
    }
  }
  if (shutting >= 0) {
    stage.over = true;
    shutting += dt;
    stage.open = STANDS + (SHUT - STANDS) * part(shutting, SHUTTING) ** 2;
    if (shutting > SHUTTING + 0.05) {
      shutting = -1;
      opening = 0;
      after?.();
      after = null;
    }
  } else if (opening >= 0) {
    // On the city they go all the way, and on the studio to where they stand.
    opening += dt;
    const to = stage.over ? 3.4 : STANDS;
    const t = part(opening, OPENING);
    if (t > 0.3) delete document.documentElement.dataset.shut;
    stage.open = SHUT + (to - SHUT) * (stage.over ? t * t * (3 - 2 * t) : quint(t));
    if (t === 1) {
      opening = -1;
      stage.over = false;
    }
  }
}

// --- The aircraft

/** 0 to 1, how far it has stood back to make room. */
let back = 0;
/** And how much smaller it is then: there is a third of the window for it. */
const SMALLER = 1.75;

/** What it turns about, from the pilot's eye. */
const MIDDLE = new Vector3(0, 2.25 - SEAT.y, 1.7 - SEAT.z);
export const AWAY = 24; // m
/** Nose down and to the left, tail up and to the right, coming past whoever looks. */
const REST = { pitch: -0.3, yaw: 2.22, roll: 0.1 } as const; // rad
const _turn = new Euler(0, 0, 0, 'YXZ');
const _at = new Vector3();

/** m, half of what there is to see at the aircraft, across. */
export const halfAcross = (aspect: number): number => (aspect > 1 ? Math.max(9.4, 4.5 * aspect) : 5.6);

/** Puts the aircraft where it is by now, and the camera in front of it. @returns rad, the lens. */
export function poseInStudio(rig: Group | null, aspect: number): number {
  const wide = halfAcross(aspect);
  // A sheet over a window taller than wide is all of it.
  const shrunk = 1 + (aspect > 1 ? (SMALLER - 1) * back : 0);
  seat.position.set(0, 0, 0);
  seat.quaternion.identity();
  if (rig) {
    // In from below at one side, nose high, and settling; off over the other side, nose down.
    const out = 1 - quint(part(came, 1.5));
    const off = went < 0 ? 0 : part(went, LEAVING) ** 2.4;
    const swing = 1 - cubic(part(came, 1.9));
    const bob = reducedMotion() ? 0 : 1;
    _turn.set(
      REST.pitch + 0.75 * swing - 0.35 * off + bob * (0.022 * Math.sin(clock * 0.9) + 0.10 * stage.pointerY),
      REST.yaw - side * 1.5 * swing - side * 0.7 * off + bob * (0.035 * Math.sin(clock * 0.55) + 0.30 * stage.pointerX),
      REST.roll + side * 0.7 * swing - side * 0.8 * off + bob * 0.03 * Math.sin(clock * 0.7 + 1),
    );
    rig.rotation.copy(_turn);
    _at.copy(MIDDLE).applyEuler(_turn);
    rig.position.set(
      side * (wide * 1.9 * out) - side * wide * 2.3 * off - _at.x + (aspect > 1 ? 0.5 : 0.2),
      -9 * out + 7.5 * off + bob * 0.13 * Math.sin(clock * 1.15) - _at.y + 0.25,
      -AWAY + 5 * off - 8 * out - _at.z,
    );
  }
  return 2 * Math.atan((wide * shrunk) / aspect / AWAY);
}
