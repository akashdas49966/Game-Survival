import React from 'react';
import { WeaponRuntimeState } from '../game/types';
import { UI_COLORS } from '../game/visualPalette';
import { WEAPON_CATALOG, WEAPON_WHEEL_ORDER } from '../game/weapons';

interface WeaponWheelProps {
  equippedId: string;
  weapons: Record<string, WeaponRuntimeState>;
  onSelect: (weaponId: string) => void;
  onClose: () => void;
}

export const WeaponWheel: React.FC<WeaponWheelProps> = ({
  equippedId,
  weapons,
  onSelect,
  onClose,
}) => {
  const count = WEAPON_WHEEL_ORDER.length;
  const radius = 155;
  const activeDef = WEAPON_CATALOG[equippedId];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(16, 27, 42, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: 420, height: 420 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Center Info Hub */}
        <div
          className="w-44 h-44 rounded-full border-2 flex flex-col items-center justify-center text-center px-5 py-3"
          style={{
            backgroundColor: UI_COLORS.mainBg,
            borderColor: UI_COLORS.selectedMenu,
          }}
        >
          <span className="text-[10px] uppercase tracking-widest" style={{ color: UI_COLORS.secondaryText }}>
            {activeDef?.category ?? 'Armory'}
          </span>
          <span className="text-base font-display uppercase tracking-wide mt-0.5" style={{ color: UI_COLORS.primaryText }}>
            {activeDef?.name}
          </span>
          <span className="text-[11px] mt-1 leading-snug max-w-[130px]" style={{ color: UI_COLORS.selectedMenu }}>
            {activeDef?.role}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="mt-2.5 px-3 py-1 text-[11px] uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: UI_COLORS.secondaryBg,
              color: UI_COLORS.primaryText,
            }}
          >
            Close [Tab]
          </button>
        </div>

        {/* Radial Slots */}
        {WEAPON_WHEEL_ORDER.map((id, idx) => {
          const def = WEAPON_CATALOG[id];
          const rt = weapons[id];
          const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const isSelected = id === equippedId;

          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelect(id);
                onClose();
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-28 px-2.5 py-2 border text-center transition-colors cursor-pointer"
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
                backgroundColor: isSelected ? UI_COLORS.selectedMenu : UI_COLORS.secondaryBg,
                borderColor: isSelected ? UI_COLORS.primaryText : 'rgba(168,176,184,0.3)',
                color: isSelected ? UI_COLORS.mainBg : UI_COLORS.primaryText,
              }}
            >
              <div className="text-[10px] uppercase tracking-wider opacity-75">{def.category}</div>
              <div className="text-xs font-semibold truncate">{def.name}</div>
              {def.magCapacity > 0 && rt && (
                <div className="text-[10px] font-mono-num mt-0.5">
                  {rt.magAmmo}/{rt.reserveAmmo}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
