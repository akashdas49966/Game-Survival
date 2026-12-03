import * as THREE from 'three';
import { OutfitId } from '../game/types';
import { OUTFIT_CATALOG } from '../game/outfits';
import { ProceduralTextureSet } from './textures';

export interface ArticulatedHumanRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  neckPivot: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  weaponMount: THREE.Group;
  contactShadow: THREE.Mesh;
  // Outfit materials & toggleable tailored layers
  jacketMat: THREE.MeshStandardMaterial;
  undershirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  beltMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMesh: THREE.Mesh;
  beardMesh: THREE.Mesh;
  collarGroup: THREE.Group;
  tieMesh: THREE.Mesh;
  lapelsGroup: THREE.Group;
  hoodMesh: THREE.Mesh;
  watchGroup: THREE.Group;
  applyOutfit: (outfitId: OutfitId, overrideTopHex?: string) => void;
}

export function createContactShadow(
  shadowTex: THREE.Texture,
  radiusX: number,
  radiusZ: number,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

export function createHumanModel(
  textures: ProceduralTextureSet,
  options: {
    outfitId?: OutfitId;
    jacketColor: string;
    pantsColor: string;
    skinColor?: string;
    hairColor?: string;
    hasBeard?: boolean;
    isPolice?: boolean;
  },
): ArticulatedHumanRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const contactShadow = createContactShadow(textures.shadowDisc, 0.46, 0.46);
  root.add(contactShadow);

  const skinMat = new THREE.MeshStandardMaterial({
    map: textures.skinMap,
    bumpMap: textures.skinBump,
    bumpScale: 0.008,
    color: options.skinColor ?? '#d29e7e',
    roughness: 0.56,
    metalness: 0.02,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.clothBump,
    bumpScale: 0.014,
    color: options.jacketColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const undershirtMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.clothBump,
    bumpScale: 0.01,
    color: options.isPolice ? '#cbd5e1' : '#e2e0da',
    roughness: 0.76,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.clothBump,
    bumpScale: 0.014,
    color: options.pantsColor,
    roughness: 0.85,
    metalness: 0.03,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#201916',
    roughness: 0.48,
    metalness: 0.14,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: '#342216',
    roughness: 0.45,
    metalness: 0.12,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options.hairColor ?? '#2a1d15',
    roughness: 0.84,
    metalness: 0.05,
  });

  // 1. Pelvis & Leather Belt with Brushed Steel Buckle (height y = 0.88)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.88;
  bodyPivot.add(pelvisGroup);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.17, 14), pantsMat);
  pelvis.scale.set(1.08, 1, 0.68);
  pelvis.castShadow = true;
  pelvisGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.192, 0.048, 16), beltMat);
  belt.scale.set(1.08, 1, 0.69);
  belt.position.y = 0.068;
  pelvisGroup.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.044, 0.025),
    new THREE.MeshStandardMaterial({ color: '#d4d4d8', metalness: 0.88, roughness: 0.24 }),
  );
  buckle.position.set(0, 0.068, 0.132);
  pelvisGroup.add(buckle);

  // 2. Athletic V-Taper Torso Group (pivots at waist y = 0.96)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.96;
  bodyPivot.add(torsoGroup);

  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.184, 0.25, 14), jacketMat);
  lowerTorso.scale.set(1.08, 1, 0.68);
  lowerTorso.position.y = 0.125;
  lowerTorso.castShadow = true;
  torsoGroup.add(lowerTorso);

  const chestTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.205, 0.28, 16), jacketMat);
  chestTorso.scale.set(1.12, 1, 0.68);
  chestTorso.position.y = 0.37;
  chestTorso.castShadow = true;
  torsoGroup.add(chestTorso);

  // Inner Dress Shirt / Polo Placket V
  const shirtPanel = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.22, 0.06), undershirtMat);
  shirtPanel.position.set(0, 0.4, 0.125);
  torsoGroup.add(shirtPanel);

  // Tailored Collar
  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 0.515, 0.01);
  const collarMat = options.isPolice ? jacketMat : undershirtMat;
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.13), collarMat);
  collarL.position.set(-0.055, 0, 0.03);
  collarL.rotation.set(0.25, 0.2, -0.32);
  const collarR = collarL.clone();
  collarR.position.x = 0.055;
  collarR.rotation.set(0.25, -0.2, 0.32);
  collarGroup.add(collarL, collarR);
  torsoGroup.add(collarGroup);

  // Crimson Silk Tie (for Business Suit)
  const tieMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.25, 0.022),
    new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.4, metalness: 0.12 }),
  );
  tieMesh.position.set(0, 0.36, 0.155);
  tieMesh.visible = false;
  torsoGroup.add(tieMesh);

  // Jacket Lapels (for Leather Jacket / Business Suit / Winter / Field Coat)
  const lapelsGroup = new THREE.Group();
  const lapelGeo = new THREE.BoxGeometry(0.072, 0.24, 0.036);
  const lapelL = new THREE.Mesh(lapelGeo, jacketMat);
  lapelL.position.set(-0.088, 0.38, 0.148);
  lapelL.rotation.z = -0.24;
  const lapelR = new THREE.Mesh(lapelGeo, jacketMat);
  lapelR.position.set(0.088, 0.38, 0.148);
  lapelR.rotation.z = 0.24;
  lapelsGroup.add(lapelL, lapelR);
  lapelsGroup.visible = false;
  torsoGroup.add(lapelsGroup);

  // Back Hood Collar (for Hoodie / Winter Jacket)
  const hoodMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.042, 8, 16, Math.PI * 1.4),
    jacketMat,
  );
  hoodMesh.position.set(0, 0.515, -0.05);
  hoodMesh.rotation.set(Math.PI * 0.42, 0, Math.PI * 0.8);
  hoodMesh.visible = false;
  torsoGroup.add(hoodMesh);

  if (options.isPolice) {
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.018, 8),
      new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 }),
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.11, 0.41, 0.165);
    torsoGroup.add(badge);
  }

  // 3. Neck & Sculpted Mature Head (~1.83m / 6ft total height)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.535, 0.005);
  torsoGroup.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.11, 12), skinMat);
  neckMesh.position.y = 0.045;
  neckPivot.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.155, 0.01);
  neckPivot.add(headGroup);

  // Cranium & Cheekbone Base
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.126, 20, 16), skinMat);
  cranium.scale.set(0.88, 1.04, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Cheekbones (sculpted mature masculine mid-face)
  const cheekGeo = new THREE.SphereGeometry(0.042, 10, 8);
  const cheekL = new THREE.Mesh(cheekGeo, skinMat);
  cheekL.position.set(-0.056, -0.018, 0.088);
  cheekL.scale.set(0.95, 0.72, 0.75);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.056;
  headGroup.add(cheekL, cheekR);

  // Nose Bridge & Tip
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.056, 0.036), skinMat);
  nose.position.set(0, -0.008, 0.122);
  nose.rotation.x = -0.18;
  headGroup.add(nose);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.45, 1.15, 0.75);
  earL.position.set(-0.112, 0.0, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.112;
  headGroup.add(earL, earR);

  // Articulated Jaw & Chin (for talking, pain, surprise, and jawline definition)
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.048, 0.02);
  headGroup.add(jawGroup);

  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.072, 0.125), skinMat);
  jawMesh.position.set(0, -0.025, 0.038);
  jawMesh.scale.set(0.94, 0.92, 0.92);
  jawGroup.add(jawMesh);

  // Subtle Upper Teeth & Lip Accent (only visible when mouth opens in speech/pain)
  const teethMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.012, 0.018),
    new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.35 }),
  );
  teethMesh.position.set(0, -0.042, 0.112);
  headGroup.add(teethMesh);

  const lowerLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.012, 0.02),
    new THREE.MeshStandardMaterial({ color: '#a56b5c', roughness: 0.65 }),
  );
  lowerLip.position.set(0, -0.005, 0.098);
  jawGroup.add(lowerLip);

  // Deep Brown Realistic Eyes (sclera + iris/pupil + upper eyelid)
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#3b2314', roughness: 0.12, metalness: 0.05 });

  const makeEye = (side: -1 | 1): { eyePivot: THREE.Group; eyelid: THREE.Mesh } => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.038, 0.02, 0.106);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), scleraMat);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), irisMat);
    iris.position.z = 0.0105;
    eyePivot.add(sclera, iris);
    headGroup.add(eyePivot);

    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      skinMat,
    );
    eyelid.position.set(side * 0.038, 0.022, 0.106);
    eyelid.rotation.x = -0.75; // Open by default
    headGroup.add(eyelid);
    return { eyePivot, eyelid };
  };
  const eyeLData = makeEye(-1);
  const eyeRData = makeEye(1);

  // Expressive Eyebrows
  const browGeo = new THREE.BoxGeometry(0.038, 0.009, 0.014);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.038, 0.044, 0.114);
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.038, 0.044, 0.114);
  headGroup.add(leftBrow, rightBrow);

  // Professionally Styled Short Dark Brown Hair + Side Temples
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.131, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairMesh.scale.set(0.9, 1.02, 0.99);
  hairMesh.position.set(0, 0.02, -0.005);
  hairMesh.rotation.x = -0.22;
  headGroup.add(hairMesh);

  const sideburnGeo = new THREE.BoxGeometry(0.014, 0.048, 0.036);
  const sbL = new THREE.Mesh(sideburnGeo, hairMat);
  sbL.position.set(-0.106, 0.012, 0.02);
  const sbR = sbL.clone();
  sbR.position.x = 0.106;
  headGroup.add(sbL, sbR);

  if (options.isPolice) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.138, 0.075, 14),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 }),
    );
    cap.position.y = 0.11;
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.018, 0.13),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 }),
    );
    brim.position.set(0, 0.08, 0.1);
    headGroup.add(cap, brim);
  }

  // Light Stubble / Full Beard Mesh attached to Jaw
  const beardMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.068, 0.076, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
    hairMat,
  );
  beardMesh.position.set(0, -0.024, 0.042);
  beardMesh.visible = options.hasBeard ?? true;
  jawGroup.add(beardMesh);

  // 4. Articulated Upper & Lower Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const makeArm = (
    side: -1 | 1,
  ): { shoulder: THREE.Group; forearm: THREE.Group; wristTarget: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.275, 0.46, 0);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), jacketMat);
    deltoid.castShadow = true;
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.25, 10), jacketMat);
    upperArm.position.y = -0.125;
    upperArm.castShadow = true;
    shoulder.add(deltoid, upperArm);

    const forearm = new THREE.Group();
    forearm.position.y = -0.25;
    shoulder.add(forearm);

    const sleeveLower = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.039, 0.22, 10), jacketMat);
    sleeveLower.position.y = -0.11;
    sleeveLower.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.082, 0.066), skinMat);
    hand.position.y = -0.245;
    forearm.add(sleeveLower, hand);

    return { shoulder, forearm, wristTarget: forearm };
  };

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);
  torsoGroup.add(leftArmRig.shoulder, rightArmRig.shoulder);

  // Luxury Steel & Dark-Dial Wristwatch on Left Wrist
  const watchGroup = new THREE.Group();
  watchGroup.position.set(0, -0.2, 0);
  const strap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.022, 12),
    new THREE.MeshStandardMaterial({ color: '#a1a1aa', metalness: 0.9, roughness: 0.22 }),
  );
  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.6, roughness: 0.15 }),
  );
  dial.rotation.z = Math.PI / 2;
  dial.position.set(-0.04, 0, 0);
  watchGroup.add(strap, dial);
  leftArmRig.forearm.add(watchGroup);

  // Weapon Mount on Right Hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.255, 0.05);
  rightArmRig.forearm.add(weaponMount);

  const pistolMesh = new THREE.Group();
  const slide = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.052, 0.21),
    new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.82, roughness: 0.24 }),
  );
  slide.position.set(0, 0.02, 0.075);
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.105, 0.052),
    new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.8 }),
  );
  grip.position.set(0, -0.032, 0);
  grip.rotation.x = 0.22;
  pistolMesh.add(slide, grip);
  weaponMount.add(pistolMesh);

  // 5. Articulated Legs (Hip -> Thigh -> Knee -> Shin -> Boot/Shoe)
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.102, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.38, 12), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.38;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.37, 12), pantsMat);
    shin.position.y = -0.185;
    shin.castShadow = true;

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.095, 0.225), shoeMat);
    shoe.position.set(0, -0.415, 0.042);
    shoe.castShadow = true;
    knee.add(shin, shoe);

    return { hip, knee };
  };

  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const applyOutfit = (outfitId: OutfitId, overrideTopHex?: string) => {
    const def = OUTFIT_CATALOG[outfitId] ?? OUTFIT_CATALOG.navy_polo;
    jacketMat.color.set(overrideTopHex || def.topColor);
    jacketMat.roughness = def.roughness;
    undershirtMat.color.set(def.undershirtColor);
    pantsMat.color.set(def.pantsColor);
    shoeMat.color.set(def.shoeColor);
    beltMat.color.set(def.beltColor);
    collarGroup.visible = def.hasCollar;
    tieMesh.visible = def.hasTie;
    lapelsGroup.visible = def.hasJacketLapels;
    hoodMesh.visible = def.hasHood;
    watchGroup.visible = def.hasWatch;
    chestTorso.scale.set(1.12 * def.bulkScale, 1, 0.68 * def.bulkScale);
  };

  applyOutfit(options.outfitId ?? 'navy_polo', options.jacketColor);

  return {
    root,
    bodyPivot,
    pelvisGroup,
    torsoGroup,
    neckPivot,
    headGroup,
    jawGroup,
    leftBrow,
    rightBrow,
    leftEyelid: eyeLData.eyelid,
    rightEyelid: eyeRData.eyelid,
    leftEyePivot: eyeLData.eyePivot,
    rightEyePivot: eyeRData.eyePivot,
    leftArm: leftArmRig.shoulder,
    leftForearm: leftArmRig.forearm,
    rightArm: rightArmRig.shoulder,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightLeg: rightLegRig.hip,
    rightKnee: rightLegRig.knee,
    weaponMount,
    contactShadow,
    jacketMat,
    undershirtMat,
    pantsMat,
    shoeMat,
    beltMat,
    skinMat,
    hairMesh,
    beardMesh,
    collarGroup,
    tieMesh,
    lapelsGroup,
    hoodMesh,
    watchGroup,
    applyOutfit,
  };
}

export interface VehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group; // Suspended sprung chassis for tilt/roll physics
  bodyMat: THREE.MeshPhysicalMaterial;
  wheels: THREE.Group[];
  driverDoorPivot: THREE.Group;
  passengerDoorPivot: THREE.Group;
  headlightLeft: THREE.Mesh;
  headlightRight: THREE.Mesh;
  headlightBeam: THREE.SpotLight;
  taillightMat: THREE.MeshStandardMaterial;
  sirenBar?: THREE.Mesh;
}

export function createSedanModel(
  shadowTex: THREE.Texture,
  paintHex: string,
  isPolice = false,
): VehicleRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowTex, 1.35, 2.35));

  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.65,
    metalness: 0.25,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: '#27272a',
    roughness: 0.85,
    metalness: 0.05,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.12,
    metalness: 0.75,
    transparent: true,
    opacity: 0.55,
  });

  // Lower hull floor & front/rear fenders
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 4.3), trimMat);
  floorPan.position.y = 0.36;
  chassisGroup.add(floorPan);

  const frontSection = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.52, 1.48), bodyMat);
  frontSection.position.set(0, 0.6, 1.44);
  frontSection.castShadow = true;
  chassisGroup.add(frontSection);

  const rearSection = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.54, 1.42), bodyMat);
  rearSection.position.set(0, 0.62, -1.46);
  rearSection.castShadow = true;
  chassisGroup.add(rearSection);

  // Hood slope
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.35), bodyMat);
  hood.position.set(0, 0.85, 1.35);
  hood.rotation.x = 0.06;
  chassisGroup.add(hood);

  // Roof + A/B/C Pillars (open cabin interior so seated protagonist is visible!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 1.98), bodyMat);
  roof.position.set(0, 1.36, -0.15);
  roof.castShadow = true;
  chassisGroup.add(roof);

  const pillarGeo = new THREE.BoxGeometry(0.08, 0.56, 0.1);
  for (const [px, pz] of [
    [-0.78, 0.72],
    [0.78, 0.72],
    [-0.78, -1.04],
    [0.78, -1.04],
  ]) {
    const p = new THREE.Mesh(pillarGeo, bodyMat);
    p.position.set(px, 1.09, pz);
    chassisGroup.add(p);
  }

  // Interior Dashboard, Steering Wheel, Driver & Passenger Seats
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.34, 0.42), interiorMat);
  dash.position.set(0, 0.74, 0.62);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), trimMat);
  wheelRim.position.set(-0.42, 0.88, 0.38);
  wheelRim.rotation.x = 0.42;
  chassisGroup.add(dash, wheelRim);

  for (const sx of [-0.42, 0.42]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.56), interiorMat);
    seatBase.position.set(sx, 0.48, -0.12);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.14), interiorMat);
    seatBack.position.set(sx, 0.78, -0.36);
    seatBack.rotation.x = -0.14;
    chassisGroup.add(seatBase, seatBack);
  }

  // Hinged Driver Door (left, x = -0.94, pivot at front hinge z = 0.7)
  const makeDoor = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.92, 0.6, 0.68);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.54, 1.38), bodyMat);
    panel.position.set(0, 0, -0.69);
    panel.castShadow = true;
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 1.16), glassMat);
    winGlass.position.set(0, 0.42, -0.69);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.04, 0.14),
      new THREE.MeshStandardMaterial({ color: '#d4d4d8', metalness: 0.85, roughness: 0.25 }),
    );
    handle.position.set(side * 0.055, 0.12, -1.14);
    pivot.add(panel, winGlass, handle);
    chassisGroup.add(pivot);
    return pivot;
  };
  const driverDoorPivot = makeDoor(-1);
  const passengerDoorPivot = makeDoor(1);

  // Windshield & rear window
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 0.06), glassMat);
  windshield.position.set(0, 1.12, 0.82);
  windshield.rotation.x = -0.58;
  chassisGroup.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.42, 0.06), glassMat);
  rearGlass.position.set(0, 1.12, -1.12);
  rearGlass.rotation.x = 0.6;
  chassisGroup.add(rearGlass);

  // Bumpers & Grille
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.2, 0.22), trimMat);
  frontBumper.position.set(0, 0.38, 2.15);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.2, 0.2), trimMat);
  rearBumper.position.set(0, 0.38, -2.15);
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.8, roughness: 0.3 }),
  );
  grille.position.set(0, 0.62, 2.18);
  chassisGroup.add(frontBumper, rearBumper, grille);

  // Headlights
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fef08a',
    emissiveIntensity: 0.2,
    roughness: 0.15,
  });
  const headlightLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), headMat);
  headlightLeft.position.set(-0.68, 0.66, 2.17);
  const headlightRight = headlightLeft.clone();
  headlightRight.position.x = 0.68;
  chassisGroup.add(headlightLeft, headlightRight);

  const headlightBeam = new THREE.SpotLight('#fffbeb', 0, 38, Math.PI / 5, 0.45, 1.4);
  headlightBeam.position.set(0, 0.85, 2.1);
  headlightBeam.target.position.set(0, 0.2, 16);
  chassisGroup.add(headlightBeam, headlightBeam.target);

  // Taillights
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#991b1b',
    emissive: '#dc2626',
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.06), taillightMat);
  tailL.position.set(-0.66, 0.68, -2.17);
  const tailR = tailL.clone();
  tailR.position.x = 0.66;
  chassisGroup.add(tailL, tailR);

  let sirenBar: THREE.Mesh | undefined;
  if (isPolice) {
    sirenBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.11, 0.26),
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#3b82f6',
        emissiveIntensity: 1.4,
      }),
    );
    sirenBar.position.set(0, 1.45, -0.1);
    chassisGroup.add(sirenBar);
  }

  // 4 Wheels (Tire + Metallic Rim)
  const tireMat = new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.25, metalness: 0.85 });
  const wheelOffsets: [number, number, number][] = [
    [-0.92, 0.36, 1.38],
    [0.92, 0.36, 1.38],
    [-0.92, 0.36, -1.35],
    [0.92, 0.36, -1.35],
  ];
  const wheels: THREE.Group[] = [];
  for (const [wx, wy, wz] of wheelOffsets) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.25, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wGroup.add(tire, rim);
    root.add(wGroup);
    wheels.push(wGroup);
  }

  return {
    root,
    chassisGroup,
    bodyMat,
    wheels,
    driverDoorPivot,
    passengerDoorPivot,
    headlightLeft,
    headlightRight,
    headlightBeam,
    taillightMat,
    sirenBar,
  };
}

export interface WildlifeRig {
  root: THREE.Group;
  legs: THREE.Mesh[];
}

export function createWildlifeModel(shadowTex: THREE.Texture, kind: 'deer' | 'wolf'): WildlifeRig {
  const root = new THREE.Group();
  root.add(createContactShadow(shadowTex, 0.5, 0.75));

  const isDeer = kind === 'deer';
  const coatMat = new THREE.MeshStandardMaterial({
    color: isDeer ? '#8b5e3c' : '#52525b',
    roughness: 0.85,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: isDeer ? '#d6c3a5' : '#a1a1aa',
    roughness: 0.88,
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(isDeer ? 0.44 : 0.38, isDeer ? 0.46 : 0.38, isDeer ? 1.15 : 0.98),
    coatMat,
  );
  body.position.y = isDeer ? 0.84 : 0.62;
  body.castShadow = true;
  root.add(body);

  const neck = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, isDeer ? 0.48 : 0.26, 0.22),
    coatMat,
  );
  neck.position.set(0, isDeer ? 1.12 : 0.78, isDeer ? 0.48 : 0.42);
  neck.rotation.x = 0.42;
  root.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.34), coatMat);
  head.position.set(0, isDeer ? 1.32 : 0.88, isDeer ? 0.66 : 0.58);
  root.add(head);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.22), bellyMat);
  tail.position.set(0, isDeer ? 0.92 : 0.68, isDeer ? -0.6 : -0.54);
  tail.rotation.x = isDeer ? -0.3 : -0.6;
  root.add(tail);

  if (isDeer) {
    const antlerMat = new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.6 });
    const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.34, 6), antlerMat);
    antL.position.set(-0.09, 1.54, 0.62);
    antL.rotation.z = 0.32;
    const antR = antL.clone();
    antR.position.x = 0.09;
    antR.rotation.z = -0.32;
    root.add(antL, antR);
  }

  const legLen = isDeer ? 0.64 : 0.46;
  const legGeo = new THREE.CylinderGeometry(0.045, 0.035, legLen, 8);
  const legPos: [number, number, number][] = [
    [-0.14, legLen / 2, 0.42],
    [0.14, legLen / 2, 0.42],
    [-0.14, legLen / 2, -0.4],
    [0.14, legLen / 2, -0.4],
  ];
  const legs: THREE.Mesh[] = [];
  for (const [lx, ly, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    root.add(leg);
    legs.push(leg);
  }

  return { root, legs };
}

export function buildArchitectureGroup(textures: ProceduralTextureSet): {
  group: THREE.Group;
  windowLights: THREE.MeshStandardMaterial;
  homesteadDoorPivot: THREE.Group;
} {
  const group = new THREE.Group();

  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timberMap,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.04,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.05,
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: '#3b332f', roughness: 0.75 });
  const roofSlateMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 });
  const barnRedMat = new THREE.MeshStandardMaterial({ color: '#6b2722', roughness: 0.8 });
  const windowLights = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#f59e0b',
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  // 1. Reed Homestead Farmhouse (-35, 0, 21.5) with hinged front door, porch bench, desk terminal, and climbable ladder
  const house = new THREE.Group();
  house.position.set(-35, 0, 21.5);
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.6, 10.6), concreteMat);
  foundation.position.y = 0.3;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(11, 3.6, 10), timberMat);
  walls.position.y = 2.4;
  walls.castShadow = true;
  walls.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 2.8, 4), roofDarkMat);
  roof.position.y = 5.55;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const porch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 2.8), timberMat);
  porch.position.set(0, 0.45, -6.1);

  // Hinged Front Door
  const doorJamb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.65, 0.28), roofDarkMat);
  doorJamb.position.set(0, 1.85, -5.05);
  const homesteadDoorPivot = new THREE.Group();
  homesteadDoorPivot.position.set(-0.68, 1.75, -5.12);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.35, 0.12), timberMat);
  doorLeaf.position.set(0.68, 0, 0);
  const doorknob = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#D6A64B', metalness: 0.85, roughness: 0.25 }),
  );
  doorknob.position.set(1.2, -0.08, -0.09);
  homesteadDoorPivot.add(doorLeaf, doorknob);

  // Porch Sitting Chair
  const chair = new THREE.Group();
  chair.position.set(-2.0, 0.58, -6.2);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.72), timberMat);
  seat.position.y = 0.44;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.1), timberMat);
  back.position.set(0, 0.76, 0.31);
  chair.add(seat, back);

  // Homestead Desk & Field Computer Terminal on East Porch
  const desk = new THREE.Group();
  desk.position.set(2.1, 0.58, -6.1);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.78, 0.68), timberMat);
  deskTop.position.y = 0.39;
  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.36, 0.06),
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#38bdf8',
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
  );
  monitor.position.set(0, 1.0, 0);
  desk.add(deskTop, monitor);

  // Climbable Side Ladder on East Wall (world x = -29.3, z = 21.5)
  const ladder = new THREE.Group();
  ladder.position.set(5.65, 0, 0);
  const railMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.45 });
  const lRail1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.3, 6), railMat);
  lRail1.position.set(0, 2.15, -0.32);
  const lRail2 = lRail1.clone();
  lRail2.position.z = 0.32;
  ladder.add(lRail1, lRail2);
  for (let ry = 0.45; ry <= 4.0; ry += 0.45) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.64, 6), railMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(0, ry, 0);
    ladder.add(rung);
  }

  const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.14), windowLights);
  win1.position.set(-3.1, 2.5, -5.02);
  const win2 = win1.clone();
  win2.position.x = 3.1;
  house.add(foundation, walls, roof, porch, doorJamb, homesteadDoorPivot, chair, desk, ladder, win1, win2);
  group.add(house);

  // 2. Village Barn (-47, 0, -14)
  const barn = new THREE.Group();
  barn.position.set(-47, 0, -14);
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.4, 11.5), barnRedMat);
  bBody.position.y = 2.2;
  bBody.castShadow = true;
  bBody.receiveShadow = true;
  const bRoof = new THREE.Mesh(new THREE.CylinderGeometry(0, 7.6, 3.0, 4), roofDarkMat);
  bRoof.position.y = 5.85;
  bRoof.rotation.y = Math.PI / 4;
  const bDoor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.2), timberMat);
  bDoor.position.set(4.78, 1.6, 0);
  bDoor.rotation.y = Math.PI / 2;
  barn.add(bBody, bRoof, bDoor);
  group.add(barn);

  // 3. Green Valley Market (-8.5, 0, 23) + Outdoor Bench
  const market = new THREE.Group();
  market.position.set(-8.5, 0, 23);
  const mBody = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.8, 9.5), concreteMat);
  mBody.position.y = 1.9;
  mBody.castShadow = true;
  mBody.receiveShadow = true;
  const mTrim = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.5, 9.9), roofSlateMat);
  mTrim.position.y = 3.95;
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.18, 2.1),
    new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.7 }),
  );
  awning.position.set(0, 2.75, -5.5);
  awning.rotation.x = 0.22;
  const mWin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 0.15), windowLights);
  mWin.position.set(-2.2, 1.8, -4.78);
  const mDoor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, 0.2), roofDarkMat);
  mDoor.position.set(2.4, 1.25, -4.78);
  const marketBench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.6), timberMat);
  marketBench.position.set(-1.5, 0.24, -6.2);
  market.add(mBody, mTrim, awning, mWin, mDoor, marketBench);
  group.add(market);

  // 4. Valley Fuel & Garage (-8, 0, -20.5)
  const fuel = new THREE.Group();
  fuel.position.set(-8, 0, -20.5);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.45, 6.2), concreteMat);
  canopy.position.y = 4.1;
  canopy.castShadow = true;
  const canopyTrim = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 0.22, 6.4),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.5 }),
  );
  canopyTrim.position.y = 4.35;
  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 4.1, 10), concreteMat);
  p1.position.set(-3.2, 2.05, 0);
  const p2 = p1.clone();
  p2.position.x = 3.2;
  const pump1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.5, 0.55),
    new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.45, metalness: 0.3 }),
  );
  pump1.position.set(-1.3, 0.75, 0);
  const pump2 = pump1.clone();
  pump2.position.x = 1.3;
  fuel.add(canopy, canopyTrim, p1, p2, pump1, pump2);
  group.add(fuel);

  // 5. Green Valley Regional Bank (-31, 0, -75.5)
  const bank = new THREE.Group();
  bank.position.set(-31, 0, -75.5);
  const bankHull = new THREE.Mesh(new THREE.BoxGeometry(15.5, 6.4, 12.5), concreteMat);
  bankHull.position.y = 3.2;
  bankHull.castShadow = true;
  bankHull.receiveShadow = true;
  const bankCornice = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.85, 13.4), roofSlateMat);
  bankCornice.position.y = 6.65;
  for (let cx = -5.5; cx <= 5.5; cx += 2.75) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 5.8, 12), concreteMat);
    col.position.set(cx, 2.9, 6.4);
    col.castShadow = true;
    bank.add(col);
  }
  const bankDoor = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.2, 0.35),
    new THREE.MeshStandardMaterial({ color: '#52525b', metalness: 0.75, roughness: 0.3 }),
  );
  bankDoor.position.set(0, 1.6, 6.3);
  const bankWin = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.8, 0.14), windowLights);
  bankWin.position.set(0, 4.4, 6.26);
  bank.add(bankHull, bankCornice, bankDoor, bankWin);
  group.add(bank);

  // 6. Old Hunter's Cabin (69, 0, 49.5) — grounded to terrain height in engine
  const cabin = new THREE.Group();
  cabin.position.set(69, 0, 49.5);
  const cWall = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.1, 8.2), timberMat);
  cWall.position.y = 1.55;
  cWall.castShadow = true;
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.4, 4), roofDarkMat);
  cRoof.position.y = 4.2;
  cRoof.rotation.y = Math.PI / 4;
  const cWin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.14), windowLights);
  cWin.position.set(-2.2, 1.7, -4.12);
  const cDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.2), roofDarkMat);
  cDoor.position.set(1.2, 1.1, -4.12);
  cabin.add(cWall, cRoof, cWin, cDoor);
  group.add(cabin);

  // 7. Silver Creek Bridge (22, 0, 0)
  const bridge = new THREE.Group();
  bridge.position.set(22, 0, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.5, 7.6), timberMat);
  deck.position.y = 0.02;
  deck.receiveShadow = true;
  const railN = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.75, 0.28), timberMat);
  railN.position.set(0, 0.62, -3.65);
  const railS = railN.clone();
  railS.position.z = 3.65;
  const pierL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 7.2), concreteMat);
  pierL.position.set(-5.2, -1.6, 0);
  const pierR = pierL.clone();
  pierR.position.x = 5.2;
  bridge.add(deck, railN, railS, pierL, pierR);
  group.add(bridge);

  return { group, windowLights, homesteadDoorPivot };
}

export function createPlacedStructureMesh(
  type: 'campfire' | 'shelter',
  textures: ProceduralTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  if (type === 'campfire') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.9 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
      stone.position.set(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55);
      g.add(stone);
    }
    const logMat = new THREE.MeshStandardMaterial({ map: textures.timberMap, color: '#5c4033', roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.9, 7), logMat);
      log.position.y = 0.18;
      log.rotation.z = Math.PI / 2 - 0.35;
      log.rotation.y = (i * Math.PI) / 3;
      g.add(log);
    }
    const ember = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.42, 7),
      new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#ea580c',
        emissiveIntensity: 2.2,
        roughness: 0.4,
      }),
    );
    ember.position.y = 0.25;
    g.add(ember);
    const fireLight = new THREE.PointLight('#fb923c', 2.4, 14, 1.6);
    fireLight.position.y = 0.7;
    g.add(fireLight);
  } else {
    const woodMat = new THREE.MeshStandardMaterial({ map: textures.timberMap, color: 0xffffff, roughness: 0.85 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: '#715b3e', roughness: 0.95 });
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 3.2), thatchMat);
    leftSlope.position.set(-0.85, 1.05, 0);
    leftSlope.rotation.z = 0.72;
    leftSlope.castShadow = true;
    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 3.2), thatchMat);
    rightSlope.position.set(0.85, 1.05, 0);
    rightSlope.rotation.z = -0.72;
    rightSlope.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 8), woodMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = 1.92;
    const matBed = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 2.1),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 }),
    );
    matBed.position.set(0, 0.08, 0);
    g.add(leftSlope, rightSlope, ridge, matBed);
  }
  return g;
}
