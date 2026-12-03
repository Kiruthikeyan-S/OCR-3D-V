import type {
  InputSource,
  ObjectId,
  ObjectTransform,
  OcrPage,
  OcrStatus,
  Vec3,
  WorkspaceState,
} from '../types/workspace';

export const DEFAULT_TRANSFORMS: Record<ObjectId, ObjectTransform> = {
  paper: {
    position: { x: -1.45, y: 0.25, z: 0 },
    rotation: { x: 0, y: 0.08, z: 0 },
    scale: 1,
    visible: false,
    minimized: false,
  },
  keyboard: {
    position: { x: 0, y: -0.95, z: 0.4 },
    rotation: { x: -0.22, y: 0, z: 0 },
    scale: 1,
    visible: false,
    minimized: false,
  },
  editor: {
    position: { x: 1.45, y: 0.25, z: 0 },
    rotation: { x: 0, y: -0.08, z: 0 },
    scale: 1,
    visible: false,
    minimized: false,
  },
};

function cloneDefaults(): Record<ObjectId, ObjectTransform> {
  return {
    paper: {
      ...DEFAULT_TRANSFORMS.paper,
      position: { ...DEFAULT_TRANSFORMS.paper.position },
      rotation: { ...DEFAULT_TRANSFORMS.paper.rotation },
    },
    keyboard: {
      ...DEFAULT_TRANSFORMS.keyboard,
      position: { ...DEFAULT_TRANSFORMS.keyboard.position },
      rotation: { ...DEFAULT_TRANSFORMS.keyboard.rotation },
    },
    editor: {
      ...DEFAULT_TRANSFORMS.editor,
      position: { ...DEFAULT_TRANSFORMS.editor.position },
      rotation: { ...DEFAULT_TRANSFORMS.editor.rotation },
    },
  };
}

export function createInitialWorkspaceState(): WorkspaceState {
  return {
    selectedObject: 'paper',
    objects: cloneDefaults(),
    pages: [],
    activePageIndex: 0,
    selectedWordIds: [],
    editorText: '',
    shiftActive: false,
    capsLock: false,
    isReadingAloud: false,
    ocr: {
      isInitialized: false,
      isProcessing: false,
      liveMode: false,
      progress: 0,
      lastError: null,
      lastScanDurationMs: null,
      documentDetected: false,
    },
    lastActionLabel: null,
  };
}

type Listener = () => void;
type ScanHandler = () => Promise<void> | void;

const MIN_SCALE = 0.45;
const MAX_SCALE = 2.4;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export class InteractionManager {
  private state: WorkspaceState = createInitialWorkspaceState();
  private listeners = new Set<Listener>();
  private scanHandler: ScanHandler | null = null;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): WorkspaceState => this.state;

  private setState(updater: (prev: WorkspaceState) => WorkspaceState): void {
    this.state = updater(this.state);
    this.listeners.forEach((l) => l());
  }

  registerScanHandler(handler: ScanHandler | null): void {
    this.scanHandler = handler;
  }

  // --- Unified Application Actions ---

  open_keyboard(_source: InputSource = 'mouse'): void {
    this.open_object('keyboard', _source);
  }

  close_keyboard(_source: InputSource = 'mouse'): void {
    this.close_object('keyboard', _source);
  }

  open_object(id: ObjectId, source: InputSource = 'mouse'): void {
    this.setState((prev) => ({
      ...prev,
      selectedObject: id,
      lastActionLabel: `Opened ${id} (${source})`,
      objects: {
        ...prev.objects,
        [id]: { ...prev.objects[id], visible: true, minimized: false },
      },
    }));
  }

  close_object(id: ObjectId, source: InputSource = 'mouse'): void {
    this.setState((prev) => ({
      ...prev,
      selectedObject: prev.selectedObject === id ? null : prev.selectedObject,
      lastActionLabel: `Closed ${id} (${source})`,
      objects: {
        ...prev.objects,
        [id]: { ...prev.objects[id], visible: false },
      },
    }));
  }

  toggle_minimize_object(id: ObjectId, source: InputSource = 'mouse'): void {
    this.setState((prev) => ({
      ...prev,
      lastActionLabel: `Toggled ${id} (${source})`,
      objects: {
        ...prev.objects,
        [id]: { ...prev.objects[id], minimized: !prev.objects[id].minimized },
      },
    }));
  }

  select_object(id: ObjectId | null, source: InputSource = 'mouse'): void {
    this.setState((prev) => ({
      ...prev,
      selectedObject: id,
      lastActionLabel: id ? `Selected ${id} (${source})` : `Cleared selection (${source})`,
    }));
  }

  move_object(
    id: ObjectId,
    deltaOrPos: Partial<Vec3>,
    mode: 'delta' | 'absolute' = 'delta',
    _source: InputSource = 'mouse'
  ): void {
    this.setState((prev) => {
      const curr = prev.objects[id];
      const nextPos: Vec3 =
        mode === 'absolute'
          ? {
              x: clamp(deltaOrPos.x ?? curr.position.x, -4.5, 4.5),
              y: clamp(deltaOrPos.y ?? curr.position.y, -2.8, 2.8),
              z: clamp(deltaOrPos.z ?? curr.position.z, -2.5, 2.5),
            }
          : {
              x: clamp(curr.position.x + (deltaOrPos.x ?? 0), -4.5, 4.5),
              y: clamp(curr.position.y + (deltaOrPos.y ?? 0), -2.8, 2.8),
              z: clamp(curr.position.z + (deltaOrPos.z ?? 0), -2.5, 2.5),
            };
      return {
        ...prev,
        objects: {
          ...prev.objects,
          [id]: { ...curr, position: nextPos },
        },
      };
    });
  }

  rotate_object(
    id: ObjectId,
    delta: Partial<Vec3>,
    _source: InputSource = 'mouse'
  ): void {
    this.setState((prev) => {
      const curr = prev.objects[id];
      return {
        ...prev,
        objects: {
          ...prev.objects,
          [id]: {
            ...curr,
            rotation: {
              x: clamp(curr.rotation.x + (delta.x ?? 0), -1.2, 1.2),
              y: curr.rotation.y + (delta.y ?? 0),
              z: clamp(curr.rotation.z + (delta.z ?? 0), -1.2, 1.2),
            },
          },
        },
      };
    });
  }

  zoom_object(
    id: ObjectId,
    scaleOrDelta: number,
    mode: 'delta' | 'absolute' = 'delta',
    _source: InputSource = 'mouse'
  ): void {
    this.setState((prev) => {
      const curr = prev.objects[id];
      const nextScale =
        mode === 'absolute'
          ? clamp(scaleOrDelta, MIN_SCALE, MAX_SCALE)
          : clamp(curr.scale + scaleOrDelta, MIN_SCALE, MAX_SCALE);
      return {
        ...prev,
        objects: {
          ...prev.objects,
          [id]: { ...curr, scale: nextScale },
        },
      };
    });
  }

  reset_workspace(source: InputSource = 'mouse'): void {
    this.setState((prev) => ({
      ...prev,
      selectedObject: 'paper',
      objects: cloneDefaults(),
      lastActionLabel: `Workspace reset (${source})`,
    }));
  }

  async scan_document(source: InputSource = 'mouse'): Promise<void> {
    this.setState((prev) => ({
      ...prev,
      lastActionLabel: `Scanning document (${source})`,
    }));
    if (this.scanHandler) {
      await this.scanHandler();
    }
  }

  read_text(source: InputSource = 'mouse'): void {
    const text =
      this.state.editorText.trim() ||
      this.state.pages[this.state.activePageIndex]?.text?.trim() ||
      '';

    if (!text) {
      this.setState((prev) => ({
        ...prev,
        lastActionLabel: `No text to read (${source})`,
      }));
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.setState((prev) => ({
        ...prev,
        lastActionLabel: 'Speech synthesis not supported in this browser',
      }));
      return;
    }

    if (this.state.isReadingAloud) {
      window.speechSynthesis.cancel();
      this.setState((prev) => ({
        ...prev,
        isReadingAloud: false,
        lastActionLabel: `Stopped reading (${source})`,
      }));
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => {
      this.setState((prev) => ({ ...prev, isReadingAloud: false }));
    };
    utterance.onerror = () => {
      this.setState((prev) => ({ ...prev, isReadingAloud: false }));
    };

    this.setState((prev) => ({
      ...prev,
      isReadingAloud: true,
      lastActionLabel: `Reading text (${source})`,
    }));
    window.speechSynthesis.speak(utterance);
  }

  save_document(
    format: 'txt' | 'json' = 'txt',
    source: InputSource = 'mouse'
  ): boolean {
    const activePage = this.state.pages[this.state.activePageIndex];
    const content =
      format === 'json'
        ? JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              editorText: this.state.editorText,
              pages: this.state.pages.map(({ previewDataUrl: _omit, ...rest }) => rest),
            },
            null,
            2
          )
        : this.state.editorText || activePage?.text || '';

    if (!content.trim()) {
      this.setState((prev) => ({
        ...prev,
        lastActionLabel: `Nothing to save (${source})`,
      }));
      return false;
    }

    if (typeof document !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([content], {
        type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `document-${Date.now()}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    this.setState((prev) => ({
      ...prev,
      lastActionLabel: `Saved ${format.toUpperCase()} (${source})`,
    }));
    return true;
  }

  // --- Keyboard & Text Editor Synchronization ---

  press_key(key: string, source: InputSource = 'mouse'): void {
    this.setState((prev) => {
      if (key === 'SHIFT') {
        return {
          ...prev,
          shiftActive: !prev.shiftActive,
          lastActionLabel: `Shift ${!prev.shiftActive ? 'on' : 'off'} (${source})`,
        };
      }
      if (key === 'CAPS') {
        return {
          ...prev,
          capsLock: !prev.capsLock,
          lastActionLabel: `Caps Lock ${!prev.capsLock ? 'on' : 'off'} (${source})`,
        };
      }
      if (key === 'BACKSPACE') {
        return {
          ...prev,
          editorText: prev.editorText.slice(0, -1),
        };
      }
      if (key === 'ENTER') {
        return {
          ...prev,
          editorText: prev.editorText + '\n',
        };
      }
      if (key === 'SPACE') {
        return {
          ...prev,
          editorText: prev.editorText + ' ',
        };
      }
      if (key === 'TAB') {
        return {
          ...prev,
          editorText: prev.editorText + '  ',
        };
      }

      const isLetter = /^[a-zA-Z]$/.test(key);
      const uppercase = isLetter ? prev.shiftActive !== prev.capsLock : prev.shiftActive;
      const char = uppercase ? key.toUpperCase() : key.toLowerCase();

      return {
        ...prev,
        editorText: prev.editorText + char,
        shiftActive: false,
      };
    });
  }

  set_editor_text(text: string): void {
    this.setState((prev) => ({ ...prev, editorText: text }));
  }

  // --- OCR Pages & Selection ---

  add_ocr_page(page: OcrPage, replaceLivePage = false): void {
    this.setState((prev) => {
      if (replaceLivePage && prev.pages.length > 0) {
        const updated = [...prev.pages];
        updated[prev.activePageIndex] = {
          ...page,
          pageNumber: updated[prev.activePageIndex].pageNumber,
        };
        return {
          ...prev,
          pages: updated,
          selectedWordIds: [],
          objects: {
            ...prev.objects,
            paper: { ...prev.objects.paper, visible: true },
          },
        };
      }
      const nextPages = [
        ...prev.pages,
        { ...page, pageNumber: prev.pages.length + 1 },
      ];
      return {
        ...prev,
        pages: nextPages,
        activePageIndex: nextPages.length - 1,
        selectedWordIds: [],
        objects: {
          ...prev.objects,
          paper: { ...prev.objects.paper, visible: true },
        },
      };
    });
  }

  set_active_page(index: number): void {
    this.setState((prev) => {
      if (index < 0 || index >= prev.pages.length) return prev;
      return { ...prev, activePageIndex: index, selectedWordIds: [] };
    });
  }

  next_page(): void {
    this.setState((prev) => {
      if (prev.activePageIndex >= prev.pages.length - 1) return prev;
      return {
        ...prev,
        activePageIndex: prev.activePageIndex + 1,
        selectedWordIds: [],
      };
    });
  }

  prev_page(): void {
    this.setState((prev) => {
      if (prev.activePageIndex <= 0) return prev;
      return {
        ...prev,
        activePageIndex: prev.activePageIndex - 1,
        selectedWordIds: [],
      };
    });
  }

  toggle_word_selection(wordId: string): void {
    this.setState((prev) => {
      const exists = prev.selectedWordIds.includes(wordId);
      return {
        ...prev,
        selectedWordIds: exists
          ? prev.selectedWordIds.filter((id) => id !== wordId)
          : [...prev.selectedWordIds, wordId],
      };
    });
  }

  select_all_words(): void {
    this.setState((prev) => {
      const page = prev.pages[prev.activePageIndex];
      if (!page) return prev;
      return {
        ...prev,
        selectedWordIds: page.words.map((w) => w.id),
      };
    });
  }

  clear_word_selection(): void {
    this.setState((prev) => ({ ...prev, selectedWordIds: [] }));
  }

  transfer_selection_to_editor(source: InputSource = 'mouse'): void {
    this.setState((prev) => {
      const page = prev.pages[prev.activePageIndex];
      if (!page) return prev;

      const selectedText =
        prev.selectedWordIds.length > 0
          ? page.words
              .filter((w) => prev.selectedWordIds.includes(w.id))
              .map((w) => w.text)
              .join(' ')
          : page.text;

      if (!selectedText.trim()) return prev;

      const separator = prev.editorText.trim().length > 0 ? '\n' : '';
      return {
        ...prev,
        editorText: prev.editorText + separator + selectedText.trim(),
        objects: {
          ...prev.objects,
          editor: { ...prev.objects.editor, visible: true, minimized: false },
        },
        lastActionLabel: `Transferred text to editor (${source})`,
      };
    });
  }

  update_ocr_status(patch: Partial<OcrStatus>): void {
    this.setState((prev) => ({
      ...prev,
      ocr: { ...prev.ocr, ...patch },
    }));
  }

  resetForTests(): void {
    this.state = createInitialWorkspaceState();
    this.scanHandler = null;
    this.listeners.clear();
  }
}

export const interactionManager = new InteractionManager();
