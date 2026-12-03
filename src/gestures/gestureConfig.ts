import type { GestureState, GestureThresholds } from '../types/workspace';

export const DEFAULT_GESTURE_THRESHOLDS: GestureThresholds = {
  pinchDistance: 0.068,
  releaseDistance: 0.105,
  dwellConfirmMs: 60,
  hoverClickMs: 3000,
  actionCooldownMs: 260,
  smoothingFactor: 0.4,
};

export function createInitialGestureState(): GestureState {
  return {
    enabled: false,
    isReady: false,
    isInitializing: false,
    error: null,
    phase: 'idle',
    handsDetected: 0,
    pointerNdc: null,
    isPinching: false,
    pinchStrength: 0,
    dwellProgress: 0,
    calibrationOffset: { x: 0, y: 0 },
    thresholds: { ...DEFAULT_GESTURE_THRESHOLDS },
  };
}

export interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

/**
 * Euclidean 2D distance between two normalized landmarks.
 */
export function landmarkDistance(a: LandmarkPoint, b: LandmarkPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Hysteresis + dwell-time pinch detector to prevent accidental clicks
 * and repeated triggers while a hand remains stationary.
 */
export class PinchStateMachine {
  private pinching = false;
  private candidateStartMs: number | null = null;
  private lastTriggerMs = -Infinity;

  update(
    distance: number,
    nowMs: number,
    thresholds: GestureThresholds
  ): { isPinching: boolean; justPinched: boolean; justReleased: boolean } {
    if (!this.pinching) {
      if (distance <= thresholds.pinchDistance) {
        if (this.candidateStartMs === null) {
          this.candidateStartMs = nowMs;
        }
        const heldMs = nowMs - this.candidateStartMs;
        const cooledDown = nowMs - this.lastTriggerMs >= thresholds.actionCooldownMs;
        if (heldMs >= thresholds.dwellConfirmMs && cooledDown) {
          this.pinching = true;
          this.candidateStartMs = null;
          this.lastTriggerMs = nowMs;
          return { isPinching: true, justPinched: true, justReleased: false };
        }
      } else {
        this.candidateStartMs = null;
      }
      return { isPinching: false, justPinched: false, justReleased: false };
    }

    // Currently pinching: require releaseDistance to disengage (hysteresis)
    if (distance >= thresholds.releaseDistance) {
      this.pinching = false;
      this.candidateStartMs = null;
      return { isPinching: false, justPinched: false, justReleased: true };
    }

    return { isPinching: true, justPinched: false, justReleased: false };
  }

  reset(): void {
    this.pinching = false;
    this.candidateStartMs = null;
  }
}
