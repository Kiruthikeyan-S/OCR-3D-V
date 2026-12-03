import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GESTURE_THRESHOLDS,
  landmarkDistance,
  PinchStateMachine,
} from './gestureConfig';

describe('gestureConfig & PinchStateMachine', () => {
  it('computes 2D landmark distance accurately', () => {
    expect(landmarkDistance({ x: 0, y: 0 }, { x: 0.3, y: 0.4 })).toBeCloseTo(0.5);
  });

  it('prevents accidental clicks via dwell time and hysteresis', () => {
    const machine = new PinchStateMachine();
    const t = DEFAULT_GESTURE_THRESHOLDS;

    // Brief momentary touch (< dwellConfirmMs) should NOT trigger pinch
    let res = machine.update(0.03, 100, t);
    expect(res.isPinching).toBe(false);
    expect(res.justPinched).toBe(false);

    // Held past dwellConfirmMs (100 -> 200ms) -> triggers pinch once
    res = machine.update(0.03, 200, t);
    expect(res.isPinching).toBe(true);
    expect(res.justPinched).toBe(true);

    // Subsequent frames while stationary -> still pinching, justPinched is false
    res = machine.update(0.035, 250, t);
    expect(res.isPinching).toBe(true);
    expect(res.justPinched).toBe(false);

    // Slight jitter below releaseDistance (0.08 < 0.105) -> stays engaged
    res = machine.update(0.08, 280, t);
    expect(res.isPinching).toBe(true);

    // Exceeds releaseDistance -> releases cleanly
    res = machine.update(0.12, 300, t);
    expect(res.isPinching).toBe(false);
    expect(res.justReleased).toBe(true);
  });
});
