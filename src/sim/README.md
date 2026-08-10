# sim/

Pure TypeScript. **Imports nothing from React or Three.**

Owns the mutable `flight` object and steps it at a fixed 60Hz. Every function here
is a pure function or a mutation of `flight`, which makes the whole module
unit-testable with `vitest` and no DOM.

Phase 1 fills this: `state.ts`, `flightModel.ts`, `loop.ts`, `input.ts`.

Every magic number gets a unit comment (`// m/s`, `// rad/s`).
