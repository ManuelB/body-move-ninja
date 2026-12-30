import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3, type Plane } from 'three';

/** Vertex layout: position (3), normal (3), uv (2). */
const STRIDE = 8;

/** Material slots of the resulting pieces. */
export const SKIN = 0;
export const FLESH = 1;

type Loop = Vector3[];
/** Vertex data per side of the plane (front, back) and material (skin, flesh). */
type Buckets = [[number[], number[]], [number[], number[]]];

/** Ids that are equal for vertices at the same position, e.g. along UV seams. */
const weldCache = new WeakMap<BufferGeometry, Uint32Array>();

function positionIds(geometry: BufferGeometry): Uint32Array {
  const cached = weldCache.get(geometry);
  if (cached) return cached;
  const position = geometry.getAttribute('position');
  const ids = new Uint32Array(position.count);
  const seen = new Map<string, number>();
  const round = (v: number) => Math.round(v * 1e5);
  for (let i = 0; i < position.count; i++) {
    const key = `${round(position.getX(i))},${round(position.getY(i))},${round(position.getZ(i))}`;
    let id = seen.get(key);
    if (id === undefined) seen.set(key, (id = seen.size));
    ids[i] = id;
  }
  weldCache.set(geometry, ids);
  return ids;
}

/**
 * Cuts a mesh along a plane given in its local space and closes both pieces
 * with a cap. Returns the piece in front of the plane first, or null if the
 * plane misses the mesh. Pieces can be cut again; existing flesh stays flesh.
 */
export function sliceGeometry(geometry: BufferGeometry, plane: Plane): [BufferGeometry, BufferGeometry] | null {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const index = geometry.getIndex();
  const ids = positionIds(geometry);
  const count = index ? index.count : position.count;

  const distance = new Float32Array(position.count);
  const p = new Vector3();
  let front = 0;
  for (let i = 0; i < position.count; i++) {
    distance[i] = plane.distanceToPoint(p.fromBufferAttribute(position, i));
    if (distance[i] >= 0) front++;
  }
  if (front === 0 || front === position.count) return null;

  const pieces: Buckets = [[[], []], [[], []]];
  const oldFlesh = geometry.groups.find((g) => g.materialIndex === FLESH);
  const materialAt = (i: number) =>
    oldFlesh && i >= oldFlesh.start && i < oldFlesh.start + oldFlesh.count ? FLESH : SKIN;
  const vertex = (i: number): number[] => [
    position.getX(i), position.getY(i), position.getZ(i),
    normal.getX(i), normal.getY(i), normal.getZ(i),
    uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0,
  ];

  // Points on the cut, keyed by the mesh edge they lie on. Both triangles at an
  // edge produce the same key, so the segments link up without tolerances.
  const cutPoints = new Map<string, Vector3>();
  const next = new Map<string, string[]>();

  const cross = (a: number, b: number): { key: string; data: number[] } => {
    // Always interpolate in the same direction so shared edges match exactly.
    if (ids[a] > ids[b]) [a, b] = [b, a];
    const t = distance[a] / (distance[a] - distance[b]);
    const va = vertex(a);
    const vb = vertex(b);
    const data = va.map((v, k) => v + (vb[k] - v) * t);
    const key = `${ids[a]}_${ids[b]}`;
    if (!cutPoints.has(key)) cutPoints.set(key, new Vector3(data[0], data[1], data[2]));
    return { key, data };
  };

  for (let i = 0; i < count; i += 3) {
    const material = materialAt(i);
    const tri = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const sides = tri.map((v) => (distance[v] >= 0 ? 0 : 1));
    if (sides[0] === sides[1] && sides[1] === sides[2]) {
      for (const v of tri) pieces[sides[0]][material].push(...vertex(v));
      continue;
    }
    // Rotate so that the first vertex is the one alone on its side.
    const lone = sides[0] === sides[1] ? 2 : sides[0] === sides[2] ? 1 : 0;
    const [a, b, c] = [tri[lone], tri[(lone + 1) % 3], tri[(lone + 2) % 3]];
    const side = sides[lone];
    const ab = cross(a, b);
    const ac = cross(a, c);
    pieces[side][material].push(...vertex(a), ...ab.data, ...ac.data);
    pieces[1 - side][material].push(...ab.data, ...vertex(b), ...vertex(c), ...ab.data, ...vertex(c), ...ac.data);
    if (ab.key !== ac.key) {
      // Orient every segment the same way with respect to the plane.
      const [from, to] = side === 0 ? [ab.key, ac.key] : [ac.key, ab.key];
      const list = next.get(from);
      if (list) list.push(to);
      else next.set(from, [to]);
    }
  }

  for (const loop of traceLoops(cutPoints, next)) addCap(loop, plane.normal, pieces[0][FLESH], pieces[1][FLESH]);

  return pieces.map(([skin, flesh]) => toGeometry(skin, flesh)) as [BufferGeometry, BufferGeometry];
}

function traceLoops(points: Map<string, Vector3>, next: Map<string, string[]>): Loop[] {
  const loops: Loop[] = [];
  for (const start of next.keys()) {
    const loop: Loop = [];
    let key: string | undefined = start;
    while (key !== undefined) {
      const following: string | undefined = next.get(key)?.pop();
      if (following === undefined) break;
      loop.push(points.get(key)!);
      key = following;
      if (key === start) break;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** Closes a loop on both pieces. UVs are polar, so rind textures follow any outline. */
function addCap(loop: Loop, planeNormal: Vector3, front: number[], back: number[]): void {
  const u = new Vector3(1, 0, 0);
  if (Math.abs(planeNormal.x) > 0.9) u.set(0, 1, 0);
  u.addScaledVector(planeNormal, -u.dot(planeNormal)).normalize();
  const v = new Vector3().crossVectors(planeNormal, u);

  const flat = loop.map((q) => new Vector2(q.dot(u), q.dot(v)));
  const area = ShapeUtils.area(flat);
  if (Math.abs(area) < 1e-6) return;
  if (area < 0) {
    flat.reverse();
    loop = [...loop].reverse();
  }
  const centre = centroid(flat, Math.abs(area));
  const depth = loop[0].dot(planeNormal);
  const lift = (q: Vector2) => u.clone().multiplyScalar(q.x).addScaledVector(v, q.y).addScaledVector(planeNormal, depth);

  const emit = (corners: { p: Vector3; uv: Vector2 }[]) => {
    // The cap of the front piece faces backwards and vice versa.
    for (const { p, uv } of [corners[0], corners[2], corners[1]]) {
      front.push(p.x, p.y, p.z, -planeNormal.x, -planeNormal.y, -planeNormal.z, uv.x, uv.y);
    }
    for (const { p, uv } of corners) {
      back.push(p.x, p.y, p.z, planeNormal.x, planeNormal.y, planeNormal.z, uv.x, uv.y);
    }
  };
  const polar = (q: Vector2, radius: number) => {
    const d = q.clone().sub(centre).normalize();
    return new Vector2(0.5 + d.x * 0.5 * radius, 0.5 + d.y * 0.5 * radius);
  };

  const n = flat.length;
  if (isStarShaped(flat, centre, area)) {
    const middle = { p: lift(centre), uv: new Vector2(0.5, 0.5) };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      emit([middle, { p: loop[i], uv: polar(flat[i], 1) }, { p: loop[j], uv: polar(flat[j], 1) }]);
    }
  } else {
    // Banana-like outlines: no centre sees the whole rim, so skip the rind.
    for (const face of ShapeUtils.triangulateShape(flat, [])) {
      emit(face.map((i) => ({ p: loop[i], uv: polar(flat[i], 0.4) })));
    }
  }
}

function centroid(points: Vector2[], area: number): Vector2 {
  const c = new Vector2();
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const w = a.x * b.y - b.x * a.y;
    c.x += (a.x + b.x) * w;
    c.y += (a.y + b.y) * w;
  }
  return c.divideScalar(6 * area);
}

function isStarShaped(points: Vector2[], centre: Vector2, area: number): boolean {
  let backwards = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const w = (a.x - centre.x) * (b.y - centre.y) - (b.x - centre.x) * (a.y - centre.y);
    if (w < 0) backwards -= w / 2;
  }
  return backwards < Math.abs(area) * 0.02;
}

function toGeometry(skin: number[], flesh: number[]): BufferGeometry {
  const data = skin.concat(flesh);
  const count = data.length / STRIDE;
  const skinCount = skin.length / STRIDE;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const o = i * STRIDE;
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = data[o + k];
      normal[i * 3 + k] = data[o + 3 + k];
    }
    uv[i * 2] = data[o + 6];
    uv[i * 2 + 1] = data[o + 7];
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.addGroup(0, skinCount, SKIN);
  geometry.addGroup(skinCount, count - skinCount, FLESH);
  return geometry;
}
