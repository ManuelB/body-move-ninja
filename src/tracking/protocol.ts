import type { Hand } from './bodyPose';

/** Orientation in game space as [x, y, z, w], see deviceToGame(). Sent on the lossy channel. */
export type PoseMessage = [number, number, number, number];

/** Phone to game, on the reliable channel. */
export type PhoneMessage = { type: 'recenter' } | { type: 'pause' } | { type: 'hand'; hand: Hand };

/** Game to phone, on the reliable channel. */
export type HostMessage = { type: 'vibrate'; ms: number } | { type: 'hand'; hand: Hand };

export function parsePose(text: string): PoseMessage | null {
  try {
    const q = JSON.parse(text);
    return Array.isArray(q) && q.length === 4 && q.every((v) => Number.isFinite(v)) ? (q as PoseMessage) : null;
  } catch {
    return null;
  }
}
