import { useGame } from '../store/useGame';
import { VIEWS, VIEW_ORDER } from '../scene/views';
import './viewSwitcher.css';

/**
 * Picks the camera. Three views, named the way the owner names them.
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
  const view = useGame((s) => s.view);
  const setView = useGame((s) => s.setView);
  const phase = useGame((s) => s.phase);

  // The reading view is a different room, same as the HUD.
  if (phase === 'chapter') return null;

  return (
    <nav className="views" aria-label="Camera view">
      {VIEW_ORDER.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => setView(id)}
          data-active={id === view}
          aria-pressed={id === view}
        >
          {VIEWS[id].label}
        </button>
      ))}
      <p className="views__hint">drag to look · double-click to centre</p>
    </nav>
  );
}
