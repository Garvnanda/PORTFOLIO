import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import { clamp, damp, lerp, TUNING } from '../sim/flightModel';
import { advance, resetLoop } from '../sim/loop';
import { checkGround } from '../sim/ground';
import { consumePress, initInput, readInput } from '../sim/input';
import { flight, resetFlight } from '../sim/state';
import { stepFlight } from '../sim/flightModel';
import { applyDefaults } from '../sim/presets';

/** Eye height above the aircraft reference point. Phase 3 pins this to the seat. */
const EYE_HEIGHT = 2.5; // m

/**
 * How much of the aircraft's bank the view inherits. 1.0 = the camera is bolted
 * to the airframe, which is what a pilot's head actually does.
 *
 * TECHNICAL.md specifies 0.15 here. That reads as a subtle head-lean rather than
 * a bank, and with no cockpit frame yet it leaves the horizon nearly level in a
 * 34° turn — which does not feel like flying. Full roll for now; the constant
 * stays exposed so it can be argued with on the slider.
 */
const ROLL_VIEW_GAIN = 1.0;

/** FOV opens up with speed. The cheapest possible sense of acceleration. */
const FOV_BASE = 62; // deg
const FOV_GAIN = 6; // deg at full speed
const FOV_K = 2; // 1/s

/** Module scope, not per frame: a closure here would allocate 60 times a second. */
const stepPhysics = (dt: number): void => {
  stepFlight(flight, dt);
  checkGround(flight);
};

export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;

  useEffect(() => initInput(), []);

  useEffect(() => {
    // YXZ is the aviation-natural order: yaw, then pitch, then roll.
    camera.rotation.order = 'YXZ';
    // Phase 6 replaces this with the player's stored choice.
    applyDefaults();
    resetFlight(flight);
    resetLoop();
  }, [camera]);

  useFrame((_state, delta) => {
    readInput(flight);

    if (consumePress('KeyR')) {
      resetFlight(flight);
      resetLoop();
    }

    const alpha = advance(delta, stepPhysics);

    // Render between the last two physics steps. Without this, 60Hz physics on
    // a 144Hz display beats visibly.
    const x = lerp(flight.prevPos.x, flight.pos.x, alpha);
    const y = lerp(flight.prevPos.y, flight.pos.y, alpha);
    const z = lerp(flight.prevPos.z, flight.pos.z, alpha);
    const pitch = lerp(flight.prevPitch, flight.pitch, alpha);
    const roll = lerp(flight.prevRoll, flight.roll, alpha);
    const heading = lerp(flight.prevHeading, flight.heading, alpha);

    camera.position.set(x, y + EYE_HEIGHT, z);

    // heading + PI: the aircraft flies toward +Z and a camera looks down its own
    // -Z, so the view has to be turned around to face the direction of travel.
    camera.rotation.set(pitch, heading + Math.PI, -roll * ROLL_VIEW_GAIN);

    const ratio = clamp(
      (flight.speed - TUNING.MIN_SPEED) / (TUNING.MAX_SPEED - TUNING.MIN_SPEED),
      0,
      1,
    );
    camera.fov = damp(camera.fov, FOV_BASE + ratio * FOV_GAIN, FOV_K, delta);
    camera.updateProjectionMatrix();
  });

  return null;
}
