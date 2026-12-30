import { MathUtils, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { BodyPose, Hand } from './bodyPose';
import { OneEuroFilter } from './OneEuroFilter';
import { heading, wrapAngle, yawCorrection } from './orientation';

export const BLADE_LENGTH = 2.5;
/** Depth of the hilt while the arm hangs relaxed. The camera sits at z = 6.2. */
const HILT_Z = 3.3;
const UP = new Vector3(0, 1, 0);

/** Exposure and transfer: how old a camera frame already is when we receive it. */
const CAMERA_LATENCY_S = 0.04;
/** Never extrapolate further than this, however slow the model is. */
const MAX_LEAD_S = 0.16;
const STALE_BODY_S = 0.6;
const STALE_PHONE_S = 1;

/** The gyro heading drifts; the forearm bounds the error to this angle. */
const DRIFT_TOLERANCE = MathUtils.degToRad(50);
const DRIFT_GAIN = 0.6;

export type SwordSource = 'body+phone' | 'phone' | 'body' | 'mouse';

/**
 * Combines both sensors into one sword pose.
 *
 *   webcam  -> where the hand is      (absolute, but about 30 Hz and laggy)
 *   phone   -> how the hand is turned (60 Hz and precise, but no position)
 *
 * Neither can do the other's job: a phone cannot integrate its accelerometer
 * into a usable position, and a single camera cannot see the wrist roll. If one
 * of them is missing, the sword degrades gracefully; the mouse is the last resort.
 */
export class SwordFusion {
  readonly hilt = new Vector3(0.6, 0.6, HILT_Z);
  readonly rotation = new Quaternion();
  /** Lateral and vertical head movement in world units, for parallax and dodging. */
  readonly head = { x: 0, y: 0 };
  hand: Hand = 'right';

  private readonly filters = {
    x: new OneEuroFilter(2.2, 0.9),
    y: new OneEuroFilter(2.2, 0.9),
    reach: new OneEuroFilter(1, 0.3),
    headX: new OneEuroFilter(1.2, 0.5),
    headY: new OneEuroFilter(1.2, 0.5),
  };
  private readonly forearm = new Vector3(0, 0, -1);
  private neutralNose: { x: number; y: number } | null = null;
  private bodyTime = -Infinity;
  private handTime = -Infinity;

  private readonly phoneRaw = new Quaternion();
  private readonly phoneYaw = new Quaternion();
  private phoneTime = -Infinity;
  private phoneCalibrated = false;

  private readonly pointer = { x: 0.2, y: 0 };
  private readonly keys = { x: 0, y: 0 };

  get source(): SwordSource {
    const body = this.now - this.handTime < STALE_BODY_S;
    const phone = this.now - this.phoneTime < STALE_PHONE_S;
    if (body && phone) return 'body+phone';
    if (phone) return 'phone';
    return body ? 'body' : 'mouse';
  }

  get bodyVisible(): boolean {
    return this.now - this.bodyTime < STALE_BODY_S;
  }

  private now = 0;

  /** @param time seconds at which the camera frame was captured */
  onBody(pose: BodyPose, scale: number, time: number): void {
    this.bodyTime = time;
    this.neutralNose ??= { ...pose.nose };
    this.filters.headX.push((pose.nose.x - this.neutralNose.x) / scale, time);
    this.filters.headY.push((pose.nose.y - this.neutralNose.y) / scale, time);

    const hand = pose.hands[this.hand];
    if (hand.visibility < 0.4) return;
    this.handTime = time;
    this.filters.x.push(hand.x, time);
    this.filters.y.push(hand.y, time);
    this.filters.reach.push(hand.reach, time);
    this.forearm.lerp(hand.forearm, 0.5).normalize();
  }

  onPhone(orientation: Quaternion, time: number): void {
    this.phoneTime = time;
    this.phoneRaw.copy(orientation);
    if (!this.phoneCalibrated) this.recenter();
  }

  /** Declares the current phone heading and head position as "facing the screen". */
  recenter(): void {
    this.phoneYaw.copy(yawCorrection(this.phoneRaw));
    this.phoneCalibrated = this.phoneTime > -Infinity;
    this.recenterHead();
  }

  /**
   * Declares the current head position as neutral. Rounds start with a slash, so
   * this must not touch the phone: its heading is anything but neutral then.
   */
  recenterHead(): void {
    this.neutralNose = null;
  }

  setPointer(ndcX: number, ndcY: number): void {
    this.pointer.x = ndcX;
    this.pointer.y = ndcY;
  }

  /** Keyboard lean, used when no body is tracked. */
  setLean(x: number, y: number): void {
    this.keys.x = x;
    this.keys.y = y;
  }

  setHand(hand: Hand): void {
    if (hand === this.hand) return;
    this.hand = hand;
    for (const f of [this.filters.x, this.filters.y, this.filters.reach]) f.reset();
  }

  update(now: number, dt: number, camera: PerspectiveCamera): void {
    this.now = now;
    this.updateHead(dt);
    const source = this.source;
    if (source === 'mouse') return this.updateFromPointer(camera, dt);

    const hilt = new Vector3();
    const rotation = new Quaternion();
    if (source !== 'body') {
      if (source === 'body+phone') this.correctDrift(dt);
      rotation.copy(this.phoneYaw).multiply(this.phoneRaw);
    } else {
      // A blade held like an extension of the arm, tilted up a little.
      const direction = this.forearm.clone().addScaledVector(UP, 0.45).normalize();
      rotation.setFromUnitVectors(UP, direction);
    }

    if (source === 'phone') {
      // No position known: swing around a virtual shoulder instead.
      const side = this.hand === 'right' ? 0.55 : -0.55;
      hilt.copy(UP).applyQuaternion(rotation).multiplyScalar(0.9).add(new Vector3(side, 0.75, HILT_Z + 0.2));
    } else {
      const lead = Math.min(now - this.handTime + CAMERA_LATENCY_S, MAX_LEAD_S);
      const predict = (f: OneEuroFilter) => f.value + MathUtils.clamp(f.velocity * lead, -0.5, 0.5);
      hilt.set(
        this.head.x * 0.5 + predict(this.filters.x) * 1.25,
        1.35 + predict(this.filters.y) * 1.05,
        HILT_Z - MathUtils.clamp(this.filters.reach.value, 0, 0.6),
      );
    }
    hilt.x = MathUtils.clamp(hilt.x, -2.9, 2.9);
    hilt.y = MathUtils.clamp(hilt.y, -0.2, 3.2);
    hilt.z = Math.min(hilt.z, HILT_Z + 0.6);

    this.hilt.lerp(hilt, damp(30, dt));
    this.rotation.slerp(rotation, damp(source === 'body' ? 18 : 45, dt));
  }

  /**
   * Phone gyros drift around the vertical axis over a few minutes. The forearm
   * seen by the camera is too coarse to steer the blade, but it does reveal
   * when the heading is off by more than a wrist can bend.
   */
  private correctDrift(dt: number): void {
    if (Math.hypot(this.forearm.x, this.forearm.z) < 0.6) return;
    const current = new Quaternion().copy(this.phoneYaw).multiply(this.phoneRaw);
    const blade = UP.clone().applyQuaternion(current);
    if (Math.hypot(blade.x, blade.z) < 0.6) return;
    const forearmHeading = Math.atan2(-this.forearm.x, -this.forearm.z);
    const error = wrapAngle(heading(current) - forearmHeading);
    const excess = Math.abs(error) - DRIFT_TOLERANCE;
    if (excess <= 0) return;
    const step = -Math.sign(error) * excess * DRIFT_GAIN * dt;
    this.phoneYaw.premultiply(new Quaternion().setFromAxisAngle(UP, step));
  }

  private updateHead(dt: number): void {
    const tracked = this.bodyVisible;
    const x = tracked ? this.filters.headX.value * 1.1 : this.keys.x * 1.3;
    const y = tracked ? this.filters.headY.value * 1.1 : this.keys.y * 1.1;
    const k = damp(14, dt);
    this.head.x += (MathUtils.clamp(x, -2.2, 2.2) - this.head.x) * k;
    this.head.y += (MathUtils.clamp(y, -1.4, 0.5) - this.head.y) * k;
  }

  /** Places the sword so that its tip covers the mouse pointer. */
  private updateFromPointer(camera: PerspectiveCamera, dt: number): void {
    const { x, y } = this.pointer;
    const hilt = new Vector3(0.5 + x * 1.1, 0.35 + y * 0.6, HILT_Z);
    const ray = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    const toHilt = camera.position.clone().sub(hilt);
    const b = ray.dot(toHilt);
    const c = toHilt.lengthSq() - BLADE_LENGTH * BLADE_LENGTH;
    const distance = -b + Math.sqrt(Math.max(0, b * b - c));
    const tip = camera.position.clone().addScaledVector(ray, distance);
    const rotation = new Quaternion().setFromUnitVectors(UP, tip.sub(hilt).normalize());
    const k = damp(40, dt);
    this.hilt.lerp(hilt, k);
    this.rotation.slerp(rotation, k);
  }
}

function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
