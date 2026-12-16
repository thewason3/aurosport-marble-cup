import * as THREE from 'three';
import { CFG, type MarbleSkin } from '../config';
import type { Simulation } from '../core/Simulation';
import type { Marble } from '../marble/Marble';
import type { MeshData, TrackSample } from '../track/Track';
import { WORLDS, WORLD_STARTS } from '../track/courses';
import { WorldEnvironment } from './Environment';
import { buildAllWorldMaterials, makeUndersideMaterial } from './Materials';

function makeChevronTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);

  ctx.strokeStyle = color;
  ctx.lineWidth = 28;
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
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, color);
  g.addColorStop(0.85, 'rgba(15,23,42,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(128, 128, 34 + i * 12, a, a + 1.35);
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
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#0b1120');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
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

function makeMarbleTexture(color: THREE.Color, id: number, isPlayer: boolean, skin?: MarbleSkin): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const primary = skin ? skin.primary : `#${color.getHexString()}`;
  const secondary = skin ? skin.secondary : id % 3 === 0 ? '#0f172a' : '#f8fafc';
  const pattern = skin?.pattern ?? (isPlayer ? 'swirl' : (['swirl', 'football', 'stripes'] as const)[id % 3]);

  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, c.width, c.height);

  if (pattern === 'swirl' || pattern === 'neon') {
    ctx.fillStyle = primary;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const x0 = i * 64;
      ctx.moveTo(x0, 0);
      ctx.bezierCurveTo(x0 + 44, 38, x0 - 22, 90, x0 + 34, 128);
      ctx.lineTo(x0 + 64, 128);
      ctx.bezierCurveTo(x0 + 10, 90, x0 + 72, 38, x0 + 32, 0);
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
    for (let i = 0; i < 8; i += 2) ctx.fillRect(i * 32, 0, 32, c.height);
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
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, c.width, 22);
    ctx.fillRect(0, c.height - 22, c.width, 22);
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

function makeGeometry(data: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  return g;
}

interface PortalVisual {
  ring: THREE.Mesh;
  curtain: THREE.Mesh;
}

interface PendulumVisual {
  pivotGroup: THREE.Group;
}

interface PistonVisual {
  headMesh: THREE.Mesh;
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
const _zAxis = new THREE.Vector3(0, 0, 1);

/** Pro Three.js renderer with PMREM IBL, GLSL sky dome, per-world PBR materials, and dynamic hazards. */
export class SceneView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();

  private readonly env: WorldEnvironment;
  private readonly marbleMeshes = new Map<Marble, THREE.Mesh>();
  private readonly bumperMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  private readonly spinnerMeshes: THREE.Group[] = [];
  private readonly pendulumVisuals: PendulumVisual[] = [];
  private readonly pistonVisuals: PistonVisual[] = [];
  private readonly coneMeshes: THREE.Mesh[] = [];
  private readonly padTextures: THREE.CanvasTexture[] = [];
  private readonly portals: PortalVisual[] = [];

  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly playerBadge: THREE.Sprite;
  private startGateMesh: THREE.Mesh | null = null;
  private trophyMesh: THREE.Group | null = null;

  private readonly maxParticles = 320;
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
    this.renderer.toneMappingExposure = 1.12;

    const firstTheme = WORLDS[0].theme;
    this.scene.fog = new THREE.FogExp2(firstTheme.fogColor, 0.0028);

    // GLSL Sky Dome + PMREM IBL Reflections + Distant Horizon Silhouettes
    this.env = new WorldEnvironment(this.renderer, this.scene);

    this.hemi = new THREE.HemisphereLight('#d8f0ff', firstTheme.ambientGround, 0.78);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff2d9', 2.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 260;
    const d = 62;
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

    const badgeMat = new THREE.SpriteMaterial({ map: makeYouBadgeTexture(), depthTest: false, transparent: true });
    this.playerBadge = new THREE.Sprite(badgeMat);
    this.playerBadge.scale.set(1.6, 0.72, 1);
    this.playerBadge.renderOrder = 10;
    this.scene.add(this.playerBadge);

    // Particle pool (trails, impact sparks, weather embers/snow)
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
      size: 0.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pPoints = new THREE.Points(this.particleGeo, pMat);
    pPoints.frustumCulled = false;
    this.scene.add(pPoints);
  }

  emitBurst(origin: THREE.Vector3, colorHex: string, count = 20, speed = 9.5) {
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      slot.pos.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const up = 0.3 + Math.random() * 0.95;
      const r = (0.3 + Math.random() * 0.7) * speed;
      slot.vel.set(Math.cos(a) * r, up * speed * 0.75, Math.sin(a) * r);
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
    slot.vel.set((Math.random() - 0.5) * 1.6, 0.9 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6);
    slot.maxLife = 0.28 + Math.random() * 0.22;
    slot.life = slot.maxLife;
    slot.color.set(colorHex);
  }

  private buildTrackMeshes() {
    const track = this.sim.track;
    const worldMats = buildAllWorldMaterials();

    // Build separate floor & wall meshes per world so each biome has authentic PBR + bump + emissive!
    for (let w = 0; w < WORLDS.length; w++) {
      const startDist = WORLD_STARTS[w];
      const endDist = w + 1 < WORLD_STARTS.length ? WORLD_STARTS[w + 1] : track.length;
      const sIdx = track.indexAt(startDist);
      const eIdx = Math.min(track.samples.length - 1, track.indexAt(endDist));
      if (eIdx <= sIdx) continue;

      const floorMesh = new THREE.Mesh(makeGeometry(track.buildFloorSlice(sIdx, eIdx)), worldMats[w].floor);
      floorMesh.receiveShadow = true;
      this.scene.add(floorMesh);

      const wallMesh = new THREE.Mesh(makeGeometry(track.buildWallsSlice(sIdx, eIdx)), worldMats[w].wall);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      this.scene.add(wallMesh);
    }

    // Thick metallic underside girder deck running under the entire course
    const underMesh = new THREE.Mesh(makeGeometry(track.underside), makeUndersideMaterial());
    underMesh.receiveShadow = true;
    this.scene.add(underMesh);
  }

  private placeArch(sample: TrackSample, color: string, height = 6.5, label?: string): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(sample.pos);
    g.quaternion.copy(this.sim.track.frameQuat(sample));
    const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.7 });
    const accentMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.4,
    });
    const hw = this.sim.track.halfWidth + 0.65;
    const pillarGeo = new THREE.BoxGeometry(0.8, height, 0.8);
    const left = new THREE.Mesh(pillarGeo, mat);
    left.position.set(-hw, height / 2, 0);
    left.castShadow = true;
    const right = new THREE.Mesh(pillarGeo, mat);
    right.position.set(hw, height / 2, 0);
    right.castShadow = true;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.8, 0.9, 0.85), mat);
    bar.position.set(0, height, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.2, 0.92), accentMat);
    strip.position.set(0, height - 0.35, 0);
    g.add(left, right, bar, strip);

    if (label) {
      const signTex = makeSignTexture(label, color);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.65, 2.2), signMat);
      sign.position.set(0, height + 1.5, 0);
      g.add(sign);
    }

    this.scene.add(g);
    return g;
  }

  private buildGatesPortalsAndSigns() {
    const startSample = this.sim.track.sampleAt(this.sim.startDist + 0.6);
    const gateGeo = new THREE.BoxGeometry(this.sim.track.width, 1.8, 0.35);
    const gateMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.5,
    });
    this.startGateMesh = new THREE.Mesh(gateGeo, gateMat);
    this.startGateMesh.position.copy(startSample.pos).addScaledVector(startSample.up, 0.9);
    this.startGateMesh.quaternion.copy(this.sim.track.frameQuat(startSample));
    this.scene.add(this.startGateMesh);

    for (let i = 1; i < WORLD_STARTS.length; i++) {
      const ps = this.sim.track.sampleAt(WORLD_STARTS[i]);
      const nextWorld = WORLDS[i];
      const portalCol = nextWorld.theme.accentColor;
      this.placeArch(ps, portalCol, 7.6, nextWorld.name.toUpperCase());

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(5.1, 0.36, 16, 48),
        new THREE.MeshBasicMaterial({ color: portalCol }),
      );
      ring.position.copy(ps.pos).addScaledVector(ps.up, 4.0);
      ring.quaternion.copy(this.sim.track.frameQuat(ps));
      this.scene.add(ring);

      const curtain = new THREE.Mesh(
        new THREE.CircleGeometry(4.8, 36),
        new THREE.MeshBasicMaterial({
          map: makePortalCurtainTexture(portalCol),
          transparent: true,
          opacity: 0.6,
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

    for (const sg of this.sim.features.signs) {
      const s = this.sim.track.sampleAt(sg.dist);
      this.placeArch(s, sg.color, 6.0, sg.label);
    }

    const finSample = this.sim.track.sampleAt(this.sim.finishDist);
    this.placeArch(finSample, '#facc15', 7.8, 'META · COPA AURORA');

    const cupGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.4,
      metalness: 0.92,
      roughness: 0.12,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.7, 18), goldMat);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.58, 1.5, 16), goldMat);
    stem.position.y = 1.05;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.65, 2.0, 24), goldMat);
    bowl.position.y = 2.6;
    cupGroup.add(base, stem, bowl);
    const endSample = this.sim.track.sampleAt(this.sim.finishDist + 14);
    cupGroup.position.copy(endSample.pos).addScaledVector(endSample.up, 2.3);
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
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.96 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pad.center).addScaledVector(pad.up, 0.07);
      mesh.quaternion.copy(this.sim.track.frameQuat(this.sim.track.sampleAt(pad.def.dist)));
      this.scene.add(mesh);
    }

    // 2. Bumpers
    for (const b of this.sim.bumpers) {
      const styleMap = {
        stadium: { color: '#1d4ed8', emissive: '#1e40af', ring: '#facc15' },
        tire: { color: '#18181b', emissive: '#7c2d12', ring: '#f97316' },
        crystal: { color: '#67e8f9', emissive: '#0891b2', ring: '#ffffff' },
        lava: { color: '#1c1917', emissive: '#ea580c', ring: '#f97316' },
      }[b.def.style];

      const mat = new THREE.MeshStandardMaterial({
        color: styleMap.color,
        emissive: styleMap.emissive,
        emissiveIntensity: b.def.style === 'lava' ? 0.8 : 0.3,
        roughness: b.def.style === 'crystal' ? 0.1 : 0.35,
        metalness: b.def.style === 'crystal' ? 0.25 : 0.6,
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(b.def.radius, b.def.radius * 1.06, b.def.height, 20), mat);
      cyl.position.copy(b.pos);
      cyl.quaternion.copy(this.sim.track.frameQuat(this.sim.track.sampleAt(b.def.dist)));
      cyl.castShadow = true;
      cyl.receiveShadow = true;

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(b.def.radius * 0.94, 0.13, 8, 22),
        new THREE.MeshBasicMaterial({ color: styleMap.ring }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = b.def.height * 0.42;
      cyl.add(ring);

      this.scene.add(cyl);
      this.bumperMeshes.push({ mesh: cyl, mat });
    }

    // 3. Kinematic Rotating Crossbars
    for (const sp of this.sim.spinners) {
      const grp = new THREE.Group();
      grp.position.copy(sp.basePos);
      grp.quaternion.copy(sp.baseQuat);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.58, 1.35, 16),
        new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.8, roughness: 0.2 }),
      );
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(sp.def.armLength, 0.68, 0.52),
        new THREE.MeshStandardMaterial({
          color: sp.def.color,
          emissive: sp.def.color,
          emissiveIntensity: 0.28,
          roughness: 0.25,
          metalness: 0.4,
        }),
      );
      arm.castShadow = true;

      const capGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.76, 14);
      const capMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2, metalness: 0.3 });
      const capL = new THREE.Mesh(capGeo, capMat);
      capL.position.x = -sp.def.armLength / 2;
      const capR = new THREE.Mesh(capGeo, capMat);
      capR.position.x = sp.def.armLength / 2;

      grp.add(hub, arm, capL, capR);
      this.scene.add(grp);
      this.spinnerMeshes.push(grp);
    }

    // 4. Swinging Pendulum Hammers
    for (const pend of this.sim.pendulums) {
      const s = this.sim.track.sampleAt(pend.def.dist);
      this.placeArch(s, pend.def.color, pend.def.pivotHeight);

      const pivotGroup = new THREE.Group();
      pivotGroup.position.copy(pend.pivotPos);
      pivotGroup.quaternion.copy(pend.baseQuat);

      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, pend.def.armLength, 10),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.2 }),
      );
      rod.position.y = -pend.def.armLength / 2;

      const bob = new THREE.Mesh(
        new THREE.SphereGeometry(pend.def.bobRadius, 20, 20),
        new THREE.MeshPhysicalMaterial({
          color: pend.def.color,
          emissive: pend.def.color,
          emissiveIntensity: 0.3,
          metalness: 0.65,
          roughness: 0.18,
          clearcoat: 1.0,
        }),
      );
      bob.position.y = -pend.def.armLength;
      bob.castShadow = true;

      const belt = new THREE.Mesh(
        new THREE.TorusGeometry(pend.def.bobRadius * 1.02, 0.12, 8, 22),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      );
      bob.add(belt);

      pivotGroup.add(rod, bob);
      this.scene.add(pivotGroup);
      this.pendulumVisuals.push({ pivotGroup });
    }

    // 5. Hydraulic Wall Pistons
    for (const pis of this.sim.pistons) {
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.7, 2.7),
        new THREE.MeshStandardMaterial({
          color: pis.def.color,
          emissive: pis.def.color,
          emissiveIntensity: 0.35,
          metalness: 0.55,
          roughness: 0.25,
        }),
      );
      head.position.copy(pis.headPos);
      head.quaternion.copy(pis.baseQuat);
      head.castShadow = true;
      this.scene.add(head);
      this.pistonVisuals.push({ headMesh: head });
    }

    // 6. Jump Ramps
    for (const r of this.sim.ramps) {
      const tex = makeChevronTexture(r.def.color);
      this.padTextures.push(tex);
      const geo = new THREE.BoxGeometry(r.def.width, 0.48, r.def.length);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: '#ffffff',
        emissive: r.def.color,
        emissiveIntensity: 0.22,
        roughness: 0.25,
        metalness: 0.3,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(r.center).addScaledVector(r.up, r.def.height * 0.42 - 0.1);
      mesh.quaternion.copy(r.quat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // 7. Knockable Training Cones
    const coneGeo = new THREE.ConeGeometry(0.32, 0.92, 12);
    for (const c of this.sim.cones) {
      const mat = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.35, metalness: 0.1 });
      const mesh = new THREE.Mesh(coneGeo, mat);
      mesh.castShadow = true;
      mesh.position.copy(c.pos);
      mesh.quaternion.copy(c.quat);
      this.scene.add(mesh);
      this.coneMeshes.push(mesh);
    }
  }

  /** Monumental world architecture, support piers, stadium stands, canyon mesas, alpine peaks, and volcanic caldera. */
  private buildWorldScenery() {
    const track = this.sim.track;
    const hw = track.halfWidth + 3.2;

    const steelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.32 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85, metalness: 0.15 });
    const lightMat = new THREE.MeshBasicMaterial({ color: '#fffbeb' });
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const mesaMat = new THREE.MeshStandardMaterial({ color: '#7c321b', roughness: 0.92, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4a2c18', roughness: 0.9 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#0f3d24', roughness: 0.82, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#e2f1fa', roughness: 0.42, flatShading: true });
    const basaltMat = new THREE.MeshStandardMaterial({ color: '#181416', roughness: 0.85, flatShading: true });
    const magmaMat = new THREE.MeshBasicMaterial({ color: '#ff5a1f' });

    // Structural viaduct support piers descending beneath the track every 32m
    for (let dist = 30; dist < track.length - 20; dist += 32) {
      const s = track.sampleAt(dist);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 70, 2.2), concreteMat);
      pier.position.set(s.pos.x, s.pos.y - 36.2, s.pos.z);
      pier.quaternion.copy(track.frameQuat(s));
      this.scene.add(pier);
    }

    // Glowing lava ocean far below Arena Volcánica!
    const w3Sample = track.sampleAt(WORLD_STARTS[3] + 180);
    const lavaSea = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 520),
      new THREE.MeshBasicMaterial({ color: '#c2290a' }),
    );
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.set(w3Sample.pos.x, w3Sample.pos.y - 42, w3Sample.pos.z);
    this.scene.add(lavaSea);

    for (let dist = 34; dist < track.length - 30; dist += 26) {
      const wIdx = this.sim.worldIndexAt(dist);
      const s = track.sampleAt(dist);
      const q = track.frameQuat(s);

      for (const side of [-1, 1]) {
        const basePos = s.pos.clone().addScaledVector(s.side, side * hw);

        if (wIdx === 0) {
          // Estadio Aurora: Tiered stadium stands + towering floodlights with volumetric light cones!
          const g = new THREE.Group();
          g.position.copy(basePos);
          g.quaternion.copy(q);

          const stand = new THREE.Mesh(new THREE.BoxGeometry(6, 5.5, 18), concreteMat);
          stand.position.set(side * 4.5, 2.0, 0);
          stand.rotation.z = -side * 0.25;
          g.add(stand);

          if (Math.floor(dist / 26) % 2 === 0) {
            const pole = new THREE.Mesh(new THREE.BoxGeometry(0.65, 16, 0.65), steelMat);
            pole.position.set(side * 2.2, 8.0, 0);
            const bank = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 4.4), lightMat);
            bank.position.set(side * 1.4, 15.6, 0);
            const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 22, 12, 1, true), beamMat);
            beam.position.set(-side * 3.5, 8.0, 0);
            beam.rotation.z = side * 0.45;
            g.add(pole, bank, beam);
          }
          this.scene.add(g);
        } else if (wIdx === 1) {
          // Potrero de Barrio: Towering red-rock canyon mesas + warm industrial lamps
          const g = new THREE.Group();
          g.position.copy(basePos);
          g.quaternion.copy(q);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 8.5, 8), steelMat);
          pole.position.y = 4.25;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), lightMat);
          bulb.position.set(-side * 0.9, 8.3, 0);
          g.add(pole, bulb);

          if (Math.floor(dist / 26) % 2 === 0) {
            const mh = 22 + ((dist * 17) % 18);
            const mesa = new THREE.Mesh(new THREE.CylinderGeometry(6, 11, mh, 7), mesaMat);
            mesa.position.set(side * 18, mh * 0.28 - 10, 0);
            g.add(mesa);
          }
          this.scene.add(g);
        } else if (wIdx === 2) {
          // Estadio Alpino: Layered snow-capped pines + dramatic jagged alpine crags
          const g = new THREE.Group();
          g.position.copy(basePos).addScaledVector(s.side, side * 1.8);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.6, 7), trunkMat);
          trunk.position.y = 1.3;
          const f1 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.8, 7), pineMat);
          f1.position.y = 4.2;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.0, 7), snowMat);
          cap.position.y = 6.2;
          g.add(trunk, f1, cap);

          if (Math.floor(dist / 26) % 2 === 0) {
            const peakH = 28 + ((dist * 19) % 22);
            const peak = new THREE.Mesh(new THREE.ConeGeometry(13, peakH, 6), snowMat);
            peak.position.set(side * 22, peakH * 0.25 - 12, 0);
            g.add(peak);
          }
          this.scene.add(g);
        } else {
          // Arena Volcánica: Jagged basalt spires with glowing magma rings
          const g = new THREE.Group();
          g.position.copy(basePos).addScaledVector(s.side, side * 1.8);
          const h = 11 + ((dist * 13) % 10);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, h, 6), basaltMat);
          spire.position.y = h / 2 - 2;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 6, 12), magmaMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = h * 0.42;
          g.add(spire, ring);
          this.scene.add(g);
        }
      }
    }
  }

  private buildMarbles() {
    const geo = new THREE.SphereGeometry(CFG.marble.radius, 28, 28);
    for (const m of this.sim.marbles) {
      const isGold = m.skin?.pattern === 'gold';
      const isMetallicBot = !m.isPlayer && m.id % 5 === 0;
      const mat = new THREE.MeshPhysicalMaterial({
        map: makeMarbleTexture(m.color, m.id, m.isPlayer, m.skin),
        roughness: isGold ? 0.08 : 0.1,
        metalness: isGold ? 0.65 : isMetallicBot ? 0.45 : 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.65,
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

    for (const tex of this.padTextures) {
      tex.offset.y = -(time * 2.6) % 1;
    }

    for (const p of this.portals) {
      p.ring.scale.setScalar(1 + Math.sin(time * 4.5) * 0.045);
      p.curtain.rotation.z = time * 1.6;
    }

    if (this.trophyMesh) this.trophyMesh.rotation.y = time * 1.8;

    // Bumpers
    for (let i = 0; i < this.sim.bumpers.length; i++) {
      const b = this.sim.bumpers[i];
      const v = this.bumperMeshes[i];
      if (!v) continue;
      const scale = 1 + b.hitFlash * 0.25;
      v.mesh.scale.set(scale, 1, scale);
      v.mat.emissiveIntensity = (b.def.style === 'lava' ? 0.8 : 0.3) + b.hitFlash * 1.8;
    }

    // Spinners
    for (let i = 0; i < this.sim.spinners.length; i++) {
      const sp = this.sim.spinners[i];
      const grp = this.spinnerMeshes[i];
      if (!grp) continue;
      _qSpin.setFromAxisAngle(_upAxis, sp.angle);
      grp.quaternion.copy(sp.baseQuat).multiply(_qSpin);
    }

    // Pendulums
    for (let i = 0; i < this.sim.pendulums.length; i++) {
      const pend = this.sim.pendulums[i];
      const vis = this.pendulumVisuals[i];
      if (!vis) continue;
      _qSpin.setFromAxisAngle(_zAxis, pend.angle);
      vis.pivotGroup.quaternion.copy(pend.baseQuat).multiply(_qSpin);
    }

    // Pistons
    for (let i = 0; i < this.sim.pistons.length; i++) {
      const pis = this.sim.pistons[i];
      const vis = this.pistonVisuals[i];
      if (!vis) continue;
      vis.headMesh.position.copy(pis.headPos);
    }

    // Cones
    for (let i = 0; i < this.sim.cones.length; i++) {
      const c = this.sim.cones[i];
      const mesh = this.coneMeshes[i];
      if (!mesh) continue;
      mesh.position.copy(c.pos);
      mesh.quaternion.copy(c.quat);
    }

    // Marbles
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

      if (m.isPlayer && (m.boostTimer > 0 || m.vel.length() > 30)) {
        this.emitTrail(_pos, m.boostTimer > 0 ? '#fbbf24' : '#38bdf8');
      }
    }

    if (!this.sim.player.eliminated) {
      this.playerBadge.visible = true;
      _pos.lerpVectors(this.sim.player.prevPos, this.sim.player.pos, alpha);
      this.playerBadge.position.copy(_pos).add(new THREE.Vector3(0, 1.48 + Math.sin(time * 5.5) * 0.1, 0));
    } else {
      this.playerBadge.visible = false;
    }

    // Ambient weather particles in Alpine (snow) and Volcanic (rising embers)
    const focusMarble = this.sim.player.eliminated ? this.sim.standings()[0] : this.sim.player;
    const wIdx = this.sim.worldIndexAt(focusMarble.progress);
    if (wIdx === 2 || wIdx === 3) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      slot.pos.set(
        focusPos.x + (Math.random() - 0.5) * 34,
        focusPos.y + (wIdx === 2 ? 12 : -4) + Math.random() * 6,
        focusPos.z + (Math.random() - 0.5) * 34,
      );
      slot.vel.set((Math.random() - 0.5) * 2, wIdx === 2 ? -5 : 7, (Math.random() - 0.5) * 2);
      slot.maxLife = 1.6;
      slot.life = 1.6;
      slot.color.set(wIdx === 2 ? '#e0f2fe' : '#ff6a1a');
    }

    // Step particles
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.maxLife < 1.0) p.vel.y -= 6 * dt;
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

    // Follow sun shadow frustum
    this.sun.position.set(focusPos.x + 50, focusPos.y + 78, focusPos.z + 35);
    this.sun.target.position.copy(focusPos);
    this.sun.target.updateMatrixWorld();

    // Update atmospheric GLSL sky dome, horizon ring, fog, and lighting per world
    this.env.update(camera.position, wIdx, time);
    const theme = WORLDS[wIdx].theme;
    _tmpColor.set(theme.fogColor);
    (this.scene.fog as THREE.FogExp2).color.lerp(_tmpColor, 0.045);
    _tmpColor.set(theme.ambientGround);
    this.hemi.groundColor.lerp(_tmpColor, 0.045);
    _tmpColor.set(theme.sunColor);
    this.sun.color.lerp(_tmpColor, 0.045);

    this.renderer.render(this.scene, camera);
  }

  dispose() {
    this.env.dispose();
    this.renderer.dispose();
  }
}
