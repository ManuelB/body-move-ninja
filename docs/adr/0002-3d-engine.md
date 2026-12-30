# 0002: 3D engine

- Status: accepted
- Date: 2026-12-30

## Context

We need physically based materials for scanned fruit, instancing for bamboo, petals and juice, custom shaders for the blade trail, and glTF loading. The most unusual requirement is **cutting meshes at runtime**: every slice creates two new closed meshes, so we need direct access to vertex data.

The engine shares the GPU with the pose model, so it should not take more than it needs.

## Options

| | three.js 0.188 | Babylon.js 9.40 | PlayCanvas 2.25 | Unity or Godot web export |
| --- | --- | --- | --- | --- |
| Licence | MIT | Apache 2.0 | MIT | Proprietary / MIT |
| Scope | Rendering library | Complete engine | Complete engine, built around an online editor | Complete engine with its own runtime |
| Access to vertex data | Direct, plain typed arrays | Good, through its own mesh classes | Good, through its own mesh classes | Through the engine's API |
| Physics, input, audio | Bring your own | Included | Included | Included |
| Webcam, phone link, HTML | Ordinary web code | Ordinary web code | Ordinary web code | Needs a JavaScript bridge |

Rendering backend within three.js: `WebGLRenderer` or the newer `WebGPURenderer`.

## Decision

**three.js with `WebGLRenderer`.**

A complete engine would mostly bring things we replace anyway: input comes from two unusual sensors, sound goes straight to Web Audio, and physics is a separate choice ([0003](0003-physics-engine.md)). With three.js a cut mesh is a `BufferGeometry` filled from arrays, which is exactly what the slicer produces.

WebGL 2 runs in every current browser. WebGPU would pay off with compute shaders or many thousands of draw calls, and we have neither. It would also make the custom shaders and the bloom pass a rewrite.

## Consequences

- We own the glue: game loop, entity list, resource disposal and physics sync. Most of it is `src/game/Game.ts`, about 800 lines.
- Slicing is our own module (`src/engine/slice.ts`) without further dependencies. It also closes the cut and maps the flesh texture so that the rind always follows the outline.
- Quality settings are up to us. On integrated graphics, 4x multisampling was the most expensive single item, so we use 2x and halve the bloom resolution. If frames still take too long, the stage lowers its quality step by step.
- three.js changes its API between minor versions. Read the migration guide before every upgrade.

## Revisit when

We want VR headsets, a level editor, or effects that need compute shaders.
