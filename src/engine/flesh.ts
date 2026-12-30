import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { mulberry32, type FruitId } from '../game/catalog';

const SIZE = 512;
const C = SIZE / 2;
type Ctx = CanvasRenderingContext2D;
type Painter = (g: Ctx, rng: () => number) => void;

/**
 * Cross-section textures. The scans are hollow, so the inside of each fruit is
 * painted here. Texture radius 1 is always the skin, whatever the cut looks like.
 */
const PAINTERS: Record<FruitId, Painter> = {
  apple(g, rng) {
    rings(g, [[1, '#b3202a'], [0.965, '#f7ecc0'], [0.8, '#fbf3d2'], [0.34, '#f3e6b0'], [0.31, '#faf1cf']]);
    speckle(g, rng, '#e8d793', 260, 0.35, 0.94, 1.6);
    star(g, 5, 0.25, 0.09, '#e6d08c');
    for (let i = 0; i < 5; i++) seed(g, (i / 5) * TAU, 0.14, 13, 6, '#4a2410');
  },
  avocado(g) {
    rings(g, [[1, '#23301a'], [0.95, '#7fa43a'], [0.88, '#b9cf62'], [0.74, '#e6e59a'], [0.5, '#efeaa9']]);
    const pit = g.createRadialGradient(C - 30, C - 34, 8, C, C, C * 0.44);
    pit.addColorStop(0, '#b9793f');
    pit.addColorStop(0.7, '#7a4420');
    pit.addColorStop(1, '#4c2810');
    disc(g, 0.43, pit);
  },
  banana(g, rng) {
    rings(g, [[1, '#d8b21f'], [0.93, '#fff3c4'], [0.82, '#fdf0b8'], [0.42, '#f6e39a'], [0.36, '#f9eab0']]);
    speckle(g, rng, '#efd98a', 200, 0.05, 0.85, 2);
    for (let i = 0; i < 3; i++) seed(g, (i / 3) * TAU, 0.13, 12, 5, '#8a6a34');
  },
  kiwi(g, rng) {
    rings(g, [[1, '#6b4a22'], [0.955, '#79b51c'], [0.86, '#8fcf2a'], [0.5, '#a9df45'], [0.3, '#eef3c0'], [0.2, '#f7f7da']]);
    rays(g, rng, 46, 0.26, 0.9, 'rgba(226,245,150,.55)', 3);
    for (let i = 0; i < 64; i++) seed(g, (i / 64) * TAU + rng() * 0.05, 0.36 + rng() * 0.16, 9, 4, '#17130c');
  },
  lemon: citrus('#f4cf1c', '#fffbe0', '#ffe95a', '#fff6a8', 9),
  lime: citrus('#5c9a1a', '#f4fbdc', '#b9e24d', '#dcf59a', 10),
  orange: citrus('#f08a12', '#fff0d6', '#ff9d25', '#ffc36b', 11),
  lychee(g, rng) {
    rings(g, [[1, '#a8283a'], [0.93, '#ffdfe2'], [0.88, '#fbf6f3'], [0.5, '#fffdfb']]);
    speckle(g, rng, '#eadfda', 120, 0.45, 0.85, 2);
    disc(g, 0.36, '#4d2412');
    disc(g, 0.3, '#6e3820');
  },
  pear(g, rng) {
    rings(g, [[1, '#a97a2c'], [0.965, '#fbf6dc'], [0.7, '#fffbe8'], [0.34, '#f1e8bd'], [0.3, '#faf4d6']]);
    speckle(g, rng, '#e7dcae', 420, 0.2, 0.94, 1.5);
    star(g, 5, 0.22, 0.08, '#dccb8e');
    for (let i = 0; i < 5; i++) seed(g, (i / 5) * TAU, 0.13, 12, 5, '#2f1a0d');
  },
  pomegranate(g, rng) {
    rings(g, [[1, '#a51f30'], [0.94, '#f6dfa6'], [0.86, '#f3d9a2']]);
    for (let chamber = 0; chamber < 6; chamber++) {
      const from = (chamber / 6) * TAU + 0.09;
      for (let i = 0; i < 46; i++) {
        const angle = from + rng() * (TAU / 6 - 0.18);
        const radius = 0.16 + Math.sqrt(rng()) * 0.64;
        aril(g, angle, radius, 15 + rng() * 7, rng);
      }
    }
  },
  watermelon(g, rng) {
    rings(g, [[1, '#1f5a24'], [0.965, '#7fbf5a'], [0.93, '#eef6cf'], [0.885, '#ff9d94'], [0.85, '#f4404c'], [0.5, '#ec2b3c'], [0.2, '#f5525a']]);
    speckle(g, rng, '#ff7a7d', 500, 0.05, 0.84, 2.4);
    for (let i = 0; i < 34; i++) {
      seed(g, (i / 34) * TAU + rng() * 0.15, i % 2 ? 0.66 + rng() * 0.08 : 0.4 + rng() * 0.12, 13, 7, '#1b0f0c');
    }
  },
};

const TAU = Math.PI * 2;

export function fleshTexture(id: FruitId): Texture {
  return canvasTexture(SIZE, SIZE, (g) => PAINTERS[id](g, mulberry32(id.length * 977)));
}

export function canvasTexture(width: number, height: number, draw: (g: Ctx) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function disc(g: Ctx, radius: number, fill: string | CanvasGradient): void {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(C, C, radius * C, 0, TAU);
  g.fill();
}

/** Soft transitions between [radius, colour] stops, from the skin inwards. */
function rings(g: Ctx, stops: [number, string][]): void {
  const gradient = g.createRadialGradient(C, C, 0, C, C, C);
  for (const [radius, color] of stops) gradient.addColorStop(radius, color);
  g.fillStyle = gradient;
  g.fillRect(0, 0, SIZE, SIZE);
}

function speckle(g: Ctx, rng: () => number, color: string, n: number, from: number, to: number, size: number): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU;
    const r = (from + rng() * (to - from)) * C;
    g.globalAlpha = 0.25 + rng() * 0.5;
    g.beginPath();
    g.arc(C + Math.cos(a) * r, C + Math.sin(a) * r, size * (0.6 + rng()), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

function rays(g: Ctx, rng: () => number, n: number, from: number, to: number, color: string, width: number): void {
  g.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng() * 0.06;
    g.lineWidth = width * (0.6 + rng());
    g.beginPath();
    g.moveTo(C + Math.cos(a) * from * C, C + Math.sin(a) * from * C);
    g.lineTo(C + Math.cos(a) * to * C, C + Math.sin(a) * to * C);
    g.stroke();
  }
}

function seed(g: Ctx, angle: number, radius: number, length: number, width: number, color: string): void {
  g.save();
  g.translate(C + Math.cos(angle) * radius * C, C + Math.sin(angle) * radius * C);
  g.rotate(angle);
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(0, 0, length, width, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  g.ellipse(-length * 0.25, -width * 0.35, length * 0.35, width * 0.2, 0, 0, TAU);
  g.fill();
  g.restore();
}

function star(g: Ctx, points: number, outer: number, inner: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU;
    const r = (i % 2 ? inner : outer) * C;
    g.lineTo(C + Math.cos(a) * r, C + Math.sin(a) * r);
  }
  g.fill();
}

function aril(g: Ctx, angle: number, radius: number, size: number, rng: () => number): void {
  g.save();
  g.translate(C + Math.cos(angle) * radius * C, C + Math.sin(angle) * radius * C);
  g.rotate(angle);
  const fill = g.createRadialGradient(-size * 0.3, -size * 0.3, 1, 0, 0, size * 1.2);
  fill.addColorStop(0, '#ff8d97');
  fill.addColorStop(0.4, rng() < 0.5 ? '#d3122f' : '#b80d2b');
  fill.addColorStop(1, '#5e0415');
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(0, 0, size * 1.15, size * 0.8, 0, 0, TAU);
  g.fill();
  g.restore();
}

function citrus(rind: string, pith: string, pulp: string, light: string, segments: number): Painter {
  return (g, rng) => {
    rings(g, [[1, rind], [0.95, rind], [0.93, pith], [0, pith]]);
    const step = TAU / segments;
    for (let i = 0; i < segments; i++) {
      const a = i * step;
      const wedge = () => {
        g.beginPath();
        g.moveTo(C + Math.cos(a + step / 2) * 0.09 * C, C + Math.sin(a + step / 2) * 0.09 * C);
        g.arc(C, C, 0.82 * C, a + 0.05, a + step - 0.05);
        g.closePath();
      };
      const fill = g.createRadialGradient(C, C, 0.1 * C, C, C, 0.85 * C);
      fill.addColorStop(0, light);
      fill.addColorStop(1, pulp);
      g.fillStyle = fill;
      g.strokeStyle = fill;
      g.lineJoin = 'round';
      g.lineWidth = 12;
      wedge();
      g.fill();
      g.stroke();
      // Juice sacs, pointing at the centre.
      g.save();
      wedge();
      g.clip();
      g.strokeStyle = light;
      for (let k = 0; k < 26; k++) {
        const t = a + rng() * step;
        const r = (0.2 + rng() * 0.6) * C;
        g.globalAlpha = 0.25 + rng() * 0.45;
        g.lineWidth = 1.5 + rng() * 3;
        g.beginPath();
        g.moveTo(C + Math.cos(t) * r, C + Math.sin(t) * r);
        g.lineTo(C + Math.cos(t) * (r + 40), C + Math.sin(t) * (r + 40));
        g.stroke();
      }
      g.restore();
    }
  };
}
