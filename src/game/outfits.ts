import { OutfitId } from './types';

export interface OutfitDef {
  id: OutfitId;
  name: string;
  summary: string;
  topColor: string;
  undershirtColor: string;
  pantsColor: string;
  shoeColor: string;
  beltColor: string;
  roughness: number;
  hasCollar: boolean;
  hasTie: boolean;
  hasJacketLapels: boolean;
  hasHood: boolean;
  hasWatch: boolean;
  bulkScale: number; // Subtle shoulder/chest layering width without clipping
}

export const OUTFIT_CATALOG: Record<OutfitId, OutfitDef> = {
  navy_polo: {
    id: 'navy_polo',
    name: 'Classic Navy Polo',
    summary: 'Dark navy polo shirt, dark blue jeans, leather belt, casual loafers & luxury watch.',
    topColor: '#132238',
    undershirtColor: '#d9d5ce',
    pantsColor: '#1b2b44',
    shoeColor: '#261e19',
    beltColor: '#3b2416',
    roughness: 0.78,
    hasCollar: true,
    hasTie: false,
    hasJacketLapels: false,
    hasHood: false,
    hasWatch: true,
    bulkScale: 1.0,
  },
  leather_jacket: {
    id: 'leather_jacket',
    name: 'Black Leather Jacket',
    summary: 'Tailored full-grain black leather jacket over charcoal tee, dark jeans & boots.',
    topColor: '#18181b',
    undershirtColor: '#27272a',
    pantsColor: '#1f2937',
    shoeColor: '#111111',
    beltColor: '#1c1917',
    roughness: 0.42,
    hasCollar: true,
    hasTie: false,
    hasJacketLapels: true,
    hasHood: false,
    hasWatch: true,
    bulkScale: 1.06,
  },
  white_formal: {
    id: 'white_formal',
    name: 'White Formal Shirt',
    summary: 'Crisp tailored white button-down shirt, slate trousers & polished Oxford shoes.',
    topColor: '#e5e7eb',
    undershirtColor: '#f8fafc',
    pantsColor: '#272c35',
    shoeColor: '#1e1714',
    beltColor: '#2b1b12',
    roughness: 0.68,
    hasCollar: true,
    hasTie: false,
    hasJacketLapels: false,
    hasHood: false,
    hasWatch: true,
    bulkScale: 0.99,
  },
  business_suit: {
    id: 'business_suit',
    name: 'Executive Business Suit',
    summary: 'Charcoal-navy tailored two-piece suit, crisp white shirt & crimson silk tie.',
    topColor: '#1d2736',
    undershirtColor: '#eef2f6',
    pantsColor: '#1d2736',
    shoeColor: '#141110',
    beltColor: '#18181b',
    roughness: 0.62,
    hasCollar: true,
    hasTie: true,
    hasJacketLapels: true,
    hasHood: false,
    hasWatch: true,
    bulkScale: 1.05,
  },
  casual_tshirt: {
    id: 'casual_tshirt',
    name: 'Casual T-Shirt',
    summary: 'Relaxed slate-olive crew neck T-shirt, faded blue jeans & everyday sneakers.',
    topColor: '#4a5560',
    undershirtColor: '#4a5560',
    pantsColor: '#283f5e',
    shoeColor: '#d1d5db',
    beltColor: '#3f2e21',
    roughness: 0.86,
    hasCollar: false,
    hasTie: false,
    hasJacketLapels: false,
    hasHood: false,
    hasWatch: true,
    bulkScale: 0.97,
  },
  hoodie: {
    id: 'hoodie',
    name: 'Heavyweight Hoodie',
    summary: 'Matte slate pullover hoodie with structured collar hood & dark utility trousers.',
    topColor: '#2c3746',
    undershirtColor: '#1e293b',
    pantsColor: '#22262d',
    shoeColor: '#1f242b',
    beltColor: '#27272a',
    roughness: 0.9,
    hasCollar: false,
    hasTie: false,
    hasJacketLapels: false,
    hasHood: true,
    hasWatch: true,
    bulkScale: 1.07,
  },
  winter_jacket: {
    id: 'winter_jacket',
    name: 'Alpine Winter Jacket',
    summary: 'Insulated Frost Foothills field parka with high storm collar & heavy trail boots.',
    topColor: '#1e3a4c',
    undershirtColor: '#334155',
    pantsColor: '#29303b',
    shoeColor: '#2e2118',
    beltColor: '#2b1e16',
    roughness: 0.74,
    hasCollar: true,
    hasTie: false,
    hasJacketLapels: true,
    hasHood: true,
    hasWatch: true,
    bulkScale: 1.1,
  },
  outdoor_adventure: {
    id: 'outdoor_adventure',
    name: 'Outdoor Adventure Gear',
    summary: 'Earth brown waxed canvas field coat, khaki cargo pants & waterproof boots.',
    topColor: '#5c4033',
    undershirtColor: '#44403c',
    pantsColor: '#7a6c55',
    shoeColor: '#36261b',
    beltColor: '#3f2718',
    roughness: 0.84,
    hasCollar: true,
    hasTie: false,
    hasJacketLapels: true,
    hasHood: false,
    hasWatch: true,
    bulkScale: 1.05,
  },
};

export const OUTFIT_LIST: OutfitDef[] = Object.values(OUTFIT_CATALOG);
