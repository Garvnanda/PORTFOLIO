/**
 * Letters as wide as they are heavy, for every title there is: capitals a hundred high, upright
 * strokes thirty-six wide and level ones twenty-four. Drawn here, so there is no font to load.
 * `scene/lettering.ts` cuts them out for the city, and `ui/Word.tsx` sets them on a page.
 *
 * The first outline of each is the letter, and the rest are holes in it. `w` is how much room
 * it takes. M, L and C as in an SVG path, but with up being up.
 */
const DRAWN: Readonly<Record<string, { readonly w: number; readonly d: string }>> = {
  A: { w: 142, d: 'M0 0L50 100L92 100L142 0L102 0L93 19L49 19L40 0M59 41L83 41L71 67' },
  B: { w: 130, d: 'M0 0L82 0C114 0 130 10 130 29C130 42 121 50 107 53C119 56 125 63 125 74C125 91 110 100 80 100L0 100M36 22L36 42L78 42C89 42 93 38 93 32C93 26 89 22 78 22M36 61L36 79L76 79C86 79 89 76 89 70C89 64 86 61 76 61' },
  C: { w: 132, d: 'M130 64C125 89 102 102 67 102C26 102 0 83 0 50C0 17 26 -2 66 -2C102 -2 126 11 132 36L94 41C90 28 81 22 67 22C48 22 37 33 37 50C37 67 48 78 67 78C81 78 90 72 93 60' },
  D: { w: 128, d: 'M0 0L66 0C106 0 128 18 128 50C128 82 106 100 66 100L0 100M36 24L36 76L62 76C81 76 91 68 91 50C91 32 81 24 62 24' },
  E: { w: 114, d: 'M0 0L0 100L112 100L112 76L36 76L36 62L104 62L104 39L36 39L36 24L114 24L114 0' },
  F: { w: 112, d: 'M0 0L0 100L112 100L112 76L36 76L36 58L103 58L103 34L36 34L36 0' },
  G: { w: 132, d: 'M130 66C126 89 102 102 67 102C26 102 0 83 0 50C0 17 26 -2 66 -2C96 -2 119 8 132 24L132 56L66 56L66 36L97 36L97 31C90 26 80 23 68 23C48 23 37 33 37 50C37 67 48 77 67 77C81 77 90 73 93 66' },
  H: { w: 126, d: 'M0 0L0 100L36 100L36 62L90 62L90 100L126 100L126 0L90 0L90 37L36 37L36 0' },
  I: { w: 36, d: 'M0 0L0 100L36 100L36 0' },
  J: { w: 108, d: 'M108 100L72 100L72 42C72 28 66 22 54 22C42 22 36 28 35 41L0 37C2 12 20 -2 54 -2C90 -2 108 13 108 43' },
  K: { w: 136, d: 'M0 0L0 100L36 100L36 61L84 100L132 100L76 55L136 0L89 0L49 35L36 25L36 0' },
  L: { w: 108, d: 'M0 0L0 100L36 100L36 25L108 25L108 0' },
  M: { w: 160, d: 'M0 0L0 100L48 100L80 39L112 100L160 100L160 0L126 0L126 60L95 0L65 0L34 60L34 0' },
  N: { w: 130, d: 'M0 0L0 100L38 100L95 41L95 100L130 100L130 0L92 0L35 59L35 0' },
  O: { w: 138, d: 'M69 102C27 102 0 83 0 50C0 17 27 -2 69 -2C111 -2 138 17 138 50C138 83 111 102 69 102M69 78C89 78 101 68 101 50C101 32 89 22 69 22C49 22 37 32 37 50C37 68 49 78 69 78' },
  P: { w: 126, d: 'M0 0L0 100L80 100C111 100 126 87 126 65C126 42 111 30 80 30L36 30L36 0M36 53L76 53C85 53 89 57 89 65C89 73 85 77 76 77L36 77' },
  R: { w: 131, d: 'M0 0L0 100L82 100C113 100 128 88 128 67C128 51 119 41 103 37L131 0L89 0L64 34L36 34L36 0M36 57L78 57C87 57 91 60 91 67C91 74 87 77 78 77L36 77' },
  S: { w: 122, d: 'M117 68C115 91 93 102 60 102C25 102 4 91 4 70C4 51 20 44 47 41C74 38 84 36 84 30C84 24 76 21 62 21C46 21 38 25 36 33L0 33C1 10 23 -2 61 -2C99 -2 121 9 121 31C121 51 105 58 77 61C50 64 41 65 41 71C41 76 47 79 60 79C73 79 80 76 82 68' },
  T: { w: 120, d: 'M0 100L120 100L120 75L78 75L78 0L42 0L42 75L0 75' },
  U: { w: 126, d: 'M0 100L36 100L36 46C36 30 46 24 63 24C80 24 90 30 90 46L90 100L126 100L126 44C126 14 101 -2 63 -2C25 -2 0 14 0 44' },
  V: { w: 140, d: 'M0 100L41 100L70 36L99 100L140 100L91 0L49 0' },
  W: { w: 200, d: 'M0 100L38 100L61 40L83 100L117 100L139 40L162 100L200 100L161 0L122 0L100 57L78 0L39 0' },
  X: { w: 142, d: 'M0 0L47 51L3 100L48 100L71 72L94 100L139 100L95 51L142 0L96 0L71 30L46 0' },
  Y: { w: 138, d: 'M0 100L44 100L69 61L94 100L138 100L87 35L87 0L51 0L51 35' },
  Z: { w: 122, d: 'M3 100L119 100L119 77L53 24L122 24L122 0L0 0L0 23L66 76L3 76' },
  '+': { w: 88, d: 'M31 7L31 37L0 37L0 63L31 63L31 93L57 93L57 63L88 63L88 37L57 37L57 7' },
};
const GAP = 8;
const SPACE = 46;
/** What two slanted sides next to each other leave open. */
const CLOSER: Readonly<Record<string, number>> = {
  AB: 4, AC: 12, AN: 4, AR: 4, AY: 34, CT: 4, DA: 10, EV: 6, GA: 6, GU: 2, HT: 2, KA: 12, KI: 4, LS: 4, NA: 4, OJ: 4, OR: 4, OW: 12, OZ: 4, RO: 4, RV: 14, TA: 28, TI: 0, UA: 10, VL: 6, XP: 2,
};

export const drawn = (letter: string): boolean => letter === ' ' || letter in DRAWN;

/** One line of letters, and how far along each of them stands. A hundred is the height of a capital. */
export function setLine(text: string): { readonly letters: readonly { readonly d: string; readonly x: number }[]; readonly w: number } {
  const letters: { d: string; x: number }[] = [];
  let x = 0;
  [...text].forEach((sign, i) => {
    if (sign === ' ') {
      x += SPACE;
      return;
    }
    const { w, d } = DRAWN[sign];
    letters.push({ d, x });
    x += w + GAP - (CLOSER[sign + (text[i + 1] ?? '')] ?? 0);
  });
  return { letters, w: x - GAP };
}
