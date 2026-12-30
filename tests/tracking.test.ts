import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { LM, measureBody, type Landmark } from '../src/tracking/bodyPose';
import { OneEuroFilter } from '../src/tracking/OneEuroFilter';
import { deviceToGame, heading, yawCorrection } from '../src/tracking/orientation';
import { SwordFusion } from '../src/tracking/SwordFusion';

const blade = (q: Quaternion) => new Vector3(0, 1, 0).applyQuaternion(q);
const expectVector = (v: Vector3, [x, y, z]: number[]) => {
  expect(v.x).toBeCloseTo(x, 4);
  expect(v.y).toBeCloseTo(y, 4);
  expect(v.z).toBeCloseTo(z, 4);
};

/** A player in front of the camera, right hand out to their right at shoulder height. */
function player(rightHand = { x: 0.2, y: 0.4 }, offset = 0, size = 1) {
  const image: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  const world: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const set = (i: number, x: number, y: number) => {
    image[i] = { x: 0.5 + (x - 0.5) * size + offset, y: 0.5 + (y - 0.5) * size, z: 0, visibility: 1 };
  };
  set(LM.nose, 0.5, 0.25);
  set(LM.shoulder.left, 0.6, 0.4);
  set(LM.shoulder.right, 0.4, 0.4);
  for (const i of [LM.wrist.right, LM.index.right, LM.pinky.right]) set(i, rightHand.x, rightHand.y);
  world[LM.elbow.right] = { x: -0.3, y: 0, z: -0.1 };
  world[LM.wrist.right] = { x: -0.3, y: 0, z: -0.4 };
  return { image, world };
}

describe('phone orientation', () => {
  it('maps a phone lying flat to a blade pointing at the screen', () => {
    expectVector(blade(deviceToGame(0, 0, 0)), [0, 0, -1]);
  });
  it('maps an upright phone to a blade pointing up', () => {
    expectVector(blade(deviceToGame(0, 90, 0)), [0, 1, 0]);
  });
  it('turns the blade left when alpha grows', () => {
    expectVector(blade(deviceToGame(90, 0, 0)), [-1, 0, 0]);
  });
  it('keeps the heading while the phone is raised', () => {
    for (const beta of [0, 30, 60, 90, 120]) expect(heading(deviceToGame(40, beta, 0))).toBeCloseTo((40 * Math.PI) / 180, 4);
  });
  it('calibrates any heading to straight ahead', () => {
    const q = deviceToGame(217, 20, 0);
    expect(heading(yawCorrection(q).multiply(q))).toBeCloseTo(0, 5);
  });
});

describe('measureBody', () => {
  it('mirrors the image so the right hand is on the right', () => {
    const { image, world } = player();
    const pose = measureBody(image, world, 4 / 3)!;
    expect(pose.hands.right.x).toBeCloseTo(1.5);
    expect(pose.hands.right.y).toBeCloseTo(0);
    expect(pose.hands.right.forearm.z).toBeCloseTo(-1);
    expect(pose.hands.right.reach).toBeCloseTo(0.4);
  });
  it('does not depend on position or distance of the player', () => {
    const near = player();
    const far = player(undefined, 0.15, 0.4);
    const a = measureBody(near.image, near.world, 4 / 3)!.hands.right;
    const b = measureBody(far.image, far.world, 4 / 3)!.hands.right;
    expect(b.x).toBeCloseTo(a.x);
    expect(b.y).toBeCloseTo(a.y);
  });
  it('returns null without visible shoulders', () => {
    const { image, world } = player();
    image[LM.shoulder.left].visibility = 0.1;
    expect(measureBody(image, world, 4 / 3)).toBeNull();
  });
});

describe('OneEuroFilter', () => {
  it('suppresses jitter at rest but follows a fast move', () => {
    const f = new OneEuroFilter(1.5, 0.6);
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      const v = f.push(i % 2 ? 0.02 : -0.02, i / 30);
      if (i > 20) peak = Math.max(peak, Math.abs(v));
    }
    expect(peak).toBeLessThan(0.008);
    for (let i = 60; i < 66; i++) f.push(2, i / 30);
    expect(f.value).toBeGreaterThan(1.7);
  });
});

describe('SwordFusion', () => {
  const camera = new PerspectiveCamera(55, 16 / 9, 0.1, 100);
  camera.position.set(0, 1.6, 6.2);
  camera.updateMatrixWorld();

  const run = (fusion: SwordFusion, seconds: number, feed: (t: number) => void, from = 0) => {
    for (let t = from; t < from + seconds; t += 1 / 60) {
      feed(t);
      fusion.update(t, 1 / 60, camera);
    }
  };
  const feedBody = (fusion: SwordFusion, hand: { x: number; y: number }, t: number) => {
    const { image, world } = player(hand);
    const pose = measureBody(image, world, 4 / 3)!;
    fusion.onBody(pose, pose.shoulderWidth, t);
  };

  it('takes position from the body and rotation from the phone', () => {
    const fusion = new SwordFusion();
    run(fusion, 1, (t) => {
      feedBody(fusion, { x: 0.2, y: 0.2 }, t);
      fusion.onPhone(deviceToGame(130, 90, 0), t);
    });
    expect(fusion.source).toBe('body+phone');
    expect(fusion.hilt.x).toBeGreaterThan(1.5);
    expect(fusion.hilt.y).toBeGreaterThan(1.8);
    expect(blade(fusion.rotation).y).toBeCloseTo(1, 2);
  });

  it('falls back to whichever sensor is left, then to the mouse', () => {
    const fusion = new SwordFusion();
    run(fusion, 0.5, () => {});
    expect(fusion.source).toBe('mouse');
    run(fusion, 0.5, (t) => fusion.onPhone(deviceToGame(0, 45, 0), t), 1);
    expect(fusion.source).toBe('phone');
    run(fusion, 0.5, (t) => feedBody(fusion, { x: 0.3, y: 0.4 }, t), 4);
    expect(fusion.source).toBe('body');
  });

  it('keeps the phone calibration when a round starts in mid-swing', () => {
    const fusion = new SwordFusion();
    run(fusion, 0.5, (t) => fusion.onPhone(deviceToGame(0, 0, 0), t));
    fusion.recenterHead();
    run(fusion, 0.5, (t) => fusion.onPhone(deviceToGame(80, 0, 0), t), 0.5);
    expect((heading(fusion.rotation) * 180) / Math.PI).toBeCloseTo(80, 0);
  });

  it('pulls a drifted phone heading back towards the forearm', () => {
    const fusion = new SwordFusion();
    run(fusion, 0.5, (t) => {
      feedBody(fusion, { x: 0.3, y: 0.4 }, t);
      fusion.onPhone(deviceToGame(0, 0, 0), t);
    });
    // The forearm keeps pointing at the screen while the gyro drifts by 100 degrees.
    run(fusion, 10, (t) => {
      feedBody(fusion, { x: 0.3, y: 0.4 }, t);
      fusion.onPhone(deviceToGame(100, 0, 0), t);
    }, 0.5);
    expect((Math.abs(heading(fusion.rotation)) * 180) / Math.PI).toBeLessThan(55);
  });
});
