import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CFG } from '../config';
import type { Marble } from './Marble';

const _imp = new THREE.Vector3();

/** Push a marble along `dir` (unit vector in the track plane). Strength 0..1. */
export function applyDrive(m: Marble, dir: THREE.Vector3, strength: number, maxSpeed = CFG.drive.maxSpeed, dt = CFG.fixedDt) {
  const along = m.vel.dot(dir);
  if (along >= maxSpeed) return;
  const k = m.grounded ? 1 : CFG.drive.airControl;
  _imp.copy(dir).multiplyScalar(CFG.drive.accel * strength * k * m.body.mass() * dt);
  m.body.applyImpulse(_imp, true);
}

/** Instant velocity change along a direction (used by jump and boost). */
export function applyVelocityKick(m: Marble, dir: THREE.Vector3, deltaV: number) {
  _imp.copy(dir).multiplyScalar(deltaV * m.body.mass());
  m.body.applyImpulse(_imp, true);
}

/** Ray-casts from the marble centre against the surface below (along -up). */
export function checkGrounded(world: RAPIER.World, m: Marble, up: THREE.Vector3): boolean {
  const ray = new RAPIER.Ray({ x: m.pos.x, y: m.pos.y, z: m.pos.z }, { x: -up.x, y: -up.y, z: -up.z });
  const hit = world.castRay(ray, CFG.marble.radius + 0.2, true, undefined, undefined, m.collider);
  return hit !== null;
}
