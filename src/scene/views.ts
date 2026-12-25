/**
 * The camera views, and the pilot's seat they are measured from.
 *
 * AIRCRAFT SPACE: origin under the mast, y = 0 at the skids, nose toward -Z, +X to the
 * pilot's right. The model in `aircraft.ts` is in it.
 *
 * Pure numbers, no three import — so `store/` can name a view without pulling
 * the renderer in behind it.
 */

/** Plain data so the frame loop can index this table without allocating. */
export interface View {
  /** What the player sees on the switcher. The owner's wording, kept verbatim. */
  readonly label: string;
  /**
   * Camera offset from `SEAT`, in metres. The frame it is read in depends on
   * `orbit`: aircraft space for a camera bolted to the airframe, camera space
   * for one that swings around it.
   */
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  /**
   * How far below the airframe's own pitch axis this view looks, in radians.
   * Positive is downward. Pilots do not stare at the horizon — they look over
   * the glareshield — and an exterior camera has to look down at the aircraft
   * or it frames empty sky.
   */
  readonly pitch: number;
  /**
   * How much of the aircraft's bank the view inherits. 1.0 is bolted to the
   * airframe, which is what a pilot's head does. An exterior camera that rolls
   * with the aircraft reads as the *world* tipping over, so chase takes only a
   * suggestion of it.
   */
  readonly rollGain: number;
  /**
   * What dragging to look does from here.
   *
   * `false` — offsets are in aircraft space and the camera turns in place,
   * which is what a head in a seat or a camera on a nose does.
   * `true` — offsets are in the camera's own frame, so dragging swings the
   * camera around the aircraft and keeps it centred, which is what everyone
   * expects a third-person view to do.
   */
  readonly orbit: boolean;
}

const DEG = Math.PI / 180;

/**
 * The pilot's eye, and therefore the rig's origin: the aircraft model is offset
 * by -SEAT so the seat lands on it, and `CameraRig`'s EYE_HEIGHT is SEAT.y.
 *
 * Measured from the helmets in the source model, less the helmets.
 *
 * LEFT seat is the owner's call, 2026-08-16. Worth stating plainly, because it
 * is a deliberate departure: a helicopter's pilot-in-command conventionally
 * flies from the *right*.
 */
export const SEAT = { x: -0.36, y: 2.14, z: -2.08 } as const; // m

export const VIEWS = {
  /**
   * In the seat.
   *
   * Half the window and half the panel: what there is to read is on the board outside and
   * on the three screens, and neither may hide the other. As near to the panel as a head can
   * get with all three still in the picture, so that they are read from here and not leant in to.
   */
  first: {
    label: '1ST PERSON VIEW',
    dx: 0.2,
    dy: 0.02,
    dz: -0.21,
    pitch: 5 * DEG,
    rollGain: 1,
    orbit: false,
  },

  /**
   * Nose camera — the aircraft's own point of view, with its front tip in
   * frame. On the centreline, just over the windscreen, looking down along it.
   */
  heli: {
    label: "HELICOPTER'S POV",
    dx: 0.36,
    dy: 0.48,
    dz: -0.92,
    pitch: 18 * DEG,
    rollGain: 1,
    orbit: false,
  },

  /**
   * Chase. Camera space, so `dz` is simply how far back along the view axis it
   * sits — the pitch below then lifts it that much above the aircraft and aims
   * it back down at the seat. `dy` is what puts the aircraft in the lower half of the
   * picture: in the middle it stood exactly in front of wherever it was going.
   */
  third: {
    label: '3RD PERSON VIEW',
    dx: 0,
    dy: 1.8,
    dz: 13.5,
    pitch: 14 * DEG,
    rollGain: 0.12,
    orbit: true,
  },

  /**
   * On a stand beside a pad, watching a take-off or a landing the way somebody waiting for it
   * would. Where it stands and where it points is worked out in `cameras.ts`.
   */
  stand: {
    label: '',
    dx: 0,
    dy: 0,
    dz: 0,
    pitch: 0,
    rollGain: 0,
    orbit: false,
  },
} as const satisfies Record<string, View>;

/** Flying by hand is done sitting back a little, with more of the city over the panel. Added to the seat's own numbers. */
export const HANDS_ON = { dz: 0.05, pitch: 4 * DEG } as const;

/** m the head goes back to look at what is under it. */
const CHIN_UP = 0.27;

/**
 * How far the head is back from where it reads, in metres. Looking down at the pedestal does
 * it too: from the reading place its last rows are straight below the chin.
 *
 * @param byHand 0 to 1. @param down how far below its rest the head is turned, rad.
 */
export const headBack = (byHand: number, down: number): number =>
  Math.max(HANDS_ON.dz * byHand, CHIN_UP * Math.min(1, Math.max(0, (down - 0.3) / 0.35)));

/** The ones to pick from, and the one that is nobody's: a camera on a stand by the pad. */
export type CameraId = keyof typeof VIEWS;
export type ViewId = Exclude<CameraId, 'stand'>;

/** Switcher order. An array so the UI does not depend on object key order. */
export const VIEW_ORDER: readonly ViewId[] = ['first', 'heli', 'third'];
