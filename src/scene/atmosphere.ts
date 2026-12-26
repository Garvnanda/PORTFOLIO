import { Color, Vector3 } from 'three';

/**
 * The light as it is right now. One set of objects, allocated once and written by
 * `Lighting.tsx`; the sky, ground and lamp shaders hold these same objects as
 * their uniforms, so the change from day to night is a handful of colour lerps and
 * nothing is recompiled or re-uploaded.
 */
export const atmosphere = {
  horizon: { value: new Color() },
  zenith: { value: new Color() },
  /** What the hour is painted in, for the boards and the decks. */
  side: { value: new Color() },
  sunDir: { value: new Vector3(0, 1, 0) },
  sun: { value: new Color() },
  halo: { value: 0 },
  sunLight: { value: 0 },
  /** Light from the sky as a whole. */
  fill: { value: new Color() },
  fieldA: { value: new Color() },
  fieldB: { value: new Color() },
  fogNear: { value: 500 },
  fogFar: { value: 5000 },
  clouds: { value: 0 },
  stars: { value: 0 },
  lamps: { value: 0 },
  /** The two lamps under the nose: where they are and which way each points. */
  beamAt: { value: new Vector3() },
  landingDir: { value: new Vector3(0, -1, 0) },
  searchDir: { value: new Vector3(0, -1, 0) },
  /** 0..1 daylight: sun on the streets, white in the clouds. */
  day: { value: 0 },
  /** 0..1 how hard it is raining. */
  rain: { value: 0 },
};
