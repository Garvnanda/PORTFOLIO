import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Euler, Vector3, type Group, type PerspectiveCamera } from 'three';
import { clamp, damp, lerp, stepFlight, TUNING } from '../sim/flightModel';
import { advance, resetLoop } from '../sim/loop';
import { cameraOwnership } from './ChapterCamera';
import { correct } from '../sim/approach';
import { SEAT, VIEWS, type ViewId } from './views';
import { contextAction } from '../sim/context';
import { grade } from '../sim/grading';
import { checkGround } from '../sim/ground';
import { consumePress, initInput, readInput } from '../sim/input';
import { initLook, look } from '../sim/look';
import { applyDefaults } from '../sim/presets';
import { PAD, REWIND_DISTANCE } from '../sim/pad';
import { flight, resetFlight } from '../sim/state';
import { useGame } from '../store/useGame';
import { recordTouchdown } from '../ui/coldRun';

/**
 * Eye height above `flight.pos.y`, which tracks the skid-contact altitude.
 * Sourced from the EC135's own seat geometry (`SEAT.y` in `scene/views.ts`)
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
const FOV_GAIN = 6; // deg at full speed
const FOV_K = 2; // 1/s

/** Module scope, not per frame: a closure here would allocate 60 times a second. */
const stepPhysics = (dt: number): void => {
  stepFlight(flight, dt);
  correct(flight, PAD, dt);
  checkGround(flight);
};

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
    // Phase 6 replaces this with the player's stored choice.
    applyDefaults();
    resetFlight(flight);
    resetLoop();
  }, [camera]);

  useFrame((_state, delta) => {
    const game = useGame.getState();
    const phase = game.phase;

    readInput(flight);

    if (consumePress('KeyR')) {
      resetFlight(flight, REWIND_DISTANCE);
      resetLoop();
      game.setGrade(null);
      // The verdict banner else stays on screen through a rewound approach
      // that hasn't landed yet — "GREASER." reading over an aircraft still
      // 900m out and climbing.
      game.setRadio(null);
      game.setPhase('flying');
    }

    // One key, whatever the situation calls for.
    const action = contextAction(flight, phase);
    game.setPrompt(action);

    if (consumePress('Space')) {
      // Space closes the chapter too — the same key, still the only key.
      if (phase === 'chapter') game.setPhase('landed');
      else if (action === 'START') game.setPhase('flying');
      else if (action === 'OPEN CHAPTER') game.setPhase('chapter');
    }

    // The briefing holds the aircraft still — the approach starts when the
    // player says so, not while they are still reading. The camera is still
    // placed in the seat throughout: the briefing is read looking out of the
    // window at the approach, not from wherever the renderer put the camera.
    const alpha = phase === 'briefing' ? 1 : advance(delta, stepPhysics);
    applyTransforms(camera, rig.current, alpha, cameraOwnership.tweening, game.view);

    if (flight.justTouched) {
      if (import.meta.env.DEV) recordTouchdown();
      const result = grade(flight, PAD);
      game.setGrade(result);
      game.setRadio(result.verdict);
      game.setPhase('landed');
    }

    if (!cameraOwnership.tweening) {
      // Zero to MAX_SPEED, not MIN to MAX: a helicopter's floor is a hover, so
      // the FOV now reads all the way down to standing still. That is where
      // most of the sense of speed comes from on a pad approach — the frame
      // narrowing as you decelerate into the hover.
      const ratio = clamp(flight.speed / TUNING.MAX_SPEED, 0, 1);
      camera.fov = damp(camera.fov, FOV_BASE + ratio * FOV_GAIN, FOV_K, delta);
      camera.updateProjectionMatrix();
    }

    return undefined;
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
