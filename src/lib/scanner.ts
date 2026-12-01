/**
 * Optical input. Uses the native BarcodeDetector when present (Android Chrome
 * reads every QR in a frame at once) and falls back to ZXing, which reads one
 * code per pass, so we sweep it across crops of the frame.
 */
import { BrowserQRCodeReader } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource | ImageBitmap): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorCtor {
  new (opts: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

let nativeDetector: Promise<BarcodeDetectorLike | null> | null = null;

function getNativeDetector(): Promise<BarcodeDetectorLike | null> {
  nativeDetector ??= (async () => {
    const Ctor = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Ctor) return null;
    try {
      const formats = (await Ctor.getSupportedFormats?.()) ?? ['qr_code'];
      return formats.includes('qr_code') ? new Ctor({ formats: ['qr_code'] }) : null;
    } catch {
      return null;
    }
  })();
  return nativeDetector;
}

let zxing: BrowserQRCodeReader | null = null;
function getZxing(): BrowserQRCodeReader {
  if (!zxing) {
    const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.TRY_HARDER, true]]);
    zxing = new BrowserQRCodeReader(hints);
  }
  return zxing;
}

function zxingDecode(canvas: HTMLCanvasElement): string | null {
  try {
    return getZxing().decodeFromCanvas(canvas).getText();
  } catch {
    return null; // NotFound / checksum failures are normal while scanning
  }
}

type Rect = [x: number, y: number, w: number, h: number];

/** Overlapping crops at several zoom levels: whole image, then 2x2, 3x3 ... */
function cropPlan(w: number, h: number, maxGrid: number): Rect[] {
  const rects: Rect[] = [[0, 0, w, h]];
  for (let g = 2; g <= maxGrid; g++) {
    const cw = w / g;
    const ch = h / g;
    for (let y = 0; y <= h - ch + 1; y += ch / 2) {
      for (let x = 0; x <= w - cw + 1; x += cw / 2) rects.push([x, y, cw * 1.0, ch * 1.0]);
    }
  }
  return rects;
}

function drawCrop(src: CanvasImageSource, rect: Rect, out: HTMLCanvasElement, maxSide = 900): void {
  const [x, y, w, h] = rect;
  const scale = Math.min(1.5, maxSide / Math.max(w, h));
  out.width = Math.max(1, Math.round(w * scale));
  out.height = Math.max(1, Math.round(h * scale));
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(src, x, y, w, h, 0, 0, out.width, out.height);
}

export interface ImageScanProgress {
  done: number;
  total: number;
}

/**
 * Find every QR text in an image file. `shouldStop` lets the caller end the
 * sweep early once enough sectors have been read.
 */
export async function scanImageFile(
  file: Blob,
  onText: (text: string) => void,
  opts: { shouldStop?: () => boolean; onProgress?: (p: ImageScanProgress) => void } = {},
): Promise<void> {
  const bitmap = await createImageBitmap(file);
  try {
    const native = await getNativeDetector();
    if (native) {
      for (const code of await native.detect(bitmap)) onText(code.rawValue);
      if (opts.shouldStop?.()) return;
    }
    const maxGrid = Math.max(bitmap.width, bitmap.height) > 1400 ? 6 : 4;
    const plan = cropPlan(bitmap.width, bitmap.height, maxGrid);
    const canvas = document.createElement('canvas');
    const seen = new Set<string>();
    for (let i = 0; i < plan.length; i++) {
      drawCrop(bitmap, plan[i], canvas);
      const text = zxingDecode(canvas);
      if (text && !seen.has(text)) {
        seen.add(text);
        onText(text);
      }
      opts.onProgress?.({ done: i + 1, total: plan.length });
      if (opts.shouldStop?.()) return;
      if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
    }
  } finally {
    bitmap.close();
  }
}

export interface CameraSession {
  stop(): void;
  engine: 'native' | 'zxing';
}

export class CameraError extends Error {
  constructor(
    public readonly code: 'unsupported' | 'denied' | 'unavailable' | 'aborted',
    message: string,
  ) {
    super(message);
    this.name = 'CameraError';
  }
}

/**
 * Open the camera into `video` and decode codes from it. If `signal` aborts while the
 * permission prompt or device is still opening, the stream is closed and the `<video>` is
 * left alone: a newer request (for example React re-running the effect) may own it.
 */
export async function startCamera(video: HTMLVideoElement, onText: (text: string) => void, signal?: AbortSignal): Promise<CameraSession> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('unsupported', 'This browser cannot open the camera here. Camera access needs HTTPS or localhost.');
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch (e) {
    const name = (e as DOMException).name;
    throw name === 'NotAllowedError'
      ? new CameraError('denied', 'Camera permission was denied.')
      : new CameraError('unavailable', 'No camera is available.');
  }
  if (signal?.aborted) {
    stream.getTracks().forEach((t) => t.stop());
    throw new CameraError('aborted', 'The camera request was cancelled.');
  }
  video.srcObject = stream;
  video.setAttribute('playsinline', 'true');
  video.muted = true;
  await video.play().catch(() => undefined);

  const native = await getNativeDetector();
  const canvas = document.createElement('canvas');
  let stopped = false;
  let tick = 0;
  let timer = 0;

  const loop = async () => {
    if (stopped) return;
    if (video.readyState >= 2 && video.videoWidth > 0) {
      try {
        if (native) {
          for (const code of await native.detect(video)) onText(code.rawValue);
        } else {
          // ZXing reads one code per image, so rotate through the full frame and its quadrants.
          // People aim at the code they want, so every other tick tries a square at the centre
          // of the view: QR-shaped, and narrow enough to keep neighbouring codes' finder patterns out.
          const w = video.videoWidth;
          const h = video.videoHeight;
          const s = 0.6 * Math.min(w, h);
          const centre: Rect = [(w - s) / 2, (h - s) / 2, s, s];
          const others: Rect[] = [
            [0, 0, w, h],
            [0, 0, w / 2 + w / 8, h / 2 + h / 8],
            [w / 2 - w / 8, 0, w / 2 + w / 8, h / 2 + h / 8],
            [0, h / 2 - h / 8, w / 2 + w / 8, h / 2 + h / 8],
            [w / 2 - w / 8, h / 2 - h / 8, w / 2 + w / 8, h / 2 + h / 8],
          ];
          const n = tick++;
          drawCrop(video, n % 2 === 0 ? centre : others[(n >> 1) % others.length], canvas, 800);
          const text = zxingDecode(canvas);
          if (text) onText(text);
        }
      } catch {
        /* a dropped frame is fine */
      }
    }
    if (!stopped) timer = window.setTimeout(loop, native ? 120 : 60);
  };
  loop();

  return {
    engine: native ? 'native' : 'zxing',
    stop() {
      stopped = true;
      window.clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      // Only detach our own stream: a newer session may already own this <video>.
      if (video.srcObject === stream) video.srcObject = null;
    },
  };
}
