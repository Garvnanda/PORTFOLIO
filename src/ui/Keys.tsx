import { useEffect, useRef } from 'react';
import { HANDS_OFF, KEYS, OTHER_KEYS } from '../content/story';
import { holdKey, isAsked, letGo, type FlownWith } from '../sim/input';
import { flight } from '../sim/state';
import './keys.css';

/** As fast as a key is seen to light up under the finger. */
const REFRESH_MS = 60;

/** What the pilot says, with the keys in it drawn as keys. */
export const spell = (line: string) => line.split(/\[(\w+)\]/).map((bit, i) => (i % 2 ? <kbd key={i}>{bit}</kbd> : bit));

/**
 * The six keys it is flown with, lying as they do on the keyboard. In flight they light up as they
 * are used, the ones the pilot is talking about are marked, and they can be held with the pointer.
 */
export function Keys({ said }: { said?: string }) {
  const block = useRef<HTMLDivElement>(null);
  const live = said !== undefined;
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      for (const key of block.current!.children) (key as HTMLElement).dataset.on = String(isAsked(flight, (key as HTMLElement).dataset.key as FlownWith));
    }, REFRESH_MS);
    return () => {
      clearInterval(id);
      letGo();
    };
  }, [live]);
  const Key = live ? 'button' : 'div';
  return (
    <div className="keys" ref={block}>
      {KEYS.map(({ key, what }) => (
        <Key
          key={key}
          data-key={key}
          data-asked={said?.includes(`[${key}]`)}
          {...(live && {
            type: 'button',
            tabIndex: -1,
            // Or it takes the keyboard, and Space is its own from then on.
            onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
            onPointerDown: (e: React.PointerEvent) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              holdKey(key, true);
            },
            onLostPointerCapture: () => holdKey(key, false),
          })}
        >
          <kbd>{key}</kbd>
          {what}
        </Key>
      ))}
    </div>
  );
}

export function HowToFly() {
  return (
    <>
      <Keys />
      <dl className="keys__else">
        {OTHER_KEYS.map(({ key, what }) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <p>{HANDS_OFF}</p>
    </>
  );
}
