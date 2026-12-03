import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { GestureState, GestureThresholds, ObjectId } from '../types/workspace';
import { interactionManager } from '../interaction/interactionManager';
import {
  createInitialGestureState,
  landmarkDistance,
  PinchStateMachine,
} from './gestureConfig';

const WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface UseHandGesturesOptions {
  videoRef: React.RefObject<HTMLVideoElement>;
  cameraActive: boolean;
  mirrored: boolean;
}

export function useHandGestures({
  videoRef,
  cameraActive,
  mirrored,
}: UseHandGesturesOptions) {
  const [gestureState, setGestureState] = useState<GestureState>(
    createInitialGestureState
  );

  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const pinchMachineRef = useRef(new PinchStateMachine());
  const smoothedPtrRef = useRef<{ x: number; y: number } | null>(null);
  const prevDragPtrRef = useRef<{ x: number; y: number } | null>(null);
  const prevTwoHandDistRef = useRef<number | null>(null);
  const prevTwoFingerYRef = useRef<number | null>(null);
  const hoverTargetRef = useRef<{ el: Element | null; startMs: number; cooldownUntil: number }>({
    el: null,
    startMs: 0,
    cooldownUntil: 0,
  });
  const stateRef = useRef(gestureState);
  stateRef.current = gestureState;

  const setEnabled = useCallback((enabled: boolean) => {
    setGestureState((prev) => ({ ...prev, enabled, error: null }));
  }, []);

  const calibrate = useCallback(() => {
    const curr = stateRef.current.pointerNdc;
    if (!curr) return;
    setGestureState((prev) => ({
      ...prev,
      calibrationOffset: {
        x: prev.calibrationOffset.x - curr.x,
        y: prev.calibrationOffset.y - curr.y,
      },
    }));
  }, []);

  const resetCalibration = useCallback(() => {
    setGestureState((prev) => ({
      ...prev,
      calibrationOffset: { x: 0, y: 0 },
    }));
  }, []);

  const updateThresholds = useCallback((patch: Partial<GestureThresholds>) => {
    setGestureState((prev) => ({
      ...prev,
      thresholds: { ...prev.thresholds, ...patch },
    }));
  }, []);

  // Initialize / dispose HandLandmarker when enabled
  useEffect(() => {
    if (!gestureState.enabled) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      pinchMachineRef.current.reset();
      prevDragPtrRef.current = null;
      prevTwoHandDistRef.current = null;
      setGestureState((prev) => ({
        ...prev,
        phase: 'idle',
        handsDetected: 0,
        pointerNdc: null,
        isPinching: false,
        pinchStrength: 0,
      }));
      return;
    }

    let cancelled = false;

    const init = async () => {
      if (landmarkerRef.current) {
        setGestureState((prev) => ({ ...prev, isReady: true, isInitializing: false }));
        return;
      }
      setGestureState((prev) => ({ ...prev, isInitializing: true, error: null }));
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
        let landmarker: HandLandmarker;
        try {
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        } catch {
          // Fallback to CPU delegate on Windows devices without WebGL2/GPU support
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          });
        }
        if (cancelled) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
        setGestureState((prev) => ({
          ...prev,
          isReady: true,
          isInitializing: false,
          error: null,
        }));
      } catch (err) {
        if (!cancelled) {
          setGestureState((prev) => ({
            ...prev,
            isReady: false,
            isInitializing: false,
            error:
              err instanceof Error
                ? `Hand tracking unavailable: ${err.message}`
                : 'Unable to initialize hand tracking.',
          }));
        }
      }
    };

    init();

    return () => {
      cancelled = true;
    };
  }, [gestureState.enabled]);

  // Cleanup landmarker on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  // Tracking loop
  useEffect(() => {
    if (!gestureState.enabled || !gestureState.isReady || !cameraActive) {
      return;
    }

    let lastVideoTime = -1;

    const tick = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      const cfg = stateRef.current;

      if (
        video &&
        landmarker &&
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime
      ) {
        lastVideoTime = video.currentTime;
        const now = performance.now();
        const result = landmarker.detectForVideo(video, now);
        const hands = result.landmarks ?? [];

        if (hands.length === 0) {
          pinchMachineRef.current.reset();
          prevDragPtrRef.current = null;
          prevTwoHandDistRef.current = null;
          setGestureState((prev) =>
            prev.handsDetected === 0 && prev.phase === 'idle'
              ? prev
              : {
                  ...prev,
                  handsDetected: 0,
                  phase: 'idle',
                  pointerNdc: null,
                  isPinching: false,
                  pinchStrength: 0,
                }
          );
        } else {
          const primary = hands[0];
          const thumbTip = primary[4];
          const indexTip = primary[8];

          // Convert normalized image coords [0..1] to NDC [-1..1]
          const rawX = mirrored ? 1 - indexTip.x : indexTip.x;
          const ndcX = Math.max(
            -1,
            Math.min(1, rawX * 2 - 1 + cfg.calibrationOffset.x)
          );
          const ndcY = Math.max(
            -1,
            Math.min(1, -(indexTip.y * 2 - 1) + cfg.calibrationOffset.y)
          );

          const alpha = cfg.thresholds.smoothingFactor;
          const prevPtr = smoothedPtrRef.current ?? { x: ndcX, y: ndcY };
          const smoothPtr = {
            x: prevPtr.x + (ndcX - prevPtr.x) * alpha,
            y: prevPtr.y + (ndcY - prevPtr.y) * alpha,
          };
          smoothedPtrRef.current = smoothPtr;

          const pinchDist = landmarkDistance(thumbTip, indexTip);
          const pinchStrength = Math.max(
            0,
            Math.min(1, 1 - pinchDist / (cfg.thresholds.releaseDistance * 1.4))
          );

          const pinchEvent = pinchMachineRef.current.update(
            pinchDist,
            now,
            cfg.thresholds
          );

          let phase: GestureState['phase'] = 'pointing';
          let dwellProgress = 0;

          const wsState = interactionManager.getState();
          const activeSelected = wsState.selectedObject;
          const visibleTargetId: ObjectId | null =
            activeSelected && wsState.objects[activeSelected].visible
              ? activeSelected
              : (['paper', 'keyboard', 'editor'] as ObjectId[]).find(
                  (oid) => wsState.objects[oid].visible
                ) ?? null;

          // Two-hand zoom when 2 hands are detected and both are pinching
          if (hands.length >= 2) {
            const h2 = hands[1];
            const h2Pinch = landmarkDistance(h2[4], h2[8]);
            if (
              pinchDist <= cfg.thresholds.releaseDistance &&
              h2Pinch <= cfg.thresholds.releaseDistance
            ) {
              phase = 'two_hand_zoom';
              const span = landmarkDistance(indexTip, h2[8]);
              if (prevTwoHandDistRef.current !== null && visibleTargetId) {
                const deltaScale = (span - prevTwoHandDistRef.current) * 2.2;
                if (Math.abs(deltaScale) > 0.008) {
                  interactionManager.zoom_object(
                    visibleTargetId,
                    deltaScale,
                    'delta',
                    'gesture'
                  );
                }
              }
              prevTwoHandDistRef.current = span;
              prevDragPtrRef.current = null;
              prevTwoFingerYRef.current = null;
            } else {
              prevTwoHandDistRef.current = null;
            }
          } else {
            prevTwoHandDistRef.current = null;
          }

          // Single-hand 2-finger zoom (index + middle extended, ring + pinky curled)
          // Move 2 fingers up = bigger, move down = smaller
          if (phase !== 'two_hand_zoom' && !pinchEvent.isPinching) {
            const indexExtended = primary[8].y < primary[6].y;
            const middleExtended = primary[12].y < primary[10].y;
            const ringCurled = primary[16].y > primary[14].y;
            const pinkyCurled = primary[20].y > primary[18].y;

            if (indexExtended && middleExtended && ringCurled && pinkyCurled) {
              phase = 'two_finger_zoom';
              hoverTargetRef.current.el = null;
              if (prevTwoFingerYRef.current !== null && visibleTargetId) {
                const dy = smoothPtr.y - prevTwoFingerYRef.current;
                if (Math.abs(dy) > 0.008) {
                  interactionManager.zoom_object(
                    visibleTargetId,
                    dy * 1.4,
                    'delta',
                    'gesture'
                  );
                }
              }
              prevTwoFingerYRef.current = smoothPtr.y;
            } else {
              prevTwoFingerYRef.current = null;
            }
          } else {
            prevTwoFingerYRef.current = null;
          }

          if (phase !== 'two_hand_zoom' && phase !== 'two_finger_zoom') {
            if (pinchEvent.isPinching) {
              hoverTargetRef.current.el = null;
              if (pinchEvent.justPinched) {
                phase = 'pinching';
                prevDragPtrRef.current = smoothPtr;
                // Dispatch synthetic click at pointer screen coordinates for buttons/panels
                const clientX = ((smoothPtr.x + 1) / 2) * window.innerWidth;
                const clientY = ((1 - smoothPtr.y) / 2) * window.innerHeight;
                const el = document.elementFromPoint(clientX, clientY);
                const panel = el?.closest<HTMLElement>('[data-object-id]');
                const panelId = panel?.dataset.objectId as ObjectId | undefined;
                if (panelId) {
                  interactionManager.select_object(panelId, 'gesture');
                }
                const btn = el?.closest('button');
                if (btn instanceof HTMLButtonElement && !btn.disabled) {
                  btn.click();
                } else if (
                  el instanceof HTMLElement &&
                  el.dataset.gestureClickable === 'true'
                ) {
                  el.click();
                }
              } else {
                phase = 'dragging';
                if (prevDragPtrRef.current && visibleTargetId) {
                  const dx = (smoothPtr.x - prevDragPtrRef.current.x) * 4.2;
                  const dy = (smoothPtr.y - prevDragPtrRef.current.y) * 3.0;
                  if (Math.hypot(dx, dy) > 0.006) {
                    interactionManager.move_object(
                      visibleTargetId,
                      { x: dx, y: dy },
                      'delta',
                      'gesture'
                    );
                    prevDragPtrRef.current = smoothPtr;
                  }
                }
              }
            } else {
              prevDragPtrRef.current = null;

              // 3-second hover dwell-to-click when pointing at a button or panel
              const clientX = ((smoothPtr.x + 1) / 2) * window.innerWidth;
              const clientY = ((1 - smoothPtr.y) / 2) * window.innerHeight;
              const el = document.elementFromPoint(clientX, clientY);
              const clickable =
                el?.closest('button:not(:disabled)') ??
                el?.closest('[data-gesture-clickable="true"]') ??
                el?.closest('[data-object-id]') ??
                null;

              if (clickable && now >= hoverTargetRef.current.cooldownUntil) {
                if (hoverTargetRef.current.el === clickable) {
                  const elapsed = now - hoverTargetRef.current.startMs;
                  dwellProgress = Math.min(1, elapsed / cfg.thresholds.hoverClickMs);
                  if (elapsed >= cfg.thresholds.hoverClickMs) {
                    const panel = clickable.closest<HTMLElement>('[data-object-id]');
                    const panelId = panel?.dataset.objectId as ObjectId | undefined;
                    if (panelId) {
                      interactionManager.select_object(panelId, 'gesture');
                    }
                    if (clickable instanceof HTMLElement) {
                      clickable.click();
                    }
                    hoverTargetRef.current.cooldownUntil = now + 1200;
                    hoverTargetRef.current.el = null;
                    dwellProgress = 0;
                  }
                } else {
                  hoverTargetRef.current.el = clickable;
                  hoverTargetRef.current.startMs = now;
                }
              } else {
                hoverTargetRef.current.el = null;
              }
            }
          }

          setGestureState((prev) => ({
            ...prev,
            handsDetected: hands.length,
            phase,
            pointerNdc: smoothPtr,
            isPinching: pinchEvent.isPinching,
            pinchStrength,
            dwellProgress,
          }));
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, gestureState.enabled, gestureState.isReady, mirrored, videoRef]);

  return {
    gestureState,
    setEnabled,
    calibrate,
    resetCalibration,
    updateThresholds,
  };
}
