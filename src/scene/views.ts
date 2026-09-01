/**
 * The three camera views, and the pilot's seat they are measured from.
 *
 * AIRCRAFT SPACE — the numbers below are in the fitted model's own frame:
 * origin at the airframe's footprint centre, y = 0 at the skids, nose toward
 * -Z, +X to the pilot's right. `scene/fitModel.ts` is what establishes it.
 *
 * Measured off the live model rather than guessed — in dev, `window.__scene`
 * plus the model's own node names answers all of this in one console line:
 *
 *   overall            x +/-5.05   y 0 -> 3.89     z -6.10 -> +6.10
 *   main rotor disc    x +/-5.05   y 2.60 -> 3.32
 *   cockpit interior   x +/-0.85   y 0.54 -> 2.96  z -4.29 -> +1.44
 *   centre pedestal    x +/-0.29   y 1.33 -> 1.75  z -3.51 -> -2.89
 *   seated crew                    y 1.01 -> 1.92  z -3.52 -> -2.62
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
  /** The crew figures ship inside the model. See `showCrew` in Helicopter.tsx. */
  readonly crew: boolean;
}

const DEG = Math.PI / 180;

/**
 * The pilot's eye, and therefore the rig's origin: the aircraft model is offset
 * by -SEAT so the seat lands on it, and `CameraRig`'s EYE_HEIGHT is SEAT.y.
 *
 * Not a guess and not eyeballed against a screenshot — the model ships two
 * seated crew figures with actual eye meshes, so this is read straight off
 * `Eyes_Body6_0_1`, the left-hand one. The right-hand pilot's eyes sit at
 * x +0.37, mirrored about the centreline.
 *
 * LEFT seat is the owner's call, 2026-08-16. Worth stating plainly, because it
 * is a deliberate departure: a helicopter's pilot-in-command conventionally
 * flies from the *right*, which is why the model puts its lead crew figure
 * there.
 */
export const SEAT = { x: -0.325, y: 1.815, z: -2.795 } as const; // m

export const VIEWS = {
  /**
   * In the seat.
   *
   * The offset is a deliberate pull-back from the crew figure's real eye. An
   * EC135 cockpit is genuinely cramped — from the true eye point the centre
   * pedestal is 95mm away and swallows a third of the frame — and every sim
   * that ships a "virtual cockpit" sits its camera behind and above the head
   * for the same reason. Half a metre back is enough to see the panel as a
   * panel instead of as a wall.
   */
  first: {
    label: '1ST PERSON VIEW',
    dx: 0,
    dy: 0.16,
    dz: 0.3,
    pitch: 12 * DEG,
    rollGain: 1,
    orbit: false,
    crew: false,
  },

  /**
   * Nose camera — the aircraft's own point of view, with its front tip in
   * frame. On the centreline, just clear of the nose skin, looking down over
   * it. Absolute: (0, 2.45, -3.10).
   *
   * There is exactly one place on this airframe a forward-facing exterior
   * camera can go, and these are its walls. Measured top-of-fuselage profile
   * down the centreline:
   *
   *   z    -4.5  -4.0  -3.5  -3.0  -2.5  -2.0  -1.0  -0.5
   *   top   1.53  1.86  2.09  2.30  2.79  2.81  2.94  2.96
   *
   * The main rotor disc occupies y 2.60 -> 3.32 across all of it, so aft of
   * z -3.0 the roof and the blades leave no gap at all. Forward of that the
   * nose drops away and opens a ~350mm slot; this sits in the middle of it,
   * 200mm above the skin and 150mm under the blades.
   *
   * The pitch is a compromise and worth knowing about before changing it: the
   * nose falls away at about 33 degrees from here, so the view has to look
   * down at least that far to hold the tip in frame at all, and every degree
   * of it is a degree of sky given up.
   */
  heli: {
    label: "HELICOPTER'S POV",
    dx: 0.325,
    dy: 0.635,
    dz: -0.305,
    pitch: 18 * DEG,
    rollGain: 1,
    orbit: false,
    // Crew off — see "third" below for the reason. This nose camera looks
    // forward, away from the seats, so the cut costs nothing seen anyway.
    crew: false,
  },

  /**
   * Chase. Camera space, so `dz` is simply how far back along the view axis it
   * sits — the pitch below then lifts it that much above the aircraft and aims
   * it back down at the seat. 11m holds all 12.2m of airframe in frame.
   *
   * **Crew hidden here too, and it is a budget cut, not a taste call.** The
   * two rescue-crew figures measure 85,964 triangles combined — 42,982 each,
   * for background dressing nobody looks at directly. With them in, this view
   * alone hit 258,880 triangles against a 150k ceiling. Half the download
   * still ships (the licence and the model don't change), only the render is
   * skipped — worth restoring once the model gets an actual decimation pass.
   */
  third: {
    label: '3RD PERSON VIEW',
    dx: 0,
    dy: 0.2,
    dz: 12.5,
    pitch: 14 * DEG,
    rollGain: 0.3,
    orbit: true,
    crew: false,
  },
} as const satisfies Record<string, View>;

export type ViewId = keyof typeof VIEWS;

/** Switcher order. An array so the UI does not depend on object key order. */
export const VIEW_ORDER: readonly ViewId[] = ['first', 'heli', 'third'];
