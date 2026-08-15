import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, PerspectiveCamera } from 'three';
import { clamp, damp, lerp, stepFlight, TUNING } from '../sim/flightModel';
import { advance, resetLoop } from '../sim/loop';
import { cameraOwnership } from './ChapterCamera';
import { correct } from '../sim/corridor';
import { SEAT } from './Helicopter';
import { contextAction } from '../sim/context';
import { grade } from '../sim/grading';
import { checkGround } from '../sim/ground';
import { consumePress, initInput, readInput } from '../sim/input';
import { applyDefaults } from '../sim/presets';
import { REWIND_DISTANCE, RUNWAY } from '../sim/runway';
import { flight, resetFlight } from '../sim/state';
import { useGame } from '../store/useGame';
import { recordTouchdown } from '../ui/coldRun';

/**
 * Eye height above `flight.pos.y`, which tracks the skid-contact altitude.
 * Sourced from the EC135's own seat geometry (`SEAT.y` in `Helicopter.tsx`)
 * rather than a guessed constant — the two must agree, since the rig's origin
 * is where the model's `-SEAT` offset (in `App.tsx`) puts the pilot's eye.
 */
const EYE_HEIGHT = SEAT.y; // m

/**
 * How much of the aircraft's bank the view inherits. 1.0 = bolted to the
 * airframe, which is what a pilot's head does. TECHNICAL.md specifies 0.15,
 * which leaves the horizon nearly level in a 34° turn — revisit once there is a
 * cockpit frame in Phase 3 to reference against.
 */
const ROLL_VIEW_GAIN = 1.0;

/**
 * How far the pilot's gaze sits below the aircraft's own pitch axis.
 *
 * Pilots do not stare at the horizon — they look over the glareshield and down
 * across the panel, and every cockpit-view sim frames it that way. Without this
 * the panel and yoke fall off the bottom of the viewport and the only fix is to
 * build a cockpit at the wrong scale to compensate. Measured off the owner's
 * reference footage, where the horizon sits at 34% of frame height rather than
 * the 50% a level camera would put it at.
 *
 * NOTE: this is a *feel* constant, not just a framing one. It changes where the
 * runway sits during the approach. Applied to the camera only — the rig keeps
 * the airframe's true attitude, so the cockpit stays bolted to the aircraft.
 *
 * PARKED 2026-08-12 at 0. It exists only to frame the glareshield and panel,
 * and the code-built cockpit is commented out of App.tsx while the owner
 * evaluates the Sketchfab embed. With no cockpit to frame it just aims the view
 * at the ground and changes an approach feel the owner already signed off in
 * Phase 1. Restore to 12 alongside the cockpit.
 */
const VIEW_PITCH = (-18 * Math.PI) / 180; // rad, downward (negative = up)

/** FOV opens up with speed. The cheapest possible sense of acceleration. */
const FOV_BASE = 62; // deg
const FOV_GAIN = 6; // deg at full speed
const FOV_K = 2; // 1/s

/** Module scope, not per frame: a closure here would allocate 60 times a second. */
const stepPhysics = (dt: number): void => {
  stepFlight(flight, dt);
  correct(flight, RUNWAY, dt);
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
      game.setPhase('flying');
    }

    // One key, whatever the situation calls for.
    const action = contextAction(flight, phase);
    game.setPrompt(action);

    if (consumePress('Space')) {
      // Space closes the chapter too — the same key, still the only key.
      if (phase === 'chapter') game.setPhase('landed');
      else if (action === 'START') game.setPhase('flying');
      else if (action === 'GEAR DOWN') flight.gearDown = true;
      else if (action === 'GEAR UP') flight.gearDown = false;
      else if (action === 'OPEN CHAPTER') game.setPhase('chapter');
    }

    // The briefing holds the aircraft still — the approach starts when the
    // player says so, not while they are still reading. The camera is still
    // placed in the seat throughout: the briefing is read looking out of the
    // window at the approach, not from wherever the renderer put the camera.
    const alpha = phase === 'briefing' ? 1 : advance(delta, stepPhysics);
    applyTransforms(camera, rig.current, alpha, cameraOwnership.tweening);

    if (flight.justTouched) {
      if (import.meta.env.DEV) recordTouchdown();
      const result = grade(flight, RUNWAY);
      game.setGrade(result);
      game.setRadio(result.verdict);
      game.setPhase('landed');
    }

    if (!cameraOwnership.tweening) {
      const ratio = clamp(
        (flight.speed - TUNING.MIN_SPEED) / (TUNING.MAX_SPEED - TUNING.MIN_SPEED),
        0,
        1,
      );
      camera.fov = damp(camera.fov, FOV_BASE + ratio * FOV_GAIN, FOV_K, delta);
      camera.updateProjectionMatrix();
    }

    return undefined;
  });

  return <group ref={rig}>{children}</group>;
}

/**
 * Writes the interpolated aircraft state into the scene graph.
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
    rig.rotation.set(pitch, heading + Math.PI, -roll * ROLL_VIEW_GAIN);
  }

  if (chapterOwnsCamera) return;

  camera.position.set(x, y + EYE_HEIGHT, z);
  camera.rotation.set(pitch - VIEW_PITCH, heading + Math.PI, -roll * ROLL_VIEW_GAIN);
}
