import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, Fog, Vector3, type AmbientLight, type DirectionalLight, type HemisphereLight, type PointLight } from 'three';
import { lerp } from '../sim/flightModel';
import { DECK, nearestPad } from '../sim/pad';
import { flight } from '../sim/state';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import { atmosphere } from './atmosphere';
import { switches } from './switches';
import { frameClock, tickFrameClock } from './frameClock';
import { AIR, THEMES, type Air, type Theme } from './themes';

/**
 * Lights, fog, and the way one sky turns into another, in front of whoever asked for it.
 *
 * The *number* of lights never changes, only what they are doing. Three compiles
 * the light count into every lit material, so switching a lamp on by mounting one
 * would recompile the whole scene mid-flight.
 */

/** The pad's own floodlight. Reaches the deck and the underside of the aircraft. */
const FLOOD = 620; // cd
const FLOOD_RANGE = 60; // m

const PALE = new Color('#fff3e6');
const UP = new Vector3(0, 1, 0);
const _grey = new Color();
/** What the light and the air are now, on their way to whatever has been asked for. */
const now: Theme = { ...THEMES[useSettings.getState().time] };
const air: Air = { ...AIR[useSettings.getState().weather] };
const COLORS = ['horizon', 'zenith', 'side', 'middle', 'sun', 'fieldA', 'fieldB', 'fill', 'bounce'] as const;
const NUMBERS = ['sunX', 'sunY', 'sunZ', 'sunLight', 'halo', 'fillLight', 'ambient', 'environment', 'day', 'stars', 'lamps'] as const;
const AIRS = ['near', 'far', 'clouds', 'sun', 'dull', 'rain', 'lamps'] as const;
for (const key of COLORS) now[key] = now[key].clone();
const TURN_K = 1.6; // 1/s

/** Toward its own grey, and a little darker. Cloud lets through light, not colour. */
function dulled(c: Color, by: number): void {
  _grey.setScalar(c.r * 0.3 + c.g * 0.6 + c.b * 0.1);
  c.lerp(_grey, by * 0.75).multiplyScalar(1 - 0.3 * by);
}

export function Lighting() {
  const scene = useThree((s) => s.scene);
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const ambient = useRef<AmbientLight>(null);
  const flood = useRef<PointLight>(null);

  useFrame((_state, delta) => {
    tickFrameClock(delta);
    const dt = frameClock.delta;
    switches.clock.value = (switches.clock.value + dt) % 3600;
    switches.driven.value = (switches.driven.value + dt * switches.pace.value) % 36000;
    switches.drifted.value = (switches.drifted.value + dt * switches.cloudSpeed.value) % 36000;
    switches.flashed.value = (switches.flashed.value + dt * switches.flashRate.value) % 3600;
    const { time, weather } = useSettings.getState();
    const theme = THEMES[time];
    const outside = AIR[weather];
    // Nobody can see it turn on the start screen, and it is to have turned by the time they can.
    const k = useGame.getState().phase === 'boot' ? 1 : 1 - Math.exp(-dt * TURN_K);
    for (let i = 0; i < COLORS.length; i++) now[COLORS[i]].lerp(theme[COLORS[i]], k);
    for (let i = 0; i < NUMBERS.length; i++) now[NUMBERS[i]] = lerp(now[NUMBERS[i]], theme[NUMBERS[i]], k);
    for (let i = 0; i < AIRS.length; i++) air[AIRS[i]] = lerp(air[AIRS[i]], outside[AIRS[i]], k);
    const A = atmosphere;

    A.horizon.value.copy(now.horizon);
    dulled(A.horizon.value, air.dull);
    // Under cloud there is no blue at the top.
    A.zenith.value.copy(now.zenith);
    dulled(A.zenith.value, air.dull);
    A.zenith.value.lerp(A.horizon.value, air.dull * 0.65);
    A.side.value.copy(now.side);
    A.sun.value.copy(now.sun);
    A.fieldA.value.copy(now.fieldA);
    A.fieldB.value.copy(now.fieldB);
    A.sunDir.value.set(now.sunX, now.sunY + switches.sunHeight.value, now.sunZ).applyAxisAngle(UP, (switches.sunBearing.value * Math.PI) / -180).normalize();
    A.halo.value = now.halo * air.sun;
    A.sunLight.value = now.sunLight * air.sun;
    A.fill.value.copy(now.fill);
    dulled(A.fill.value, air.dull);
    A.day.value = now.day;
    A.rain.value = air.rain;
    A.clouds.value = air.clouds * switches.clouds.value;
    A.stars.value = now.stars * (1 - air.dull);
    A.lamps.value = Math.min(now.lamps + air.lamps, 1);
    A.fogNear.value = air.near * switches.haze.value;
    A.fogFar.value = air.far * switches.haze.value;
    if (scene.fog instanceof Fog) {
      scene.fog.color.copy(A.horizon.value);
      scene.fog.near = A.fogNear.value;
      scene.fog.far = A.fogFar.value;
    }

    scene.environmentIntensity = now.environment * (1 - 0.45 * air.dull * now.day);
    if (sun.current) {
      sun.current.position.copy(A.sunDir.value).multiplyScalar(1000);
      // Sunlight on things is paler than the sky around the sun; undiluted, grey paint reads as rust.
      sun.current.color.copy(A.sun.value).lerp(PALE, 0.5);
      sun.current.intensity = A.sunLight.value;
    }
    if (hemi.current) {
      hemi.current.color.copy(A.fill.value);
      hemi.current.groundColor.copy(now.bounce);
      hemi.current.intensity = now.fillLight;
    }
    A.fill.value.multiplyScalar(now.fillLight);
    if (ambient.current) ambient.current.intensity = now.ambient;
    if (useGame.getState().phase === 'boot') {
      // The studio's own, the same at every hour: one big white lamp over the left shoulder, and light all round.
      scene.environmentIntensity = 1.15;
      if (sun.current) {
        sun.current.position.set(-420, 620, 660);
        sun.current.color.set(0xffffff);
        sun.current.intensity = 3.4;
      }
      if (hemi.current) hemi.current.intensity = 1.1;
      if (ambient.current) ambient.current.intensity = 0.35;
    }
    if (flood.current) {
      const pad = nearestPad(flight.pos.x, flight.pos.z);
      flood.current.position.set(pad.x - 6, pad.elevation - DECK + 9, pad.z - 6);
      flood.current.intensity = A.lamps.value * A.lamps.value * FLOOD * switches.compound.value;
    }
  }, -1);

  return (
    <>
      <fog attach="fog" args={['#8e9aa6', 500, 5000]} />
      <directionalLight ref={sun} />
      <hemisphereLight ref={hemi} />
      <ambientLight ref={ambient} />
      <pointLight ref={flood} color="#ffe6c0" distance={FLOOD_RANGE} />
    </>
  );
}
