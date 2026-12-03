# Spatial Document Studio — Live OCR + 3D Interactive Workspace

A light-theme, desktop-first **Live OCR + Interactive 3D Workspace** for Windows PC built with React, TypeScript, Vite, Three.js (`@react-three/fiber` + `@react-three/drei`), Tesseract.js, and MediaPipe Tasks Vision.

> **Note:** Voice input / microphone features were intentionally excluded per user request. Text-to-Speech read-aloud output (`window.speechSynthesis`) is available in the 3D Text Editor.

---

## Architecture Overview

- **Live Camera Environment (`src/camera/`):** Full-screen webcam background with permission handling, Windows webcam device selection, mirror toggle, start/stop controls, and disconnect detection.
- **Live OCR Engine (`src/ocr/`):**
  - `imageProcessing.ts`: Frame-signature diffing (skips identical frames in Live mode), automatic document boundary & skew estimation, and contrast/deskew preprocessing.
  - `ocrEngine.ts`: Persistent `tesseract.js` Web Worker extracting text, word-level bounding boxes, and confidence scores without blocking the UI thread.
- **3D Interactive Workspace (`src/components/scene/`):**
  - `WorkspaceScene.tsx`: Transparent Three.js / React Three Fiber canvas layered over the live webcam feed.
  - `Paper3D.tsx`: Floating multi-page 3D paper with 1:1 coordinate-mapped OCR bounding-box overlays, word selection, copy, and transfer to editor.
  - `VirtualKeyboard3D.tsx`: Interactive 3D keyboard with individual key hitboxes (letters, numbers, Shift, Caps Lock, Backspace, Enter, Space, special characters) synchronized with the editor.
  - `TextEditor3D.tsx`: Editable 3D text panel with Copy, Paste, Read Aloud, and TXT/JSON export.
- **Hand Gesture Engine (`src/gestures/`):** MediaPipe Tasks Vision `HandLandmarker` with index-finger pointing, thumb-index pinch, dwell-time + hysteresis + cooldown anti-jitter state machine, drag, two-hand zoom, and calibration.
- **Unified Interaction Manager (`src/interaction/`):** Single action bus (`open_keyboard`, `close_keyboard`, `select_object`, `move_object`, `rotate_object`, `zoom_object`, `scan_document`, `read_text`, `save_document`, `reset_workspace`) shared across mouse, touch, keyboard, and hand gestures.

---

## Windows Setup & Run Commands

1. **Install dependencies:**
   ```powershell
   npm install
   ```
2. **Start development server:**
   ```powershell
   npm run dev
   ```
   Open `http://localhost:5173` in Microsoft Edge or Google Chrome on Windows and allow webcam access when prompted.
3. **Typecheck:**
   ```powershell
   npx tsc --noEmit
   ```
4. **Run unit tests:**
   ```powershell
   npm test
   # Or, on Windows environments where Application Control blocks native Rollup binaries:
   node --experimental-strip-types --test src/test/run-node-tests.ts
   ```
5. **Production build:**
   ```powershell
   npm run build
   ```

# OCR-3D-V
