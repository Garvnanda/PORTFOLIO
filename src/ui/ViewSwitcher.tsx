import { RAILS } from '../device';
import { goLive, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { TIMES, useSettings, WEATHERS } from '../store/useSettings';
import { VIEWS, VIEW_ORDER } from '../scene/views';
import './viewSwitcher.css';

/** Named in capitals, for the panel. Here nothing is. */
const said = (id: keyof typeof VIEWS): string => VIEWS[id].label.toLowerCase().replace('pov', 'POV');

/**
 * Who is flying, the sky over the city, and the camera, a word each until somebody wants to
 * change it. Three views, named the way the owner names them, the first of which is where
 * everybody starts, and BEST VIEW, which is whichever shows most of what is happening; three hours of the day; three kinds of weather;
 * and LIVE, which is all of it as it is outside right now.
 *
 * Buttons rather than a key: `IDEA.md` budgets five keys and they are all spoken for. The
 * lists are the browser's own popovers, which close on a click elsewhere and on Escape.
 *
 * The buttons keep focus after a mouse click, which would normally mean SPACE
 * re-triggers the last one pressed instead of the context action — `sim/input.ts`
 * calls `preventDefault()` on SPACE, which stops that. Tab-and-Enter still works.
 */
export function ViewSwitcher() {
  const chosen = useGame((s) => s.chosen);
  const choose = useGame((s) => s.choose);
  const auto = useCockpit((s) => s.auto);
  const phase = useGame((s) => s.phase);

  const { time, weather, live } = useSettings();

  // The page and the start screen are different rooms, same as the HUD.
  if (phase === 'page' || phase === 'boot') return null;

  return (
    <div className="views">
      {!RAILS && (
        <div className="views__who" role="group" aria-label="Who flies">
          <button type="button" aria-pressed={auto} onClick={() => useCockpit.setState({ auto: true, hold: false })}>
            auto drive
          </button>
          <button type="button" aria-pressed={!auto} onClick={() => useCockpit.setState({ auto: false, hold: false })}>
            manual
          </button>
        </div>
      )}
      <button type="button" className="views__open" popoverTarget="sky">
        sky <strong>{live ? 'live' : `${time}, ${weather}`}</strong>
      </button>
      <button type="button" className="views__open" popoverTarget="camera">
        camera <strong>{chosen === null ? 'best view' : said(chosen)}</strong>
      </button>

      <div id="sky" popover="auto" className="views__list views__sky" role="group" aria-label="Sky">
        <SkyChoices />
      </div>
      <nav id="camera" popover="auto" className="views__list views__cameras" aria-label="Camera view">
        <button type="button" onClick={() => choose(null)} aria-pressed={chosen === null}>
          best view
        </button>
        {VIEW_ORDER.map((id) => (
          <button key={id} type="button" onClick={() => choose(id)} aria-pressed={id === chosen}>
            {said(id)}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** The hour, the weather, and LIVE. On the start screen the hour is what it is painted for, and picked by its arrows. */
export function SkyChoices({ hours = true }: { hours?: boolean }) {
  const { time, weather, live } = useSettings();
  return (
    <>
      {hours && TIMES.map((t) => (
        <button key={t} type="button" aria-pressed={t === time} onClick={() => useSettings.setState({ time: t, live: false })}>
          {t}
        </button>
      ))}
      {hours && <hr />}
      {WEATHERS.map((w) => (
        <button key={w} type="button" aria-pressed={w === weather} onClick={() => useSettings.setState({ weather: w, live: false })}>
          {w}
        </button>
      ))}
      <hr />
      <button type="button" className="views__live" aria-pressed={live} title="The sky as it is outside right now" onClick={() => void goLive(!live)}>
        live
      </button>
    </>
  );
}
