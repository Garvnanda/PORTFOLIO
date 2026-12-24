import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, Fog, type AmbientLight, type DirectionalLight, type HemisphereLight, type PointLight } from 'three';
import { cruise } from '../sim/cruise';
import { lerp } from '../sim/flightModel';
import { PAD } from '../sim/pad';
import { useGame } from '../store/useGame';
import { atmosphere } from './atmosphere';
import { tickFrameClock } from './frameClock';
import { fogFar, fogNear, THEMES } from './themes';

/**
 * Lights, fog, and the cross-fade between one pad's treatment and the next.
 *
 * The *number* of lights never changes, only what they are doing. Three compiles
 * the light count into every lit material, so switching a lamp on at pad 4 by
 * mounting one would recompile the whole scene mid-flight.
 */

/** Inside cloud: a few metres of visibility, enough to keep the cockpit clear. */
const CLOUD_NEAR = 6; // m
const CLOUD_FAR = 70; // m
/** The pad's own floodlight. Reaches the deck and the underside of the aircraft. */
const FLOOD = 260; // cd
const FLOOD_RANGE = 60; // m

const PALE = new Color('#fff3e6');
/** The pad the current cruise left from. */
let _from = 0;

export function Lighting() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const ambient = useRef<AmbientLight>(null);
  const flood = useRef<PointLight>(null);

  useFrame((_state, delta) => {
    tickFrameClock(delta);
    const { pad, nextPad, weather, phase } = useGame.getState();
    // `pad` flips to `nextPad` half way through the fade, so read the pair the
    // cruise started with: before arrival it is pad → nextPad, after it the mix
    // is finishing on the pad we are already at.
    if (phase !== 'cruise') _from = pad;
    const a = THEMES[_from];
    const b = THEMES[phase === 'cruise' ? nextPad : pad];
    const t = phase === 'cruise' ? cruise.mix : 1;
    const haze = phase === 'cruise' ? cruise.haze : 0;
    const A = atmosphere;

    A.horizon.value.lerpColors(a.horizon, b.horizon, t);
    A.zenith.value.lerpColors(a.zenith, b.zenith, t);
    A.sun.value.lerpColors(a.sun, b.sun, t);
    A.fieldA.value.lerpColors(a.fieldA, b.fieldA, t);
    A.fieldB.value.lerpColors(a.fieldB, b.fieldB, t);
    A.sunDir.value.set(lerp(a.sunX, b.sunX, t), lerp(a.sunY, b.sunY, t), lerp(a.sunZ, b.sunZ, t)).normalize();
    A.halo.value = lerp(a.halo, b.halo, t);
    A.clouds.value = lerp(a.clouds, b.clouds, t);
    A.stars.value = lerp(a.stars, b.stars, t);
    A.lamps.value = lerp(a.lamps, b.lamps, t);
    A.haze.value = haze;

    // Visibility falls off fast at first, the way flying into cloud does.
    const closing = 1 - (1 - haze) * (1 - haze);
    A.fogNear.value = lerp(lerp(fogNear(a, weather), fogNear(b, weather), t), CLOUD_NEAR, closing);
    A.fogFar.value = lerp(lerp(fogFar(a, weather), fogFar(b, weather), t), CLOUD_FAR, closing);
    if (scene.fog instanceof Fog) {
      scene.fog.color.copy(A.horizon.value);
      scene.fog.near = A.fogNear.value;
      scene.fog.far = A.fogFar.value;
    }

    scene.environmentIntensity = lerp(a.environment, b.environment, t);
    if (sun.current) {
      sun.current.position.copy(A.sunDir.value).multiplyScalar(1000);
      // Sunlight on things is paler than the sky around the sun; undiluted, grey paint reads as rust.
      sun.current.color.copy(A.sun.value).lerp(PALE, 0.5);
      sun.current.intensity = lerp(a.sunLight, b.sunLight, t);
    }
    if (hemi.current) {
      hemi.current.color.lerpColors(a.fill, b.fill, t);
      hemi.current.groundColor.lerpColors(a.bounce, b.bounce, t);
      hemi.current.intensity = lerp(a.fillLight, b.fillLight, t);
    }
    if (ambient.current) ambient.current.intensity = lerp(a.ambient, b.ambient, t);
    if (flood.current) flood.current.intensity = A.lamps.value * A.lamps.value * FLOOD;
  }, -1);

  return (
    <>
      <fog attach="fog" args={['#8e9aa6', 500, 5000]} />
      <directionalLight ref={sun} />
      <hemisphereLight ref={hemi} />
      <ambientLight ref={ambient} />
      <pointLight ref={flood} position={[PAD.x - 6, 9, PAD.z - 6]} color="#ffe6c0" distance={FLOOD_RANGE} />
    </>
  );
}
