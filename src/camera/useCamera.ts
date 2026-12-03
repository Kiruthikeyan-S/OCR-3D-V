import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraDeviceInfo, CameraStatus } from '../types/workspace';

export interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement>;
  status: CameraStatus;
  error: string | null;
  devices: CameraDeviceInfo[];
  selectedDeviceId: string;
  mirrored: boolean;
  setMirrored: (mirrored: boolean) => void;
  startCamera: (deviceId?: string) => Promise<void>;
  stopCamera: () => void;
  selectDevice: (deviceId: string) => Promise<void>;
  refreshDevices: () => Promise<void>;
}

export function useCamera(): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [mirrored, setMirrored] = useState<boolean>(true);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      setDevices(videoInputs);
      if (!selectedDeviceId && videoInputs.length > 0) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch {
      // Enumeration may fail before permission; ignore silently
    }
  }, [selectedDeviceId]);

  const startCamera = useCallback(
    async (deviceId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setError('Camera API is not supported in this browser.');
        return;
      }

      stopStream();
      setStatus('requesting');
      setError(null);

      const targetId = deviceId ?? selectedDeviceId;
      const primaryConstraints: MediaTrackConstraints = {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        ...(targetId ? { deviceId: { ideal: targetId } } : {}),
      };

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: primaryConstraints,
            audio: false,
          });
        } catch (constraintErr) {
          const name = (constraintErr as DOMException)?.name;
          if (
            name === 'NotAllowedError' ||
            name === 'PermissionDeniedError' ||
            name === 'NotFoundError' ||
            name === 'DevicesNotFoundError'
          ) {
            throw constraintErr;
          }
          // Fallback to unconstrained video for Windows webcams / virtual cams
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          const settings = videoTrack.getSettings();
          if (settings.deviceId) {
            setSelectedDeviceId(settings.deviceId);
          }
          videoTrack.onended = () => {
            setStatus('disconnected');
            setError('Camera disconnected. Reconnect and click Start Camera.');
          };
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // Autoplay with muted+playsInline may resolve on loadedmetadata
          });
        }

        setStatus('active');
        await refreshDevices();
      } catch (err) {
        const domErr = err as DOMException;
        if (
          domErr?.name === 'NotAllowedError' ||
          domErr?.name === 'PermissionDeniedError'
        ) {
          setStatus('denied');
          setError('Camera permission was denied. Allow webcam access in browser settings.');
        } else if (
          domErr?.name === 'NotFoundError' ||
          domErr?.name === 'DevicesNotFoundError'
        ) {
          setStatus('error');
          setError('No webcam found on this Windows device.');
        } else if (domErr?.name === 'NotReadableError') {
          setStatus('error');
          setError('Webcam is currently in use by another application.');
        } else {
          setStatus('error');
          setError(domErr?.message || 'Unable to start webcam.');
        }
      }
    },
    [refreshDevices, selectedDeviceId, stopStream]
  );

  const stopCamera = useCallback(() => {
    stopStream();
    setStatus('idle');
    setError(null);
  }, [stopStream]);

  const selectDevice = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      if (status === 'active') {
        await startCamera(deviceId);
      }
    },
    [startCamera, status]
  );

  useEffect(() => {
    refreshDevices();
    const handleDeviceChange = () => {
      refreshDevices();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      stopStream();
    };
  }, [refreshDevices, stopStream]);

  return {
    videoRef,
    status,
    error,
    devices,
    selectedDeviceId,
    mirrored,
    setMirrored,
    startCamera,
    stopCamera,
    selectDevice,
    refreshDevices,
  };
}
