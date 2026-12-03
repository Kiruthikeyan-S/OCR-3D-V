import React from 'react';
import { FileText, Keyboard, Edit3, RotateCcw } from 'lucide-react';
import type { ObjectId } from '../../types/workspace';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

const ITEMS: { id: ObjectId; label: string; icon: React.ReactNode }[] = [
  { id: 'paper', label: '3D Paper', icon: <FileText size={15} /> },
  { id: 'keyboard', label: 'Keyboard', icon: <Keyboard size={15} /> },
  { id: 'editor', label: 'Text Editor', icon: <Edit3 size={15} /> },
];

export const ObjectToolbar: React.FC = () => {
  const objects = useWorkspaceStore((s) => s.objects);
  const selectedObject = useWorkspaceStore((s) => s.selectedObject);

  return (
    <aside className="object-toolbar" aria-label="Workspace objects">
      {ITEMS.map((item) => {
        const obj = objects[item.id];
        const isSelected = selectedObject === item.id;
        return (
          <button
            key={item.id}
            type="button"
            data-gesture-clickable="true"
            className={`toolbar-btn ${
              obj.visible ? 'toolbar-btn--visible' : ''
            } ${isSelected ? 'toolbar-btn--selected' : ''}`}
            onClick={() => {
              if (obj.visible) {
                interactionManager.close_object(item.id, 'mouse');
              } else {
                interactionManager.open_object(item.id, 'mouse');
              }
            }}
            title={
              obj.visible
                ? `Close ${item.label}`
                : `Open ${item.label}`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}

      <div className="toolbar-divider" />

      <button
        type="button"
        className="toolbar-btn"
        data-gesture-clickable="true"
        onClick={() => interactionManager.reset_workspace('mouse')}
        title="Reset Workspace Layout"
      >
        <RotateCcw size={15} />
        <span>Reset</span>
      </button>
    </aside>
  );
};
