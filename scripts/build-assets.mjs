// Downloads the CC0 source models from Poly Haven and turns them into small,
// game-ready GLB files in public/models. The results are committed, so this
// only has to run again when the model list changes.
//
//   npm run assets
//
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, simplify, textureCompress, transformMesh, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.asset-cache');
const OUT = path.join(ROOT, 'public', 'models');
const HEADERS = { 'User-Agent': 'game-asset-pipeline/1.0' };

// `node` picks one object out of a multi-object scene. `keepOrigin` is for the
// sword, whose origin sits at the guard and is used as the grip point.
const MODELS = [
  { out: 'apple', id: 'food_apple_01', tris: 3500 },
  { out: 'avocado', id: 'food_avocado_01', tris: 3500 },
  { out: 'banana', id: 'bananas', node: 'bananas_a', tris: 3500 },
  { out: 'kiwi', id: 'food_kiwi_01', tris: 3000 },
  { out: 'lemon', id: 'lemon', tris: 3500 },
  { out: 'lime', id: 'food_lime_01', tris: 3000 },
  { out: 'lychee', id: 'food_lychee_01', tris: 3500 },
  { out: 'pear', id: 'food_pears_asian_01', node: 'food_pears_asian_01_a', tris: 2500 },
  { out: 'pomegranate', id: 'food_pomegranate_01', tris: 4500 },
  { out: 'katana', id: 'antique_katana_01', tris: 6670, keepOrigin: true, texture: 1024 },
];

async function cachedFetch(url, file) {
  try {
    if ((await stat(file)).size > 0) return readFile(file);
  } catch {
    // not cached yet
  }
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const data = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
  return data;
}

async function fetchSource(id) {
  const dir = path.join(CACHE, id);
  const listing = JSON.parse(await cachedFetch(`https://api.polyhaven.com/files/${id}`, path.join(dir, 'files.json')));
  const { url, include } = listing.gltf['1k'].gltf;
  const main = path.join(dir, `${id}.gltf`);
  await cachedFetch(url, main);
  for (const [rel, info] of Object.entries(include)) {
    const target = path.resolve(dir, rel);
    if (!target.startsWith(dir + path.sep)) throw new Error(`Unsafe path in listing: ${rel}`);
    await cachedFetch(info.url, target);
  }
  return main;
}

async function build(model) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(await fetchSource(model.id));
  const scene = doc.getRoot().listScenes()[0];

  for (const node of scene.listChildren()) {
    if (model.node && node.getName() !== model.node) node.dispose();
    else node.setTranslation([0, 0, 0]);
  }

  const node = scene.listChildren()[0];
  if (!model.keepOrigin) {
    // Centre on the origin and scale to a bounding radius of 1 along the
    // longest half axis, so gameplay code can size every fruit the same way.
    const { min, max } = getBounds(scene);
    const c = min.map((v, i) => (v + max[i]) / 2);
    const s = 2 / Math.max(...max.map((v, i) => v - min[i]));
    transformMesh(node.getMesh(), [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, -c[0] * s, -c[1] * s, -c[2] * s, 1]);
  }

  const count = () => node.getMesh().listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  const before = count();
  await MeshoptSimplifier.ready;
  const size = model.texture ?? 512;
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, model.tris / before), error: 0.01 }),
    prune(),
    dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 86 }),
  );
  const file = path.join(OUT, `${model.out}.glb`);
  await io.write(file, doc);
  console.log(`${model.out.padEnd(12)} ${before} -> ${count()} tris, ${Math.round((await stat(file)).size / 1024)} KB`);
}

await mkdir(OUT, { recursive: true });
for (const model of MODELS) await build(model);

await mkdir(path.join(ROOT, 'public', 'mediapipe'), { recursive: true });
await writeFile(
  path.join(ROOT, 'public', 'mediapipe', 'pose_landmarker_lite.task'),
  await cachedFetch(
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    path.join(CACHE, 'pose_landmarker_lite.task'),
  ),
);
console.log('pose model   ok');
