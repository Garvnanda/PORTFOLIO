import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, PerspectiveCamera } from 'three';
import { clamp, damp, stepFlight, TUNING } from '../sim/flightModel';
import { advance, resetLoop } from '../sim/loop';
import { frameClock } from './frameClock';
import { direct, placeCamera, rest, seat, SHEET, stand, standBy } from './cameras';
import { VIEWS } from './views';
import { assist, checkGround, helm, liftOff } from '../sim/assist';
import { checkCallout, resetCallouts, type Callout } from '../sim/callouts';
import { contextAction, type Phase } from '../sim/context';
import { grade, type Grade } from '../sim/grading';
import { clearInput, consumePress, initInput, readInput } from '../sim/input';
import { drag, initLook, lens, look, stepLean, stepSeatLook } from '../sim/look';
import { switches } from './switches';
import { APPROACH_DISTANCE, nearestPad, PADS, padUnder } from '../sim/pad';
import { circle, clearCourse, engage, planRoute, route, stepRoute, throughGate } from '../sim/route';
import { flight, park, startApproach } from '../sim/state';
import { playCallout, playRing, playTouchdown } from '../audio/sound';
import { RADIO } from '../content/radio';
import { KEPT_AT, sectionAt } from '../store/library';
import { destination, flyTo, transmit, useCockpit } from '../store/useCockpit';
import { RAILS, reducedMotion } from '../device';
import { logLanding } from '../store/useLogbook';
import { useGame } from '../store/useGame';
import { reportLanding } from '../store/globalLogbook';
import { recordTouchdown } from '../ui/coldRun';

/** FOV opens up with speed. The cheapest possible sense of acceleration. */
const FOV_BASE = 62; // deg
/** Vertical FOV on a screen taller than it is wide, or a phone sees a slot. */
const FOV_PORTRAIT = 80; // deg
const FOV_GAIN = 6; // deg at full speed
const FOV_K = 2; // 1/s

/** Rotor speed by situation. It idles on the pad; the machine is never quite off. */
const ROTOR_IDLE = 0.35;
const ROTOR_K = 0.9; // 1/s, spool-up and spool-down

const SHORT_FINAL = 160; // m

/**
 * Words stand over part of the picture on the start screen and beside every page, so what the
 * camera looks at is moved over to the part that is left. The lens is shifted and not turned,
 * which would lean every tower. In halves of the window, to the right and up.
 */
const BESIDE_NAME = { across: 0.36, up: 0.05, tallUp: 0.6 } as const;
const ASIDE_K = 5.5; // 1/s
let across = 0;
let up = 0;

/** Landed by the autopilot, this long to look at the place before what is kept there opens. */
const LOOK_FIRST = 1.5; // s
let opensIn = 0;

/** What the autopilot sets it down at, for the sound of it. */
const ARRIVAL = 60; // fpm

/** Touchdown jolt, scaled by sink rate. Positional only — it never moves the aim. */
const SHAKE_MAX = 0.09; // m
const SHAKE_K = 7; // 1/s
const SHAKE_RATE = 62; // rad/s
let shake = 0;
/** Kept while the sim is held: snapping it to 1 would nudge the aircraft on every pause. */
let alpha = 1;
let shakeClock = 0;
/** deg, before anybody leans in. */
let fov = FOV_BASE;
const CALLOUT_TEXT: Record<Callout, string> = {
  'five-hundred': 'FIVE HUNDRED',
  'one-hundred': 'ONE HUNDRED',
  fifty: 'FIFTY',
  'over-the-pad': 'OVER THE PAD',
};

/**
 * Handed from the physics step to the frame. Both have to be worked out *inside*
 * the step: a frame can run two of them, and the second has already bled off the
 * sink rate and the drift that the first one touched down with.
 */
let landing: Grade | null = null;
let callout: Callout | null = null;
let saidShortFinal = false;
let approachStarted = 0; // ms

/** Hoisted: written from inside the frame loop, where a literal is an allocation. */
const BY_HAND = { auto: false, hold: false } as const;
const AUTO_ON = { auto: true, hold: false } as const;
let was: Phase = 'boot';
/** Sitting back to fly comes and goes with whoever is flying. */
const GUIDE_K = 3; // 1/s

/** The last few metres, done for somebody who is flying by hand and asked. */
let helping = false;
let wasByHand = false;
/** Rings flown through since the last frame. */
let passed = 0;

/** Module scope, not per frame: a closure here would allocate 60 times a second. */
const stepByHand = (dt: number): void => {
  const pad = PADS[useGame.getState().pad];
  if (useGame.getState().phase === 'flying') helm(flight, pad, dt);
  stepFlight(flight, dt);
  assist(flight, pad, dt);
  checkGround(flight);
  if (flight.justTouched) {
    flight.justTouched = false;
    landing = grade(flight, PADS[Math.max(padUnder(flight.pos.x, flight.pos.z), 0)]);
  }
  callout = checkCallout(flight, pad) ?? callout;
  if (throughGate(flight) >= 0) passed++;
};

/** The last step of a flight can be the first of two in a frame. */
let arrived = false;
const stepRound = (dt: number): void => circle(flight, dt);
const stepAlong = (dt: number): void => {
  if (route.to === null) return;
  const there = stepRoute(flight, dt);
  if (throughGate(flight) >= 0) passed++;
  if (!there) return;
  flight.justTouched = false;
  arrived = true;
};

/** Whenever somebody takes the controls, and at the start of a practice landing. */
function beginApproach(pad: number): void {
  resetCallouts(flight, PADS[pad]);
  landing = null;
  callout = null;
  saidShortFinal = false;
  approachStarted = performance.now();
}

function settle(pad: number): void {
  // Or a take-off that was broken off here goes on by itself in the next one, a frame too soon.
  liftOff(false);
  if (flight.onGround && padUnder(flight.pos.x, flight.pos.z) === pad) return;
  park(flight, PADS[pad]);
  resetLoop();
  clearCourse();
}

/**
 * The way there, with a ring on it for each thing that is kept there and has not been shown
 * yet. Worked out on setting off, on a change of mind, and when the autopilot is given an
 * aircraft that somebody has flown somewhere else.
 */
function setOff(auto: boolean): void {
  const game = useGame.getState();
  const left = KEPT_AT[game.pad].length - game.caught;
  if (flight.onGround) standBy(nearestPad(flight.pos.x, flight.pos.z), false);
  else stand.pad = null;
  planRoute(flight, PADS[game.pad], Math.max(left, 0), !auto);
  game.setRings(game.caught + route.count);
  liftOff(!auto && flight.onGround);
  if (auto) engage();
}

/**
 * Owns the frame loop: input, physics, camera, and the discrete transitions that
 * fall out of them. Children are parented to the aircraft, so the cockpit and
 * the flight display ride along without anyone recomputing their transforms.
 */
export function CameraRig({ children }: { children?: ReactNode }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const rig = useRef<Group>(null);

  useEffect(() => initInput(), []);
  useEffect(() => initLook(), []);

  useEffect(() => {
    // YXZ is the aviation-natural order: yaw, then pitch, then roll. The rig
    // carries the same attitude, so it needs the same order or the cockpit and
    // the view disagree in a turn.
    camera.rotation.order = 'YXZ';
    if (rig.current) rig.current.rotation.order = 'YXZ';
    resetLoop();
  }, [camera]);

  useFrame(() => {
    const delta = frameClock.delta;
    const game = useGame.getState();
    const phase = game.phase;
    const atControls = phase === 'flying' || phase === 'landed';

    // Hands off in every phase nobody is flying in, or a key held while reading a page
    // lifts the aircraft off the pad from behind it.
    const cockpit = useCockpit.getState();
    if (!atControls || game.overhead) clearInput(flight);
    else {
      readInput(flight);
      // Touching the controls takes them back, from the autopilot and from HOLD alike.
      const touched = flight.inPitch !== 0 || flight.inRoll !== 0 || flight.inThrottle !== 0 || flight.inYaw !== 0;
      if (touched) {
        helping = false;
        if (cockpit.auto || cockpit.hold) useCockpit.setState(BY_HAND);
      }
    }
    const { auto } = useCockpit.getState();

    // A page belongs to a place, and the place is the picture beside it. Also just after: one can
    // be opened and closed again between two frames.
    if (phase === 'page' || (phase === 'landed' && (was === 'page' || was === 'boot'))) settle(game.pad);
    if (phase !== was) {
      if (was === 'boot') {
        across = up = 0;
        if (game.ready.displays) transmit(RADIO[game.pad].briefing);
      }
      was = phase;
    }

    // Presses are always consumed, so one made in the wrong phase is dropped
    // rather than firing later.
    const busy = game.overhead;
    if (consumePress('KeyR') && game.ready.displays && atControls && !busy && !RAILS) {
      startApproach(flight, PADS[game.pad], APPROACH_DISTANCE);
      resetLoop();
      clearCourse();
      helping = wasByHand = false;
      useCockpit.setState(BY_HAND);
      game.depart(game.pad);
      return;
    }

    // One key, whatever the situation calls for.
    const action = busy ? null : contextAction(flight, phase, game.stopRead, !auto && !helping, game.onPad);
    game.setPrompt(action);
    // Behind the loader it is only being rehearsed, and a key pressed there is dropped.
    if (consumePress('Space') && game.ready.displays) {
      // It closes the page too: the same key, still the only key.
      if (phase === 'page') game.close();
      else if (action === 'READ' || action === 'OPEN NOW') game.open(sectionAt(game.pad).id);
      else if (action === 'NEXT') flyTo(destination());
      else if (action === 'AUTOPILOT') {
        useCockpit.setState(AUTO_ON);
        if (phase === 'landed') flyTo(game.pad);
      } else if (action === 'LAND') {
        planRoute(flight, PADS[game.pad], 0);
        engage();
        helping = true;
      }
    }

    // Reading, the settings and the start screen all hold the aircraft where it is.
    if (phase === 'boot') alpha = advance(delta, stepRound);
    else if (game.overhead || cockpit.hold || !atControls) {
      // Held.
    } else {
      const flying = phase === 'flying';
      if (flying && (route.course !== PADS[game.pad] || (auto && route.to === null))) setOff(auto);
      const byHand = !auto && !helping;
      if (byHand) route.to = null;
      if (flying && byHand && !wasByHand) beginApproach(game.pad);
      wasByHand = flying && byHand;
      alpha = advance(delta, flying && !byHand ? stepAlong : stepByHand);
    }
    // The camera is held with everything else behind the settings.
    const passing = game.overhead ? 0 : delta;
    switches.guide.value = damp(switches.guide.value, phase === 'flying' && !auto ? 1 : 0, GUIDE_K, passing);

    const rotorTarget = flight.onGround && phase !== 'flying' ? ROTOR_IDLE : 1;
    flight.rotor = damp(flight.rotor, rotorTarget * switches.rotorSpeed.value, ROTOR_K, delta);

    // Not in the frame a page was opened in: that has set its own.
    if (atControls && useGame.getState().phase !== 'page') {
      if (game.chosen === null) game.setView(direct(game.view, phase === 'flying', game.onPad, !auto, reducedMotion(), passing));
      else game.setView(game.chosen);
    }
    const view = useGame.getState().view;
    rest(view, phase === 'flying', passing);
    lens.aspect = camera.aspect;
    drag.gain = switches.lookSpeed.value;
    stepLean(delta);
    if (!VIEWS[view].orbit) stepSeatLook(delta, !RAILS);
    const insists = placeCamera(rig.current, alpha, view, phase, game.chosen === null, passing);

    if (passed > 0) {
      passed--;
      playRing(game.caught);
      game.catchRing();
    }

    if (arrived) {
      arrived = helping = false;
      playTouchdown(ARRIVAL);
      game.land(game.pad);
      transmit(RADIO[game.pad].briefing);
      if (auto) opensIn = LOOK_FIRST;
    } else if (landing) {
      if (import.meta.env.DEV) recordTouchdown();
      playTouchdown(landing.fpm);
      shake = reducedMotion() ? 0 : clamp(landing.fpm / 700, 0.08, 1) * SHAKE_MAX * switches.shake.value;
      const at = padUnder(flight.pos.x, flight.pos.z);
      clearCourse();
      game.land(at);
      if (at >= 0) {
        game.setGrade(landing);
        game.setRadio(landing.verdict);
        logLanding(at, landing.score);
        reportLanding(at, landing, performance.now() - approachStarted);
      }
      landing = null;
    } else if (phase === 'landed' && !flight.onGround) {
      // Lifted off under their own steam, for the next place if they have been at one.
      game.depart(game.onPad ? destination() : game.pad);
    }

    // Flown here to read, and here it is. Not if they have already gone on to something else.
    if (opensIn > 0) {
      opensIn = phase === 'flying' && !arrived && !flight.onGround ? 0 : opensIn - passing;
      if (opensIn <= 0 && phase === 'landed' && game.onPad) game.open(sectionAt(game.pad).id);
    }

    if (callout) {
      playCallout(callout);
      game.say(CALLOUT_TEXT[callout], 1800);
      callout = null;
    }
    if (phase === 'flying' && !saidShortFinal && !auto && flight.distToPad < SHORT_FINAL) {
      saidShortFinal = true;
      transmit(RADIO[game.pad].shortFinal);
    }

    // Zero to MAX_SPEED, not MIN to MAX: a helicopter's floor is a hover, so
    // the FOV now reads all the way down to standing still. That is where
    // most of the sense of speed comes from on a pad approach: the frame
    // narrowing as you decelerate into the hover.
    const ratio = clamp(flight.speed / TUNING.MAX_SPEED, 0, 1);
    const base = (camera.aspect < 1 ? FOV_PORTRAIT : FOV_BASE) + switches.fieldOfView.value;
    fov = damp(fov, base + ratio * FOV_GAIN, FOV_K, delta);
    lens.fov = insists || (fov * Math.PI) / 180;
    seat.fov = (Math.atan(Math.tan(lens.fov / 2) * look.zoom) * 360) / Math.PI;
    if (shake > 0.0005) {
      shake = damp(shake, 0, SHAKE_K, delta);
      shakeClock += delta;
      seat.position.y += Math.sin(shakeClock * SHAKE_RATE) * shake;
    }
    camera.position.copy(seat.position);
    camera.quaternion.copy(seat.quaternion);
    camera.fov = seat.fov;
    camera.updateProjectionMatrix();
    const beside = phase === 'page' && camera.aspect > 1 ? -SHEET : phase === 'boot' && camera.aspect > 1 ? BESIDE_NAME.across : 0;
    const over = phase !== 'boot' ? 0 : camera.aspect > 1 ? BESIDE_NAME.up : BESIDE_NAME.tallUp;
    const still = reducedMotion() || phase === 'boot';
    across = still ? beside : damp(across, beside, ASIDE_K, delta);
    up = still ? over : damp(up, over, ASIDE_K, delta);
    camera.projectionMatrix.elements[8] = -across;
    camera.projectionMatrix.elements[9] = -up;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  });

  return <group ref={rig}>{children}</group>;
}
