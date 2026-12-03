import React, { useEffect } from 'react';
import { SaveSlotMeta } from '../game/saveSystem';
import { GraphicsProfile } from '../game/types';
import { UI_COLORS } from '../game/visualPalette';

interface TitleScreenProps {
  onStartNew: () => void;
  onContinue: () => void;
  continueMeta: SaveSlotMeta | null;
  graphics: GraphicsProfile;
  onChangeGraphics: (g: GraphicsProfile) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartNew,
  onContinue,
  continueMeta,
  graphics,
  onChangeGraphics,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (continueMeta?.exists && !continueMeta.corrupted) {
          onContinue();
        } else {
          onStartNew();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [continueMeta, onContinue, onStartNew]);

  const profiles: GraphicsProfile[] = ['Low', 'Medium', 'High', 'Ultra'];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,27,42,0.92) 0%, rgba(17,24,32,0.72) 42%, rgba(17,24,32,0.12) 100%)',
      }}
    >
      {/* Top minimal crest */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
            <polygon
              points="18,2 33,10 33,26 18,34 3,26 3,10"
              fill="#111820"
              stroke="#D6A64B"
              strokeWidth="2"
            />
            <path d="M11 24 L18 10 L25 24 M14 20 H22" stroke="#F1F1E8" strokeWidth="2.2" fill="none" />
          </svg>
          <span
            className="text-xs tracking-[0.25em] uppercase font-medium"
            style={{ color: UI_COLORS.secondaryText }}
          >
            Aetheria · Chapter 1 Vertical Slice
          </span>
        </div>
      </div>

      {/* Main Left-Third Lockup over Calm Negative Space */}
      <div className="max-w-md pointer-events-auto space-y-6 my-auto">
        <div className="space-y-3">
          <svg
            viewBox="0 0 420 96"
            className="w-full max-w-[380px] h-auto"
            role="img"
            aria-label="LAST FRONTIER"
          >
            <text
              x="0"
              y="52"
              fill="#F1F1E8"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="56"
              letterSpacing="3"
            >
              LAST FRONTIER
            </text>
            <rect x="0" y="64" width="104" height="3" fill="#D6A64B" />
            <text
              x="118"
              y="72"
              fill="#D6A64B"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              fontSize="14"
              letterSpacing="4"
            >
              BLOOD OF THE EMPIRE
            </text>
          </svg>

          <p className="text-sm leading-relaxed max-w-sm" style={{ color: UI_COLORS.secondaryText }}>
            Step into Green Valley as Alexander Reed. Explore Aetheria, survive the wilderness,
            drive, craft, and confront the New Haven syndicate.
          </p>
        </div>

        {/* Primary Actions (<= 3 actions) */}
        <div className="flex flex-col gap-3 max-w-xs">
          {continueMeta?.exists && !continueMeta.corrupted && (
            <button
              type="button"
              data-start="true"
              onClick={onContinue}
              className="px-6 py-3.5 text-left font-semibold tracking-wide transition-colors border focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
              style={{
                backgroundColor: UI_COLORS.selectedMenu,
                color: UI_COLORS.mainBg,
                borderColor: UI_COLORS.selectedMenu,
              }}
            >
              <div className="text-base font-display uppercase tracking-wider">
                Continue Journey
              </div>
              <div className="text-xs opacity-80 font-mono-num">
                Day {continueMeta.day} · ${continueMeta.cash.toLocaleString()}
              </div>
            </button>
          )}

          <button
            type="button"
            data-start={!(continueMeta?.exists && !continueMeta.corrupted) ? 'true' : undefined}
            onClick={onStartNew}
            className="px-6 py-3.5 text-left font-semibold tracking-wide transition-colors border cursor-pointer"
            style={{
              backgroundColor:
                continueMeta?.exists && !continueMeta.corrupted
                  ? UI_COLORS.secondaryBg
                  : UI_COLORS.selectedMenu,
              color:
                continueMeta?.exists && !continueMeta.corrupted
                  ? UI_COLORS.primaryText
                  : UI_COLORS.mainBg,
              borderColor: 'rgba(214,166,75,0.45)',
            }}
          >
            <span className="text-base font-display uppercase tracking-wider">
              {continueMeta?.exists && !continueMeta.corrupted ? 'New Game' : 'Enter Aetheria'}
            </span>
          </button>

          {/* Graphics Quality Preset Selector */}
          <div className="pt-2 space-y-1.5">
            <div className="text-xs uppercase tracking-wider" style={{ color: UI_COLORS.secondaryText }}>
              Graphics Preset
            </div>
            <div
              className="grid grid-cols-4 gap-1 p-1 border"
              style={{
                backgroundColor: UI_COLORS.mainBg,
                borderColor: 'rgba(168,176,184,0.2)',
              }}
            >
              {profiles.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChangeGraphics(p)}
                  className="py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: graphics === p ? UI_COLORS.secondaryBg : 'transparent',
                    color: graphics === p ? UI_COLORS.selectedMenu : UI_COLORS.secondaryText,
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Single flat control hint line */}
      <div
        className="text-xs tracking-wide font-mono-num hud-text-shadow"
        style={{ color: UI_COLORS.secondaryText }}
      >
        WASD Move · Mouse Look · F / Click Fire · E Interact / Drive · Tab Weapon Wheel · M Map · P Phone · Esc Pause
      </div>
    </div>
  );
};
