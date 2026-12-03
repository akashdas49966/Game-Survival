import { GraphicsProfile, RegionName, WeatherState } from './types';

/**
 * Official Global Color Palette & UI Color System from the LAST FRONTIER AAA Visual Master Specification.
 */
export const GLOBAL_PALETTE = {
  deepNavy: '#101B2A',
  forestGreen: '#294B36',
  naturalGreen: '#638B4E',
  emeraldGreen: '#287A58',
  warmGold: '#D6A64B',
  slateGrey: '#626B75',
  earthBrown: '#79543B',
  iceBlue: '#A9C9DA',
  crimsonRed: '#9D3036',
  cloudWhite: '#E9EDF0',
  sandBeige: '#C4A477',
  industrialRust: '#995B3D',
} as const;

export const UI_COLORS = {
  mainBg: '#111820',
  secondaryBg: '#1C2732',
  primaryText: '#F1F1E8',
  secondaryText: '#A8B0B8',
  selectedMenu: '#D6A64B',
  health: '#B84242',
  armor: '#648FBF',
  money: '#77B982',
  warning: '#D69A39',
  missionComplete: '#78B77C',
  danger: '#9D3036',
} as const;

export interface RegionVisualProfile {
  region: RegionName;
  primaryGroundHex: string;
  secondaryGroundHex: string;
  accentHex: string;
  fogTintHex: string;
  fogDensityBias: number;
}

export const REGION_PROFILES: Record<RegionName, RegionVisualProfile> = {
  'Green Valley': {
    region: 'Green Valley',
    primaryGroundHex: '#638B4E',
    secondaryGroundHex: '#79543B',
    accentHex: '#D6A64B',
    fogTintHex: '#A9C9DA',
    fogDensityBias: 0.0,
  },
  'Wild Forest': {
    region: 'Wild Forest',
    primaryGroundHex: '#294B36',
    secondaryGroundHex: '#287A58',
    accentHex: '#79543B',
    fogTintHex: '#597566',
    fogDensityBias: 0.0022,
  },
  'River Crossing': {
    region: 'River Crossing',
    primaryGroundHex: '#79543B',
    secondaryGroundHex: '#638B4E',
    accentHex: '#A9C9DA',
    fogTintHex: '#9EB8C7',
    fogDensityBias: 0.001,
  },
  'New Haven Outskirts': {
    region: 'New Haven Outskirts',
    primaryGroundHex: '#626B75',
    secondaryGroundHex: '#101B2A',
    accentHex: '#D6A64B',
    fogTintHex: '#7C8794',
    fogDensityBias: 0.0008,
  },
  'Frost Foothills': {
    region: 'Frost Foothills',
    primaryGroundHex: '#E9EDF0',
    secondaryGroundHex: '#A9C9DA',
    accentHex: '#626B75',
    fogTintHex: '#C8DCE8',
    fogDensityBias: 0.0025,
  },
  'Industrial Frontier': {
    region: 'Industrial Frontier',
    primaryGroundHex: '#C4A477',
    secondaryGroundHex: '#995B3D',
    accentHex: '#79543B',
    fogTintHex: '#B89B7A',
    fogDensityBias: 0.0018,
  },
};

export interface WeatherVisualSpec {
  skyTintHex: string;
  sunMultiplier: number;
  ambientMultiplier: number;
  fogDensity: number;
  roadWetness: number; // 0 = dry, 1 = wet reflections
  exposure: number;
}

export const WEATHER_VISUALS: Record<WeatherState, WeatherVisualSpec> = {
  Sunny: {
    skyTintHex: '#9AC0DF',
    sunMultiplier: 1.0,
    ambientMultiplier: 1.0,
    fogDensity: 0.0068,
    roadWetness: 0.0,
    exposure: 1.08,
  },
  Cloudy: {
    skyTintHex: '#8E9AA6',
    sunMultiplier: 0.65,
    ambientMultiplier: 0.85,
    fogDensity: 0.0095,
    roadWetness: 0.1,
    exposure: 0.98,
  },
  'Light Rain': {
    skyTintHex: '#6E8296',
    sunMultiplier: 0.48,
    ambientMultiplier: 0.78,
    fogDensity: 0.0125,
    roadWetness: 0.75,
    exposure: 0.92,
  },
  'Heavy Rain': {
    skyTintHex: '#4F6072',
    sunMultiplier: 0.34,
    ambientMultiplier: 0.68,
    fogDensity: 0.0165,
    roadWetness: 1.0,
    exposure: 0.86,
  },
  Thunderstorm: {
    skyTintHex: '#283647',
    sunMultiplier: 0.24,
    ambientMultiplier: 0.56,
    fogDensity: 0.0195,
    roadWetness: 1.0,
    exposure: 0.84,
  },
  Fog: {
    skyTintHex: '#9AA6B0',
    sunMultiplier: 0.45,
    ambientMultiplier: 0.85,
    fogDensity: 0.0245,
    roadWetness: 0.25,
    exposure: 0.94,
  },
  Snowfall: {
    skyTintHex: '#BFD1DF',
    sunMultiplier: 0.68,
    ambientMultiplier: 0.95,
    fogDensity: 0.0145,
    roadWetness: 0.15,
    exposure: 1.05,
  },
  'Morning Mist': {
    skyTintHex: '#A9C9DA',
    sunMultiplier: 0.72,
    ambientMultiplier: 0.9,
    fogDensity: 0.014,
    roadWetness: 0.2,
    exposure: 1.02,
  },
};

export interface GraphicsPresetSpec {
  profile: GraphicsProfile;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  particleDensity: number;
  label: string;
}

export const GRAPHICS_PRESETS: Record<GraphicsProfile, GraphicsPresetSpec> = {
  Low: {
    profile: 'Low',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    particleDensity: 0.45,
    label: 'Low · Battery Saver',
  },
  Medium: {
    profile: 'Medium',
    maxPixelRatio: 1.4,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 0.75,
    label: 'Medium · Balanced Mobile',
  },
  High: {
    profile: 'High',
    maxPixelRatio: 1.85,
    shadowsEnabled: true,
    shadowMapSize: 1536,
    particleDensity: 1.0,
    label: 'High · Enhanced Detail',
  },
  Ultra: {
    profile: 'Ultra',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleDensity: 1.0,
    label: 'Ultra · Maximum Fidelity',
  },
};
