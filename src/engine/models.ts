import {
  BufferGeometry, Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping,
  SphereGeometry, type Material, type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FRUITS, mulberry32, type FruitId } from '../game/catalog';
import { canvasTexture, fleshTexture } from './flesh';

export interface FruitModel {
  /** Centred on the origin, longest half axis 1. */
  geometry: BufferGeometry;
  skin: MeshStandardMaterial;
  flesh: MeshStandardMaterial;
}

export type SpecialSkin = 'power' | 'slow';

export interface ModelLibrary {
  fruits: Record<FruitId, FruitModel>;
  specials: Record<SpecialSkin, FruitModel>;
  katana: Group;
}

const PROCEDURAL = new Set<FruitId>(['watermelon', 'orange']);

export async function loadModels(onProgress: (done: number, total: number) => void): Promise<ModelLibrary> {
  const loader = new GLTFLoader();
  const base = import.meta.env.BASE_URL;
  const ids = Object.keys(FRUITS) as FruitId[];
  let done = 0;
  const step = <T>(value: T): T => {
    onProgress(++done, ids.length + 1);
    return value;
  };

  const load = async (id: FruitId): Promise<[FruitId, FruitModel]> => {
    const outside = PROCEDURAL.has(id)
      ? proceduralFruit(id as 'watermelon' | 'orange')
      : skinOf(await loader.loadAsync(`${base}models/${id}.glb`));
    const flesh = new MeshPhysicalMaterial({
      map: fleshTexture(id),
      color: 0xd6d6d6, // leaves headroom below the bloom threshold
      roughness: 0.38,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    });
    return step([id, { ...outside, flesh }]);
  };

  const [entries, katana] = await Promise.all([
    Promise.all(ids.map(load)),
    loader.loadAsync(`${base}models/katana.glb`).then((g) => step(g.scene)),
  ]);
  const fruits = Object.fromEntries(entries) as Record<FruitId, FruitModel>;
  return {
    fruits,
    katana,
    specials: {
      power: glowing(fruits.apple, 0xffb52e, 0x7a3f00, 1),
      slow: glowing(fruits.lime, 0x9fe8ff, 0x1477b8, 0.15),
    },
  };
}

function skinOf(gltf: { scene: Group }): Omit<FruitModel, 'flesh'> {
  let mesh: Mesh | undefined;
  gltf.scene.traverse((o) => {
    if ((o as Mesh).isMesh) mesh = o as Mesh;
  });
  if (!mesh) throw new Error('Model without a mesh');
  return { geometry: mesh.geometry as BufferGeometry, skin: mesh.material as MeshStandardMaterial };
}

/** Pickups look like a fruit cast in metal or ice. */
function glowing(model: FruitModel, color: number, emissive: number, metalness: number): FruitModel {
  const skin = new MeshPhysicalMaterial({
    color,
    metalness,
    roughness: 0.18,
    clearcoat: 1,
    emissive,
    emissiveIntensity: 1.6,
    normalMap: model.skin.normalMap,
  });
  const flesh = model.flesh.clone();
  flesh.emissive = new Color(emissive);
  flesh.emissiveIntensity = 0.8;
  return { geometry: model.geometry, skin, flesh };
}

/** No free scan of these two was good enough, but both are easy to model in code. */
function proceduralFruit(id: 'watermelon' | 'orange'): Omit<FruitModel, 'flesh'> {
  const geometry = new SphereGeometry(1, 64, 40);
  if (id === 'watermelon') {
    geometry.scale(0.8, 1, 0.8);
    geometry.computeVertexNormals();
    fixSeamNormals(geometry, 64, 40);
    return {
      geometry,
      skin: new MeshPhysicalMaterial({ map: watermelonSkin(), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    };
  }
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    // Dent at the stem and a slightly flattened body.
    const y = position.getY(i);
    position.setY(i, y * 0.95 - 0.045 * Math.exp(-(1 - y) * 110));
  }
  geometry.computeVertexNormals();
  fixSeamNormals(geometry, 64, 40);
  const pores = orangePores();
  return {
    geometry,
    skin: new MeshPhysicalMaterial({
      map: orangeSkin(),
      bumpMap: pores,
      bumpScale: 1.4,
      roughness: 0.46,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    }),
  };
}

/** computeVertexNormals leaves a visible line where a sphere's UVs wrap around. */
function fixSeamNormals(geometry: BufferGeometry, columns: number, rows: number): void {
  const n = geometry.getAttribute('normal');
  for (let row = 0; row <= rows; row++) {
    const a = row * (columns + 1);
    const b = a + columns;
    const x = n.getX(a) + n.getX(b);
    const y = n.getY(a) + n.getY(b);
    const z = n.getZ(a) + n.getZ(b);
    const length = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / length, y / length, z / length);
    n.setXYZ(b, x / length, y / length, z / length);
  }
}

function watermelonSkin(): Texture {
  const W = 1024;
  const H = 512;
  return canvasTexture(W, H, (g) => {
    const rng = mulberry32(42);
    g.fillStyle = '#7fae3f';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(60,110,40,.16)' : 'rgba(190,215,120,.16)';
      g.fillRect(rng() * W, rng() * H, 2 + rng() * 5, 4 + rng() * 14);
    }
    const stripes = 11;
    for (let s = 0; s < stripes; s++) {
      const x = ((s + 0.5) / stripes) * W;
      const phase = rng() * 10;
      for (const [width, color] of [[34, 'rgba(48,92,38,.6)'], [23, '#1d4a22'], [12, '#12351a']] as const) {
        g.fillStyle = color;
        g.beginPath();
        const edge = (side: number, y: number) =>
          x +
          Math.sin(y * 0.021 + phase) * 9 +
          side * width * (0.72 + 0.3 * Math.sin(y * 0.09 + phase * side) + 0.24 * Math.sin(y * 0.23 + phase + side));
        for (let y = 0; y <= H; y += 4) g.lineTo(edge(-1, y), y);
        for (let y = H; y >= 0; y -= 4) g.lineTo(edge(1, y), y);
        g.fill();
      }
    }
    poleSpot(g, W, 0, '#6d5a2b', 9);
    poleSpot(g, W, H, '#b7b06a', 7);
  });
}

function orangeSkin(): Texture {
  return canvasTexture(1024, 512, (g) => {
    const rng = mulberry32(5);
    g.fillStyle = '#f07a10';
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = rng() < 0.6 ? 'rgba(186,78,0,.3)' : 'rgba(255,170,60,.3)';
      g.beginPath();
      g.arc(rng() * 1024, rng() * 512, 1 + rng() * 2, 0, 7);
      g.fill();
    }
    poleSpot(g, 1024, 0, '#5b6b2a', 12);
  });
}

function orangePores(): Texture {
  const texture = canvasTexture(1024, 512, (g) => {
    const rng = mulberry32(9);
    g.fillStyle = '#b0b0b0';
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(40,40,40,${0.2 + rng() * 0.45})`;
      g.beginPath();
      g.arc(rng() * 1024, rng() * 512, 1.2 + rng() * 1.6, 0, 7);
      g.fill();
    }
  });
  texture.wrapS = RepeatWrapping;
  return texture;
}

/** A band at the edge of the texture ends up as a small disc around the pole. */
function poleSpot(g: CanvasRenderingContext2D, width: number, y: number, color: string, height: number): void {
  g.fillStyle = color;
  g.fillRect(0, y === 0 ? 0 : y - height, width, height);
}

export function pieceMaterials(model: FruitModel): Material[] {
  return [model.skin, model.flesh];
}
