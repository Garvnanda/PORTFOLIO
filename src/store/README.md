# store/

zustand, for **discrete** state only: phase, current place, prompt text, subtitle,
last score, what has been tried, quality tier.

If a value changes more than a few times per session, it does not belong here —
it belongs in the mutable `flight` object in `sim/state.ts`.
