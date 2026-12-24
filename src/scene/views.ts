/**
 * The three camera views, and the pilot's seat they are measured from.
 *
 * AIRCRAFT SPACE: origin at the airframe's footprint centre, y = 0 at the skids, nose
 * toward -Z, +X to the pilot's right. `airframe.ts` and `cabin.ts` are drawn in it.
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
 * The cabin is drawn around this point, not the other way about.
 *
 * LEFT seat is the owner's call, 2026-08-16. Worth stating plainly, because it
 * is a deliberate departure: a helicopter's pilot-in-command conventionally
 * flies from the *right*.
 */
export const SEAT = { x: -0.325, y: 1.815, z: -2.795 } as const; // m

export const VIEWS = {
  /**
   * In the seat.
   *
   * The camera sits a little behind and above the eye, as sims with a cockpit view do:
   * from the eye itself the panel is a wall rather than a panel.
   */
  first: {
    label: '1ST PERSON VIEW',
    dx: 0,
    dy: 0.16,
    dz: 0.3,
    pitch: 12 * DEG,
    rollGain: 1,
    orbit: false,
  },

  /**
   * Nose camera — the aircraft's own point of view, with its front tip in
   * frame. On the centreline, just clear of the nose skin, looking down over
   * it. The rotor turns at y 3.17, so there is little room above the cabin roof.
   */
  heli: {
    label: "HELICOPTER'S POV",
    dx: 0.325,
    dy: 0.635,
    dz: -0.305,
    pitch: 18 * DEG,
    rollGain: 1,
    orbit: false,
  },

  /**
   * Chase. Camera space, so `dz` is simply how far back along the view axis it
   * sits — the pitch below then lifts it that much above the aircraft and aims
   * it back down at the seat. 11m holds all 12.2m of airframe in frame.
   */
  third: {
    label: '3RD PERSON VIEW',
    dx: 0,
    dy: 0.2,
    dz: 12.5,
    pitch: 14 * DEG,
    rollGain: 0.3,
    orbit: true,
  },
} as const satisfies Record<string, View>;

export type ViewId = keyof typeof VIEWS;

/** Switcher order. An array so the UI does not depend on object key order. */
export const VIEW_ORDER: readonly ViewId[] = ['first', 'heli', 'third'];
