export type ObjectId = 'paper' | 'keyboard' | 'editor';

export type InputSource = 'mouse' | 'touch' | 'keyboard' | 'gesture';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ObjectTransform {
  position: Vec3;
  rotation: Vec3;
  scale: number;
  visible: boolean;
  minimized: boolean;
}

export interface OcrBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrWord {
  id: string;
  text: string;
  confidence: number;
  bbox: OcrBBox;
}

export interface OcrPage {
  id: string;
  pageNumber: number;
  text: string;
  confidence: number;
  imageWidth: number;
  imageHeight: number;
  words: OcrWord[];
  capturedAt: number;
  previewDataUrl?: string;
}

export interface OcrStatus {
  isInitialized: boolean;
  isProcessing: boolean;
  liveMode: boolean;
  progress: number;
  lastError: string | null;
  lastScanDurationMs: number | null;
  documentDetected: boolean;
}

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'error'
  | 'disconnected';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

export type GesturePhase =
  | 'idle'
  | 'pointing'
  | 'pinching'
  | 'dragging'
  | 'two_finger_zoom'
  | 'two_hand_zoom';

export interface GestureThresholds {
  pinchDistance: number;
  releaseDistance: number;
  dwellConfirmMs: number;
  hoverClickMs: number;
  actionCooldownMs: number;
  smoothingFactor: number;
}

export interface GestureState {
  enabled: boolean;
  isReady: boolean;
  isInitializing: boolean;
  error: string | null;
  phase: GesturePhase;
  handsDetected: number;
  pointerNdc: { x: number; y: number } | null;
  isPinching: boolean;
  pinchStrength: number;
  dwellProgress: number;
  calibrationOffset: { x: number; y: number };
  thresholds: GestureThresholds;
}

export interface WorkspaceState {
  selectedObject: ObjectId | null;
  objects: Record<ObjectId, ObjectTransform>;
  pages: OcrPage[];
  activePageIndex: number;
  selectedWordIds: string[];
  editorText: string;
  shiftActive: boolean;
  capsLock: boolean;
  isReadingAloud: boolean;
  ocr: OcrStatus;
  lastActionLabel: string | null;
}
