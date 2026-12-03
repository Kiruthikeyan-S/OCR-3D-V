import { describe, expect, it } from 'vitest';
import {
  computeFrameSignature,
  frameSignatureDiff,
} from './imageProcessing';

describe('imageProcessing', () => {
  it('produces zero diff for identical frame buffers and non-zero diff for changed frames', () => {
    const w = 16;
    const h = 16;
    const bufA = new Uint8ClampedArray(w * h * 4).fill(120);
    const bufB = new Uint8ClampedArray(w * h * 4).fill(120);
    const bufC = new Uint8ClampedArray(w * h * 4).fill(240);

    const sigA = computeFrameSignature(bufA, w, h);
    const sigB = computeFrameSignature(bufB, w, h);
    const sigC = computeFrameSignature(bufC, w, h);

    expect(frameSignatureDiff(sigA, sigB)).toBe(0);
    expect(frameSignatureDiff(sigA, sigC)).toBeGreaterThan(20);
  });
});
