/**
 * Helipad geometry. Phase 5 turns this into one entry per pad; for now there is
 * exactly one, and it defines the world's frame of reference.
 *
 * AXIS CONVENTION — everything in sim/ depends on this, and it is unchanged
 * from the runway it replaces:
 *
 *   The aircraft flies toward +Z. The pad centre sits at z = 0, so an
 *   approaching aircraft has a negative pos.z and `PAD.z - pos.z` is the
 *   distance still to fly.
 *
 *   heading = 0 means "pointed at the pad". Direction of travel is
 *   (sin heading, cos heading), so at heading 0 the pilot's right — where
 *   Right-arrow/Shift-strafe translates the aircraft — is -X. Three.js is
 *   right-handed, so when facing +Z that is the pilot's own right hand. The
 *   arcade control scheme never changes heading, so this axis convention now
 *   only matters for lateral translation, not for turning — see
 *   `flightModel.ts`.
 */
export interface Pad {
  x: number; // m, pad centre
  z: number; // m, pad centre
  /** m AMSL of the *landing surface* — the deck, which is raised above ground. */
  elevation: number;
  /** m, the painted touchdown circle. What "on the numbers" means. */
  radius: number;
  /** m, the deck you can physically stand on, railings excluded. */
  deckRadius: number;
  /** rad, the pad's marked direction. Grading rewards lining up with it. */
  heading: number;
}

/**
 * Measured off the fitted `helipad.glb`, not guessed. The model is scaled so
 * its widest point is 30m by `scene/fitModel.ts`, which also puts its lowest
 * point on y = 0 — and the deck stands above that. Read off the live scene:
 *
 *   Disc_1          the apron, 30m across, y 0.06 — this is "the ground"
 *   badan_1         the deck itself, radius 5.6, top surface at y 1.51
 *   zard_1          yellow marking band, radius 5.7
 *   toori_1         safety net, radius 6.5 — and 46,845 of the pad's triangles
 *   paye_toori_1    net posts, up to y 1.65
 *   lamp_1          perimeter lamps, the tallest thing at y 1.89
 *   PELEH_1         the staircase, off the far side at z +5.5 to +9.5
 *
 * **The aircraft is larger than the pad.** The EC135 is 12.2m long with a
 * 10.1m rotor span and the deck is 11.2m across, so the tail overhangs. That is
 * normal for an elevated pad and it is why the grade measures where the skids
 * went rather than whether the whole airframe fits.
 */
export const PAD: Pad = {
  x: 0,
  z: 0,
  elevation: 1.51, // m — deck top, measured off `badan_1`
  radius: 4, // m — the painted touchdown circle inside the deck
  deckRadius: 5.6, // m — `badan_1`, the surface you can actually stand on
  // The aircraft's own heading starts here and the arcade control scheme
  // never changes it — see flightModel.ts. Not currently scored (grading.ts
  // dropped the heading term with the control scheme that made it
  // meaningful); kept for the day a pad is not simply dead ahead.
  heading: 0, // rad
};

/**
 * The approach ends in a hover *above* the pad, not on it. This is the single
 * structural difference from the runway version: a fixed-wing glideslope aims
 * at the touchdown point, a helicopter approach aims at a point in the air and
 * the last 30 metres are flown vertically, on Up/Down alone.
 */
export const HOVER_HEIGHT = 30; // m above the deck

/**
 * 6°, against a runway's 3°. Steeper because a helicopter can fly it, and
 * because a shallow approach puts the pad under the nose where it cannot be
 * seen. See TECHNICAL.md.
 */
export const APPROACH_ANGLE = (6 * Math.PI) / 180; // rad

/** How far out guidance begins. Beyond this the funnel is not yet narrowing. */
export const APPROACH_LENGTH = 1600; // m

/**
 * Where a session starts, and where `R` puts you back.
 *
 * **Deliberately shorter than the 2km IMPLEMENTATION.md asks for.** That figure
 * was set for an airliner holding 55-90 m/s, where 2km is roughly half a
 * minute. This helicopter cruises at 40 and can stop dead, so the same 2km is
 * nearer fifty seconds of re-flying — and with no fail state anywhere in the
 * project, `R` gets pressed a lot. What the doc is protecting is that a retry
 * costs seconds rather than a commute, and these numbers protect it better than
 * its own do.
 */
export const START_DISTANCE = 1400; // m from the pad
export const REWIND_DISTANCE = 900; // m from the pad

/** Height above the deck at a given distance out, on the approach path. */
export function idealAltitude(pad: Pad, dist: number): number {
  return pad.elevation + HOVER_HEIGHT + Math.max(dist, 0) * Math.tan(APPROACH_ANGLE);
}

/**
 * How high the ground is beneath a point — the deck over the pad, and the
 * surrounding terrain everywhere else.
 *
 * A runway is flush with the world and a helipad is not, so "the ground" stops
 * being one number. Without this the aircraft either sinks through the deck or
 * hovers 1.35m above the field next to it, and landing *beside* the pad has to
 * be possible: there is no fail state, so missing has to be somewhere you can
 * actually put the skids down.
 */
export function groundHeight(pad: Pad, x: number, z: number): number {
  const dx = x - pad.x;
  const dz = z - pad.z;
  return dx * dx + dz * dz <= pad.deckRadius * pad.deckRadius ? pad.elevation : 0;
}
