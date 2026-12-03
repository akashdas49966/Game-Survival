import { POI, RegionName } from './types';

export const WORLD_HALF_SIZE = 120;
export const RIVER_CENTER_X = 22;

/**
 * Deterministic river centerline X offset for a given Z coordinate.
 */
export function riverCenterXAt(z: number): number {
  return RIVER_CENTER_X + Math.sin(z * 0.045) * 7.5;
}

/**
 * Distance to the main N-S and E-W roads connecting Green Valley, Bridge, Forest, and New Haven Outskirts.
 */
export function distanceToRoad(x: number, z: number): number {
  // E-W Highway from Village (-60, 0) across Bridge (22, 0) into Forest (75, 0)
  const ewDist = Math.abs(z - 0);
  // N-S Village Road at x = -18 from z = -85 (New Haven Outskirts) to z = 55
  const nsDist = x >= -26 && x <= -10 && z >= -95 && z <= 65 ? Math.abs(x + 18) : 999;
  // Forest trail from (35, 0) curving north-east toward Abandoned Cabin (68, 42)
  let trailDist = 999;
  if (x >= 32 && x <= 72) {
    const expectedZ = ((x - 32) / 40) * 42;
    trailDist = Math.abs(z - expectedZ);
  }
  return Math.min(ewDist, nsDist, trailDist);
}

export function isOnBridge(x: number, z: number): boolean {
  const rx = riverCenterXAt(z);
  return Math.abs(z) <= 4.2 && Math.abs(x - rx) <= 9.5;
}

export function isInRiverWater(x: number, z: number): boolean {
  if (isOnBridge(x, z)) return false;
  const rx = riverCenterXAt(z);
  return Math.abs(x - rx) < 6.2;
}

/**
 * Continuous procedural ground height at (x, z).
 * Keeps roads, village plaza, and bridge level while sculpting river bed and forest hills.
 */
export function groundHeightAt(x: number, z: number): number {
  const rx = riverCenterXAt(z);
  const distRiver = Math.abs(x - rx);

  // River depression
  let riverDip = 0;
  if (distRiver < 9.0) {
    const t = 1 - distRiver / 9.0;
    riverDip = -2.2 * (t * t);
  }

  // Gentle rolling hills in Wild Forest (x > 34) and outer perimeter ridges
  let hills = 0;
  if (x > 34) {
    const forestFactor = Math.min(1, (x - 34) / 28);
    hills +=
      forestFactor *
      (Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.4 +
        Math.sin(x * 0.14 + z * 0.11) * 0.9 +
        1.2);
  }

  // Natural outer mountain perimeter rim beyond playable zone
  const radial = Math.max(Math.abs(x), Math.abs(z));
  let rim = 0;
  if (radial > 95) {
    const rt = (radial - 95) / 25;
    rim = rt * rt * 14 + Math.sin(x * 0.12) * Math.cos(z * 0.12) * 2.0;
  }

  // Flatten near roads and village core so buildings & vehicles sit flush
  const roadDist = distanceToRoad(x, z);
  const roadFlat = roadDist < 5.5 ? 1 : roadDist < 10 ? 1 - (roadDist - 5.5) / 4.5 : 0;

  const villageFlat =
    x > -55 && x < 8 && z > -38 && z < 38
      ? Math.max(0, 1 - Math.hypot(x + 22, z) / 42)
      : 0;

  const flatten = Math.max(roadFlat, villageFlat);
  const rawH = riverDip + (hills + rim) * (1 - flatten * 0.85);

  // Bridge deck stays at y = 0.25 over the river
  if (isOnBridge(x, z)) {
    return 0.25;
  }

  return rawH;
}

export function getRegionAt(x: number, z: number): RegionName {
  if (z > 62) return 'Frost Foothills';
  if (x < -54 && z > -42) return 'Industrial Frontier';
  const rx = riverCenterXAt(z);
  if (Math.abs(x - rx) < 11) return 'River Crossing';
  if (x > rx + 11) return 'Wild Forest';
  if (z < -42) return 'New Haven Outskirts';
  return 'Green Valley';
}

export const AETHERIA_POIS: POI[] = [
  {
    id: 'poi_safehouse',
    name: 'Reed Homestead',
    type: 'safehouse',
    region: 'Green Valley',
    x: -34,
    z: 14,
    fastTravelEligible: true,
    description: 'Alexander Reed’s family farmhouse with bed, storage, and vehicle pad.',
  },
  {
    id: 'poi_market',
    name: 'Green Valley Market',
    type: 'shop',
    region: 'Green Valley',
    x: -10,
    z: 16,
    fastTravelEligible: true,
    description: 'General store and meeting point where Marcus Vance and Elena operate.',
  },
  {
    id: 'poi_fuel',
    name: 'Valley Fuel & Garage',
    type: 'fuel',
    region: 'Green Valley',
    x: -8,
    z: -14,
    fastTravelEligible: false,
    description: 'Refuel and repair vehicles along the main Green Valley road.',
  },
  {
    id: 'poi_industrial',
    name: 'West Freight Yard',
    type: 'landmark',
    region: 'Industrial Frontier',
    x: -66,
    z: 4,
    fastTravelEligible: false,
    description: 'Arid rust-belt freight depot and storage tanks on the western frontier.',
  },
  {
    id: 'poi_bridge',
    name: 'Silver Creek Bridge',
    type: 'river',
    region: 'River Crossing',
    x: 22,
    z: 0,
    fastTravelEligible: false,
    description: 'Stone-and-timber crossing over the Aetheria River. Fresh water access nearby.',
  },
  {
    id: 'poi_cabin',
    name: 'Old Hunter’s Cabin',
    type: 'cabin',
    region: 'Wild Forest',
    x: 68,
    z: 42,
    fastTravelEligible: true,
    description: 'Secluded timber cabin deep in Wild Forest with a campfire pit.',
  },
  {
    id: 'poi_frost_lookout',
    name: 'Frost Ridge Lookout',
    type: 'landmark',
    region: 'Frost Foothills',
    x: -18,
    z: 74,
    fastTravelEligible: true,
    description: 'Snow-dusted northern pass overlooking Green Valley and Wild Forest.',
  },
  {
    id: 'poi_bank',
    name: 'Green Valley Regional Bank',
    type: 'bank',
    region: 'New Haven Outskirts',
    x: -30,
    z: -68,
    fastTravelEligible: false,
    description: 'Regional bank branch guarded by security patrols on the outskirts highway.',
  },
];

export interface StaticCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const STATIC_COLLIDERS: StaticCollider[] = [
  // Reed Homestead Farmhouse
  { id: 'col_homestead', minX: -41, maxX: -29, minZ: 16, maxZ: 27 },
  // Village Barn
  { id: 'col_barn', minX: -52, maxX: -42, minZ: -20, maxZ: -8 },
  // Elena's Market Building
  { id: 'col_market', minX: -14, maxX: -3, minZ: 18, maxZ: 28 },
  // Fuel Station Canopy/Booth
  { id: 'col_fuel', minX: -12, maxX: -4, minZ: -24, maxZ: -17 },
  // Green Valley Regional Bank
  { id: 'col_bank', minX: -39, maxX: -23, minZ: -82, maxZ: -69 },
  // Old Hunter's Cabin
  { id: 'col_cabin', minX: 64, maxX: 74, minZ: 45, maxZ: 54 },
];

export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number; collided: boolean } {
  let outX = Math.max(-96, Math.min(96, x));
  let outZ = Math.max(-96, Math.min(96, z));
  let collided = outX !== x || outZ !== z;

  for (const box of STATIC_COLLIDERS) {
    const closestX = Math.max(box.minX, Math.min(outX, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(outZ, box.maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      collided = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        outZ = box.maxZ + radius;
      }
    }
  }
  return { x: outX, z: outZ, collided };
}
