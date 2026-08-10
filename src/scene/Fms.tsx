import { forwardRef } from 'react';
import { Html } from '@react-three/drei';
import type { Mesh } from 'three';
import { Chapter } from '../ui/Chapter';

/**
 * The flight display the chapters render on.
 *
 * Real DOM projected into the scene via `<Html transform>`: the text stays
 * selectable, styleable, crisp at any zoom, and reachable by a screen reader —
 * none of which is true of text baked into a texture.
 *
 * Phase 3 replaces this panel with the real cockpit's display mesh; the anchor
 * and the tilt are the only things that change.
 */

/** Panel size in metres. Roughly a large MFD. */
const PANEL_W = 0.26;
const PANEL_H = 0.19;

/** The DOM is authored at this pixel size, then scaled to the panel's metres. */
const DOM_W = 520;
const DOM_H = 380;

/**
 * drei's `transform` mode applies its own pixel-to-world ratio on top of
 * `scale`, so the naive `metres / pixels` lands the page microscopically small.
 * Calibrated by measurement: at `scale = PANEL_W / DOM_W` the content rendered
 * 8px wide against a panel of ~215px, giving a ratio of ~27.
 *
 * Recheck this if drei is upgraded — it is the kind of internal that moves.
 */
const DREI_TRANSFORM_RATIO = 32;
const DOM_SCALE = (PANEL_W / DOM_W) * DREI_TRANSFORM_RATIO;

/** Position relative to the pilot's eye, which is the rig's origin. */
export const FMS_ANCHOR: [number, number, number] = [0.24, -0.24, -0.68];
/** Tilted back toward the pilot, as a panel below the glareshield would be. */
export const FMS_TILT: [number, number, number] = [-0.5, -0.22, 0];

export const Fms = forwardRef<Mesh>(function Fms(_props, ref) {
  return (
    <mesh ref={ref} position={FMS_ANCHOR} rotation={FMS_TILT}>
      <planeGeometry args={[PANEL_W, PANEL_H]} />
      <meshBasicMaterial color="#0b1014" toneMapped={false} />
      <Html
        transform
        occlude
        scale={DOM_SCALE}
        position={[0, 0, 0.002]}
        style={{ width: `${DOM_W}px`, height: `${DOM_H}px` }}
      >
        <Chapter />
      </Html>
    </mesh>
  );
});
