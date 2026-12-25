# START HERE

You are building a flight-simulator portfolio website. This file is your entry point.

## Read these before writing any code

Read them in this order. Do not skip any.

| File | What it gives you |
|---|---|
| `@docs/IDEA.md` | The concept, the taste behind it, and what makes it fail |
| `@docs/PRD.md` | Requirements, scope boundaries, success criteria |
| `@docs/ARCHITECTURE.md` | System design, data flow, module boundaries, pipeline |
| `@docs/TECHNICAL.md` | Full stack, every dependency, the maths, asset pipeline |
| `@docs/IMPLEMENTATION.md` | Phased build plan with per-phase exit criteria |
| `@docs/CLAUDE.md` | Hard rules. These override your defaults. Re-read before every phase. |

## The one-line summary

A portfolio laid out as one city, with a helicopter to get between its four places, flown by you or by
itself: About, Projects, Experience, Contact. A split-flap board on the terminal at each one lists the content; the cockpit
opens it too.
Locked 60fps. Zero jitter. A plain page for people who just want the resume.

## Ground rules you must not violate

1. **Feel before graphics.** Phase 1 is a grey box. Do not texture anything until
   the flight model feels right.
2. **Zero allocations in the frame loop.** No `new Vector3()` inside `useFrame`.
3. **Never `setState` per frame.** Flight state is a mutable plain object, not React state.
4. **Performance budget is a hard ceiling**, not a target. See `@docs/TECHNICAL.md`.
5. **Content is placeholder.** Never invent biography, project names, or personal
   facts about the owner. Use `PLACEHOLDER` and leave a `TODO(content)` marker.
6. **Do not reorder the phases.** Especially: Phase 4 ships before Phase 5 starts.

## Your first task

Do not start with Phase 1 code. Start by:

1. Reading all six docs above.
2. Writing `docs/PROGRESS.md` — a checklist derived from `IMPLEMENTATION.md`,
   with every task unchecked.
3. Confirming back to the human: your understanding of the project in five
   sentences, the phase you're starting, and the first three files you'll create.

Then wait for a go-ahead before writing code.

## Working agreement

- Work one phase at a time. Do not start Phase N+1 until Phase N's exit criteria pass.
- After each meaningful change, update `docs/PROGRESS.md`.
- If a decision isn't covered by the docs, ask. Do not guess on architecture.
- If you believe a doc is wrong, say so and explain why. Do not silently deviate.
