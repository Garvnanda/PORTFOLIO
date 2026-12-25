import { useEffect, useRef } from 'react';
import { playSwitch } from '../audio/sound';
import { RAILS } from '../device';
import { PRESET_LEVELS } from '../sim/presets';
import { sectionAt } from '../store/library';
import { useLogbook } from '../store/useLogbook';
import { QUALITIES, useSettings, type Settings as Values } from '../store/useSettings';
import { Credits } from './Credits';
import { TITLE } from './parts';
import './panel.css';

/**
 * Every setting a site ought to have, away from the cockpit's hundred. Holds the aircraft
 * still while it is open, so looking for the subtitles never costs an approach.
 */
export function Settings({ close }: { close: () => void }) {
  const settings = useSettings();
  const { flights, best } = useLogbook();
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  const set = (change: Partial<Values>) => {
    playSwitch('toggle');
    useSettings.setState(change);
  };

  return (
    <section className="panel" data-panel role="dialog" aria-label="Settings" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <h1 className="panel__title">Settings</h1>

      <div className="switches">
        <Switch ref={first} label="Sound" on={settings.sound} onChange={(sound) => set({ sound })} />
        <Switch label="Subtitles" on={settings.subtitles} onChange={(subtitles) => set({ subtitles })} />
        {!RAILS && <Switch label="Flight numbers" on={settings.hud} onChange={(hud) => set({ hud })} />}
      </div>

      <Choice name="Quality" value={settings.quality} options={QUALITIES} onPick={(quality) => set({ quality })} />
      {!RAILS && (
        <>
          <Choice name="Control response" value={settings.sensitivity} options={PRESET_LEVELS} onPick={(sensitivity) => set({ sensitivity })} />
          <Choice name="Airspeed" value={settings.speed} options={PRESET_LEVELS} onPick={(speed) => set({ speed })} />
        </>
      )}

      {flights > 0 && (
        <>
          <h2 className="panel__sub">Your landings: {flights}</h2>
          <ol className="logbook">
            {best.map((score, i) => (
              <li key={i} className="card">
                <span>{TITLE[sectionAt(i).id]}</span>
                <strong>{score ?? '-'}</strong>
              </li>
            ))}
          </ol>
        </>
      )}

      <Credits />
      <button type="button" className="pill pill--less panel__close" onClick={close}>
        Close
      </button>
    </section>
  );
}

function Switch({
  label,
  on,
  onChange,
  ref,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button ref={ref} type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)}>
      <span className="switch__light" aria-hidden="true" />
      {label}
    </button>
  );
}

function Choice<T extends string>({
  name,
  value,
  options,
  onPick,
}: {
  name: string;
  value: T;
  options: readonly T[];
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{name}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={value === option} onChange={() => onPick(option)} />
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  );
}
