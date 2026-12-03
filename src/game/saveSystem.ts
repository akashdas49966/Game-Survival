import { cloneObjectives } from './missions';
import { GameStateSnapshot } from './types';
import { createInitialWeapons } from './weapons';

export const SAVE_VERSION = 1;
const STORAGE_PREFIX = 'last_frontier_save_';
const BACKUP_SUFFIX = '_backup';

export type SaveSlotId = 'autosave' | 'slot_1' | 'slot_2';

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  exists: boolean;
  savedAt: string | null;
  chapter: string;
  cash: number;
  day: number;
  corrupted: boolean;
}

export function createDefaultGameState(): GameStateSnapshot {
  return {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    playerPos: { x: -24, y: 0, z: 8, rotationY: Math.PI * 0.25 },
    cash: 1250,
    bankBalance: 4800,
    wantedLevel: 0,
    wantedTimerSec: 0,
    equippedWeaponId: 'classic_9mm',
    survival: {
      health: 100,
      maxHealth: 100,
      armor: 35,
      stamina: 100,
      maxStamina: 100,
      hunger: 86,
      thirst: 82,
      energy: 92,
      temperatureC: 18,
      isCrouching: false,
      isSprinting: false,
    },
    weapons: createInitialWeapons(),
    inventory: [
      { itemId: 'canned_ration', quantity: 2 },
      { itemId: 'clean_water', quantity: 1 },
      { itemId: 'purification_tab', quantity: 3 },
      { itemId: 'bandage', quantity: 2 },
      { itemId: 'wood', quantity: 1 },
      { itemId: 'stone', quantity: 1 },
      { itemId: 'fiber', quantity: 2 },
      { itemId: 'repair_kit', quantity: 1 },
    ],
    maxWeight: 35,
    vehicle: {
      id: 'veh_cruiser_01',
      name: 'Vanguard S4 Sedan',
      x: -29,
      y: 0,
      z: 3.5,
      rotationY: Math.PI * 0.5,
      speed: 0,
      fuel: 88,
      maxFuel: 100,
      health: 100,
      maxHealth: 100,
      paintHex: '#1f2937',
      headlightsOn: false,
      isOccupied: false,
    },
    placedStructures: [],
    discoveredPois: ['poi_safehouse', 'poi_market', 'poi_fuel'],
    customWaypoint: null,
    timeWeather: {
      totalMinutes: 8 * 60 + 15, // Day 1, 08:15 Morning
      preset: 'Realistic',
      use24Hour: false,
      timezoneOffsetHours: 0,
      season: 'Spring',
      weather: 'Sunny',
      weatherTimerSec: 95,
    },
    missions: {
      activeMissionId: 'mission_survival_1',
      completedMissionIds: [],
      failedMissionIds: [],
      objectivesState: {
        mission_survival_1: cloneObjectives('mission_survival_1'),
        mission_story_1: cloneObjectives('mission_story_1'),
        mission_heist_1: cloneObjectives('mission_heist_1'),
      },
      choices: {},
    },
    appearance: {
      outfitId: 'navy_polo',
      hairStyle: 'Short Taper',
      beardStyle: 'Stubble',
      jacketColor: '#132238',
      outfitName: 'Classic Navy Polo',
      expressionOverride: 'auto',
    },
    relationships: [
      {
        id: 'rel_marcus',
        name: 'Marcus Vance',
        role: 'Family Friend · Green Valley',
        trust: 68,
        status: 'Allied',
      },
      {
        id: 'rel_elena',
        name: 'Elena Rostova',
        role: 'Merchant · Supply Store',
        trust: 55,
        status: 'Friendly',
      },
      {
        id: 'rel_don',
        name: 'Don Moretti',
        role: 'Syndicate Boss · New Haven',
        trust: 22,
        status: 'Wary',
      },
    ],
    stats: {
      distanceWalkedM: 0,
      distanceDrivenM: 0,
      animalsHunted: 0,
      itemsCrafted: 0,
      shotsFired: 0,
      shotsHit: 0,
      playTimeSec: 0,
      reputationGreenValley: 40,
      reputationMafia: 15,
      skills: {
        survival: 2,
        driving: 2,
        marksmanship: 3,
        endurance: 2,
      },
    },
    messages: [
      {
        id: 'msg_1',
        sender: 'Marcus Vance',
        timeLabel: '07:50 AM',
        text: 'Alex, stop by Green Valley Market when you get settled. We need to talk about your father’s ledger.',
        unread: true,
      },
      {
        id: 'msg_2',
        sender: 'Elena Supply',
        timeLabel: '08:05 AM',
        text: 'Fresh rations, bandages, and purification tablets restocked at the market counter.',
        unread: false,
      },
    ],
    settings: {
      graphics: 'Medium',
      aimMode: 'Assisted',
      cameraDistance: 5.5,
      cameraHeight: 0.4,
      cameraSensitivity: 1.0,
      invertY: false,
      slowMoWheel: true,
      touchControls: false,
      touchButtonScale: 1.0,
      touchButtonOffsetY: 0,
      muted: false,
      volume: 0.65,
    },
  };
}

export function validateSaveSnapshot(raw: unknown): raw is GameStateSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Partial<GameStateSnapshot>;
  if (typeof obj.version !== 'number' || obj.version !== SAVE_VERSION) return false;
  if (!obj.playerPos || typeof obj.playerPos.x !== 'number' || typeof obj.playerPos.z !== 'number') return false;
  if (!obj.survival || typeof obj.survival.health !== 'number') return false;
  if (!obj.vehicle || typeof obj.vehicle.x !== 'number') return false;
  if (!obj.timeWeather || typeof obj.timeWeather.totalMinutes !== 'number') return false;
  if (!Array.isArray(obj.inventory)) return false;
  return true;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, val: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveGameToSlot(
  slotId: SaveSlotId,
  snapshot: GameStateSnapshot,
  storage: StorageLike | null = getBrowserStorage(),
): { ok: boolean; error?: string } {
  if (!storage) return { ok: false, error: 'Storage unavailable' };
  const payload: GameStateSnapshot = {
    ...snapshot,
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
  };
  if (!validateSaveSnapshot(payload)) {
    return { ok: false, error: 'Invalid save state' };
  }
  const key = `${STORAGE_PREFIX}${slotId}`;
  const backupKey = `${key}${BACKUP_SUFFIX}`;
  try {
    const existing = storage.getItem(key);
    if (existing) {
      storage.setItem(backupKey, existing);
    }
    storage.setItem(key, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Save write failed' };
  }
}

export function loadGameFromSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getBrowserStorage(),
): { ok: boolean; data?: GameStateSnapshot; recoveredFromBackup?: boolean; error?: string } {
  if (!storage) return { ok: false, error: 'Storage unavailable' };
  const key = `${STORAGE_PREFIX}${slotId}`;
  const backupKey = `${key}${BACKUP_SUFFIX}`;

  const tryParse = (rawStr: string | null): GameStateSnapshot | null => {
    if (!rawStr) return null;
    try {
      const parsed = JSON.parse(rawStr);
      if (!validateSaveSnapshot(parsed)) return null;
      const defaults = createDefaultGameState();
      parsed.appearance = { ...defaults.appearance, ...(parsed.appearance ?? {}) };
      parsed.settings = { ...defaults.settings, ...(parsed.settings ?? {}) };
      return parsed;
    } catch {
      return null;
    }
  };

  const primary = tryParse(storage.getItem(key));
  if (primary) return { ok: true, data: primary };

  const backup = tryParse(storage.getItem(backupKey));
  if (backup) {
    return { ok: true, data: backup, recoveredFromBackup: true };
  }

  return { ok: false, error: 'No valid save found in slot' };
}

export function listSaveSlots(storage: StorageLike | null = getBrowserStorage()): SaveSlotMeta[] {
  const slots: SaveSlotId[] = ['autosave', 'slot_1', 'slot_2'];
  return slots.map((slotId) => {
    const key = `${STORAGE_PREFIX}${slotId}`;
    const raw = storage?.getItem(key) ?? null;
    if (!raw) {
      return {
        slotId,
        exists: false,
        savedAt: null,
        chapter: 'Empty',
        cash: 0,
        day: 0,
        corrupted: false,
      };
    }
    const res = loadGameFromSlot(slotId, storage);
    if (!res.ok || !res.data) {
      return {
        slotId,
        exists: true,
        savedAt: null,
        chapter: 'Corrupted',
        cash: 0,
        day: 0,
        corrupted: true,
      };
    }
    const d = res.data;
    return {
      slotId,
      exists: true,
      savedAt: d.savedAt,
      chapter: d.missions.activeMissionId ? 'Active Campaign' : 'Free Roam',
      cash: d.cash,
      day: Math.floor(d.timeWeather.totalMinutes / 1440) + 1,
      corrupted: false,
    };
  });
}

export function deleteSaveSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getBrowserStorage(),
): void {
  if (!storage) return;
  storage.removeItem(`${STORAGE_PREFIX}${slotId}`);
  storage.removeItem(`${STORAGE_PREFIX}${slotId}${BACKUP_SUFFIX}`);
}
