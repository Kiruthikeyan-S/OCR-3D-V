import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ArrowRightCircle,
  ScanText,
  CheckSquare,
} from 'lucide-react';
import { Draggable3DFrame } from './Draggable3DFrame';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

export const Paper3D: React.FC = () => {
  const pages = useWorkspaceStore((s) => s.pages);
  const activePageIndex = useWorkspaceStore((s) => s.activePageIndex);
  const selectedWordIds = useWorkspaceStore((s) => s.selectedWordIds);
  const minimized = useWorkspaceStore((s) => s.objects.paper.minimized);
  const [showOverlayBoxes, setShowOverlayBoxes] = useState(true);
  const [copied, setCopied] = useState(false);

  const activePage = pages[activePageIndex] ?? null;

  const handleCopy = async () => {
    if (!activePage) return;
    const textToCopy =
      selectedWordIds.length > 0
        ? activePage.words
            .filter((w) => selectedWordIds.includes(w.id))
            .map((w) => w.text)
            .join(' ')
        : activePage.text;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <Draggable3DFrame
      id="paper"
      title={
        activePage
          ? `3D Paper · Page ${activePageIndex + 1}/${pages.length}`
          : '3D Paper'
      }
      width={2.6}
      height={3.2}
      headerActions={
        activePage ? (
          <button
            type="button"
            className="icon-btn"
            title="Toggle Bounding Boxes"
            onClick={() => setShowOverlayBoxes((v) => !v)}
          >
            <CheckSquare size={13} />
          </button>
        ) : null
      }
    >
      {!minimized && (
        <div className="paper-content">
          {!activePage ? (
            <div className="paper-empty">
              <ScanText size={32} className="paper-empty__icon" />
              <p className="paper-empty__title">No Scanned Document Yet</p>
              <p className="paper-empty__desc">
                Hold printed text in front of your webcam and click Scan Document.
              </p>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                data-gesture-clickable="true"
                onClick={() => interactionManager.scan_document('mouse')}
              >
                Scan Document
              </button>
            </div>
          ) : (
            <>
              <div className="paper-meta">
                <span>Confidence: {activePage.confidence}%</span>
                <span>Words: {activePage.words.length}</span>
                <span>Selected: {selectedWordIds.length}</span>
              </div>

              {/* 1:1 coordinate-mapped document view with selectable OCR bounding boxes */}
              {activePage.previewDataUrl && (
                <div className="paper-preview-wrap">
                  <img
                    src={activePage.previewDataUrl}
                    alt={`Scanned page ${activePage.pageNumber}`}
                    className="paper-preview-img"
                  />
                  {showOverlayBoxes &&
                    activePage.imageWidth > 0 &&
                    activePage.imageHeight > 0 && (
                      <div className="paper-bbox-layer">
                        {activePage.words.map((word) => {
                          const left =
                            (word.bbox.x0 / activePage.imageWidth) * 100;
                          const top =
                            (word.bbox.y0 / activePage.imageHeight) * 100;
                          const width =
                            ((word.bbox.x1 - word.bbox.x0) /
                              activePage.imageWidth) *
                            100;
                          const height =
                            ((word.bbox.y1 - word.bbox.y0) /
                              activePage.imageHeight) *
                            100;
                          const isSelected = selectedWordIds.includes(word.id);

                          return (
                            <button
                              key={word.id}
                              type="button"
                              className={`paper-bbox ${
                                isSelected ? 'paper-bbox--selected' : ''
                              }`}
                              style={{
                                left: `${left}%`,
                                top: `${top}%`,
                                width: `${Math.max(1.5, width)}%`,
                                height: `${Math.max(2.5, height)}%`,
                              }}
                              title={`${word.text} (${word.confidence}%)`}
                              onClick={() =>
                                interactionManager.toggle_word_selection(word.id)
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                </div>
              )}

              {/* Extracted text with clickable word chips */}
              <div className="paper-text-box" aria-label="Extracted OCR text">
                {activePage.words.length > 0 ? (
                  <div className="paper-words">
                    {activePage.words.map((word) => {
                      const isSelected = selectedWordIds.includes(word.id);
                      return (
                        <button
                          key={word.id}
                          type="button"
                          className={`word-chip ${
                            isSelected ? 'word-chip--selected' : ''
                          }`}
                          onClick={() =>
                            interactionManager.toggle_word_selection(word.id)
                          }
                        >
                          {word.text}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="paper-plain-text">
                    {activePage.text || 'No readable text detected in this frame.'}
                  </p>
                )}
              </div>

              <div className="paper-footer">
                <div className="paper-pager">
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    disabled={activePageIndex <= 0}
                    onClick={() => interactionManager.prev_page()}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span>
                    {activePageIndex + 1} / {pages.length}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    disabled={activePageIndex >= pages.length - 1}
                    onClick={() => interactionManager.next_page()}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="paper-footer__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    onClick={handleCopy}
                  >
                    <Copy size={13} />
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--xs"
                    data-gesture-clickable="true"
                    onClick={() =>
                      interactionManager.transfer_selection_to_editor('mouse')
                    }
                  >
                    <ArrowRightCircle size={13} />
                    <span>To Editor</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </Draggable3DFrame>
  );
};
