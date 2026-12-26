import { HANDS_OFF, KEYS } from '../content/story';
import type { ViewId } from '../scene/views';

/** What the way in and the menu both show. */

/** The city as it is seen from there. Taken of the site itself: see `scripts/shoot-views.mjs`. */
export const SeatPicture = ({ of }: { of: ViewId }) => <img src={`/views/${of}.webp`} width={480} height={300} alt="" decoding="async" />;

export function HowToFly() {
  return (
    <>
      <dl className="keys">
        {KEYS.map(({ keys, what }) => (
          <div key={what}>
            <dt>
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <p>{HANDS_OFF}</p>
    </>
  );
}
