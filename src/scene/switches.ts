/**
 * Every number a control in the cockpit can change: one object per thing, holding one
 * number. Shaders keep these same objects as their uniforms, so turning a knob writes a
 * number and nothing is rebuilt. Things with named settings are in `useCockpit`'s `choice`.
 *
 * `store/useCockpit.ts` is the only writer of anything but the ones at the end.
 */
const at = (value: number) => ({ value });

export const switches = {
  // The city, by circuit.
  windows: at(1),
  streetLights: at(1),
  /** Share of the cars that are out, and how fast they go. */
  traffic: at(1),
  pace: at(1),
  beacons: at(1),
  distantLights: at(1),
  bridgeLights: at(1),
  // The pad.
  deckLights: at(1),
  compound: at(1),
  // The aircraft.
  navLeft: at(1),
  navRight: at(1),
  navTail: at(1),
  beaconTop: at(1),
  beaconBelly: at(1),
  strobe: at(1),
  flashRate: at(1),
  landing: at(1),
  search: at(0),
  /** rad, down from straight ahead, and to the right of it. */
  searchPan: at(0.35),
  searchTurn: at(0),
  flood: at(0.35),
  /** Share of the usual rotor speed. */
  rotorSpeed: at(1),
  /** m/s */
  cruise: at(46),
  // The air.
  /** Added to the height of the sun's direction, and turned about the compass, deg. */
  sunHeight: at(0),
  sunBearing: at(0),
  clouds: at(1),
  cloudSpeed: at(1),
  swell: at(1),
  /** How far you can see, as a multiple of what the weather allows. */
  haze: at(1),
  /** m/s of crosswind. */
  gust: at(0),
  // The picture.
  contrast: at(1),
  saturation: at(1),
  /** -1 cold, 1 warm. */
  warmth: at(0),
  bloom: at(1),
  grain: at(1),
  vignette: at(1),
  nightVision: at(0),
  // The pilot.
  seatHeight: at(0), // m
  seatReach: at(0), // m
  seatSide: at(0), // m
  fieldOfView: at(0), // deg on top of the usual
  lookSpeed: at(1),
  shake: at(1),
  chase: at(1),
  chaseAngle: at(0), // deg above the usual
  // The ears.
  volMaster: at(1),
  volRotor: at(1),
  volWind: at(1),
  volBlades: at(1),
  volCallouts: at(1),
  volRadio: at(1),
  volSkids: at(1),
  volClicks: at(1),
  voiceRate: at(1),
  voicePitch: at(1),
  /** Which of the browser's voices, counted round. */
  voiceWho: at(0),
  ventLeft: at(0),
  ventRight: at(0),
  // Not controls. Written by the frame loop.
  /** s, wraps. Drives water and anything that blinks. */
  clock: at(0),
  /** s of driving, of drifting and of flashing done: a clock whose speed can be changed without a jump. */
  driven: at(0),
  drifted: at(0),
  flashed: at(0),
  /** Sitting back with the stick in sight. 1 while somebody is flying by hand. */
  guide: at(0),
};
export type SwitchName = keyof typeof switches;
