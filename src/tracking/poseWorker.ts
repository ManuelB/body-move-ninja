// Runs the pose model off the main thread, so a 10 ms inference never costs a frame.
import { PoseLandmarker, type WasmFileset } from '@mediapipe/tasks-vision';
import loaderUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import binaryUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import type { Landmark } from './bodyPose';

export type Delegate = 'GPU' | 'CPU';

export type WorkerRequest =
  | { type: 'init'; modelUrl: string; delegate: Delegate }
  | { type: 'frame'; bitmap: ImageBitmap; time: number };

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  /** `cost` is the inference time in milliseconds. */
  | { type: 'pose'; time: number; cost: number; image: Landmark[] | null; world: Landmark[] | null };

// MediaPipe reports usage metrics to Google once a minute. The Content Security
// Policy forbids that on our own server, but GitHub Pages cannot send one for workers.
const originalFetch = self.fetch;
self.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input, self.location.href);
  return url.origin === self.location.origin ? originalFetch(input, init) : Promise.reject(new TypeError('Blocked'));
};

let landmarker: PoseLandmarker | null = null;
const reply = (message: WorkerResponse) => postMessage(message);

async function init(modelUrl: string, delegate: Delegate): Promise<void> {
  const absolute = (url: string) => new URL(url, self.location.href).href;
  const files: WasmFileset = { wasmLoaderPath: absolute(loaderUrl), wasmBinaryPath: absolute(binaryUrl) };
  try {
    landmarker = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    reply({ type: 'ready' });
  } catch (error) {
    reply({ type: 'error', message: String(error) });
  }
}

addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.type === 'init') return void init(data.modelUrl, data.delegate);
  const { bitmap, time } = data;
  try {
    const started = performance.now();
    const result = landmarker?.detectForVideo(bitmap, time);
    reply({
      type: 'pose',
      time,
      cost: performance.now() - started,
      image: (result?.landmarks[0] as Landmark[] | undefined) ?? null,
      world: (result?.worldLandmarks[0] as Landmark[] | undefined) ?? null,
    });
  } catch (error) {
    reply({ type: 'error', message: String(error) });
  } finally {
    bitmap.close();
  }
});
