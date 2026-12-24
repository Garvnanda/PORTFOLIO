import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Euler, Vector3, type Group, type PerspectiveCamera } from 'three';
import { clamp, damp, lerp, stepFlight, TUNING } from '../sim/flightModel';
import { advance, resetLoop } from '../sim/loop';
import { cameraOwnership } from './ChapterCamera';
import { correct } from '../sim/approach';
import { frameClock } from './frameClock';
import { SEAT, VIEWS, type ViewId } from './views';
import { autopilot } from '../sim/autopilot';
import { checkCallout, resetCallouts, type Callout } from '../sim/callouts';
import { contextAction } from '../sim/context';
import { cruise, cruiseDone, stepCruise } from '../sim/cruise';
import { grade, type Grade } from '../sim/grading';
import { checkGround } from '../sim/ground';
import { clearInput, consumePress, initInput, readInput } from '../sim/input';
import { initLook, look, stepSeatLook } from '../sim/look';
import { PAD, REWIND_DISTANCE, START_DISTANCE } from '../sim/pad';
import { flight, resetFlight } from '../sim/state';
import { playCallout, playTouchdown, playVoice } from '../audio/sound';
import { RADIO, type RadioLine } from '../content/radio';
import { RAILS, reducedMotion } from '../device';
import { logLanding, stamp } from '../store/useLogbook';
import { useGame } from '../store/useGame';
import { reportLanding } from '../store/globalLogbook';
import { recordTouchdown } from '../ui/coldRun';

/**
 * Eye height above `flight.pos.y`, which tracks the skid-contact altitude.
 * Sourced from the aircraft's own seat geometry (`SEAT.y` in `scene/views.ts`)
 * rather than a guessed constant — the two must agree, since the rig's origin
 * is where the model's `-SEAT` offset (in `App.tsx`) puts the pilot's eye.
 */
const EYE_HEIGHT = SEAT.y; // m

/**
 * Hoisted scratch for the per-frame camera placement. Rebuilding these as
 * locals would allocate two objects sixty times a second — see CLAUDE.md rule 1.
 */
const _offset = new Vector3();
const _rigEuler = new Euler(0, 0, 0, 'YXZ');

/** FOV opens up with speed. The cheapest possible sense of acceleration. */
const FOV_BASE = 62; // deg
/** Vertical FOV on a screen taller than it is wide, or a phone sees a slot. */
const FOV_PORTRAIT = 80; // deg
const FOV_GAIN = 6; // deg at full speed
const FOV_K = 2; // 1/s

/** Rotor speed by situation. It idles on the pad; the machine is never quite off. */
const ROTOR_IDLE = 0.35;
const ROTOR_K = 0.9; // 1/s, spool-up and spool-down

/** How far past the pad, or off to the side of it, counts as needing a way back. */
const LOST_BEYOND = 70; // m
const LOST_ASIDE = 320; // m
const SHORT_FINAL = 380; // m

/** Touchdown jolt, scaled by sink rate. Positional only — it never moves the aim. */
const SHAKE_MAX = 0.09; // m
const SHAKE_K = 7; // 1/s
const SHAKE_RATE = 62; // rad/s
let shake = 0;
/** Kept while the sim is held: snapping it to 1 would nudge the aircraft on every pause. */
let alpha = 1;
let shakeClock = 0;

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
const CHAPTER_OPEN = { phase: 'chapter', chapterRead: true } as const;
const CHAPTER_UNREAD = { chapterRead: false } as const;

/** Module scope, not per frame: a closure here would allocate 60 times a second. */
const stepPhysics = (dt: number): void => {
  stepFlight(flight, dt);
  correct(flight, PAD, dt);
  checkGround(flight);
  if (flight.justTouched) {
    flight.justTouched = false;
    landing = grade(flight, PAD);
  }
  callout = checkCallout(flight) ?? callout;
};

const stepCruisePhysics = (dt: number): void => stepCruise(flight, dt);

/** Runs once per approach, from START, a rewind, or the end of a cruise. */
function beginApproach(): void {
  resetCallouts(flight);
  landing = null;
  callout = null;
  saidShortFinal = false;
  approachStarted = performance.now();
}

/** An unwritten line stays off the air in production. See content/radio.ts. */
function transmit(line: RadioLine): void {
  if (line.text === 'PLACEHOLDER' && !import.meta.env.DEV) return;
  playVoice(line.audio);
  useGame.getState().say(line.text, 5000);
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
    // Closer in on rails: with nothing to do but look, the long run-in is dead time.
    resetFlight(flight, RAILS ? REWIND_DISTANCE : START_DISTANCE);
    resetLoop();
  }, [camera]);

  useFrame(() => {
    const delta = frameClock.delta;
    const game = useGame.getState();
    const phase = game.phase;
    const atControls = phase === 'flying' || phase === 'landed';

    // Hands off in every phase nobody is flying in — otherwise a key held while
    // reading a chapter lifts the aircraft off the pad from behind the page.
    if (!atControls || game.overhead) clearInput(flight);
    else if (!RAILS) readInput(flight);
    else if (flight.onGround) clearInput(flight);
    else autopilot(flight, PAD);

    // Presses are always consumed, so one made in the wrong phase is dropped
    // rather than firing later. While a tween owns the camera nothing may change
    // phase under it, except the key that closes the chapter it opened.
    const busy = cameraOwnership.tweening || game.overhead;
    if (consumePress('KeyR') && atControls && !busy) {
      resetFlight(flight, REWIND_DISTANCE);
      resetLoop();
      beginApproach();
      game.setGrade(null);
      // The verdict banner else stays on screen through a rewound approach
      // that hasn't landed yet — "GREASER." reading over an aircraft still
      // 900m out and climbing.
      game.setRadio(null);
      useGame.setState(CHAPTER_UNREAD);
      game.setPhase('flying');
      return;
    }

    // One key, whatever the situation calls for.
    const action = busy ? null : contextAction(flight, phase, game.chapterRead);
    game.setPrompt(action);

    // The display is its own control: it opens the chapter however often it has been read,
    // where SPACE has moved on to offering the departure.
    if (consumePress('Display') && phase === 'landed' && !busy) {
      stamp(game.pad);
      useGame.setState(CHAPTER_OPEN);
    } else if (consumePress('Space')) {
      // Space closes the chapter too — the same key, still the only key.
      if (phase === 'chapter') game.setPhase('landed');
      else if (action === 'START') {
        beginApproach();
        transmit(RADIO[game.pad].cleared);
        game.setPhase('flying');
      } else if (action === 'OPEN CHAPTER') {
        stamp(game.pad);
        useGame.setState(CHAPTER_OPEN);
      } else if (action === 'DEPART') game.setPhase('board');
    }

    // Everything on the ground or on the menu holds the aircraft still, and the
    // approach starts when the player says so. The camera is still placed in the
    // seat throughout: the briefing is read looking out of the window.
    if (phase === 'cruise') {
      const wasOut = !cruise.arrived;
      alpha = advance(delta, stepCruisePhysics);
      if (wasOut && cruise.arrived) {
        game.arrive();
        transmit(RADIO[game.nextPad].briefing);
      }
      if (cruiseDone()) {
        beginApproach();
        transmit(RADIO[game.nextPad].cleared);
        game.setPhase('flying');
      }
    } else if (phase !== 'boot' && phase !== 'briefing' && !game.overhead) {
      alpha = advance(delta, stepPhysics);
    }

    const rotorTarget = phase === 'boot' ? 0 : flight.onGround && phase !== 'cruise' ? ROTOR_IDLE : 1;
    flight.rotor = damp(flight.rotor, rotorTarget, ROTOR_K, delta);

    const view = VIEWS[game.view];
    if (!view.orbit) stepSeatLook(delta, !RAILS);
    applyTransforms(camera, rig.current, alpha, cameraOwnership.tweening, game.view);

    if (landing) {
      if (import.meta.env.DEV) recordTouchdown();
      playTouchdown(landing.fpm);
      shake = reducedMotion() ? 0 : clamp(landing.fpm / 700, 0.08, 1) * SHAKE_MAX;
      game.setGrade(landing);
      game.setRadio(landing.verdict);
      game.setPhase('landed');
      logLanding(game.pad, landing.score);
      reportLanding(game.pad, landing, performance.now() - approachStarted);
      landing = null;
    } else if (phase === 'landed' && !flight.onGround) {
      // Lifted off again under their own steam. That is a new approach, not a
      // landing with the aircraft in the air.
      beginApproach();
      game.setGrade(null);
      game.setRadio(null);
      useGame.setState(CHAPTER_UNREAD);
      game.setPhase('flying');
    }

    if (callout) {
      playCallout(callout);
      game.say(CALLOUT_TEXT[callout], 1800);
      callout = null;
    }
    if (phase === 'flying') {
      if (!saidShortFinal && flight.distToPad < SHORT_FINAL) {
        saidShortFinal = true;
        transmit(RADIO[game.pad].shortFinal);
      }
      game.setLost(
        !flight.onGround && (flight.distToPad < -LOST_BEYOND || Math.abs(flight.latError) > LOST_ASIDE),
      );
    } else game.setLost(false);

    if (!cameraOwnership.tweening) {
      if (shake > 0.0005) {
        shake = damp(shake, 0, SHAKE_K, delta);
        shakeClock += delta;
        camera.position.y += Math.sin(shakeClock * SHAKE_RATE) * shake;
      }
      // Zero to MAX_SPEED, not MIN to MAX: a helicopter's floor is a hover, so
      // the FOV now reads all the way down to standing still. That is where
      // most of the sense of speed comes from on a pad approach — the frame
      // narrowing as you decelerate into the hover.
      const ratio = clamp(flight.speed / TUNING.MAX_SPEED, 0, 1);
      const base = camera.aspect < 1 ? FOV_PORTRAIT : FOV_BASE;
      camera.fov = damp(camera.fov, base + ratio * FOV_GAIN, FOV_K, delta);
      camera.updateProjectionMatrix();
    }
  });

  return <group ref={rig}>{children}</group>;
}

/**
 * Writes the interpolated aircraft state into the scene graph, and places the
 * camera for whichever view the player has chosen.
 *
 * The rig always carries the airframe's true attitude, so the aircraft is bolted
 * to the flight model no matter where the camera is standing. Only the camera
 * reads the view table.
 *
 * During the chapter the camera belongs to the GSAP tween in ChapterCamera, so
 * only the rig is updated — two owners writing one transform is how a camera
 * ends up fighting itself.
 */
function applyTransforms(
  camera: PerspectiveCamera,
  rig: Group | null,
  alpha: number,
  chapterOwnsCamera: boolean,
  viewId: ViewId,
): void {
  // Render between the last two physics steps. Without this, 60Hz physics on a
  // 144Hz display beats visibly.
  const x = lerp(flight.prevPos.x, flight.pos.x, alpha);
  const y = lerp(flight.prevPos.y, flight.pos.y, alpha);
  const z = lerp(flight.prevPos.z, flight.pos.z, alpha);
  const pitch = lerp(flight.prevPitch, flight.pitch, alpha);
  const roll = lerp(flight.prevRoll, flight.roll, alpha);
  const heading = lerp(flight.prevHeading, flight.heading, alpha);

  // heading + PI: the aircraft flies toward +Z and everything with a forward
  // axis looks down its own -Z, so it has to be turned around.
  if (rig) {
    rig.position.set(x, y + EYE_HEIGHT, z);
    rig.rotation.set(pitch, heading + Math.PI, -roll);
  }

  if (chapterOwnsCamera) return;

  const view = VIEWS[viewId];

  // Aim first: an orbiting view places itself relative to where it is looking,
  // so the rotation has to be settled before the position is worked out.
  camera.rotation.set(
    pitch - view.pitch + look.pitch,
    heading + Math.PI + look.yaw,
    -roll * view.rollGain,
  );

  // The rig's origin is the seat, which is what the table's offsets are from.
  _offset.set(view.dx, view.dy, view.dz);

  if (view.orbit) {
    // Fixed in the camera's own frame: dragging to look swings the camera
    // around the aircraft and the aircraft stays centred.
    _offset.applyEuler(camera.rotation);
  } else {
    // Fixed to the airframe: dragging to look turns the camera in place, the
    // way a head in a seat or a camera bolted to a nose does.
    _rigEuler.set(pitch, heading + Math.PI, -roll);
    _offset.applyEuler(_rigEuler);
  }

  camera.position.set(x + _offset.x, y + EYE_HEIGHT + _offset.y, z + _offset.z);
}
