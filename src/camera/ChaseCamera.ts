import * as THREE from 'three';
import type { Track } from '../track/Track';

const MODES = [
  { dist: 7.5, height: 3.4, lookAhead: 5.0 }, // Close chase
  { dist: 11.5, height: 5.5, lookAhead: 6.0 }, // Far chase
  { dist: 16.0, height: 10.5, lookAhead: 8.0 }, // High broadcast
];

const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _fwd = new THREE.Vector3();

/** Smooth chase camera that aligns with the track and supports mouse-drag orbit. */
export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  private modeIdx = 0;
  private yaw = 0; // heading in radians (0 = -Z)
  private pitch = 0;
  private userOrbitTimer = 0;
  private initialized = false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, 600);
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  toggleMode() {
    this.modeIdx = (this.modeIdx + 1) % MODES.length;
  }

  reset(pos: THREE.Vector3, tangent: THREE.Vector3) {
    this.yaw = Math.atan2(tangent.x, -tangent.z);
    this.pitch = 0;
    this.userOrbitTimer = 0;
    this.initialized = false;
    this.update(pos, tangent, 0, 0, 1);
  }

  update(targetPos: THREE.Vector3, trackTangent: THREE.Vector3, dragX: number, dragY: number, dt: number) {
    if (Math.abs(dragX) > 0.1 || Math.abs(dragY) > 0.1) {
      this.yaw += dragX * 0.005;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dragY * 0.004, -0.35, 0.6);
      this.userOrbitTimer = 1.6;
    } else {
      this.userOrbitTimer = Math.max(0, this.userOrbitTimer - dt);
      if (this.userOrbitTimer <= 0) {
        const targetYaw = Math.atan2(trackTangent.x, -trackTangent.z);
        const diff = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
        this.yaw += diff * (1 - Math.exp(-3.5 * dt));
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
