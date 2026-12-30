# 0003: Physics engine

- Status: accepted
- Date: 2026-12-30

## Context

Physics has two jobs that differ a lot:

1. **Flight and debris.** Whole fruit follow a throw. After a cut, two irregular pieces spin away, hit each other and come to rest on the floor.
2. **The blade.** A fast slash moves the tip several metres between two frames. The test has to catch everything in between, and it has to agree with what the player sees on a flat screen.

Slow motion has to work without the simulation falling apart.

## Options

| | Rapier 0.21 | cannon-es 0.20 | Havok 1.3 | Jolt 1.1 |
| --- | --- | --- | --- | --- |
| Implementation | Rust to WebAssembly | JavaScript | C++ to WebAssembly | C++ to WebAssembly |
| Licence of the npm package | Apache 2.0 | MIT | MIT | MIT |
| Last npm release | September 2026 | August 2022 | September 2026 | November 2026 |
| Convex hull from a point cloud | Built in | You supply the faces | Built in | Built in |
| Fit | TypeScript API, engine neutral | Simple, no longer maintained | Made for Babylon.js, engine source not published | Very capable, API is a thin layer over C++ with manual memory management |

We also considered no engine at all. Flight is one line of maths, but tumbling pieces that collide and settle are not.

## Decision

**Rapier** for flight and debris. **Our own swept test** for the blade.

Each piece gets a convex hull made from up to 90 of its vertices, which Rapier turns into a collider in one call.

The blade is deliberately not a physics body. On a flat screen nobody can tell whether a sword is 30 cm in front of a fruit, and a physically correct miss looks like a bug. `src/game/bladeHit.ts` therefore compares blade and fruit in perspective, at the depth of the fruit, and samples the whole path since the last frame. What looks like a hit is a hit.

## Consequences

- Fast slashes never pass through a fruit without hitting it. A unit test covers a blade that jumps right across one between two frames.
- Slow motion is a smaller time step. Bodies only fly and bounce, so a variable step is safe here. It means that a round cannot be replayed exactly.
- Whole fruit ignore each other in flight. Otherwise clusters would scatter before they reach the player.
- We use the `-compat` package, which carries the WebAssembly inside the JavaScript file. It is larger, but needs no special bundler setup.
- The engine is hidden behind `src/engine/Physics.ts` (about 100 lines), so replacing it touches one file.

## Revisit when

We need exact replays or networked multiplayer. That requires a fixed time step.
