import { CharacterActionState, FacialExpression } from './types';

export interface LocomotionSnapshot {
  actionState: CharacterActionState;
  velX: number;
  velZ: number;
  vy: number;
  grounded: boolean;
  isCrouching: boolean;
  isCrawling: boolean;
  isSprinting: boolean;
  isSwimming: boolean;
  isDiving: boolean;
  isClimbing: boolean;
  isSitting: boolean;
  isInCover: boolean;
  isBlocking: boolean;
  inWaterDepth: number;
  fallPeakY: number;
  actionTimer: number;
  actionDuration: number;
  hitFlashTimer: number;
  meleeComboStep: 0 | 1 | 2;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export function createInitialLocomotion(): LocomotionSnapshot {
  return {
    actionState: 'idle',
    velX: 0,
    velZ: 0,
    vy: 0,
    grounded: true,
    isCrouching: false,
    isCrawling: false,
    isSprinting: false,
    isSwimming: false,
    isDiving: false,
    isClimbing: false,
    isSitting: false,
    isInCover: false,
    isBlocking: false,
    inWaterDepth: 0,
    fallPeakY: 0,
    actionTimer: 0,
    actionDuration: 0,
    hitFlashTimer: 0,
    meleeComboStep: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
  };
}

export interface LocomotionInput {
  moveX: number; // -1..1 camera-right
  moveZ: number; // -1..1 camera-forward
  inputMag: number; // 0..1 analog magnitude (lets joystick slow walk vs jog)
  wantsSprint: boolean;
  wantsFastWalk?: boolean;
  wantsAim: boolean;
  wantsBlock: boolean;
  camYaw: number;
  health: number;
  stamina: number;
  waterSurfaceY: number;
  groundY: number;
  playerY: number;
}

export interface GaitTargetResult {
  targetSpeed: number;
  targetVelX: number;
  targetVelZ: number;
  nextState: CharacterActionState;
  moveDirX: number;
  moveDirZ: number;
}

/**
 * Pure locomotion gait & speed resolver supporting:
 * Idle, Slow Walk, Walk, Fast Walk, Jog, Sprint, Backward/Strafe, Crouch/Sneak, Crawl, Swim, Dive, Cover, Block.
 */
export function resolveGaitAndState(
  loco: LocomotionSnapshot,
  input: LocomotionInput,
): GaitTargetResult {
  const depth = input.waterSurfaceY - input.groundY;
  const inDeepWater = depth > 1.05;

  // Timed override states (roll, dodge, melee, vault, hit_react, knockdown, get_up, enter_vehicle, exit_vehicle)
  const lockedStates: CharacterActionState[] = [
    'roll',
    'dodge',
    'melee_punch',
    'melee_kick',
    'vault',
    'hit_react',
    'knockdown',
    'get_up',
    'enter_vehicle',
    'exit_vehicle',
    'sleep',
    'dead',
  ];

  // Camera-relative planar basis
  const forwardX = -Math.sin(input.camYaw);
  const forwardZ = -Math.cos(input.camYaw);
  const rightX = Math.cos(input.camYaw);
  const rightZ = -Math.sin(input.camYaw);

  const rawLen = Math.hypot(input.moveX, input.moveZ);
  const nx = rawLen > 0.001 ? input.moveX / Math.max(1, rawLen) : 0;
  const nz = rawLen > 0.001 ? input.moveZ / Math.max(1, rawLen) : 0;

  const moveDirX = forwardX * nz + rightX * nx;
  const moveDirZ = forwardZ * nz + rightZ * nx;
  const mag = Math.min(1, Math.max(input.inputMag, Math.min(1, rawLen)));

  if (lockedStates.includes(loco.actionState) && loco.actionTimer > 0) {
    const rollSpeed =
      loco.actionState === 'roll'
        ? 6.4
        : loco.actionState === 'dodge'
          ? 5.6
          : loco.actionState === 'vault'
            ? 4.8
            : 0;
    return {
      targetSpeed: rollSpeed,
      targetVelX: moveDirX * rollSpeed,
      targetVelZ: moveDirZ * rollSpeed,
      nextState: loco.actionState,
      moveDirX,
      moveDirZ,
    };
  }

  if (loco.isSitting) {
    return { targetSpeed: 0, targetVelX: 0, targetVelZ: 0, nextState: 'sit', moveDirX, moveDirZ };
  }

  if (loco.isClimbing) {
    return {
      targetSpeed: Math.abs(nz) * 2.2,
      targetVelX: 0,
      targetVelZ: 0,
      nextState: 'climb_ladder',
      moveDirX,
      moveDirZ,
    };
  }

  const injuryMult = input.health < 25 ? 0.78 : 1.0;

  if (inDeepWater) {
    if (loco.isDiving && mag > 0.05) {
      const diveSpeed = 2.6 * injuryMult;
      return {
        targetSpeed: diveSpeed,
        targetVelX: moveDirX * diveSpeed,
        targetVelZ: moveDirZ * diveSpeed,
        nextState: 'dive',
        moveDirX,
        moveDirZ,
      };
    }
    if (mag > 0.05) {
      const swimSpeed = (input.wantsSprint && input.stamina > 5 ? 4.1 : 2.9) * injuryMult;
      return {
        targetSpeed: swimSpeed,
        targetVelX: moveDirX * swimSpeed,
        targetVelZ: moveDirZ * swimSpeed,
        nextState: loco.isDiving ? 'dive' : 'swim',
        moveDirX,
        moveDirZ,
      };
    }
    return {
      targetSpeed: 0,
      targetVelX: 0,
      targetVelZ: 0,
      nextState: loco.isDiving ? 'dive' : 'swim_idle',
      moveDirX,
      moveDirZ,
    };
  }

  if (!loco.grounded) {
    const airSpeed = mag > 0.05 ? (input.wantsSprint ? 5.6 : 4.1) * injuryMult : 0;
    return {
      targetSpeed: airSpeed,
      targetVelX: moveDirX * airSpeed,
      targetVelZ: moveDirZ * airSpeed,
      nextState: loco.vy > 0.8 ? 'jump' : 'fall',
      moveDirX,
      moveDirZ,
    };
  }

  if (loco.isBlocking && !input.wantsAim) {
    const blockMove = mag > 0.05 ? 2.1 * injuryMult : 0;
    return {
      targetSpeed: blockMove,
      targetVelX: moveDirX * blockMove,
      targetVelZ: moveDirZ * blockMove,
      nextState: 'block',
      moveDirX,
      moveDirZ,
    };
  }

  if (loco.isCrawling) {
    const crawlSpeed = mag > 0.05 ? 1.45 * injuryMult : 0;
    return {
      targetSpeed: crawlSpeed,
      targetVelX: moveDirX * crawlSpeed,
      targetVelZ: moveDirZ * crawlSpeed,
      nextState: mag > 0.05 ? 'crawl' : 'crawl_idle',
      moveDirX,
      moveDirZ,
    };
  }

  if (loco.isInCover && mag < 0.1) {
    return {
      targetSpeed: 0,
      targetVelX: 0,
      targetVelZ: 0,
      nextState: 'take_cover',
      moveDirX,
      moveDirZ,
    };
  }

  if (loco.isCrouching) {
    const sneakSpeed = mag > 0.05 ? 2.35 * mag * injuryMult : 0;
    return {
      targetSpeed: sneakSpeed,
      targetVelX: moveDirX * sneakSpeed,
      targetVelZ: moveDirZ * sneakSpeed,
      nextState: mag > 0.05 ? 'sneak' : 'crouch_idle',
      moveDirX,
      moveDirZ,
    };
  }

  if (mag <= 0.05) {
    return {
      targetSpeed: 0,
      targetVelX: 0,
      targetVelZ: 0,
      nextState: loco.actionState === 'lean_wall' ? 'lean_wall' : 'idle',
      moveDirX,
      moveDirZ,
    };
  }

  // Directional modifier: backward walking is ~0.72x, pure sideways strafing ~0.85x
  const backStrafeMult = nz < -0.2 ? 0.72 : Math.abs(nx) > 0.7 && Math.abs(nz) < 0.3 ? 0.85 : 1.0;

  if (input.wantsSprint && input.stamina > 8 && !input.wantsAim) {
    const sprintSpeed = 7.6 * backStrafeMult * injuryMult;
    return {
      targetSpeed: sprintSpeed,
      targetVelX: moveDirX * sprintSpeed,
      targetVelZ: moveDirZ * sprintSpeed,
      nextState: 'sprint',
      moveDirX,
      moveDirZ,
    };
  }

  if (input.wantsFastWalk || mag > 0.85) {
    const jogSpeed = (input.wantsAim ? 3.5 : 5.1) * backStrafeMult * injuryMult;
    return {
      targetSpeed: jogSpeed,
      targetVelX: moveDirX * jogSpeed,
      targetVelZ: moveDirZ * jogSpeed,
      nextState: input.wantsAim ? 'walk' : input.wantsFastWalk ? 'jog' : 'walk_fast',
      moveDirX,
      moveDirZ,
    };
  }

  if (mag < 0.45) {
    const slowSpeed = 2.05 * backStrafeMult * injuryMult;
    return {
      targetSpeed: slowSpeed,
      targetVelX: moveDirX * slowSpeed,
      targetVelZ: moveDirZ * slowSpeed,
      nextState: 'walk_slow',
      moveDirX,
      moveDirZ,
    };
  }

  const walkSpeed = 3.55 * backStrafeMult * injuryMult;
  return {
    targetSpeed: walkSpeed,
    targetVelX: moveDirX * walkSpeed,
    targetVelZ: moveDirZ * walkSpeed,
    nextState: 'walk',
    moveDirX,
    moveDirZ,
  };
}

/**
 * Computes fall damage upon landing from `fallHeightMeters`.
 * Rolling (`isRolling`) absorbs 50% of impact energy.
 */
export function computeFallDamage(fallHeightMeters: number, isRolling: boolean): number {
  const safeThreshold = 3.8;
  if (fallHeightMeters <= safeThreshold) return 0;
  const raw = (fallHeightMeters - safeThreshold) * 12.5;
  const mitigated = isRolling ? raw * 0.5 : raw;
  return Math.round(Math.max(0, Math.min(100, mitigated)));
}

/**
 * Derives realistic facial expression automatically from protagonist state unless manually overridden.
 */
export function resolveFacialExpression(params: {
  override?: FacialExpression | 'auto';
  isTalking: boolean;
  hitFlashTimer: number;
  health: number;
  wantedLevel: number;
  actionState: CharacterActionState;
  isAiming: boolean;
  recentPositiveEvent: boolean;
}): FacialExpression {
  if (params.override && params.override !== 'auto') {
    return params.override;
  }
  if (params.isTalking) return 'talking';
  if (params.hitFlashTimer > 0 || params.actionState === 'hit_react' || params.actionState === 'knockdown') {
    return 'pain';
  }
  if (params.actionState === 'fall') return 'fear';
  if (params.actionState === 'melee_punch' || params.actionState === 'melee_kick' || params.isAiming) {
    return 'angry';
  }
  if (params.health < 28) return 'sad';
  if (params.wantedLevel >= 3) return 'fear';
  if (params.recentPositiveEvent) return 'smiling';
  return 'normal';
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Ray-vs-AABB slab intersection returning normalized t in [0, 1] along segment from anchor to desired camera.
 * Keeps third-person camera from clipping inside walls/buildings.
 */
export function computeCameraObstructionT(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  colliders: AabbCollider[],
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  let bestT = 1.0;

  for (const box of colliders) {
    let tMin = 0.0;
    let tMax = bestT;

    const axes: [number, number, number, number][] = [
      [ax, dx, box.minX, box.maxX],
      [ay, dy, box.minY, box.maxY],
      [az, dz, box.minZ, box.maxZ],
    ];

    let hit = true;
    for (const [orig, dir, bMin, bMax] of axes) {
      if (Math.abs(dir) < 1e-6) {
        if (orig < bMin || orig > bMax) {
          hit = false;
          break;
        }
      } else {
        const inv = 1 / dir;
        let t1 = (bMin - orig) * inv;
        let t2 = (bMax - orig) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) {
          hit = false;
          break;
        }
      }
    }

    if (hit && tMin >= 0.08 && tMin < bestT) {
      bestT = Math.max(0.18, tMin - 0.06);
    }
  }

  return bestT;
}
