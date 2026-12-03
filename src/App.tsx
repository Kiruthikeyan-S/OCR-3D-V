import React, { useCallback, useEffect } from 'react';
import { useCamera } from './camera/useCamera';
import { CameraBackground } from './camera/CameraBackground';
import { useHandGestures } from './gestures/useHandGestures';
import { GestureOverlay } from './gestures/GestureOverlay';
import { WorkspaceScene } from './components/scene/WorkspaceScene';
import { TopStatusBar } from './components/ui/TopStatusBar';
import { ObjectToolbar } from './components/ui/ObjectToolbar';
import { OcrStatusPanel } from './components/ui/OcrStatusPanel';
import { BottomControls } from './components/ui/BottomControls';
import { interactionManager } from './interaction/interactionManager';
import { useWorkspaceStore } from './interaction/useWorkspaceStore';
import { ocrEngine } from './ocr/ocrEngine';

export const App: React.FC = () => {
  const camera = useCamera();
  const liveMode = useWorkspaceStore((s) => s.ocr.liveMode);

  const { gestureState, setEnabled, calibrate } = useHandGestures({
    videoRef: camera.videoRef,
    cameraActive: camera.status === 'active',
    mirrored: camera.mirrored,
  });

  const runScan = useCallback(
    async (force: boolean) => {
      const video = camera.videoRef.current;
      if (!video || camera.status !== 'active') {
        interactionManager.update_ocr_status({
          lastError: 'Start the camera before scanning.',
        });
        return;
      }

      if (ocrEngine.isProcessing()) return;

      interactionManager.update_ocr_status({
        isProcessing: true,
        progress: 0,
        lastError: null,
      });

      try {
        const result = await ocrEngine.scanVideoFrame(video, {
          force,
          mirrored: camera.mirrored,
          onProgress: (progress) =>
            interactionManager.update_ocr_status({ progress }),
        });

        if (result && !result.skippedDuplicate) {
          interactionManager.add_ocr_page(result.page, !force);
          interactionManager.update_ocr_status({
            isInitialized: true,
            documentDetected: result.documentDetected,
            lastScanDurationMs: result.durationMs,
          });
        }
      } catch (err) {
        interactionManager.update_ocr_status({
          lastError:
            err instanceof Error ? err.message : 'OCR scan failed.',
        });
      } finally {
        interactionManager.update_ocr_status({
          isProcessing: false,
          progress: 0,
        });
      }
    },
    [camera.mirrored, camera.status, camera.videoRef]
  );

  // Register unified scan_document() handler
  useEffect(() => {
    interactionManager.registerScanHandler(() => runScan(true));
    return () => {
      interactionManager.registerScanHandler(null);
    };
  }, [runScan]);

  // Controlled-interval live OCR
  useEffect(() => {
    if (!liveMode || camera.status !== 'active') return;
    const timer = window.setInterval(() => {
      runScan(false);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [liveMode, camera.status, runScan]);

  // Terminate OCR worker on unmount
  useEffect(() => {
    return () => {
      ocrEngine.terminate();
    };
  }, []);

  // Global keyboard shortcuts via Unified Interaction Manager
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        interactionManager.save_document('txt', 'keyboard');
        return;
      }

      if (isTyping) return;

      if (e.key === 'Escape') {
        interactionManager.select_object(null, 'keyboard');
      } else if (e.key.toLowerCase() === 'r' && e.altKey) {
        e.preventDefault();
        interactionManager.reset_workspace('keyboard');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <main className="app-shell">
      <CameraBackground
        videoRef={camera.videoRef}
        status={camera.status}
        error={camera.error}
        mirrored={camera.mirrored}
        onStartCamera={() => camera.startCamera()}
      />

      <WorkspaceScene />

      <GestureOverlay gesture={gestureState} />

      <TopStatusBar cameraStatus={camera.status} gesture={gestureState} />

      <ObjectToolbar />

      <OcrStatusPanel cameraActive={camera.status === 'active'} />

      <BottomControls
        cameraStatus={camera.status}
        devices={camera.devices}
        selectedDeviceId={camera.selectedDeviceId}
        mirrored={camera.mirrored}
        gesture={gestureState}
        onStartCamera={() => camera.startCamera()}
        onStopCamera={camera.stopCamera}
        onSelectDevice={camera.selectDevice}
        onToggleMirror={() => camera.setMirrored(!camera.mirrored)}
        onToggleGestures={() => setEnabled(!gestureState.enabled)}
        onCalibrateGestures={calibrate}
      />
    </main>
  );
};

export default App;
