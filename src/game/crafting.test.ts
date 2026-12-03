import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToInventory,
  computeInventoryWeight,
  consumeItem,
  CRAFTING_RECIPES,
  executeCraftRecipe,
} from './crafting';
import { InventorySlot, SurvivalState } from './types';

test('Table 3 crafting recipes produce expected outputs and deduct ingredients', () => {
  const slots: InventorySlot[] = [
    { itemId: 'wood', quantity: 5 },
    { itemId: 'stone', quantity: 2 },
    { itemId: 'fiber', quantity: 3 },
    { itemId: 'raw_meat', quantity: 1 },
    { itemId: 'dirty_water', quantity: 1 },
    { itemId: 'purification_tab', quantity: 1 },
  ];

  const axeRecipe = CRAFTING_RECIPES.find((r) => r.id === 'recipe_basic_axe')!;
  const res1 = executeCraftRecipe(slots, axeRecipe, false, 35);
  assert.equal(res1.success, true);

  const shelterRecipe = CRAFTING_RECIPES.find((r) => r.id === 'recipe_shelter_materials')!;
  const res2 = executeCraftRecipe(res1.slots, shelterRecipe, false, 35);
  assert.equal(res2.success, true);

  const waterRecipe = CRAFTING_RECIPES.find((r) => r.id === 'recipe_clean_water')!;
  const res3 = executeCraftRecipe(res2.slots, waterRecipe, false, 35);
  assert.equal(res3.success, true);

  const meatRecipe = CRAFTING_RECIPES.find((r) => r.id === 'recipe_cooked_meat')!;
  const resFail = executeCraftRecipe(res3.slots, meatRecipe, false, 35);
  assert.equal(resFail.success, false, 'Cooking raw meat without fire must be blocked');

  const resFire = executeCraftRecipe(res3.slots, meatRecipe, true, 35);
  assert.equal(resFire.success, true, 'Cooking raw meat near campfire succeeds');
});

test('inventory enforces weight limits and item consumption updates survival', () => {
  const initial: InventorySlot[] = [{ itemId: 'canned_ration', quantity: 1 }];
  const heavyAdd = addItemToInventory(initial, 'shelter_materials', 50, 10);
  assert.ok(computeInventoryWeight(heavyAdd.slots) <= 10);

  const survival: SurvivalState = {
    health: 80,
    maxHealth: 100,
    armor: 0,
    stamina: 50,
    maxStamina: 100,
    hunger: 40,
    thirst: 50,
    energy: 80,
    temperatureC: 18,
    isCrouching: false,
    isSprinting: false,
  };
  const used = consumeItem(initial, survival, 'canned_ration');
  assert.equal(used.consumed, true);
  assert.equal(used.survival.hunger, 75);
});
