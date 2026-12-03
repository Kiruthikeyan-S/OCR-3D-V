import React from 'react';
import { Draggable3DFrame } from './Draggable3DFrame';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

interface KeyDef {
  code: string;
  label: string;
  shiftLabel?: string;
  wide?: number;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { code: '1', label: '1', shiftLabel: '!' },
    { code: '2', label: '2', shiftLabel: '@' },
    { code: '3', label: '3', shiftLabel: '#' },
    { code: '4', label: '4', shiftLabel: '$' },
    { code: '5', label: '5', shiftLabel: '%' },
    { code: '6', label: '6', shiftLabel: '^' },
    { code: '7', label: '7', shiftLabel: '&' },
    { code: '8', label: '8', shiftLabel: '*' },
    { code: '9', label: '9', shiftLabel: '(' },
    { code: '0', label: '0', shiftLabel: ')' },
    { code: '-', label: '-', shiftLabel: '_' },
    { code: '=', label: '=', shiftLabel: '+' },
    { code: 'BACKSPACE', label: '⌫', wide: 1.6 },
  ],
  [
    { code: 'TAB', label: 'Tab', wide: 1.4 },
    { code: 'q', label: 'q' },
    { code: 'w', label: 'w' },
    { code: 'e', label: 'e' },
    { code: 'r', label: 'r' },
    { code: 't', label: 't' },
    { code: 'y', label: 'y' },
    { code: 'u', label: 'u' },
    { code: 'i', label: 'i' },
    { code: 'o', label: 'o' },
    { code: 'p', label: 'p' },
    { code: '[', label: '[', shiftLabel: '{' },
    { code: ']', label: ']', shiftLabel: '}' },
  ],
  [
    { code: 'CAPS', label: 'Caps', wide: 1.6 },
    { code: 'a', label: 'a' },
    { code: 's', label: 's' },
    { code: 'd', label: 'd' },
    { code: 'f', label: 'f' },
    { code: 'g', label: 'g' },
    { code: 'h', label: 'h' },
    { code: 'j', label: 'j' },
    { code: 'k', label: 'k' },
    { code: 'l', label: 'l' },
    { code: ';', label: ';', shiftLabel: ':' },
    { code: "'", label: "'", shiftLabel: '"' },
    { code: 'ENTER', label: 'Enter', wide: 1.7 },
  ],
  [
    { code: 'SHIFT', label: 'Shift', wide: 1.9 },
    { code: 'z', label: 'z' },
    { code: 'x', label: 'x' },
    { code: 'c', label: 'c' },
    { code: 'v', label: 'v' },
    { code: 'b', label: 'b' },
    { code: 'n', label: 'n' },
    { code: 'm', label: 'm' },
    { code: ',', label: ',', shiftLabel: '<' },
    { code: '.', label: '.', shiftLabel: '>' },
    { code: '/', label: '/', shiftLabel: '?' },
  ],
  [{ code: 'SPACE', label: 'Space', wide: 6.5 }],
];

export const VirtualKeyboard3D: React.FC = () => {
  const shiftActive = useWorkspaceStore((s) => s.shiftActive);
  const capsLock = useWorkspaceStore((s) => s.capsLock);
  const minimized = useWorkspaceStore((s) => s.objects.keyboard.minimized);

  return (
    <Draggable3DFrame
      id="keyboard"
      title="3D Virtual Keyboard"
      width={3.8}
      height={1.65}
    >
      {!minimized && (
        <div className="kbd-grid" role="group" aria-label="3D Virtual Keyboard">
          {KEY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="kbd-row">
              {row.map((k) => {
                const isLetter = /^[a-z]$/.test(k.code);
                const upper = isLetter ? shiftActive !== capsLock : shiftActive;
                const display = isLetter
                  ? upper
                    ? k.label.toUpperCase()
                    : k.label
                  : shiftActive && k.shiftLabel
                    ? k.shiftLabel
                    : k.label;

                const isActiveToggle =
                  (k.code === 'SHIFT' && shiftActive) ||
                  (k.code === 'CAPS' && capsLock);

                return (
                  <button
                    key={k.code}
                    type="button"
                    data-gesture-clickable="true"
                    className={`kbd-key ${
                      isActiveToggle ? 'kbd-key--active' : ''
                    }`}
                    style={k.wide ? { flex: k.wide } : undefined}
                    onClick={() => interactionManager.press_key(k.code, 'mouse')}
                  >
                    {display}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </Draggable3DFrame>
  );
};
