export interface Point2D {
  x: number;
  y: number;
}

export interface DocumentBounds {
  detected: boolean;
  corners: [Point2D, Point2D, Point2D, Point2D]; // TL, TR, BR, BL
  width: number;
  height: number;
  skewAngleDeg: number;
}

/**
 * Computes a compact 64-byte luminance signature from an ImageData buffer
 * to avoid running expensive OCR on nearly identical camera frames.
 */
export function computeFrameSignature(
  data: Uint8ClampedArray,
  width: number,
  height: number
): string {
  const grid = 8;
  const stepX = Math.max(1, Math.floor(width / grid));
  const stepY = Math.max(1, Math.floor(height / grid));
  let sig = '';

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const px = Math.min(width - 1, gx * stepX + (stepX >> 1));
      const py = Math.min(height - 1, gy * stepY + (stepY >> 1));
      const idx = (py * width + px) * 4;
      const lum = Math.round(
        (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114) / 16
      );
      sig += lum.toString(16);
    }
  }
  return sig;
}

/**
 * Computes Hamming-like difference between two frame signatures (0 = identical).
 */
export function frameSignatureDiff(a: string, b: string): number {
  if (a.length !== b.length) return Number.MAX_SAFE_INTEGER;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff += Math.abs(parseInt(a[i], 16) - parseInt(b[i], 16));
  }
  return diff;
}

/**
 * Lightweight automatic document boundary & skew estimation on a downsampled frame.
 * Identifies high-luminance / high-contrast rectangular regions typical of printed paper.
 */
export function detectDocumentBounds(
  sourceCanvas: HTMLCanvasElement
): DocumentBounds {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  const fallback: DocumentBounds = {
    detected: false,
    corners: [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ],
    width: w,
    height: h,
    skewAngleDeg: 0,
  };

  if (w < 32 || h < 32) return fallback;

  const scale = Math.min(1, 160 / Math.max(w, h));
  const sw = Math.max(16, Math.round(w * scale));
  const sh = Math.max(16, Math.round(h * scale));

  const tmp = document.createElement('canvas');
  tmp.width = sw;
  tmp.height = sh;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return fallback;

  ctx.drawImage(sourceCanvas, 0, 0, sw, sh);
  const { data } = ctx.getImageData(0, 0, sw, sh);

  // Compute mean luminance
  let sumLum = 0;
  const lumGrid = new Float32Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) {
    const idx = i * 4;
    const lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
    lumGrid[i] = lum;
    sumLum += lum;
  }
  const meanLum = sumLum / (sw * sh);
  const brightThreshold = Math.min(220, Math.max(135, meanLum + 22));

  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  let brightCount = 0;

  // Track top-row / bottom-row edges to estimate skew
  let topLeftY = -1;
  let topRightY = -1;

  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const lum = lumGrid[y * sw + x];
      if (lum >= brightThreshold) {
        brightCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        if (x < sw * 0.35 && topLeftY === -1) topLeftY = y;
        if (x > sw * 0.65 && topRightY === -1) topRightY = y;
      }
    }
  }

  const coverage = brightCount / (sw * sh);
  const boxW = maxX - minX;
  const boxH = maxY - minY;

  // Consider a document detected if bright paper region covers 12%..88% of frame
  const isReasonableDoc =
    coverage > 0.12 &&
    coverage < 0.88 &&
    boxW > sw * 0.25 &&
    boxH > sh * 0.25;

  if (!isReasonableDoc) {
    return fallback;
  }

  const invScale = 1 / scale;
  const padX = Math.round(w * 0.02);
  const padY = Math.round(h * 0.02);

  const x0 = Math.max(0, Math.round(minX * invScale) - padX);
  const y0 = Math.max(0, Math.round(minY * invScale) - padY);
  const x1 = Math.min(w, Math.round(maxX * invScale) + padX);
  const y1 = Math.min(h, Math.round(maxY * invScale) + padY);

  let skewAngleDeg = 0;
  if (topLeftY !== -1 && topRightY !== -1) {
    const dy = (topRightY - topLeftY) * invScale;
    const dx = Math.max(1, (x1 - x0) * 0.5);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (Math.abs(angle) <= 15) {
      skewAngleDeg = Number(angle.toFixed(2));
    }
  }

  return {
    detected: true,
    corners: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    width: Math.max(1, x1 - x0),
    height: Math.max(1, y1 - y0),
    skewAngleDeg,
  };
}

/**
 * Crops to detected document bounds, applies rotation/deskew correction,
 * and enhances contrast for OCR readability.
 */
export function preprocessForOcr(
  sourceCanvas: HTMLCanvasElement,
  bounds: DocumentBounds
): HTMLCanvasElement {
  const [tl, , br] = bounds.corners;
  const cropW = Math.max(1, Math.round(br.x - tl.x));
  const cropH = Math.max(1, Math.round(br.y - tl.y));

  const out = document.createElement('canvas');
  out.width = cropW;
  out.height = cropH;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cropW, cropH);

  if (Math.abs(bounds.skewAngleDeg) > 0.4) {
    ctx.translate(cropW / 2, cropH / 2);
    ctx.rotate((-bounds.skewAngleDeg * Math.PI) / 180);
    ctx.translate(-cropW / 2, -cropH / 2);
  }

  ctx.drawImage(
    sourceCanvas,
    tl.x,
    tl.y,
    cropW,
    cropH,
    0,
    0,
    cropW,
    cropH
  );
  ctx.restore();

  // Subtle contrast boost + grayscale for cleaner text extraction
  const imgData = ctx.getImageData(0, 0, cropW, cropH);
  const d = imgData.data;
  const contrast = 1.25;
  const intercept = 128 * (1 - contrast);

  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    const adj = Math.min(255, Math.max(0, lum * contrast + intercept));
    d[i] = adj;
    d[i + 1] = adj;
    d[i + 2] = adj;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}
