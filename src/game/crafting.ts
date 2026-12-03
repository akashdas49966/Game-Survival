import { CraftingRecipe, InventorySlot, ItemDef, SurvivalState } from './types';

export const ITEM_CATALOG: Record<string, ItemDef> = {
  wood: {
    id: 'wood',
    name: 'Timber Wood',
    category: 'Material',
    weight: 0.8,
    maxStack: 20,
    description: 'Harvested logs for campfires, tools, and wooden shelters.',
  },
  stone: {
    id: 'stone',
    name: 'Field Stone',
    category: 'Material',
    weight: 1.0,
    maxStack: 20,
    description: 'Solid river stones used for axes and fire rings.',
  },
  fiber: {
    id: 'fiber',
    name: 'Plant Fiber',
    category: 'Material',
    weight: 0.2,
    maxStack: 30,
    description: 'Tough forest reeds used for lashing and shelter insulation.',
  },
  raw_meat: {
    id: 'raw_meat',
    name: 'Raw Venison',
    category: 'Food',
    weight: 0.6,
    maxStack: 10,
    description: 'Fresh game meat. Cook over a campfire before eating.',
    hungerRestore: 10,
  },
  cooked_meat: {
    id: 'cooked_meat',
    name: 'Cooked Meat',
    category: 'Food',
    weight: 0.5,
    maxStack: 10,
    description: 'Hot roasted meat. Restores 42% hunger and 10 HP.',
    hungerRestore: 42,
    healthRestore: 10,
  },
  canned_ration: {
    id: 'canned_ration',
    name: 'Field Ration',
    category: 'Food',
    weight: 0.4,
    maxStack: 10,
    description: 'Preserved provisions. Restores 35% hunger.',
    hungerRestore: 35,
  },
  dirty_water: {
    id: 'dirty_water',
    name: 'River Water',
    category: 'Water',
    weight: 0.5,
    maxStack: 8,
    description: 'Unfiltered river water. Purify before drinking to avoid illness.',
    thirstRestore: 18,
  },
  purification_tab: {
    id: 'purification_tab',
    name: 'Purification Tablet',
    category: 'Medical',
    weight: 0.05,
    maxStack: 20,
    description: 'Water treatment tablet for purifying river water.',
  },
  clean_water: {
    id: 'clean_water',
    name: 'Clean Water',
    category: 'Water',
    weight: 0.5,
    maxStack: 8,
    description: 'Pure drinking water. Restores 48% thirst and 15% stamina.',
    thirstRestore: 48,
    staminaRestore: 15,
  },
  bandage: {
    id: 'bandage',
    name: 'Field Bandage',
    category: 'Medical',
    weight: 0.15,
    maxStack: 10,
    description: 'Stops bleeding and restores 35 HP.',
    healthRestore: 35,
  },
  basic_axe: {
    id: 'basic_axe',
    name: 'Basic Axe',
    category: 'Tool',
    weight: 1.5,
    maxStack: 1,
    description: 'Hand-crafted axe for faster timber gathering.',
  },
  shelter_materials: {
    id: 'shelter_materials',
    name: 'Shelter Materials',
    category: 'Material',
    weight: 2.2,
    maxStack: 5,
    description: 'Bundled frame and thatch ready to construct a field shelter.',
  },
  campfire_kit: {
    id: 'campfire_kit',
    name: 'Campfire Kit',
    category: 'Tool',
    weight: 1.4,
    maxStack: 3,
    description: 'Ready-to-light campfire ring for warmth and cooking.',
  },
  repair_kit: {
    id: 'repair_kit',
    name: 'Vehicle Repair Kit',
    category: 'Tool',
    weight: 1.8,
    maxStack: 3,
    description: 'Restores 45% structural integrity to your vehicle.',
  },
  family_ledger: {
    id: 'family_ledger',
    name: 'Reed Family Ledger',
    category: 'Quest',
    weight: 0.3,
    maxStack: 1,
    description: 'Old financial records linking New Haven’s syndicate to Green Valley.',
  },
};

/**
 * Exact Table 3 Crafting Recipes + essential survival field craft.
 */
export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'recipe_basic_axe',
    name: 'Basic Axe',
    outputId: 'basic_axe',
    outputQty: 1,
    ingredients: [
      { itemId: 'wood', quantity: 2 },
      { itemId: 'stone', quantity: 2 },
    ],
    description: 'Table 3 Recipe: Wood + Stone -> Basic Axe',
  },
  {
    id: 'recipe_shelter_materials',
    name: 'Shelter Materials',
    outputId: 'shelter_materials',
    outputQty: 1,
    ingredients: [
      { itemId: 'wood', quantity: 3 },
      { itemId: 'fiber', quantity: 3 },
    ],
    isBuildable: 'shelter',
    description: 'Table 3 Recipe: Wood + Fiber -> Shelter Materials',
  },
  {
    id: 'recipe_cooked_meat',
    name: 'Cooked Meat',
    outputId: 'cooked_meat',
    outputQty: 1,
    ingredients: [{ itemId: 'raw_meat', quantity: 1 }],
    requiresFire: true,
    description: 'Table 3 Recipe: Raw Meat + Fire -> Cooked Meat',
  },
  {
    id: 'recipe_clean_water',
    name: 'Clean Water',
    outputId: 'clean_water',
    outputQty: 1,
    ingredients: [
      { itemId: 'dirty_water', quantity: 1 },
      { itemId: 'purification_tab', quantity: 1 },
    ],
    description: 'Table 3 Recipe: Dirty Water + Purification -> Clean Water',
  },
  {
    id: 'recipe_campfire_kit',
    name: 'Campfire Kit',
    outputId: 'campfire_kit',
    outputQty: 1,
    ingredients: [
      { itemId: 'wood', quantity: 2 },
      { itemId: 'stone', quantity: 1 },
    ],
    isBuildable: 'campfire',
    description: 'Build a campfire ring for cooking meat and staying warm.',
  },
  {
    id: 'recipe_bandage',
    name: 'Field Bandage',
    outputId: 'bandage',
    outputQty: 1,
    ingredients: [{ itemId: 'fiber', quantity: 3 }],
    description: 'Weave clean plant fibers into a field dressing.',
  },
];

export function computeInventoryWeight(slots: InventorySlot[]): number {
  let total = 0;
  for (const s of slots) {
    const def = ITEM_CATALOG[s.itemId];
    if (def) total += def.weight * s.quantity;
  }
  return Math.round(total * 100) / 100;
}

export function getItemCount(slots: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of slots) {
    if (s.itemId === itemId) total += s.quantity;
  }
  return total;
}

export function addItemToInventory(
  slots: InventorySlot[],
  itemId: string,
  quantity: number,
  maxWeight: number,
): { slots: InventorySlot[]; added: number; reason?: string } {
  const def = ITEM_CATALOG[itemId];
  if (!def || quantity <= 0) return { slots, added: 0, reason: 'Invalid item' };

  const currentWeight = computeInventoryWeight(slots);
  const availableWeight = Math.max(0, maxWeight - currentWeight);
  const maxAddByWeight = def.weight > 0 ? Math.floor((availableWeight + 0.0001) / def.weight) : quantity;
  const toAdd = Math.min(quantity, maxAddByWeight);

  if (toAdd <= 0) {
    return { slots, added: 0, reason: 'Inventory weight capacity reached' };
  }

  const next = slots.map((s) => ({ ...s }));
  let remaining = toAdd;

  // Fill existing stacks first
  for (const slot of next) {
    if (slot.itemId === itemId && slot.quantity < def.maxStack) {
      const space = def.maxStack - slot.quantity;
      const push = Math.min(space, remaining);
      slot.quantity += push;
      remaining -= push;
      if (remaining === 0) break;
    }
  }

  // Create new stacks
  while (remaining > 0) {
    const push = Math.min(def.maxStack, remaining);
    next.push({ itemId, quantity: push });
    remaining -= push;
  }

  return { slots: next, added: toAdd };
}

export function removeItemFromInventory(
  slots: InventorySlot[],
  itemId: string,
  quantity: number,
): { slots: InventorySlot[]; removed: boolean } {
  if (getItemCount(slots, itemId) < quantity) {
    return { slots, removed: false };
  }
  let remaining = quantity;
  const next: InventorySlot[] = [];
  for (const slot of slots) {
    if (slot.itemId === itemId && remaining > 0) {
      const take = Math.min(slot.quantity, remaining);
      const left = slot.quantity - take;
      remaining -= take;
      if (left > 0) next.push({ itemId: slot.itemId, quantity: left });
    } else {
      next.push({ ...slot });
    }
  }
  return { slots: next, removed: true };
}

export function canCraftRecipe(
  slots: InventorySlot[],
  recipe: CraftingRecipe,
  nearFire: boolean,
): { ok: boolean; reason?: string } {
  if (recipe.requiresFire && !nearFire) {
    return { ok: false, reason: 'Requires an active campfire nearby' };
  }
  for (const ing of recipe.ingredients) {
    if (getItemCount(slots, ing.itemId) < ing.quantity) {
      const name = ITEM_CATALOG[ing.itemId]?.name ?? ing.itemId;
      return { ok: false, reason: `Need ${ing.quantity}x ${name}` };
    }
  }
  return { ok: true };
}

export function executeCraftRecipe(
  slots: InventorySlot[],
  recipe: CraftingRecipe,
  nearFire: boolean,
  maxWeight: number,
): { slots: InventorySlot[]; success: boolean; message: string } {
  const check = canCraftRecipe(slots, recipe, nearFire);
  if (!check.ok) {
    return { slots, success: false, message: check.reason ?? 'Cannot craft' };
  }
  let updated = slots;
  for (const ing of recipe.ingredients) {
    const res = removeItemFromInventory(updated, ing.itemId, ing.quantity);
    updated = res.slots;
  }
  const addRes = addItemToInventory(updated, recipe.outputId, recipe.outputQty, maxWeight);
  if (addRes.added < recipe.outputQty) {
    return { slots, success: false, message: addRes.reason ?? 'Too heavy' };
  }
  return {
    slots: addRes.slots,
    success: true,
    message: `Crafted ${recipe.outputQty}x ${recipe.name}`,
  };
}

export function consumeItem(
  slots: InventorySlot[],
  survival: SurvivalState,
  itemId: string,
): { slots: InventorySlot[]; survival: SurvivalState; consumed: boolean; message: string } {
  const def = ITEM_CATALOG[itemId];
  if (!def || (!def.hungerRestore && !def.thirstRestore && !def.healthRestore && !def.staminaRestore)) {
    return { slots, survival, consumed: false, message: 'Item cannot be consumed' };
  }
  const rem = removeItemFromInventory(slots, itemId, 1);
  if (!rem.removed) {
    return { slots, survival, consumed: false, message: 'Out of item' };
  }

  // Dirty water hydrates slightly less safely if raw
  const healthDelta =
    itemId === 'dirty_water' ? -6 : itemId === 'raw_meat' ? -10 : def.healthRestore ?? 0;

  const nextSurvival: SurvivalState = {
    ...survival,
    hunger: Math.min(100, Math.max(0, survival.hunger + (def.hungerRestore ?? 0))),
    thirst: Math.min(100, Math.max(0, survival.thirst + (def.thirstRestore ?? 0))),
    health: Math.min(survival.maxHealth, Math.max(1, survival.health + healthDelta)),
    stamina: Math.min(survival.maxStamina, survival.stamina + (def.staminaRestore ?? 0)),
  };

  return {
    slots: rem.slots,
    survival: nextSurvival,
    consumed: true,
    message:
      itemId === 'dirty_water'
        ? 'Drank unfiltered river water (-6 HP)'
        : `Used ${def.name}`,
  };
}
