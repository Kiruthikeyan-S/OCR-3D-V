import React from 'react';
import { Camera, AlertCircle } from 'lucide-react';
import type { CameraStatus } from '../types/workspace';

interface CameraBackgroundProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  status: CameraStatus;
  error: string | null;
  mirrored: boolean;
  onStartCamera: () => void;
}

export const CameraBackground: React.FC<CameraBackgroundProps> = ({
  videoRef,
  status,
  error,
  mirrored,
  onStartCamera,
}) => {
  const isActive = status === 'active';

  return (
    <div className="camera-background" aria-label="Live camera background">
      <video
        ref={videoRef}
        className={`camera-video ${mirrored ? 'camera-video--mirrored' : ''} ${
          isActive ? 'camera-video--visible' : 'camera-video--hidden'
        }`}
        autoPlay
        playsInline
        muted
        onLoadedMetadata={(e) => {
          e.currentTarget.play().catch(() => {});
        }}
      />

      {!isActive && (
        <div className="camera-placeholder">
          <div className="camera-placeholder__card">
            <div className="camera-placeholder__icon">
              {status === 'denied' || status === 'error' || status === 'disconnected' ? (
                <AlertCircle size={28} />
              ) : (
                <Camera size={28} />
              )}
            </div>
            <h2 className="camera-placeholder__title">
              {status === 'requesting'
                ? 'Requesting Camera Access...'
                : status === 'denied'
                  ? 'Camera Permission Required'
                  : status === 'disconnected'
                    ? 'Camera Disconnected'
                    : status === 'error'
                      ? 'Camera Unavailable'
                      : 'Camera Feed Paused'}
            </h2>
            <p className="camera-placeholder__subtitle">
              {error ??
                'Start your webcam to use the live background feed, document scanning, and hand gestures. Mouse and keyboard controls remain active.'}
            </p>
            {status !== 'requesting' && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={onStartCamera}
              >
                <Camera size={16} />
                <span>Start Camera</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
