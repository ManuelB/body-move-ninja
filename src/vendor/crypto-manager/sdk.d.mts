// The part of the Crypto Manager SDK this game uses. Source: https://github.com/ManuelB/crypto-manager, src/sdk
export const DEFAULT_RELAYS: readonly string[];
/** Take over when one of the others limits this browser (HTTP 429) or cannot be reached */
export const SPARE_RELAYS: readonly string[];

export interface Tracker {
  consent(granted: boolean): void;
  track(name: string, data?: Record<string, string | number | boolean | undefined>): void;
  score(score: { board: string; points: number; seconds: number }): void;
}
export function createTracker(options: { app: string; adminKey: string }): Tracker;

export interface Row {
  /** Place on its board */
  place: number;
  board: string;
  name: string;
  points: number;
  /** Published from this browser */
  own: boolean;
}
export interface View {
  state: 'loading' | 'ready' | 'offline';
  rows: Row[];
}
export interface Leaderboard {
  /** Returns whether it was published, because it is the best one so far. */
  submit(result: { board: string; points: number; seconds: number }): boolean;
  /** The pseudonym, or "Player" and five characters from the hash of the public key */
  nameOf(): string;
  /** Also changes entries that are already published. An empty name brings the generated one back. */
  rename(name: string): void;
  /** Reports all boards at once, now and after every change, until the returned function is called. */
  watch(which: Record<string, never>, onChange: (view: View) => void): () => void;
  /** Withdraws all entries and stays off the leaderboard until `join` is called. */
  removeAll(): void;
  joined(): boolean;
  join(): void;
}
export function createLeaderboard(options: {
  app: string;
  adminKey: string;
  boards: Record<string, { maxPoints: number; minSeconds: number }>;
}): Leaderboard;
