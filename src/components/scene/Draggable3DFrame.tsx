import React, { useRef, useState } from 'react';
import {
  Move,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Minimize2,
  Maximize2,
  X,
} from 'lucide-react';
import type { ObjectId } from '../../types/workspace';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

interface Draggable3DFrameProps {
  id: ObjectId;
  title: string;
  width: number;
  height: number;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const Draggable3DFrame: React.FC<Draggable3DFrameProps> = ({
  id,
  title,
  width,
  height,
  headerActions,
  children,
}) => {
  const transform = useWorkspaceStore((s) => s.objects[id]);
  const isSelected = useWorkspaceStore((s) => s.selectedObject === id);
  const [dragMode, setDragMode] = useState<'move' | 'rotate' | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  if (!transform.visible) return null;

  const pxWidth = Math.round(width * 150);
  const pxHeight = transform.minimized ? 44 : Math.round(height * 150);

  // Map workspace coordinates (-4..4, -2.5..2.5) to screen pixel offsets
  const offsetX = Math.round(transform.position.x * 115);
  const offsetY = Math.round(-transform.position.y * 105);
  const rotXDeg = Math.round((transform.rotation.x * 180) / Math.PI);
  const rotYDeg = Math.round((transform.rotation.y * 180) / Math.PI);

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    interactionManager.select_object(id, 'mouse');
    setDragMode(e.shiftKey ? 'rotate' : 'move');
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragMode || !lastPointerRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    if (dragMode === 'rotate') {
      interactionManager.rotate_object(
        id,
        { y: dx * 0.008, x: dy * 0.006 },
        'mouse'
      );
    } else {
      interactionManager.move_object(
        id,
        { x: dx / 115, y: -dy / 105 },
        'delta',
        'mouse'
      );
    }
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragMode) {
      e.stopPropagation();
      setDragMode(null);
      lastPointerRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    interactionManager.zoom_object(id, delta, 'delta', 'mouse');
  };

  return (
    <div
      data-object-id={id}
      className={`spatial-panel ${
        isSelected ? 'spatial-panel--selected' : ''
      }`}
      style={{
        width: `${pxWidth}px`,
        height: `${pxHeight}px`,
        transform: `translate(-50%, -50%) perspective(1200px) translate3d(${offsetX}px, ${offsetY}px, 0px) rotateX(${rotXDeg}deg) rotateY(${rotYDeg}deg) scale(${transform.scale})`,
      }}
      onPointerDown={() => interactionManager.select_object(id, 'mouse')}
      onWheel={handleWheel}
    >
      <div
        className="spatial-panel__header"
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
      >
        <div className="spatial-panel__title-group">
          <Move size={13} className="spatial-panel__drag-icon" />
          <span className="spatial-panel__title">{title}</span>
        </div>

        <div className="spatial-panel__actions">
          {headerActions}
          <button
            type="button"
            className="icon-btn"
            title="Rotate +15°"
            data-gesture-clickable="true"
            onClick={() =>
              interactionManager.rotate_object(id, { y: 0.26 }, 'mouse')
            }
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Zoom In"
            data-gesture-clickable="true"
            onClick={() =>
              interactionManager.zoom_object(id, 0.12, 'delta', 'mouse')
            }
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Zoom Out"
            data-gesture-clickable="true"
            onClick={() =>
              interactionManager.zoom_object(id, -0.12, 'delta', 'mouse')
            }
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title={transform.minimized ? 'Expand' : 'Minimize'}
            data-gesture-clickable="true"
            onClick={() =>
              interactionManager.toggle_minimize_object(id, 'mouse')
            }
          >
            {transform.minimized ? (
              <Maximize2 size={13} />
            ) : (
              <Minimize2 size={13} />
            )}
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            title="Close"
            data-gesture-clickable="true"
            onClick={() => interactionManager.close_object(id, 'mouse')}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {!transform.minimized && (
        <div className="spatial-panel__body">{children}</div>
      )}
    </div>
  );
};
