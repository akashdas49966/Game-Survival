import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
import {
  addItemToInventory,
  consumeItem,
  CRAFTING_RECIPES,
  executeCraftRecipe,
  removeItemFromInventory,
} from '../game/crafting';
import { cloneObjectives, MISSION_CATALOG } from '../game/missions';
import { createDefaultGameState, saveGameToSlot } from '../game/saveSystem';
import {
  advanceWorldTime,
  computeAmbientTemperatureC,
  executeSleep,
  getTimeBreakdown,
} from '../game/timeWeather';
import {
  ContextPrompt,
  GameSettings,
  GameShellState,
  GameStateSnapshot,
  HudSnapshot,
  MissionObjective,
  PlacedStructure,
  TimePreset,
} from '../game/types';
import {
  GRAPHICS_PRESETS,
  REGION_PROFILES,
  WEATHER_VISUALS,
} from '../game/visualPalette';
import { WEAPON_CATALOG } from '../game/weapons';
import {
  AETHERIA_POIS,
  distanceToRoad,
  getRegionAt,
  groundHeightAt,
  isInRiverWater,
  resolveCircleCollisions,
  riverCenterXAt,
} from '../game/worldData';
import {
  ArticulatedHumanRig,
  buildArchitectureGroup,
  createHumanModel,
  createPlacedStructureMesh,
  createSedanModel,
  createWildlifeModel,
  VehicleRig,
  WildlifeRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

interface ResourceNode {
  id: string;
  kind: 'wood' | 'stone' | 'fiber';
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  cooldown: number;
}

interface NpcActor {
  id: string;
  name: string;
  role: string;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  rig: ArticulatedHumanRig;
  hp: number;
  isPolice: boolean;
  hitFlash: number;
}

interface AnimalActor {
  id: string;
  kind: 'deer' | 'wolf';
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  hp: number;
  maxHp: number;
  rig: WildlifeRig;
  hitFlash: number;
  respawnTimer: number;
  harvested: boolean;
}

// Reusable scratch math helpers (zero per-frame GC allocations)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

export class LastFrontierEngine {
  private mountEl: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private windowLightsMat!: THREE.MeshStandardMaterial;
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private riverMesh!: THREE.Mesh;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private lightningTimer = 0;
  private tracerLine!: THREE.Line;
  private tracerTimer = 0;

  private playerRig!: ArticulatedHumanRig;
  private vehicleRig!: VehicleRig;
  private trafficRig!: VehicleRig;
  private policeCarRig!: VehicleRig;
  private policeCarState = { x: -18, z: -85, rotY: 0, speed: 0 };
  private trafficState = { progress: 0 };

  private npcs: NpcActor[] = [];
  private animals: AnimalActor[] = [];
  private resourceNodes: ResourceNode[] = [];
  private structureMeshes = new Map<string, THREE.Group>();
  private worldCampfirePos: { x: number; z: number }[] = [{ x: 65, z: 40 }];

  private state: GameStateSnapshot;
  private shellState: GameShellState = 'title';
  private dialogueState: { speaker: string; lines: string[]; index: number; npcId: string } | null =
    null;
  private notification: { title: string; subtitle: string; timer: number } | null = null;
  private activeContextPrompt: ContextPrompt | null = null;

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDown = false;
  private rightMouseDown = false;
  private camYaw = Math.PI * 0.25;
  private camPitch = 0.28;
  private camCurrentPos = new THREE.Vector3(-28, 4, 14);
  private camLookTarget = new THREE.Vector3(-24, 1.5, 8);
  private cameraShakeTrauma = 0;
  private recoilPitchOffset = 0;
  private playerVy = 0;
  private playerGrounded = true;
  private walkPhase = 0;
  private footstepAccum = 0;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private timeScale = 1;
  private autosaveTimer = 0;
  private hudEmitAccum = 0;
  private titleOrbitAngle = 0;
  private cockpitCam = false;

  // Touch input state
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFiring = false;

  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  constructor(mountEl: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.mountEl = mountEl;
    this.onHudUpdate = onHudUpdate;
    this.state = createDefaultGameState();

    this.initRendererAndScene();
    this.buildEnvironment();
    this.buildActors();
    this.syncAppearance();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareGl();
    const width = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.mountEl.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8bb4d9');
    this.scene.fog = new THREE.FogExp2('#9ab8d4', 0.0085);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 320);

    // Mandatory studio environment reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Warm Sun Key Light + Cool Hemisphere Fill
    this.hemiLight = new THREE.HemisphereLight('#a8d0f0', '#4f4a3c', 0.65);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1d6', 1.65);
    this.sunLight.position.set(45, 65, 35);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight, this.sunLight.target);
  }

  private buildEnvironment() {
    // 1. Sculpted Terrain Mesh (240x240m) with vertex biome coloring + micro bump
    const segs = 96;
    const size = 240;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);

      const rx = riverCenterXAt(z);
      const distRiver = Math.abs(x - rx);
      if (z > 62) {
        // Frost Foothills (Ice Blue & Cloud White snow caps)
        color.set(y > 3.5 ? '#E9EDF0' : '#A9C9DA');
      } else if (x < -54 && z > -42) {
        // Industrial Frontier (Sand Beige & Industrial Rust)
        color.set((x + z) % 14 > 0 ? '#C4A477' : '#995B3D');
      } else if (distRiver < 8.5) {
        color.set('#79543B'); // Riverbed Earth Brown
      } else if (x > 30) {
        color.set(y > 2.2 ? '#294B36' : '#287A58'); // Wild Forest Green & Emerald
      } else if (z < -45) {
        color.set('#626B75'); // New Haven Outskirts Slate Grey
      } else {
        color.set('#638B4E'); // Green Valley Natural Green
      }
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainMap,
      vertexColors: true,
      bumpMap: this.textures.terrainBump,
      bumpScale: 0.16,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 2. Flowing River Surface (y = -0.35)
    const riverGeo = new THREE.PlaneGeometry(18, 220, 12, 60);
    riverGeo.rotateX(-Math.PI / 2);
    const rPos = riverGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const lx = rPos.getX(i);
      const lz = rPos.getZ(i);
      rPos.setX(i, lx + riverCenterXAt(lz));
    }
    riverGeo.computeVertexNormals();
    const riverMat = new THREE.MeshStandardMaterial({
      color: '#255c72',
      roughness: 0.18,
      metalness: 0.35,
      bumpMap: this.textures.waterBump,
      bumpScale: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    this.riverMesh = new THREE.Mesh(riverGeo, riverMat);
    this.riverMesh.position.y = -0.38;
    this.riverMesh.receiveShadow = true;
    this.scene.add(this.riverMesh);

    // 3. Connected Asphalt Roads (offset Y >= 0.03 above flat roadbed to prevent Z-fighting)
    const roadMatEW = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      color: 0xffffff,
      roughness: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // Main E-W Road (-64 to +34, excluding bridge center where timber bridge sits)
    const ewRoadWest = new THREE.Mesh(new THREE.PlaneGeometry(76, 7.2), roadMatEW);
    ewRoadWest.rotation.x = -Math.PI / 2;
    ewRoadWest.rotation.z = Math.PI / 2; // Align lane stripes E-W
    // Instead of rotating UV, let's build road with proper dimensions and repeat
    ewRoadWest.geometry.dispose();
    const makeRoadStrip = (len: number, width: number, x: number, z: number, rotY: number) => {
      const g = new THREE.PlaneGeometry(width, len);
      g.rotateX(-Math.PI / 2);
      const m = roadMatEW.clone();
      m.map = this.textures.asphaltMap.clone();
      m.map.repeat.set(1, Math.max(1, len / 10));
      m.map.needsUpdate = true;
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, 0.04, z);
      mesh.rotation.y = rotY;
      mesh.receiveShadow = true;
      this.roadMaterials.push(m);
      this.scene.add(mesh);
    };

    makeRoadStrip(76, 6.8, -26, 0, Math.PI / 2); // Village W to Bridge approach
    makeRoadStrip(52, 6.4, 58, 0, Math.PI / 2); // Bridge East into Wild Forest
    makeRoadStrip(152, 6.8, -18, -15, 0); // N-S Avenue to New Haven Outskirts & Bank

    // Clean paved intersection apron at (-18, 0) so lane markings don't collide
    const interMat = new THREE.MeshStandardMaterial({
      color: '#2b2d30',
      roughness: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const interGeo = new THREE.PlaneGeometry(7.0, 7.0);
    interGeo.rotateX(-Math.PI / 2);
    const interMesh = new THREE.Mesh(interGeo, interMat);
    interMesh.position.set(-18, 0.055, 0);
    interMesh.receiveShadow = true;
    this.roadMaterials.push(interMat);
    this.scene.add(interMesh);

    // Village Streetlights, Water Tower Landmark & Wooden Fences
    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.4 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#D6A64B',
      emissiveIntensity: 0.8,
    });
    const lampCoords: [number, number][] = [
      [-32, -4.4],
      [-4, -4.4],
      [-13.5, 11],
      [-13.5, -14],
      [-13.5, -45],
      [-13.5, -68],
    ];
    for (const [lx, lz] of lampCoords) {
      const ly = groundHeightAt(lx, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, ly, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.6, 7), poleMat);
      pole.position.y = 2.3;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), poleMat);
      arm.position.set(0, 4.5, 0.45);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), lampBulbMat);
      bulb.position.set(0, 4.42, 0.85);
      lamp.add(pole, arm, bulb);
      this.scene.add(lamp);
    }

    // Tall Green Valley Water Tower Landmark (visible in spawn & title vista)
    const tower = new THREE.Group();
    tower.position.set(-46, groundHeightAt(-46, 8), 8);
    for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8.2, 6), poleMat);
      leg.position.set(ox, 4.1, oz);
      tower.add(leg);
    }
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 3.2, 14),
      new THREE.MeshStandardMaterial({ color: '#626B75', metalness: 0.45, roughness: 0.55 }),
    );
    tank.position.y = 9.4;
    const capCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.3, 1.4, 14),
      new THREE.MeshStandardMaterial({ color: '#995B3D', roughness: 0.65 }),
    );
    capCone.position.y = 11.7;
    tower.add(tank, capCone);
    this.scene.add(tower);

    // Timber paddock fence near Barn
    const fenceMat = new THREE.MeshStandardMaterial({
      map: this.textures.timberMap,
      color: 0xffffff,
      roughness: 0.88,
    });
    for (let fz = -25; fz <= -5; fz += 4) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), fenceMat);
      post.position.set(-39, 0.55, fz);
      this.scene.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 20.5), fenceMat);
    rail.position.set(-39, 0.85, -15);
    this.scene.add(rail);

    // Dirt forest trail to Old Hunter's Cabin
    const trailMat = new THREE.MeshStandardMaterial({
      color: '#6b5642',
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const trailGeo = new THREE.PlaneGeometry(3.4, 56, 2, 16);
    trailGeo.rotateX(-Math.PI / 2);
    const tPos = trailGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const lx = tPos.getX(i);
      const lz = tPos.getZ(i);
      const t = (lz + 28) / 56;
      const wx = 33 + t * 35 + lx;
      const wz = t * 42;
      tPos.setXYZ(i, wx, groundHeightAt(wx, wz) + 0.05, wz);
    }
    trailGeo.computeVertexNormals();
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.receiveShadow = true;
    this.scene.add(trailMesh);

    // 4. Architecture & Bridge
    const arch = buildArchitectureGroup(this.textures);
    this.windowLightsMat = arch.windowLights;
    // Ground Old Hunter's Cabin to forest terrain height
    const cabinObj = arch.group.children[5];
    if (cabinObj) {
      cabinObj.position.y = groundHeightAt(69, 49.5);
    }
    this.scene.add(arch.group);

    // 5. Instanced Pine Trees in Wild Forest & Perimeter (single InstancedMesh pair!)
    const treeCoords: [number, number, number][] = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 220; i++) {
      const x = (rand() - 0.15) * 185;
      const z = (rand() - 0.5) * 185;
      if (distanceToRoad(x, z) < 8.5) continue;
      if (Math.abs(x - riverCenterXAt(z)) < 11) continue;
      // Keep village plaza open, allow village edge groves, dense in Wild Forest (x > 34)
      if (x < 28 && Math.abs(x + 22) < 38 && Math.abs(z) < 34 && rand() > 0.35) continue;
      if (Math.hypot(x + 35, z - 21) < 12 || Math.hypot(x + 31, z + 75) < 15) continue;
      if (Math.hypot(x + 47, z + 14) < 11 || Math.hypot(x + 8.5, z - 23) < 11) continue;
      const scale = 0.82 + rand() * 0.42;
      treeCoords.push([x, z, scale]);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.8, 7);
    trunkGeo.translate(0, 1.4, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3828', roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    trunkInst.castShadow = !this.isSoftwareGl;

    const canopyGeo = new THREE.ConeGeometry(1.75, 5.2, 8);
    canopyGeo.translate(0, 4.4, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
    canopyInst.castShadow = !this.isSoftwareGl;

    treeCoords.forEach(([tx, tz, sc], idx) => {
      const ty = groundHeightAt(tx, tz);
      _v1.set(tx, ty, tz);
      _euler.set(0, rand() * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _v2.set(sc, sc, sc);
      _mat4.compose(_v1, _quat, _v2);
      trunkInst.setMatrixAt(idx, _mat4);
      canopyInst.setMatrixAt(idx, _mat4);

      // Subtle tint variation across forest pines
      _c1.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.36 + rand() * 0.14, 0.21 + rand() * 0.08);
      canopyInst.setColorAt(idx, _c1);
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    this.scene.add(trunkInst, canopyInst);

    // 6. Instanced Perimeter Rocks / Boulders
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    rockGeo.translate(0, 0.45, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#6b6a65', roughness: 0.92 });
    const rockCount = 48;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const angle = (i / rockCount) * Math.PI * 2;
      const dist = 82 + (rand() - 0.5) * 20;
      const rx = Math.cos(angle) * dist;
      const rz = Math.sin(angle) * dist;
      const ry = groundHeightAt(rx, rz);
      const sc = 0.8 + rand() * 1.4;
      _v1.set(rx, ry, rz);
      _euler.set(rand(), rand(), rand());
      _quat.setFromEuler(_euler);
      _v2.set(sc * 1.2, sc * 0.8, sc);
      _mat4.compose(_v1, _quat, _v2);
      rockInst.setMatrixAt(i, _mat4);
    }
    rockInst.computeBoundingSphere();
    this.scene.add(rockInst);

    // 7. World Campfire at Old Hunter's Cabin clearing
    const cabinFire = createPlacedStructureMesh('campfire', this.textures);
    cabinFire.position.set(65, groundHeightAt(65, 40), 40);
    this.scene.add(cabinFire);

    // 8. Collectible Resource Nodes (Wood, Stone, Fiber)
    const nodeSpecs: { id: string; kind: 'wood' | 'stone' | 'fiber'; x: number; z: number }[] = [
      { id: 'res_wood_1', kind: 'wood', x: 4, z: 24 },
      { id: 'res_wood_2', kind: 'wood', x: 40, z: 12 },
      { id: 'res_wood_3', kind: 'wood', x: 52, z: -16 },
      { id: 'res_stone_1', kind: 'stone', x: -1, z: 18 },
      { id: 'res_stone_2', kind: 'stone', x: 14, z: -12 },
      { id: 'res_fiber_1', kind: 'fiber', x: -14, z: 30 },
      { id: 'res_fiber_2', kind: 'fiber', x: 38, z: -9 },
      { id: 'res_fiber_3', kind: 'fiber', x: 58, z: 28 },
    ];
    for (const spec of nodeSpecs) {
      const g = new THREE.Group();
      const y = groundHeightAt(spec.x, spec.z);
      g.position.set(spec.x, y, spec.z);
      if (spec.kind === 'wood') {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.2, 1.45, 8),
          new THREE.MeshStandardMaterial({ map: this.textures.timberMap, color: '#8b684c', roughness: 0.88 }),
        );
        log.rotation.z = Math.PI / 2;
        log.position.y = 0.2;
        const log2 = log.clone();
        log2.position.set(0.1, 0.36, 0.2);
        log2.rotation.y = 0.4;
        g.add(log, log2);
      } else if (spec.kind === 'stone') {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.45, 0),
          new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.9 }),
        );
        rock.position.y = 0.3;
        g.add(rock);
      } else {
        const bush = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 0.9, 6),
          new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.85 }),
        );
        bush.position.y = 0.45;
        g.add(bush);
      }
      this.scene.add(g);
      this.resourceNodes.push({ ...spec, y, mesh: g, cooldown: 0 });
    }

    // 9. Rain Particle Ring Buffer (Pre-allocated, hidden when sunny)
    const rainCount = 450;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.rainPositions[i * 3 + 1] = Math.random() * 18;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: '#cbd5e1',
      size: 0.14,
      transparent: true,
      opacity: 0.55,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // 10. Reusable Bullet Tracer Line
    const tracerGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const tracerMat = new THREE.LineBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.85 });
    this.tracerLine = new THREE.Line(tracerGeo, tracerMat);
    this.tracerLine.visible = false;
    this.scene.add(this.tracerLine);
  }

  private buildActors() {
    // 1. Alexander Reed (Player)
    this.playerRig = createHumanModel(this.textures.shadowDisc, {
      jacketColor: this.state.appearance.jacketColor,
      pantsColor: '#27272a',
      hairColor: '#1c1917',
      hasBeard: true,
    });
    const py = groundHeightAt(this.state.playerPos.x, this.state.playerPos.z);
    this.playerRig.root.position.set(this.state.playerPos.x, py, this.state.playerPos.z);
    this.scene.add(this.playerRig.root);

    // 2. Drivable Vanguard S4 Sedan
    this.vehicleRig = createSedanModel(this.textures.shadowDisc, this.state.vehicle.paintHex, false);
    const vy = groundHeightAt(this.state.vehicle.x, this.state.vehicle.z);
    this.vehicleRig.root.position.set(this.state.vehicle.x, vy, this.state.vehicle.z);
    this.vehicleRig.root.rotation.y = this.state.vehicle.rotationY;
    this.scene.add(this.vehicleRig.root);

    // 3. AI Civilian Traffic Car
    this.trafficRig = createSedanModel(this.textures.shadowDisc, '#7f1d1d', false);
    this.scene.add(this.trafficRig.root);

    // 4. AI Police Patrol Cruiser
    this.policeCarRig = createSedanModel(this.textures.shadowDisc, '#0f172a', true);
    this.policeCarRig.root.position.set(
      this.policeCarState.x,
      groundHeightAt(this.policeCarState.x, this.policeCarState.z),
      this.policeCarState.z,
    );
    this.scene.add(this.policeCarRig.root);

    // 5. NPCs: Marcus Vance, Elena Rostova, Officer Miller
    const npcSpecs = [
      {
        id: 'npc_marcus',
        name: 'Marcus Vance',
        role: 'Family Contact',
        x: -11.5,
        z: 15,
        jacket: '#44403c',
        pants: '#1e293b',
        isPolice: false,
      },
      {
        id: 'npc_elena',
        name: 'Elena Rostova',
        role: 'Supply Merchant',
        x: -6,
        z: 16.5,
        jacket: '#7c2d12',
        pants: '#292524',
        isPolice: false,
      },
      {
        id: 'npc_officer',
        name: 'Officer Miller',
        role: 'Aetheria Patrol',
        x: -23,
        z: -62,
        jacket: '#1e293b',
        pants: '#0f172a',
        isPolice: true,
      },
    ];
    for (const spec of npcSpecs) {
      const rig = createHumanModel(this.textures.shadowDisc, {
        jacketColor: spec.jacket,
        pantsColor: spec.pants,
        hasBeard: spec.id === 'npc_marcus',
        isPolice: spec.isPolice,
      });
      rig.weaponMount.visible = spec.isPolice;
      rig.root.position.set(spec.x, groundHeightAt(spec.x, spec.z), spec.z);
      this.scene.add(rig.root);
      this.npcs.push({
        id: spec.id,
        name: spec.name,
        role: spec.role,
        homeX: spec.x,
        homeZ: spec.z,
        x: spec.x,
        z: spec.z,
        rig,
        hp: 100,
        isPolice: spec.isPolice,
        hitFlash: 0,
      });
    }

    // 6. Wildlife: Forest Deer & Wolves
    const animalSpecs: { id: string; kind: 'deer' | 'wolf'; x: number; z: number }[] = [
      { id: 'ani_deer_1', kind: 'deer', x: 46, z: 18 },
      { id: 'ani_deer_2', kind: 'deer', x: 54, z: -22 },
      { id: 'ani_wolf_1', kind: 'wolf', x: 64, z: 10 },
    ];
    for (const spec of animalSpecs) {
      const rig = createWildlifeModel(this.textures.shadowDisc, spec.kind);
      rig.root.position.set(spec.x, groundHeightAt(spec.x, spec.z), spec.z);
      this.scene.add(rig.root);
      this.animals.push({
        id: spec.id,
        kind: spec.kind,
        homeX: spec.x,
        homeZ: spec.z,
        x: spec.x,
        z: spec.z,
        vx: 0,
        vz: 0,
        rotY: Math.random() * Math.PI * 2,
        hp: spec.kind === 'deer' ? 60 : 85,
        maxHp: spec.kind === 'deer' ? 60 : 85,
        rig,
        hitFlash: 0,
        respawnTimer: 0,
        harvested: false,
      });
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.rightMouseDown = false;
  };

  private handleVisibility = () => {
    if (document.hidden) this.handleBlur();
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.shellState !== 'playing' || this.dialogueState) return;
    if (e.button === 0) {
      this.mouseDown = true;
      if (document.pointerLockElement !== this.renderer.domElement && !this.state.settings.touchControls) {
        this.renderer.domElement.requestPointerLock?.();
      }
      this.tryAttackOrFire();
    } else if (e.button === 2) {
      this.rightMouseDown = true;
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDown = false;
    if (e.button === 2) this.rightMouseDown = false;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.shellState !== 'playing' || this.dialogueState) return;
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!locked && !this.rightMouseDown) return;
    const sens = 0.0024 * this.state.settings.cameraSensitivity;
    this.camYaw -= e.movementX * sens;
    const ySign = this.state.settings.invertY ? -1 : 1;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + e.movementY * sens * ySign,
      -0.25,
      1.05,
    );
  };

  private startLoop() {
    this.lastTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(rawDt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.update(0.016);
      this.renderer.render(this.scene, this.camera);
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(rawDt: number) {
    if (this.notification) {
      this.notification.timer -= rawDt;
      if (this.notification.timer <= 0) this.notification = null;
    }

    if (this.tracerTimer > 0) {
      this.tracerTimer -= rawDt;
      if (this.tracerTimer <= 0) this.tracerLine.visible = false;
    }

    if (this.shellState === 'title') {
      this.titleOrbitAngle += rawDt * 0.14;
      const cx = -24 + Math.cos(this.titleOrbitAngle) * 26;
      const cz = 8 + Math.sin(this.titleOrbitAngle) * 26;
      this.camera.position.set(cx, 10.5 + Math.sin(this.titleOrbitAngle * 2) * 1.5, cz);
      this.camera.lookAt(-10, 1.5, 4);
      this.updateAtmosphereAndRiver(rawDt);
      return;
    }

    if (this.shellState !== 'playing') {
      soundEngine.stopAll();
      return;
    }

    const dt = rawDt * this.timeScale;
    this.state.stats.playTimeSec += rawDt;

    // 1. World Time & Weather
    this.state.timeWeather = advanceWorldTime(this.state.timeWeather, dt);
    const inForest = getRegionAt(this.state.playerPos.x, this.state.playerPos.z) === 'Wild Forest';
    this.state.survival.temperatureC = computeAmbientTemperatureC(this.state.timeWeather, inForest);
    this.updateAtmosphereAndRiver(dt);

    // 2. Handle One-shot Keyboard Actions
    if (!this.dialogueState) {
      if (this.justPressed.has('KeyE')) this.triggerContextAction();
      if (this.justPressed.has('KeyR')) this.reloadWeapon();
      if (this.justPressed.has('KeyC')) {
        this.state.survival.isCrouching = !this.state.survival.isCrouching;
      }
      if (this.justPressed.has('KeyF')) this.tryAttackOrFire();
      if (this.justPressed.has('KeyL') && this.state.vehicle.isOccupied) {
        this.state.vehicle.headlightsOn = !this.state.vehicle.headlightsOn;
      }
      if (this.justPressed.has('KeyH') && this.state.vehicle.isOccupied) {
        soundEngine.playHorn();
      }
      if (this.justPressed.has('KeyV') && this.state.vehicle.isOccupied) {
        this.cockpitCam = !this.cockpitCam;
      }
    }
    this.justPressed.clear();

    // 3. Reload & Fire Cooldown
    if (this.fireCooldown > 0) this.fireCooldown -= rawDt;
    if (this.reloadTimer > 0) {
      this.reloadTimer -= rawDt;
      if (this.reloadTimer <= 0) {
        this.finishReload();
      }
    }
    if ((this.mouseDown || this.touchFiring) && this.state.equippedWeaponId === 'compact_smg') {
      this.tryAttackOrFire();
    }

    // 4. Player vs Vehicle Movement
    if (!this.dialogueState) {
      if (this.state.vehicle.isOccupied) {
        this.updateDriving(dt);
      } else {
        this.updatePlayerOnFoot(dt);
      }
    }

    // 5. Survival Drain & Recovery
    this.updateSurvival(dt);

    // 6. NPCs, Traffic, Police & Wildlife
    this.updateNpcs(dt);
    this.updateTraffic(dt);
    this.updatePolice(dt);
    this.updateWildlife(dt);
    this.updateResourceCooldowns(dt);

    // 7. Discovery & Mission Objectives
    this.updateDiscoveryAndMissions();

    // 8. Camera Follow + Shake
    this.updateCamera(rawDt);

    // 9. Autosave every 45s
    this.autosaveTimer += rawDt;
    if (this.autosaveTimer >= 45) {
      this.autosaveTimer = 0;
      saveGameToSlot('autosave', this.state);
    }

    // 10. Throttled HUD emission (~10Hz)
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateAtmosphereAndRiver(dt: number) {
    // Scroll river ripples smoothly
    this.textures.waterBump.offset.y -= dt * 0.18;

    const { sunElevationRad, hour24 } = getTimeBreakdown(this.state.timeWeather);
    const sunY = Math.sin(sunElevationRad);
    const sunX = Math.cos(sunElevationRad);

    this.sunLight.position.set(
      this.state.playerPos.x + sunX * 65,
      Math.max(6, sunY * 75),
      this.state.playerPos.z + 32,
    );
    this.sunLight.target.position.set(this.state.playerPos.x, 0, this.state.playerPos.z);
    this.sunLight.target.updateMatrixWorld();

    const weather = this.state.timeWeather.weather;
    const wSpec = WEATHER_VISUALS[weather];
    const region = getRegionAt(this.state.playerPos.x, this.state.playerPos.z);
    const rProf = REGION_PROFILES[region];

    // 7-phase Day-Night color curve (Sunrise, Morning, Noon, Afternoon, Sunset, Evening, Midnight)
    const dayFactor = THREE.MathUtils.clamp((sunY + 0.15) / 0.65, 0, 1);
    const sunriseSunset = THREE.MathUtils.clamp(1 - Math.abs(sunY - 0.12) * 4.5, 0, 1);
    const isEvening = hour24 >= 19 && hour24 <= 21;

    // Lightning flash during Thunderstorm
    let lightningBoost = 0;
    if (weather === 'Thunderstorm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 4 + Math.random() * 6;
        lightningBoost = 2.6;
      } else if (this.lightningTimer > 3.8) {
        lightningBoost = 1.4;
      }
    }

    this.sunLight.intensity = (0.2 + dayFactor * 1.6) * wSpec.sunMultiplier + lightningBoost;
    _c1.set('#364C6E').lerp(_c2.set('#FFF5E4'), dayFactor); // Midnight cool blue -> Noon neutral daylight
    if (sunriseSunset > 0.15) _c1.lerp(_c2.set('#D6A64B'), sunriseSunset * 0.72); // Warm Gold sunrise/sunset
    if (isEvening) _c1.lerp(_c2.set('#63547A'), 0.38); // Muted evening purple
    this.sunLight.color.copy(_c1);

    this.hemiLight.intensity = (0.28 + dayFactor * 0.52) * wSpec.ambientMultiplier;
    _c1.set('#101B2A').lerp(_c2.set('#A9C9DA'), dayFactor); // Deep Navy -> Clear Sky Blue
    this.hemiLight.color.copy(_c1);

    // Sky, Fog & Region-Aware Atmospheric Color Grading
    _c1.set('#101B2A').lerp(_c2.set(wSpec.skyTintHex), dayFactor);
    if (sunriseSunset > 0.2) _c1.lerp(_c2.set('#D69A39'), sunriseSunset * 0.45);
    if (isEvening) _c1.lerp(_c2.set('#28243E'), 0.45);
    _c1.lerp(_c2.set(rProf.fogTintHex), 0.18);

    (this.scene.background as THREE.Color).copy(_c1);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(_c1);
    fog.density = wSpec.fogDensity + rProf.fogDensityBias;
    this.renderer.toneMappingExposure = wSpec.exposure;

    // Wet road surface reflections when raining
    const roadRough = 0.84 - wSpec.roadWetness * 0.56;
    for (const rm of this.roadMaterials) {
      rm.roughness = roadRough;
      rm.metalness = wSpec.roadWetness * 0.28;
    }

    // Night window glow
    const isNight = hour24 < 6 || hour24 >= 19;
    this.windowLightsMat.emissiveIntensity = isNight ? 1.45 : 0.2;

    // Rain & Snowfall particle update
    const hasPrecip =
      weather === 'Light Rain' ||
      weather === 'Heavy Rain' ||
      weather === 'Thunderstorm' ||
      weather === 'Snowfall';
    this.rainPoints.visible = hasPrecip;
    if (hasPrecip) {
      const pMat = this.rainPoints.material as THREE.PointsMaterial;
      pMat.color.set(weather === 'Snowfall' ? '#E9EDF0' : '#cbd5e1');
      pMat.size = weather === 'Snowfall' ? 0.22 : 0.14;
      this.rainPoints.position.set(this.state.playerPos.x, 0, this.state.playerPos.z);
      const speed =
        weather === 'Snowfall' ? 3.5 : weather === 'Heavy Rain' || weather === 'Thunderstorm' ? 25 : 15;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= speed * dt;
        if (weather === 'Snowfall') {
          this.rainPositions[i] += Math.sin(this.state.stats.playTimeSec + i) * 0.6 * dt;
        }
        if (this.rainPositions[i + 1] < 0) this.rainPositions[i + 1] = 18;
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  private updatePlayerOnFoot(dt: number) {
    this.playerRig.root.visible = true;
    soundEngine.updateEngineLoop(false, 0);

    let inX = 0;
    let inZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inZ -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;

    if (Math.abs(this.touchMoveX) > 0.05 || Math.abs(this.touchMoveY) > 0.05) {
      inX += this.touchMoveX;
      inZ -= this.touchMoveY;
    }

    const inputLen = Math.hypot(inX, inZ);
    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      inputLen > 0.1 &&
      this.state.survival.stamina > 8 &&
      !this.state.survival.isCrouching;
    this.state.survival.isSprinting = wantsSprint;

    const baseSpeed = this.state.survival.isCrouching ? 2.4 : wantsSprint ? 7.4 : 4.6;
    const speed = baseSpeed * (this.state.survival.health < 25 ? 0.8 : 1.0);

    if (inputLen > 0.05) {
      const nx = inX / Math.max(1, inputLen);
      const nz = inZ / Math.max(1, inputLen);

      // Camera-relative planar movement
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const moveX = forwardX * nz + rightX * nx;
      const moveZ = forwardZ * nz + rightZ * nx;

      const nextX = this.state.playerPos.x + moveX * speed * dt;
      const nextZ = this.state.playerPos.z + moveZ * speed * dt;
      const col = resolveCircleCollisions(nextX, nextZ, 0.48);

      const movedDist = Math.hypot(col.x - this.state.playerPos.x, col.z - this.state.playerPos.z);
      this.state.playerPos.x = col.x;
      this.state.playerPos.z = col.z;
      this.state.stats.distanceWalkedM += movedDist;

      // Smoothly turn player toward move direction (or aim yaw when aiming)
      const targetRot =
        this.rightMouseDown || this.fireCooldown > 0
          ? this.camYaw + Math.PI
          : Math.atan2(moveX, moveZ);
      let diff = targetRot - this.state.playerPos.rotationY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.state.playerPos.rotationY += diff * (1 - Math.exp(-12 * dt));

      // Gait-synced leg/arm swing
      this.walkPhase += movedDist * 3.1;
      const swing = Math.sin(this.walkPhase) * (wantsSprint ? 0.72 : 0.48);
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.75;
      const isAiming = this.rightMouseDown || this.fireCooldown > 0;
      this.playerRig.rightArm.rotation.x = isAiming
        ? -1.42
        : this.state.equippedWeaponId !== 'unarmed'
          ? -0.22 + swing * 0.35
          : swing * 0.75;

      // Footsteps
      this.footstepAccum += movedDist;
      if (this.footstepAccum >= 1.45) {
        this.footstepAccum = 0;
        const surf = isInRiverWater(col.x, col.z)
          ? 'water'
          : distanceToRoad(col.x, col.z) < 3.6
            ? 'asphalt'
            : 'grass';
        soundEngine.playFootstep(surf);
      }
    } else {
      // Idle return to neutral stance
      const damp = 1 - Math.exp(-10 * dt);
      this.playerRig.leftLeg.rotation.x *= 1 - damp;
      this.playerRig.rightLeg.rotation.x *= 1 - damp;
      this.playerRig.leftArm.rotation.x *= 1 - damp;
      const isAiming = this.rightMouseDown || this.fireCooldown > 0;
      const targetRightArm = isAiming ? -1.42 : this.state.equippedWeaponId !== 'unarmed' ? -0.14 : 0;
      this.playerRig.rightArm.rotation.x += (targetRightArm - this.playerRig.rightArm.rotation.x) * damp;
    }

    // Jump & Gravity
    if (this.keys.has('Space') && this.playerGrounded) {
      this.playerVy = 6.2;
      this.playerGrounded = false;
    }
    this.playerVy -= 18 * dt;
    this.state.playerPos.y += this.playerVy * dt;
    const groundY = Math.max(-0.55, groundHeightAt(this.state.playerPos.x, this.state.playerPos.z));
    if (this.state.playerPos.y <= groundY) {
      this.state.playerPos.y = groundY;
      this.playerVy = 0;
      this.playerGrounded = true;
    }

    // Apply Crouch squash
    const crouchScale = this.state.survival.isCrouching ? 0.76 : 1.0;
    this.playerRig.bodyPivot.scale.y +=
      (crouchScale - this.playerRig.bodyPivot.scale.y) * (1 - Math.exp(-12 * dt));
    this.playerRig.weaponMount.visible =
      this.state.equippedWeaponId !== 'unarmed' && this.state.equippedWeaponId !== 'combat_knife';

    this.playerRig.root.position.set(
      this.state.playerPos.x,
      this.state.playerPos.y,
      this.state.playerPos.z,
    );
    this.playerRig.root.rotation.y = this.state.playerPos.rotationY;

    this.evaluateContextPrompt();
  }

  private updateDriving(dt: number) {
    this.playerRig.root.visible = false;
    const v = this.state.vehicle;

    let throttle = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;

    if (Math.abs(this.touchMoveY) > 0.05) throttle -= this.touchMoveY;
    if (Math.abs(this.touchMoveX) > 0.05) steer -= this.touchMoveX;

    const braking = this.keys.has('Space');
    const canDrive = v.fuel > 0 && v.health > 5;

    if (braking) {
      v.speed *= Math.max(0, 1 - 5.2 * dt);
    } else if (canDrive && Math.abs(throttle) > 0.05) {
      const accel = throttle > 0 ? 15.5 : 10.0;
      v.speed += throttle * accel * dt;
      v.fuel = Math.max(0, v.fuel - Math.abs(throttle) * 0.35 * dt);
    } else {
      v.speed *= Math.max(0, 1 - 1.45 * dt);
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -10, 26); // max ~94 km/h

    if (Math.abs(v.speed) > 0.4) {
      const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 8, 0.25, 1.0);
      const dirSign = v.speed >= 0 ? 1 : -1;
      v.rotationY += steer * 2.15 * speedFactor * dirSign * dt;
    }

    const dx = Math.sin(v.rotationY) * v.speed * dt;
    const dz = Math.cos(v.rotationY) * v.speed * dt;
    const col = resolveCircleCollisions(v.x + dx, v.z + dz, 1.45);
    if (col.collided && Math.abs(v.speed) > 5) {
      const impact = Math.abs(v.speed) * 0.9;
      v.health = Math.max(0, v.health - impact);
      v.speed *= -0.25;
      this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.45);
    }
    const moved = Math.hypot(col.x - v.x, col.z - v.z);
    v.x = col.x;
    v.z = col.z;
    v.y = Math.max(-0.4, groundHeightAt(v.x, v.z));
    this.state.stats.distanceDrivenM += moved;

    // Sync player position with occupied car
    this.state.playerPos.x = v.x;
    this.state.playerPos.y = v.y;
    this.state.playerPos.z = v.z;
    this.state.playerPos.rotationY = v.rotationY;

    this.vehicleRig.root.position.set(v.x, v.y, v.z);
    this.vehicleRig.root.rotation.y = v.rotationY;
    for (let i = 0; i < this.vehicleRig.wheels.length; i++) {
      this.vehicleRig.wheels[i].rotation.x += v.speed * dt * 2.6;
      if (i < 2) this.vehicleRig.wheels[i].rotation.y = steer * 0.35;
    }

    // Headlights
    this.vehicleRig.headlightBeam.intensity = v.headlightsOn ? 3.5 : 0;
    (this.vehicleRig.headlightLeft.material as THREE.MeshStandardMaterial).emissiveIntensity =
      v.headlightsOn ? 2.0 : 0.2;

    soundEngine.updateEngineLoop(true, Math.abs(v.speed) / 24);
    this.activeContextPrompt = {
      id: 'ctx_exit_car',
      label: '[E] Exit Sedan',
      actionType: 'exit_vehicle',
    };
  }

  private evaluateContextPrompt() {
    const px = this.state.playerPos.x;
    const pz = this.state.playerPos.z;
    let best: ContextPrompt | null = null;
    let bestDist = 3.6;

    // 1. Vehicle Enter
    const dv = Math.hypot(px - this.state.vehicle.x, pz - this.state.vehicle.z);
    if (dv < 3.6) {
      bestDist = dv;
      best = { id: 'ctx_car', label: `[E] Drive ${this.state.vehicle.name}`, actionType: 'enter_vehicle' };
    }

    // 2. NPCs
    for (const npc of this.npcs) {
      if (npc.hp <= 0 || npc.isPolice) continue;
      const d = Math.hypot(px - npc.x, pz - npc.z);
      if (d < bestDist) {
        bestDist = d;
        best = {
          id: `ctx_${npc.id}`,
          label: npc.id === 'npc_elena' ? `[E] Trade with ${npc.name}` : `[E] Talk to ${npc.name}`,
          actionType: npc.id === 'npc_elena' ? 'shop' : 'talk_npc',
          targetId: npc.id,
        };
      }
    }

    // 3. Resource Nodes
    for (const node of this.resourceNodes) {
      if (node.cooldown > 0) continue;
      const d = Math.hypot(px - node.x, pz - node.z);
      if (d < bestDist) {
        bestDist = d;
        best = {
          id: `ctx_${node.id}`,
          label: `[E] Gather ${node.kind === 'wood' ? 'Timber Wood' : node.kind === 'stone' ? 'Field Stone' : 'Plant Fiber'}`,
          actionType: 'gather_resource',
          targetId: node.id,
        };
      }
    }

    // 4. River Water Collection
    const rx = riverCenterXAt(pz);
    if (Math.abs(px - rx) < 9.5 && Math.abs(px - rx) > 4.5 && Math.abs(pz) > 5) {
      best = {
        id: 'ctx_river',
        label: '[E] Collect River Water',
        actionType: 'collect_water',
      };
    }

    // 5. Fuel Station
    if (Math.hypot(px + 8, pz + 16) < 4.5) {
      best = {
        id: 'ctx_fuel',
        label: '[E] Refuel & Service Vehicle ($40)',
        actionType: 'fuel_car',
      };
    }

    // 6. Sleep at Homestead Porch or Built Shelter
    if (Math.hypot(px + 34, pz - 15) < 4.0) {
      best = { id: 'ctx_sleep_home', label: '[E] Sleep / Rest at Homestead (+6h)', actionType: 'sleep' };
    }
    for (const st of this.state.placedStructures) {
      if (st.type === 'shelter' && Math.hypot(px - st.x, pz - st.z) < 3.4) {
        best = { id: `ctx_sleep_${st.id}`, label: '[E] Sleep at Field Shelter (+6h)', actionType: 'sleep' };
      }
      if (st.type === 'campfire' && Math.hypot(px - st.x, pz - st.z) < 3.0) {
        best = { id: `ctx_fire_${st.id}`, label: '[E] Cook Raw Meat at Campfire', actionType: 'campfire' };
      }
    }

    // 7. Bank Vault Terminal
    if (Math.hypot(px + 31, pz + 68) < 4.2) {
      best = {
        id: 'ctx_bank',
        label: '[E] Inspect Bank Lockbox / Vault Terminal',
        actionType: 'bank_vault',
      };
    }

    this.activeContextPrompt = best;
  }

  public triggerContextAction() {
    const p = this.activeContextPrompt;
    if (!p) return;

    if (p.actionType === 'enter_vehicle') {
      this.state.vehicle.isOccupied = true;
      this.state.survival.isCrouching = false;
      this.pushNotification('Vehicle Entered', this.state.vehicle.name);
      this.emitHud();
      return;
    }

    if (p.actionType === 'exit_vehicle') {
      this.state.vehicle.isOccupied = false;
      this.state.vehicle.speed = 0;
      this.cockpitCam = false;
      const sideX = this.state.vehicle.x + Math.cos(this.state.vehicle.rotationY) * 2.1;
      const sideZ = this.state.vehicle.z - Math.sin(this.state.vehicle.rotationY) * 2.1;
      this.state.playerPos.x = sideX;
      this.state.playerPos.z = sideZ;
      this.state.playerPos.y = groundHeightAt(sideX, sideZ);
      soundEngine.updateEngineLoop(false, 0);
      this.emitHud();
      return;
    }

    if (p.actionType === 'gather_resource' && p.targetId) {
      const node = this.resourceNodes.find((n) => n.id === p.targetId);
      if (!node || node.cooldown > 0) return;
      const qty = this.state.inventory.some((s) => s.itemId === 'basic_axe') && node.kind === 'wood' ? 2 : 1;
      const res = addItemToInventory(this.state.inventory, node.kind, qty, this.state.maxWeight);
      if (res.added > 0) {
        this.state.inventory = res.slots;
        node.cooldown = 35;
        node.mesh.visible = false;
        soundEngine.playPickup();
        this.pushNotification('Resource Collected', `+${res.added}x ${node.kind.toUpperCase()}`);
        if (node.kind === 'wood') this.advanceObjective('mission_survival_1', 'obj_gather_wood', res.added);
      } else {
        this.pushNotification('Inventory Full', res.reason ?? 'Too heavy');
      }
      this.emitHud();
      return;
    }

    if (p.actionType === 'collect_water') {
      const res = addItemToInventory(this.state.inventory, 'dirty_water', 1, this.state.maxWeight);
      if (res.added > 0) {
        this.state.inventory = res.slots;
        soundEngine.playPickup();
        this.pushNotification('River Water Collected', 'Purify it in Crafting before drinking.');
        this.advanceObjective('mission_survival_1', 'obj_collect_water', 1);
      }
      this.emitHud();
      return;
    }

    if (p.actionType === 'talk_npc' && p.targetId) {
      const npc = this.npcs.find((n) => n.id === p.targetId);
      if (!npc) return;
      this.dialogueState = {
        speaker: npc.name,
        npcId: npc.id,
        index: 0,
        lines: [
          `Good to see you, Alexander. Green Valley looks quiet, but the syndicate from New Haven hasn't forgotten your father's ledger.`,
          `Take your sedan south to Green Valley Regional Bank and recover the lockbox. Stay sharp—patrols watch that intersection.`,
        ],
      };
      this.advanceObjective('mission_story_1', 'obj_talk_marcus', 1, true);
      if (this.state.missions.activeMissionId === 'mission_survival_1') {
        this.state.missions.activeMissionId = 'mission_story_1';
      }
      this.emitHud();
      return;
    }

    if (p.actionType === 'shop') {
      if (this.state.cash >= 60) {
        this.state.cash -= 60;
        let inv = addItemToInventory(this.state.inventory, 'canned_ration', 1, this.state.maxWeight).slots;
        inv = addItemToInventory(inv, 'purification_tab', 2, this.state.maxWeight).slots;
        inv = addItemToInventory(inv, 'bandage', 1, this.state.maxWeight).slots;
        this.state.inventory = inv;
        soundEngine.playPickup();
        this.pushNotification('Supplies Purchased (-$60)', '+1 Ration, +2 Purification Tabs, +1 Bandage');
      } else {
        this.pushNotification('Insufficient Cash', 'Need $60 for Elena’s Supply Bundle');
      }
      this.emitHud();
      return;
    }

    if (p.actionType === 'fuel_car') {
      if (this.state.cash >= 40) {
        this.state.cash -= 40;
        this.state.vehicle.fuel = this.state.vehicle.maxFuel;
        this.state.vehicle.health = this.state.vehicle.maxHealth;
        soundEngine.playPickup();
        this.pushNotification('Vehicle Serviced (-$40)', 'Fuel topped up & chassis repaired.');
      } else {
        this.pushNotification('Insufficient Cash', 'Service costs $40.');
      }
      this.emitHud();
      return;
    }

    if (p.actionType === 'sleep') {
      this.sleepHours(6);
      return;
    }

    if (p.actionType === 'campfire') {
      const meatRecipe = CRAFTING_RECIPES.find((r) => r.id === 'recipe_cooked_meat')!;
      const res = executeCraftRecipe(this.state.inventory, meatRecipe, true, this.state.maxWeight);
      this.state.inventory = res.slots;
      if (res.success) soundEngine.playPickup();
      this.pushNotification('Campfire Cooking', res.message);
      this.emitHud();
      return;
    }

    if (p.actionType === 'bank_vault') {
      if (this.state.missions.activeMissionId === 'mission_heist_1') {
        this.state.wantedLevel = Math.max(this.state.wantedLevel, 2);
        this.state.wantedTimerSec = 32;
        this.state.cash += 2200;
        this.advanceObjective('mission_heist_1', 'obj_reach_vault', 1, true);
        this.pushNotification('ALARM TRIGGERED!', '+$2,200 Vault Loot — Escape the Police!');
      } else {
        const res = addItemToInventory(this.state.inventory, 'family_ledger', 1, this.state.maxWeight);
        this.state.inventory = res.slots;
        this.advanceObjective('mission_story_1', 'obj_drive_bank', 1, true);
        this.state.wantedLevel = Math.max(this.state.wantedLevel, 1);
        this.state.wantedTimerSec = 22;
        soundEngine.playPickup();
        this.pushNotification('Ledger Secured', 'Return to Reed Homestead before patrol locks on!');
      }
      this.emitHud();
    }
  }

  private tryAttackOrFire() {
    if (this.state.vehicle.isOccupied || this.fireCooldown > 0 || this.reloadTimer > 0) return;
    const def = WEAPON_CATALOG[this.state.equippedWeaponId];
    const rt = this.state.weapons[this.state.equippedWeaponId];
    if (!def || !rt) return;

    if (def.magCapacity > 0) {
      if (rt.magAmmo <= 0) {
        this.reloadWeapon();
        return;
      }
      rt.magAmmo -= 1;
    }

    this.fireCooldown = 1 / def.fireRatePerSec;
    this.recoilPitchOffset = Math.min(0.18, this.recoilPitchOffset + def.recoil);
    this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + def.recoil * 1.6);
    soundEngine.playWeaponFire(def.id);

    if (def.magCapacity > 0) {
      this.state.stats.shotsFired += 1;
      // Gunfire alerts nearby police if fired in town
      if (getRegionAt(this.state.playerPos.x, this.state.playerPos.z) !== 'Wild Forest') {
        this.state.wantedLevel = Math.max(this.state.wantedLevel, 1);
        this.state.wantedTimerSec = 20;
      }
    }

    // Ray/Cone Hit Detection from player chest toward camera forward (with Assisted/LockOn aim support)
    const dirX = -Math.sin(this.camYaw);
    const dirZ = -Math.cos(this.camYaw);
    const originX = this.state.playerPos.x;
    const originY = this.state.playerPos.y + 1.35;
    const originZ = this.state.playerPos.z;

    let hitSomething = false;
    const assistAngle =
      this.state.settings.aimMode === 'Free'
        ? 0.08
        : this.state.settings.aimMode === 'Assisted'
          ? 0.22
          : 0.38;

    // Check Animals
    for (const ani of this.animals) {
      if (ani.hp <= 0) continue;
      const dx = ani.x - originX;
      const dz = ani.z - originZ;
      const dist = Math.hypot(dx, dz);
      if (dist > def.range || dist < 0.2) continue;
      const dot = (dx / dist) * dirX + (dz / dist) * dirZ;
      if (dot > Math.cos(assistAngle)) {
        ani.hp -= def.damage * (def.pellets > 1 ? 2.5 : 1);
        ani.hitFlash = 0.08;
        hitSomething = true;
        if (ani.hp <= 0) {
          rt.kills += 1;
          this.state.stats.animalsHunted += 1;
          ani.respawnTimer = 45;
          const meatRes = addItemToInventory(this.state.inventory, 'raw_meat', 2, this.state.maxWeight);
          this.state.inventory = meatRes.slots;
          soundEngine.playPickup();
          this.pushNotification('Wildlife Harvested', '+2x Raw Venison');
        }
        break;
      }
    }

    // Check Hostile / Police NPCs
    if (!hitSomething) {
      for (const npc of this.npcs) {
        if (npc.hp <= 0) continue;
        const dx = npc.x - originX;
        const dz = npc.z - originZ;
        const dist = Math.hypot(dx, dz);
        if (dist > def.range || dist < 0.2) continue;
        const dot = (dx / dist) * dirX + (dz / dist) * dirZ;
        if (dot > Math.cos(assistAngle)) {
          npc.hp -= def.damage;
          npc.hitFlash = 0.08;
          hitSomething = true;
          this.state.wantedLevel = Math.min(5, Math.max(this.state.wantedLevel + 1, 2));
          this.state.wantedTimerSec = 30;
          if (npc.hp <= 0) {
            rt.kills += 1;
            npc.rig.root.rotation.x = Math.PI / 2;
            this.pushNotification('Target Down', npc.name);
          }
          break;
        }
      }
    }

    if (hitSomething && def.magCapacity > 0) {
      this.state.stats.shotsHit += 1;
    }

    // Draw visible tracer for firearms
    if (def.magCapacity > 0) {
      const posAttr = this.tracerLine.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, originX, originY, originZ);
      posAttr.setXYZ(1, originX + dirX * Math.min(def.range, 28), originY - 0.1, originZ + dirZ * Math.min(def.range, 28));
      posAttr.needsUpdate = true;
      this.tracerLine.visible = true;
      this.tracerTimer = 0.05;
    }

    this.emitHud();
  }

  public reloadWeapon() {
    const def = WEAPON_CATALOG[this.state.equippedWeaponId];
    const rt = this.state.weapons[this.state.equippedWeaponId];
    if (!def || !rt || def.magCapacity === 0) return;
    if (rt.magAmmo >= def.magCapacity || rt.reserveAmmo <= 0 || this.reloadTimer > 0) return;
    this.reloadTimer = def.reloadSec;
    soundEngine.playReload();
    this.emitHud();
  }

  private finishReload() {
    const def = WEAPON_CATALOG[this.state.equippedWeaponId];
    const rt = this.state.weapons[this.state.equippedWeaponId];
    if (!def || !rt) return;
    const needed = def.magCapacity - rt.magAmmo;
    const take = Math.min(needed, rt.reserveAmmo);
    rt.magAmmo += take;
    rt.reserveAmmo -= take;
    this.emitHud();
  }

  private updateSurvival(dt: number) {
    const s = this.state.survival;
    if (s.isSprinting && !this.state.vehicle.isOccupied) {
      s.stamina = Math.max(0, s.stamina - 16 * dt);
    } else {
      s.stamina = Math.min(s.maxStamina, s.stamina + 11 * dt);
    }

    // Gentle, fair survival drain
    s.hunger = Math.max(0, s.hunger - 0.065 * dt);
    s.thirst = Math.max(0, s.thirst - 0.095 * dt);
    s.energy = Math.max(0, s.energy - 0.03 * dt);

    if (s.hunger <= 0 || s.thirst <= 0) {
      s.health = Math.max(0, s.health - 1.2 * dt);
    }

    if (s.health <= 0) {
      this.shellState = 'gameover';
      document.body.dataset.state = 'gameover';
      document.exitPointerLock?.();
      soundEngine.stopAll();
      this.emitHud();
    }
  }

  private updateNpcs(dt: number) {
    const t = this.state.stats.playTimeSec;
    for (const npc of this.npcs) {
      if (npc.hp <= 0) continue;
      if (npc.hitFlash > 0) npc.hitFlash -= dt;

      if (npc.isPolice && this.state.wantedLevel > 0) {
        // Police officer pursues player
        const dx = this.state.playerPos.x - npc.x;
        const dz = this.state.playerPos.z - npc.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 3.2 && dist < 55) {
          npc.x += (dx / dist) * 3.8 * dt;
          npc.z += (dz / dist) * 3.8 * dt;
          npc.rig.root.rotation.y = Math.atan2(dx, dz);
          const sw = Math.sin(t * 7) * 0.45;
          npc.rig.leftLeg.rotation.x = sw;
          npc.rig.rightLeg.rotation.x = -sw;
        } else if (dist <= 3.2 && !this.state.vehicle.isOccupied) {
          // Light police damage / arrest pressure
          this.state.survival.health = Math.max(0, this.state.survival.health - 7 * dt);
        }
      } else {
        // Gentle idle/patrol schedule
        const targetX = npc.homeX + Math.sin(t * 0.35 + npc.homeZ) * 2.2;
        const targetZ = npc.homeZ + Math.cos(t * 0.3 + npc.homeX) * 2.2;
        npc.x += (targetX - npc.x) * 0.6 * dt;
        npc.z += (targetZ - npc.z) * 0.6 * dt;
        npc.rig.leftLeg.rotation.x = Math.sin(t * 2.5) * 0.14;
        npc.rig.rightLeg.rotation.x = -Math.sin(t * 2.5) * 0.14;
      }

      npc.rig.root.position.set(npc.x, groundHeightAt(npc.x, npc.z), npc.z);
    }
  }

  private updateTraffic(dt: number) {
    // Civilian car cruises smoothly along main E-W highway
    this.trafficState.progress = (this.trafficState.progress + dt * 0.06) % 1;
    const tx = -55 + Math.sin(this.trafficState.progress * Math.PI * 2) * 35;
    const tz = Math.cos(this.trafficState.progress * Math.PI * 2) > 0 ? 1.8 : -1.8;
    const dir = Math.cos(this.trafficState.progress * Math.PI * 2) > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.trafficRig.root.position.set(tx, Math.max(0, groundHeightAt(tx, tz)), tz);
    this.trafficRig.root.rotation.y = dir;
    for (const w of this.trafficRig.wheels) w.rotation.x += dt * 7;
  }

  private updatePolice(dt: number) {
    if (this.state.wantedLevel > 0) {
      const dx = this.state.playerPos.x - this.policeCarState.x;
      const dz = this.state.playerPos.z - this.policeCarState.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 11) {
        const speed = 7 + this.state.wantedLevel * 1.5;
        this.policeCarState.x += (dx / dist) * speed * dt;
        this.policeCarState.z += (dz / dist) * speed * dt;
        this.policeCarState.rotY = Math.atan2(dx, dz);
      }

      if (dist > 45) {
        this.state.wantedTimerSec -= dt;
        if (this.state.wantedTimerSec <= 0) {
          this.state.wantedLevel = 0;
          this.pushNotification('Police Lost', 'Wanted level cleared.');
          if (this.state.missions.activeMissionId === 'mission_heist_1') {
            this.advanceObjective('mission_heist_1', 'obj_escape_police', 1, true);
          }
        }
      } else {
        this.state.wantedTimerSec = Math.max(this.state.wantedTimerSec, 15);
      }

      if (this.policeCarRig.sirenBar) {
        const mat = this.policeCarRig.sirenBar.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(Math.floor(performance.now() / 180) % 2 === 0 ? 0xef4444 : 0x3b82f6);
      }
    } else {
      // Idle patrol near outskirts intersection
      const t = this.state.stats.playTimeSec * 0.15;
      this.policeCarState.x = -18 + Math.sin(t) * 6;
      this.policeCarState.z = -72 + Math.cos(t) * 14;
      this.policeCarState.rotY = t + Math.PI / 2;
    }

    this.policeCarRig.root.position.set(
      this.policeCarState.x,
      Math.max(0, groundHeightAt(this.policeCarState.x, this.policeCarState.z)),
      this.policeCarState.z,
    );
    this.policeCarRig.root.rotation.y = this.policeCarState.rotY;
  }

  private updateWildlife(dt: number) {
    const px = this.state.playerPos.x;
    const pz = this.state.playerPos.z;
    for (const ani of this.animals) {
      if (ani.hp <= 0) {
        ani.rig.root.visible = false;
        ani.respawnTimer -= dt;
        if (ani.respawnTimer <= 0) {
          ani.hp = ani.maxHp;
          ani.x = ani.homeX;
          ani.z = ani.homeZ;
          ani.rig.root.visible = true;
        }
        continue;
      }

      const distToPlayer = Math.hypot(px - ani.x, pz - ani.z);
      let moveSpeed = 1.1;
      if (ani.kind === 'deer' && distToPlayer < 14) {
        // Flee away from player
        ani.rotY = Math.atan2(ani.x - px, ani.z - pz);
        moveSpeed = 5.4;
      } else if (ani.kind === 'wolf' && distToPlayer < 13 && !this.state.vehicle.isOccupied) {
        // Territorial chase
        ani.rotY = Math.atan2(px - ani.x, pz - ani.z);
        moveSpeed = 4.6;
        if (distToPlayer < 1.7) {
          this.state.survival.health = Math.max(0, this.state.survival.health - 9 * dt);
        }
      } else {
        ani.rotY += Math.sin(this.state.stats.playTimeSec * 0.7 + ani.homeX) * 0.5 * dt;
      }

      ani.x = THREE.MathUtils.clamp(ani.x + Math.sin(ani.rotY) * moveSpeed * dt, -88, 88);
      ani.z = THREE.MathUtils.clamp(ani.z + Math.cos(ani.rotY) * moveSpeed * dt, -88, 88);
      ani.rig.root.position.set(ani.x, groundHeightAt(ani.x, ani.z), ani.z);
      ani.rig.root.rotation.y = ani.rotY;
      const gait = Math.sin(this.state.stats.playTimeSec * moveSpeed * 2.5) * 0.38;
      ani.rig.legs[0].rotation.x = gait;
      ani.rig.legs[1].rotation.x = -gait;
      ani.rig.legs[2].rotation.x = -gait;
      ani.rig.legs[3].rotation.x = gait;
    }
  }

  private updateResourceCooldowns(dt: number) {
    for (const node of this.resourceNodes) {
      if (node.cooldown > 0) {
        node.cooldown -= dt;
        if (node.cooldown <= 0) node.mesh.visible = true;
      }
    }
  }

  private updateDiscoveryAndMissions() {
    const px = this.state.playerPos.x;
    const pz = this.state.playerPos.z;
    for (const poi of AETHERIA_POIS) {
      if (!this.state.discoveredPois.includes(poi.id)) {
        if (Math.hypot(px - poi.x, pz - poi.z) < 20) {
          this.state.discoveredPois.push(poi.id);
          this.pushNotification('Location Discovered', poi.name);
        }
      }
    }

    // Story Mission Return to Homestead check
    if (
      this.state.missions.activeMissionId === 'mission_story_1' &&
      this.state.inventory.some((s) => s.itemId === 'family_ledger') &&
      Math.hypot(px + 34, pz - 14) < 7
    ) {
      this.advanceObjective('mission_story_1', 'obj_return_homestead', 1, true);
    }
  }

  private advanceObjective(missionId: string, objId: string, delta: number, forceDone = false) {
    const objs = this.state.missions.objectivesState[missionId];
    if (!objs) return;
    const obj = objs.find((o) => o.id === objId);
    if (!obj || obj.completed) return;

    if (forceDone || !obj.target) {
      obj.completed = true;
    } else {
      obj.progress = Math.min(obj.target, (obj.progress ?? 0) + delta);
      if (obj.progress >= obj.target) obj.completed = true;
    }

    if (objs.every((o) => o.completed) && !this.state.missions.completedMissionIds.includes(missionId)) {
      this.state.missions.completedMissionIds.push(missionId);
      const def = MISSION_CATALOG.find((m) => m.id === missionId);
      if (def) {
        this.state.cash += def.rewardCash;
        this.state.stats.reputationGreenValley += 15;
        this.pushNotification(`Mission Complete: ${def.title}`, `Reward +$${def.rewardCash}`);
        // Auto-advance to next uncompleted mission
        const next = MISSION_CATALOG.find(
          (m) => !this.state.missions.completedMissionIds.includes(m.id),
        );
        this.state.missions.activeMissionId = next ? next.id : null;
      }
    }
  }

  private updateCamera(dt: number) {
    this.recoilPitchOffset *= Math.exp(-9 * dt);
    this.cameraShakeTrauma = Math.max(0, this.cameraShakeTrauma - 1.6 * dt);

    const inCar = this.state.vehicle.isOccupied;
    if (inCar && this.cockpitCam) {
      const v = this.state.vehicle;
      _v1.set(
        v.x + Math.sin(v.rotationY) * 0.2,
        v.y + 1.28,
        v.z + Math.cos(v.rotationY) * 0.2,
      );
      _v2.set(
        v.x + Math.sin(v.rotationY) * 14,
        v.y + 1.15,
        v.z + Math.cos(v.rotationY) * 14,
      );
      this.camera.position.copy(_v1);
      this.camera.lookAt(_v2);
      return;
    }

    const baseDist = inCar ? 7.4 : this.rightMouseDown ? 3.2 : this.state.settings.cameraDistance;
    const shoulder = inCar ? 0 : this.rightMouseDown ? 0.85 : 0.65;

    const anchorX = this.state.playerPos.x + Math.cos(this.camYaw) * shoulder;
    const anchorY = this.state.playerPos.y + (inCar ? 1.55 : this.state.survival.isCrouching ? 1.1 : 1.5);
    const anchorZ = this.state.playerPos.z - Math.sin(this.camYaw) * shoulder;

    const pitch = THREE.MathUtils.clamp(this.camPitch - this.recoilPitchOffset, -0.22, 1.05);
    const horizDist = Math.cos(pitch) * baseDist;
    const vertOffset = Math.sin(pitch) * baseDist;

    let desiredX = anchorX + Math.sin(this.camYaw) * horizDist;
    let desiredZ = anchorZ + Math.cos(this.camYaw) * horizDist;
    let desiredY = anchorY + vertOffset;

    // Terrain clearance so camera never clips underground
    const camGround = groundHeightAt(desiredX, desiredZ) + 0.65;
    if (desiredY < camGround) desiredY = camGround;

    const damp = 1 - Math.exp(-12 * dt);
    this.camCurrentPos.x += (desiredX - this.camCurrentPos.x) * damp;
    this.camCurrentPos.y += (desiredY - this.camCurrentPos.y) * damp;
    this.camCurrentPos.z += (desiredZ - this.camCurrentPos.z) * damp;

    _v3.set(anchorX, anchorY, anchorZ);
    this.camLookTarget.lerp(_v3, damp);

    this.camera.position.copy(this.camCurrentPos);
    if (this.cameraShakeTrauma > 0.01) {
      const shake = this.cameraShakeTrauma * this.cameraShakeTrauma * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.lookAt(this.camLookTarget);

    // Dynamic FOV kick while sprinting or speeding
    const targetFov = inCar
      ? 62 + Math.abs(this.state.vehicle.speed) * 0.45
      : this.state.survival.isSprinting
        ? 67
        : this.rightMouseDown
          ? 52
          : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  // ---- Public API for React UI & Menus ----

  public setShellState(next: GameShellState) {
    this.shellState = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      document.exitPointerLock?.();
      soundEngine.stopAll();
      this.keys.clear();
      this.mouseDown = false;
    }
    this.emitHud();
  }

  public setSlowMo(enabled: boolean) {
    this.timeScale = enabled && this.state.settings.slowMoWheel ? 0.25 : 1.0;
  }

  public setTouchInput(moveX: number, moveY: number, lookDx: number, lookDy: number, firing: boolean) {
    this.touchMoveX = moveX;
    this.touchMoveY = moveY;
    this.touchFiring = firing;
    if (lookDx !== 0 || lookDy !== 0) {
      const sens = 0.005 * this.state.settings.cameraSensitivity;
      this.camYaw -= lookDx * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + lookDy * sens, -0.25, 1.05);
    }
  }

  public triggerTouchJump() {
    if (this.playerGrounded && !this.state.vehicle.isOccupied) {
      this.playerVy = 6.2;
      this.playerGrounded = false;
    }
  }

  public selectWeapon(weaponId: string) {
    if (this.state.weapons[weaponId]?.unlocked) {
      this.state.equippedWeaponId = weaponId;
      this.reloadTimer = 0;
      this.emitHud();
    }
  }

  public advanceDialogue() {
    if (!this.dialogueState) return;
    if (this.dialogueState.index + 1 < this.dialogueState.lines.length) {
      this.dialogueState.index += 1;
    } else {
      this.dialogueState = null;
    }
    this.emitHud();
  }

  public craftRecipe(recipeId: string): string {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return 'Unknown recipe';
    const px = this.state.playerPos.x;
    const pz = this.state.playerPos.z;
    const nearFire =
      this.worldCampfirePos.some((f) => Math.hypot(px - f.x, pz - f.z) < 5) ||
      this.state.placedStructures.some(
        (s) => s.type === 'campfire' && Math.hypot(px - s.x, pz - s.z) < 5,
      );

    const res = executeCraftRecipe(this.state.inventory, recipe, nearFire, this.state.maxWeight);
    this.state.inventory = res.slots;
    if (res.success) {
      this.state.stats.itemsCrafted += 1;
      soundEngine.playPickup();
      this.advanceObjective('mission_survival_1', 'obj_craft_item', 1, true);
      this.pushNotification('Crafted Item', res.message);
    }
    this.emitHud();
    return res.message;
  }

  public placeStructure(type: 'campfire' | 'shelter'): { ok: boolean; message: string } {
    const itemNeeded = type === 'campfire' ? 'campfire_kit' : 'shelter_materials';
    const rem = removeItemFromInventory(this.state.inventory, itemNeeded, 1);
    if (!rem.removed) {
      return { ok: false, message: `Craft a ${type === 'campfire' ? 'Campfire Kit' : 'Shelter Materials'} first.` };
    }
    const forwardX = Math.sin(this.state.playerPos.rotationY);
    const forwardZ = Math.cos(this.state.playerPos.rotationY);
    const sx = this.state.playerPos.x + forwardX * 2.8;
    const sz = this.state.playerPos.z + forwardZ * 2.8;
    const sy = groundHeightAt(sx, sz);

    const st: PlacedStructure = {
      id: `struct_${Date.now()}`,
      type,
      x: sx,
      y: sy,
      z: sz,
      rotationY: this.state.playerPos.rotationY,
      placedAtDay: getTimeBreakdown(this.state.timeWeather).dayNumber,
    };
    this.state.inventory = rem.slots;
    this.state.placedStructures.push(st);
    this.spawnStructureMesh(st);
    soundEngine.playPickup();
    this.pushNotification('Structure Built', type === 'campfire' ? 'Campfire lit' : 'Field Shelter constructed');
    this.emitHud();
    return { ok: true, message: 'Placed successfully' };
  }

  private spawnStructureMesh(st: PlacedStructure) {
    if (this.structureMeshes.has(st.id)) return;
    const mesh = createPlacedStructureMesh(st.type, this.textures);
    mesh.position.set(st.x, st.y, st.z);
    mesh.rotation.y = st.rotationY;
    this.scene.add(mesh);
    this.structureMeshes.set(st.id, mesh);
  }

  public useInventoryItem(itemId: string): string {
    if (itemId === 'repair_kit') {
      const rem = removeItemFromInventory(this.state.inventory, 'repair_kit', 1);
      if (!rem.removed) return 'No repair kit';
      this.state.inventory = rem.slots;
      this.state.vehicle.health = Math.min(this.state.vehicle.maxHealth, this.state.vehicle.health + 45);
      soundEngine.playPickup();
      this.emitHud();
      return 'Repaired vehicle (+45% hull)';
    }
    const res = consumeItem(this.state.inventory, this.state.survival, itemId);
    this.state.inventory = res.slots;
    this.state.survival = res.survival;
    if (res.consumed) soundEngine.playPickup();
    this.emitHud();
    return res.message;
  }

  public sleepHours(hours: number): string {
    const res = executeSleep(
      this.state.timeWeather,
      this.state.survival,
      hours,
      this.state.wantedLevel > 0,
    );
    if (!res.allowed) {
      this.pushNotification('Cannot Sleep', res.reason ?? 'Danger nearby');
      return res.reason ?? 'Blocked';
    }
    this.state.timeWeather = res.timeState;
    this.state.survival = res.survival;
    this.pushNotification('Rested', `Slept ${hours} hours · Stamina & Energy restored`);
    this.emitHud();
    return `Rested for ${hours} hours`;
  }

  public setTimePreset(preset: TimePreset) {
    this.state.timeWeather.preset = preset;
    this.emitHud();
  }

  public setCustomWaypoint(x: number, z: number, label = 'Custom Waypoint') {
    this.state.customWaypoint = { x, z, label };
    this.emitHud();
  }

  public clearCustomWaypoint() {
    this.state.customWaypoint = null;
    this.emitHud();
  }

  public fastTravelToPoi(poiId: string): boolean {
    const poi = AETHERIA_POIS.find((p) => p.id === poiId);
    if (!poi || !poi.fastTravelEligible || !this.state.discoveredPois.includes(poi.id)) return false;
    if (this.state.wantedLevel > 0) {
      this.pushNotification('Fast Travel Blocked', 'Lose your Wanted Level first.');
      return false;
    }
    this.state.vehicle.isOccupied = false;
    this.state.playerPos.x = poi.x;
    this.state.playerPos.z = poi.z;
    this.state.playerPos.y = groundHeightAt(poi.x, poi.z);
    this.state.timeWeather.totalMinutes += 25;
    this.pushNotification('Fast Traveled', poi.name);
    this.emitHud();
    return true;
  }

  public setActiveMission(missionId: string) {
    if (!this.state.missions.objectivesState[missionId]) {
      this.state.missions.objectivesState[missionId] = cloneObjectives(missionId);
    }
    this.state.missions.activeMissionId = missionId;
    this.emitHud();
  }

  public setVehiclePaint(hex: string) {
    this.state.vehicle.paintHex = hex;
    this.vehicleRig.bodyMat.color.set(hex);
  }

  public updateAppearance(patch: Partial<GameStateSnapshot['appearance']>) {
    this.state.appearance = { ...this.state.appearance, ...patch };
    this.syncAppearance();
  }

  private syncAppearance() {
    this.playerRig.jacketMat.color.set(this.state.appearance.jacketColor);
    this.playerRig.beardMesh.visible = this.state.appearance.beardStyle !== 'Clean Shaven';
    this.playerRig.beardMesh.scale.y = this.state.appearance.beardStyle === 'Full Beard' ? 1.35 : 0.85;
  }

  public updateSettings(patch: Partial<GameSettings>) {
    this.state.settings = { ...this.state.settings, ...patch };
    soundEngine.setConfig(this.state.settings.muted, this.state.settings.volume);
    const preset = GRAPHICS_PRESETS[this.state.settings.graphics];
    if (!this.isSoftwareGl && preset) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
      this.renderer.shadowMap.enabled = preset.shadowsEnabled;
    }
    this.emitHud();
  }

  public resetNewGame() {
    const keepSettings = { ...this.state.settings };
    this.state = createDefaultGameState();
    this.state.settings = keepSettings;
    this.loadSnapshot(this.state);
    this.setShellState('playing');
  }

  public exportSnapshot(): GameStateSnapshot {
    return JSON.parse(JSON.stringify(this.state)) as GameStateSnapshot;
  }

  public loadSnapshot(snap: GameStateSnapshot) {
    this.state = JSON.parse(JSON.stringify(snap)) as GameStateSnapshot;
    // Clear old placed meshes and rebuild
    for (const m of this.structureMeshes.values()) this.scene.remove(m);
    this.structureMeshes.clear();
    for (const st of this.state.placedStructures) {
      this.spawnStructureMesh(st);
    }
    this.vehicleRig.bodyMat.color.set(this.state.vehicle.paintHex);
    this.vehicleRig.root.position.set(
      this.state.vehicle.x,
      groundHeightAt(this.state.vehicle.x, this.state.vehicle.z),
      this.state.vehicle.z,
    );
    this.vehicleRig.root.rotation.y = this.state.vehicle.rotationY;
    this.playerRig.root.position.set(
      this.state.playerPos.x,
      groundHeightAt(this.state.playerPos.x, this.state.playerPos.z),
      this.state.playerPos.z,
    );
    this.syncAppearance();
    soundEngine.setConfig(this.state.settings.muted, this.state.settings.volume);
    this.emitHud();
  }

  public markMessagesRead() {
    this.state.messages.forEach((m) => {
      m.unread = false;
    });
  }

  private pushNotification(title: string, subtitle: string) {
    this.notification = { title, subtitle, timer: 4.2 };
  }

  public getHudSnapshot(): HudSnapshot {
    const tb = getTimeBreakdown(this.state.timeWeather);
    const activeId = this.state.missions.activeMissionId;
    const activeMission = activeId ? MISSION_CATALOG.find((m) => m.id === activeId) ?? null : null;
    const activeObjectives: MissionObjective[] = activeId
      ? this.state.missions.objectivesState[activeId] ?? []
      : [];

    return {
      shellState: this.shellState,
      region: getRegionAt(this.state.playerPos.x, this.state.playerPos.z),
      playerX: this.state.playerPos.x,
      playerZ: this.state.playerPos.z,
      playerHeading: this.state.playerPos.rotationY,
      inVehicle: this.state.vehicle.isOccupied,
      vehicleSpeedKmh: Math.round(Math.abs(this.state.vehicle.speed) * 3.6),
      vehicleFuel: Math.round(this.state.vehicle.fuel),
      vehicleHealth: Math.round(this.state.vehicle.health),
      headlightsOn: this.state.vehicle.headlightsOn,
      cash: this.state.cash,
      bankBalance: this.state.bankBalance,
      wantedLevel: this.state.wantedLevel,
      equippedWeapon: WEAPON_CATALOG[this.state.equippedWeaponId],
      equippedWeaponRuntime: this.state.weapons[this.state.equippedWeaponId],
      isReloading: this.reloadTimer > 0,
      survival: { ...this.state.survival },
      timeLabel: tb.timeLabel,
      periodLabel: tb.periodLabel,
      dateLabel: `${tb.weekday}, ${tb.monthLabel} ${tb.dayOfMonth}`,
      season: this.state.timeWeather.season,
      weather: this.state.timeWeather.weather,
      ambientTempC: this.state.survival.temperatureC,
      activeMission,
      activeObjectives,
      contextPrompt: this.activeContextPrompt,
      notification: this.notification
        ? { title: this.notification.title, subtitle: this.notification.subtitle }
        : null,
      dialogue: this.dialogueState ? { ...this.dialogueState } : null,
      discoveredPois: [...this.state.discoveredPois],
      customWaypoint: this.state.customWaypoint,
      vehiclePos: { x: this.state.vehicle.x, z: this.state.vehicle.z },
      npcPositions: this.npcs.map((n) => ({ id: n.id, name: n.name, x: n.x, z: n.z, role: n.role })),
      animalPositions: this.animals.map((a) => ({
        id: a.id,
        kind: a.kind,
        x: a.x,
        z: a.z,
        alive: a.hp > 0,
      })),
    };
  }

  private emitHud() {
    this.onHudUpdate(this.getHudSnapshot());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    soundEngine.stopAll();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
