import React from 'react';
import type { GestureState } from '../types/workspace';

interface GestureOverlayProps {
  gesture: GestureState;
}

export const GestureOverlay: React.FC<GestureOverlayProps> = ({ gesture }) => {
  if (!gesture.enabled || !gesture.pointerNdc) {
    return null;
  }

  const leftPct = ((gesture.pointerNdc.x + 1) / 2) * 100;
  const topPct = ((1 - gesture.pointerNdc.y) / 2) * 100;
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - gesture.dwellProgress);

  const label =
    gesture.dwellProgress > 0.05
      ? `hold ${((1 - gesture.dwellProgress) * 3).toFixed(1)}s`
      : gesture.phase === 'two_finger_zoom'
        ? '2-finger zoom'
        : gesture.phase;

  return (
    <div className="gesture-overlay" aria-hidden="true">
      <div
        className={`gesture-cursor ${
          gesture.isPinching ? 'gesture-cursor--pinch' : ''
        } ${
          gesture.phase === 'two_hand_zoom' ||
          gesture.phase === 'two_finger_zoom'
            ? 'gesture-cursor--zoom'
            : ''
        }`}
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
        }}
      >
        {gesture.dwellProgress > 0.02 && (
          <svg
            className="gesture-cursor__progress"
            width="38"
            height="38"
            viewBox="0 0 38 38"
          >
            <circle
              cx="19"
              cy="19"
              r={radius}
              fill="none"
              stroke="#2563eb"
              strokeWidth="3"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform="rotate(-90 19 19)"
            />
          </svg>
        )}
        <span className="gesture-cursor__ring" />
        <span className="gesture-cursor__dot" />
        <span className="gesture-cursor__label">{label}</span>
      </div>
    </div>
  );
};
