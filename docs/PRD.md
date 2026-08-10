# PRD — Flight Portfolio

## Goal

A personal portfolio website that is memorable enough to be shared unprompted, while
still letting a recruiter find the substance in under a minute.

## Users

| User | Need | Path through the product |
|---|---|---|
| **The explorer** (friends, dev community, the curious) | To be delighted | Full experience. Boots the cockpit, flies all four approaches, reads chapters, finds easter eggs. |
| **The recruiter** (40 seconds, on a laptop, between other tabs) | To assess capability fast | Sees the boot sequence, clicks SKIP within 10s, lands on a fast plain page with projects and contact. |
| **The mobile visitor** (roughly half of all traffic) | Not to be given a broken desktop build | On-rails variant. Look around, watch the approach, read chapters. No flight controls. |

All three are first-class. The skip page is not a fallback — it is a product surface
with the same care as the sim.

## Functional requirements

### FR1 — Boot sequence
- Site opens on a cold, dark cockpit
- User flips the battery switch (this doubles as the audio-autoplay gesture)
- Avionics come alive progressively as assets load
- Progress is expressed as a pre-flight self-test, not a progress bar
- Total duration target: 15–20s on a mid-tier connection; never exceeds 30s
- Ends at `READY FOR DEPARTURE`

### FR2 — Flight
- Player controls pitch, roll, and throttle only
- Aircraft cannot crash, stall, or leave the approach corridor
- Guidance chevrons show the glideslope; a TARGET marker shows next altitude
- A context prompt (`SPACE — GEAR DOWN`) appears only when an action is available
- `R` rewinds to 2km from threshold at any time
- ATC lines play during the approach, dry and professional

### FR3 — Landing
- Touchdown is graded on sink rate, centreline offset, touchdown zone, and flare
- A score 0–100 and a one-line ATC-style verdict are shown
- No landing outcome blocks progress
- Aircraft decelerates; at low speed the context action becomes `OPEN CHAPTER`

### FR4 — Chapters
- Content renders on the aircraft's flight display, in the seat, without a scene change
- Clicking the display eases the camera to a straight-on reading view
- Content is data-driven from `content/chapters.ts`
- Supports text blocks, project blocks, images, and out-the-window personal images
- A departure board lets the player select the next destination

### FR5 — Skip
- A permanently visible, understated SKIP control
- Routes to a static, fast, no-WebGL page containing all portfolio content
- Fully keyboard navigable and screen-reader usable
- Independently linkable and shareable

### FR6 — Mobile
- Detected at load and routed to a separate on-rails build
- Touch look-around inside the cockpit; the aircraft flies itself
- Chapters open on the same display at each landing

### FR7 — Persistence (optional, Phase 6+)
- A logbook stored locally: flights flown, best score per airport, stamps collected

## Non-functional requirements

| Requirement | Target | Hard fail |
|---|---|---|
| Framerate | Locked 60fps on mid-tier laptop and modern phone | Any sustained drop below 50 |
| Jitter | Zero visible hitches after boot completes | Any GC pause or shader compile mid-flight |
| Total download | ≤ 40MB | > 60MB |
| Time to interactive | ≤ 20s | > 30s |
| Draw calls | ≤ 100 | > 150 |
| Visible triangles | ≤ 150k | > 220k |
| GPU memory | ≤ 150MB | > 250MB |
| Skip page load | < 1s | > 2s |

Framerate on low-end Android is explicitly out of scope — that is what the mobile
build exists to serve.

## Content model

Content is **placeholder until the build is complete.** The agent must never invent
biography, project descriptions, dates, or personal facts. Structure is built now;
data is poured in later by the owner.

Four chapters. Organisation (chronological vs thematic) is undecided and does not
block any engineering work.

## Success criteria

1. A stranger can land the aircraft on their first attempt without instructions.
2. Framerate never drops below 55 during a full four-airport session.
3. A recruiter can reach contact details within 15 seconds of arriving.
4. The site is live and shippable from the end of Phase 4 onward.
5. Someone shares it without being asked to.

## Out of scope

- Accounts, auth, comments, or any user-generated content
- Multiplayer or shared state
- A CMS. Content is typed data in the repo.
- Any second aircraft type
- Realistic navigation, taxi, or takeoff procedures
