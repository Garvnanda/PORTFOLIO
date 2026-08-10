# store/

zustand, for **discrete** state only: phase, current airport, prompt text, radio
line, last score, quality tier.

If a value changes more than a few times per session, it does not belong here —
it belongs in the mutable `flight` object in `sim/state.ts`.
