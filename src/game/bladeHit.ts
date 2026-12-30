import { Vector2, Vector3 } from 'three';

export interface Blade {
  base: Vector3;
  tip: Vector3;
}

export interface BladeHit {
  /** Position along the blade, 0 at the guard and 1 at the tip. */
  along: number;
  /** Speed of the blade at the contact point in world units per second. */
  speed: number;
  /** Direction of the swing at the contact point, on screen. */
  swing: Vector2;
  /** Contact point at the depth of the target. */
  point: Vector3;
}

const MAX_STEP = 0.25;
const NEAR = 0.4;

/**
 * Tests the area swept by the blade since the last frame against a sphere.
 *
 * On a flat screen nobody can judge whether a sword is 30 cm in front of a
 * fruit. The test therefore happens in perspective: blade and target are
 * compared at the depth of the target, so whatever looks like a hit is one.
 */
export function sweepBlade(
  previous: Blade,
  current: Blade,
  dt: number,
  eye: Vector3,
  centre: Vector3,
  radius: number,
): BladeHit | null {
  const depth = eye.z - centre.z;
  if (depth <= NEAR || dt <= 0) return null;
  const a0 = project(previous.base, eye, centre.z);
  const a1 = project(previous.tip, eye, centre.z);
  const b0 = project(current.base, eye, centre.z);
  const b1 = project(current.tip, eye, centre.z);
  const travel = Math.max(a0.distanceTo(b0), a1.distanceTo(b1));
  const steps = Math.min(48, Math.max(1, Math.ceil(travel / MAX_STEP)));
  const target = new Vector2(centre.x, centre.y);
  const from = new Vector2();
  const to = new Vector2();

  for (let i = 1; i <= steps; i++) {
    from.lerpVectors(a0, b0, i / steps);
    to.lerpVectors(a1, b1, i / steps);
    const along = closestOnSegment(from, to, target);
    const contact = from.clone().lerp(to, along);
    if (contact.distanceTo(target) > radius) continue;
    const before = a0.clone().lerp(a1, along);
    const after = b0.clone().lerp(b1, along);
    const swing = after.sub(before).divideScalar(dt);
    const speed = swing.length();
    if (speed > 0) swing.divideScalar(speed);
    return { along, speed, swing, point: new Vector3(contact.x, contact.y, centre.z) };
  }
  return null;
}

/** Projects a point from the eye onto the plane at depth z. */
function project(p: Vector3, eye: Vector3, z: number): Vector2 {
  const t = (eye.z - z) / Math.max(NEAR, eye.z - p.z);
  return new Vector2(eye.x + (p.x - eye.x) * t, eye.y + (p.y - eye.y) * t);
}

function closestOnSegment(a: Vector2, b: Vector2, p: Vector2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 1e-9) return 0;
  return Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
}

/**
 * Normal of the cut. The cut follows the swing on screen and runs away from the
 * viewer, tilted along the blade where the blade itself points into the screen.
 */
export function cutNormal(swing: Vector2, blade: Blade, eye: Vector3, point: Vector3): Vector3 {
  const view = point.clone().sub(eye).normalize();
  const along = blade.tip.clone().sub(blade.base).normalize();
  const depth = view.addScaledVector(along, Math.max(0, along.dot(view)) * 0.8);
  const normal = new Vector3(swing.x, swing.y, 0).cross(depth);
  return normal.lengthSq() > 1e-6 ? normal.normalize() : new Vector3(1, 0, 0);
}
