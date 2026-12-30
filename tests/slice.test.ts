import { describe, expect, it } from 'vitest';
import { BoxGeometry, BufferGeometry, Plane, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { FLESH, sliceGeometry } from '../src/engine/slice';

/** Signed volume; only correct for closed, consistently oriented meshes. */
function volume(g: BufferGeometry): number {
  const p = g.getAttribute('position');
  const index = g.getIndex();
  const n = index ? index.count : p.count;
  const at = (i: number) => new Vector3().fromBufferAttribute(p, index ? index.getX(i) : i);
  let sum = 0;
  for (let i = 0; i < n; i += 3) sum += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
  return sum;
}

/** Every directed edge of a closed mesh is matched by its opposite. */
function openEdges(g: BufferGeometry): number {
  const p = g.getAttribute('position');
  const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join();
  const edges = new Map<string, number>();
  for (let i = 0; i < p.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = key(i + k);
      const b = key(i + ((k + 1) % 3));
      if (a === b) continue;
      edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
      edges.set(`${b}|${a}`, (edges.get(`${b}|${a}`) ?? 0) - 1);
    }
  }
  return [...edges.values()].filter((v) => v !== 0).length;
}

describe('sliceGeometry', () => {
  const cases: [string, BufferGeometry, Plane][] = [
    ['sphere through the centre', new SphereGeometry(1, 24, 16), new Plane(new Vector3(0.3, 1, 0.2).normalize(), 0.013)],
    ['sphere off centre', new SphereGeometry(1, 24, 16), new Plane(new Vector3(1, 0.1, 0).normalize(), 0.6)],
    ['box with hard edges', new BoxGeometry(1, 2, 1, 3, 3, 3), new Plane(new Vector3(0.2, 1, 0.4).normalize(), 0.07)],
    ['torus, two separate caps', new TorusGeometry(1, 0.3, 12, 32), new Plane(new Vector3(1, 0.05, 0.02).normalize(), 0.03)],
    ['torus, tangential concave cap', new TorusGeometry(1, 0.3, 12, 32), new Plane(new Vector3(1, 0.05, 0.02).normalize(), 0.75)],
  ];

  it.each(cases)('%s: closed pieces that add up to the whole', (_name, geometry, plane) => {
    const pieces = sliceGeometry(geometry, plane)!;
    expect(pieces).not.toBeNull();
    const [front, back] = pieces;
    expect(volume(front)).toBeGreaterThan(0);
    expect(volume(back)).toBeGreaterThan(0);
    expect(volume(front) + volume(back)).toBeCloseTo(volume(geometry), 3);
    expect(openEdges(front)).toBe(0);
    expect(openEdges(back)).toBe(0);
  });

  it('puts each piece on its own side and marks the cut as flesh', () => {
    const plane = new Plane(new Vector3(0, 1, 0), 0.01);
    const [front, back] = sliceGeometry(new SphereGeometry(1, 16, 12), plane)!;
    front.computeBoundingBox();
    back.computeBoundingBox();
    expect(front.boundingBox!.min.y).toBeCloseTo(-0.01);
    expect(back.boundingBox!.max.y).toBeCloseTo(-0.01);
    const flesh = front.groups.find((g) => g.materialIndex === FLESH)!;
    const normal = front.getAttribute('normal');
    expect(flesh.count).toBeGreaterThan(0);
    for (let i = flesh.start; i < flesh.start + flesh.count; i++) expect(normal.getY(i)).toBeCloseTo(-1);
  });

  it('can cut a piece again and keeps the first cut as flesh', () => {
    const whole = new SphereGeometry(1, 24, 16);
    const [half] = sliceGeometry(whole, new Plane(new Vector3(0, 1, 0), 0.01))!;
    const fleshBefore = half.groups.find((g) => g.materialIndex === FLESH)!.count;
    const quarters = sliceGeometry(half, new Plane(new Vector3(1, 0.1, 0.03).normalize(), 0.02))!;
    expect(volume(quarters[0]) + volume(quarters[1])).toBeCloseTo(volume(half), 3);
    for (const q of quarters) {
      expect(openEdges(q)).toBe(0);
      expect(q.groups.find((g) => g.materialIndex === FLESH)!.count).toBeGreaterThan(fleshBefore / 2);
    }
  });

  it('returns null when the plane misses', () => {
    expect(sliceGeometry(new SphereGeometry(1, 8, 6), new Plane(new Vector3(0, 1, 0), 2))).toBeNull();
  });
});
