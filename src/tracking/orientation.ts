import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

const EARTH_TO_GAME = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const UP = new Vector3(0, 1, 0);

/**
 * Converts the angles of a DeviceOrientationEvent (degrees) into a quaternion
 * in game space: x right, y up, -z away from the player. The phone's long axis
 * is its local +y, which is also the blade direction of the sword.
 *
 * The W3C angles are intrinsic Z-X'-Y'' rotations in an earth frame with z up.
 */
export function deviceToGame(alpha: number, beta: number, gamma: number, out = new Quaternion()): Quaternion {
  const euler = new Euler(
    MathUtils.degToRad(beta),
    MathUtils.degToRad(gamma),
    MathUtils.degToRad(alpha),
    'ZXY',
  );
  return out.setFromEuler(euler).premultiply(EARTH_TO_GAME);
}

/**
 * Heading in which the player points the phone, measured around the vertical
 * axis; 0 means straight at the screen. Uses the long axis when the phone lies
 * flat and its back when it is held upright, so it is stable in between.
 */
export function heading(q: Quaternion): number {
  const top = new Vector3(0, 1, 0).applyQuaternion(q);
  const back = new Vector3(0, 0, -1).applyQuaternion(q);
  const x = top.x + back.x;
  const z = top.z + back.z;
  return Math.atan2(-x, -z);
}

/** Rotation around the vertical axis that makes the current heading 0. */
export function yawCorrection(q: Quaternion): Quaternion {
  return new Quaternion().setFromAxisAngle(UP, -heading(q));
}

export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
