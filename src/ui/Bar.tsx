import { useRef } from 'react';
import { PADS } from '../sim/pad';
import { ENTRIES, sectionAt } from '../store/library';
import { useGame } from '../store/useGame';
import { TITLE } from './parts';
import { Settings } from './Settings';
import './bar.css';

/**
 * Whose site this is and the way round it, along the top like on any other site. Always there,
 * whatever the aircraft is doing: nobody has to fly to find out how to get in touch. The four
 * names are the four places in the city, and from here they open at once.
 */
export function Bar() {
  const phase = useGame((s) => s.phase);
  const pad = useGame((s) => s.pad);
  const settings = useGame((s) => s.overhead);
  const trigger = useRef<HTMLButtonElement>(null);
  if (phase === 'boot') return null;

  const { open, setOverhead } = useGame.getState();
  return (
    <header className="bar">
      <button type="button" className="bar__who" onClick={() => open('about')}>
        <strong>{ENTRIES.about[0].name}</strong>
        <span>{ENTRIES.about[0].note}</span>
      </button>
      <nav aria-label="Portfolio">
        <ul>
          {PADS.map((_, i) => ({ ...sectionAt(i), at: i })).map((s) => (
            <li key={s.id} className={phase === 'page' && pad === s.at ? 'bar__at' : undefined}>
              <button type="button" aria-current={phase === 'page' && pad === s.at ? 'page' : undefined} onClick={() => open(s.id)}>
                {TITLE[s.id]}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="bar__else">
        <a href="/portfolio">Plain page</a>
        <button ref={trigger} type="button" aria-expanded={settings} onClick={() => setOverhead(!settings)}>
          Settings
        </button>
      </div>
      {settings && (
        <Settings
          close={() => {
            setOverhead(false);
            trigger.current?.focus();
          }}
        />
      )}
    </header>
  );
}
