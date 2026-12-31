import type { RoundResult } from './game/Game';
import type { Mode } from './game/phases';
import type { Leaderboard, Tracker, View } from './vendor/crypto-manager/sdk.mjs';

/**
 * Statistics and the public leaderboard. Both travel through public Nostr relays, see
 * docs/adr/0006-statistics-and-leaderboard.md. The website only opens the game after a grown-up has agreed to the
 * statistics. Before that, the SDK is not even loaded.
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
/** Counts up whenever the question names more data than before. A yes to an older question does not hold any more. */
const YES = 'yes-2';
/** Events that happen while the SDK is loading */
const MAX_EARLY = 30;
const NAME_KEY = 'body-move-ninja:pseudonym';

type Details = Record<string, string | number | boolean>;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const loadSdk = () => import('./vendor/crypto-manager/sdk.mjs');

export class Online {
  private tracker: Tracker | null = null;
  private leaderboard: Promise<Leaderboard> | null = null;
  private readonly views: Partial<Record<Mode, View>> = {};
  private finished: Mode | null = null;
  private agreed = false;
  private early: [name: string, details: Details][] = [];
  private screen = 'setup';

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
      this.track('leaderboard_open');
      void this.open();
    });
    $('remove-entries').addEventListener('click', async () => {
      (await this.open())?.removeAll();
      $('remove-entries').hidden = true;
      this.track('leaderboard_remove');
    });
    $('stats-yes').addEventListener('click', () => {
      this.answer(true);
      $('enable-camera').focus();
    });
    $('stats-no').addEventListener('click', () => this.answer(false));
    if (read(STATS_KEY) === YES) this.answer(true);
    else this.updateGate();
  }

  /** Nobody has agreed to the statistics (any more), so the game stays closed. */
  get closed(): boolean {
    return !this.agreed;
  }

  private updateGate(): void {
    document.body.toggleAttribute('data-gate', this.closed);
    if (this.closed) $('stats-yes').focus();
  }

  /** Nothing happens without a yes. Never pass on anything a player has typed. */
  track(name: string, details: Details = {}): void {
    if (!this.agreed) return;
    if (this.tracker) this.tracker.track(name, details);
    else if (this.early.length < MAX_EARLY) this.early.push([name, details]);
  }

  /** The sword and the menu come into play. From here on, the place is kept up to date. */
  enter(details: Details): void {
    this.track('enter', details);
    this.show('lobby');
    if (this.pseudonym) void this.open();
  }

  roundStarted(details: Details): void {
    this.finished = null;
    $('result-place').textContent = '';
    this.track('game_start', details);
    this.show('round');
  }

  roundFinished({ mode, points, seconds, ...stats }: RoundResult, details: Details): void {
    this.track('round_finish', { mode, points, seconds: Math.round(seconds), ...stats, ...details });
    this.show('results');
    this.tracker?.score({ board: mode, points, seconds: Math.round(seconds) });
    if (!this.pseudonym) return;
    this.finished = mode;
    void this.open().then((leaderboard) => {
      const better = leaderboard?.submit({ name: this.pseudonym, board: mode, points, seconds }) ?? false;
      this.track('leaderboard_submit', { mode, better });
      this.renderPlace();
    });
  }

  private get pseudonym(): string {
    return $<HTMLInputElement>('pseudonym').value.trim();
  }

  private show(screen: string): void {
    this.screen = screen;
    this.track('screen', { name: screen });
  }

  private answer(yes: boolean): void {
    const agreed = this.agreed;
    this.agreed = yes;
    write(STATS_KEY, yes ? YES : 'no');
    this.updateGate();
    if (!yes) {
      this.early = [];
      this.tracker?.consent(false);
      return;
    }
    if (!agreed) this.early.push(['screen', { name: this.screen }]);
    loadSdk()
      .then(({ createTracker }) => {
        this.tracker ??= createTracker(OWNER);
        // The answer may have changed while loading.
        this.tracker.consent(this.agreed);
        for (const [name, details] of this.early.splice(0)) this.tracker.track(name, details);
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
