import { useControls } from 'leva';
import {
  applySensitivity,
  applySpeed,
  DEFAULT_SENSITIVITY,
  DEFAULT_SPEED,
  PRESET_LEVELS,
  type PresetLevel,
} from '../sim/presets';

/**
 * Dev-side preview of the player's two flight settings.
 *
 * These are the same three options the overhead panel will offer in Phase 6 —
 * not sliders. Raw constants are never exposed to anyone: a player cannot form
 * an opinion about `CLIMB_GAIN`, and asking them to is how a portfolio loses
 * the visitor in the first ten seconds.
 *
 * `onChange` writes straight into TUNING, so switching a setting never triggers
 * a React render and never touches the frame loop.
 */
export function TuningPanel() {
  useControls('flight', {
    sensitivity: {
      value: DEFAULT_SENSITIVITY,
      options: PRESET_LEVELS as unknown as PresetLevel[],
      hint: 'how eagerly the aircraft answers the controls',
      onChange: (v: PresetLevel) => applySensitivity(v),
    },
    speed: {
      value: DEFAULT_SPEED,
      options: PRESET_LEVELS as unknown as PresetLevel[],
      hint: 'how fast the approach runs',
      onChange: (v: PresetLevel) => applySpeed(v),
    },
  });

  return null;
}
