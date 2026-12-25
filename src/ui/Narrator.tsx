import { useEffect } from 'react';
import { PILOT } from '../content/story';
import { RAILS } from '../device';
import { isAsked, type FlownWith } from '../sim/input';
import { flight } from '../sim/state';
import { sectionAt } from '../store/library';
import { ahead, fill, forReading, HOW_MANY, verdict } from '../store/pilot';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { TITLE } from './parts';

/**
 * The pilot, who tells the story as it goes: where this is, where it is going, what is there, and
 * what else there is to try when nobody is doing anything. Says one thing at a time, and nothing
 * twice in a flight. Whoever flies by hand for the first time is taught it, a key or two at a time,
 * and the next is not mentioned before the last has been used. The words are `content/story.ts`. Renders nothing: `ui/Hud.tsx` writes it down.
 */

/** Four times a second, so that a key which was only tapped is seen. Nothing here is per frame. */
const TICK_MS = 250;
const TELL_AFTER = 7; // s into a flight, what there is at the other end
const NEAR = 95; // m
/** s with nobody touching anything, before the first thing to try, and between those after it. */
const QUIET = 28;
/** ms, which is until it has been done. */
const UNTIL_DONE = 120_000;
/** s a control goes on being lit after it has been talked about. */
const LIT = 9;

export function Narrator() {
  useEffect(() => {
    /** What is still to be said, and what each is about. */
    let queue: { text: string; id?: number }[] = [];
    let flown = 0; // s
    let told = false;
    let neared = false;
    let quiet = 0; // s
    let lit = 0; // s
    let suggested = 0;
    let finished = useLogbook.getState().read.every(Boolean);

    const say = (text: string, id?: number) => queue.push({ text, id });
    const now = (text: string) => (queue = [{ text }]);

    /** How far the first flight by hand has got, and which keys of this step have been used. */
    let step = 0;
    let hello = '';
    const used = new Set<string>();
    const teaching = () => !RAILS && !useSettings.getState().taught && !useCockpit.getState().auto;
    /** They can fly, or have shown that they can. */
    const taught = () => {
      const { caption } = useGame.getState();
      if (PILOT.lesson.some((line) => caption?.endsWith(line))) useGame.setState({ caption: null });
      useSettings.setState({ taught: true });
    };
    const teach = () => {
      const { phase, caption, pad } = useGame.getState();
      for (const [, key] of PILOT.lesson[step].matchAll(/\[(\w)\]/g)) if (isAsked(flight, key as FlownWith)) used.add(key);
      // Off the ground is off the ground, whoever lifted it.
      const done = step === 0 ? phase === 'flying' : used.size === PILOT.lesson[step].split('[').length - 1;
      if (done) {
        used.clear();
        step++;
        if (step === PILOT.lesson.length) {
          taught();
          const { arrows } = useCockpit.getState();
          return now(fill(PILOT.learnt[arrows ? 'guided' : 'free'], { place: TITLE[sectionAt(pad).id] }));
        }
      }
      const line = hello + PILOT.lesson[step];
      if (done || caption === null) useGame.getState().say(line, UNTIL_DONE);
      hello = '';
    };

    const stops = [
      useGame.subscribe((s, was) => {
        // Behind the loader it is all gone through once, and nobody is there to hear it.
        if (!s.ready.displays || !was.ready.displays || s.phase === was.phase) return;
        const { auto, arrows } = useCockpit.getState();
        if (was.phase === 'boot') {
          const back = useLogbook.getState().read.some(Boolean);
          const hi = `${PILOT.hello[useSettings.getState().time]} ${back ? PILOT.again : ''}`.trim();
          if (teaching()) return void (hello = `${hi} `);
          now(hi);
          say(auto ? PILOT.ride : arrows ? PILOT.guided : PILOT.free);
        } else if (s.phase === 'flying') {
          flown = 0;
          told = neared = false;
          queue = [];
          if ((auto || arrows) && !teaching()) say(PILOT.leaving[s.pad]);
        } else if (s.phase === 'landed' && was.phase === 'flying') {
          if (teaching()) taught();
          if (!s.onPad) now(PILOT.roof);
          else if (auto) now(PILOT.landed[s.pad]);
          // Its mark is on its way: it is given in the same frame, after this.
          else queueMicrotask(() => {
            const { lastGrade, pad } = useGame.getState();
            now(lastGrade ? verdict(lastGrade.score) : PILOT.landed[pad]);
            if (lastGrade) say(PILOT.landed[pad]);
          });
        } else if (s.phase === 'page') {
          queue = [];
          useGame.setState({ caption: null });
        }
        else if (!finished && useLogbook.getState().read.every(Boolean)) {
          finished = true;
          say(PILOT.all);
        }
      }),
      useCockpit.subscribe((s, was) => {
        if (s.auto !== was.auto && useGame.getState().phase === 'flying' && useGame.getState().ready.displays) {
          // Said at once: whatever was being told was for the other of the two.
          useGame.setState({ caption: null });
          now(s.auto ? PILOT.mine : PILOT.yours);
        }
        // Worked: it need not be pointed at any more.
        if (s.worked !== was.worked && s.shown && s.tour === null && s.worked === s.shown.id) useCockpit.setState({ shown: null });
      }),
      useLogbook.subscribe((s, was) => {
        const line = s.tried.length > was.tried.length && PILOT.found[s.tried.length];
        if (line) say(fill(line, { left: HOW_MANY - s.tried.length }));
      }),
    ];
    const stir = () => void (quiet = 0);
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const) addEventListener(type, stir, { passive: true });

    const id = setInterval(() => {
      const { phase, ready, caption, overhead, view, pad } = useGame.getState();
      if (document.hidden || !ready.displays || overhead || (phase !== 'landed' && phase !== 'flying')) return;
      const { auto, arrows, tour, shown } = useCockpit.getState();
      const dt = TICK_MS / 1000;
      if (shown && tour === null && (lit += dt) > LIT) useCockpit.setState({ shown: null });
      if (!shown) lit = 0;
      if (tour !== null) return void (queue = []);

      if (phase === 'flying') flown += dt;
      if (teaching()) {
        if (phase === 'flying' && step > 1 && !flight.onGround && flight.distToPad < NEAR) taught();
        else return teach();
      }
      if (phase === 'flying') {
        if (!told && flown > TELL_AFTER && (auto || arrows)) {
          told = true;
          say(ahead(pad));
        }
        if (!neared && !auto && arrows && !flight.onGround && flown > 4 && flight.distToPad < NEAR) {
          neared = true;
          now(PILOT.near);
        }
      } else if (view === 'first' && !RAILS && (quiet += dt) > QUIET && queue.length === 0 && suggested < PILOT.idle.length) {
        quiet = 0;
        const { tried } = useLogbook.getState();
        const next = PILOT.idle.slice(suggested).findIndex((i) => !tried.includes(i.id));
        if (next < 0) return;
        const { says, id: about } = PILOT.idle[suggested + next];
        suggested += next + 1;
        say(says, about);
      }

      if (caption !== null || queue.length === 0) return;
      const { text, id: about } = queue.shift()!;
      useGame.getState().say(text, forReading(text));
      if (about !== undefined) {
        lit = 0;
        useCockpit.setState({ shown: { id: about, near: false } });
      }
    }, TICK_MS);
    return () => {
      clearInterval(id);
      stops.forEach((stop) => stop());
      for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const) removeEventListener(type, stir);
    };
  }, []);
  return null;
}
