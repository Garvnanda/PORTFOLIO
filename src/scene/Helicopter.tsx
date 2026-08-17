import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Vector3, type Group, type Object3D } from 'three';
import { fitModel } from './fitModel';
import { flight } from '../sim/state';
import { SEAT } from './views';

/**
 * The aircraft: a Eurocopter EC135, CC-BY-4.0 by GRIP420 on Sketchfab.
 * Credit line lives in `content/credits.ts` — the licence requires it on the
 * page, not just in a comment.
 *
 * The model ships an `AnimationMixer` track for the rotors, which is not used.
 * The blades are driven from code instead: rotor speed then follows engine
 * state (spin-up, spin-down, droop under load) instead of running at one baked
 * rate forever, and there is no mixer to update every frame.
 *
 * The axes below are not guesses — they are read off that unused track. The
 * main rotor's keyframes rotate about local Z and the tail rotor's about local
 * X, because the model came through an FBX conversion that left the bones in
 * their original orientation.
 */
const MODEL = '/models/ec135.glb';
/** three ships the decoder; serving it locally keeps the boot offline-safe. */
const DRACO = '/draco/gltf/';

/** EC135 fuselage, nose to tail boom. Used to scale the download into metres. */
const LENGTH = 12.2; // m

/** Main rotor at flight RPM: 395 rpm on the real aircraft. */
const MAIN_RPM = 395;
const MAIN_RATE = (MAIN_RPM / 60) * Math.PI * 2; // rad/s
/** The fenestron turns far faster than the main rotor — roughly 5.7:1. */
const TAIL_RATIO = 5.7;

/**
 * Crew figures ship inside the model, seated. They are worth keeping in an
 * exterior view and have to go in the cockpit view, because the pilot's head
 * would be rendered around the camera.
 */
const CREW_ROOTS = ['ResucePilot_Final1', 'ResucePilot_Final2'];

/**
 * Nose direction in the fitted model's own space — confirmed against the model
 * rather than assumed: post-fit the tail rotor sits at z ≈ +5.4 and the nose
 * tip at z ≈ -4.3. The seat and the other two camera views live in
 * `scene/views.ts`, measured in the same space.
 */
export const FORWARD = { x: 0, y: 0, z: -1 } as const;

/** Mount-time scratch. Nothing here is touched from the frame loop. */
const _eye = new Vector3();
const _forward = new Vector3();

interface HelicopterProps {
  /**
   * Rotor speed as a fraction of flight RPM, 0..1. Omit it — the default —
   * and the blades follow the live sim (`flight.rotorSpeed`): spun up while
   * flying, wound down slowly once parked. Pass a number to override that,
   * which is what `?demo=heli` does — it has no flight model to read, so its
   * own ROTOR button drives this directly.
   */
  rotor?: number;
  showCrew?: boolean;
  /**
   * Called once the model is fitted, with the pilot's eye point and the
   * aircraft's forward direction, both in the aircraft's own space — the
   * caller adds whatever the airframe is sitting on.
   */
  onEye?: (eye: Vector3, forward: Vector3) => void;
}

export function Helicopter({ rotor, showCrew = true, onEye }: HelicopterProps) {
  const root = useRef<Group>(null);
  const main = useRef<Object3D | null>(null);
  const tail = useRef<Object3D | null>(null);
  const { scene } = useGLTF(MODEL, DRACO);

  useEffect(() => {
    if (!root.current) return;
    fitModel(root.current, LENGTH);
    main.current = scene.getObjectByName('Rotor_Main_01') ?? null;
    tail.current = scene.getObjectByName('Rotor_Rear_02') ?? null;

    if (onEye) {
      _eye.set(SEAT.x, SEAT.y, SEAT.z);
      _forward.set(FORWARD.x, FORWARD.y, FORWARD.z);
      onEye(_eye, _forward);
    }
  }, [scene, onEye]);

  useEffect(() => {
    for (const name of CREW_ROOTS) {
      const crew = scene.getObjectByName(name);
      if (crew) crew.visible = showCrew;
    }
  }, [scene, showCrew]);

  useFrame((_state, dt) => {
    // `rotor` overrides when the caller passed one (the demo viewer); the main
    // app never does, so this reads the live sim value every frame.
    const speed = rotor ?? flight.rotorSpeed;
    // Both blades are bones inside a skinned mesh, so this rotates the joint
    // and the skin follows. Rotating the mesh node would do nothing visible.
    if (main.current) main.current.rotation.z += MAIN_RATE * speed * dt;
    if (tail.current) tail.current.rotation.x += MAIN_RATE * TAIL_RATIO * speed * dt;
  });

  return (
    <group ref={root}>
      <primitive object={scene} />
    </group>
  );
}

useGLTF.preload(MODEL, DRACO);
