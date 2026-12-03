import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { interactionManager } from '../interaction/interactionManager.ts';
import {
  DEFAULT_GESTURE_THRESHOLDS,
  landmarkDistance,
  PinchStateMachine,
} from '../gestures/gestureConfig.ts';
import {
  computeFrameSignature,
  frameSignatureDiff,
} from '../ocr/imageProcessing.ts';

describe('InteractionManager', () => {
  beforeEach(() => {
    interactionManager.resetForTests();
  });

  it('opens and closes the keyboard and other 3D objects', () => {
    interactionManager.close_keyboard('mouse');
    assert.equal(interactionManager.getState().objects.keyboard.visible, false);

    interactionManager.open_keyboard('gesture');
    assert.equal(interactionManager.getState().objects.keyboard.visible, true);
    assert.equal(interactionManager.getState().selectedObject, 'keyboard');
  });

  it('moves, rotates, zooms, and resets 3D objects within bounds', () => {
    const initialX = interactionManager.getState().objects.paper.position.x;
    interactionManager.move_object('paper', { x: 0.5, y: 0.25 }, 'delta', 'gesture');
    assert.ok(
      Math.abs(interactionManager.getState().objects.paper.position.x - (initialX + 0.5)) < 1e-6
    );

    const initialRotY = interactionManager.getState().objects.paper.rotation.y;
    interactionManager.rotate_object('paper', { y: 0.3 }, 'mouse');
    assert.ok(
      Math.abs(interactionManager.getState().objects.paper.rotation.y - (initialRotY + 0.3)) < 1e-6
    );

    interactionManager.zoom_object('paper', 1.8, 'absolute', 'gesture');
    assert.equal(interactionManager.getState().objects.paper.scale, 1.8);

    interactionManager.zoom_object('paper', 10, 'absolute', 'gesture');
    assert.equal(interactionManager.getState().objects.paper.scale, 2.4);

    interactionManager.reset_workspace('mouse');
    assert.equal(interactionManager.getState().objects.paper.scale, 1);
    assert.equal(interactionManager.getState().objects.paper.position.x, initialX);
  });

  it('synchronizes virtual keyboard presses with the 3D text editor', () => {
    interactionManager.press_key('SHIFT');
    interactionManager.press_key('h');
    interactionManager.press_key('i');
    interactionManager.press_key('SPACE');
    interactionManager.press_key('CAPS');
    interactionManager.press_key('o');
    interactionManager.press_key('k');
    interactionManager.press_key('ENTER');
    interactionManager.press_key('a');
    interactionManager.press_key('BACKSPACE');

    assert.equal(interactionManager.getState().editorText, 'Hi OK\n');
  });

  it('manages multi-page OCR results, word selection, and editor transfer', () => {
    interactionManager.add_ocr_page({
      id: 'p1',
      pageNumber: 1,
      text: 'Hello World',
      confidence: 92,
      imageWidth: 800,
      imageHeight: 600,
      capturedAt: 1000,
      words: [
        { id: 'w1', text: 'Hello', confidence: 95, bbox: { x0: 10, y0: 10, x1: 50, y1: 30 } },
        { id: 'w2', text: 'World', confidence: 90, bbox: { x0: 60, y0: 10, x1: 110, y1: 30 } },
      ],
    });

    interactionManager.add_ocr_page({
      id: 'p2',
      pageNumber: 2,
      text: 'Second Page',
      confidence: 88,
      imageWidth: 800,
      imageHeight: 600,
      capturedAt: 2000,
      words: [],
    });

    assert.equal(interactionManager.getState().pages.length, 2);
    assert.equal(interactionManager.getState().activePageIndex, 1);

    interactionManager.prev_page();
    assert.equal(interactionManager.getState().activePageIndex, 0);

    interactionManager.toggle_word_selection('w2');
    interactionManager.transfer_selection_to_editor('mouse');
    assert.equal(interactionManager.getState().editorText, 'World');
  });

  it('invokes registered scan handler on scan_document()', async () => {
    let calls = 0;
    interactionManager.registerScanHandler(() => {
      calls++;
    });
    await interactionManager.scan_document('gesture');
    assert.equal(calls, 1);
  });
});

describe('gestureConfig & PinchStateMachine', () => {
  it('computes 2D landmark distance accurately', () => {
    assert.ok(
      Math.abs(landmarkDistance({ x: 0, y: 0 }, { x: 0.3, y: 0.4 }) - 0.5) < 1e-6
    );
  });

  it('prevents accidental clicks via dwell time and hysteresis', () => {
    const machine = new PinchStateMachine();
    const t = DEFAULT_GESTURE_THRESHOLDS;

    let res = machine.update(0.03, 100, t);
    assert.equal(res.isPinching, false);
    assert.equal(res.justPinched, false);

    res = machine.update(0.03, 200, t);
    assert.equal(res.isPinching, true);
    assert.equal(res.justPinched, true);

    res = machine.update(0.035, 250, t);
    assert.equal(res.isPinching, true);
    assert.equal(res.justPinched, false);

    res = machine.update(0.08, 280, t);
    assert.equal(res.isPinching, true);

    res = machine.update(0.12, 300, t);
    assert.equal(res.isPinching, false);
    assert.equal(res.justReleased, true);
  });
});

describe('imageProcessing', () => {
  it('detects identical vs changed frame signatures', () => {
    const w = 16;
    const h = 16;
    const bufA = new Uint8ClampedArray(w * h * 4).fill(120);
    const bufB = new Uint8ClampedArray(w * h * 4).fill(120);
    const bufC = new Uint8ClampedArray(w * h * 4).fill(240);

    const sigA = computeFrameSignature(bufA, w, h);
    const sigB = computeFrameSignature(bufB, w, h);
    const sigC = computeFrameSignature(bufC, w, h);

    assert.equal(frameSignatureDiff(sigA, sigB), 0);
    assert.ok(frameSignatureDiff(sigA, sigC) > 20);
  });
});
