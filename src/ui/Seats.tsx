import type { ViewId } from '../scene/views';

/** What the way in and the menu both show. */

/** The city as it is seen from there. Taken of the site itself: see `scripts/shoot-views.mjs`. */
export const SeatPicture = ({ of }: { of: ViewId }) => <img src={`/views/${of}.webp`} width={480} height={300} alt="" decoding="async" />;
