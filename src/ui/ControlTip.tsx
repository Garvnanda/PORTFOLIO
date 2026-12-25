import { useEffect, useRef } from 'react';
import { CAREER_SCREEN, CONTROLS, GLASS_LABELS, LEVER_HINTS, LEVER_LABELS } from '../content/cockpit';
import { SECTIONS } from '../content/portfolio';
import { RAILS } from '../device';
import { LEVERS, PANES } from '../scene/aircraft';
import { CAREER, ENTRIES, labelOf } from '../store/library';
import { nameOf, reading, turns, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { hasRead, useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import './controlTip.css';

/**
 * The name of whatever the pointer is over in the cockpit, and how it is set.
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
      const y = Math.min(Math.max(e.clientY - 46, 8), innerHeight - 60);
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
          <strong>{words.name}</strong>
          {words.state && <span>{words.state}</span>}
          {words.hint && !RAILS && <em>{words.hint}</em>}
        </>
      )}
    </div>
  );
}

interface Words {
  readonly name: string;
  readonly state: string;
  readonly hint: string;
}

function control(id: number): Words {
  const { worked, answer } = useCockpit.getState();
  // What it had to say for itself, if it was this one that was just worked.
  const state = worked === id && answer ? answer : reading(id);
  return { name: nameOf(id), state, hint: turns(CONTROLS[id]) ? 'DRAG OR CLICK TO TURN' : '' };
}

function glass(index: number): Words {
  const { project, career, group } = useCockpit.getState();
  const { section } = useGame.getState();
  const name = index === 4 ? CAREER_SCREEN : GLASS_LABELS[PANES[index].id];
  const shown = [labelOf(section), null, ENTRIES.skills[group].name, ENTRIES.projects[project].name, CAREER[career].name][index];
  return shown ? { name, state: shown.toUpperCase(), hint: 'CLICK TO READ' } : { name, state: '', hint: 'CLICK TO LEAN IN, WHEEL TO ZOOM' };
}

function lamp(index: number): Words {
  const { id, label } = SECTIONS[index];
  return { name: label, state: hasRead(useLogbook.getState(), id) ? 'READ' : 'NOT READ YET', hint: 'CLICK TO READ' };
}

function lever(index: number): Words {
  const { kind } = LEVERS[index];
  return { name: LEVER_LABELS[kind], state: LEVER_HINTS[kind], hint: '' };
}

const KIND = { c: control, p: glass, s: lamp, l: lever } as const;
