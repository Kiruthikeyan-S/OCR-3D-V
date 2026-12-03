import { beforeEach, describe, expect, it, vi } from 'vitest';
import { interactionManager } from './interactionManager';

describe('InteractionManager', () => {
  beforeEach(() => {
    interactionManager.resetForTests();
  });

  it('opens and closes the keyboard and other 3D objects', () => {
    interactionManager.close_keyboard('mouse');
    expect(interactionManager.getState().objects.keyboard.visible).toBe(false);

    interactionManager.open_keyboard('gesture');
    expect(interactionManager.getState().objects.keyboard.visible).toBe(true);
    expect(interactionManager.getState().selectedObject).toBe('keyboard');
  });

  it('moves, rotates, zooms, and resets 3D objects within bounds', () => {
    const initialX = interactionManager.getState().objects.paper.position.x;
    interactionManager.move_object('paper', { x: 0.5, y: 0.25 }, 'delta', 'gesture');
    expect(interactionManager.getState().objects.paper.position.x).toBeCloseTo(
      initialX + 0.5
    );

    const initialRotY = interactionManager.getState().objects.paper.rotation.y;
    interactionManager.rotate_object('paper', { y: 0.3 }, 'mouse');
    expect(interactionManager.getState().objects.paper.rotation.y).toBeCloseTo(
      initialRotY + 0.3
    );

    interactionManager.zoom_object('paper', 1.8, 'absolute', 'gesture');
    expect(interactionManager.getState().objects.paper.scale).toBe(1.8);

    // Clamps extreme zoom
    interactionManager.zoom_object('paper', 10, 'absolute', 'gesture');
    expect(interactionManager.getState().objects.paper.scale).toBe(2.4);

    interactionManager.reset_workspace('mouse');
    expect(interactionManager.getState().objects.paper.scale).toBe(1);
    expect(interactionManager.getState().objects.paper.position.x).toBe(initialX);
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

    expect(interactionManager.getState().editorText).toBe('Hi OK\n');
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

    expect(interactionManager.getState().pages).toHaveLength(2);
    expect(interactionManager.getState().activePageIndex).toBe(1);

    interactionManager.prev_page();
    expect(interactionManager.getState().activePageIndex).toBe(0);

    interactionManager.toggle_word_selection('w2');
    interactionManager.transfer_selection_to_editor('mouse');
    expect(interactionManager.getState().editorText).toBe('World');
  });

  it('invokes registered scan handler on scan_document()', async () => {
    const spy = vi.fn();
    interactionManager.registerScanHandler(spy);
    await interactionManager.scan_document('gesture');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
