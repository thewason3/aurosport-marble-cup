import * as THREE from 'three';
import type { Track } from '../track/Track';

const MODES = [
  { dist: 8.0, height: 3.7, lookAhead: 5.5 }, // Close arcade chase
  { dist: 12.0, height: 5.8, lookAhead: 6.5 }, // Far chase
  { dist: 16.5, height: 10.8, lookAhead: 8.5 }, // High broadcast
];

const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _fwd = new THREE.Vector3();

/** Smooth chase camera with speed-reactive FOV, micro-shake, and mouse-drag orbit. */
export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  private modeIdx = 0;
  private yaw = 0; // heading in radians (0 = -Z)
  private pitch = 0;
  private userOrbitTimer = 0;
  private initialized = false;
  private shakeIntensity = 0;
  private baseFov = 62;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.2, 700);
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  toggleMode() {
    this.modeIdx = (this.modeIdx + 1) % MODES.length;
  }

  addShake(amount: number) {
    this.shakeIntensity = Math.min(1.0, Math.max(this.shakeIntensity, amount));
  }

  reset(pos: THREE.Vector3, tangent: THREE.Vector3) {
    this.yaw = Math.atan2(tangent.x, -tangent.z);
    this.pitch = 0;
    this.userOrbitTimer = 0;
    this.shakeIntensity = 0;
    this.initialized = false;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.update(pos, tangent, 0, 0, 1, 0, false);
  }

  update(
    targetPos: THREE.Vector3,
    trackTangent: THREE.Vector3,
    dragX: number,
    dragY: number,
    dt: number,
    speed = 0,
    boosting = false,
  ) {
    if (Math.abs(dragX) > 0.1 || Math.abs(dragY) > 0.1) {
      this.yaw += dragX * 0.005;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dragY * 0.004, -0.35, 0.6);
      this.userOrbitTimer = 1.6;
    } else {
      this.userOrbitTimer = Math.max(0, this.userOrbitTimer - dt);
      if (this.userOrbitTimer <= 0) {
        const targetYaw = Math.atan2(trackTangent.x, -trackTangent.z);
        const diff = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
        this.yaw += diff * (1 - Math.exp(-3.8 * dt));
        this.pitch += (0 - this.pitch) * (1 - Math.exp(-3 * dt));
      }
    }

    const m = MODES[this.modeIdx];
    const cosP = Math.cos(this.pitch);
    _fwd.set(Math.sin(this.yaw) * cosP, -Math.sin(this.pitch), -Math.cos(this.yaw) * cosP).normalize();

    _desired
      .copy(targetPos)
      .addScaledVector(_fwd, -m.dist)
      .add(new THREE.Vector3(0, m.height + Math.sin(this.pitch) * 2.5, 0));

    if (!this.initialized) {
      this.camera.position.copy(_desired);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-10 * dt);
      this.camera.position.lerp(_desired, k);
    }

    // Apply decaying micro-shake
    if (this.shakeIntensity > 0.005) {
      const s = this.shakeIntensity * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    }

    // Dynamic FOV for sense of speed & boost
    const speedNorm = THREE.MathUtils.clamp((speed - 14) / 22, 0, 1);
    const targetFov = this.baseFov + speedNorm * 12 + (boosting ? 6 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }

    _look.copy(targetPos).addScaledVector(_fwd, m.lookAhead);
    this.camera.lookAt(_look);
  }

  /** Horizontal forward direction for camera-relative WASD steering. */
  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }
}

export function trackTangentAt(track: Track, idx: number): THREE.Vector3 {
  return track.samples[Math.min(track.samples.length - 1, Math.max(0, idx))].tangent;
}
