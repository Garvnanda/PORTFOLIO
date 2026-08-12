import { useMemo } from 'react';
import { BoxGeometry, Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PARTS, type PartMaterial } from './cockpitParts';

/**
 * The cockpit shell.
 *
 * Geometry is written in code rather than imported from a model. A flight deck
 * is thirty boxes, and thirty boxes cost nothing to download, nothing to
 * decode, and are retunable by editing a number instead of round-tripping
 * through Blender. The realism budget is spent on materials and on the
 * displays, which is where it actually shows.
 *
 * Parts are merged by material at mount, so the whole shell is five draw calls
 * regardless of how many boxes the part list grows to. The merge happens once —
 * `useMemo` with no dependencies — and never in the frame loop.
 */

/**
 * Sampled from the owner's reference footage rather than picked by eye. A
 * flight deck is almost monochrome; the interest comes from how the same grey
 * reads at different angles to the light, not from hue.
 */
const COLORS: Record<PartMaterial, string> = {
  /** Window frame and posts — the palest surface, catching sky. */
  frame: '#7f8b99',
  /** The glareshield is deliberately near-black: it exists to stop reflections. */
  glare: '#2b2f34',
  /** Panel faces and consoles. */
  panel: '#5e646d',
  /** Unlit display glass. Phase 3's later passes light these properly. */
  screen: '#0b111a',
  /** Yoke, switch strips, roof — the shadowed hardware. */
  dark: '#1e2227',
  /** Knobs, levers, lips — the parts that catch a highlight and give scale. */
  trim: '#98a2ad',
  /** Attitude indicator sky. */
  sky: '#1f6fc4',
  /** Attitude indicator ground. */
  ground: '#7a5326',
  /** Horizon bar and track lines. */
  line: '#e6ebf0',
  /** Symbology — tapes, compass arcs, bugs. */
  glow: '#33d17a',
};

/**
 * Display content is drawn unlit. A screen that takes the room's lighting reads
 * as painted-on plastic; one that ignores it reads as emitting light, which is
 * what an instrument does. Everything else is Lambert so it keeps its shape.
 */
const UNLIT: ReadonlySet<PartMaterial> = new Set<PartMaterial>(['sky', 'ground', 'line', 'glow']);

/** Reused while building the merge. Module scope so the loop below is allocation-free. */
const _matrix = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3(1, 1, 1);

/**
 * One unit cube, transformed per part. Reusing a single source geometry keeps
 * the merge cheap and means every box shares vertex layout, which is what
 * `mergeGeometries` needs anyway.
 */
function buildMerged(mat: PartMaterial): BufferGeometry | null {
  const geometries: BufferGeometry[] = [];

  for (const part of PARTS) {
    if (part.mat !== mat) continue;

    const box = new BoxGeometry(part.size[0], part.size[1], part.size[2]);
    _pos.set(part.pos[0], part.pos[1], part.pos[2]);
    _euler.set(part.rot?.[0] ?? 0, part.rot?.[1] ?? 0, part.rot?.[2] ?? 0);
    _quat.setFromEuler(_euler);
    box.applyMatrix4(_matrix.compose(_pos, _quat, _scale));
    geometries.push(box);
  }

  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries);
  // The sources have served their purpose; the merge copied their attributes.
  for (const g of geometries) g.dispose();
  return merged;
}

const MATERIALS = Object.keys(COLORS) as PartMaterial[];

export function Cockpit() {
  const merged = useMemo(() => MATERIALS.map((mat) => [mat, buildMerged(mat)] as const), []);

  return (
    <>
      {/*
        Two lights, neither casting a shadow — the budget allows zero realtime
        shadow casters. Hemisphere alone gives the panel its shape: sky above,
        ground bounce below, which is exactly the lighting a cockpit sits in.
        Phase 3's bake replaces this with lightmaps.
      */}
      <hemisphereLight args={['#cfe0f2', '#6b6152', 3.4]} />
      <directionalLight position={[0.4, 0.8, -1]} intensity={1.4} />
      {/* Fill from the side glass, so the left console is not a black hole. */}
      <directionalLight position={[-1, 0.2, 0.3]} intensity={0.5} />

      {merged.map(([mat, geometry]) =>
        geometry === null ? null : (
          <mesh key={mat} geometry={geometry}>
            {UNLIT.has(mat) ? (
              <meshBasicMaterial color={COLORS[mat]} toneMapped={false} />
            ) : (
              <meshLambertMaterial color={COLORS[mat]} />
            )}
          </mesh>
        ),
      )}
    </>
  );
}
