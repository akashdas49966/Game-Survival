import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraObstructionT,
  computeFallDamage,
  createInitialLocomotion,
  resolveFacialExpression,
  resolveGaitAndState,
} from './characterController';
import { OUTFIT_CATALOG, OUTFIT_LIST } from './outfits';

test('OUTFIT_CATALOG provides all 8 protagonist outfits starting with Classic Navy Polo', () => {
  assert.equal(OUTFIT_LIST.length, 8);
  assert.equal(OUTFIT_CATALOG.navy_polo.topColor, '#132238');
  assert.equal(OUTFIT_CATALOG.navy_polo.hasWatch, true);
  assert.equal(OUTFIT_CATALOG.business_suit.hasTie, true);
  assert.equal(OUTFIT_CATALOG.hoodie.hasHood, true);
});

test('resolveGaitAndState transitions smoothly across idle, walk, sprint, crouch, crawl, and swim', () => {
  const loco = createInitialLocomotion();
  const baseInput = {
    moveX: 0,
    moveZ: 0,
    inputMag: 0,
    wantsSprint: false,
    wantsAim: false,
    wantsBlock: false,
    camYaw: 0,
    health: 100,
    stamina: 100,
    waterSurfaceY: -0.38,
    groundY: 0,
    playerY: 0,
  };

  assert.equal(resolveGaitAndState(loco, baseInput).nextState, 'idle');

  const slowWalk = resolveGaitAndState(loco, { ...baseInput, moveZ: 0.3, inputMag: 0.3 });
  assert.equal(slowWalk.nextState, 'walk_slow');
  assert.ok(slowWalk.targetSpeed < 2.5);

  const walk = resolveGaitAndState(loco, { ...baseInput, moveZ: 0.65, inputMag: 0.65 });
  assert.equal(walk.nextState, 'walk');

  const sprint = resolveGaitAndState(loco, {
    ...baseInput,
    moveZ: 1,
    inputMag: 1,
    wantsSprint: true,
  });
  assert.equal(sprint.nextState, 'sprint');
  assert.ok(sprint.targetSpeed > 7);

  loco.isCrouching = true;
  assert.equal(resolveGaitAndState(loco, { ...baseInput, moveZ: 1, inputMag: 1 }).nextState, 'sneak');

  loco.isCrouching = false;
  loco.isCrawling = true;
  assert.equal(resolveGaitAndState(loco, { ...baseInput, moveZ: 1, inputMag: 1 }).nextState, 'crawl');

  loco.isCrawling = false;
  const swim = resolveGaitAndState(loco, {
    ...baseInput,
    moveZ: 1,
    inputMag: 1,
    groundY: -2.0,
    playerY: -1.5,
  });
  assert.equal(swim.nextState, 'swim');
});

test('computeFallDamage deals zero under safe drop and mitigates 50% when rolling', () => {
  assert.equal(computeFallDamage(2.5, false), 0);
  const hard = computeFallDamage(7.8, false);
  const rolled = computeFallDamage(7.8, true);
  assert.ok(hard > 30);
  assert.equal(rolled, Math.round(hard * 0.5));
});

test('computeCameraObstructionT pulls camera inward when building wall intersects sightline', () => {
  const colliders = [{ minX: -10, maxX: -2, minY: 0, maxY: 6, minZ: 4, maxZ: 12 }];
  // Anchor at (0, 1.6, 8) looking toward camera at (-12, 1.8, 8) -> crosses wall at x=-2
  const t = computeCameraObstructionT(0, 1.6, 8, -12, 1.8, 8, colliders);
  assert.ok(t < 0.35 && t >= 0.18);

  // Unobstructed ray returns 1.0
  const clearT = computeCameraObstructionT(0, 1.6, 8, 8, 2.5, 8, colliders);
  assert.equal(clearT, 1.0);
});

test('resolveFacialExpression responds dynamically to dialogue, injury, combat, and overrides', () => {
  assert.equal(
    resolveFacialExpression({
      override: 'auto',
      isTalking: true,
      hitFlashTimer: 0,
      health: 90,
      wantedLevel: 0,
      actionState: 'idle',
      isAiming: false,
      recentPositiveEvent: false,
    }),
    'talking',
  );
  assert.equal(
    resolveFacialExpression({
      override: 'auto',
      isTalking: false,
      hitFlashTimer: 0.1,
      health: 90,
      wantedLevel: 0,
      actionState: 'hit_react',
      isAiming: false,
      recentPositiveEvent: false,
    }),
    'pain',
  );
  assert.equal(
    resolveFacialExpression({
      override: 'smiling',
      isTalking: false,
      hitFlashTimer: 0.1,
      health: 90,
      wantedLevel: 0,
      actionState: 'hit_react',
      isAiming: false,
      recentPositiveEvent: false,
    }),
    'smiling',
  );
});
