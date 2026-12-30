# 0004: Fruit models

- Status: accepted
- Date: 2026-12-30

## Context

The fruit are what players look at all the time, and they get cut open. The models need:

- a licence that allows use and redistribution, since the files are part of this repository
- **closed surfaces**, otherwise a cut leaves holes
- one consistent style
- a small download

## Options

1. **Poly Haven.** Photo-scanned models with physically based textures, all CC0. Has apple, avocado, banana, kiwi, lemon, lime, lychee, pear and pomegranate, and even a katana. No watermelon and no orange.
2. **Low-poly packs** such as the Kenney Food Kit. Tiny files and a uniform look, but flat colours look cheap next to realistic light, and the shapes are too coarse for a convincing cut.
3. **Marketplaces** (Sketchfab, CGTrader). Largest choice. Licences differ per model, many need an account to download, and mixing authors means mixing styles.
4. **Everything procedural.** No licence questions, but a convincing pomegranate in code is a project of its own.

## Decision

**Poly Haven for nine fruits and the sword, procedural models for watermelon and orange.**

A fruit slicing game without a watermelon was not an option. Both missing fruits are nearly spheres, so a deformed sphere with a painted texture fits in next to the scans.

`scripts/build-assets.mjs` downloads the originals and makes them game-ready: pick one object, centre it, scale the longest half axis to 1, simplify to between 2,500 and 4,500 triangles, convert textures to 512 px WebP.

No scan has an inside. The flesh of all eleven fruits is painted on a canvas at startup (`src/engine/flesh.ts`) in polar coordinates, where the outer edge is always the skin. This way the rind follows the outline of any cut.

## Consequences

- All ten models together are 2.1 MB.
- CC0 requires no attribution. We name the authors in [CREDITS.md](../../CREDITS.md) anyway.
- Adding a Poly Haven fruit takes one line in the asset script, one entry in `src/game/catalog.ts` and a flesh painter.
- Slicing works on the visual mesh. Very concave shapes such as a banana cut lengthwise get plain flesh without a rind.
- The built models are committed, so the game does not depend on Poly Haven being reachable.
