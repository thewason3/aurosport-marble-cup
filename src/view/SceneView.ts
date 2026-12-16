import * as THREE from 'three';
import { CFG } from '../config';
import type { Simulation } from '../core/Simulation';
import type { Marble } from '../marble/Marble';
import type { MeshData, TrackSample } from '../track/Track';
import { WORLD_STARTS } from '../track/courses';

function makePitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Mowed stripes (tinted by vertex colors per world: green stadium vs warm clay potrero)
  const bands = 4;
  const h = c.height / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dcdcdc' : '#c6c6c6';
    ctx.fillRect(0, i * h, c.width, h);
  }
  // White chalk sidelines & center dashed line
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(14, 0, 10, c.height);
  ctx.fillRect(c.width - 24, 0, 10, c.height);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(c.width / 2 - 4, 30, 8, 190);
  ctx.fillRect(c.width / 2 - 4, 290, 8, 190);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeMarbleTexture(color: THREE.Color, isPlayer: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isPlayer ? '#fff7ed' : '#f8fafc';
  ctx.fillRect(0, 0, c.width, c.height);

  // Football-inspired bold bands & hexagons
  ctx.fillStyle = `#${color.getHexString()}`;
  ctx.fillRect(0, 0, c.width, 28);
  ctx.fillRect(0, c.height - 28, c.width, 28);
  for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) * (c.width / 6);
    const y = i % 2 === 0 ? 52 : 76;
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isPlayer) {
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 28, c.width, c.height - 56);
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

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();

/** Three.js view synced to a Simulation instance. */
export class SceneView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();

  private readonly marbleMeshes = new Map<Marble, THREE.Mesh>();
  private readonly sun: THREE.DirectionalLight;
  private readonly playerMarker: THREE.Mesh;
  private startGateMesh: THREE.Mesh | null = null;
  private portalRing: THREE.Mesh | null = null;

  constructor(canvas: HTMLCanvasElement, private readonly sim: Simulation) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene.background = new THREE.Color('#7ec8e3');
    this.scene.fog = new THREE.Fog('#7ec8e3', 140, 420);

    const hemi = new THREE.HemisphereLight('#dff6ff', '#2d4a32', 0.9);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight('#fff8e7', 1.65);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 220;
    const d = 55;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.buildTrackMeshes();
    this.buildGatesAndPortal();
    this.buildMarbles();

    // Floating chevron above player marble
    const cone = new THREE.ConeGeometry(0.32, 0.65, 4);
    cone.rotateX(Math.PI);
    this.playerMarker = new THREE.Mesh(
      cone,
      new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
    );
    this.scene.add(this.playerMarker);
  }

  private buildTrackMeshes() {
    const track = this.sim.track;
    const w2Start = WORLD_STARTS[1] ?? track.length;

    // Color vertices per world: Estadio Aurora (lush pitch green) vs Potrero de Barrio (warm clay/street)
    const c1 = new THREE.Color('#2fa34b');
    const c2 = new THREE.Color('#c97b4b');
    const floorColors: number[] = [];
    for (const s of track.samples) {
      const c = s.dist < w2Start ? c1 : c2;
      floorColors.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }

    const floorGeo = makeGeometry(track.floor, floorColors);
    const floorMat = new THREE.MeshStandardMaterial({
      map: makePitchTexture(),
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    const w1Wall = new THREE.Color('#2b5b84');
    const w2Wall = new THREE.Color('#9a3412');
    const wallColors: number[] = [];
    for (let side = 0; side < 2; side++) {
      for (const s of track.samples) {
        const c = s.dist < w2Start ? w1Wall : w2Wall;
        for (let k = 0; k < 4; k++) wallColors.push(c.r, c.g, c.b);
      }
    }
    const wallGeo = makeGeometry(track.walls, wallColors);
    const wallMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    this.scene.add(wallMesh);
  }

  private placeArch(sample: TrackSample, color: string, height = 5.5): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(sample.pos);
    g.quaternion.copy(this.sim.track.frameQuat(sample));
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 });
    const hw = this.sim.track.halfWidth + 0.4;
    const pillarGeo = new THREE.BoxGeometry(0.6, height, 0.6);
    const left = new THREE.Mesh(pillarGeo, mat);
    left.position.set(-hw, height / 2, 0);
    const right = new THREE.Mesh(pillarGeo, mat);
    right.position.set(hw, height / 2, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.6, 0.9, 0.7), mat);
    bar.position.set(0, height, 0);
    g.add(left, right, bar);
    this.scene.add(g);
    return g;
  }

  private buildGatesAndPortal() {
    const startSample = this.sim.track.sampleAt(this.sim.startDist + 0.6);
    const gateGeo = new THREE.BoxGeometry(this.sim.track.width, 1.8, 0.35);
    const gateMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3 });
    this.startGateMesh = new THREE.Mesh(gateGeo, gateMat);
    this.startGateMesh.position.copy(startSample.pos).addScaledVector(startSample.up, 0.9);
    this.startGateMesh.quaternion.copy(this.sim.track.frameQuat(startSample));
    this.scene.add(this.startGateMesh);

    // Portal between World 1 and World 2
    if (WORLD_STARTS.length > 1) {
      const ps = this.sim.track.sampleAt(WORLD_STARTS[1]);
      this.placeArch(ps, '#38bdf8', 6.5);
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(4.2, 0.28, 12, 36),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
      );
      torus.position.copy(ps.pos).addScaledVector(ps.up, 3.6);
      torus.quaternion.copy(this.sim.track.frameQuat(ps));
      this.portalRing = torus;
      this.scene.add(torus);
    }

    // Finish arch
    const finSample = this.sim.track.sampleAt(this.sim.finishDist);
    this.placeArch(finSample, '#facc15', 6.5);
  }

  private buildMarbles() {
    const geo = new THREE.SphereGeometry(CFG.marble.radius, 24, 24);
    for (const m of this.sim.marbles) {
      const mat = new THREE.MeshPhysicalMaterial({
        map: makeMarbleTexture(m.color, m.isPlayer),
        roughness: 0.16,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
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

  render(camera: THREE.Camera, focusPos: THREE.Vector3, alpha: number, time: number) {
    if (this.startGateMesh && this.sim.state !== 'countdown') {
      this.startGateMesh.visible = false;
    }
    if (this.portalRing) {
      this.portalRing.scale.setScalar(1 + Math.sin(time * 4) * 0.035);
    }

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
    }

    // Player floating marker
    if (!this.sim.player.eliminated) {
      this.playerMarker.visible = true;
      _pos.lerpVectors(this.sim.player.prevPos, this.sim.player.pos, alpha);
      this.playerMarker.position.copy(_pos).add(new THREE.Vector3(0, 1.35 + Math.sin(time * 6) * 0.12, 0));
      this.playerMarker.rotation.y = time * 2.5;
    } else {
      this.playerMarker.visible = false;
    }

    // Follow sun shadow frustum around focus marble
    this.sun.position.set(focusPos.x + 45, focusPos.y + 70, focusPos.z + 35);
    this.sun.target.position.copy(focusPos);
    this.sun.target.updateMatrixWorld();

    // Subtle sky tint per world
    const inWorld2 = this.sim.worldIndexAt(this.sim.player.eliminated ? this.sim.standings()[0].progress : this.sim.player.progress) === 1;
    const skyTarget = inWorld2 ? 0xf2b880 : 0x7ec8e3;
    (this.scene.background as THREE.Color).lerp(new THREE.Color(skyTarget), 0.04);
    (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);

    this.renderer.render(this.scene, camera);
  }

  dispose() {
    this.renderer.dispose();
  }
}
