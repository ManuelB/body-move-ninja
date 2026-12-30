import type { Mode } from './game/phases';
import type { Leaderboard, Tracker, View } from './vendor/crypto-manager/sdk.mjs';

/**
 * Opt-in statistics and the public leaderboard. Both travel through public Nostr relays, see
 * docs/adr/0006-statistics-and-leaderboard.md. The SDK is only loaded once somebody agrees or asks for the leaderboard.
 */
const HOST = 'manuelb.github.io';
const OWNER = {
  app: 'body-move-ninja',
  /** Public key: only its owner can open the statistics and hide entries of the leaderboard. */
  adminKey: 'npub1v9jg42gjfgvdn5gczftl96xe6a4dz0mz3gdassmqud0phkku60nsdz7zqz',
};
const BOARDS: Record<Mode, { maxPoints: number; minSeconds: number }> = {
  arcade: { maxPoints: 15_000, minSeconds: 115 },
  survival: { maxPoints: 50_000, minSeconds: 10 },
};
const MODES: Mode[] = ['arcade', 'survival'];
const SHOWN = 10;
const STATS_KEY = 'body-move-ninja:stats';
const NAME_KEY = 'body-move-ninja:pseudonym';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const loadSdk = () => import('./vendor/crypto-manager/sdk.mjs');

export class Online {
  private tracker: Tracker | null = null;
  private leaderboard: Promise<Leaderboard> | null = null;
  private readonly views: Partial<Record<Mode, View>> = {};
  private finished: Mode | null = null;

  /** Copies of this repository must not send anything to the owner of the website. */
  static readonly available = location.hostname === HOST;

  constructor() {
    $('online').hidden = false;
    $<HTMLInputElement>('pseudonym').value = read(NAME_KEY) ?? '';
    $('pseudonym').addEventListener('change', () => write(NAME_KEY, this.pseudonym));
    $('show-board').addEventListener('click', () => {
      $('show-board').hidden = true;
      $('boards').hidden = false;
      this.renderBoards();
      void this.open();
    });
    $('remove-entries').addEventListener('click', async () => {
      (await this.open())?.removeAll();
      $('remove-entries').hidden = true;
    });
    $('stats-yes').addEventListener('click', () => this.answer(true));
    $('stats-no').addEventListener('click', () => this.answer(false));
    const answer = read(STATS_KEY);
    if (answer !== null) this.answer(answer === 'yes');
  }

  /** The sword and the menu come into play. From here on, the place is kept up to date. */
  enter(): void {
    if (this.pseudonym) void this.open();
  }

  roundStarted(): void {
    this.finished = null;
    $('result-place').textContent = '';
    this.tracker?.track('game_start');
  }

  roundFinished(mode: Mode, points: number, seconds: number): void {
    this.tracker?.score({ board: mode, points, seconds: Math.round(seconds) });
    if (!this.pseudonym) return;
    this.finished = mode;
    void this.open().then((leaderboard) => {
      leaderboard?.submit({ name: this.pseudonym, board: mode, points, seconds });
      this.renderPlace();
    });
  }

  private get pseudonym(): string {
    return $<HTMLInputElement>('pseudonym').value.trim();
  }

  private answer(yes: boolean): void {
    write(STATS_KEY, yes ? 'yes' : 'no');
    $('stats-yes').setAttribute('aria-pressed', String(yes));
    $('stats-no').setAttribute('aria-pressed', String(!yes));
    $('stats-note').textContent = yes ? 'Thank you. You can change this at any time.' : 'Nothing is counted.';
    if (!yes) {
      this.tracker?.consent(false);
      return;
    }
    loadSdk()
      .then(({ createTracker }) => {
        this.tracker ??= createTracker(OWNER);
        // The answer may have changed while loading.
        this.tracker.consent(read(STATS_KEY) !== 'no');
      })
      .catch((error: Error) => console.warn(error));
  }

  private open(): Promise<Leaderboard | null> {
    this.leaderboard ??= loadSdk().then(({ createLeaderboard }) => {
      const leaderboard = createLeaderboard({ ...OWNER, boards: BOARDS });
      for (const mode of MODES) {
        leaderboard.watch({ board: mode }, (view) => {
          this.views[mode] = view;
          $('remove-entries').hidden = !leaderboard.hasEntries();
          this.renderBoards();
          this.renderPlace();
        });
      }
      return leaderboard;
    });
    return this.leaderboard.catch((error: Error) => {
      console.warn(error);
      this.leaderboard = null;
      return null;
    });
  }

  private renderBoards(): void {
    for (const mode of MODES) {
      const { state, rows } = this.views[mode] ?? { state: 'loading', rows: [] };
      const board = $(`board-${mode}`);
      board.querySelector('ol')!.replaceChildren(
        ...rows.slice(0, SHOWN).map(({ name, points, own }) => {
          const item = document.createElement('li');
          item.className = own ? 'own' : '';
          const strong = document.createElement('strong');
          strong.textContent = String(points);
          item.append(name, ' ', strong);
          return item;
        }),
      );
      board.querySelector('p')!.textContent =
        rows.length > 0 ? '' : { loading: 'Loading', ready: 'Nobody yet this month', offline: 'Cannot be reached right now' }[state];
    }
  }

  private renderPlace(): void {
    if (!this.finished) return;
    const rows = this.views[this.finished]?.rows ?? [];
    const own = rows.find((row) => row.own && row.name === this.pseudonym);
    $('result-place').textContent = own ? `Place ${own.place} of ${rows.length} on this month's public leaderboard` : '';
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The answer then only holds for this visit.
  }
}
