import { useEffect, useRef, useState } from 'react';
import { playSwitch } from '../audio/sound';
import { RAILS } from '../device';
import { PRESET_LEVELS } from '../sim/presets';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { QUALITIES, useSettings, type Settings } from '../store/useSettings';
import './panel.css';

/**
 * The overhead panel: every setting there is, and the logbook. Holds the aircraft
 * still while it is open, so looking for the subtitles never costs an approach.
 */
export function Overhead() {
  const phase = useGame((s) => s.phase);
  const open = useGame((s) => s.overhead);
  const trigger = useRef<HTMLButtonElement>(null);
  if (phase === 'boot' || phase === 'chapter' || phase === 'board') return null;

  const close = () => {
    useGame.getState().setOverhead(false);
    trigger.current?.focus();
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="overhead-button"
        aria-expanded={open}
        onClick={() => useGame.getState().setOverhead(!open)}
      >
        OVERHEAD
      </button>
      {open && <Panel close={close} />}
    </>
  );
}

function Panel({ close }: { close: () => void }) {
  const settings = useSettings();
  const book = useLogbook();
  const [seatbelt, setSeatbelt] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  const set = (change: Partial<Settings>) => {
    playSwitch();
    useSettings.setState(change);
  };

  return (
    <section
      className="panel panel--overhead"
      data-panel
      role="dialog"
      aria-label="Overhead panel"
      onKeyDown={(e) => e.key === 'Escape' && close()}
    >
      <h1 className="panel__title">OVERHEAD</h1>

      <div className="switches">
        <Switch ref={first} label="SOUND" on={settings.sound} onChange={(sound) => set({ sound })} />
        <Switch label="SUBTITLES" on={settings.subtitles} onChange={(subtitles) => set({ subtitles })} />
        <Switch label="HUD" on={settings.hud} onChange={(hud) => set({ hud })} />
        {/* It does nothing. It has always done nothing. */}
        <Switch
          label="FASTEN SEAT BELT"
          on={seatbelt}
          onChange={(on) => {
            playSwitch();
            setSeatbelt(on);
          }}
        />
      </div>

      <Choice name="QUALITY" value={settings.quality} options={QUALITIES} onPick={(quality) => set({ quality })} />
      {!RAILS && (
        <>
          <Choice
            name="CONTROL RESPONSE"
            value={settings.sensitivity}
            options={PRESET_LEVELS}
            onPick={(sensitivity) => set({ sensitivity })}
          />
          <Choice name="AIRSPEED" value={settings.speed} options={PRESET_LEVELS} onPick={(speed) => set({ speed })} />
        </>
      )}

      <h2 className="panel__sub">LOGBOOK</h2>
      <p className="logbook__total">
        {book.flights} {book.flights === 1 ? 'LANDING' : 'LANDINGS'}
      </p>
      <ol className="logbook">
        {book.best.map((best, i) => (
          <li key={i} data-stamped={book.stamps[i]}>
            <span>PAD {i + 1}</span>
            <strong>{best ?? '—'}</strong>
            <span>{book.stamps[i] ? 'VISITED' : 'NOT YET'}</span>
          </li>
        ))}
      </ol>

      <button type="button" className="panel__close" onClick={close}>
        BACK TO FLYING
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
          <span>{option.toUpperCase()}</span>
        </label>
      ))}
    </fieldset>
  );
}
