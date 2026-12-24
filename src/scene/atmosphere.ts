import { Color, Vector3 } from 'three';

/**
 * The light as it is right now. One set of objects, allocated once and written by
 * `Lighting.tsx`; the sky, ground and lamp shaders hold these same objects as
 * their uniforms, so a cross-fade between pads is a handful of colour lerps and
 * nothing is recompiled or re-uploaded.
 */
export const atmosphere = {
  horizon: { value: new Color() },
  zenith: { value: new Color() },
  sunDir: { value: new Vector3(0, 1, 0) },
  sun: { value: new Color() },
  halo: { value: 0 },
  fieldA: { value: new Color() },
  fieldB: { value: new Color() },
  fogNear: { value: 500 },
  fogFar: { value: 5000 },
  clouds: { value: 0 },
  stars: { value: 0 },
  lamps: { value: 0 },
  /** 0..1 cloud around the aircraft during a cruise. */
  haze: { value: 0 },
};
