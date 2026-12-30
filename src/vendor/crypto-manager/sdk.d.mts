// The part of the Crypto Manager SDK this game uses. Source: https://github.com/ManuelB/crypto-manager, src/sdk
export const DEFAULT_RELAYS: readonly string[];

export interface Tracker {
  consent(granted: boolean): void;
  track(name: string, data?: Record<string, string | number | boolean | undefined>): void;
  score(score: { board: string; points: number; seconds: number }): void;
}
export function createTracker(options: { app: string; adminKey: string }): Tracker;

export interface Row {
  place: number;
  name: string;
  points: number;
  own: boolean;
}
export interface View {
  state: 'loading' | 'ready' | 'offline';
  rows: Row[];
}
export interface Leaderboard {
  submit(result: { name: string; board: string; points: number; seconds: number }): boolean;
  watch(which: { board: string }, onChange: (view: View) => void): () => void;
  hasEntries(): boolean;
  removeAll(): void;
}
export function createLeaderboard(options: {
  app: string;
  adminKey: string;
  boards: Record<string, { maxPoints: number; minSeconds: number }>;
}): Leaderboard;
