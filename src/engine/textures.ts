import * as THREE from 'three';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export interface ProceduralTextureSet {
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  timberMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  shadowDisc: THREE.CanvasTexture;
  skinMap: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 0. Terrain organic grass/earth albedo variation (multiplies with biome vertex colors)
  const [tmCanvas, tmCtx] = makeCanvas(256);
  tmCtx.fillStyle = '#dcdcdc';
  tmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 188 + Math.floor(Math.random() * 58);
    tmCtx.fillStyle = `rgb(${v},${Math.min(255, v + 6)},${v - 6})`;
    tmCtx.fillRect(x, y, 2, 3);
  }
  for (let i = 0; i < 40; i++) {
    tmCtx.fillStyle = 'rgba(130, 125, 110, 0.14)';
    tmCtx.beginPath();
    tmCtx.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 0, Math.PI * 2);
    tmCtx.fill();
  }
  const terrainMap = new THREE.CanvasTexture(tmCanvas);
  terrainMap.colorSpace = THREE.SRGBColorSpace;
  terrainMap.wrapS = THREE.RepeatWrapping;
  terrainMap.wrapT = THREE.RepeatWrapping;
  terrainMap.repeat.set(36, 36);
  terrainMap.anisotropy = maxAnisotropy;

  // 1. Terrain micro-relief bump texture
  const [tbCanvas, tbCtx] = makeCanvas(256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.floor(95 + Math.random() * 65);
    tbCtx.fillStyle = `rgb(${v},${v},${v})`;
    tbCtx.fillRect(x, y, 2, 2);
  }
  const terrainBump = new THREE.CanvasTexture(tbCanvas);
  terrainBump.wrapS = THREE.RepeatWrapping;
  terrainBump.wrapT = THREE.RepeatWrapping;
  terrainBump.repeat.set(32, 32);
  terrainBump.anisotropy = maxAnisotropy;

  // 2. Asphalt road texture (albedo SRGB)
  const [aCanvas, aCtx] = makeCanvas(256);
  aCtx.fillStyle = '#2b2d30';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const v = 36 + Math.floor(Math.random() * 24);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    aCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Subtle shoulder lines and center dashed yellow stripe
  aCtx.fillStyle = 'rgba(218, 218, 212, 0.55)';
  aCtx.fillRect(10, 0, 5, 256);
  aCtx.fillRect(241, 0, 5, 256);
  aCtx.fillStyle = 'rgba(217, 165, 58, 0.8)';
  aCtx.fillRect(125, 14, 6, 86);
  aCtx.fillRect(125, 142, 6, 86);

  const asphaltMap = new THREE.CanvasTexture(aCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.anisotropy = maxAnisotropy;

  // 3. Timber plank texture
  const [wCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#6f5137';
  wCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const tone = 95 + (row % 3) * 12;
    wCtx.fillStyle = `rgb(${tone + 18}, ${tone - 5}, ${tone - 32})`;
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#3b291a';
    wCtx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 14; g++) {
      wCtx.fillStyle = 'rgba(40, 24, 12, 0.14)';
      wCtx.fillRect(Math.random() * 220, y + Math.random() * 26, 35, 1.5);
    }
  }
  const timberMap = new THREE.CanvasTexture(wCanvas);
  timberMap.colorSpace = THREE.SRGBColorSpace;
  timberMap.wrapS = THREE.RepeatWrapping;
  timberMap.wrapT = THREE.RepeatWrapping;
  timberMap.anisotropy = maxAnisotropy;

  // 4. Architectural stone/concrete texture
  const [cCanvas, cCtx] = makeCanvas(256);
  cCtx.fillStyle = '#b4b1a9';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 160 + Math.floor(Math.random() * 32);
    cCtx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  cCtx.strokeStyle = 'rgba(70, 68, 64, 0.25)';
  cCtx.lineWidth = 1;
  for (let y = 0; y < 256; y += 32) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(256, y);
    cCtx.stroke();
  }
  const concreteMap = new THREE.CanvasTexture(cCanvas);
  concreteMap.colorSpace = THREE.SRGBColorSpace;
  concreteMap.wrapS = THREE.RepeatWrapping;
  concreteMap.wrapT = THREE.RepeatWrapping;
  concreteMap.anisotropy = maxAnisotropy;

  // 5. Water ripple bump map
  const [wbCanvas, wbCtx] = makeCanvas(256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const wave =
        Math.sin(x * 0.08 + y * 0.05) * 28 + Math.cos(y * 0.11 - x * 0.04) * 24 + 128;
      const v = Math.max(0, Math.min(255, Math.floor(wave)));
      wbCtx.fillStyle = `rgb(${v},${v},${v})`;
      wbCtx.fillRect(x, y, 4, 4);
    }
  }
  const waterBump = new THREE.CanvasTexture(wbCanvas);
  waterBump.wrapS = THREE.RepeatWrapping;
  waterBump.wrapT = THREE.RepeatWrapping;
  waterBump.repeat.set(4, 18);

  // 6. Soft radial contact shadow disc
  const [sCanvas, sCtx] = makeCanvas(128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowDisc = new THREE.CanvasTexture(sCanvas);

  // 7. Realistic Human Skin Albedo + Pore Micro-Relief Bump
  const [skCanvas, skCtx] = makeCanvas(128);
  skCtx.fillStyle = '#f2ebe6';
  skCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2400; i++) {
    const r = 224 + Math.floor(Math.random() * 24);
    const g = 205 + Math.floor(Math.random() * 22);
    const b = 192 + Math.floor(Math.random() * 20);
    skCtx.fillStyle = `rgb(${r},${g},${b})`;
    skCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const skinMap = new THREE.CanvasTexture(skCanvas);
  skinMap.colorSpace = THREE.SRGBColorSpace;
  skinMap.wrapS = THREE.RepeatWrapping;
  skinMap.wrapT = THREE.RepeatWrapping;

  const [skbCanvas, skbCtx] = makeCanvas(128);
  skbCtx.fillStyle = '#808080';
  skbCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const v = 108 + Math.floor(Math.random() * 40);
    skbCtx.fillStyle = `rgb(${v},${v},${v})`;
    skbCtx.fillRect(Math.random() * 128, Math.random() * 128, 1, 1);
  }
  const skinBump = new THREE.CanvasTexture(skbCanvas);
  skinBump.wrapS = THREE.RepeatWrapping;
  skinBump.wrapT = THREE.RepeatWrapping;

  // 8. Woven Cloth / Twill Denim Bump
  const [clCanvas, clCtx] = makeCanvas(128);
  clCtx.fillStyle = '#808080';
  clCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const weave = ((x + y) % 4 === 0 ? 148 : 108) + Math.floor(Math.random() * 16);
      clCtx.fillStyle = `rgb(${weave},${weave},${weave})`;
      clCtx.fillRect(x, y, 2, 2);
    }
  }
  const clothBump = new THREE.CanvasTexture(clCanvas);
  clothBump.wrapS = THREE.RepeatWrapping;
  clothBump.wrapT = THREE.RepeatWrapping;
  clothBump.repeat.set(4, 4);

  return {
    terrainMap,
    terrainBump,
    asphaltMap,
    timberMap,
    concreteMap,
    waterBump,
    shadowDisc,
    skinMap,
    skinBump,
    clothBump,
    dispose: () => {
      terrainMap.dispose();
      terrainBump.dispose();
      asphaltMap.dispose();
      timberMap.dispose();
      concreteMap.dispose();
      waterBump.dispose();
      shadowDisc.dispose();
      skinMap.dispose();
      skinBump.dispose();
      clothBump.dispose();
    },
  };
}
