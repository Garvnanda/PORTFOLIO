/**
 * Work by other people that ships with the site. CC BY 4.0 asks for the name, the source, the
 * licence and a note that it was changed, where visitors can see them.
 */
export interface Credit {
  readonly what: string;
  readonly title: string;
  readonly source: string;
  readonly author: string;
  readonly profile: string;
  readonly licence: string;
  readonly terms: string;
}

export const CREDITS: readonly Credit[] = [
  {
    what: 'AIRCRAFT',
    title: 'EC 135',
    source: 'https://sketchfab.com/3d-models/ec-135-ec30f802c6ac43a8843948fbadb674d2',
    author: 'GRIP420',
    profile: 'https://sketchfab.com/GRIP420',
    licence: 'CC BY 4.0',
    terms: 'http://creativecommons.org/licenses/by/4.0/',
  },
];
