import { forwardRef } from 'react';
import { Html } from '@react-three/drei';
import type { Mesh } from 'three';
import { Chapter } from '../ui/Chapter';
import { PANEL_CENTRE, PANEL_RAKE } from './cockpitParts';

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

/**
 * The centre display slot on the main panel.
 *
 * Derived from the panel's own pose rather than typed in, so retuning the
 * cockpit's rake cannot leave the chapter display floating off the panel it is
 * supposed to be mounted in. `SLOT_Y` is the offset within the panel face;
 * `PROUD` is how far the glass stands in front of it.
 */
const SLOT_Y = -0.06; // m, below the panel's centre, under the engine display
const PROUD = 0.052; // m, clear of the panel face — matches the other displays

/** Position relative to the pilot's eye, which is the rig's origin. */
export const FMS_ANCHOR: [number, number, number] = [
  PANEL_CENTRE[0],
  PANEL_CENTRE[1] + SLOT_Y * Math.cos(PANEL_RAKE) - PROUD * Math.sin(PANEL_RAKE),
  PANEL_CENTRE[2] + SLOT_Y * Math.sin(PANEL_RAKE) + PROUD * Math.cos(PANEL_RAKE),
];
/** Matches the panel's rake — it is mounted in the panel, not floating near it. */
export const FMS_TILT: [number, number, number] = [PANEL_RAKE, 0, 0];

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
