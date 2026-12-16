import * as THREE from 'three';

export interface WorldMaterialPair {
  floor: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
}

function makeBumpNoise(seed: number, contrast = 1.0, scale = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const gx = Math.floor(x / scale);
      const gy = Math.floor(y / scale);
      const n = Math.sin(gx * 12.9898 + gy * 78.233 + seed) * 43758.5453;
      const v = Math.floor(128 + ((n - Math.floor(n)) - 0.5) * 140 * contrast);
      const idx = (y * 256 + x) * 4;
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = Math.max(0, Math.min(255, v));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStadiumMaterials(): WorldMaterialPair {
  // Lush mowed stadium turf with crisp chalk sidelines + micro grain
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const bands = 4;
  const h = 512 / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7a38' : '#268e42';
    ctx.fillRect(0, i * h, 512, h);
  }
  // Fine turf blade texture
  for (let i = 0; i < 4500; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 5);
  }
  // White chalk sidelines & center markings
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(14, 0, 10, 512);
  ctx.fillRect(488, 0, 10, 512);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(252, 24, 8, 200);
  ctx.fillRect(252, 288, 8, 200);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // Stadium metallic wall with glowing LED sponsor ribbon
  const wc = document.createElement('canvas');
  wc.width = 256;
  wc.height = 256;
  const wctx = wc.getContext('2d')!;
  wctx.fillStyle = '#182842';
  wctx.fillRect(0, 0, 256, 256);
  wctx.fillStyle = '#253f66';
  for (let y = 0; y < 256; y += 32) wctx.fillRect(0, y, 256, 4);
  wctx.fillStyle = '#38bdf8';
  wctx.fillRect(44, 0, 16, 256);
  wctx.fillStyle = '#facc15';
  wctx.fillRect(190, 0, 14, 256);

  const wmap = new THREE.CanvasTexture(wc);
  wmap.wrapS = THREE.RepeatWrapping;
  wmap.wrapT = THREE.RepeatWrapping;
  wmap.colorSpace = THREE.SRGBColorSpace;

  return {
    floor: new THREE.MeshStandardMaterial({
      map,
      bumpMap: makeBumpNoise(11, 0.85, 2),
      bumpScale: 0.08,
      roughness: 0.78,
      metalness: 0.04,
    }),
    wall: new THREE.MeshStandardMaterial({
      map: wmap,
      roughness: 0.35,
      metalness: 0.45,
      side: THREE.DoubleSide,
    }),
  };
}

function makePotreroMaterials(): WorldMaterialPair {
  // Weathered terracotta clay & dirt street pitch
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a85a32';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const x = (i * 131) % 512;
    const y = (i * 257) % 512;
    const s = 3 + (i % 7);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(65,28,12,0.16)' : 'rgba(245,180,120,0.12)';
    ctx.fillRect(x, y, s, s);
  }
  // Faded street chalk lines
  ctx.fillStyle = 'rgba(255,244,225,0.65)';
  ctx.fillRect(16, 0, 9, 512);
  ctx.fillRect(487, 0, 9, 512);
  ctx.fillStyle = 'rgba(255,244,225,0.3)';
  ctx.fillRect(252, 30, 7, 180);
  ctx.fillRect(252, 290, 7, 180);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // Brick wall texture
  const wc = document.createElement('canvas');
  wc.width = 256;
  wc.height = 256;
  const wctx = wc.getContext('2d')!;
  wctx.fillStyle = '#5c2614';
  wctx.fillRect(0, 0, 256, 256);
  wctx.fillStyle = '#8c371c';
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      wctx.fillRect(col * 64 + off + 3, y + 3, 58, 26);
    }
  }
  const wmap = new THREE.CanvasTexture(wc);
  wmap.wrapS = THREE.RepeatWrapping;
  wmap.wrapT = THREE.RepeatWrapping;
  wmap.colorSpace = THREE.SRGBColorSpace;

  return {
    floor: new THREE.MeshStandardMaterial({
      map,
      bumpMap: makeBumpNoise(27, 1.2, 3),
      bumpScale: 0.14,
      roughness: 0.86,
      metalness: 0.05,
    }),
    wall: new THREE.MeshStandardMaterial({
      map: wmap,
      bumpMap: makeBumpNoise(31, 1.0, 2),
      bumpScale: 0.12,
      roughness: 0.75,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  };
}

function makeAlpinoMaterials(): WorldMaterialPair {
  // Glossy crystalline glacier ice surface with hairline cracks and snow shoulders
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#dff4ff');
  g.addColorStop(0.15, '#8ecae6');
  g.addColorStop(0.5, '#a8dcf5');
  g.addColorStop(0.85, '#8ecae6');
  g.addColorStop(1, '#dff4ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle ice facet cracks
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const x0 = (i * 89) % 512;
    const y0 = (i * 151) % 512;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + ((i % 2 ? 1 : -1) * 45), y0 + 55);
    ctx.stroke();
  }
  // Ice blue guide stripes
  ctx.fillStyle = 'rgba(14,165,233,0.45)';
  ctx.fillRect(248, 0, 16, 512);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const wc = document.createElement('canvas');
  wc.width = 256;
  wc.height = 256;
  const wctx = wc.getContext('2d')!;
  wctx.fillStyle = '#244761';
  wctx.fillRect(0, 0, 256, 256);
  wctx.fillStyle = '#67e8f9';
  wctx.fillRect(72, 0, 12, 256);
  wctx.fillStyle = '#e0f2fe';
  wctx.fillRect(108, 0, 32, 256);
  const wmap = new THREE.CanvasTexture(wc);
  wmap.wrapS = THREE.RepeatWrapping;
  wmap.wrapT = THREE.RepeatWrapping;
  wmap.colorSpace = THREE.SRGBColorSpace;

  return {
    floor: new THREE.MeshStandardMaterial({
      map,
      bumpMap: makeBumpNoise(44, 0.45, 4),
      bumpScale: 0.04,
      roughness: 0.16,
      metalness: 0.15,
    }),
    wall: new THREE.MeshStandardMaterial({
      map: wmap,
      roughness: 0.25,
      metalness: 0.35,
      side: THREE.DoubleSide,
    }),
  };
}

function makeVolcanMaterials(): WorldMaterialPair {
  // Cracked obsidian basalt with glowing emissive lava veins!
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b181a';
  ctx.fillRect(0, 0, 512, 512);

  // Emissive mask canvas for molten cracks
  const ec = document.createElement('canvas');
  ec.width = 512;
  ec.height = 512;
  const ectx = ec.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  // Draw glowing magma fissures
  ctx.strokeStyle = '#ff6a1a';
  ctx.lineWidth = 4;
  ectx.strokeStyle = '#ff5a00';
  ectx.lineWidth = 5;
  for (let i = 0; i < 18; i++) {
    const x0 = (i * 113) % 512;
    const y0 = (i * 71) % 512;
    const pts: [number, number][] = [
      [x0, y0],
      [x0 + 36, y0 + 28],
      [x0 + 18, y0 + 74],
      [x0 + 62, y0 + 112],
    ];
    for (const target of [ctx, ectx]) {
      target.beginPath();
      target.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) target.lineTo(pts[k][0], pts[k][1]);
      target.stroke();
    }
  }
  // Glowing lava edge channels
  for (const target of [ctx, ectx]) {
    target.fillStyle = '#ff6b1a';
    target.fillRect(10, 0, 12, 512);
    target.fillRect(490, 0, 12, 512);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  const wc = document.createElement('canvas');
  wc.width = 256;
  wc.height = 256;
  const wctx = wc.getContext('2d')!;
  wctx.fillStyle = '#1f1719';
  wctx.fillRect(0, 0, 256, 256);
  wctx.fillStyle = '#ea580c';
  wctx.fillRect(58, 0, 14, 256);
  wctx.fillStyle = '#facc15';
  wctx.fillRect(118, 0, 10, 256);
  const wmap = new THREE.CanvasTexture(wc);
  wmap.wrapS = THREE.RepeatWrapping;
  wmap.wrapT = THREE.RepeatWrapping;
  wmap.colorSpace = THREE.SRGBColorSpace;

  return {
    floor: new THREE.MeshStandardMaterial({
      map,
      emissive: new THREE.Color('#ff5500'),
      emissiveMap,
      emissiveIntensity: 1.5,
      bumpMap: makeBumpNoise(89, 1.35, 3),
      bumpScale: 0.16,
      roughness: 0.58,
      metalness: 0.25,
    }),
    wall: new THREE.MeshStandardMaterial({
      map: wmap,
      emissive: new THREE.Color('#c2410c'),
      emissiveIntensity: 0.3,
      roughness: 0.45,
      metalness: 0.45,
      side: THREE.DoubleSide,
    }),
  };
}

export function buildAllWorldMaterials(): WorldMaterialPair[] {
  return [
    makeStadiumMaterials(),
    makePotreroMaterials(),
    makeAlpinoMaterials(),
    makeVolcanMaterials(),
  ];
}

export function makeUndersideMaterial(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  for (let y = 0; y < 256; y += 64) {
    ctx.strokeRect(4, y + 4, 248, 56);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.55,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });
}
