import { Vector3 } from 'three';
import { EYE } from '../engine/Stage';

export type FlyerVoice = 'fruit' | 'bomb' | 'shuriken' | 'boss' | 'pickup';

/**
 * On screen the playing field covers only about 40 degrees to each side. Sources
 * are spread wider than they look, which makes left and right obvious on headphones.
 */
const STEREO_SPREAD = 1.9;
const SPEED_OF_SOUND = 90; // far slower than real, for an audible Doppler effect

/** Position of a sound source relative to the listener. */
export function audioPosition(p: Vector3, head: Vector3): Vector3 {
  return new Vector3((p.x - head.x) * STEREO_SPREAD, (p.y - head.y) * 1.3, p.z - head.z);
}

export interface FlyerSound {
  update(position: Vector3, velocity: Vector3): void;
  stop(): void;
}

/**
 * All sound is synthesised, so there are no audio files. Every flying object is
 * a looping voice behind its own HRTF panner: with headphones you hear where it
 * comes from, including above and behind you.
 */
export class AudioEngine {
  readonly context: AudioContext;
  private readonly master: GainNode;
  /** World sounds run through this filter, which closes during slow motion. */
  private readonly world: BiquadFilterNode;
  private readonly musicBus: GainNode;
  private readonly noise: AudioBuffer;
  private readonly pluck: AudioBuffer;
  private readonly head = EYE.clone();
  private timeScale = 1;
  private music: { next: number; step: number; timer: number } | null = null;
  private intensity = 0;

  constructor(context = new AudioContext({ latencyHint: 'interactive' })) {
    this.context = context;
    const limiter = new DynamicsCompressorNode(context, { threshold: -14, ratio: 8, attack: 0.002, release: 0.18 });
    this.master = new GainNode(context, { gain: 0.9 });
    this.master.connect(limiter).connect(context.destination);
    this.world = new BiquadFilterNode(context, { type: 'lowpass', frequency: 20000 });
    this.world.connect(this.master);
    this.musicBus = new GainNode(context, { gain: 0.32 });
    this.musicBus.connect(this.master);
    this.noise = noiseBuffer(context);
    this.pluck = pluckBuffer(context);
  }

  resume(): Promise<void> {
    return this.context.resume();
  }

  set muted(on: boolean) {
    this.master.gain.setTargetAtTime(on ? 0 : 0.9, this.context.currentTime, 0.02);
  }

  /** The listener follows the player's head; it always faces the screen (-z). */
  setHead(p: Vector3): void {
    this.head.copy(p);
  }

  setTimeScale(scale: number): void {
    if (Math.abs(scale - this.timeScale) < 0.01) return;
    this.timeScale = scale;
    this.world.frequency.setTargetAtTime(scale < 1 ? 900 : 20000, this.context.currentTime, 0.12);
  }

  /** @param boost louder in the blackout, when hearing is all you have */
  attachFlyer(voice: FlyerVoice, pitch: number, boost = 1): FlyerSound {
    const { context: ctx } = this;
    const t = ctx.currentTime;
    const out = new GainNode(ctx, { gain: 0 });
    const panner = this.createPanner();
    out.connect(panner).connect(this.world);
    const sources: AudioScheduledSourceNode[] = [];
    const tones: { param: AudioParam; base: number }[] = [];

    const addNoise = (type: BiquadFilterType, frequency: number, q: number, gain: number) => {
      const source = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
      const filter = new BiquadFilterNode(ctx, { type, frequency, Q: q });
      const level = new GainNode(ctx, { gain });
      source.connect(filter).connect(level).connect(out);
      source.start(t, Math.random() * 1.5);
      sources.push(source);
      tones.push({ param: filter.frequency, base: frequency });
      return level;
    };
    const addTone = (type: OscillatorType, frequency: number, gain: number) => {
      const osc = new OscillatorNode(ctx, { type, frequency });
      const level = new GainNode(ctx, { gain });
      osc.connect(level).connect(out);
      osc.start(t);
      sources.push(osc);
      tones.push({ param: osc.frequency, base: frequency });
      return level;
    };
    /** Amplitude wobble: sounds that change over time are easier to localise. */
    const wobble = (level: GainNode, rate: number, depth: number) => {
      const lfo = new OscillatorNode(ctx, { frequency: rate });
      const amount = new GainNode(ctx, { gain: depth });
      lfo.connect(amount).connect(level.gain);
      lfo.start(t);
      sources.push(lfo);
    };

    let volume = 0.5;
    switch (voice) {
      case 'fruit':
        wobble(addNoise('bandpass', 700 + pitch * 4, 1.4, 0.9), 7 + pitch / 60, 0.45);
        addTone('triangle', pitch * 2, 0.16);
        break;
      case 'pickup':
        addNoise('bandpass', 5200, 3, 0.35);
        wobble(addTone('sine', pitch * 4, 0.2), 11, 0.16);
        addTone('sine', pitch * 6, 0.1);
        break;
      case 'bomb':
        addNoise('highpass', 3800, 0.7, 0.55);
        wobble(addTone('square', 92, 0.2), 9, 0.18);
        volume = 0.6;
        break;
      case 'shuriken':
        wobble(addNoise('bandpass', 2600, 5, 1.6), 24, 1.4);
        addTone('sawtooth', 520, 0.05);
        volume = 0.75;
        break;
      case 'boss':
        wobble(addTone('sawtooth', 55, 0.35), 5, 0.25);
        addNoise('lowpass', 260, 1, 0.6);
        break;
    }
    out.gain.setTargetAtTime(volume * boost, t, 0.05);

    let stopped = false;
    return {
      update: (position, velocity) => {
        const now = ctx.currentTime;
        const relative = audioPosition(position, this.head);
        this.place(panner, relative, now);
        const approach = -velocity.dot(relative) / Math.max(0.5, relative.length());
        const doppler = Math.min(1.5, Math.max(0.65, 1 + (approach * this.timeScale) / SPEED_OF_SOUND));
        const shift = doppler * (0.55 + 0.45 * this.timeScale);
        for (const { param, base } of tones) param.setTargetAtTime(base * shift, now, 0.03);
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        const now = ctx.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setTargetAtTime(0, now, 0.03);
        for (const s of sources) s.stop(now + 0.2);
        sources[0].onended = () => panner.disconnect();
      },
    };
  }

  /** Steel through fruit, placed where the cut happened. */
  slice(p: Vector3, size: number, critical: boolean): void {
    const out = this.oneShot(p, 0.9);
    const t = this.context.currentTime;
    this.burst(out, 'bandpass', 5200, 2600, 1.2, 0.5, 0.09, t);
    // Wet part: lower and longer for big fruit.
    this.burst(out, 'lowpass', 1500 - size * 900, 260, 3, 1.1, 0.14 + size * 0.14, t + 0.015);
    this.tone(out, 'sine', 210 - size * 110, 70, 0.5, 0.12, t);
    if (critical) {
      for (const f of [2093, 3136, 4186]) this.tone(out, 'sine', f, f * 0.995, 0.09, 0.7, t);
    }
  }

  /** Air noise of the blade; also placed in space. */
  swoosh(p: Vector3, strength: number): void {
    const out = this.oneShot(p, 0.35 * strength);
    this.burst(out, 'bandpass', 600, 2400 + strength * 1600, 1.6, 0.8, 0.2, this.context.currentTime);
  }

  explode(p: Vector3): void {
    const out = this.oneShot(p, 1.4);
    const t = this.context.currentTime;
    this.burst(out, 'lowpass', 2600, 60, 0.7, 1.6, 1.1, t);
    this.tone(out, 'sine', 110, 28, 1.3, 0.8, t);
  }

  parry(p: Vector3): void {
    const out = this.oneShot(p, 0.8);
    const t = this.context.currentTime;
    for (const f of [1710, 2630, 3870, 5230]) this.tone(out, 'triangle', f, f * 0.98, 0.16, 0.6, t);
    this.burst(out, 'highpass', 5000, 7000, 1, 0.5, 0.05, t);
  }

  /** Gong at the start of a phase. */
  gong(pitch: number): void {
    const t = this.context.currentTime;
    for (const [ratio, gain] of [[1, 0.4], [1.48, 0.22], [2.09, 0.16], [2.94, 0.1]]) {
      this.tone(this.master, 'sine', pitch * ratio, pitch * ratio * 0.985, gain, 2.4 / ratio, t);
    }
  }

  combo(count: number): void {
    const t = this.context.currentTime;
    for (let i = 0; i < Math.min(count, 8); i++) this.playPluck(SCALE[i % SCALE.length] + 12, t + i * 0.055, 0.5, this.master);
  }

  miss(p: Vector3): void {
    this.tone(this.oneShot(p, 0.5), 'triangle', 180, 90, 0.4, 0.18, this.context.currentTime);
  }

  hurt(): void {
    const t = this.context.currentTime;
    this.tone(this.master, 'sawtooth', 150, 50, 0.35, 0.4, t);
    this.burst(this.master, 'lowpass', 900, 200, 1, 0.6, 0.25, t);
  }

  /** 0 = lobby, 1 = game, 2 = something is going on. */
  setMusic(intensity: number | null): void {
    if (intensity === null) {
      if (this.music) clearInterval(this.music.timer);
      this.music = null;
      return;
    }
    this.intensity = intensity;
    if (this.music) return;
    this.music = {
      next: this.context.currentTime + 0.1,
      step: 0,
      timer: window.setInterval(() => this.scheduleMusic(), 50),
    };
  }

  /** Generative taiko and koto; scheduled ahead of time so frame drops do not matter. */
  private scheduleMusic(): void {
    const m = this.music;
    if (!m) return;
    const now = this.context.currentTime;
    if (m.next < now) m.next = now; // the tab was in the background
    while (m.next < now + 0.15) {
      const step = m.step % 16;
      const bar = Math.floor(m.step / 16);
      const drums = TAIKO[Math.min(this.intensity, TAIKO.length - 1)];
      const hit = drums[step];
      if (hit !== '.') this.taiko(m.next, hit === 'X' ? 1 : 0.45);
      const melody = MELODY[bar % MELODY.length][step];
      if (melody !== null) this.playPluck(melody, m.next, 0.42, this.musicBus);
      m.step++;
      m.next += 60 / (this.intensity === 2 ? 124 : 104) / 4;
    }
  }

  private taiko(t: number, level: number): void {
    this.tone(this.musicBus, 'sine', 128, 52, level * 1.3, 0.34, t);
    this.burst(this.musicBus, 'lowpass', 1100, 300, 0.8, level * 0.5, 0.06, t);
  }

  private playPluck(semitone: number, t: number, gain: number, out: AudioNode): void {
    const source = new AudioBufferSourceNode(this.context, {
      buffer: this.pluck,
      playbackRate: 2 ** (semitone / 12),
    });
    source.connect(new GainNode(this.context, { gain })).connect(out);
    source.start(t);
  }

  private createPanner(): PannerNode {
    return new PannerNode(this.context, {
      panningModel: 'HRTF',
      distanceModel: 'inverse',
      refDistance: 5,
      rolloffFactor: 1.3,
    });
  }

  private place(panner: PannerNode, relative: Vector3, now: number): void {
    // The Web Audio listener stays at its default: origin, facing -z, y up.
    panner.positionX.setTargetAtTime(relative.x, now, 0.015);
    panner.positionY.setTargetAtTime(relative.y, now, 0.015);
    panner.positionZ.setTargetAtTime(relative.z, now, 0.015);
  }

  private oneShot(p: Vector3, gain: number): GainNode {
    const out = new GainNode(this.context, { gain });
    const panner = this.createPanner();
    const r = audioPosition(p, this.head);
    panner.positionX.value = r.x;
    panner.positionY.value = r.y;
    panner.positionZ.value = r.z;
    out.connect(panner).connect(this.world);
    setTimeout(() => panner.disconnect(), 3000);
    return out;
  }

  private burst(
    out: AudioNode, type: BiquadFilterType, from: number, to: number, q: number, gain: number, length: number, t: number,
  ): void {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.noise, loop: true });
    const filter = new BiquadFilterNode(this.context, { type, Q: q, frequency: from });
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    source.connect(filter).connect(this.envelope(gain, length, t)).connect(out);
    source.start(t, Math.random());
    source.stop(t + length + 0.05);
  }

  private tone(out: AudioNode, type: OscillatorType, from: number, to: number, gain: number, length: number, t: number): void {
    const osc = new OscillatorNode(this.context, { type, frequency: from });
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    osc.connect(this.envelope(gain, length, t)).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  private envelope(gain: number, length: number, t: number): GainNode {
    const node = new GainNode(this.context, { gain: 0 });
    node.gain.setValueAtTime(0, t);
    node.gain.linearRampToValueAtTime(gain, t + 0.004);
    node.gain.exponentialRampToValueAtTime(0.0008, t + length);
    return node;
  }
}

// In scale: D, Eb, G, A, Bb. Semitones relative to the D of the pluck sample.
const SCALE = [0, 1, 5, 7, 8, 12, 13, 17];
const TAIKO = ['X.......x.......', 'X..x..x.X..x.xx.', 'X.xxX.x.X.xxX.xx'];
const _ = null;
const MELODY: (number | null)[][] = [
  [0, _, _, 7, _, _, 8, _, 7, _, _, _, 5, _, _, _],
  [1, _, _, _, 5, _, _, _, 0, _, _, _, _, _, _, _],
  [12, _, _, 8, _, _, 7, _, 5, _, 7, _, _, _, _, _],
  [5, _, 1, _, _, _, 0, _, _, _, _, _, _, _, _, _],
];

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Karplus-Strong string, which sounds close to a koto. */
function pluckBuffer(ctx: BaseAudioContext): AudioBuffer {
  const { sampleRate } = ctx;
  const buffer = ctx.createBuffer(1, Math.floor(sampleRate * 1.8), sampleRate);
  const data = buffer.getChannelData(0);
  const period = Math.round(sampleRate / 293.66);
  for (let i = 0; i < period; i++) data[i] = Math.random() * 2 - 1;
  for (let i = period; i < data.length; i++) {
    data[i] = 0.4985 * (data[i - period] + data[Math.max(0, i - period - 1)]);
  }
  return buffer;
}
