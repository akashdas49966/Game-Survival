import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultGameState,
  loadGameFromSlot,
  saveGameToSlot,
  StorageLike,
} from './saveSystem';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, val: string) {
    this.map.set(key, val);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

test('saveGameToSlot and loadGameFromSlot persist state and recover from backup on corruption', () => {
  const storage = new MemoryStorage();
  const state = createDefaultGameState();
  state.cash = 4250;
  state.playerPos.x = 12.5;

  const res1 = saveGameToSlot('slot_1', state, storage);
  assert.equal(res1.ok, true);

  // Save a second time so backup exists
  state.cash = 5100;
  const res2 = saveGameToSlot('slot_1', state, storage);
  assert.equal(res2.ok, true);

  // Corrupt primary key
  storage.setItem('last_frontier_save_slot_1', '{not-valid-json');
  const loaded = loadGameFromSlot('slot_1', storage);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.recoveredFromBackup, true);
  assert.equal(loaded.data?.cash, 4250);
});
