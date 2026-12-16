import * as THREE from 'three';
import { WORLDS } from '../track/courses';

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uBottom;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uStarIntensity;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p *= 2.05;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // Atmospheric vertical gradient
    vec3 col;
    if (y >= 0.0) {
      float t = pow(clamp(y, 0.0, 1.0), 0.55);
      col = mix(uHorizon, uTop, t);
    } else {
      float t = pow(clamp(-y, 0.0, 1.0), 0.45);
      col = mix(uHorizon, uBottom, t);
    }

    // Soft horizon glow band
    float horizonBand = exp(-abs(y) * 7.5);
    col = mix(col, uHorizon * 1.18, horizonBand * 0.35);

    // Sun disc + Mie scattering halo
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunHalo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 72.0) * 0.7;
    float sunDisc = smoothstep(0.9965, 0.999, sunDot);
    col += uSunColor * (sunHalo + sunDisc * 1.6);

    // Procedural drifting clouds in upper hemisphere
    if (y > 0.02) {
      vec2 cloudUV = dir.xz / (y + 0.22) * 1.6 + vec2(uTime * 0.012, uTime * 0.005);
      float c = fbm(cloudUV);
      float cloudMask = smoothstep(0.48, 0.78, c) * smoothstep(0.02, 0.24, y) * (1.0 - smoothstep(0.65, 0.95, y));
      vec3 cloudCol = mix(uHorizon * 1.15, uSunColor * 1.2, pow(sunDot, 3.0) * 0.65);
      col = mix(col, cloudCol, cloudMask * 0.58);
    }

    // Subtle stars for dark/volcanic skies
    if (uStarIntensity > 0.01 && y > 0.08) {
      vec2 starUV = floor(dir.xz / (y + 0.1) * 140.0);
      float s = hash(starUV);
      float star = smoothstep(0.992, 0.999, s) * smoothstep(0.08, 0.35, y);
      col += vec3(1.0, 0.95, 0.88) * star * uStarIntensity * 0.85;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const _cTop = new THREE.Color();
const _cHor = new THREE.Color();
const _cBot = new THREE.Color();
const _cSun = new THREE.Color();

/**
 * Builds a studio+sky PMREM environment map for realistic PBR reflections on marbles & metal,
 * plus an animated GLSL atmospheric sky dome and distant mountain horizon ring.
 */
export class WorldEnvironment {
  readonly skyMesh: THREE.Mesh;
  readonly skyUniforms: {
    uTop: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uBottom: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uStarIntensity: { value: number };
  };
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly horizonRing: THREE.Group;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Bake procedural PMREM environment map for glossy glass/metal IBL reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#28466b');

    // Bright overhead softboxes + warm sun reflector + horizon ring inside IBL scene
    const addPanel = (pos: [number, number, number], size: [number, number, number], color: string, intensity = 1) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(size[0], size[1], size[2]),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }),
      );
      m.position.set(pos[0], pos[1], pos[2]);
      envScene.add(m);
    };
    addPanel([0, 12, 0], [18, 0.5, 18], '#d8eeff', 2.4);
    addPanel([14, 7, 10], [8, 8, 1], '#fff1d6', 3.2);
    addPanel([-14, 4, -8], [10, 6, 1], '#7dd3fc', 1.8);
    addPanel([0, -10, 0], [26, 0.5, 26], '#26332a', 0.9);
    addPanel([0, 1, -16], [24, 5, 1], '#f59e0b', 1.4);

    this.envRT = pmrem.fromScene(envScene, 0.035);
    scene.environment = this.envRT.texture;
    pmrem.dispose();

    // 2. GLSL Atmospheric Sky Dome
    const t0 = WORLDS[0].theme;
    this.skyUniforms = {
      uTop: { value: new THREE.Color(t0.skyTop) },
      uHorizon: { value: new THREE.Color(t0.skyHorizon) },
      uBottom: { value: new THREE.Color(t0.skyBottom) },
      uSunColor: { value: new THREE.Color(t0.sunColor) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.38, -0.74).normalize() },
      uTime: { value: 0 },
      uStarIntensity: { value: 0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(560, 32, 20), skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // 3. Distant 3D mountain/stadium silhouette ring that follows the camera horizontally
    this.horizonRing = new THREE.Group();
    const peakMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.95,
      metalness: 0.05,
      flatShading: true,
    });
    const peakCount = 32;
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * Math.PI * 2;
      const dist = 300 + (i % 3) * 45;
      const radius = 55 + ((i * 19) % 45);
      const height = 75 + ((i * 37) % 110);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), peakMat);
      cone.position.set(Math.cos(a) * dist, -65 + height * 0.42, Math.sin(a) * dist);
      cone.rotation.y = i * 0.7;
      this.horizonRing.add(cone);
    }
    scene.add(this.horizonRing);
  }

  update(cameraPos: THREE.Vector3, worldIdx: number, time: number) {
    this.skyMesh.position.copy(cameraPos);
    this.horizonRing.position.set(cameraPos.x, cameraPos.y - 30, cameraPos.z);
    this.skyUniforms.uTime.value = time;

    const theme = WORLDS[worldIdx]?.theme ?? WORLDS[0].theme;
    _cTop.set(theme.skyTop);
    _cHor.set(theme.skyHorizon);
    _cBot.set(theme.skyBottom);
    _cSun.set(theme.sunColor);

    this.skyUniforms.uTop.value.lerp(_cTop, 0.04);
    this.skyUniforms.uHorizon.value.lerp(_cHor, 0.04);
    this.skyUniforms.uBottom.value.lerp(_cBot, 0.04);
    this.skyUniforms.uSunColor.value.lerp(_cSun, 0.04);

    const targetStars = worldIdx === 3 ? 1.0 : worldIdx === 1 ? 0.35 : 0.0;
    this.skyUniforms.uStarIntensity.value += (targetStars - this.skyUniforms.uStarIntensity.value) * 0.04;
  }

  dispose() {
    this.envRT.dispose();
  }
}
