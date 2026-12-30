import type { Vector3 } from 'three';
import type { Stage } from '../engine/Stage';
import { PHASES, type Mode, type PhaseId, type PhaseSpec } from '../game/phases';
import type { Stats } from '../game/scoring';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const BEST_KEY = (mode: Mode) => `body-move-ninja:best:${mode}`;

export type PopupKind = 'plain' | 'great' | 'good' | 'bad';

/** Everything that is HTML instead of WebGL. */
export class Hud {
  private readonly labels: { element: HTMLElement; position: Vector3 }[] = [];
  private readonly bars = new Map<PhaseId, HTMLElement>();
  private shownScore = 0;
  private lastScoreText = '';
  private lastTimeText = '';

  constructor(private readonly stage: Stage) {}

  startRound(mode: Mode): void {
    document.body.dataset.state = 'playing';
    $('results').hidden = true;
    $('time').hidden = mode !== 'arcade';
    $('lives').hidden = mode !== 'survival';
    this.shownScore = 0;
    this.setLives(3);
    this.setPaused(false);
  }

  setScore(score: number, multiplier: number): void {
    // Count up quickly instead of jumping.
    this.shownScore += (score - this.shownScore) * 0.25;
    if (Math.abs(score - this.shownScore) < 1) this.shownScore = score;
    const text = `${Math.round(this.shownScore)}|${multiplier}`;
    if (text === this.lastScoreText) return;
    this.lastScoreText = text;
    $('score').textContent = String(Math.round(this.shownScore));
    $('multiplier').textContent = multiplier > 1 ? `×${multiplier}` : '';
  }

  setTime(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const s = Math.ceil(seconds);
    const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (text === this.lastTimeText) return;
    this.lastTimeText = text;
    $('time').textContent = text;
    $('time').classList.toggle('urgent', s <= 10);
  }

  setLives(lives: number): void {
    const element = $('lives');
    element.replaceChildren(
      ...Array.from({ length: 3 }, (_, i) => {
        const heart = document.createElement('i');
        heart.className = i < lives ? 'life' : 'life lost';
        return heart;
      }),
    );
    element.setAttribute('aria-label', `${lives} lives left`);
  }

  setPhases(active: ReadonlyMap<PhaseId, number>): void {
    for (const [id, bar] of this.bars) {
      if (active.has(id)) continue;
      bar.remove();
      this.bars.delete(id);
    }
    for (const [id, left] of active) {
      let bar = this.bars.get(id);
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'phase';
        bar.style.setProperty('--phase', PHASES[id].color);
        bar.innerHTML = '<span></span><b></b>';
        bar.querySelector('span')!.textContent = PHASES[id].title;
        $('phases').append(bar);
        this.bars.set(id, bar);
      }
      bar.style.setProperty('--left', String(left / PHASES[id].duration));
    }
  }

  banner(phase: PhaseSpec): void {
    const element = $('banner');
    element.style.setProperty('--phase', phase.color);
    element.querySelector('strong')!.textContent = phase.title;
    element.querySelector('span')!.textContent = phase.hint;
    restartAnimation(element, 'show');
  }

  popup(text: string, position: Vector3, kind: PopupKind): void {
    const element = document.createElement('div');
    element.className = `popup ${kind}`;
    element.textContent = text;
    const { x, y } = this.stage.toScreen(position);
    element.style.left = `${Math.min(innerWidth - 170, Math.max(170, x))}px`;
    element.style.top = `${Math.min(innerHeight - 60, Math.max(60, y))}px`;
    element.addEventListener('animationend', () => element.remove());
    $('popups').append(element);
  }

  combo(count: number, points: number): void {
    const element = $('combo');
    element.querySelector('strong')!.textContent = `${count} fruit combo`;
    element.querySelector('span')!.textContent = `+${points}`;
    restartAnimation(element, 'show');
  }

  flash(kind: 'hurt' | 'bomb'): void {
    const element = $('flash');
    element.className = kind;
    restartAnimation(element, 'show');
  }

  setPaused(on: boolean): void {
    $('paused').hidden = !on;
  }

  addMenuLabel(title: string, subtitle: string, position: Vector3): void {
    const element = document.createElement('div');
    element.className = 'menu-label';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const span = document.createElement('span');
    span.textContent = subtitle;
    element.append(strong, span);
    $('labels').append(element);
    this.labels.push({ element, position });
  }

  clearMenuLabels(): void {
    for (const { element } of this.labels.splice(0)) element.remove();
  }

  /** Menu labels stick to their fruit while the camera moves with the head. */
  updateLabels(): void {
    for (const { element, position } of this.labels) {
      const { x, y } = this.stage.toScreen(position);
      element.style.transform = `translate(-50%, 0) translate(${x}px, ${y}px)`;
    }
  }

  showResults(mode: Mode, stats: Stats, accuracy: number, rank: string): void {
    document.body.dataset.state = 'lobby';
    const best = readBest(mode);
    const isRecord = stats.score > best;
    if (isRecord) writeBest(mode, stats.score);
    $('result-rank').textContent = rank;
    $('result-score').textContent = String(stats.score);
    $('result-best').textContent = isRecord ? 'New personal best' : `Personal best ${best}`;
    const rows: [string, string][] = [
      ['Sliced', String(stats.sliced)],
      ['Accuracy', `${Math.round(accuracy * 100)}%`],
      ['Best combo', String(stats.bestCombo)],
      ['Criticals', String(stats.criticals)],
      ['Dodged', String(stats.dodged)],
      ['Bombs hit', String(stats.bombs)],
    ];
    $('result-stats').replaceChildren(
      ...rows.flatMap(([name, value]) => {
        const dt = document.createElement('dt');
        dt.textContent = name;
        const dd = document.createElement('dd');
        dd.textContent = value;
        return [dt, dd];
      }),
    );
    $('phases').replaceChildren();
    this.bars.clear();
    $('results').hidden = false;
  }
}

function restartAnimation(element: HTMLElement, name: string): void {
  element.classList.remove(name);
  void element.offsetWidth; // forces a reflow, so the animation starts over
  element.classList.add(name);
}

function readBest(mode: Mode): number {
  try {
    return Number(localStorage.getItem(BEST_KEY(mode))) || 0;
  } catch {
    return 0; // storage can be blocked
  }
}

function writeBest(mode: Mode, score: number): void {
  try {
    localStorage.setItem(BEST_KEY(mode), String(score));
  } catch {
    // not worth interrupting the game
  }
}
