import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { MarbleSkin } from '../config';

export const BOT_NAMES = [
  'Gambeta', 'Chilena', 'Cañonazo', 'El Muro', 'Pelusa', 'Tiki-Taka', 'Rabona',
  'Trivela', 'Volea', 'Palomita', 'Vaselina', 'El 10', 'Bicicleta', 'Caño',
  'Taconazo', 'Pichichi', 'Cabezazo', 'Zurda', 'Penalti', 'Remate', 'Finta',
  'Potrero', 'Puntera', 'Saque', 'Corner', 'Goleador', 'Portero', 'Carrilero',
  'Enganche', 'Crack', 'Pibe', 'Arquero', 'Capitán', 'Extremo', 'Delantero',
  'Centrocampo', 'Líbero', 'Pivote', 'Lanzador', 'Regate', 'Bolea', 'Córner',
  'Tiro Libre', 'Escuadra', 'Poste', 'Travesaño', 'Estadio', 'Hinchada', 'Copa',
];

/** Simulation-side state of one racer (no rendering here). */
export class Marble {
  readonly pos = new THREE.Vector3();
  readonly prevPos = new THREE.Vector3();
  readonly quat = new THREE.Quaternion();
  readonly prevQuat = new THREE.Quaternion();
  readonly vel = new THREE.Vector3();

  trackIdx = 0;
  progress = 0;
  grounded = false;
  coyoteTimer = 0;
  clackCd = 0;
  boostCd = 0;
  padCd = 0;
  bumperCd = 0;
  boostTimer = 0;
  worldIdx = 0;
  finished = false;
  finishTime = 0;
  eliminated = false;
  eliminatedAt = 0;
  respawns = 0;

  /** Stuck detection. */
  stuckRef = 0;
  stuckTimer = 0;

  constructor(
    readonly id: number,
    readonly name: string,
    readonly color: THREE.Color,
    readonly isPlayer: boolean,
    readonly body: RAPIER.RigidBody,
    readonly collider: RAPIER.Collider,
    readonly skin?: MarbleSkin,
  ) {}

  syncFromBody() {
    const t = this.body.translation();
    const r = this.body.rotation();
    const v = this.body.linvel();
    this.pos.set(t.x, t.y, t.z);
    this.quat.set(r.x, r.y, r.z, r.w);
    this.vel.set(v.x, v.y, v.z);
  }
}
