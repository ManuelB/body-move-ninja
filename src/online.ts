import type { RoundResult } from './game/Game';
import type { Mode } from './game/phases';
import type { Leaderboard, Row, Tracker, View } from './vendor/crypto-manager/sdk.mjs';

/**
 * Statistics and the public leaderboard. Both travel through public Nostr relays, signed with a key pair that the SDK
 * makes for each player in the browser, see docs/adr/0006-statistics-and-leaderboard.md. The website only opens the
 * game after a grown-up has agreed. Before that, the SDK is not even loaded.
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
const YES = 'yes-3';
/** Events that happen while the SDK is loading */
const MAX_EARLY = 30;
/** Where the pseudonym was before the SDK kept it */
const OLD_NAME_KEY = 'body-move-ninja:pseudonym';

type Details = Record<string, string | number | boolean>;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const loadSdk = () => import('./vendor/crypto-manager/sdk.mjs');

export class Online {
  private tracker: Tracker | null = null;
  private leaderboard: Leaderboard | null = null;
  private stopWatching: (() => void) | null = null;
  private view: View = { state: 'loading', rows: [] };
  private finished: Mode | null = null;
  private agreed = false;
  private early: [name: string, details: Details][] = [];
  private screen = 'setup';

  /** Copies of this repository must not send anything to the owner of the website. */
  static readonly available = location.hostname === HOST;

  constructor() {
    $('online').hidden = false;
    $('name-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.rename($<HTMLInputElement>('pseudonym').value);
    });
    $('leave-board').addEventListener('click', () => this.toggleLeaderboard());
    $('stats-yes').addEventListener('click', () => {
      this.answer(true, true);
      $('enable-camera').focus();
    });
    $('stats-no').addEventListener('click', () => this.answer(false, true));
    if (read(STATS_KEY) === YES) this.answer(true, false);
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

  /** The sword and the menu come into play. */
  enter(details: Details): void {
    this.track('enter', details);
    this.show('lobby');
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
    this.finished = mode;
    const better = this.leaderboard?.submit({ board: mode, points, seconds }) ?? false;
    this.track('leaderboard_submit', { mode, better });
    this.renderPlace();
  }

  private show(screen: string): void {
    this.screen = screen;
    this.track('screen', { name: screen });
  }

  /** `fresh`: somebody has just answered, so this is not the answer from the last visit. */
  private answer(yes: boolean, fresh: boolean): void {
    const agreed = this.agreed;
    this.agreed = yes;
    write(STATS_KEY, yes ? YES : 'no');
    this.updateGate();
    if (!yes) this.early = [];
    else if (!agreed) this.early.push(['screen', { name: this.screen }]);
    loadSdk()
      .then(({ createTracker, createLeaderboard }) => {
        this.tracker ??= createTracker(OWNER);
        this.leaderboard ??= createLeaderboard({ ...OWNER, boards: BOARDS });
        // The answer may have changed while loading.
        if (!this.agreed) return this.close(this.tracker, this.leaderboard);
        this.tracker.consent(true);
        for (const [name, details] of this.early.splice(0)) this.tracker.track(name, details);
        if (fresh) this.leaderboard.join();
        this.open(this.leaderboard);
      })
      .catch((error: Error) => {
        console.warn(error);
        this.view = { state: 'offline', rows: [] };
        this.render();
      });
  }

  /** Shows the leaderboards and keeps them up to date. */
  private open(leaderboard: Leaderboard): void {
    const oldName = read(OLD_NAME_KEY);
    if (oldName !== null) {
      leaderboard.rename(oldName);
      remove(OLD_NAME_KEY);
    }
    this.stopWatching ??= leaderboard.watch({}, (view) => {
      this.view = view;
      this.render();
    });
    this.render();
  }

  /** Takes everything back. The entries go first, because the key pair they are signed with is deleted afterwards. */
  private close(tracker: Tracker, leaderboard: Leaderboard): void {
    this.stopWatching?.();
    this.stopWatching = null;
    this.view = { state: 'loading', rows: [] };
    leaderboard.removeAll();
    tracker.consent(false);
  }

  private rename(name: string): void {
    if (!this.leaderboard) return;
    this.leaderboard.rename(name);
    this.track('leaderboard_name', { chosen: name.trim() !== '' });
    this.render();
  }

  private toggleLeaderboard(): void {
    if (!this.leaderboard) return;
    const join = !this.leaderboard.joined();
    if (join) this.leaderboard.join();
    else this.leaderboard.removeAll();
    this.track('leaderboard_join', { joined: join });
    this.render();
  }

  private render(): void {
    this.renderPlayer();
    this.renderBoards();
    this.renderPlace();
  }

  private renderPlayer(): void {
    const { leaderboard } = this;
    const joined = leaderboard?.joined() ?? false;
    $('player').textContent = !leaderboard
      ? ''
      : joined
        ? `You are ${leaderboard.nameOf()}. Your best round of the month gets here by itself.`
        : 'You are not on the leaderboard.';
    $('name-form').hidden = !joined;
    $('leave-board').hidden = !leaderboard;
    $('leave-board').textContent = joined ? 'Take me off the leaderboard' : 'Put me on the leaderboard';
  }

  private renderBoards(): void {
    for (const mode of MODES) {
      const rows = this.rowsOf(mode);
      const board = $(`board-${mode}`);
      board.querySelector('ol')!.replaceChildren(
        ...rows.filter(({ place, own }) => place <= SHOWN || own).map(({ place, name, points, own }) => {
          const item = document.createElement('li');
          item.value = place;
          item.className = own ? 'own' : '';
          const strong = document.createElement('strong');
          strong.textContent = String(points);
          item.append(name, ' ', strong);
          return item;
        }),
      );
      board.querySelector('p')!.textContent =
        rows.length > 0 ? '' : { loading: 'Loading', ready: 'Nobody yet this month', offline: 'Cannot be reached right now' }[this.view.state];
    }
  }

  private rowsOf(mode: Mode): Row[] {
    return this.view.rows.filter(({ board }) => board === mode);
  }

  private renderPlace(): void {
    if (!this.finished) return;
    const rows = this.rowsOf(this.finished);
    const own = rows.find((row) => row.own);
    $('result-place').textContent = own ? `${own.name}: place ${own.place} of ${rows.length} on this month's public leaderboard` : '';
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

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Then there is nothing to remove.
  }
}
