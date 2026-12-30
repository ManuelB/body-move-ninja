# 0001: JavaScript or WebAssembly

- Status: accepted
- Date: 2026-12-30

## Context

The game renders 3D, simulates physics, runs a neural network on the webcam image and reads phone sensors, all at the same time. A sword that lags behind the hand feels broken, so frame time matters. We had to decide which language the game itself is written in.

What each frame needs:

| Work | Where the time goes |
| --- | --- |
| Pose detection | Numeric kernels, already shipped as WebAssembly by MediaPipe |
| Physics | Numeric kernels, already shipped as WebAssembly by Rapier |
| Rendering | On the GPU; the CPU only issues draw calls |
| Game rules, sensor fusion, hit tests | A few dozen objects per frame |
| Camera, sensors, sound, WebRTC, HTML | Browser APIs, only reachable through JavaScript |

## Options

1. **Everything in JavaScript or TypeScript.** Simple, but there is no pure JavaScript pose model or physics engine that matches the WebAssembly ones.
2. **Everything in WebAssembly** (Rust, or an engine such as Unity or Godot). Fast number crunching. However, every browser API needs a bridge, and this game consists mostly of browser APIs. Builds are slower and downloads larger.
3. **TypeScript for the game, WebAssembly inside libraries.**

## Decision

Option 3. We write TypeScript. WebAssembly comes in through Rapier and MediaPipe only, behind their JavaScript interfaces.

The pose model runs in a Web Worker. That matters more than the language: one inference takes longer than a frame, and on the main thread it would stop the game every time.

## Consequences

- Game logic costs 0.2 to 0.3 ms per frame, physics step included (measured on a laptop with integrated Intel Arc graphics). A frame at 60 Hz has 16.7 ms, so moving our own code to WebAssembly could not make a visible difference.
- No second toolchain. `npm install` and Vite are enough, and changes show up immediately.
- The pure parts (slicing, fusion, scoring, phases) are plain functions and classes that run in Node, so they are tested without a browser.
- The download includes 14 MB of MediaPipe WebAssembly (3.9 MB compressed) plus a 5.8 MB pose model. Both load only when the player turns on the camera.
- The Content Security Policy has to allow `wasm-unsafe-eval`.

## Revisit when

Our own code takes more than about 4 ms per frame, for example with hundreds of sliceable objects. The mesh slicer would then be the first candidate for WebAssembly.
