import { places } from '../scene/PlaceNames';
import { sectionAt } from '../store/library';
import { goTo, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { PADS } from '../sim/pad';
import { TITLE } from './parts';
import './places.css';

/** What is where: a name over each of the four places, and a click sets off for it. */
export function Places() {
  const pad = useGame((s) => s.pad);
  const flying = useGame((s) => s.phase === 'flying');
  // Whoever wanted no directions gets none.
  const told = useCockpit((s) => s.auto || s.arrows);
  return (
    <nav className="places" aria-label="Places in the city">
      {PADS.map((_, i) => (
        <button
          key={i}
          ref={(el) => {
            places[i] = el;
          }}
          type="button"
          data-on="false"
          data-bound={flying && told && pad === i}
          onClick={(e) => {
            // Or the first key flown with puts a focus ring round it.
            if (e.detail > 0) e.currentTarget.blur();
            goTo(i);
          }}
        >
          {TITLE[sectionAt(i).id]}
          <em />
        </button>
      ))}
    </nav>
  );
}
