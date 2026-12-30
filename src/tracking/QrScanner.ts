const INTERVAL_MS = 160;

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
type NativeDetectorClass = {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
};

/** Looks for QR codes in the webcam image. Uses the browser's own reader where there is one. */
export class QrScanner {
  private timer = 0;
  private running = false;
  private read: ((video: HTMLVideoElement) => Promise<string | null>) | null = null;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly onCode: (text: string) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.loop();
  }

  stop(): void {
    this.running = false;
    clearTimeout(this.timer);
  }

  private async loop(): Promise<void> {
    try {
      this.read ??= await createReader();
      if (this.running && this.video.videoWidth > 0) {
        const text = await this.read(this.video);
        if (text && this.running) this.onCode(text);
      }
    } catch (error) {
      console.error('QR scanner:', error);
    }
    if (this.running) this.timer = window.setTimeout(() => void this.loop(), INTERVAL_MS);
  }
}

async function createReader(): Promise<(video: HTMLVideoElement) => Promise<string | null>> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats()).includes('qr_code')) {
    const detector = new Native({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  return async (video) => {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    // Sensor noise looks like thousands of tiny QR corners: without smoothing, jsQR takes a second and finds nothing.
    g.filter = 'blur(1px)';
    g.drawImage(video, 0, 0);
    const image = g.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}
