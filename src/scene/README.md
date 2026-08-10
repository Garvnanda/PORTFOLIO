# scene/

All 3D objects, the camera rig, and post-processing.

**Never calls `setState`. Never allocates inside the frame loop.**

Reads `flight` inside `useFrame` via refs and writes straight to
`object3D.position` / `.rotation`. Scratch objects are hoisted to module scope and
prefixed `_`.
