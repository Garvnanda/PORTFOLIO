import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Vector3, type Group, type Object3D } from 'three';
import { fitModel } from './fitModel';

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
 * The pilot's eye, in the fitted model's own space: origin at the airframe's
 * footprint centre, y = 0 at the skids, nose toward -Z. `FORWARD` is confirmed
 * against the model, not assumed — the tail rotor sits at world Z ≈ +4.8 post-fit
 * and the windscreen at Z ≈ -2.5, so nose-toward-`-Z` is correct to within 2°.
 *
 * `Box3.setFromObject` over these meshes does measure correctly here, despite
 * every mesh being a `SkinnedMesh` bound to one root joint — the skeleton never
 * moves from bind pose (only the rotor bones are driven, in `useFrame` below),
 * so bind pose *is* the current pose. That was the earlier, wrong assumption.
 *
 * Measured from the two front-seat meshes (`Object_13`/`Object_15`, a
 * symmetric pair either side of the centreline): seat top ≈ y 1.78, seat
 * depth centred at z -2.86. `x` picks the right-hand seat.
 *
 * Still a single point, not a modelled eye-relief — nudge while looking at
 * `?demo=heli` if it reads wrong. Nothing else depends on these three numbers.
 */
export const SEAT = { x: 0.3, y: 1.85, z: -3.15 } as const; // m

/** Nose direction in the same space. */
export const FORWARD = { x: 0, y: 0, z: -1 } as const;

/** Mount-time scratch. Nothing here is touched from the frame loop. */
const _eye = new Vector3();
const _forward = new Vector3();

interface HelicopterProps {
  /** Rotor speed as a fraction of flight RPM. 0 = stopped, 1 = spinning up. */
  rotor?: number;
  showCrew?: boolean;
  /**
   * Called once the model is fitted, with the pilot's eye point and the
   * aircraft's forward direction, both in the aircraft's own space — the
   * caller adds whatever the airframe is sitting on.
   */
  onEye?: (eye: Vector3, forward: Vector3) => void;
}

export function Helicopter({ rotor = 1, showCrew = true, onEye }: HelicopterProps) {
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
    // Both blades are bones inside a skinned mesh, so this rotates the joint
    // and the skin follows. Rotating the mesh node would do nothing visible.
    if (main.current) main.current.rotation.z += MAIN_RATE * rotor * dt;
    if (tail.current) tail.current.rotation.x += MAIN_RATE * TAIL_RATIO * rotor * dt;
  });

  return (
    <group ref={root}>
      <primitive object={scene} />
    </group>
  );
}

useGLTF.preload(MODEL, DRACO);
