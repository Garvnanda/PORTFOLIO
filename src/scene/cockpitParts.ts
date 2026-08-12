/**
 * The cockpit shell, as data.
 *
 * Every part is a box. That is not a compromise forced by the budget — a flight
 * deck genuinely is boxes: flat panels, square bezels, extruded frame members.
 * The only curve a pilot sees is the glareshield sweep, and at 0.8m two angled
 * segments read as the curve they are approximating.
 *
 * Modelled from the owner's reference footage of a 737-style flight deck.
 *
 * FRAME OF REFERENCE — everything here depends on it:
 *
 *   Origin is the PILOT'S EYE, not the aircraft. +X right, +Y up, -Z forward
 *   (Three's camera convention, which the FMS anchor already used).
 *
 *   The pilot flies from the LEFT seat, so the aircraft's centreline sits
 *   `CENTRELINE_X` metres to their right. The flight deck is symmetric about
 *   that line, NOT about the eye. This is the single most important fact about
 *   the layout: it is why the view ahead is one large windscreen with the
 *   centre post off to the right, rather than two panes flanking your nose.
 *
 * Parts are merged by material at mount, so the shell costs one draw call per
 * material no matter how long this list grows. Nothing here runs per frame.
 */

/** Which merged mesh a part belongs to. One material = one draw call. */
export type PartMaterial =
  | 'frame'
  | 'glare'
  | 'panel'
  | 'screen'
  | 'dark'
  | 'trim'
  /** Display content. Rendered unlit, so the screens read as emitting light. */
  | 'sky'
  | 'ground'
  | 'line'
  | 'glow';

export interface Part {
  /** Centre position, metres from the eye. */
  pos: readonly [number, number, number];
  /** Full extents, metres. */
  size: readonly [number, number, number];
  /** Euler XYZ, radians. Omitted means axis-aligned. */
  rot?: readonly [number, number, number];
  mat: PartMaterial;
}

const DEG = Math.PI / 180;

/**
 * Half the distance between the two seats. A 737 flight deck is about 1.05m
 * across between seat centres, so the centreline is roughly half a metre from
 * either pilot's eye.
 */
const CX = 0.50;

/**
 * Half-width of the windscreen assembly, from the centreline to the A-pillar.
 * Real 737 numbers rather than numbers reverse-engineered from the footage —
 * the footage was shot on a narrower lens than this project's camera uses, so
 * measuring angles off it and calling them metres builds a cockpit twice its
 * proper size. Ask the geometry, not the screenshot.
 */
const HALF_W = 0.82;

/** Where the windscreen glass sits, forward of the eye. */
const GLASS_Z = -0.92;

/**
 * The glareshield top sits just below the eye line — pilots look *over* it at
 * the runway, not down at it. Getting this wrong by 5cm is the difference
 * between a cockpit and a letterbox, because everything else hangs off it and
 * because a lip that clears the eye line blanks out the runway entirely.
 */
const GLARE_Y = -0.19;

/**
 * The main panel's rake. It leans back so the displays face the eye.
 *
 * The panel sits about 32° below the eye line — measured off the reference and
 * confirmed by the real geometry, where the eye is roughly half a metre above
 * and 0.7m behind the panel face. An earlier pass had it at 17°, which is what
 * a panel looks like to somebody standing up in the flight deck.
 */
export const PANEL_RAKE = -18 * DEG;
export const PANEL_CENTRE: readonly [number, number, number] = [CX, -0.48, -0.82];

const parts: Part[] = [];

const add = (
  mat: PartMaterial,
  pos: readonly [number, number, number],
  size: readonly [number, number, number],
  rot?: readonly [number, number, number],
): void => {
  parts.push({ pos, size, rot, mat });
};

/** Mirrors a part about the aircraft centreline. Saves writing every pair twice. */
const addPair = (
  mat: PartMaterial,
  pos: readonly [number, number, number],
  size: readonly [number, number, number],
  rot?: readonly [number, number, number],
): void => {
  add(mat, pos, size, rot);
  add(mat, [2 * CX - pos[0], pos[1], pos[2]], size, rot ? [rot[0], -rot[1], -rot[2]] : undefined);
};

// ─── Window frame ──────────────────────────────────────────────────────────
// Members are deliberately slim. The first pass built them at 0.10m and the
// result read as a bus windscreen — a real flight deck's frame is visually
// light, because every square centimetre of it is visibility somebody fought
// for. The eye notices thickness here more than almost anywhere else.

const POST_W = 0.055;

// Centre post, dividing the two forward windscreens. Sits on the centreline,
// which from the left seat means well right of the view's middle.
add('frame', [CX, 0.14, GLASS_Z], [POST_W, 0.42, 0.075]);

// Windscreen top rail, following the roof line down toward the outboard corners.
add('frame', [CX, 0.355, GLASS_Z + 0.015], [2 * HALF_W, 0.065, 0.09]);
addPair('frame', [CX - HALF_W - 0.12, 0.30, GLASS_Z + 0.12], [0.32, 0.065, 0.09], [0, 30 * DEG, 11 * DEG]);

// A-pillars, between the forward windscreen and the side window. Raked outward
// going up — vertical posts here are what made the first pass read like a bus.
addPair('frame', [CX - HALF_W, 0.13, GLASS_Z + 0.07], [0.07, 0.46, 0.10], [0, 10 * DEG, 14 * DEG]);

// Windscreen lower rail, meeting the glareshield.
add('frame', [CX, -0.13, GLASS_Z + 0.02], [2 * HALF_W - 0.04, 0.05, 0.08]);

// Side windows: sweep back and inboard toward the shoulder. The left one fills
// most of the left third of the view from this seat.
addPair('frame', [CX - HALF_W - 0.16, 0.11, -0.62], [0.06, 0.42, 0.09], [0, 36 * DEG, 10 * DEG]);
addPair('frame', [CX - HALF_W - 0.24, 0.09, -0.24], [0.06, 0.40, 0.09], [0, 14 * DEG, 7 * DEG]);
// Sill under the side glass. Kept low: the reference shows ground through the
// side window well below the glareshield line, and raising this seals that off
// and leaves the lower-left corner of the view as a dead grey wall.
addPair('frame', [CX - HALF_W - 0.21, -0.26, -0.44], [0.07, 0.05, 0.46], [0, 13 * DEG, 0]);

// ─── Roof, overhead, grab handle ───────────────────────────────────────────
add('dark', [CX, 0.50, -0.28], [2.0, 0.09, 1.50]);
// Overhead panel, raked down toward the eye. Only in frame if you look up,
// which is why it is a face and four switch rows rather than forty switches.
add('panel', [CX, 0.40, -0.24], [1.00, 0.40, 0.05], [56 * DEG, 0, 0]);
for (let i = 0; i < 4; i++) {
  add('dark', [CX, 0.435 - i * 0.014, -0.38 + i * 0.085], [0.92, 0.055, 0.018], [56 * DEG, 0, 0]);
}
// The grab handle hanging from the roof, dead centre of the reference footage.
add('dark', [CX - 0.10, 0.40, GLASS_Z + 0.30], [0.20, 0.026, 0.026]);
add('dark', [CX - 0.19, 0.36, GLASS_Z + 0.30], [0.026, 0.09, 0.026]);
add('dark', [CX - 0.01, 0.36, GLASS_Z + 0.30], [0.026, 0.09, 0.026]);

// ─── Glareshield ───────────────────────────────────────────────────────────
// Two segments at different angles. The near-black is not a styling choice:
// the glareshield exists to keep the panel from reflecting in the glass.
// Rake is kept shallow on purpose. A steeper hood looks better in isolation and
// then lifts its front lip above the eye line, which blanks the runway out.
// The rear segment is kept forward and shallow deliberately. Sight lines from
// the eye past its bottom edge are what decide how much panel you can actually
// see: at z=-0.68 it masked the top 60% of every display, which is why the
// first pass rendered a panel with no instruments on it.
add('glare', [CX, GLARE_Y, -0.85], [1.58, 0.07, 0.22], [-14 * DEG, 0, 0]);
// Outboard corners wrapping toward the side windows.
addPair('glare', [CX - 0.76, GLARE_Y - 0.02, -0.78], [0.20, 0.075, 0.26], [-12 * DEG, 26 * DEG, 0]);
// The lip along the front edge, which is what actually reads as a sweep.
add('trim', [CX, GLARE_Y + 0.028, -0.895], [1.56, 0.02, 0.045], [-14 * DEG, 0, 0]);

/**
 * The mode control panel lives on the glareshield's AFT face — the steep slope
 * looking back up at the pilots — not on the top of the hood. Mounting it on
 * the hood buries it inside the hood's own box, where it renders perfectly and
 * is visible to nobody.
 */
const MCP_RAKE = -52 * DEG;
const MCP_CENTRE: readonly [number, number, number] = [CX, -0.285, -0.745];

function mcpFace(
  mat: PartMaterial,
  localX: number,
  localY: number,
  w: number,
  h: number,
  proud: number,
): void {
  add(
    mat,
    [
      MCP_CENTRE[0] + localX,
      MCP_CENTRE[1] + localY * Math.cos(MCP_RAKE) - proud * Math.sin(MCP_RAKE),
      MCP_CENTRE[2] + localY * Math.sin(MCP_RAKE) + proud * Math.cos(MCP_RAKE),
    ],
    [w, h, 0.014],
    [MCP_RAKE, 0, 0],
  );
}

add('dark', MCP_CENTRE, [1.56, 0.17, 0.05], [MCP_RAKE, 0, 0]);
// Readouts: course, heading, altitude, vertical speed.
for (const x of [-0.40, -0.14, 0.14, 0.40]) {
  mcpFace('screen', x, 0.036, 0.115, 0.042, 0.032);
}
// Selector knobs. Boxes, not cylinders — at this size nobody can tell, and
// cylinders would triple the triangle count of the whole glareshield.
for (const x of [-0.60, -0.52, -0.27, 0, 0.27, 0.52, 0.60]) {
  mcpFace('trim', x, -0.048, 0.028, 0.026, 0.030);
}
// Mode buttons between the knobs, breaking up the dark band.
for (const x of [-0.40, -0.14, 0.14, 0.40]) {
  mcpFace('trim', x, -0.048, 0.070, 0.014, 0.026);
}

// ─── Main instrument panel ─────────────────────────────────────────────────
add('panel', PANEL_CENTRE, [2.02, 0.40, 0.06], [PANEL_RAKE, 0, 0]);
// Skirt closing the gap down to the pedestal.
add('panel', [CX, -0.70, -0.72], [2.02, 0.20, 0.06], [-8 * DEG, 0, 0]);

// Side walls and floor. Without these the lower corners of the view are open to
// the world and you can see the ground through the side of the aircraft.
addPair('panel', [CX - HALF_W - 0.24, -0.56, -0.36], [0.06, 0.46, 1.00], [0, 0, 4 * DEG]);
add('dark', [CX, -0.94, -0.30], [2.0, 0.06, 1.40]);

/**
 * A display, lifted onto the raked panel plane from panel-local coordinates.
 * Doing the trigonometry once here means the screens cannot drift off the panel
 * when the rake is retuned — which it will be.
 */
function panelFace(
  mat: PartMaterial,
  localX: number,
  localY: number,
  w: number,
  h: number,
  proud: number,
  depth = 0.012,
): void {
  add(
    mat,
    // Rotating local (localX, localY, proud) about X by PANEL_RAKE. The proud
    // terms are MINUS sin and PLUS cos: getting those two signs backwards puts
    // every display behind the panel it is mounted in, where it renders
    // perfectly and is seen by nobody.
    [
      PANEL_CENTRE[0] + localX,
      PANEL_CENTRE[1] + localY * Math.cos(PANEL_RAKE) - proud * Math.sin(PANEL_RAKE),
      PANEL_CENTRE[2] + localY * Math.sin(PANEL_RAKE) + proud * Math.cos(PANEL_RAKE),
    ],
    [w, h, depth],
    [PANEL_RAKE, 0, 0],
  );
}

/**
 * A display with its bezel. Two boxes: the surround, then the glass proud of it.
 *
 * `proud` is measured from the panel's CENTRE, and the panel is 0.06 thick — so
 * anything under 0.03 is buried inside it and anything near 0.03 z-fights with
 * its face. Both numbers below clear it with room to spare.
 */
function display(localX: number, localY: number, w: number, h: number): void {
  panelFace('dark', localX, localY, w + 0.022, h + 0.022, 0.042);
  panelFace('screen', localX, localY, w, h, 0.052);
}

// Captain's pair, dead ahead of this seat. The centre-lower slot is deliberately
// left empty — that is where the FMS lives, and it is a real mesh carrying real
// DOM rather than a painted rectangle.
/**
 * A primary flight display: blue sky over brown ground with a white horizon.
 *
 * Three unlit quads. This is the single highest-value detail in the cockpit —
 * an artificial horizon is instantly legible as an instrument, where a flat
 * dark rectangle reads as a hole. It also gives the panel its only saturated
 * colour, which is what stops the whole flight deck reading as grey soup.
 */
function pfd(localX: number, localY: number, w: number, h: number): void {
  const q = h / 4;
  panelFace('sky', localX, localY + q, w - 0.016, h / 2 - 0.008, 0.058);
  panelFace('ground', localX, localY - q, w - 0.016, h / 2 - 0.008, 0.058);
  panelFace('line', localX, localY, w - 0.016, 0.005, 0.060);
  // Speed and altitude tapes down either side.
  panelFace('glow', localX - w / 2 + 0.016, localY, 0.016, h - 0.03, 0.060);
  panelFace('glow', localX + w / 2 - 0.016, localY, 0.016, h - 0.03, 0.060);
}

/** A navigation display: dark, with a compass arc and a track line. */
function nd(localX: number, localY: number, w: number, h: number): void {
  panelFace('line', localX, localY - 0.02, 0.004, h * 0.5, 0.058);
  panelFace('glow', localX, localY + h / 2 - 0.022, w * 0.55, 0.005, 0.058);
  panelFace('glow', localX - w * 0.22, localY - h / 2 + 0.02, 0.03, 0.005, 0.058);
}

display(-0.50, -0.02, 0.17, 0.15);
pfd(-0.50, -0.02, 0.17, 0.15);
display(-0.27, -0.02, 0.17, 0.15);
nd(-0.27, -0.02, 0.17, 0.15);
// Centre stack: engine display above, the FMS below it.
display(0, 0.08, 0.17, 0.08);
nd(0, 0.08, 0.17, 0.08);
// First officer's pair.
display(0.27, -0.02, 0.17, 0.15);
nd(0.27, -0.02, 0.17, 0.15);
display(0.50, -0.02, 0.17, 0.15);
pfd(0.50, -0.02, 0.17, 0.15);

// Standby instruments and the gear lever, outboard of the captain's displays.
panelFace('dark', -0.68, 0.0, 0.10, 0.10, 0.042);
panelFace('screen', -0.68, 0.0, 0.082, 0.082, 0.052);
panelFace('trim', -0.70, -0.14, 0.03, 0.075, 0.050);
panelFace('dark', 0.70, 0.0, 0.10, 0.10, 0.042);

// Switch rows along the panel's lower edge, breaking up the flat grey.
for (let i = -6; i <= 6; i++) {
  panelFace('trim', i * 0.13, -0.15, 0.032, 0.026, 0.042);
}

// ─── Pedestal, throttles, yoke ─────────────────────────────────────────────
add('panel', [CX, -0.84, -0.46], [0.38, 0.28, 0.58], [-14 * DEG, 0, 0]);
add('dark', [CX, -0.795, -0.48], [0.30, 0.14, 0.02], [-14 * DEG, 0, 0]);
// Throttle levers, raked forward out of the quadrant.
addPair('trim', [CX - 0.05, -0.70, -0.54], [0.035, 0.17, 0.035], [22 * DEG, 0, 0]);

// The yoke, directly ahead of this seat and partly across the captain's own
// displays — which is exactly where it sits in the reference footage. It reads
// large because it is close: the grip is barely 0.4m from the eye.
// Offset outboard of the eye rather than dead ahead. Centred on the eye it sits
// exactly over the captain's own PFD and hides it, which is both useless and
// not what the reference shows — there the yoke clears the displays to the left.
const YOKE_X = -0.17;
add('dark', [YOKE_X, -0.64, -0.56], [0.08, 0.52, 0.08], [16 * DEG, 0, 0]);
add('dark', [YOKE_X, -0.31, -0.445], [0.32, 0.05, 0.06]);
add('dark', [YOKE_X - 0.155, -0.36, -0.445], [0.05, 0.13, 0.055]);
add('dark', [YOKE_X + 0.155, -0.36, -0.445], [0.05, 0.13, 0.055]);
add('dark', [YOKE_X, -0.265, -0.44], [0.11, 0.04, 0.05]);

// ─── Side consoles ─────────────────────────────────────────────────────────
// The left console fills the lower-left quarter of the view from this seat.
// Left flat it reads as a grey wall, so it gets a switch bank and an armrest —
// the cheapest possible way to give that corner scale and something to catch
// the light.
addPair('panel', [CX - 0.80, -0.76, -0.30], [0.30, 0.10, 0.80], [0, 0, 7 * DEG]);
for (let i = 0; i < 4; i++) {
  addPair('dark', [CX - 0.80, -0.705, -0.56 + i * 0.17], [0.22, 0.02, 0.10], [0, 0, 7 * DEG]);
}
addPair('trim', [CX - 0.72, -0.695, -0.60], [0.03, 0.03, 0.05], [0, 0, 7 * DEG]);
addPair('trim', [CX - 0.72, -0.695, -0.43], [0.03, 0.03, 0.05], [0, 0, 7 * DEG]);
// Armrest, inboard of the console and just below the sill.
addPair('dark', [CX - 0.66, -0.66, -0.22], [0.09, 0.05, 0.34], [0, 0, 5 * DEG]);

export const PARTS: readonly Part[] = parts;
