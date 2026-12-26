import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { playSwitch } from '../audio/sound';
import { PLACES } from '../content/portfolio';
import { SEATS } from '../content/story';
import { VIEW_ORDER } from '../scene/views';
import { goTo } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { TIMES, useSettings, WEATHERS } from '../store/useSettings';
import './tools.css';

/**
 * The few things people reach for, bottom right (the owner's choice, 2026-12-26): the hour, the
 * weather, the sound, where to watch from, and where to fly next. A click is the next one along, and
 * the picture on the button acts it out: the sun goes down behind its horizon, the cloud comes over
 * and rains, the eye moves from the seat to the nose to behind the tail. All of it is in the menu as well.
 */
/** The last is the best one for right now: `direct` in `scene/cameras.ts`. */
const EVERY_VIEW = [...VIEW_ORDER, null] as const;
const nextIn = <T,>(all: readonly T[], now: T): T => all[(all.indexOf(now) + 1) % all.length];
/** ms the name stays out after a tap: a finger does not hover. */
const SAID_FOR = 1600;
/** Or the first key flown with would put a focus ring round it. */
const letGo = (e: MouseEvent<HTMLButtonElement>) => e.detail > 0 && e.currentTarget.blur();

export function Tools() {
  const { time, weather, sound } = useSettings();
  const view = useGame((s) => s.chosen);
  const set = useSettings.setState;
  const [said, setSaid] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!said) return;
    const id = setTimeout(() => setSaid(''), SAID_FOR);
    return () => clearTimeout(id);
  }, [said, time, weather, sound, view]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', away);
    };
  }, [open]);

  const tool = (name: string, now: string, change: () => void, picture: ReactNode) => (
    <button
      type="button"
      className="tool"
      data-now={now}
      data-said={said === name}
      onClick={(e) => {
        letGo(e);
        playSwitch('toggle');
        change();
        setSaid(name);
      }}
    >
      <span>
        {name} <b>{now}</b>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {picture}
      </svg>
    </button>
  );

  return (
    <div className="tools" ref={box} role="group" aria-label="Quick controls">
      {/* Whoever picks a sky does not want the one outside any more. */}
      {tool('Sky', time, () => set({ time: nextIn(TIMES, time), live: false }), (
        <>
          <clipPath id="over-the-horizon">
            <path d="M0 0H24V17H0z" />
          </clipPath>
          <g clipPath="url(#over-the-horizon)">
            <circle className="sky__sun" cx="12" cy="9" r="4.4" />
            <path className="sky__moon" d="M16.6 11.2A5 5 0 1 1 11.6 3.8 4 4 0 0 0 16.6 11.2z" />
          </g>
          <path d="M3 17H21M8 20.5H16" />
        </>
      ))}
      {tool('Weather', weather, () => set({ weather: nextIn(WEATHERS, weather), live: false }), (
        <>
          <path className="air__sun" d="M12 8.2a3.8 3.8 0 1 0 .01 0M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M19.5 12H21.5M5.3 5.3L6.7 6.7M17.3 17.3L18.7 18.7M5.3 18.7L6.7 17.3M17.3 6.7L18.7 5.3" />
          <path className="air__cloud" d="M7.3 14a3.8 3.8 0 0 1 0-7.6 5.2 5.2 0 0 1 9.9 1.2A3.25 3.25 0 0 1 16.8 14z" />
          <path className="air__haze" d="M4.5 17.5H19.5M8 21H16" />
          {[8.5, 12.5, 16.5].map((x) => (
            <path key={x} className="air__rain" d={`M${x} 17l-1 3.8`} />
          ))}
        </>
      ))}
      {tool('Sound', sound ? 'on' : 'off', () => set({ sound: !sound }), (
        <>
          <path d="M3.5 9.5V14.5H7.5L12.5 19V5L7.5 9.5z" />
          <path className="ear__near" d="M15.5 9.2a4 4 0 0 1 0 5.6" />
          <path className="ear__far" d="M18.3 6.5a7.8 7.8 0 0 1 0 11" />
          <path className="ear__off" d="M16 9.5L21 14.5M21 9.5L16 14.5" />
        </>
      ))}
      {tool('View', view ? SEATS[view].name : 'best', () => useGame.getState().choose(nextIn(EVERY_VIEW, view)), (
        <>
          <path d="M4 7H16M10 7V9.5M10 9.5C6.5 9.5 4 12 4 14.5C4 16 5 17 6.5 17H12C14 17 14.8 15.6 15 14L21.5 12V9.5M5 20.5H14M8 17V20.5M12 17V20.5" />
          <circle className="eye" cx="9.5" cy="13.4" r="2.1" />
          <path className="eye__best" d="M19 1.2L20 4 22.8 5 20 6 19 8.8 18 6 15.2 5 18 4z" />
        </>
      ))}
      <button
        type="button"
        className="tool tool--fly"
        aria-expanded={open}
        onClick={(e) => {
          letGo(e);
          playSwitch('toggle');
          setSaid('');
          setOpen(!open);
        }}
      >
        <span>Next helipad</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" pathLength="60" />
          <path d="M9 8V16M15 8V16M9 12H15" />
        </svg>
      </button>
      <Helipads open={open} done={() => setOpen(false)} />
    </div>
  );
}

/** The four, in the order they are meant to be read. A click does what one on the name over the roof does. */
function Helipads({ open, done }: { open: boolean; done: () => void }) {
  const pad = useGame((s) => s.pad);
  const flying = useGame((s) => s.phase === 'flying');
  const onPad = useGame((s) => s.onPad);
  return (
    <ol className="tools__pads" data-open={open} inert={!open}>
      {PLACES.map((name, i) => (
        <li key={name} style={{ '--i': PLACES.length - 1 - i } as CSSProperties}>
          <button
            type="button"
            onClick={(e) => {
              letGo(e);
              done();
              goTo(i);
            }}
          >
            {name}
            {pad === i && (flying || onPad) && <b>{flying ? 'on the way' : 'you are here'}</b>}
          </button>
        </li>
      ))}
    </ol>
  );
}
