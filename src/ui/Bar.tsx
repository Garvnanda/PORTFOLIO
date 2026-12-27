import { useEffect, useRef } from 'react';
import { SECTIONS } from '../content/portfolio';
import { ENTRIES } from '../store/library';
import { useGame } from '../store/useGame';
import { Menu } from './Menu';
import { TITLE } from './parts';
import './bar.css';

/**
 * Whose site this is and the way round it, along the top like on any other site. Always there,
 * whatever the aircraft is doing: nobody has to fly to find out how to get in touch. From here
 * they open at once. All else is in the menu.
 */
/** Skills are under About, and are found there. */
const NAMES = SECTIONS.filter((s) => s.id !== 'skills');

export function Bar() {
  const phase = useGame((s) => s.phase);
  const at = useGame((s) => (s.phase !== 'page' ? null : s.section === 'skills' ? 'about' : s.section));
  const menu = useGame((s) => s.overhead);
  const trigger = useRef<HTMLButtonElement>(null);
  const names = useRef<HTMLElement>(null);
  // Where there is no room for all of them, the one that is open is in sight. `void`: see `SkipPage`.
  useEffect(() => void names.current?.querySelector('.bar__at')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), [at]);
  if (phase === 'boot') return null;

  const { open, setOverhead } = useGame.getState();
  return (
    <header className="bar" data-solid={phase === 'page'}>
      <button type="button" className="bar__who" onClick={() => open('about')}>
        {ENTRIES.about[0].name}
      </button>
      <nav aria-label="Portfolio" ref={names}>
        <ul>
          {NAMES.map(({ id }) => (
            <li key={id} className={at === id ? 'bar__at' : undefined}>
              <button type="button" aria-current={at === id ? 'page' : undefined} onClick={() => open(id)}>
                {TITLE[id]}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <button ref={trigger} type="button" className="bar__menu" aria-expanded={menu} onClick={() => setOverhead(!menu)}>
        {menu ? 'Close' : 'Menu'}
      </button>
      {menu && (
        <Menu
          close={() => {
            setOverhead(false);
            trigger.current?.focus();
          }}
        />
      )}
    </header>
  );
}
