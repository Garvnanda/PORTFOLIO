import { useEffect, useRef } from 'react';
import { reducedMotion } from '../device';
import './flaps.css';

/**
 * A line on a split-flap board, like the ones on the terminals: it clatters round to its text
 * whenever that changes. The letters are written straight to the page while they turn.
 *
 * Whatever holds it says the words to a screen reader, with an `aria-label`. This is only
 * how they look.
 */
const WHEEL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const TURN_MS = 42;
/** The first letter settles after this many turns, and each after it a little later. */
const FEWEST = 5;
const LATER = 1.1;

export function Flaps({ text }: { text: string }) {
  const board = useRef<HTMLSpanElement>(null);
  const words = text.toUpperCase().split(' ');

  useEffect(() => {
    const cells = [...(board.current?.querySelectorAll('i') ?? [])];
    const letters = [...text.toUpperCase().replaceAll(' ', '')];
    if (reducedMotion()) return;
    const last = FEWEST + cells.length * LATER;
    let turn = 0;
    const id = setInterval(() => {
      turn++;
      cells.forEach((cell, i) => {
        cell.textContent = turn >= FEWEST + i * LATER ? letters[i] : WHEEL[(i * 7 + turn * 11) % WHEEL.length];
      });
      if (turn > last) clearInterval(id);
    }, TURN_MS);
    return () => {
      clearInterval(id);
      cells.forEach((cell, i) => (cell.textContent = letters[i]));
    };
  }, [text]);

  // As wide as its longest word, so that no name, however long, is wider than the page.
  return (
    <span className="flaps" ref={board} aria-hidden="true" style={{ '--longest': Math.max(...words.map((w) => w.length)) } as React.CSSProperties}>
      {words.map((word, i) => (
        <b key={i}>
          {[...word].map((letter, n) => (
            <i key={n}>{letter}</i>
          ))}
        </b>
      ))}
    </span>
  );
}
