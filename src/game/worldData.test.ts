import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRegionAt,
  groundHeightAt,
  isInRiverWater,
  isOnBridge,
  resolveCircleCollisions,
} from './worldData';

test('spawn point (-24, 8) is clear of static colliders and on flat Green Valley ground', () => {
  const res = resolveCircleCollisions(-24, 8, 0.5);
  assert.equal(res.collided, false);
  assert.equal(getRegionAt(-24, 8), 'Green Valley');
  const h = groundHeightAt(-24, 8);
  assert.ok(Math.abs(h) < 0.25, `expected flat village height near 0, got ${h}`);
});

test('river water vs bridge deck classification is accurate', () => {
  assert.equal(isOnBridge(22, 0), true);
  assert.equal(isInRiverWater(22, 0), false);
  assert.ok(groundHeightAt(22, 0) > 0, 'bridge deck should sit above water level');
  assert.equal(isInRiverWater(22 + Math.sin(30 * 0.045) * 7.5, 30), true);
  assert.ok(groundHeightAt(22 + Math.sin(30 * 0.045) * 7.5, 30) < -1.0);
});

test('region classification distinguishes Green Valley, Wild Forest, and New Haven Outskirts', () => {
  assert.equal(getRegionAt(-24, 8), 'Green Valley');
  assert.equal(getRegionAt(65, 30), 'Wild Forest');
  assert.equal(getRegionAt(-30, -68), 'New Haven Outskirts');
});
