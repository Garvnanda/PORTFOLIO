import { Shape, type Path } from 'three';

/** One letter of `letters.ts`, cut out. */
export function outlines(d: string): Shape {
  const all: Path[] = [];
  let path: Path = new Shape();
  for (const [, command, rest] of d.matchAll(/([MLC])([^MLC]*)/g)) {
    const [a, b, c, e, f, g] = rest.trim().split(' ').map(Number);
    if (command === 'M') all.push((path = new Shape().moveTo(a, b)));
    else if (command === 'L') path.lineTo(a, b);
    else path.bezierCurveTo(a, b, c, e, f, g);
  }
  const letter = all[0] as Shape;
  letter.holes = all.slice(1);
  return letter;
}
