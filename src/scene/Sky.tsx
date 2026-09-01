import { BackSide, Color } from 'three';

/**
 * Phase 3's sky: a two-colour vertical gradient on a dome, replacing the flat
 * `<color attach="background">` Phase 1 shipped with. TECHNICAL.md offers
 * "gradient or HDRI + cloud planes" — gradient chosen, clouds skipped. A cloud
 * layer needs either a texture (an asset this project doesn't have a licensed
 * source for yet) or a procedural noise shader worth its own tuning pass; a
 * clean gradient is the honest stopping point for one sitting, not a
 * placeholder for cloud planes to land in later without revisiting this file.
 *
 * **`HORIZON` must equal `World.tsx`'s fog colour.** That is what makes the
 * 6km draw-distance cut invisible — the fog fades geometry into exactly the
 * colour the sky already is at that height, so the cut reads as atmosphere,
 * not as a wall. Exported so `World.tsx` sets its fog from this value instead
 * of the two constants being able to drift apart.
 */
export const HORIZON = new Color('#8e9aa6');
const ZENITH = new Color('#3f5c7c');

/**
 * Sits outside the 6km fog range so nothing fogs *into* visible dome geometry,
 * and inside the 25000m camera far-plane with room to spare. Not chased to the
 * camera — the flight area is a couple of kilometres across at most, which is
 * negligible parallax against a 20km dome, so a static world-origin sphere is
 * the honest cost/complexity trade rather than a camera-follow rig for an
 * error nobody will see.
 */
const RADIUS = 20000; // m

/**
 * Low-poly on purpose: this is background geometry seen only as smooth colour,
 * never edge-on. 24x16 is cheap (well under a thousand triangles) and a facet
 * would only show if the gradient itself had a hard edge, which it doesn't.
 */
const SEGMENTS_W = 24;
const SEGMENTS_H = 16;

/**
 * How far up the dome (in world-space normalised height, -1..1) the gradient
 * runs. Below `LOW` is flat horizon colour — the ground plane covers that
 * region anyway, so there is nothing to gain from gradients heading toward
 * black underground. Above `HIGH` is flat zenith colour, so directly overhead
 * doesn't keep drifting toward some unplanned third colour.
 */
const LOW = -0.05;
const HIGH = 0.55;

const VERTEX = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 horizon;
  uniform vec3 zenith;
  uniform float low;
  uniform float high;
  varying vec3 vWorldPosition;
  void main() {
    float h = normalize(vWorldPosition).y;
    float t = smoothstep(low, high, h);
    gl_FragColor = vec4(mix(horizon, zenith, t), 1.0);
  }
`;

export function Sky() {
  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[RADIUS, SEGMENTS_W, SEGMENTS_H]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        uniforms={{
          horizon: { value: HORIZON },
          zenith: { value: ZENITH },
          low: { value: LOW },
          high: { value: HIGH },
        }}
      />
    </mesh>
  );
}
