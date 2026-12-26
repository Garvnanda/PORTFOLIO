import { useEffect, useRef } from 'react';
import { CAREER_SCREEN, CONTROLS, GLASS_LABELS, GLASS_SAYS, LEVER_HINTS, LEVER_LABELS } from '../content/cockpit';
import { DESK_SAYS, SAYS } from '../content/discover';
import { SECTIONS } from '../content/portfolio';
import { RAILS } from '../device';
import { LEVERS, PANES } from '../scene/aircraft';
import { CAREER, ENTRIES, labelOf } from '../store/library';
import { HOW_MANY } from '../store/pilot';
import { nameOf, reading, turns, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { hasRead, useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import './controlTip.css';

/**
 * The name of whatever the pointer is over in the cockpit, how it is set, and what it is for.
 *
 * Follows the pointer by writing to the element, not through React: it re-renders only when
 * what it says changes.
 */
export function ControlTip() {
  const tip = useRef<HTMLDivElement>(null);
  // Whole stores, on purpose: any of it may be what the tip is about, and none changes often.
  const { hover } = useCockpit();
  useSettings();
  useGame();
  useLogbook();

  useEffect(() => {
    const follow = (e: PointerEvent) => {
      const t = tip.current;
      if (!t) return;
      // Kept on the screen: beside the pointer, on whichever side has the room.
      const x = e.clientX > innerWidth * 0.7 ? e.clientX - 16 - t.offsetWidth : e.clientX + 18;
      const y = Math.min(Math.max(e.clientY - 24 - t.offsetHeight / 2, 8), innerHeight - t.offsetHeight - 12);
      t.style.transform = `translate(${x}px, ${y}px)`;
    };
    addEventListener('pointermove', follow);
    addEventListener('pointerdown', follow);
    return () => {
      removeEventListener('pointermove', follow);
      removeEventListener('pointerdown', follow);
    };
  }, []);

  const words = hover === null ? null : KIND[hover[0] as keyof typeof KIND](Number(hover.slice(1)));
  return (
    <div ref={tip} className="control-tip" data-on={words !== null} role="status">
      {words && (
        <>
          <p>
            <strong>{words.name}</strong> {words.state && <span>{words.state}</span>}
          </p>
          {words.says && <p>{words.says}</p>}
          {words.hint && !RAILS && <em>{words.hint}</em>}
        </>
      )}
    </div>
  );
}

interface Words {
  readonly name: string;
  readonly state: string;
  readonly says: string;
  readonly hint: string;
}

function control(id: number): Words {
  const { worked, answer } = useCockpit.getState();
  // What it had to say for itself, if it was this one that was just worked.
  const state = worked === id && answer ? answer : reading(id);
  const { tried } = useLogbook.getState();
  // The first few times it says how it is done, and after that how much there still is.
  const hint = tried.includes(id) ? `${tried.length} of ${HOW_MANY} tried` : turns(CONTROLS[id]) ? 'Drag it, or click' : 'Click';
  return { name: nameOf(id), state, says: SAYS[id], hint };
}

function glass(index: number): Words {
  const { project, career, group } = useCockpit.getState();
  const { section } = useGame.getState();
  const { id } = PANES[index];
  const shown = [labelOf(section), null, ENTRIES.skills[group].name, ENTRIES.projects[project].name, CAREER[career].name][index];
  return { name: index === 4 ? CAREER_SCREEN : GLASS_LABELS[id], state: shown?.toUpperCase() ?? '', says: shown ? '' : GLASS_SAYS[id] ?? '', hint: shown ? 'Click to read it' : 'Click to lean in' };
}

function lamp(index: number): Words {
  const { id, label } = SECTIONS[index];
  return { name: label, state: hasRead(useLogbook.getState(), id) ? 'READ' : 'NOT READ YET', says: '', hint: 'Click to read it' };
}

function lever(index: number): Words {
  const { kind } = LEVERS[index];
  return { name: LEVER_LABELS[kind], state: '', says: '', hint: LEVER_HINTS[kind] };
}

const desk = (): Words => ({ name: 'LOWER PANEL', state: '', says: DESK_SAYS, hint: 'Click to see it close' });

const KIND = { c: control, p: glass, s: lamp, l: lever, d: desk } as const;
