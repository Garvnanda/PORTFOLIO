import { places } from '../scene/PlaceNames';
import { HOLDS, sectionAt } from '../store/library';
import { goTo } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { hasRead, useLogbook } from '../store/useLogbook';
import { PADS } from '../sim/pad';
import { TITLE } from './parts';
import './places.css';

/** What is where: a name over each of the four places, with what is kept there, and a click sets off for it. */
export function Places() {
  const book = useLogbook();
  const pad = useGame((s) => s.pad);
  const flying = useGame((s) => s.phase === 'flying');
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
          data-bound={flying && pad === i}
          onClick={(e) => {
            // Or the first key flown with puts a focus ring round it.
            if (e.detail > 0) e.currentTarget.blur();
            goTo(i);
          }}
        >
          <strong>{TITLE[sectionAt(i).id]}</strong>
          <span>{HOLDS[i]}{hasRead(book, sectionAt(i).id) ? ' (read)' : ''}</span>
          <em />
        </button>
      ))}
    </nav>
  );
}
