export type GameShellState = 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsProfile = 'Low' | 'Medium' | 'High' | 'Ultra';

export type AimMode = 'Free' | 'Assisted' | 'LockOn';

export type TimePreset = 'Slow' | 'Realistic' | 'Fast';

export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export type WeatherState =
  | 'Sunny'
  | 'Cloudy'
  | 'Light Rain'
  | 'Heavy Rain'
  | 'Thunderstorm'
  | 'Fog'
  | 'Snowfall'
  | 'Morning Mist';

export type RegionName =
  | 'Green Valley'
  | 'River Crossing'
  | 'Wild Forest'
  | 'New Haven Outskirts'
  | 'Frost Foothills'
  | 'Industrial Frontier';

export type WeaponCategory = 'Unarmed' | 'Melee' | 'Pistol' | 'SMG' | 'Shotgun';

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  weight: number;
  damage: number;
  fireRatePerSec: number;
  magCapacity: number;
  reloadSec: number;
  recoil: number;
  range: number;
  pellets: number;
  spread: number;
  ammoType: string | null;
  role: string;
}

export interface WeaponRuntimeState {
  id: string;
  unlocked: boolean;
  magAmmo: number;
  reserveAmmo: number;
  kills: number;
}

export type ItemCategory =
  | 'Food'
  | 'Water'
  | 'Medical'
  | 'Material'
  | 'Tool'
  | 'Ammo'
  | 'Quest';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  weight: number;
  maxStack: number;
  description: string;
  hungerRestore?: number;
  thirstRestore?: number;
  healthRestore?: number;
  staminaRestore?: number;
}

export interface InventorySlot {
  itemId: string;
  quantity: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  outputId: string;
  outputQty: number;
  ingredients: { itemId: string; quantity: number }[];
  requiresFire?: boolean;
  isBuildable?: 'campfire' | 'shelter';
  description: string;
}

export interface PlacedStructure {
  id: string;
  type: 'campfire' | 'shelter';
  x: number;
  y: number;
  z: number;
  rotationY: number;
  placedAtDay: number;
}

export interface POI {
  id: string;
  name: string;
  type: 'safehouse' | 'bank' | 'shop' | 'fuel' | 'landmark' | 'cabin' | 'river';
  region: RegionName;
  x: number;
  z: number;
  fastTravelEligible: boolean;
  description: string;
}

export interface CustomMarker {
  x: number;
  z: number;
  label: string;
}

export interface WorldTimeState {
  totalMinutes: number; // Continuous in-game minutes from Day 1 00:00
  preset: TimePreset;
  use24Hour: boolean;
  timezoneOffsetHours: number; // Default 0 (UTC+0 Aetheria)
  season: Season;
  weather: WeatherState;
  weatherTimerSec: number;
}

export interface SurvivalState {
  health: number;
  maxHealth: number;
  armor: number;
  stamina: number;
  maxStamina: number;
  hunger: number; // 0-100 (100 = full)
  thirst: number; // 0-100 (100 = hydrated)
  energy: number; // 0-100 (restedness)
  temperatureC: number;
  isCrouching: boolean;
  isSprinting: boolean;
}

export interface VehicleState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  speed: number;
  fuel: number;
  maxFuel: number;
  health: number;
  maxHealth: number;
  paintHex: string;
  headlightsOn: boolean;
  isOccupied: boolean;
}

export type OutfitId =
  | 'navy_polo'
  | 'leather_jacket'
  | 'white_formal'
  | 'business_suit'
  | 'casual_tshirt'
  | 'hoodie'
  | 'winter_jacket'
  | 'outdoor_adventure';

export type CharacterActionState =
  | 'idle'
  | 'walk_slow'
  | 'walk'
  | 'walk_fast'
  | 'jog'
  | 'sprint'
  | 'crouch_idle'
  | 'sneak'
  | 'crawl_idle'
  | 'crawl'
  | 'jump'
  | 'fall'
  | 'land'
  | 'roll'
  | 'climb_ladder'
  | 'vault'
  | 'swim_idle'
  | 'swim'
  | 'dive'
  | 'sit'
  | 'sleep'
  | 'lean_wall'
  | 'melee_punch'
  | 'melee_kick'
  | 'block'
  | 'dodge'
  | 'take_cover'
  | 'hit_react'
  | 'knockdown'
  | 'get_up'
  | 'enter_vehicle'
  | 'driving'
  | 'exit_vehicle'
  | 'dead';

export type FacialExpression =
  | 'normal'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'surprised'
  | 'fear'
  | 'pain'
  | 'talking'
  | 'smiling';

export interface PlayerAppearance {
  outfitId: OutfitId;
  hairStyle: 'Short Taper' | 'Swept Back' | 'Buzz Cut';
  beardStyle: 'Stubble' | 'Full Beard' | 'Clean Shaven';
  jacketColor: string;
  outfitName: string;
  expressionOverride?: FacialExpression | 'auto';
}

export interface RelationshipRecord {
  id: string;
  name: string;
  role: string;
  trust: number; // 0-100
  status: string;
}

export interface MissionObjective {
  id: string;
  description: string;
  completed: boolean;
  progress?: number;
  target?: number;
  targetPos?: { x: number; z: number };
}

export interface MissionDef {
  id: string;
  title: string;
  category: 'Survival' | 'Story' | 'Heist';
  chapter: string;
  giver: string;
  rewardCash: number;
  summary: string;
  objectives: MissionObjective[];
  dialogue: string[];
}

export interface MissionProgress {
  activeMissionId: string | null;
  completedMissionIds: string[];
  failedMissionIds: string[];
  objectivesState: Record<string, MissionObjective[]>;
  choices: Record<string, string>;
}

export interface CharacterProfileStats {
  distanceWalkedM: number;
  distanceDrivenM: number;
  animalsHunted: number;
  itemsCrafted: number;
  shotsFired: number;
  shotsHit: number;
  playTimeSec: number;
  reputationGreenValley: number;
  reputationMafia: number;
  skills: {
    survival: number;
    driving: number;
    marksmanship: number;
    endurance: number;
  };
}

export interface PhoneMessage {
  id: string;
  sender: string;
  timeLabel: string;
  text: string;
  unread: boolean;
}

export interface GameSettings {
  graphics: GraphicsProfile;
  aimMode: AimMode;
  cameraDistance: number;
  cameraHeight?: number;
  cameraSensitivity: number;
  invertY: boolean;
  slowMoWheel: boolean;
  touchControls: boolean;
  touchButtonScale?: number;
  touchButtonOffsetY?: number;
  muted: boolean;
  volume: number;
}

export interface GameStateSnapshot {
  version: number;
  savedAt: string;
  playerPos: { x: number; y: number; z: number; rotationY: number };
  cash: number;
  bankBalance: number;
  wantedLevel: number;
  wantedTimerSec: number;
  equippedWeaponId: string;
  survival: SurvivalState;
  weapons: Record<string, WeaponRuntimeState>;
  inventory: InventorySlot[];
  maxWeight: number;
  vehicle: VehicleState;
  placedStructures: PlacedStructure[];
  discoveredPois: string[];
  customWaypoint: CustomMarker | null;
  timeWeather: WorldTimeState;
  missions: MissionProgress;
  appearance: PlayerAppearance;
  relationships: RelationshipRecord[];
  stats: CharacterProfileStats;
  messages: PhoneMessage[];
  settings: GameSettings;
}

export interface ContextPrompt {
  id: string;
  label: string;
  actionType:
    | 'enter_vehicle'
    | 'enter_passenger'
    | 'exit_vehicle'
    | 'talk_npc'
    | 'shop'
    | 'gather_resource'
    | 'collect_water'
    | 'sleep'
    | 'fuel_car'
    | 'bank_vault'
    | 'campfire'
    | 'toggle_door'
    | 'sit_chair'
    | 'climb_ladder'
    | 'use_computer';
  targetId?: string;
}

export interface HudSnapshot {
  shellState: GameShellState;
  region: RegionName;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  actionState: CharacterActionState;
  facialExpression: FacialExpression;
  outfitName: string;
  isAiming: boolean;
  isBlocking: boolean;
  isInCover: boolean;
  isSwimming: boolean;
  isClimbing: boolean;
  isSitting: boolean;
  inVehicle: boolean;
  vehicleSeat: 'driver' | 'passenger' | null;
  vehicleSpeedKmh: number;
  vehicleFuel: number;
  vehicleHealth: number;
  headlightsOn: boolean;
  cash: number;
  bankBalance: number;
  wantedLevel: number;
  equippedWeapon: WeaponDef;
  equippedWeaponRuntime: WeaponRuntimeState;
  isReloading: boolean;
  survival: SurvivalState;
  timeLabel: string;
  periodLabel: string;
  dateLabel: string;
  season: Season;
  weather: WeatherState;
  ambientTempC: number;
  activeMission: MissionDef | null;
  activeObjectives: MissionObjective[];
  contextPrompt: ContextPrompt | null;
  notification: { title: string; subtitle: string } | null;
  dialogue: { speaker: string; lines: string[]; index: number; npcId: string } | null;
  discoveredPois: string[];
  customWaypoint: CustomMarker | null;
  vehiclePos: { x: number; z: number };
  npcPositions: { id: string; name: string; x: number; z: number; role: string }[];
  animalPositions: { id: string; kind: string; x: number; z: number; alive: boolean }[];
}
