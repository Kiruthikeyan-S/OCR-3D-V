import React from 'react';
import { ScanLine, Download, FileJson, Activity } from 'lucide-react';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

interface OcrStatusPanelProps {
  cameraActive: boolean;
}

export const OcrStatusPanel: React.FC<OcrStatusPanelProps> = ({
  cameraActive,
}) => {
  const ocr = useWorkspaceStore((s) => s.ocr);
  const pages = useWorkspaceStore((s) => s.pages);
  const activePageIndex = useWorkspaceStore((s) => s.activePageIndex);
  const activePage = pages[activePageIndex] ?? null;

  return (
    <section className="ocr-panel" aria-label="OCR Status">
      <div className="ocr-panel__header">
        <div className="ocr-panel__title">
          <Activity size={14} />
          <span>Document Scanner</span>
        </div>
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={ocr.liveMode}
            disabled={!cameraActive}
            onChange={(e) =>
              interactionManager.update_ocr_status({ liveMode: e.target.checked })
            }
          />
          <span>Live</span>
        </label>
      </div>

      <button
        type="button"
        className="btn btn--primary btn--full"
        disabled={!cameraActive || ocr.isProcessing}
        data-gesture-clickable="true"
        onClick={() => interactionManager.scan_document('mouse')}
      >
        <ScanLine size={15} />
        <span>{ocr.isProcessing ? `Scanning (${ocr.progress}%)` : 'Scan Document'}</span>
      </button>

      {ocr.isProcessing && (
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${Math.max(8, ocr.progress)}%` }}
          />
        </div>
      )}

      {ocr.lastError && <p className="ocr-panel__error">{ocr.lastError}</p>}

      <div className="ocr-panel__stats">
        <div>
          <span className="stat-label">Pages</span>
          <span className="stat-value">{pages.length}</span>
        </div>
        <div>
          <span className="stat-label">Confidence</span>
          <span className="stat-value">
            {activePage ? `${activePage.confidence}%` : '—'}
          </span>
        </div>
        <div>
          <span className="stat-label">Doc Frame</span>
          <span className="stat-value">
            {ocr.documentDetected ? 'Detected' : 'Full'}
          </span>
        </div>
      </div>

      <div className="ocr-panel__exports">
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => interactionManager.save_document('txt', 'mouse')}
        >
          <Download size={13} />
          <span>Export TXT</span>
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          onClick={() => interactionManager.save_document('json', 'mouse')}
        >
          <FileJson size={13} />
          <span>Export JSON</span>
        </button>
      </div>
    </section>
  );
};
