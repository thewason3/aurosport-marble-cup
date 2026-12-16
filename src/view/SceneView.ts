import * as THREE from 'three';
import { CFG, type MarbleSkin } from '../config';
import type { Simulation } from '../core/Simulation';
import type { Marble } from '../marble/Marble';
import type { MeshData, TrackSample } from '../track/Track';
import { WORLDS, WORLD_STARTS } from '../track/courses';

function makePitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const bands = 4;
  const h = c.height / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e6e6e6' : '#cfcfcf';
    ctx.fillRect(0, i * h, c.width, h);
  }
  // Subtle surface grain
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 73) % 512, (i * 137) % 512, 3, 3);
  }
  // White chalk sidelines & center dashed line
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(14, 0, 10, c.height);
  ctx.fillRect(c.width - 24, 0, 10, c.height);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(c.width / 2 - 4, 24, 8, 196);
  ctx.fillRect(c.width / 2 - 4, 286, 8, 196);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeChevronTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 512);

  // Side glow borders
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);

  // 3 bright chevrons pointing along +V (forward)
  ctx.strokeStyle = color;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const y = 110 + i * 155;
    ctx.beginPath();
    ctx.moveTo(42, y + 65);
    ctx.lineTo(128, y - 20);
    ctx.lineTo(214, y + 65);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePortalCurtainTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  g.addColorStop(0, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.45, color);
  g.addColorStop(0.85, 'rgba(15,23,42,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Swirling arcs
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(128, 128, 36 + i * 12, a, a + 1.3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(label: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeYouBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(10, 6, 140, 44, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Downward pointer triangle
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(68, 50);
  ctx.lineTo(92, 50);
  ctx.lineTo(80, 66);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111827';
  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TÚ', 80, 29);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMarbleTexture(color: THREE.Color, isPlayer: boolean, skin?: MarbleSkin): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const primary = skin ? skin.primary : `#${color.getHexString()}`;
  const secondary = skin ? skin.secondary : '#f8fafc';
  const pattern = skin?.pattern ?? (isPlayer ? 'swirl' : 'football');

  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, c.width, c.height);

  if (pattern === 'swirl' || pattern === 'neon') {
    ctx.fillStyle = primary;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const x0 = i * 64;
      ctx.moveTo(x0, 0);
      ctx.bezierCurveTo(x0 + 40, 40, x0 - 20, 88, x0 + 32, 128);
      ctx.lineTo(x0 + 62, 128);
      ctx.bezierCurveTo(x0 + 10, 88, x0 + 70, 40, x0 + 30, 0);
      ctx.closePath();
      ctx.fill();
    }
    if (pattern === 'neon') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 64);
      ctx.lineTo(256, 64);
      ctx.stroke();
    }
  } else if (pattern === 'stripes') {
    ctx.fillStyle = primary;
    for (let i = 0; i < 8; i += 2) {
      ctx.fillRect(i * 32, 0, 32, c.height);
    }
  } else if (pattern === 'gold') {
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.5, '#f59e0b');
    g.addColorStop(1, '#fef08a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc((i + 0.5) * (256 / 6), i % 2 === 0 ? 48 : 80, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Classic football pentagon-inspired pattern
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, c.width, 24);
    ctx.fillRect(0, c.height - 24, c.width, 24);
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) * (c.width / 6);
      const y = i % 2 === 0 ? 50 : 78;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGeometry(data: MeshData, colors?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  return g;
}

interface PortalVisual {
  ring: THREE.Mesh;
  curtain: THREE.Mesh;
}

interface ParticleSlot {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _tmpColor = new THREE.Color();
const _qSpin = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

/** Three.js view synced to a Simulation instance. */
export class SceneView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();

  private readonly marbleMeshes = new Map<Marble, THREE.Mesh>();
  private readonly bumperMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseScale: number }[] = [];
  private readonly spinnerMeshes: THREE.Group[] = [];
  private readonly coneMeshes: THREE.Mesh[] = [];
  private readonly padTextures: THREE.CanvasTexture[] = [];
  private readonly portals: PortalVisual[] = [];

  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly playerBadge: THREE.Sprite;
  private startGateMesh: THREE.Mesh | null = null;
  private trophyMesh: THREE.Group | null = null;

  // Pooled particle system for speed trails & impact bursts
  private readonly maxParticles = 260;
  private readonly particles: ParticleSlot[] = [];
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particlePositions: Float32Array;
  private readonly particleColors: Float32Array;
  private particleCursor = 0;

  constructor(canvas: HTMLCanvasElement, private readonly sim: Simulation) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const firstTheme = WORLDS[0].theme;
    this.scene.background = new THREE.Color(firstTheme.skyColor);
    this.scene.fog = new THREE.Fog(firstTheme.fogColor, 120, 390);

    this.hemi = new THREE.HemisphereLight('#e0f4ff', firstTheme.ambientGround, 0.95);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff8e7', 1.75);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 230;
    const d = 58;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.buildTrackMeshes();
    this.buildGatesPortalsAndSigns();
    this.buildObstacles();
    this.buildWorldScenery();
    this.buildMarbles();

    // Floating gold "TÚ" badge above player marble
    const badgeMat = new THREE.SpriteMaterial({ map: makeYouBadgeTexture(), depthTest: false, transparent: true });
    this.playerBadge = new THREE.Sprite(badgeMat);
    this.playerBadge.scale.set(1.65, 0.75, 1);
    this.playerBadge.renderOrder = 10;
    this.scene.add(this.playerBadge);

    // Particle pool
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleColors = new Float32Array(this.maxParticles * 3);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        pos: new THREE.Vector3(0, -9999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        color: new THREE.Color('#fbbf24'),
      });
      this.particlePositions[i * 3 + 1] = -9999;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pPoints = new THREE.Points(this.particleGeo, pMat);
    pPoints.frustumCulled = false;
    this.scene.add(pPoints);
  }

  emitBurst(origin: THREE.Vector3, colorHex: string, count = 18, speed = 8) {
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      slot.pos.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const r = (0.3 + Math.random() * 0.7) * speed;
      slot.vel.set(Math.cos(a) * r, up * speed * 0.7, Math.sin(a) * r);
      slot.maxLife = 0.35 + Math.random() * 0.35;
      slot.life = slot.maxLife;
      slot.color.copy(col);
    }
  }

  private emitTrail(origin: THREE.Vector3, colorHex: string) {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    slot.pos.copy(origin).add(
      new THREE.Vector3((Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.45),
    );
    slot.vel.set((Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4);
    slot.maxLife = 0.28 + Math.random() * 0.2;
    slot.life = slot.maxLife;
    slot.color.set(colorHex);
  }

  private buildTrackMeshes() {
    const track = this.sim.track;
    const floorColors: number[] = [];
    for (const s of track.samples) {
      const wIdx = this.sim.worldIndexAt(s.dist);
      const c = new THREE.Color(WORLDS[wIdx].theme.floorColor);
      floorColors.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }

    const floorGeo = makeGeometry(track.floor, floorColors);
    const floorMat = new THREE.MeshStandardMaterial({
      map: makePitchTexture(),
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    const wallColors: number[] = [];
    for (let side = 0; side < 2; side++) {
      for (const s of track.samples) {
        const wIdx = this.sim.worldIndexAt(s.dist);
        const c = new THREE.Color(WORLDS[wIdx].theme.wallColor);
        for (let k = 0; k < 4; k++) wallColors.push(c.r, c.g, c.b);
      }
    }
    const wallGeo = makeGeometry(track.walls, wallColors);
    const wallMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    this.scene.add(wallMesh);
  }

  private placeArch(sample: TrackSample, color: string, height = 6.2, label?: string): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(sample.pos);
    g.quaternion.copy(this.sim.track.frameQuat(sample));
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.35 });
    const hw = this.sim.track.halfWidth + 0.55;
    const pillarGeo = new THREE.BoxGeometry(0.7, height, 0.7);
    const left = new THREE.Mesh(pillarGeo, mat);
    left.position.set(-hw, height / 2, 0);
    left.castShadow = true;
    const right = new THREE.Mesh(pillarGeo, mat);
    right.position.set(hw, height / 2, 0);
    right.castShadow = true;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.7, 0.85, 0.75), mat);
    bar.position.set(0, height, 0);
    g.add(left, right, bar);

    if (label) {
      const signTex = makeSignTexture(label, color);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.65, 2.2), signMat);
      sign.position.set(0, height + 1.45, 0);
      g.add(sign);
    }

    this.scene.add(g);
    return g;
  }

  private buildGatesPortalsAndSigns() {
    // Starting gate
    const startSample = this.sim.track.sampleAt(this.sim.startDist + 0.6);
    const gateGeo = new THREE.BoxGeometry(this.sim.track.width, 1.8, 0.35);
    const gateMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    this.startGateMesh = new THREE.Mesh(gateGeo, gateMat);
    this.startGateMesh.position.copy(startSample.pos).addScaledVector(startSample.up, 0.9);
    this.startGateMesh.quaternion.copy(this.sim.track.frameQuat(startSample));
    this.scene.add(this.startGateMesh);

    // Dimensional portals between every world boundary
    for (let i = 1; i < WORLD_STARTS.length; i++) {
      const ps = this.sim.track.sampleAt(WORLD_STARTS[i]);
      const nextWorld = WORLDS[i];
      const portalCol = nextWorld.theme.accentColor;
      this.placeArch(ps, portalCol, 7.2, nextWorld.name.toUpperCase());

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.8, 0.34, 14, 42),
        new THREE.MeshBasicMaterial({ color: portalCol }),
      );
      ring.position.copy(ps.pos).addScaledVector(ps.up, 3.8);
      ring.quaternion.copy(this.sim.track.frameQuat(ps));
      this.scene.add(ring);

      const curtain = new THREE.Mesh(
        new THREE.CircleGeometry(4.55, 32),
        new THREE.MeshBasicMaterial({
          map: makePortalCurtainTexture(portalCol),
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      curtain.position.copy(ring.position);
      curtain.quaternion.copy(ring.quaternion);
      this.scene.add(curtain);

      this.portals.push({ ring, curtain });
    }

    // Arcade sign gates
    for (const sg of this.sim.features.signs) {
      const s = this.sim.track.sampleAt(sg.dist);
      this.placeArch(s, sg.color, 5.8, sg.label);
    }

    // Finish arch + golden Copa Aurora trophy!
    const finSample = this.sim.track.sampleAt(this.sim.finishDist);
    this.placeArch(finSample, '#facc15', 7.4, 'META · COPA AURORA');

    const cupGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.18,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.7, 16), goldMat);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.4, 14), goldMat);
    stem.position.y = 1.0;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.6, 1.8, 20), goldMat);
    bowl.position.y = 2.4;
    cupGroup.add(base, stem, bowl);
    const endSample = this.sim.track.sampleAt(this.sim.finishDist + 14);
    cupGroup.position.copy(endSample.pos).addScaledVector(endSample.up, 2.2);
    this.trophyMesh = cupGroup;
    this.scene.add(cupGroup);
  }

  private buildObstacles() {
    // 1. Boost Pads
    for (const pad of this.sim.boostPads) {
      const tex = makeChevronTexture(pad.def.color);
      this.padTextures.push(tex);
      const geo = new THREE.PlaneGeometry(pad.def.width, pad.def.length);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pad.center).addScaledVector(pad.up, 0.06);
      mesh.quaternion.copy(this.sim.track.frameQuat(this.sim.track.sampleAt(pad.def.dist)));
      this.scene.add(mesh);
    }

    // 2. Bumpers
    for (const b of this.sim.bumpers) {
      const styleMap = {
        stadium: { color: '#2563eb', emissive: '#1d4ed8', ring: '#facc15' },
        tire: { color: '#1f2937', emissive: '#7c2d12', ring: '#f97316' },
        crystal: { color: '#67e8f9', emissive: '#0891b2', ring: '#ffffff' },
        lava: { color: '#292524', emissive: '#ea580c', ring: '#f97316' },
      }[b.def.style];

      const mat = new THREE.MeshStandardMaterial({
        color: styleMap.color,
        emissive: styleMap.emissive,
        emissiveIntensity: b.def.style === 'lava' ? 0.65 : 0.25,
        roughness: b.def.style === 'crystal' ? 0.15 : 0.45,
        metalness: b.def.style === 'crystal' ? 0.2 : 0.35,
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(b.def.radius, b.def.radius * 1.05, b.def.height, 18), mat);
      cyl.position.copy(b.pos);
      cyl.quaternion.copy(this.sim.track.frameQuat(this.sim.track.sampleAt(b.def.dist)));
      cyl.castShadow = true;
      cyl.receiveShadow = true;

      // Glowing cap ring
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(b.def.radius * 0.92, 0.12, 8, 20),
        new THREE.MeshBasicMaterial({ color: styleMap.ring }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = b.def.height * 0.42;
      cyl.add(ring);

      this.scene.add(cyl);
      this.bumperMeshes.push({ mesh: cyl, mat, baseScale: 1 });
    }

    // 3. Kinematic Rotating Crossbars
    for (const sp of this.sim.spinners) {
      const grp = new THREE.Group();
      grp.position.copy(sp.basePos);
      grp.quaternion.copy(sp.baseQuat);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 1.3, 14),
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.25 }),
      );
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(sp.def.armLength, 0.65, 0.5),
        new THREE.MeshStandardMaterial({
          color: sp.def.color,
          emissive: sp.def.color,
          emissiveIntensity: 0.2,
          roughness: 0.3,
        }),
      );
      arm.castShadow = true;

      // Red/white padded end caps
      const capGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.72, 12);
      const capMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 });
      const capL = new THREE.Mesh(capGeo, capMat);
      capL.position.x = -sp.def.armLength / 2;
      const capR = new THREE.Mesh(capGeo, capMat);
      capR.position.x = sp.def.armLength / 2;

      grp.add(hub, arm, capL, capR);
      this.scene.add(grp);
      this.spinnerMeshes.push(grp);
    }

    // 4. Jump Ramps
    for (const r of this.sim.ramps) {
      const tex = makeChevronTexture(r.def.color);
      this.padTextures.push(tex);
      const geo = new THREE.BoxGeometry(r.def.width, 0.45, r.def.length);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: '#ffffff',
        emissive: r.def.color,
        emissiveIntensity: 0.18,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(r.center).addScaledVector(r.up, r.def.height * 0.42 - 0.1);
      mesh.quaternion.copy(r.quat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // 5. Knockable Training Cones
    const coneGeo = new THREE.ConeGeometry(0.32, 0.9, 10);
    for (const c of this.sim.cones) {
      const mat = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.4 });
      const mesh = new THREE.Mesh(coneGeo, mat);
      mesh.castShadow = true;
      mesh.position.copy(c.pos);
      mesh.quaternion.copy(c.quat);
      this.scene.add(mesh);
      this.coneMeshes.push(mesh);
    }
  }

  /** Procedural roadside props per world so every biome feels alive. */
  private buildWorldScenery() {
    const track = this.sim.track;
    const hw = track.halfWidth + 2.8;

    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.35 });
    const lightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.8 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.5 });
    const basaltMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.85 });
    const magmaMat = new THREE.MeshBasicMaterial({ color: '#f97316' });

    for (let dist = 35; dist < track.length - 30; dist += 24) {
      const wIdx = this.sim.worldIndexAt(dist);
      const s = track.sampleAt(dist);
      const q = track.frameQuat(s);

      for (const side of [-1, 1]) {
        const basePos = s.pos.clone().addScaledVector(s.side, side * hw);

        if (wIdx === 0) {
          // Estadio Aurora: Stadium floodlight towers every 48m
          if (Math.floor(dist / 24) % 2 === 0) {
            const g = new THREE.Group();
            g.position.copy(basePos);
            g.quaternion.copy(q);
            const pole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9.5, 0.45), poleMat);
            pole.position.y = 4.75;
            const bank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 3.2), lightMat);
            bank.position.set(-side * 0.4, 9.5, 0);
            g.add(pole, bank);
            this.scene.add(g);
          }
        } else if (wIdx === 1) {
          // Potrero de Barrio: Street lamps + warm glowing bulbs
          const g = new THREE.Group();
          g.position.copy(basePos);
          g.quaternion.copy(q);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7.0, 8), poleMat);
          pole.position.y = 3.5;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), lightMat);
          bulb.position.set(-side * 0.7, 6.8, 0);
          g.add(pole, bulb);
          this.scene.add(g);
        } else if (wIdx === 2) {
          // Estadio Alpino: Snow-capped pine trees
          const g = new THREE.Group();
          g.position.copy(basePos).addScaledVector(s.side, side * 1.4);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 2.2, 7), trunkMat);
          trunk.position.y = 1.1;
          const foliage1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.2, 8), pineMat);
          foliage1.position.y = 3.8;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 8), snowMat);
          cap.position.y = 5.4;
          g.add(trunk, foliage1, cap);
          this.scene.add(g);
        } else {
          // Arena Volcánica: Obsidian spires with glowing magma rings
          const g = new THREE.Group();
          g.position.copy(basePos).addScaledVector(s.side, side * 1.2);
          const h = 7 + ((dist * 13) % 6);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, h, 6), basaltMat);
          spire.position.y = h / 2;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.14, 6, 12), magmaMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = h * 0.45;
          g.add(spire, ring);
          this.scene.add(g);
        }
      }
    }
  }

  private buildMarbles() {
    const geo = new THREE.SphereGeometry(CFG.marble.radius, 24, 24);
    for (const m of this.sim.marbles) {
      const mat = new THREE.MeshPhysicalMaterial({
        map: makeMarbleTexture(m.color, m.isPlayer, m.skin),
        roughness: m.skin?.pattern === 'gold' ? 0.12 : 0.16,
        metalness: m.skin?.pattern === 'gold' ? 0.45 : 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.copy(m.pos);
      this.scene.add(mesh);
      this.marbleMeshes.set(m, mesh);
    }
  }

  resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  render(camera: THREE.Camera, focusPos: THREE.Vector3, alpha: number, time: number, dt: number) {
    if (this.startGateMesh && this.sim.state !== 'countdown') {
      this.startGateMesh.visible = false;
    }

    // Animate chevron boost pad textures scrolling forward
    for (const tex of this.padTextures) {
      tex.offset.y = -(time * 2.2) % 1;
    }

    // Animate portals
    for (const p of this.portals) {
      p.ring.scale.setScalar(1 + Math.sin(time * 4.5) * 0.04);
      p.curtain.rotation.z = time * 1.4;
    }

    // Spin final trophy
    if (this.trophyMesh) {
      this.trophyMesh.rotation.y = time * 1.6;
    }

    // Update bumper flash & pulse
    for (let i = 0; i < this.sim.bumpers.length; i++) {
      const b = this.sim.bumpers[i];
      const v = this.bumperMeshes[i];
      if (!v) continue;
      const scale = 1 + b.hitFlash * 0.22;
      v.mesh.scale.set(scale, 1, scale);
      v.mat.emissiveIntensity = (b.def.style === 'lava' ? 0.65 : 0.25) + b.hitFlash * 1.4;
    }

    // Update rotating spinners
    for (let i = 0; i < this.sim.spinners.length; i++) {
      const sp = this.sim.spinners[i];
      const grp = this.spinnerMeshes[i];
      if (!grp) continue;
      _qSpin.setFromAxisAngle(_upAxis, sp.angle);
      grp.quaternion.copy(sp.baseQuat).multiply(_qSpin);
    }

    // Update dynamic knockable cones
    for (let i = 0; i < this.sim.cones.length; i++) {
      const c = this.sim.cones[i];
      const mesh = this.coneMeshes[i];
      if (!mesh) continue;
      mesh.position.copy(c.pos);
      mesh.quaternion.copy(c.quat);
    }

    // Update marbles
    for (const m of this.sim.marbles) {
      const mesh = this.marbleMeshes.get(m)!;
      if (m.eliminated) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      _pos.lerpVectors(m.prevPos, m.pos, alpha);
      _quat.slerpQuaternions(m.prevQuat, m.quat, alpha);
      mesh.position.copy(_pos);
      mesh.quaternion.copy(_quat);

      // Emit golden speed trail for boosting player or fast bots
      if (m.isPlayer && (m.boostTimer > 0 || m.vel.length() > 26)) {
        this.emitTrail(_pos, m.boostTimer > 0 ? '#fbbf24' : '#38bdf8');
      }
    }

    // Floating "TÚ" badge above player
    if (!this.sim.player.eliminated) {
      this.playerBadge.visible = true;
      _pos.lerpVectors(this.sim.player.prevPos, this.sim.player.pos, alpha);
      this.playerBadge.position.copy(_pos).add(new THREE.Vector3(0, 1.45 + Math.sin(time * 5.5) * 0.1, 0));
    } else {
      this.playerBadge.visible = false;
    }

    // Step particles
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.pos.addScaledVector(p.vel, dt);
        p.vel.y -= 6 * dt;
        const fade = Math.max(0, p.life / p.maxLife);
        this.particlePositions[i * 3] = p.pos.x;
        this.particlePositions[i * 3 + 1] = p.pos.y;
        this.particlePositions[i * 3 + 2] = p.pos.z;
        this.particleColors[i * 3] = p.color.r * fade;
        this.particleColors[i * 3 + 1] = p.color.g * fade;
        this.particleColors[i * 3 + 2] = p.color.b * fade;
      } else {
        this.particlePositions[i * 3 + 1] = -9999;
      }
    }
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;

    // Follow sun shadow frustum around focus marble
    this.sun.position.set(focusPos.x + 45, focusPos.y + 72, focusPos.z + 35);
    this.sun.target.position.copy(focusPos);
    this.sun.target.updateMatrixWorld();

    // Smooth sky, fog & ambient ground color blend per world
    const focusMarble = this.sim.player.eliminated ? this.sim.standings()[0] : this.sim.player;
    const theme = WORLDS[this.sim.worldIndexAt(focusMarble.progress)].theme;
    _tmpColor.set(theme.skyColor);
    (this.scene.background as THREE.Color).lerp(_tmpColor, 0.045);
    _tmpColor.set(theme.fogColor);
    (this.scene.fog as THREE.Fog).color.lerp(_tmpColor, 0.045);
    _tmpColor.set(theme.ambientGround);
    this.hemi.groundColor.lerp(_tmpColor, 0.045);

    this.renderer.render(this.scene, camera);
  }

  dispose() {
    this.renderer.dispose();
  }
}
