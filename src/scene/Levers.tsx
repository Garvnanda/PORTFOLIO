import { useEffect, useMemo } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Box3, Matrix4, Ray, Vector3, type BufferGeometry, type Intersection, type Mesh, type Raycaster } from 'three';
import { playSwitch } from '../audio/sound';
import { turnAuthority } from '../sim/flightModel';
import { grip, letGo } from '../sim/input';
import { drag } from '../sim/look';
import { flight } from '../sim/state';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { LEVER_MATERIAL, LEVERS, leverTurn } from './aircraft';
import { frameClock } from './frameClock';

/**
 * The sticks, the collectives and the pedals. They stand where the flight controls stand,
 * whoever is working them: the keys, the autopilot, or the pointer, which can take hold of
 * one and fly with it. Both crew's are linked, as they are in the real one.
 */
const STICK = 0.24; // rad, from the middle to either stop
const COLLECTIVE = 0.17; // rad
const PEDAL = 0.2; // rad
const FOLLOW_K = 9; // 1/s, a hand's quickness
/** Of dragging, for a lever to reach its stop. */
const REACH = 120; // px
const at = { pitch: 0, roll: 0, lift: 0, yaw: 0 };
let pointed = -1;
let held = -1;

function follow(): void {
  const k = 1 - Math.exp(-FOLLOW_K * frameClock.delta);
  at.pitch += (flight.inPitch - at.pitch) * k;
  at.roll += (flight.inRoll - at.roll) * k;
  at.lift += (flight.collective - at.lift) * k;
  // Feet keep a turn tidy, so they move in one whether or not anybody pushed.
  at.yaw += (Math.max(-1, Math.min(1, flight.inYaw + flight.roll * turnAuthority(flight.speed) * 1.6)) - at.yaw) * k;
  for (let i = 0; i < LEVERS.length; i++) {
    const { kind } = LEVERS[i];
    const turn = leverTurn.value[i];
    if (kind === 'cyclic') {
      turn.x = at.pitch * STICK;
      turn.z = -at.roll * STICK;
    } else if (kind === 'collective') turn.x = at.lift * COLLECTIVE;
    else turn.x = (i % 2 ? -1 : 1) * at.yaw * PEDAL; // the right one goes away as the left one comes
    turn.y += ((i === pointed || i === held ? 1 : 0) - turn.y) * k;
  }
}

/** A stick is taken by its grip, not by the shaft that goes into the floor. */
const BOXES = LEVERS.map((l) => {
  const box = new Box3(new Vector3(...l.min), new Vector3(...l.max)).expandByScalar(0.01);
  if (l.kind === 'cyclic') box.min.y = 1.45;
  return box;
});
const _inverse = new Matrix4();
const _ray = new Ray();
const _hit = new Vector3();

function pick(this: Mesh, caster: Raycaster, hits: Intersection[]): void {
  const { view, phase } = useGame.getState();
  if (view !== 'first' || (phase !== 'flying' && phase !== 'landed')) return;
  _inverse.copy(this.matrixWorld).invert();
  _ray.copy(caster.ray).applyMatrix4(_inverse);
  for (let i = 0; i < BOXES.length; i++) {
    if (!_ray.intersectBox(BOXES[i], _hit)) continue;
    const distance = _hit.distanceTo(_ray.origin);
    hits.push({ distance, point: _hit.clone().applyMatrix4(this.matrixWorld), object: this, instanceId: i });
  }
}

function point(index: number): void {
  pointed = index;
  drag.busy = index >= 0;
  document.body.style.cursor = held >= 0 ? 'grabbing' : index >= 0 ? 'grab' : '';
  const hover = index < 0 ? null : `l${index}`;
  if (useCockpit.getState().hover !== hover) useCockpit.setState({ hover });
}

let fromX = 0;
let fromY = 0;
const reach = (px: number): number => Math.max(-1, Math.min(1, px / REACH));

function haul(e: PointerEvent): void {
  if (held < 0) return;
  const [x, y] = [reach(e.clientX - fromX), reach(e.clientY - fromY)];
  const { kind } = LEVERS[held];
  if (kind === 'cyclic') {
    grip.roll = x;
    grip.pitch = y; // toward you is nose up
  } else if (kind === 'collective') grip.lift = -y;
  else grip.yaw = x;
}

function release(): void {
  held = -1;
  drag.held = false;
  letGo();
  point(-1);
  removeEventListener('pointermove', haul);
  for (const end of ['pointerup', 'pointercancel', 'blur']) removeEventListener(end, release);
}

function grab(e: ThreeEvent<PointerEvent>): void {
  if (e.instanceId === undefined || e.button !== 0) return;
  e.stopPropagation();
  held = e.instanceId;
  [fromX, fromY] = [e.clientX, e.clientY];
  drag.held = true; // Before the window hears of it, and takes it for a look around.
  point(held);
  playSwitch('big');
  navigator.vibrate?.(8);
  addEventListener('pointermove', haul);
  for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, release);
}

export function Levers({ geometry, visible }: { geometry: BufferGeometry; visible: boolean }) {
  useEffect(() => release, []);
  useFrame(follow);
  const events = useMemo(
    () => ({
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (held < 0) point(e.buttons ? -1 : (e.instanceId ?? -1));
      },
      onPointerOut: () => held < 0 && point(-1),
      onPointerDown: grab,
    }),
    [],
  );
  return <mesh name="levers" geometry={geometry} material={LEVER_MATERIAL} raycast={pick} renderOrder={-2} frustumCulled={false} visible={visible} {...events} />;
}
