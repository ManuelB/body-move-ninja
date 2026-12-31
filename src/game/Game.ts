import {
  CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Plane,
  PlaneGeometry, Quaternion, Shape, SphereGeometry, Vector2, Vector3, type BufferGeometry,
} from 'three';
import type { RigidBody } from '@dimforge/rapier3d-compat';
import type { AudioEngine, FlyerSound, FlyerVoice } from '../audio/AudioEngine';
import type { Effects } from '../engine/Effects';
import { canvasTexture } from '../engine/flesh';
import { pieceMaterials, type FruitModel, type ModelLibrary, type SpecialSkin } from '../engine/models';
import { Physics } from '../engine/Physics';
import { sliceGeometry } from '../engine/slice';
import { additive, EYE, FLOOR_Y, type Stage } from '../engine/Stage';
import { MONOUCHI, type Sword } from '../engine/Sword';
import type { SwordFusion } from '../tracking/SwordFusion';
import type { Hud } from '../ui/Hud';
import { cutNormal, sweepBlade, type BladeHit } from './bladeHit';
import { FRUITS, pickFruit, type FruitSpec } from './catalog';
import { PhaseDirector, PHASES, type Mode, type PhaseId } from './phases';
import { rank, ScoreKeeper } from './scoring';
import { pickOrigin, planThrow, pickTarget, type Origin } from './trajectories';

type Kind = 'fruit' | 'pickup' | 'bomb' | 'shuriken' | 'boss' | 'menu';

interface Flyer {
  kind: Kind;
  mesh: Object3D;
  body: RigidBody;
  radius: number;
  sound: FlyerSound | null;
  /** In game time, i.e. slowed down in the slow phase. */
  age: number;
  timeToTarget: number;
  /** Cannot be hit before this age. */
  armedAt: number;
  landed: boolean;
  missed: boolean;
  fruit?: FruitSpec;
  model?: FruitModel;
  special?: SpecialSkin;
  arrow?: { direction: Vector2; mesh: Mesh };
  /** Where the player's head was when the shuriken was thrown. */
  aim?: { x: number; y: number };
  hits?: number;
  lastHit?: number;
  onSlice?: () => void;
}

interface Piece {
  mesh: Mesh;
  body: RigidBody;
  age: number;
}

// Speeds are measured at the depth of the target, where the blade looks about
// twice as fast as it is. A flick of the wrist reaches 15, a real slash 40.
const MIN_CUT_SPEED = 8;
const CRITICAL_SPEED = 32;
const PIECE_LIFETIME = 3.2;
const BOSS_HITS = 14;
const SURVIVAL_LIVES = 3;
const BOMB_PENALTY = 50;
const SHURIKEN_PENALTY = 30;
const DODGE_POINTS = 25;
const PARRY_POINTS = 40;
/** Head movement that dodges a shuriken; roughly half a shoulder width. */
const DODGE_DISTANCE = 0.55;

export type GameState = 'idle' | 'lobby' | 'playing';

export interface RoundResult {
  mode: Mode;
  points: number;
  seconds: number;
  sliced: number;
  missed: number;
  /** Percent */
  accuracy: number;
  best_combo: number;
  criticals: number;
  dodged: number;
  bombs: number;
}

export class Game {
  state: GameState = 'idle';
  paused = false;
  /** Called with every hit, so the phone can vibrate. */
  onHaptic: (milliseconds: number) => void = () => {};
  onRoundStart: (mode: Mode) => void = () => {};
  onRoundEnd: (result: RoundResult) => void = () => {};
  onPause: (paused: boolean) => void = () => {};

  private mode: Mode = 'arcade';
  private director = new PhaseDirector('arcade', Math.random);
  private score = new ScoreKeeper();
  private lives = SURVIVAL_LIVES;
  private flyers: Flyer[] = [];
  private pieces: Piece[] = [];
  private nextSpawn = 0;
  private nextShuriken = 0;
  private nextPickup = 16;
  private swooshReady = 0;
  private clock = 0;
  private readonly bombParts = createBombParts();
  private readonly shurikenGeometry = createShurikenGeometry();
  private readonly shurikenMaterial = new MeshStandardMaterial({ color: 0xc9d2e0, metalness: 0.95, roughness: 0.22, emissive: 0xff2a1a, emissiveIntensity: 0.35 });
  private readonly arrowTexture = createArrowTexture();
  private readonly warningGlow = createWarningGlow();

  constructor(
    private readonly stage: Stage,
    private readonly models: ModelLibrary,
    private readonly physics: Physics,
    private readonly audio: AudioEngine,
    private readonly effects: Effects,
    private readonly sword: Sword,
    private readonly fusion: SwordFusion,
    private readonly hud: Hud,
  ) {}

  /** Two hovering fruits act as the menu, so nobody has to walk back to the mouse. */
  enterLobby(armedAt = 0.8): void {
    this.clearFlyers();
    this.state = 'lobby';
    this.paused = false;
    this.stage.lightTarget = 1;
    this.audio.setMusic(0);
    this.addMenuFruit('watermelon', -2.5, 'Arcade', '120 seconds', armedAt, () => this.start('arcade'));
    this.addMenuFruit('orange', 2.5, 'Survival', '3 lives', armedAt, () => this.start('survival'));
  }

  /** @param delay seconds until a slice can start a round, from now on */
  armMenu(delay: number): void {
    for (const flyer of this.flyers) if (flyer.kind === 'menu') flyer.armedAt = flyer.age + delay;
  }

  start(mode: Mode): void {
    this.clearFlyers();
    this.mode = mode;
    this.state = 'playing';
    this.paused = false;
    this.director = new PhaseDirector(mode, Math.random);
    this.score = new ScoreKeeper();
    this.lives = SURVIVAL_LIVES;
    this.nextSpawn = 1.6;
    this.nextPickup = 16;
    this.fusion.recenterHead();
    this.hud.startRound(mode);
    this.onRoundStart(mode);
    this.audio.setMusic(1);
    this.audio.gong(146.8);
  }

  /** Also works in the lobby, because the pause screen is where a phone is connected again. */
  togglePause(): void {
    this.paused = !this.paused;
    this.hud.setPaused(this.paused);
    this.onPause(this.paused);
    this.audio.setMusic(this.paused ? null : this.state === 'playing' ? 1 : 0);
  }

  /** Starts a phase by hand; used by the debug keys. */
  triggerPhase(phase: PhaseId): void {
    if (this.state === 'playing') this.director.start(phase);
  }

  get debug() {
    return {
      state: this.state, stats: this.score.stats, lives: this.lives, phases: [...this.director.active.keys()],
      flyers: this.flyers.length, pieces: this.pieces.length, timeLeft: this.director.timeLeft,
    };
  }

  /** @param dt real seconds since the last frame */
  update(now: number, dt: number): void {
    this.fusion.update(now, dt, this.stage.camera);
    this.sword.update(this.fusion.hilt, this.fusion.rotation, dt);
    this.audio.setHead(new Vector3(this.fusion.head.x * 0.55, EYE.y + this.fusion.head.y * 0.35, EYE.z));
    this.stage.update(dt, this.fusion.head);
    if (this.paused) return;

    this.clock += dt;
    if (this.state === 'playing') this.updateRound(dt);
    const modifiers = this.director.modifiers;
    const timeScale = this.state === 'playing' ? modifiers.timeScale : 1;
    const gameDt = dt * timeScale;
    this.audio.setTimeScale(timeScale);
    this.updateSwordStyle(dt);

    this.physics.step(gameDt);
    this.updateFlyers(gameDt, dt);
    this.updatePieces(gameDt);
    this.effects.update(gameDt);

    const combo = this.score.update(this.clock);
    if (combo && this.state === 'playing') {
      this.hud.combo(combo.count, combo.points);
      this.audio.combo(combo.count);
    }
    if (this.sword.speed > 13 && this.clock > this.swooshReady) {
      this.swooshReady = this.clock + 0.3;
      this.audio.swoosh(this.sword.blade.tip, Math.min(1, this.sword.speed / 35));
    }
    this.hud.setScore(this.score.stats.score, modifiers.scoreMultiplier);
  }

  // ---------------------------------------------------------------- round

  private updateRound(dt: number): void {
    for (const event of this.director.update(dt)) {
      if (event.type === 'start') this.onPhaseStart(event.phase);
      else this.onPhaseEnd(event.phase);
    }
    const modifiers = this.director.modifiers;
    this.stage.lightTarget = modifiers.light;
    this.hud.setPhases(this.director.active);
    this.hud.setTime(this.director.timeLeft);

    if (this.director.timeLeft <= 0) return this.finish();

    if (this.director.has('shuriken')) {
      this.nextShuriken -= dt;
      if (this.nextShuriken <= 0) {
        this.nextShuriken = 1.9;
        this.throwShuriken();
      }
    }
    if (modifiers.spawnRate === 0 || this.director.timeLeft < 1.2) return;
    this.nextSpawn -= dt * modifiers.spawnRate * modifiers.timeScale;
    if (this.nextSpawn <= 0) this.spawnWave();
  }

  private onPhaseStart(phase: PhaseId): void {
    this.hud.banner(PHASES[phase]);
    this.audio.gong(phase === 'blackout' ? 73.4 : phase === 'slow' ? 98 : 146.8);
    this.audio.setMusic(phase === 'frenzy' || phase === 'boss' || phase === 'power' ? 2 : 1);
    if (phase === 'shuriken') this.nextShuriken = 1.2;
    if (phase === 'boss') this.spawnBoss();
  }

  private onPhaseEnd(phase: PhaseId): void {
    if (this.director.active.size === 0) this.audio.setMusic(1);
    if (phase !== 'boss') return;
    const boss = this.flyers.find((f) => f.kind === 'boss');
    if (boss) this.burstBoss(boss, false);
  }

  private finish(): void {
    const { stats } = this.score;
    const combo = this.score.update(Infinity);
    if (combo) this.hud.combo(combo.count, combo.points);
    this.hud.showResults(this.mode, stats, this.score.accuracy, rank(stats.score));
    this.onRoundEnd({
      mode: this.mode, points: stats.score, seconds: this.director.elapsed,
      sliced: stats.sliced, missed: stats.missed, accuracy: Math.round(this.score.accuracy * 100),
      best_combo: stats.bestCombo, criticals: stats.criticals, dodged: stats.dodged, bombs: stats.bombs,
    });
    this.audio.gong(110);
    // The player is probably still slashing; do not start the next round by accident.
    this.enterLobby(3);
  }

  private loseLife(): void {
    if (this.mode !== 'survival') return;
    this.lives--;
    this.hud.setLives(this.lives);
    if (this.lives <= 0) this.finish();
  }

  // ------------------------------------------------------------- spawning

  private spawnWave(): void {
    const { elapsed } = this.director;
    // From one throw every 1.25 s down to 0.7 s after two minutes.
    this.nextSpawn = Math.max(0.7, 1.25 - elapsed * 0.0046) * (0.75 + Math.random() * 0.5);

    if (elapsed > this.nextPickup) {
      this.nextPickup = elapsed + 18 + Math.random() * 8;
      this.throwPickup(Math.random() < 0.5 ? 'power' : 'slow');
      return;
    }
    if (elapsed > 8 && this.director.modifiers.bombs && Math.random() < Math.min(0.2, 0.1 + elapsed * 0.001)) {
      this.throwBomb();
      return;
    }
    if (!this.director.has('frenzy') && elapsed > 6 && Math.random() < 0.3) {
      // A cluster: several fruits meet at one point, which invites a combo.
      const target = pickTarget(Math.random);
      const count = 3 + Math.floor(Math.random() * Math.min(3, 1 + elapsed / 40));
      for (let i = 0; i < count; i++) {
        const near = target.clone().add(new Vector3((i - (count - 1) / 2) * 0.85, (Math.random() - 0.5) * 0.7, 0));
        this.throwFruit('below', near);
      }
      this.nextSpawn += 0.5;
      return;
    }
    const origin = this.director.has('frenzy') ? (Math.random() < 0.5 ? 'left' : 'right') : pickOrigin(Math.random, elapsed);
    this.throwFruit(origin);
  }

  private throwFruit(origin: Origin, target?: Vector3): void {
    const fruit = pickFruit(Math.random);
    const model = this.models.fruits[fruit.id];
    const flyer = this.launch('fruit', fruitMesh(model, fruit.radius), fruit.radius, origin, 'fruit', fruit.pitch, target);
    flyer.fruit = fruit;
    flyer.model = model;
    if (this.director.elapsed > 10 && Math.random() < 0.12) this.addArrow(flyer);
  }

  private throwPickup(special: SpecialSkin): void {
    const fruit = special === 'power' ? FRUITS.apple : FRUITS.lime;
    const model = this.models.specials[special];
    const flyer = this.launch('pickup', fruitMesh(model, 0.5), 0.5, 'below', 'pickup', 262);
    Object.assign(flyer, { fruit, model, special });
  }

  private throwBomb(): void {
    const mesh = new Group();
    for (const part of this.bombParts) mesh.add(part.clone());
    this.launch('bomb', mesh, 0.46, Math.random() < 0.6 ? 'below' : 'far', 'bomb', 90);
  }

  private launch(
    kind: Kind, mesh: Object3D, radius: number, origin: Origin, voice: FlyerVoice, pitch: number, target?: Vector3,
  ): Flyer {
    const plan = planThrow(origin, Math.random, target);
    const spin = new Vector3().randomDirection().multiplyScalar(1 + Math.random() * 3);
    const body = this.physics.addFlyer(radius, { position: plan.position, velocity: plan.velocity, spin });
    return this.addFlyer({
      kind, mesh, body, radius,
      sound: this.audio.attachFlyer(voice, pitch, this.director.has('blackout') ? 1.9 : 1),
      timeToTarget: plan.timeToTarget,
    });
  }

  private throwShuriken(): void {
    const { head } = this.fusion;
    const position = new Vector3((Math.random() - 0.5) * 7, 2.5 + Math.random(), -26);
    const target = new Vector3(head.x * 0.55, EYE.y + head.y * 0.35, EYE.z - 1);
    const time = 1.9;
    const mesh = new Mesh(this.shurikenGeometry, this.shurikenMaterial);
    mesh.scale.setScalar(0.55);
    mesh.add(this.warningGlow.clone());
    const body = this.physics.addFlyer(0.55, {
      position,
      velocity: target.sub(position).divideScalar(time),
      spin: new Vector3(0, 0, 16),
    }, 0);
    this.addFlyer({
      kind: 'shuriken', mesh, body, radius: 0.55,
      sound: this.audio.attachFlyer('shuriken', 520, 1.3),
      timeToTarget: time,
      aim: { ...head },
    });
  }

  private spawnBoss(): void {
    const model = this.models.fruits.pomegranate;
    const body = this.physics.addFlyer(1.5, {
      position: new Vector3(0, -3.4, -0.6),
      velocity: new Vector3(0, 9, 0),
      spin: new Vector3(0.3, 1.2, 0.2),
    }, 0);
    body.setLinearDamping(3);
    this.addFlyer({
      kind: 'boss', mesh: fruitMesh(model, 1.5), body, radius: 1.5,
      sound: this.audio.attachFlyer('boss', 55),
      timeToTarget: 0.8, fruit: FRUITS.pomegranate, model, hits: 0, lastHit: 0,
    });
  }

  private addMenuFruit(id: 'watermelon' | 'orange', x: number, title: string, subtitle: string, armedAt: number, onSlice: () => void): void {
    const model = this.models.fruits[id];
    const body = this.physics.addFlyer(0.95, { position: new Vector3(x, 1.25, 0), spin: new Vector3(0.1, 0.7, 0) }, 0);
    this.addFlyer({
      kind: 'menu', mesh: fruitMesh(model, 0.95), body, radius: 0.95, sound: null, timeToTarget: 0,
      fruit: FRUITS[id], model, armedAt, onSlice,
    });
    this.hud.addMenuLabel(title, subtitle, new Vector3(x, -0.15, 0));
  }

  private addFlyer(init: Pick<Flyer, 'kind' | 'mesh' | 'body' | 'radius' | 'sound' | 'timeToTarget'> & Partial<Flyer>): Flyer {
    const flyer: Flyer = { age: 0, armedAt: 0, landed: false, missed: false, ...init };
    this.stage.scene.add(flyer.mesh);
    Physics.sync(flyer.mesh, flyer.body);
    this.flyers.push(flyer);
    return flyer;
  }

  private addArrow(flyer: Flyer): void {
    const angle = (Math.floor(Math.random() * 8) / 8) * Math.PI * 2;
    const mesh = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: this.arrowTexture, transparent: true, depthTest: false, depthWrite: false }),
    );
    mesh.scale.setScalar(Math.max(1.3, flyer.radius * 2.9));
    mesh.rotation.z = angle;
    mesh.renderOrder = 5;
    this.stage.scene.add(mesh);
    flyer.arrow = { direction: new Vector2(Math.cos(angle), Math.sin(angle)), mesh };
  }

  // -------------------------------------------------------------- updates

  private updateFlyers(gameDt: number, dt: number): void {
    const eye = this.stage.camera.position;
    // Iterate over a copy: slicing and finishing a round change the list.
    for (const flyer of [...this.flyers]) {
      if (!this.flyers.includes(flyer)) continue;
      flyer.age += gameDt;
      Physics.sync(flyer.mesh, flyer.body);
      const p = flyer.mesh.position;
      flyer.arrow?.mesh.position.copy(p);
      if (flyer.sound) {
        const v = flyer.body.linvel();
        flyer.sound.update(p, new Vector3(v.x, v.y, v.z));
      }
      if (!flyer.missed && flyer.age >= flyer.armedAt && p.z > -5 && p.z < EYE.z - 1.2) {
        const reach = flyer.kind === 'shuriken' ? flyer.radius * 1.35 : flyer.radius * 1.12;
        const hit = sweepBlade(this.sword.previous, this.sword.blade, dt, eye, p, reach);
        if (hit && hit.speed > MIN_CUT_SPEED) {
          this.onBladeHit(flyer, hit);
          continue;
        }
      }
      this.checkMissed(flyer, gameDt);
    }
  }

  private checkMissed(flyer: Flyer, gameDt: number): void {
    const p = flyer.mesh.position;
    switch (flyer.kind) {
      case 'menu':
        return;
      case 'boss':
        // A spring keeps it floating in front of the player.
        flyer.body.applyImpulse(new Vector3(-p.x, 1.5 - p.y, -0.6 - p.z).multiplyScalar(26 * flyer.body.mass() * gameDt), true);
        return;
      case 'shuriken':
        if (p.z > EYE.z - 1.2) this.resolveShuriken(flyer);
        return;
    }
    if (flyer.age < flyer.timeToTarget + 0.1) return;
    if (!flyer.landed) {
      flyer.landed = true;
      this.physics.land(flyer.body);
    }
    const onFloor = p.y < FLOOR_Y + flyer.radius + 0.06;
    const gone = p.z > EYE.z - 0.4 || Math.abs(p.x) > 11 || p.y < FLOOR_Y - 2;
    if ((onFloor || gone) && !flyer.missed) {
      flyer.missed = true;
      flyer.timeToTarget = flyer.age;
      flyer.sound?.stop();
      if (flyer.arrow) this.removeArrow(flyer);
      if (flyer.kind === 'fruit') {
        this.score.stats.missed++;
        this.audio.miss(p);
        if (this.mode === 'survival') {
          this.hud.popup('Missed', this.clampToView(p), 'bad');
          this.loseLife();
          if (this.state !== 'playing') return;
        }
      }
    }
    if (gone || (flyer.missed && flyer.age > flyer.timeToTarget + 1.4)) this.removeFlyer(flyer);
  }

  private resolveShuriken(flyer: Flyer): void {
    const { head } = this.fusion;
    const aim = flyer.aim!;
    const dodged = Math.hypot(head.x - aim.x, (head.y - aim.y) * 1.2) > DODGE_DISTANCE;
    this.removeFlyer(flyer);
    if (dodged) {
      this.score.stats.dodged++;
      this.score.add(DODGE_POINTS);
      this.hud.popup(`Dodged +${DODGE_POINTS}`, new Vector3(aim.x * 0.5, 1.6, 0), 'good');
      return;
    }
    this.score.add(-SHURIKEN_PENALTY);
    this.score.breakCombo();
    this.hud.popup(this.mode === 'arcade' ? `Hit −${SHURIKEN_PENALTY}` : 'Hit', new Vector3(0, 1.6, 0), 'bad');
    this.hud.flash('hurt');
    this.stage.addShake(0.25);
    this.audio.hurt();
    this.onHaptic(120);
    this.loseLife();
  }

  private updatePieces(gameDt: number): void {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const piece = this.pieces[i];
      piece.age += gameDt;
      Physics.sync(piece.mesh, piece.body);
      const left = PIECE_LIFETIME - piece.age;
      if (left < 0.3) piece.mesh.scale.setScalar((piece.mesh.userData.size as number) * Math.max(0.01, left / 0.3));
      if (left > 0) continue;
      this.pieces.splice(i, 1);
      this.physics.remove(piece.body);
      this.stage.scene.remove(piece.mesh);
      piece.mesh.geometry.dispose();
    }
  }

  private updateSwordStyle(dt: number): void {
    const phase = [...this.director.active.keys()].at(-1);
    const color = this.state === 'playing' && phase ? PHASES[phase].color : '#cfe4ff';
    const { bladeScale, light } = this.director.modifiers;
    const playing = this.state === 'playing';
    this.sword.setStyle(color, playing ? bladeScale : 1, playing && light < 0.5 ? 9 : 0.8, dt);
  }

  // ----------------------------------------------------------------- hits

  private onBladeHit(flyer: Flyer, hit: BladeHit): void {
    const p = flyer.mesh.position.clone();
    switch (flyer.kind) {
      case 'bomb':
        this.removeFlyer(flyer);
        this.effects.explosion(p);
        this.audio.explode(p);
        this.stage.addShake(0.5);
        this.hud.flash('bomb');
        this.score.stats.bombs++;
        this.score.breakCombo();
        this.score.add(-BOMB_PENALTY);
        this.hud.popup(this.mode === 'arcade' ? `Bomb −${BOMB_PENALTY}` : 'Bomb', p, 'bad');
        this.onHaptic(300);
        this.loseLife();
        return;
      case 'shuriken':
        this.removeFlyer(flyer);
        this.effects.sparkle(p, 0xfff0c0, 40, 8);
        this.audio.parry(p);
        this.score.add(PARRY_POINTS);
        this.hud.popup(`Parry +${PARRY_POINTS}`, p, 'good');
        this.onHaptic(60);
        return;
      case 'boss':
        return this.hitBoss(flyer, hit);
      case 'menu':
        this.sliceFruit(flyer, hit);
        this.audio.slice(p, 1, false);
        this.onHaptic(40);
        this.removeFlyer(flyer);
        flyer.onSlice?.();
        return;
      default:
        this.scoreFruit(flyer, hit);
        this.sliceFruit(flyer, hit);
        this.removeFlyer(flyer);
        if (flyer.special) {
          this.effects.ring(p, flyer.special === 'power' ? 0xffc233 : 0x7fe3ff, 3);
          this.director.start(flyer.special);
        }
    }
  }

  private scoreFruit(flyer: Flyer, hit: BladeHit): void {
    const p = flyer.mesh.position;
    const critical = hit.along >= MONOUCHI && hit.speed > CRITICAL_SPEED;
    const arrow = flyer.arrow !== undefined && flyer.arrow.direction.dot(hit.swing) > Math.cos((40 * Math.PI) / 180);
    const points = this.score.slice({
      base: flyer.fruit!.points,
      multiplier: this.director.modifiers.scoreMultiplier,
      critical,
      arrow,
      time: this.clock,
    });
    const label = arrow ? 'On the line' : critical ? 'Critical' : '';
    this.hud.popup(label ? `${label} +${points}` : `+${points}`, p, arrow || critical ? 'great' : 'plain');
    if (critical) this.effects.ring(p, 0xffffff, flyer.radius * 2.6);
    if (arrow) this.effects.sparkle(p, 0xffe27a, 26);
    this.audio.slice(p, flyer.radius, critical || arrow);
    this.onHaptic(critical ? 45 : 25);
  }

  private hitBoss(flyer: Flyer, hit: BladeHit): void {
    if (this.clock - flyer.lastHit! < 0.17) return;
    flyer.lastHit = this.clock;
    flyer.hits!++;
    const points = 10 * this.director.modifiers.scoreMultiplier;
    this.score.add(points);
    this.hud.popup(`+${points}`, hit.point, 'plain');
    this.effects.splash(hit.point.clone().setZ(0.8), hit.swing, FRUITS.pomegranate.juice, 0.9);
    this.audio.slice(hit.point, 1, false);
    this.stage.addShake(0.08);
    this.onHaptic(30);
    const mass = flyer.body.mass();
    flyer.body.applyImpulse(new Vector3(hit.swing.x, hit.swing.y, 0).multiplyScalar(mass * 0.5), true);
    flyer.body.applyTorqueImpulse(new Vector3(-hit.swing.y, hit.swing.x, 0).multiplyScalar(mass * 0.9), true);
    if (flyer.hits! >= BOSS_HITS) this.burstBoss(flyer, true);
  }

  private burstBoss(flyer: Flyer, defeated: boolean): void {
    const p = flyer.mesh.position.clone();
    if (defeated) {
      const points = 150 * this.director.modifiers.scoreMultiplier;
      this.score.add(points);
      this.hud.popup(`Burst +${points}`, p, 'great');
      this.effects.explosion(p);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        this.effects.splash(p, { x: Math.cos(a), y: Math.sin(a) }, FRUITS.pomegranate.juice, 1.8);
      }
      this.audio.explode(p);
      this.stage.addShake(0.4);
      this.onHaptic(250);
      this.shatter(flyer);
    }
    this.removeFlyer(flyer);
    this.director.stop('boss');
  }

  /** Cuts along the swing and hands both halves to the physics engine. */
  private sliceFruit(flyer: Flyer, hit: BladeHit): void {
    const { mesh, radius } = flyer;
    const model = flyer.model!;
    const centre = mesh.position;
    const normal = cutNormal(hit.swing, this.sword.blade, this.stage.camera.position, centre);
    const offset = hit.point.clone().sub(centre).dot(normal);
    const at = centre.clone().addScaledVector(normal, Math.min(0.45, Math.max(-0.45, offset / radius)) * radius);
    const halves = this.cut(mesh, model.geometry, normal, at);
    this.effects.splash(centre, hit.swing, flyer.fruit!.juice, 0.5 + radius);
    if (!halves) return;
    const v = flyer.body.linvel();
    const push = Math.min(3.5, hit.speed * 0.09);
    halves.forEach((geometry, i) => {
      const side = i === 0 ? 1 : -1;
      const velocity = new Vector3(v.x * 0.5, v.y * 0.4 + 1.2, v.z * 0.35)
        .addScaledVector(normal, side * (1.3 + Math.random() * 0.8))
        .add(new Vector3(hit.swing.x * push, hit.swing.y * push, 0));
      // Tip both cut faces towards the viewer; the inside is the pretty part.
      const spin = new Vector3(0, 0, 1).cross(normal).multiplyScalar(side * (3 + Math.random() * 1.5));
      this.addPiece(geometry, model, mesh, velocity, spin);
    });
  }

  private shatter(flyer: Flyer): void {
    const { mesh } = flyer;
    const model = flyer.model!;
    let parts: BufferGeometry[] = [model.geometry];
    for (const n of [new Vector3(1, 0.2, 0.1), new Vector3(-0.2, 1, 0.3), new Vector3(0.2, -0.3, 1)]) {
      parts = parts.flatMap((g) => {
        const pair = this.cut(mesh, g, n.normalize(), mesh.position);
        if (!pair) return [g];
        if (g !== model.geometry) g.dispose();
        return pair;
      });
    }
    for (const geometry of parts) {
      const out = new Vector3().randomDirection().multiplyScalar(3.5);
      this.addPiece(geometry, model, mesh, out.add(new Vector3(0, 2.5, 0)), new Vector3().randomDirection().multiplyScalar(5), 5);
    }
  }

  private cut(mesh: Object3D, geometry: BufferGeometry, normal: Vector3, at: Vector3) {
    mesh.updateMatrixWorld();
    const localNormal = normal.clone().applyQuaternion(mesh.quaternion.clone().invert());
    const localPoint = mesh.worldToLocal(at.clone());
    return sliceGeometry(geometry, new Plane().setFromNormalAndCoplanarPoint(localNormal, localPoint));
  }

  /** @param outwards extra speed away from the centre of the original fruit */
  private addPiece(geometry: BufferGeometry, model: FruitModel, source: Object3D, velocity: Vector3, spin: Vector3, outwards = 0): void {
    const size = source.scale.x;
    geometry.computeBoundingBox();
    const centre = geometry.boundingBox!.getCenter(new Vector3());
    const position = source.localToWorld(centre.clone());
    velocity.addScaledVector(position.clone().sub(source.position).normalize(), outwards);
    geometry.translate(-centre.x, -centre.y, -centre.z);

    const vertices = geometry.getAttribute('position');
    const stride = Math.max(1, Math.floor(vertices.count / 90));
    const points = new Float32Array(Math.ceil(vertices.count / stride) * 3);
    for (let i = 0, k = 0; i < vertices.count; i += stride) {
      points[k++] = vertices.getX(i) * size;
      points[k++] = vertices.getY(i) * size;
      points[k++] = vertices.getZ(i) * size;
    }
    const body = this.physics.addPiece(points, { position, velocity, spin });
    const q = source.quaternion as Quaternion;
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);

    const mesh = new Mesh(geometry, pieceMaterials(model));
    mesh.castShadow = true;
    mesh.scale.setScalar(size);
    mesh.userData.size = size;
    this.stage.scene.add(mesh);
    Physics.sync(mesh, body);
    this.pieces.push({ mesh, body, age: 0 });
  }

  // -------------------------------------------------------------- cleanup

  private removeArrow(flyer: Flyer): void {
    const mesh = flyer.arrow!.mesh;
    this.stage.scene.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material as MeshBasicMaterial).dispose();
    flyer.arrow = undefined;
  }

  private removeFlyer(flyer: Flyer): void {
    const i = this.flyers.indexOf(flyer);
    if (i < 0) return;
    this.flyers.splice(i, 1);
    flyer.sound?.stop();
    if (flyer.arrow) this.removeArrow(flyer);
    this.stage.scene.remove(flyer.mesh);
    this.physics.remove(flyer.body);
    if (flyer.kind === 'menu') this.hud.clearMenuLabels();
  }

  private clearFlyers(): void {
    for (const flyer of [...this.flyers]) this.removeFlyer(flyer);
  }

  private clampToView(p: Vector3): Vector3 {
    return new Vector3(Math.max(-4.5, Math.min(4.5, p.x)), Math.max(-0.8, p.y), Math.min(0, p.z));
  }
}

function fruitMesh(model: FruitModel, radius: number): Mesh {
  const mesh = new Mesh(model.geometry, model.skin);
  mesh.scale.setScalar(radius);
  mesh.castShadow = true;
  return mesh;
}

function createBombParts(): Mesh[] {
  const shell = new Mesh(
    new SphereGeometry(0.42, 32, 24),
    new MeshStandardMaterial({ color: 0x15161c, metalness: 0.55, roughness: 0.32 }),
  );
  shell.castShadow = true;
  const band = new Mesh(
    new CylinderGeometry(0.425, 0.425, 0.09, 40, 1, true),
    new MeshStandardMaterial({ color: 0xff2b1c, emissive: 0xff2412, emissiveIntensity: 2.2 }),
  );
  const neck = new Mesh(new CylinderGeometry(0.11, 0.13, 0.12, 16), new MeshStandardMaterial({ color: 0x3b3d48, metalness: 0.8, roughness: 0.4 }));
  neck.position.y = 0.44;
  const fuse = new Mesh(new CylinderGeometry(0.022, 0.022, 0.24, 8), new MeshStandardMaterial({ color: 0xc8b08a }));
  fuse.position.y = 0.6;
  const spark = new Mesh(new SphereGeometry(0.07, 12, 8), new MeshBasicMaterial({ color: 0xffdf90 }));
  spark.position.y = 0.74;
  const halo = new Mesh(new SphereGeometry(0.17, 12, 8), new MeshBasicMaterial({ color: 0xff7a22, opacity: 0.5, ...additive }));
  halo.position.y = 0.74;
  return [shell, band, neck, fuse, spark, halo];
}

function createShurikenGeometry(): ExtrudeGeometry {
  const star = new Shape();
  const points = 4;
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 ? 0.34 : 1;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const hole = new Shape();
  hole.absarc(0, 0, 0.13, 0, Math.PI * 2);
  star.holes.push(hole);
  const geometry = new ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  geometry.center();
  return geometry;
}

/** Makes a shuriken visible while it is still far away. */
function createWarningGlow(): Mesh {
  const map = canvasTexture(128, 128, (g) => {
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, 'rgba(255,255,255,.9)');
    fill.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
  });
  const glow = new Mesh(new PlaneGeometry(5, 5), new MeshBasicMaterial({ map, color: 0xff3a20, fog: false, ...additive }));
  glow.position.z = -0.2;
  return glow;
}

function createArrowTexture() {
  return canvasTexture(256, 256, (g) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [width, color] of [[26, 'rgba(20,8,24,.75)'], [13, '#ffe27a']] as const) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(24, 128);
      g.lineTo(228, 128);
      g.moveTo(178, 78);
      g.lineTo(228, 128);
      g.lineTo(178, 178);
      g.stroke();
    }
  });
}
