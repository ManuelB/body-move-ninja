import { LM, measureBody, type BodyPose, type Hand, type Landmark } from './bodyPose';
import type { Delegate, WorkerRequest, WorkerResponse } from './poseWorker';

const MODEL_URL = `${import.meta.env.BASE_URL}mediapipe/pose_landmarker_lite.task`;

/** Frames measured per delegate, after a warm-up for shader and WASM compilation. */
const WARMUP_FRAMES = 6;
const TRIAL_FRAMES = 10;
/** The model shrinks its input to 256 pixels anyway. */
const MODEL_INPUT_WIDTH = 640;

/** Webcam -> pose worker -> BodyPose, plus the small preview with the skeleton. */
export class BodyTracker {
  readonly video = document.createElement('video');
  onPose: (pose: BodyPose, scale: number, time: number) => void = () => {};
  delegate: Delegate = 'GPU';
  posesPerSecond = 0;

  private worker: Worker | null = null;
  private busy = false;
  /** A camera frame arrived while the model was busy. */
  private frameWaiting = false;
  private lastTimestamp = 0;
  /** Smoothed shoulder width, see measureBody(). */
  private scale = 0;
  private count = 0;
  private countSince = performance.now();
  private onCost: ((milliseconds: number) => void) | null = null;

  constructor(private readonly preview: HTMLCanvasElement) {
    this.video.playsInline = true;
    this.video.muted = true;
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This page needs to run on localhost or HTTPS to use the camera.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      // Wide, so that the arms stay in view, and sharp enough to read the phone's QR code.
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, min: 15 } },
    });
    this.video.srcObject = stream;
    try {
      await this.video.play();
      this.preview.width = 320;
      this.preview.height = Math.round((320 * this.video.videoHeight) / this.video.videoWidth);
      this.watchFrames();
      await this.chooseDelegate();
    } catch (error) {
      this.stop();
      throw error;
    }
  }

  stop(): void {
    (this.video.srcObject as MediaStream | null)?.getTracks().forEach((track) => track.stop());
    this.video.srcObject = null;
    this.stopWorker();
  }

  /**
   * The game and the model compete for the same GPU. On a strong card the GPU
   * delegate wins, on integrated graphics often the CPU, so try both while the
   * dojo is being rendered and keep the faster one.
   */
  private async chooseDelegate(): Promise<void> {
    const costs = new Map<Delegate, number>();
    let failure: unknown;
    for (const delegate of ['GPU', 'CPU'] as const) {
      try {
        await this.startWorker(delegate);
        costs.set(delegate, await this.measureCost());
        if (costs.get(delegate)! < 14) return; // fast enough, no need to look further
      } catch (error) {
        failure = error;
      }
    }
    if (costs.size === 0) throw failure;
    const best = [...costs].sort((a, b) => a[1] - b[1])[0][0];
    if (best !== this.delegate || !this.worker) await this.startWorker(best);
  }

  private measureCost(): Promise<number> {
    const samples: number[] = [];
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.onCost = null;
        reject(new Error('The camera delivers no images.'));
      }, 8000);
      this.onCost = (cost) => {
        samples.push(cost);
        if (samples.length < WARMUP_FRAMES + TRIAL_FRAMES) return;
        clearTimeout(timeout);
        this.onCost = null;
        const measured = samples.slice(WARMUP_FRAMES).sort((a, b) => a - b);
        resolve(measured[measured.length >> 1]);
      };
    });
  }

  private stopWorker(): void {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
  }

  private startWorker(delegate: Delegate): Promise<void> {
    this.stopWorker();
    this.delegate = delegate;
    const worker = new Worker(new URL('./poseWorker.ts', import.meta.url), { type: 'module' });
    return new Promise((resolve, reject) => {
      worker.onerror = (event) => reject(new Error(event.message || 'The pose worker failed to load.'));
      worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
        if (data.type === 'ready') {
          this.worker = worker; // from now on frames are sent
          resolve();
        } else if (data.type === 'error') {
          this.busy = false;
          console.error('Pose tracking:', data.message);
          reject(new Error(data.message));
        } else {
          this.busy = false;
          if (this.frameWaiting) void this.submitFrame();
          this.onCost?.(data.cost);
          this.onResult(data.image, data.world, data.time);
        }
      };
      const init: WorkerRequest = { type: 'init', modelUrl: new URL(MODEL_URL, location.href).href, delegate };
      worker.postMessage(init);
    });
  }

  private watchFrames(): void {
    const onFrame = () => {
      if (!this.video.srcObject) return;
      void this.submitFrame();
      this.video.requestVideoFrameCallback(onFrame);
    };
    this.video.requestVideoFrameCallback(onFrame);
  }

  private async submitFrame(): Promise<void> {
    // Never queue frames: the model always continues with the newest one.
    this.frameWaiting = this.busy;
    const { worker } = this;
    if (this.busy || !worker) return;
    this.busy = true;
    try {
      const time = Math.max(this.lastTimestamp + 1, performance.now());
      this.lastTimestamp = time;
      const bitmap = await createImageBitmap(this.video, { resizeWidth: Math.min(MODEL_INPUT_WIDTH, this.video.videoWidth) });
      const message: WorkerRequest = { type: 'frame', bitmap, time };
      worker.postMessage(message, [bitmap]);
    } catch {
      this.busy = false; // the camera is being stopped
    }
  }

  private onResult(image: Landmark[] | null, world: Landmark[] | null, time: number): void {
    this.count++;
    const now = performance.now();
    if (now - this.countSince > 1000) {
      this.posesPerSecond = Math.round((this.count * 1000) / (now - this.countSince));
      this.count = 0;
      this.countSince = now;
    }
    const aspect = this.video.videoWidth / this.video.videoHeight;
    this.drawPreview(image);
    if (!image || !world) return;
    const raw = measureBody(image, world, aspect);
    if (!raw) return;
    // Turning sideways makes the shoulders look narrow, so shrink slowly but grow fast.
    const rate = raw.shoulderWidth > this.scale ? 0.3 : 0.01;
    this.scale = this.scale === 0 ? raw.shoulderWidth : this.scale + (raw.shoulderWidth - this.scale) * rate;
    this.onPose(measureBody(image, world, aspect, this.scale)!, this.scale, time / 1000);
  }

  private drawPreview(image: Landmark[] | null): void {
    const g = this.preview.getContext('2d')!;
    const { width, height } = this.preview;
    g.save();
    g.translate(width, 0);
    g.scale(-1, 1);
    g.filter = 'grayscale(1) brightness(.6)';
    g.drawImage(this.video, 0, 0, width, height);
    g.filter = 'none';
    if (image) {
      g.lineCap = 'round';
      const line = (a: number, b: number, color: string) => {
        g.strokeStyle = color;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(image[a].x * width, image[a].y * height);
        g.lineTo(image[b].x * width, image[b].y * height);
        g.stroke();
      };
      line(LM.shoulder.left, LM.shoulder.right, '#f4e7cf');
      for (const side of ['left', 'right'] as Hand[]) {
        const color = side === this.hand ? '#ff5a36' : '#f4e7cf';
        line(LM.shoulder[side], LM.elbow[side], color);
        line(LM.elbow[side], LM.wrist[side], color);
      }
    }
    g.restore();
  }

  /** Highlighted in the preview. */
  hand: Hand = 'right';
}
