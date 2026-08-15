import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Perf } from 'r3f-perf';
import { Vector3 } from 'three';
import { Helicopter } from '../scene/Helicopter';
import { Helipad } from '../scene/Helipad';
import { CREDITS } from '../content/credits';

/**
 * Asset viewer for the helicopter pivot. Reachable at `?demo=heli`.
 *
 * Deliberately NOT the sim: no flight model, no corridor, no phase machine, no
 * fixed timestep. Its only job is to answer "does this look good enough to
 * build a portfolio around" before `sim/` is rewritten from fixed-wing to
 * rotary — which is a one-way door.
 *
 * Delete this file once the pivot lands or is abandoned. It is a fixture.
 */

/** Pad top surface, measured off the fitted model. The aircraft sits on it. */
const PAD_TOP = 1.35; // m

const SKY = '#9db4c8';

type View = 'orbit' | 'cockpit';

const _target = new Vector3();

/** How far below the horizon the seated view looks — over the panel, not at it. */
const GAZE_DROP = 0.5; // m at 8m ahead

interface Seat {
  eye: Vector3;
  forward: Vector3;
}

/**
 * Moves the camera when the view changes, and hands the orbit controls a new
 * pivot to match. Look-around then works the same way in both views — from
 * outside the aircraft in one, from the seat in the other.
 */
function ViewCamera({
  view,
  seat,
  controls,
}: {
  view: View;
  seat: Seat | null;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;

    if (view === 'cockpit' && seat) {
      // The seat arrives in the aircraft's own space; the aircraft is standing
      // on the pad.
      camera.position.set(seat.eye.x, seat.eye.y + PAD_TOP, seat.eye.z);
      _target.copy(camera.position).addScaledVector(seat.forward, 8);
      _target.y -= GAZE_DROP;
      orbit.target.copy(_target);
    } else {
      camera.position.set(14, 7, 16);
      orbit.target.set(0, 2.5, 0);
    }
    orbit.update();
  }, [view, seat, camera, controls]);

  return null;
}

export function HeliDemo() {
  const [view, setView] = useState<View>('orbit');
  const [rotorOn, setRotorOn] = useState(true);
  const [seat, setSeat] = useState<Seat | null>(null);
  const controls = useRef<OrbitControlsImpl>(null);
  // Fires once per model load; the vectors are copied because the caller
  // reuses its own scratch.
  const seatSeen = useRef(false);
  const onEye = useCallback((eye: Vector3, forward: Vector3) => {
    if (seatSeen.current) return;
    seatSeen.current = true;
    setSeat({ eye: eye.clone(), forward: forward.clone() });
  }, []);

  const cockpit = view === 'cockpit';

  return (
    <>
      <Canvas dpr={[1, 1.5]} camera={{ position: [14, 7, 16], fov: 50, near: 0.05, far: 2000 }}>
        <Perf position="bottom-left" />
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, 60, 400]} />

        {/* Lighting is placeholder: no bake, no shadow casters, nothing tuned.
            Phase 3's real pass replaces this. */}
        <hemisphereLight args={['#cfe0ee', '#4d5158', 2.2]} />
        <directionalLight position={[18, 26, 12]} intensity={2.6} />
        <directionalLight position={[-14, 8, -16]} intensity={0.7} />

        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[2000, 2000]} />
          <meshStandardMaterial color="#5c6a58" />
        </mesh>

        <Suspense fallback={null}>
          <Helipad />
          <group position-y={PAD_TOP}>
            {/* The crew figures are the right call in an exterior view and
                impossible in the cockpit — the pilot's own head would be
                rendered around the camera. */}
            <Helicopter rotor={rotorOn ? 1 : 0} showCrew={!cockpit} onEye={onEye} />
          </group>
        </Suspense>

        {/* Where the cockpit camera sits, shown in the orbit view so the seat
            can be checked against the airframe rather than guessed at. */}
        {seat && !cockpit && (
          <mesh position={[seat.eye.x, seat.eye.y + PAD_TOP, seat.eye.z]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshBasicMaterial color="#ff2d55" />
          </mesh>
        )}

        <ViewCamera view={view} seat={seat} controls={controls} />
        <OrbitControls ref={controls} makeDefault />
      </Canvas>

      <div className="demo-bar">
        <button onClick={() => setView('orbit')} data-active={!cockpit}>
          ORBIT
        </button>
        <button onClick={() => setView('cockpit')} data-active={cockpit}>
          COCKPIT
        </button>
        <button onClick={() => setRotorOn((on) => !on)} data-active={rotorOn}>
          ROTOR
        </button>
        <span className="demo-readout">
          seat{' '}
          {seat
            ? seat.eye
                .toArray()
                .map((v) => v.toFixed(2))
                .join(' / ')
            : '—'}
        </span>
      </div>

      {/* CC-BY: the credit has to be on the page, not just in the repo. */}
      <footer className="credits">
        {CREDITS.map((c) => (
          <span key={c.url}>
            <a href={c.url} target="_blank" rel="noreferrer">
              {c.title}
            </a>{' '}
            by {c.author} — {c.licence}
          </span>
        ))}
      </footer>
    </>
  );
}
