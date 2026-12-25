import { RAILS } from '../device';
import { goLive, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { TIMES, useSettings, WEATHERS } from '../store/useSettings';
import { VIEWS, VIEW_ORDER } from '../scene/views';
import './viewSwitcher.css';

/**
 * Who is flying, the sky over the city, and the camera. Three views, named the way the owner
 * names them, and BEST VIEW, which is whichever shows most of what is happening; three hours of
 * the day; three kinds of weather; and LIVE, which is all of it as it is outside right now.
 *
 * Buttons rather than a key: `IDEA.md` budgets five keys and they are all
 * spoken for, and a view switch is the one control a visitor is most likely to
 * want before they have read anything.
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

  // The reading view and the start-up are different rooms, same as the HUD.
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
      <div className="views__sky" role="group" aria-label="Sky">
        {TIMES.map((t) => (
          <button key={t} type="button" aria-pressed={t === time} onClick={() => useSettings.setState({ time: t, live: false })}>
            {t}
          </button>
        ))}
        {WEATHERS.map((w) => (
          <button key={w} type="button" aria-pressed={w === weather} onClick={() => useSettings.setState({ weather: w, live: false })}>
            {w}
          </button>
        ))}
        <button type="button" className="views__live" aria-pressed={live} title="The sky as it is outside right now" onClick={() => void goLive(!live)}>
          live
        </button>
      </div>
      <nav className="views__cameras" aria-label="Camera view">
        <button type="button" onClick={() => choose(null)} aria-pressed={chosen === null}>
          best view
        </button>
        {VIEW_ORDER.map((id) => (
          <button key={id} type="button" onClick={() => choose(id)} aria-pressed={id === chosen}>
            {VIEWS[id].label}
          </button>
        ))}
      </nav>
    </div>
  );
}
