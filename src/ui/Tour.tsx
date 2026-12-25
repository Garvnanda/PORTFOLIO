import { useEffect } from 'react';
import { TOUR } from '../content/discover';
import { mark } from '../scene/Cockpit';
import { lookAhead } from '../sim/look';
import { showRound, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import './tour.css';

/** ms to look at what it did, from further back, before the next one. */
const LOOK = 2600;

/**
 * Shown round the cockpit. The head goes up to one control, the pilot says what it is for, and
 * the visitor works it: then it goes back, for what it did, and on to the next. Also the ring
 * round whatever is being pointed out, in this and by the menu, which `Cockpit` keeps in place.
 */
export function Tour() {
  const at = useCockpit((s) => s.tour);
  const done = useCockpit((s) => s.tour !== null && s.worked === TOUR[s.tour].id);
  const shown = useCockpit((s) => s.shown);
  const away = useGame((s) => s.phase === 'page' || s.phase === 'boot' || s.overhead);
  const seated = useGame((s) => s.view === 'first');

  // Gone off to read something or to look from outside: that is the end of it.
  useEffect(() => {
    if (at !== null && (away || !seated)) showRound(null);
  }, [at, away, seated]);
  useEffect(() => {
    if (at === null || !done) return;
    // The last one takes off, and there is more to see out there than in here.
    if (at === TOUR.length - 1) return showRound(null);
    lookAhead();
    const next = setTimeout(() => showRound(at + 1), LOOK);
    return () => clearTimeout(next);
  }, [at, done]);

  return (
    <>
      <div ref={mark} className="mark" data-on="false" aria-hidden="true" key={shown?.id}>
        <i />
      </div>
      {at !== null && !away && (
        <section className="tour" role="dialog" aria-label="Round the cockpit">
          <p key={at} aria-live="polite">
            {TOUR[at].says}
          </p>
          <div>
            <button type="button" className="pill pill--less" onClick={() => showRound(null)}>
              Enough
            </button>
            <span>
              {at + 1} of {TOUR.length}
            </span>
            <button type="button" className="pill" onClick={() => showRound(at + 1)}>
              {at + 1 < TOUR.length ? 'Next' : 'Done'}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
