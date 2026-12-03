import React from 'react';
import {
  Video,
  VideoOff,
  FlipHorizontal,
  Hand,
  Crosshair,
  RotateCcw,
} from 'lucide-react';
import type {
  CameraDeviceInfo,
  CameraStatus,
  GestureState,
} from '../../types/workspace';
import { interactionManager } from '../../interaction/interactionManager';

interface BottomControlsProps {
  cameraStatus: CameraStatus;
  devices: CameraDeviceInfo[];
  selectedDeviceId: string;
  mirrored: boolean;
  gesture: GestureState;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onSelectDevice: (deviceId: string) => void;
  onToggleMirror: () => void;
  onToggleGestures: () => void;
  onCalibrateGestures: () => void;
}

export const BottomControls: React.FC<BottomControlsProps> = ({
  cameraStatus,
  devices,
  selectedDeviceId,
  mirrored,
  gesture,
  onStartCamera,
  onStopCamera,
  onSelectDevice,
  onToggleMirror,
  onToggleGestures,
  onCalibrateGestures,
}) => {
  const isActive = cameraStatus === 'active';

  return (
    <footer className="bottom-bar">
      <div className="bottom-bar__group">
        {isActive ? (
          <button
            type="button"
            className="btn btn--danger-soft"
            onClick={onStopCamera}
          >
            <VideoOff size={15} />
            <span>Stop Camera</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onStartCamera}
            disabled={cameraStatus === 'requesting'}
          >
            <Video size={15} />
            <span>Start Camera</span>
          </button>
        )}

        <select
          className="camera-select"
          aria-label="Select webcam"
          value={selectedDeviceId}
          onChange={(e) => onSelectDevice(e.target.value)}
        >
          {devices.length === 0 ? (
            <option value="">Default Camera</option>
          ) : (
            devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))
          )}
        </select>

        <button
          type="button"
          className={`btn ${mirrored ? 'btn--active-soft' : 'btn--ghost'}`}
          onClick={onToggleMirror}
          title="Mirror Camera"
        >
          <FlipHorizontal size={15} />
          <span>Mirror</span>
        </button>
      </div>

      <div className="bottom-bar__group">
        <button
          type="button"
          className={`btn ${gesture.enabled ? 'btn--active-soft' : 'btn--ghost'}`}
          onClick={onToggleGestures}
          disabled={!isActive}
          title="Toggle Webcam Hand Gestures"
        >
          <Hand size={15} />
          <span>{gesture.enabled ? 'Gestures On' : 'Gestures Off'}</span>
        </button>

        {gesture.enabled && (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onCalibrateGestures}
            title="Center gesture pointer to current hand position"
          >
            <Crosshair size={15} />
            <span>Calibrate</span>
          </button>
        )}

        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => interactionManager.reset_workspace('mouse')}
          title="Reset 3D Workspace"
        >
          <RotateCcw size={15} />
          <span>Reset Layout</span>
        </button>
      </div>
    </footer>
  );
};
