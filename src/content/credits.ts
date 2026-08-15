/**
 * Attribution for CC-BY assets. This is a licence obligation, not a courtesy:
 * both models below are CC-BY-4.0, which permits commercial use and requires
 * the credit to appear wherever the work is shared.
 *
 * Typed data, zero logic — see ARCHITECTURE.md's rule for `content/`.
 */
export interface Credit {
  title: string;
  author: string;
  url: string;
  licence: string;
}

export const AIRCRAFT_CREDIT: Credit = {
  title: 'EC 135',
  author: 'GRIP420',
  url: 'https://sketchfab.com/3d-models/ec-135-ec30f802c6ac43a8843948fbadb674d2',
  licence: 'CC-BY-4.0',
};

export const PAD_CREDIT: Credit = {
  title: 'Heliport Helipad air base helicopter',
  author: 'ahmagh2e',
  url: 'https://sketchfab.com/3d-models/heliport-helipad-air-base-helicopter-5bc89e02a58b4ebca7404e5e35da2481',
  licence: 'CC-BY-4.0',
};

export const CREDITS: readonly Credit[] = [AIRCRAFT_CREDIT, PAD_CREDIT];
