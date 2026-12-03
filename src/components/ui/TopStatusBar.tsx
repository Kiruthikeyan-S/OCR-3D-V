import React from 'react';
import { Camera, Hand, Layers } from 'lucide-react';
import type { CameraStatus, GestureState } from '../../types/workspace';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

interface TopStatusBarProps {
  cameraStatus: CameraStatus;
  gesture: GestureState;
}

export const TopStatusBar: React.FC<TopStatusBarProps> = ({
  cameraStatus,
  gesture,
}) => {
  const lastActionLabel = useWorkspaceStore((s) => s.lastActionLabel);
  const selectedObject = useWorkspaceStore((s) => s.selectedObject);

  return (
    <header className="top-bar">
      <div className="top-bar__brand">
        <Layers size={18} />
        <span className="top-bar__title">Spatial Document Studio</span>
      </div>

      <div className="top-bar__status-group">
        <div
          className={`status-pill ${
            cameraStatus === 'active'
              ? 'status-pill--ok'
              : cameraStatus === 'denied' || cameraStatus === 'error'
                ? 'status-pill--warn'
                : ''
          }`}
        >
          <Camera size={14} />
          <span>Camera: {cameraStatus}</span>
        </div>

        <div
          className={`status-pill ${
            gesture.enabled && gesture.isReady
              ? 'status-pill--ok'
              : gesture.error
                ? 'status-pill--warn'
                : ''
          }`}
        >
          <Hand size={14} />
          <span>
            Gestures:{' '}
            {!gesture.enabled
              ? 'off'
              : gesture.isInitializing
                ? 'loading'
                : gesture.error
                  ? 'error'
                  : gesture.handsDetected > 0
                    ? `${gesture.phase} (${gesture.handsDetected})`
                    : 'ready'}
          </span>
        </div>

        {selectedObject && (
          <div className="status-pill">
            <span>Selected: {selectedObject}</span>
          </div>
        )}

        {lastActionLabel && (
          <div className="status-pill status-pill--subtle">
            <span>{lastActionLabel}</span>
          </div>
        )}
      </div>
    </header>
  );
};
