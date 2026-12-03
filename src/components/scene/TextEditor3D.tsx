import React, { useState } from 'react';
import { Copy, ClipboardPaste, Volume2, VolumeX, Save, Trash2 } from 'lucide-react';
import { Draggable3DFrame } from './Draggable3DFrame';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

export const TextEditor3D: React.FC = () => {
  const editorText = useWorkspaceStore((s) => s.editorText);
  const isReadingAloud = useWorkspaceStore((s) => s.isReadingAloud);
  const minimized = useWorkspaceStore((s) => s.objects.editor.minimized);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!editorText) return;
    try {
      await navigator.clipboard.writeText(editorText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        interactionManager.set_editor_text(
          editorText ? `${editorText}${clip}` : clip
        );
      }
    } catch {
      // Ignore clipboard permission denial
    }
  };

  return (
    <Draggable3DFrame
      id="editor"
      title="3D Text Editor"
      width={2.6}
      height={3.2}
    >
      {!minimized && (
        <div className="editor-content">
          <div className="editor-toolbar">
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={handleCopy}
              title="Copy"
            >
              <Copy size={13} />
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={handlePaste}
              title="Paste"
            >
              <ClipboardPaste size={13} />
              <span>Paste</span>
            </button>
            <button
              type="button"
              className={`btn btn--xs ${
                isReadingAloud ? 'btn--primary' : 'btn--ghost'
              }`}
              data-gesture-clickable="true"
              onClick={() => interactionManager.read_text('mouse')}
              title="Read Aloud"
            >
              {isReadingAloud ? <VolumeX size={13} /> : <Volume2 size={13} />}
              <span>{isReadingAloud ? 'Stop' : 'Read'}</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              data-gesture-clickable="true"
              onClick={() => interactionManager.save_document('txt', 'mouse')}
              title="Save TXT"
            >
              <Save size={13} />
              <span>Save</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={() => interactionManager.set_editor_text('')}
              title="Clear Editor"
            >
              <Trash2 size={13} />
            </button>
          </div>

          <textarea
            className="editor-textarea"
            value={editorText}
            onChange={(e) => interactionManager.set_editor_text(e.target.value)}
            placeholder="Type using your physical keyboard, the 3D Virtual Keyboard, or send scanned text from the 3D Paper..."
            aria-label="3D Text Editor"
          />

          <div className="editor-footer">
            <span>{editorText.length} chars</span>
            <span>
              {editorText.trim()
                ? editorText.trim().split(/\s+/).length
                : 0}{' '}
              words
            </span>
          </div>
        </div>
      )}
    </Draggable3DFrame>
  );
};
