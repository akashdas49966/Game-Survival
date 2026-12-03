import React, { useRef, useState } from 'react';
import { UI_COLORS } from '../game/visualPalette';

interface TouchControlsProps {
  inVehicle: boolean;
  hasContext: boolean;
  contextLabel?: string;
  onInput: (moveX: number, moveY: number, lookDx: number, lookDy: number, firing: boolean) => void;
  onJump: () => void;
  onInteract: () => void;
  onReload: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  inVehicle,
  hasContext,
  contextLabel,
  onInput,
  onJump,
  onInteract,
  onReload,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const moveOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);
  const vecRef = useRef({ x: 0, y: 0, firing: false });

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Left Virtual Joystick */}
      <div
        className="fixed bottom-44 left-6 w-28 h-28 rounded-full border-2 pointer-events-auto touch-none flex items-center justify-center"
        style={{
          backgroundColor: 'rgba(17, 24, 32, 0.45)',
          borderColor: 'rgba(241, 241, 232, 0.3)',
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const rect = e.currentTarget.getBoundingClientRect();
          moveOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        }}
        onPointerMove={(e) => {
          if (!moveOrigin.current) return;
          const dx = e.clientX - moveOrigin.current.x;
          const dy = e.clientY - moveOrigin.current.y;
          const maxR = 42;
          const dist = Math.hypot(dx, dy);
          const clamped = dist > maxR ? maxR / dist : 1;
          const kx = dx * clamped;
          const ky = dy * clamped;
          setKnob({ x: kx, y: ky });
          vecRef.current.x = kx / maxR;
          vecRef.current.y = ky / maxR;
          onInput(vecRef.current.x, vecRef.current.y, 0, 0, vecRef.current.firing);
        }}
        onPointerUp={() => {
          moveOrigin.current = null;
          setKnob({ x: 0, y: 0 });
          vecRef.current.x = 0;
          vecRef.current.y = 0;
          onInput(0, 0, 0, 0, vecRef.current.firing);
        }}
      >
        <div
          className="w-10 h-10 rounded-full"
          style={{
            backgroundColor: UI_COLORS.selectedMenu,
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Camera Look Zone */}
      <div
        className="fixed top-20 right-0 bottom-32 w-1/2 pointer-events-auto touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          lookLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!lookLast.current) return;
          const dx = e.clientX - lookLast.current.x;
          const dy = e.clientY - lookLast.current.y;
          lookLast.current = { x: e.clientX, y: e.clientY };
          onInput(vecRef.current.x, vecRef.current.y, dx, dy, vecRef.current.firing);
        }}
        onPointerUp={() => {
          lookLast.current = null;
        }}
      />

      {/* Right Action Buttons */}
      <div className="fixed bottom-44 right-6 flex flex-col items-end gap-2.5 pointer-events-auto">
        {hasContext && (
          <button
            type="button"
            onClick={onInteract}
            className="px-4 py-2.5 text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: UI_COLORS.selectedMenu,
              color: UI_COLORS.mainBg,
              borderColor: UI_COLORS.primaryText,
            }}
          >
            {contextLabel ?? 'Interact'}
          </button>
        )}

        {!inVehicle && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onReload}
              className="w-12 h-12 rounded-full border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'rgba(17,24,32,0.8)',
                borderColor: 'rgba(241,241,232,0.35)',
                color: UI_COLORS.primaryText,
              }}
            >
              Reload
            </button>
            <button
              type="button"
              onClick={onJump}
              className="w-12 h-12 rounded-full border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'rgba(17,24,32,0.8)',
                borderColor: 'rgba(241,241,232,0.35)',
                color: UI_COLORS.primaryText,
              }}
            >
              Jump
            </button>
            <button
              type="button"
              onPointerDown={() => {
                vecRef.current.firing = true;
                onInput(vecRef.current.x, vecRef.current.y, 0, 0, true);
              }}
              onPointerUp={() => {
                vecRef.current.firing = false;
                onInput(vecRef.current.x, vecRef.current.y, 0, 0, false);
              }}
              className="w-16 h-16 rounded-full border-2 text-xs font-bold uppercase cursor-pointer"
              style={{
                backgroundColor: 'rgba(157, 48, 54, 0.85)',
                borderColor: UI_COLORS.primaryText,
                color: UI_COLORS.primaryText,
              }}
            >
              Fire
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
