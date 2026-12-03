import { createWorker, type Worker } from 'tesseract.js';
import type { OcrPage, OcrWord } from '../types/workspace';
import {
  computeFrameSignature,
  detectDocumentBounds,
  frameSignatureDiff,
  preprocessForOcr,
} from './imageProcessing';

export interface OcrScanOutput {
  page: OcrPage;
  documentDetected: boolean;
  durationMs: number;
  skippedDuplicate: boolean;
}

export class OcrEngine {
  private worker: Worker | null = null;
  private initPromise: Promise<Worker> | null = null;
  private lastSignature: string | null = null;
  private isBusy = false;

  async initialize(
    onProgress?: (progress: number) => void
  ): Promise<Worker> {
    if (this.worker) return this.worker;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const worker = await createWorker('eng', 1, {
        logger: (msg) => {
          if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
            onProgress?.(Math.round(msg.progress * 100));
          }
        },
      });
      this.worker = worker;
      return worker;
    })();

    try {
      return await this.initPromise;
    } catch (err) {
      this.initPromise = null;
      throw err;
    }
  }

  isProcessing(): boolean {
    return this.isBusy;
  }

  async scanVideoFrame(
    video: HTMLVideoElement,
    options: {
      force?: boolean;
      mirrored?: boolean;
      onProgress?: (progress: number) => void;
    } = {}
  ): Promise<OcrScanOutput | null> {
    if (this.isBusy) return null;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      throw new Error('Camera frame is not ready for scanning.');
    }

    this.isBusy = true;
    const start = performance.now();

    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = vw;
      captureCanvas.height = vh;
      const capCtx = captureCanvas.getContext('2d', { willReadFrequently: true });
      if (!capCtx) {
        throw new Error('Unable to create 2D capture context.');
      }

      if (options.mirrored) {
        capCtx.save();
        capCtx.translate(vw, 0);
        capCtx.scale(-1, 1);
        capCtx.drawImage(video, 0, 0, vw, vh);
        capCtx.restore();
      } else {
        capCtx.drawImage(video, 0, 0, vw, vh);
      }

      // Skip identical frames in live mode unless forced
      const rawData = capCtx.getImageData(0, 0, vw, vh);
      const signature = computeFrameSignature(rawData.data, vw, vh);
      if (!options.force && this.lastSignature) {
        const diff = frameSignatureDiff(this.lastSignature, signature);
        if (diff < 8) {
          return {
            page: {
              id: '',
              pageNumber: 1,
              text: '',
              confidence: 0,
              imageWidth: vw,
              imageHeight: vh,
              words: [],
              capturedAt: Date.now(),
            },
            documentDetected: false,
            durationMs: Math.round(performance.now() - start),
            skippedDuplicate: true,
          };
        }
      }
      this.lastSignature = signature;

      const bounds = detectDocumentBounds(captureCanvas);
      const processedCanvas = preprocessForOcr(captureCanvas, bounds);

      const worker = await this.initialize(options.onProgress);
      const result = await worker.recognize(processedCanvas);

      const words: OcrWord[] = (result.data.words ?? [])
        .filter((w) => w.text.trim().length > 0)
        .map((w, idx) => ({
          id: `w-${Date.now()}-${idx}`,
          text: w.text.trim(),
          confidence: Math.round(w.confidence),
          bbox: {
            x0: w.bbox.x0,
            y0: w.bbox.y0,
            x1: w.bbox.x1,
            y1: w.bbox.y1,
          },
        }));

      const page: OcrPage = {
        id: `page-${Date.now()}`,
        pageNumber: 1,
        text: result.data.text.trim(),
        confidence: Math.round(result.data.confidence),
        imageWidth: processedCanvas.width,
        imageHeight: processedCanvas.height,
        words,
        capturedAt: Date.now(),
        previewDataUrl: processedCanvas.toDataURL('image/jpeg', 0.72),
      };

      return {
        page,
        documentDetected: bounds.detected,
        durationMs: Math.round(performance.now() - start),
        skippedDuplicate: false,
      };
    } finally {
      this.isBusy = false;
    }
  }

  async terminate(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
      this.initPromise = null;
    }
  }
}

export const ocrEngine = new OcrEngine();
