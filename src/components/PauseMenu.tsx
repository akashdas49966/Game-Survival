import React, { useEffect, useRef, useState } from 'react';
import {
  canCraftRecipe,
  computeInventoryWeight,
  CRAFTING_RECIPES,
  ITEM_CATALOG,
} from '../game/crafting';
import { MISSION_CATALOG } from '../game/missions';
import {
  deleteSaveSlot,
  listSaveSlots,
  loadGameFromSlot,
  saveGameToSlot,
  SaveSlotId,
  SaveSlotMeta,
} from '../game/saveSystem';
import {
  AimMode,
  GameSettings,
  GameStateSnapshot,
  GraphicsProfile,
  HudSnapshot,
  TimePreset,
} from '../game/types';
import { UI_COLORS } from '../game/visualPalette';
import { WEAPON_CATALOG } from '../game/weapons';
import { AETHERIA_POIS, riverCenterXAt } from '../game/worldData';

export type PauseTab =
  | 'map'
  | 'missions'
  | 'character'
  | 'inventory'
  | 'vehicles'
  | 'game'
  | 'settings';

interface PauseMenuProps {
  initialTab: PauseTab;
  hud: HudSnapshot;
  snapshot: GameStateSnapshot;
  onResume: () => void;
  onRestartTitle: () => void;
  onCraft: (recipeId: string) => string;
  onPlaceStructure: (type: 'campfire' | 'shelter') => string;
  onUseItem: (itemId: string) => string;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onClearWaypoint: () => void;
  onFastTravel: (poiId: string) => boolean;
  onSelectMission: (missionId: string) => void;
  onUpdateAppearance: (patch: Partial<GameStateSnapshot['appearance']>) => void;
  onSetVehiclePaint: (hex: string) => void;
  onSetTimePreset: (preset: TimePreset) => void;
  onSleepHours: (h: number) => string;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onLoadSnapshot: (snap: GameStateSnapshot) => void;
}

const VEHICLE_PAINTS = [
  { name: 'Midnight Black', hex: '#18181b' },
  { name: 'Metallic Red', hex: '#7f1d1d' },
  { name: 'Deep Blue', hex: '#1e3a5f' },
  { name: 'Dark Emerald', hex: '#14532d' },
  { name: 'Silver Grey', hex: '#71717a' },
  { name: 'Champagne Gold', hex: '#b48a4e' },
  { name: 'Sand Beige', hex: '#c4a477' },
  { name: 'Pearl White', hex: '#e5e7eb' },
];

export const PauseMenu: React.FC<PauseMenuProps> = ({
  initialTab,
  hud,
  snapshot,
  onResume,
  onRestartTitle,
  onCraft,
  onPlaceStructure,
  onUseItem,
  onSetWaypoint,
  onClearWaypoint,
  onFastTravel,
  onSelectMission,
  onUpdateAppearance,
  onSetVehiclePaint,
  onSetTimePreset,
  onSleepHours,
  onUpdateSettings,
  onLoadSnapshot,
}) => {
  const [tab, setTab] = useState<PauseTab>(initialTab);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [slots, setSlots] = useState<SaveSlotMeta[]>(() => listSaveSlots());
  const [mapZoom, setMapZoom] = useState(1.0);
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const refreshSlots = () => setSlots(listSaveSlots());

  // Render interactive Aetheria Map
  useEffect(() => {
    if (tab !== 'map') return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 2.6 * mapZoom;

    ctx.fillStyle = '#101B2A';
    ctx.fillRect(0, 0, w, h);

    const toScreen = (wx: number, wz: number) => ({
      x: cx + wx * scale,
      y: cy + wz * scale,
    });

    // Region Zones
    // Green Valley
    ctx.fillStyle = 'rgba(99, 139, 78, 0.25)';
    ctx.fillRect(cx - 55 * scale, cy - 42 * scale, 77 * scale, 104 * scale);
    // Wild Forest
    ctx.fillStyle = 'rgba(41, 75, 54, 0.35)';
    ctx.fillRect(cx + 22 * scale, cy - 95 * scale, 76 * scale, 157 * scale);
    // Frost Foothills
    ctx.fillStyle = 'rgba(169, 201, 218, 0.24)';
    ctx.fillRect(cx - 95 * scale, cy + 62 * scale, 190 * scale, 36 * scale);
    // Industrial Frontier
    ctx.fillStyle = 'rgba(196, 164, 119, 0.24)';
    ctx.fillRect(cx - 95 * scale, cy - 42 * scale, 40 * scale, 104 * scale);
    // New Haven Outskirts
    ctx.fillStyle = 'rgba(98, 107, 117, 0.28)';
    ctx.fillRect(cx - 95 * scale, cy - 95 * scale, 117 * scale, 53 * scale);

    // River
    ctx.strokeStyle = '#387696';
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    for (let z = -95; z <= 95; z += 5) {
      const p = toScreen(riverCenterXAt(z), z);
      if (z === -95) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    // Roads
    ctx.strokeStyle = '#626B75';
    ctx.lineWidth = 4.5 * scale;
    ctx.beginPath();
    const ew1 = toScreen(-70, 0);
    const ew2 = toScreen(75, 0);
    ctx.moveTo(ew1.x, ew1.y);
    ctx.lineTo(ew2.x, ew2.y);
    const ns1 = toScreen(-18, -90);
    const ns2 = toScreen(-18, 65);
    ctx.moveTo(ns1.x, ns1.y);
    ctx.lineTo(ns2.x, ns2.y);
    ctx.stroke();

    // Fog of War overlay with discovered cutouts
    ctx.save();
    for (const poi of AETHERIA_POIS) {
      const p = toScreen(poi.x, poi.z);
      const discovered = hud.discoveredPois.includes(poi.id);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = discovered ? 'rgba(214, 166, 75, 0.22)' : 'rgba(16, 27, 42, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // GPS Route line
    const target =
      hud.customWaypoint ??
      hud.activeObjectives.find((o) => !o.completed && o.targetPos)?.targetPos ??
      null;
    if (target) {
      const p0 = toScreen(hud.playerX, hud.playerZ);
      const p1 = toScreen(target.x, target.z);
      ctx.strokeStyle = UI_COLORS.selectedMenu;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // POIs & Labels
    ctx.font = '11px Plus Jakarta Sans, sans-serif';
    for (const poi of AETHERIA_POIS) {
      const p = toScreen(poi.x, poi.z);
      const discovered = hud.discoveredPois.includes(poi.id);
      ctx.fillStyle = discovered ? UI_COLORS.selectedMenu : UI_COLORS.secondaryText;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();

      const label = discovered ? poi.name : 'Undiscovered';
      const alignRight = poi.id === 'poi_safehouse' || poi.id === 'poi_industrial';
      ctx.textAlign = alignRight ? 'right' : 'left';
      const tx = alignRight ? p.x - 8 : p.x + 8;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(17, 24, 32, 0.78)';
      ctx.fillRect(alignRight ? tx - tw - 4 : tx - 3, p.y - 8, tw + 7, 15);
      ctx.fillStyle = discovered ? UI_COLORS.primaryText : UI_COLORS.secondaryText;
      ctx.fillText(label, tx, p.y + 3);
    }
    ctx.textAlign = 'left';

    // Custom Waypoint
    if (hud.customWaypoint) {
      const wp = toScreen(hud.customWaypoint.x, hud.customWaypoint.z);
      ctx.strokeStyle = UI_COLORS.selectedMenu;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Vehicle Marker
    const vp = toScreen(hud.vehiclePos.x, hud.vehiclePos.z);
    ctx.fillStyle = UI_COLORS.armor;
    ctx.fillRect(vp.x - 4, vp.y - 4, 8, 8);

    // Player Marker
    const pp = toScreen(hud.playerX, hud.playerZ);
    ctx.fillStyle = UI_COLORS.primaryText;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = UI_COLORS.mainBg;
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [tab, mapZoom, hud]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const scale = 2.6 * mapZoom;
    const wx = Math.round((sx - canvas.width / 2) / scale);
    const wz = Math.round((sy - canvas.height / 2) / scale);
    onSetWaypoint(wx, wz, `Waypoint (${wx}, ${wz})`);
    setStatusMsg(`GPS Waypoint placed at (${wx}, ${wz})`);
  };

  const tabs: { id: PauseTab; label: string }[] = [
    { id: 'map', label: 'Map' },
    { id: 'missions', label: 'Missions' },
    { id: 'character', label: 'Character' },
    { id: 'inventory', label: 'Inventory & Craft' },
    { id: 'vehicles', label: 'Vehicles' },
    { id: 'game', label: 'Game & Save' },
    { id: 'settings', label: 'Settings' },
  ];

  const invWeight = computeInventoryWeight(snapshot.inventory);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col p-6 md:p-8"
      style={{ backgroundColor: 'rgba(17, 24, 32, 0.96)', color: UI_COLORS.primaryText }}
    >
      {/* Top Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b"
        style={{ borderColor: 'rgba(168, 176, 184, 0.2)' }}
      >
        <div className="flex items-center gap-6">
          <span className="text-2xl font-display uppercase tracking-wider" style={{ color: UI_COLORS.primaryText }}>
            LAST FRONTIER
          </span>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Pause Menu Tabs">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: tab === t.id ? UI_COLORS.selectedMenu : 'transparent',
                  color: tab === t.id ? UI_COLORS.mainBg : UI_COLORS.secondaryText,
                }}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {statusMsg && (
            <span className="text-xs px-3 py-1 border" style={{ borderColor: UI_COLORS.selectedMenu, color: UI_COLORS.selectedMenu }}>
              {statusMsg}
            </span>
          )}
          <button
            type="button"
            onClick={onResume}
            className="px-5 py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer"
            style={{ backgroundColor: UI_COLORS.selectedMenu, color: UI_COLORS.mainBg }}
          >
            Resume Game
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto pt-5">
        {tab === 'map' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
            <div className="lg:col-span-2 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs" style={{ color: UI_COLORS.secondaryText }}>
                <span>Click anywhere on the Aetheria map to set a GPS waypoint.</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.max(0.7, z - 0.2))}
                    className="px-2.5 py-1 border cursor-pointer"
                    style={{ borderColor: 'rgba(168,176,184,0.3)', color: UI_COLORS.primaryText }}
                  >
                    Zoom -
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.min(1.8, z + 0.2))}
                    className="px-2.5 py-1 border cursor-pointer"
                    style={{ borderColor: 'rgba(168,176,184,0.3)', color: UI_COLORS.primaryText }}
                  >
                    Zoom +
                  </button>
                  {hud.customWaypoint && (
                    <button
                      type="button"
                      onClick={onClearWaypoint}
                      className="px-2.5 py-1 border cursor-pointer"
                      style={{ borderColor: UI_COLORS.warning, color: UI_COLORS.warning }}
                    >
                      Clear Waypoint
                    </button>
                  )}
                </div>
              </div>
              <canvas
                ref={mapCanvasRef}
                width={760}
                height={520}
                onClick={handleMapClick}
                className="w-full h-[480px] border cursor-crosshair"
                style={{ borderColor: 'rgba(168,176,184,0.28)' }}
              />
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                Discovered Locations & Fast Travel
              </h3>
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {AETHERIA_POIS.map((poi) => {
                  const discovered = hud.discoveredPois.includes(poi.id);
                  const dist = Math.round(Math.hypot(poi.x - hud.playerX, poi.z - hud.playerZ));
                  return (
                    <div
                      key={poi.id}
                      className="p-3 border space-y-1.5"
                      style={{
                        backgroundColor: UI_COLORS.secondaryBg,
                        borderColor: 'rgba(168,176,184,0.2)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">
                          {discovered ? poi.name : 'Undiscovered Region'}
                        </span>
                        <span className="text-xs font-mono-num" style={{ color: UI_COLORS.secondaryText }}>
                          {dist}m
                        </span>
                      </div>
                      <div className="text-xs" style={{ color: UI_COLORS.secondaryText }}>
                        {poi.region} · {discovered ? poi.description : 'Explore nearby to reveal.'}
                      </div>
                      {discovered && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSetWaypoint(poi.x, poi.z, poi.name);
                              setStatusMsg(`GPS set to ${poi.name}`);
                            }}
                            className="px-2.5 py-1 text-xs border cursor-pointer"
                            style={{ borderColor: 'rgba(214,166,75,0.5)', color: UI_COLORS.selectedMenu }}
                          >
                            Set GPS
                          </button>
                          {poi.fastTravelEligible && (
                            <button
                              type="button"
                              onClick={() => {
                                const ok = onFastTravel(poi.id);
                                if (ok) onResume();
                              }}
                              className="px-2.5 py-1 text-xs cursor-pointer"
                              style={{ backgroundColor: UI_COLORS.selectedMenu, color: UI_COLORS.mainBg }}
                            >
                              Fast Travel
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'missions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MISSION_CATALOG.map((m) => {
              const objs = snapshot.missions.objectivesState[m.id] ?? m.objectives;
              const isCompleted = snapshot.missions.completedMissionIds.includes(m.id);
              const isActive = snapshot.missions.activeMissionId === m.id;
              return (
                <div
                  key={m.id}
                  className="p-4 border flex flex-col justify-between space-y-4"
                  style={{
                    backgroundColor: UI_COLORS.secondaryBg,
                    borderColor: isActive ? UI_COLORS.selectedMenu : 'rgba(168,176,184,0.2)',
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: UI_COLORS.selectedMenu }}>{m.chapter}</span>
                      <span
                        className="font-mono-num"
                        style={{ color: isCompleted ? UI_COLORS.missionComplete : UI_COLORS.money }}
                      >
                        {isCompleted ? 'Completed' : `$${m.rewardCash}`}
                      </span>
                    </div>
                    <h3 className="text-lg font-display uppercase">{m.title}</h3>
                    <p className="text-xs leading-relaxed" style={{ color: UI_COLORS.secondaryText }}>
                      {m.summary}
                    </p>
                    <div className="pt-2 space-y-1">
                      {objs.map((o) => (
                        <div
                          key={o.id}
                          className="text-xs flex justify-between"
                          style={{ color: o.completed ? UI_COLORS.missionComplete : UI_COLORS.primaryText }}
                        >
                          <span>{o.completed ? '✓ ' : '• '}{o.description}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {!isCompleted && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMission(m.id);
                        setStatusMsg(`Tracking ${m.title}`);
                      }}
                      className="w-full py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                      style={{
                        backgroundColor: isActive ? UI_COLORS.mainBg : UI_COLORS.selectedMenu,
                        color: isActive ? UI_COLORS.selectedMenu : UI_COLORS.mainBg,
                      }}
                    >
                      {isActive ? 'Currently Active' : 'Track Mission'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'character' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Identity & Appearance */}
            <div
              className="p-5 border space-y-4"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <div>
                <div className="text-xs uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                  Protagonist Record
                </div>
                <h2 className="text-2xl font-display uppercase mt-1">Alexander Reed</h2>
                <div className="text-xs" style={{ color: UI_COLORS.secondaryText }}>
                  Chapter 1 · Additional character switching locked by story progression
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block mb-1" style={{ color: UI_COLORS.secondaryText }}>
                    Beard Style
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['Stubble', 'Full Beard', 'Clean Shaven'] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => onUpdateAppearance({ beardStyle: b })}
                        className="py-1.5 border cursor-pointer"
                        style={{
                          backgroundColor: snapshot.appearance.beardStyle === b ? UI_COLORS.selectedMenu : UI_COLORS.mainBg,
                          color: snapshot.appearance.beardStyle === b ? UI_COLORS.mainBg : UI_COLORS.primaryText,
                          borderColor: 'rgba(168,176,184,0.2)',
                        }}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block mb-1" style={{ color: UI_COLORS.secondaryText }}>
                    Jacket Finish
                  </label>
                  <div className="flex gap-2">
                    {[
                      { label: 'Earth Leather', hex: '#3f2e21' },
                      { label: 'Deep Navy', hex: '#101B2A' },
                      { label: 'Forest Field', hex: '#294B36' },
                      { label: 'Slate Coat', hex: '#475569' },
                    ].map((j) => (
                      <button
                        key={j.hex}
                        type="button"
                        onClick={() => onUpdateAppearance({ jacketColor: j.hex, outfitName: j.label })}
                        className="px-2.5 py-1.5 border text-[11px] cursor-pointer"
                        style={{
                          backgroundColor: j.hex,
                          borderColor:
                            snapshot.appearance.jacketColor === j.hex ? UI_COLORS.selectedMenu : 'rgba(255,255,255,0.2)',
                          color: '#F1F1E8',
                        }}
                      >
                        {j.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Statistics & Skills */}
            <div
              className="p-5 border space-y-4"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                Survival, Combat & Movement Record
              </h3>
              <div className="space-y-2 text-xs font-mono-num">
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Distance on Foot</span>
                  <span>{Math.round(snapshot.stats.distanceWalkedM)} m</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Distance Driven</span>
                  <span>{Math.round(snapshot.stats.distanceDrivenM)} m</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Wildlife Harvested</span>
                  <span>{snapshot.stats.animalsHunted}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Items Crafted</span>
                  <span>{snapshot.stats.itemsCrafted}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Shots Fired / Hit</span>
                  <span>
                    {snapshot.stats.shotsFired} / {snapshot.stats.shotsHit}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Green Valley Standing</span>
                  <span style={{ color: UI_COLORS.missionComplete }}>{snapshot.stats.reputationGreenValley}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Syndicate Standing</span>
                  <span style={{ color: UI_COLORS.warning }}>{snapshot.stats.reputationMafia}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs">
                <div className="font-semibold" style={{ color: UI_COLORS.secondaryText }}>
                  Equipped Armory Kills
                </div>
                {Object.values(snapshot.weapons)
                  .filter((w) => WEAPON_CATALOG[w.id]?.magCapacity > 0)
                  .map((w) => (
                    <div key={w.id} className="flex justify-between font-mono-num">
                      <span>{WEAPON_CATALOG[w.id].name}</span>
                      <span style={{ color: UI_COLORS.secondaryText }}>
                        {w.magAmmo}/{w.reserveAmmo} · {w.kills} kills
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Relationships */}
            <div
              className="p-5 border space-y-3"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                Relationships & Story Status
              </h3>
              {snapshot.relationships.map((rel) => (
                <div key={rel.id} className="p-3 border border-white/10 space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{rel.name}</span>
                    <span style={{ color: UI_COLORS.selectedMenu }}>{rel.status}</span>
                  </div>
                  <div className="text-[11px]" style={{ color: UI_COLORS.secondaryText }}>
                    {rel.role} · Trust {rel.trust}/100
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'inventory' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Inventory */}
            <div
              className="p-5 border space-y-3"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                  Backpack Inventory
                </h3>
                <span className="text-xs font-mono-num" style={{ color: UI_COLORS.secondaryText }}>
                  {invWeight.toFixed(1)} / {snapshot.maxWeight} kg
                </span>
              </div>
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {snapshot.inventory.map((slot) => {
                  const def = ITEM_CATALOG[slot.itemId];
                  if (!def) return null;
                  const canUse = Boolean(
                    def.hungerRestore || def.thirstRestore || def.healthRestore || slot.itemId === 'repair_kit',
                  );
                  return (
                    <div
                      key={slot.itemId}
                      className="p-3 border border-white/10 flex items-center justify-between gap-3"
                      style={{ backgroundColor: UI_COLORS.mainBg }}
                    >
                      <div>
                        <div className="text-xs font-semibold">
                          {def.name} <span className="font-mono-num" style={{ color: UI_COLORS.selectedMenu }}>x{slot.quantity}</span>
                        </div>
                        <div className="text-[11px]" style={{ color: UI_COLORS.secondaryText }}>
                          {def.category} · {def.description}
                        </div>
                      </div>
                      {canUse && (
                        <button
                          type="button"
                          onClick={() => setStatusMsg(onUseItem(slot.itemId))}
                          className="px-3 py-1 text-xs font-semibold cursor-pointer shrink-0"
                          style={{ backgroundColor: UI_COLORS.selectedMenu, color: UI_COLORS.mainBg }}
                        >
                          Use
                        </button>
                      )}
                      {slot.itemId === 'campfire_kit' && (
                        <button
                          type="button"
                          onClick={() => setStatusMsg(onPlaceStructure('campfire'))}
                          className="px-3 py-1 text-xs font-semibold cursor-pointer shrink-0"
                          style={{ backgroundColor: UI_COLORS.warning, color: UI_COLORS.mainBg }}
                        >
                          Place Fire
                        </button>
                      )}
                      {slot.itemId === 'shelter_materials' && (
                        <button
                          type="button"
                          onClick={() => setStatusMsg(onPlaceStructure('shelter'))}
                          className="px-3 py-1 text-xs font-semibold cursor-pointer shrink-0"
                          style={{ backgroundColor: UI_COLORS.missionComplete, color: UI_COLORS.mainBg }}
                        >
                          Build Shelter
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Crafting Recipes */}
            <div
              className="p-5 border space-y-3"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                Field Crafting (Table 3 Recipes)
              </h3>
              <div className="space-y-2.5">
                {CRAFTING_RECIPES.map((recipe) => {
                  const check = canCraftRecipe(snapshot.inventory, recipe, false);
                  return (
                    <div
                      key={recipe.id}
                      className="p-3 border border-white/10 flex items-center justify-between gap-3"
                      style={{ backgroundColor: UI_COLORS.mainBg }}
                    >
                      <div>
                        <div className="text-xs font-semibold">{recipe.name}</div>
                        <div className="text-[11px]" style={{ color: UI_COLORS.secondaryText }}>
                          {recipe.ingredients
                            .map((ing) => `${ing.quantity}x ${ITEM_CATALOG[ing.itemId]?.name ?? ing.itemId}`)
                            .join(' + ')}
                          {recipe.requiresFire ? ' (Requires Campfire)' : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStatusMsg(onCraft(recipe.id))}
                        className="px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
                        style={{
                          backgroundColor: check.ok ? UI_COLORS.selectedMenu : UI_COLORS.secondaryBg,
                          color: check.ok ? UI_COLORS.mainBg : UI_COLORS.secondaryText,
                        }}
                      >
                        Craft
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'vehicles' && (
          <div
            className="p-6 border max-w-2xl space-y-4"
            style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-display uppercase">{snapshot.vehicle.name}</h3>
                <div className="text-xs" style={{ color: UI_COLORS.secondaryText }}>
                  Owned Sedan · Parked at ({Math.round(snapshot.vehicle.x)}, {Math.round(snapshot.vehicle.z)})
                </div>
              </div>
              <div className="text-right text-xs font-mono-num">
                <div>Fuel: {Math.round(snapshot.vehicle.fuel)}%</div>
                <div>Chassis: {Math.round(snapshot.vehicle.health)}%</div>
              </div>
            </div>

            <div>
              <div className="text-xs mb-2" style={{ color: UI_COLORS.secondaryText }}>
                Metallic & Matte Paint Finishes
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VEHICLE_PAINTS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    onClick={() => {
                      onSetVehiclePaint(p.hex);
                      setStatusMsg(`Painted ${p.name}`);
                    }}
                    className="p-2 border text-xs flex items-center gap-2 cursor-pointer"
                    style={{
                      backgroundColor: UI_COLORS.mainBg,
                      borderColor:
                        snapshot.vehicle.paintHex === p.hex ? UI_COLORS.selectedMenu : 'rgba(168,176,184,0.2)',
                    }}
                  >
                    <span className="w-4 h-4 border border-white/30 shrink-0" style={{ backgroundColor: p.hex }} />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'game' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Save / Load Slots */}
            <div
              className="p-5 border space-y-3"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                Save & Load Slots (Offline Local Storage)
              </h3>
              {slots.map((slot) => (
                <div
                  key={slot.slotId}
                  className="p-3 border border-white/10 flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: UI_COLORS.mainBg }}
                >
                  <div>
                    <div className="text-xs font-semibold uppercase">{slot.slotId.replace('_', ' ')}</div>
                    <div className="text-[11px] font-mono-num" style={{ color: UI_COLORS.secondaryText }}>
                      {slot.exists
                        ? slot.corrupted
                          ? 'Corrupted primary (backup checked on load)'
                          : `Day ${slot.day} · $${slot.cash.toLocaleString()} · ${new Date(slot.savedAt!).toLocaleTimeString()}`
                        : 'Empty Slot'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = saveGameToSlot(slot.slotId as SaveSlotId, snapshot);
                        refreshSlots();
                        setStatusMsg(res.ok ? `Saved to ${slot.slotId}` : res.error ?? 'Save error');
                      }}
                      className="px-3 py-1 text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: UI_COLORS.selectedMenu, color: UI_COLORS.mainBg }}
                    >
                      Save
                    </button>
                    {slot.exists && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const res = loadGameFromSlot(slot.slotId as SaveSlotId);
                            if (res.ok && res.data) {
                              onLoadSnapshot(res.data);
                              setStatusMsg(`Loaded ${slot.slotId}`);
                            } else {
                              setStatusMsg(res.error ?? 'Load failed');
                            }
                          }}
                          className="px-3 py-1 text-xs border cursor-pointer"
                          style={{ borderColor: 'rgba(168,176,184,0.35)' }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteSaveSlot(slot.slotId as SaveSlotId);
                            refreshSlots();
                          }}
                          className="px-2.5 py-1 text-xs border cursor-pointer"
                          style={{ borderColor: UI_COLORS.danger, color: UI_COLORS.danger }}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* World Time & Sleep Controls */}
            <div
              className="p-5 border space-y-4"
              style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: UI_COLORS.selectedMenu }}>
                World Time & Rest
              </h3>
              <div>
                <div className="text-xs mb-2" style={{ color: UI_COLORS.secondaryText }}>
                  Time Progression Multiplier (Table 6)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Slow', 'Realistic', 'Fast'] as TimePreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSetTimePreset(p)}
                      className="py-2 text-xs border cursor-pointer"
                      style={{
                        backgroundColor: snapshot.timeWeather.preset === p ? UI_COLORS.selectedMenu : UI_COLORS.mainBg,
                        color: snapshot.timeWeather.preset === p ? UI_COLORS.mainBg : UI_COLORS.primaryText,
                        borderColor: 'rgba(168,176,184,0.2)',
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusMsg(onSleepHours(6))}
                  className="px-4 py-2 text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: UI_COLORS.selectedMenu, color: UI_COLORS.selectedMenu }}
                >
                  Rest / Advance 6 Hours
                </button>
                <button
                  type="button"
                  onClick={onRestartTitle}
                  className="px-4 py-2 text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: UI_COLORS.danger, color: UI_COLORS.danger }}
                >
                  Return to Title Screen
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div
            className="p-6 border max-w-2xl space-y-5"
            style={{ backgroundColor: UI_COLORS.secondaryBg, borderColor: 'rgba(168,176,184,0.2)' }}
          >
            <div>
              <div className="text-xs mb-1.5" style={{ color: UI_COLORS.secondaryText }}>
                Graphics Quality Profile
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['Low', 'Medium', 'High', 'Ultra'] as GraphicsProfile[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onUpdateSettings({ graphics: g })}
                    className="py-2 text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: snapshot.settings.graphics === g ? UI_COLORS.selectedMenu : UI_COLORS.mainBg,
                      color: snapshot.settings.graphics === g ? UI_COLORS.mainBg : UI_COLORS.primaryText,
                      borderColor: 'rgba(168,176,184,0.2)',
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs mb-1.5" style={{ color: UI_COLORS.secondaryText }}>
                Aim Mode (Table 5)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['Free', 'Assisted', 'LockOn'] as AimMode[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => onUpdateSettings({ aimMode: a })}
                    className="py-2 text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: snapshot.settings.aimMode === a ? UI_COLORS.selectedMenu : UI_COLORS.mainBg,
                      color: snapshot.settings.aimMode === a ? UI_COLORS.mainBg : UI_COLORS.primaryText,
                      borderColor: 'rgba(168,176,184,0.2)',
                    }}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="flex items-center justify-between p-3 border border-white/10">
                <span>On-Screen Touch Controls</span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.touchControls}
                  onChange={(e) => onUpdateSettings({ touchControls: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-3 border border-white/10">
                <span>Weapon Wheel Slow-Motion</span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.slowMoWheel}
                  onChange={(e) => onUpdateSettings({ slowMoWheel: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-3 border border-white/10">
                <span>Invert Camera Y</span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.invertY}
                  onChange={(e) => onUpdateSettings({ invertY: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-3 border border-white/10">
                <span>Mute Audio</span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.muted}
                  onChange={(e) => onUpdateSettings({ muted: e.target.checked })}
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
