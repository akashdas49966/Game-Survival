import React, { useEffect, useRef } from 'react';
import { HudSnapshot } from '../game/types';
import { UI_COLORS } from '../game/visualPalette';
import { AETHERIA_POIS, riverCenterXAt } from '../game/worldData';

interface GameplayHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  onOpenPause: (tab?: 'map' | 'game' | 'missions' | 'character' | 'inventory' | 'vehicles' | 'settings') => void;
  onOpenPhone: () => void;
  onOpenWheel: () => void;
  onToggleMute: () => void;
  onTriggerContext: () => void;
  onAdvanceDialogue: () => void;
}

export const GameplayHUD: React.FC<GameplayHUDProps> = ({
  hud,
  muted,
  onOpenPause,
  onOpenPhone,
  onOpenWheel,
  onToggleMute,
  onTriggerContext,
  onAdvanceDialogue,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 1.1; // pixels per world meter

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // Terrain base (#111820 Deep Navy / Slate base)
    ctx.fillStyle = '#18242c';
    ctx.fillRect(0, 0, w, h);

    // Wild Forest tint east of river
    const riverScreenX = cx + (22 - hud.playerX) * scale;
    ctx.fillStyle = '#1d3225';
    ctx.fillRect(riverScreenX, 0, w - riverScreenX, h);

    // River ribbon
    ctx.strokeStyle = '#387696';
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    for (let dz = -75; dz <= 75; dz += 5) {
      const wz = hud.playerZ + dz;
      const wx = riverCenterXAt(wz);
      const sx = cx + (wx - hud.playerX) * scale;
      const sy = cy + (wz - hud.playerZ) * scale;
      if (dz === -75) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Roads
    ctx.strokeStyle = '#47505a';
    ctx.lineWidth = 5.5 * scale;
    ctx.beginPath();
    // E-W Road (z=0)
    const ewY = cy + (0 - hud.playerZ) * scale;
    ctx.moveTo(cx + (-70 - hud.playerX) * scale, ewY);
    ctx.lineTo(cx + (75 - hud.playerX) * scale, ewY);
    // N-S Road (x=-18)
    const nsX = cx + (-18 - hud.playerX) * scale;
    ctx.moveTo(nsX, cy + (-90 - hud.playerZ) * scale);
    ctx.lineTo(nsX, cy + (60 - hud.playerZ) * scale);
    ctx.stroke();

    // GPS Route line to active objective or custom waypoint
    const targetPos =
      hud.customWaypoint ??
      hud.activeObjectives.find((o) => !o.completed && o.targetPos)?.targetPos ??
      null;
    if (targetPos) {
      ctx.strokeStyle = UI_COLORS.selectedMenu;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (targetPos.x - hud.playerX) * scale, cy + (targetPos.z - hud.playerZ) * scale);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target marker dot
      const tx = cx + (targetPos.x - hud.playerX) * scale;
      const ty = cy + (targetPos.z - hud.playerZ) * scale;
      ctx.fillStyle = UI_COLORS.selectedMenu;
      ctx.beginPath();
      ctx.arc(tx, ty, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // POIs
    for (const poi of AETHERIA_POIS) {
      if (!hud.discoveredPois.includes(poi.id)) continue;
      const px = cx + (poi.x - hud.playerX) * scale;
      const py = cy + (poi.z - hud.playerZ) * scale;
      ctx.fillStyle =
        poi.type === 'bank'
          ? UI_COLORS.danger
          : poi.type === 'safehouse'
            ? UI_COLORS.missionComplete
            : '#E9EDF0';
      ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
    }

    // Vehicle marker
    if (!hud.inVehicle) {
      const vx = cx + (hud.vehiclePos.x - hud.playerX) * scale;
      const vy = cy + (hud.vehiclePos.z - hud.playerZ) * scale;
      ctx.fillStyle = UI_COLORS.armor;
      ctx.beginPath();
      ctx.arc(vx, vy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player center arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-hud.playerHeading);
    ctx.fillStyle = '#F1F1E8';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-4.5, -5);
    ctx.lineTo(0, -2.5);
    ctx.lineTo(4.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }, [hud]);

  const wantedStars = Array.from({ length: 5 }, (_, i) => i < hud.wantedLevel);
  const s = hud.survival;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Low Health Peripheral Vignette */}
      {s.health < 30 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(157, 48, 54, 0.72)',
          }}
        />
      )}

      {/* Center Reticle (only on foot) */}
      {!hud.inVehicle && !hud.dialogue && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <svg width="22" height="22" viewBox="0 0 22 22">
            <circle cx="11" cy="11" r="1.6" fill="#F1F1E8" />
            <line x1="11" y1="3" x2="11" y2="7" stroke="#F1F1E8" strokeWidth="1.2" strokeOpacity="0.65" />
            <line x1="11" y1="15" x2="11" y2="19" stroke="#F1F1E8" strokeWidth="1.2" strokeOpacity="0.65" />
            <line x1="3" y1="11" x2="7" y2="11" stroke="#F1F1E8" strokeWidth="1.2" strokeOpacity="0.65" />
            <line x1="15" y1="11" x2="19" y2="11" stroke="#F1F1E8" strokeWidth="1.2" strokeOpacity="0.65" />
          </svg>
        </div>
      )}

      {/* Top-Left: World Clock, Region & Active Mission Objective */}
      <div className="fixed top-4 left-4 flex flex-col gap-2.5 max-w-xs">
        <div
          className="px-3.5 py-2 border"
          style={{
            backgroundColor: 'rgba(17, 24, 32, 0.84)',
            borderColor: 'rgba(168, 176, 184, 0.22)',
          }}
        >
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold font-mono-num" style={{ color: UI_COLORS.primaryText }}>
              {hud.timeLabel}
            </span>
            <span className="text-xs font-medium" style={{ color: UI_COLORS.selectedMenu }}>
              {hud.periodLabel}
            </span>
          </div>
          <div className="text-xs flex items-center gap-1.5" style={{ color: UI_COLORS.secondaryText }}>
            <span>{hud.dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{hud.season}</span>
            <span aria-hidden="true">·</span>
            <span>{hud.weather}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{Math.round(hud.ambientTempC)}°C</span>
          </div>
          <div className="text-xs mt-0.5 font-medium" style={{ color: UI_COLORS.primaryText }}>
            {hud.region}
          </div>
        </div>

        {hud.activeMission && (
          <div
            className="px-3.5 py-2.5 border"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.84)',
              borderColor: 'rgba(214, 166, 75, 0.35)',
            }}
          >
            <div
              className="text-[11px] uppercase tracking-wider font-semibold"
              style={{ color: UI_COLORS.selectedMenu }}
            >
              {hud.activeMission.title}
            </div>
            <div className="mt-1 space-y-1">
              {hud.activeObjectives.map((obj) => (
                <div
                  key={obj.id}
                  className="text-xs flex items-center justify-between gap-2"
                  style={{
                    color: obj.completed ? UI_COLORS.missionComplete : UI_COLORS.primaryText,
                    opacity: obj.completed ? 0.72 : 1,
                  }}
                >
                  <span className={obj.completed ? 'line-through' : ''}>{obj.description}</span>
                  {obj.target && (
                    <span className="font-mono-num text-[11px]">
                      {obj.progress ?? 0}/{obj.target}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Top-Right: Money, Weapon/Ammo, Wanted Level (only when active), & Compact Utility Icons */}
      <div className="fixed top-4 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause('map');
            }}
            className="px-2.5 py-1.5 text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.86)',
              borderColor: 'rgba(168, 176, 184, 0.25)',
              color: UI_COLORS.primaryText,
            }}
            aria-label="Open World Map [M]"
          >
            Map [M]
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPhone();
            }}
            className="px-2.5 py-1.5 text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.86)',
              borderColor: 'rgba(168, 176, 184, 0.25)',
              color: UI_COLORS.primaryText,
            }}
            aria-label="Open Smartphone [P]"
          >
            Phone [P]
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenWheel();
            }}
            className="px-2.5 py-1.5 text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.86)',
              borderColor: 'rgba(168, 176, 184, 0.25)',
              color: UI_COLORS.primaryText,
            }}
            aria-label="Weapon Wheel [Tab]"
          >
            Wheel [Tab]
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="px-2.5 py-1.5 text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.86)',
              borderColor: 'rgba(168, 176, 184, 0.25)',
              color: muted ? UI_COLORS.warning : UI_COLORS.primaryText,
            }}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? 'Muted' : 'Audio'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause('game');
            }}
            className="px-2.5 py-1.5 text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.86)',
              borderColor: 'rgba(214, 166, 75, 0.45)',
              color: UI_COLORS.selectedMenu,
            }}
            aria-label="Pause Menu [Esc]"
          >
            Pause [Esc]
          </button>
        </div>

        {/* Cash & Weapon Readout */}
        <div
          className="px-3.5 py-2 border text-right"
          style={{
            backgroundColor: 'rgba(17, 24, 32, 0.84)',
            borderColor: 'rgba(168, 176, 184, 0.22)',
          }}
        >
          <div className="text-lg font-bold font-mono-num" style={{ color: UI_COLORS.money }}>
            ${hud.cash.toLocaleString()}
          </div>
          <div className="text-xs font-medium mt-0.5" style={{ color: UI_COLORS.primaryText }}>
            {hud.equippedWeapon.name}
            {hud.equippedWeapon.magCapacity > 0 && (
              <span className="ml-2 font-mono-num" style={{ color: UI_COLORS.secondaryText }}>
                {hud.isReloading
                  ? 'RELOADING'
                  : `${hud.equippedWeaponRuntime.magAmmo} / ${hud.equippedWeaponRuntime.reserveAmmo}`}
              </span>
            )}
          </div>
        </div>

        {/* Wanted Stars — ONLY visible when wantedLevel > 0 */}
        {hud.wantedLevel > 0 && (
          <div
            className="px-3 py-1.5 border flex items-center gap-1.5"
            style={{
              backgroundColor: 'rgba(157, 48, 54, 0.9)',
              borderColor: '#F1F1E8',
            }}
          >
            <span className="text-xs font-semibold tracking-wider uppercase text-stone-100">
              Wanted
            </span>
            <div className="flex items-center gap-0.5">
              {wantedStars.map((active, idx) => (
                <svg key={idx} width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <polygon
                    points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
                    fill={active ? '#F1F1E8' : 'rgba(241,241,232,0.25)'}
                  />
                </svg>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Cinematic Notification Banner */}
      {hud.notification && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 pointer-events-none">
          <div
            className="px-5 py-2.5 border text-center"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.92)',
              borderColor: UI_COLORS.selectedMenu,
            }}
          >
            <div className="text-sm font-display uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
              {hud.notification.title}
            </div>
            <div className="text-xs mt-0.5" style={{ color: UI_COLORS.primaryText }}>
              {hud.notification.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Contextual Interaction Prompt (only when near usable object) */}
      {hud.contextPrompt && !hud.dialogue && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onTriggerContext}
            className="px-4 py-2 text-xs font-semibold tracking-wide border cursor-pointer"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.9)',
              borderColor: UI_COLORS.selectedMenu,
              color: UI_COLORS.primaryText,
            }}
          >
            {hud.contextPrompt.label}
          </button>
        </div>
      )}

      {/* Dialogue Overlay */}
      {hud.dialogue && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[min(640px,92vw)] pointer-events-auto">
          <div
            className="p-5 border"
            style={{
              backgroundColor: 'rgba(17, 24, 32, 0.95)',
              borderColor: UI_COLORS.selectedMenu,
            }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
              {hud.dialogue.speaker}
            </div>
            <p className="text-sm mt-2 leading-relaxed" style={{ color: UI_COLORS.primaryText }}>
              {hud.dialogue.lines[hud.dialogue.index]}
            </p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onAdvanceDialogue}
                className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                style={{
                  backgroundColor: UI_COLORS.selectedMenu,
                  color: UI_COLORS.mainBg,
                }}
              >
                {hud.dialogue.index + 1 < hud.dialogue.lines.length ? 'Next' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Left: Compact Circular Minimap + Survival Bars */}
      <div className="fixed bottom-4 left-4 flex items-end gap-3">
        <div
          className="relative rounded-full overflow-hidden border-2 shrink-0"
          style={{
            width: 132,
            height: 132,
            borderColor: 'rgba(214, 166, 75, 0.6)',
            backgroundColor: UI_COLORS.mainBg,
          }}
        >
          <canvas ref={minimapRef} width={132} height={132} className="block w-full h-full" />
        </div>

        {/* Health, Armor, Stamina, Hunger, Thirst */}
        <div
          className="px-3 py-2.5 border w-44 space-y-1.5"
          style={{
            backgroundColor: 'rgba(17, 24, 32, 0.86)',
            borderColor: 'rgba(168, 176, 184, 0.22)',
          }}
        >
          {[
            { label: 'HP', val: s.health, color: UI_COLORS.health },
            { label: 'ARM', val: s.armor, color: UI_COLORS.armor },
            { label: 'STM', val: s.stamina, color: UI_COLORS.selectedMenu },
            { label: 'FOOD', val: s.hunger, color: UI_COLORS.missionComplete },
            { label: 'WTR', val: s.thirst, color: '#A9C9DA' },
          ].map((bar) => (
            <div key={bar.label} className="flex items-center gap-2">
              <span className="text-[10px] font-mono-num w-8" style={{ color: UI_COLORS.secondaryText }}>
                {bar.label}
              </span>
              <div className="flex-1 h-1.5 bg-black/50 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, Math.round(bar.val)))}%`,
                    backgroundColor: bar.color,
                  }}
                />
              </div>
              <span className="text-[10px] font-mono-num w-6 text-right" style={{ color: UI_COLORS.primaryText }}>
                {Math.round(bar.val)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom-Right Vehicle HUD — ONLY visible when driving */}
      {hud.inVehicle && (
        <div
          className="fixed bottom-4 right-4 px-4 py-3 border w-56"
          style={{
            backgroundColor: 'rgba(17, 24, 32, 0.88)',
            borderColor: 'rgba(168, 176, 184, 0.28)',
          }}
        >
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono-num" style={{ color: UI_COLORS.primaryText }}>
              {hud.vehicleSpeedKmh}
              <span className="text-xs font-normal ml-1" style={{ color: UI_COLORS.secondaryText }}>
                KM/H
              </span>
            </span>
            <span className="text-xs font-medium" style={{ color: UI_COLORS.selectedMenu }}>
              {hud.headlightsOn ? 'LIGHTS ON' : 'LIGHTS OFF'}
            </span>
          </div>
          <div className="mt-2 space-y-1 text-[11px] font-mono-num" style={{ color: UI_COLORS.secondaryText }}>
            <div className="flex justify-between">
              <span>Fuel</span>
              <span style={{ color: hud.vehicleFuel < 20 ? UI_COLORS.warning : UI_COLORS.primaryText }}>
                {hud.vehicleFuel}%
              </span>
            </div>
            <div className="flex justify-between">
              <span>Chassis</span>
              <span style={{ color: hud.vehicleHealth < 35 ? UI_COLORS.danger : UI_COLORS.primaryText }}>
                {hud.vehicleHealth}%
              </span>
            </div>
          </div>
          <div className="mt-2 text-[10px]" style={{ color: UI_COLORS.secondaryText }}>
            L Lights · H Horn · V Cockpit · E Exit
          </div>
        </div>
      )}
    </div>
  );
};
