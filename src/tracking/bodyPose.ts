import { Vector3 } from 'three';

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type Hand = 'left' | 'right';

export interface HandPose {
  /** Relative to the shoulder centre, in shoulder widths. +x is the player's right, +y is up. */
  x: number;
  y: number;
  /** How far the hand is stretched towards the screen, in metres. */
  reach: number;
  /** Elbow to wrist direction in game space (-z points into the screen). */
  forearm: Vector3;
  visibility: number;
}

export interface BodyPose {
  /** Nose in image heights, mirrored so +x is the player's right, +y is up. */
  nose: { x: number; y: number };
  shoulderWidth: number;
  hands: Record<Hand, HandPose>;
}

// Indices of the MediaPipe Pose Landmarker model.
export const LM = {
  nose: 0,
  shoulder: { left: 11, right: 12 },
  elbow: { left: 13, right: 14 },
  wrist: { left: 15, right: 16 },
  pinky: { left: 17, right: 18 },
  index: { left: 19, right: 20 },
} as const;

const MIN_SHOULDER_VISIBILITY = 0.5;

/**
 * Turns raw landmarks into a pose that does not depend on where the player
 * stands or how far away the camera is. Returns null if no upper body is
 * visible.
 *
 * @param scale reference shoulder width in image heights. Pass a smoothed value
 *   so turning sideways does not blow up the hand coordinates.
 */
export function measureBody(
  image: Landmark[],
  world: Landmark[],
  aspect: number,
  scale?: number,
): BodyPose | null {
  const ls = image[LM.shoulder.left];
  const rs = image[LM.shoulder.right];
  const nose = image[LM.nose];
  if (!ls || !rs || !nose) return null;
  if (Math.min(ls.visibility ?? 1, rs.visibility ?? 1) < MIN_SHOULDER_VISIBILITY) return null;

  const shoulderWidth = Math.hypot((ls.x - rs.x) * aspect, ls.y - rs.y);
  const unit = scale ?? shoulderWidth;
  if (unit < 0.02) return null;
  const cx = ((ls.x + rs.x) / 2) * aspect;
  const cy = (ls.y + rs.y) / 2;

  const hand = (side: Hand): HandPose => {
    // The fist is better described by wrist, index and pinky than by the wrist alone.
    const points = [LM.wrist[side], LM.index[side], LM.pinky[side]].map((i) => image[i]);
    const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const y = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    const wrist = world[LM.wrist[side]];
    const elbow = world[LM.elbow[side]];
    const shoulder = world[LM.shoulder[side]];
    return {
      x: -(x * aspect - cx) / unit,
      y: (cy - y) / unit,
      reach: shoulder.z - wrist.z,
      forearm: new Vector3(-(wrist.x - elbow.x), -(wrist.y - elbow.y), wrist.z - elbow.z).normalize(),
      visibility: image[LM.wrist[side]].visibility ?? 1,
    };
  };

  return {
    nose: { x: -nose.x * aspect, y: -nose.y },
    shoulderWidth,
    hands: { left: hand('left'), right: hand('right') },
  };
}
