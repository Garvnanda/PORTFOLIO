import { useRef } from 'react';
import { PAGES } from '../content/portfolio';
import { ENTRIES, pageOf } from '../store/library';
import { useGame } from '../store/useGame';
import { Menu } from './Menu';
import { TITLE } from './parts';
import './bar.css';

/**
 * Whose site this is and the way round it, along the top like on any other site. Always there,
 * whatever the aircraft is doing: nobody has to fly to find out how to get in touch. The
 * names are the pages there are, and from here they open at once. All else is in the menu.
 */
export function Bar() {
  const phase = useGame((s) => s.phase);
  const at = useGame((s) => (s.phase === 'page' ? pageOf(s.section) : null));
  const menu = useGame((s) => s.overhead);
  const trigger = useRef<HTMLButtonElement>(null);
  if (phase === 'boot') return null;

  const { open, setOverhead } = useGame.getState();
  return (
    <header className="bar" data-solid={phase === 'page'}>
      <button type="button" className="bar__who" onClick={() => open('about')}>
        {ENTRIES.about[0].name}
      </button>
      <nav aria-label="Portfolio">
        <ul>
          {PAGES.map((id) => (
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
