import { useEffect, useRef } from 'react';
import { playSwitch } from '../audio/sound';
import { CONTROLS } from '../content/cockpit';
import { GROUPS } from '../content/discover';
import { SEATS, WAYS } from '../content/story';
import { RAILS } from '../device';
import { VIEW_ORDER } from '../scene/views';
import { sectionAt } from '../store/library';
import { HOW_MANY } from '../store/pilot';
import { goLive, markOf, nameOf, pointOut, showRound, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { QUALITIES, TIMES, useSettings, WEATHERS, type Settings as Values } from '../store/useSettings';
import { Credits } from './Credits';
import { HowToFly } from './Keys';
import { TITLE } from './parts';
import { SeatPicture } from './Seats';
import './menu.css';

/**
 * Everything that can be chosen, behind one word in the bar, so that none of it has to stand in
 * front of the city. Holds the aircraft still while it is open: looking for the subtitles never
 * costs an approach.
 */
export function Menu({ close }: { close: () => void }) {
  const settings = useSettings();
  const { flights, best, tried } = useLogbook();
  const chosen = useGame((s) => s.chosen);
  const { choose } = useGame.getState();
  const auto = useCockpit((s) => s.auto);
  const arrows = useCockpit((s) => s.arrows);
  const first = useRef<HTMLDivElement>(null);
  // The panel itself, and not the first thing in it: that would be a choice already half made.
  useEffect(() => first.current?.focus({ preventScroll: true }), []);

  const set = (change: Partial<Values>) => {
    playSwitch('toggle');
    useSettings.setState(change);
  };

  return (
    <div ref={first} tabIndex={-1} className="menu" data-panel role="dialog" aria-label="Menu" onKeyDown={(e) => e.key === 'Escape' && close()}>
      {!RAILS && (
        <Choice
          name="Who flies"
          value={auto ? 'ride' : arrows ? 'guided' : 'free'}
          options={WAYS.map((w) => w.id)}
          say={(id) => WAYS.find((w) => w.id === id)!.name}
          onPick={(id) => {
            const way = WAYS.find((w) => w.id === id)!;
            useCockpit.setState({ auto: way.auto, arrows: way.arrows, hold: false });
          }}
        />
      )}

      <fieldset className="choice choice--views">
        <legend>View</legend>
        {VIEW_ORDER.map((id) => (
          <label key={id}>
            <input type="radio" name="view" checked={chosen === id} onChange={() => choose(id)} />
            <span>
              <SeatPicture of={id} />
              {SEATS[id].name}
            </span>
          </label>
        ))}
        <label>
          <input type="radio" name="view" checked={chosen === null} onChange={() => choose(null)} />
          <span>Let the camera choose</span>
        </label>
      </fieldset>

      <Sky />

      <div className="switches">
        <Switch label="Sound" on={settings.sound} onChange={(sound) => set({ sound })} />
        <Switch label="Subtitles" on={settings.subtitles} onChange={(subtitles) => set({ subtitles })} />
        {!RAILS && <Switch label="Flight numbers" on={settings.hud} onChange={(hud) => set({ hud })} />}
      </div>

      <Choice name="Picture" value={settings.quality} options={QUALITIES} onPick={(quality) => set({ quality })} />

      {!RAILS && (
        <details>
          <summary>How to fly</summary>
          <HowToFly />
        </details>
      )}

      <details>
        <summary>
          The cockpit <span>{tried.length} of {HOW_MANY} tried</span>
        </summary>
        <p>Every knob, key and switch does something. Pick one to see where it is.</p>
        <button
          type="button"
          className="pill pill--less"
          onClick={() => {
            close();
            showRound();
          }}
        >
          Show me round
        </button>
        {GROUPS.map((g) => (
          <section key={g.name}>
            <h3>{g.name}</h3>
            <ul className="found">
              {g.ids.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    data-tried={tried.includes(id)}
                    onClick={() => {
                      close();
                      pointOut(id);
                    }}
                  >
                    {/* A keyboard of thirty letters is thirty letters, and not thirty names. */}
                    {'type' in CONTROLS[id].act ? markOf(id) : nameOf(id).replace('COMPUTER: ', '').replace('COMPUTER ', '').toLowerCase()}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </details>

      {flights > 0 && (
        <details>
          <summary>
            Your landings <span>{flights}</span>
          </summary>
          <ol className="logbook">
            {best.map((score, i) => (
              <li key={i} className="card">
                <span>{TITLE[sectionAt(i).id]}</span>
                <strong>{score ?? '-'}</strong>
              </li>
            ))}
          </ol>
        </details>
      )}

      <p className="menu__else">
        <a href="/portfolio">All of it on one plain page</a>
      </p>
      <Credits />
    </div>
  );
}

/** The hour, the weather, and LIVE, which is both as they are outside. Also on the way in. */
export function Sky() {
  const { time, weather, live } = useSettings();
  return (
    <fieldset className="choice choice--sky">
      <legend>Sky</legend>
      {[TIMES, WEATHERS].map((options, i) => (
        <div key={i} role="group" aria-label={i ? 'Weather' : 'Hour'}>
          {options.map((option) => (
            <button key={option} type="button" aria-pressed={option === (i ? weather : time)} onClick={() => useSettings.setState({ [i ? 'weather' : 'time']: option, live: false })}>
              {option}
            </button>
          ))}
        </div>
      ))}
      <button type="button" aria-pressed={live} title="The sky as it is outside right now" onClick={() => void goLive(!live)}>
        live
      </button>
    </fieldset>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)}>
      <span className="switch__light" aria-hidden="true" />
      {label}
    </button>
  );
}

/** One of several, on native radios so the arrows already work. */
function Choice<T extends string>({ name, value, options, say = (o) => o, onPick }: {
  name: string;
  value: T;
  options: readonly T[];
  say?: (option: T) => string;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{name}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={value === option} onChange={() => onPick(option)} />
          <span>{say(option)}</span>
        </label>
      ))}
    </fieldset>
  );
}

