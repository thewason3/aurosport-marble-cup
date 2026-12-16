import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CFG, PLAYER_SKINS, type GameMode, type MarbleSkin } from '../config';
import { makeRng, type Rng } from './rng';
import { Track, buildCoursePoints } from '../track/Track';
import { COURSE, START_GATE_DIST, WORLDS, WORLD_STARTS, type WorldDef } from '../track/courses';
import {
  buildCourseFeatures,
  type BoostPadDef,
  type BumperDef,
  type CourseFeatures,
  type RampDef,
  type SpinnerDef,
} from '../track/obstacles';
import { BOT_NAMES, Marble } from '../marble/Marble';
import { BotBrain } from '../marble/BotBrain';
import { applyDrive, applyVelocityKick, checkGrounded } from '../marble/control';

export type RaceState = 'countdown' | 'racing' | 'finished';

/** What the player wants to do this step (edge-triggered actions are one-shot). */
export interface PlayerIntent {
  forward: number; // -1..1
  right: number; // -1..1
  jump: boolean;
  boost: boolean;
  respawn: boolean;
  camForward: THREE.Vector3;
}

export interface SimOptions {
  /** false → the "player" marble is driven by a bot (headless tests). */
  playerControlled: boolean;
  seed?: number;
  racers?: number;
  mode?: GameMode;
  playerSkin?: MarbleSkin;
}

export interface SimBumperState {
  def: BumperDef;
  pos: THREE.Vector3;
  up: THREE.Vector3;
  hitFlash: number;
}

export interface SimSpinnerState {
  def: SpinnerDef;
  body: RAPIER.RigidBody;
  basePos: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  angle: number;
}

export interface SimConeState {
  body: RAPIER.RigidBody;
  color: string;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

export interface SimBoostPadState {
  def: BoostPadDef;
  center: THREE.Vector3;
  tangent: THREE.Vector3;
  side: THREE.Vector3;
  up: THREE.Vector3;
}

export interface SimRampState {
  def: RampDef;
  center: THREE.Vector3;
  tangent: THREE.Vector3;
  side: THREE.Vector3;
  up: THREE.Vector3;
  quat: THREE.Quaternion;
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _qSpin = new THREE.Quaternion();
const _qFinal = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Pure game simulation: physics world, track, obstacles, racers, elimination/classic rules.
 * Has no DOM/WebGL dependency so it also runs headless in Node.
 */
export class Simulation {
  static async create(opts: SimOptions) {
    await RAPIER.init();
    return new Simulation(opts);
  }

  readonly world: RAPIER.World;
  readonly track: Track;
  readonly features: CourseFeatures;
  readonly boostPads: SimBoostPadState[] = [];
  readonly bumpers: SimBumperState[] = [];
  readonly spinners: SimSpinnerState[] = [];
  readonly ramps: SimRampState[] = [];
  readonly cones: SimConeState[] = [];

  readonly marbles: Marble[] = [];
  readonly player: Marble;
  readonly mode: GameMode;
  readonly startDist = START_GATE_DIST;
  readonly finishDist: number;
  readonly events: string[] = [];

  state: RaceState = 'countdown';
  countdownLeft = CFG.countdown;
  raceTime = 0;
  clock = 0;
  nextCutAt = CFG.elimination.firstCut;
  lastEliminated: Marble[] = [];

  private readonly brains = new Map<Marble, BotBrain>();
  private readonly rng: Rng;
  private gate: RAPIER.Collider | null = null;
  private lastCountdownInt = CFG.countdown;

  private constructor(private readonly opts: SimOptions) {
    this.rng = makeRng(opts.seed ?? CFG.seed);
    this.mode = opts.mode ?? (CFG.elimination.enabled ? 'elimination' : 'classic');
    this.world = new RAPIER.World({ x: 0, y: CFG.gravity, z: 0 });
    this.world.timestep = CFG.fixedDt;

    this.track = new Track(buildCoursePoints(COURSE));
    this.finishDist = this.track.length - 22;
    this.features = buildCourseFeatures(WORLD_STARTS);

    this.buildTrackColliders();
    this.buildGateAndEndWall();
    this.buildObstacles();

    const n = opts.racers ?? CFG.racers;
    const playerSlot = Math.min(n - 1, Math.floor(n / 2)); // middle of the grid
    const playerSkin = opts.playerSkin ?? PLAYER_SKINS[0];
    let player: Marble | null = null;
    for (let i = 0; i < n; i++) {
      const isPlayer = i === playerSlot;
      const m = this.spawnMarble(i, isPlayer, isPlayer ? playerSkin : undefined);
      this.marbles.push(m);
      if (isPlayer) player = m;
      if (!isPlayer || !opts.playerControlled) this.brains.set(m, new BotBrain(this.rng));
    }
    this.player = player!;
  }

  // ---------------------------------------------------------------- setup

  private buildTrackColliders() {
    const { floor, walls } = this.track;
    const floorDesc = RAPIER.ColliderDesc.trimesh(
      new Float32Array(floor.positions),
      new Uint32Array(floor.indices),
      RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
    )
      .setFriction(CFG.track.friction)
      .setRestitution(CFG.track.restitution);
    this.world.createCollider(floorDesc);

    const wallDesc = RAPIER.ColliderDesc.trimesh(new Float32Array(walls.positions), new Uint32Array(walls.indices))
      .setFriction(0.28)
      .setRestitution(0.32);
    this.world.createCollider(wallDesc);
  }

  private boxAt(dist: number, halfDepth: number) {
    const s = this.track.sampleAt(dist);
    const q = this.track.frameQuat(s);
    const c = s.pos.clone().addScaledVector(s.up, CFG.track.wallHeight / 2);
    return RAPIER.ColliderDesc.cuboid(this.track.halfWidth, CFG.track.wallHeight / 2, halfDepth)
      .setTranslation(c.x, c.y, c.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
  }

  private buildGateAndEndWall() {
    this.gate = this.world.createCollider(this.boxAt(this.startDist + 0.6, 0.3));
    this.world.createCollider(this.boxAt(this.track.length - 0.5, 0.5).setRestitution(0.1));
  }

  private buildObstacles() {
    const hw = this.track.halfWidth;

    // 1. Boost pads (trigger zones checked analytically)
    for (const def of this.features.boostPads) {
      if (def.dist >= this.finishDist - 10) continue;
      const s = this.track.sampleAt(def.dist);
      const center = s.pos.clone().addScaledVector(s.side, def.lateral * hw);
      this.boostPads.push({
        def,
        center,
        tangent: s.tangent.clone(),
        side: s.side.clone(),
        up: s.up.clone(),
      });
    }

    // 2. Bouncy bumpers (static cylinder colliders + radial impulse)
    for (const def of this.features.bumpers) {
      if (def.dist >= this.finishDist - 10) continue;
      const s = this.track.sampleAt(def.dist);
      const q = this.track.frameQuat(s);
      const pos = s.pos
        .clone()
        .addScaledVector(s.side, def.lateral * hw)
        .addScaledVector(s.up, def.height / 2);
      const col = RAPIER.ColliderDesc.cylinder(def.height / 2, def.radius)
        .setTranslation(pos.x, pos.y, pos.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setRestitution(0.95)
        .setFriction(0.1);
      this.world.createCollider(col);
      this.bumpers.push({ def, pos, up: s.up.clone(), hitFlash: 0 });
    }

    // 3. Rotating crossbars (kinematic rigid bodies)
    for (const def of this.features.spinners) {
      if (def.dist >= this.finishDist - 12) continue;
      const s = this.track.sampleAt(def.dist);
      const baseQuat = this.track.frameQuat(s);
      const basePos = s.pos
        .clone()
        .addScaledVector(s.side, def.lateral * hw)
        .addScaledVector(s.up, 0.62);
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(basePos.x, basePos.y, basePos.z)
          .setRotation({ x: baseQuat.x, y: baseQuat.y, z: baseQuat.z, w: baseQuat.w }),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(def.armLength / 2, 0.38, 0.28).setRestitution(0.65).setFriction(0.15),
        body,
      );
      this.spinners.push({ def, body, basePos, baseQuat, angle: def.phase });
    }

    // 4. Jump ramps (sloped static cuboids)
    for (const def of this.features.ramps) {
      if (def.dist >= this.finishDist - 15) continue;
      const s = this.track.sampleAt(def.dist);
      const baseQuat = this.track.frameQuat(s);
      const slopeAngle = Math.atan2(def.height, def.length);
      const qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -slopeAngle);
      const quat = baseQuat.clone().multiply(qTilt);
      const thick = 0.45;
      const center = s.pos
        .clone()
        .addScaledVector(s.side, def.lateral * hw)
        .addScaledVector(s.up, def.height * 0.42 - thick * 0.25);

      const col = RAPIER.ColliderDesc.cuboid(def.width / 2, thick / 2, def.length / 2)
        .setTranslation(center.x, center.y, center.z)
        .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
        .setFriction(0.35)
        .setRestitution(0.1);
      this.world.createCollider(col);
      this.ramps.push({
        def,
        center: s.pos.clone().addScaledVector(s.side, def.lateral * hw),
        tangent: s.tangent.clone(),
        side: s.side.clone(),
        up: s.up.clone(),
        quat,
      });
    }

    // 5. Knockable training cones (light dynamic bodies)
    for (const def of this.features.cones) {
      if (def.dist >= this.finishDist - 10) continue;
      const s = this.track.sampleAt(def.dist);
      const q = this.track.frameQuat(s);
      const p = s.pos
        .clone()
        .addScaledVector(s.side, def.lateral * hw)
        .addScaledVector(s.up, 0.52);
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(p.x, p.y, p.z)
          .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setLinearDamping(0.35)
          .setAngularDamping(0.45),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cylinder(0.45, 0.28).setDensity(0.18).setFriction(0.5).setRestitution(0.4),
        body,
      );
      this.cones.push({
        body,
        color: def.color,
        pos: p.clone(),
        quat: q.clone(),
      });
    }
  }

  private spawnMarble(i: number, isPlayer: boolean, skin?: MarbleSkin): Marble {
    const perRow = 6;
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const s = this.track.sampleAt(Math.max(2, this.startDist - 1.2 - row * 1.35));
    const lateral = (col - (perRow - 1) / 2) * 1.65;
    const r = CFG.marble.radius;
    const p = s.pos.clone().addScaledVector(s.side, lateral).addScaledVector(s.up, r + 0.05);

    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .setCcdEnabled(true)
        .setLinearDamping(CFG.marble.linearDamping)
        .setAngularDamping(CFG.marble.angularDamping),
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.ball(r).setFriction(CFG.marble.friction).setRestitution(CFG.marble.restitution).setDensity(1),
      body,
    );
    const name = isPlayer ? 'TÚ' : BOT_NAMES[i % BOT_NAMES.length];
    const color = isPlayer
      ? new THREE.Color(skin?.primary ?? '#ff5a1f')
      : new THREE.Color().setHSL((i * 0.618) % 1, 0.78, 0.52);
    const m = new Marble(i, name, color, isPlayer, body, collider, skin);
    m.syncFromBody();
    m.prevPos.copy(m.pos);
    m.prevQuat.copy(m.quat);
    m.trackIdx = this.track.nearestIndex(m.pos, this.track.indexAt(this.startDist), 40, 40);
    m.progress = this.track.samples[m.trackIdx].dist;
    m.stuckRef = m.progress;
    return m;
  }

  // ---------------------------------------------------------------- step

  step(intent: PlayerIntent | null) {
    const dt = CFG.fixedDt;
    this.clock += dt;

    if (this.state === 'countdown') {
      this.countdownLeft -= dt;
      const secInt = Math.ceil(this.countdownLeft);
      if (secInt < this.lastCountdownInt && secInt >= 1) {
        this.lastCountdownInt = secInt;
        this.events.push(`tick:${secInt}`);
      }
      if (this.countdownLeft <= 0) {
        this.state = 'racing';
        if (this.gate) this.world.removeCollider(this.gate, true);
        this.gate = null;
        this.events.push('go');
      }
    }

    // Update kinematic spinners
    for (const sp of this.spinners) {
      sp.angle = sp.def.phase + this.clock * sp.def.speed;
      _qSpin.setFromAxisAngle(_upAxis, sp.angle);
      _qFinal.copy(sp.baseQuat).multiply(_qSpin);
      sp.body.setNextKinematicRotation({ x: _qFinal.x, y: _qFinal.y, z: _qFinal.z, w: _qFinal.w });
    }

    // Decay bumper hit flash
    for (const b of this.bumpers) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 3.5);
    }

    const racing = this.state === 'racing' || this.state === 'finished';
    const alive = this.marbles.filter((m) => !m.eliminated);
    const leaderProgress = alive.length ? Math.max(...alive.map((m) => m.progress)) : 0;

    for (const m of this.marbles) {
      if (m.eliminated) continue;
      m.prevPos.copy(m.pos);
      m.prevQuat.copy(m.quat);
      const here = this.track.samples[m.trackIdx];
      m.grounded = checkGrounded(this.world, m, here.up);
      m.boostCd = Math.max(0, m.boostCd - dt);
      m.padCd = Math.max(0, m.padCd - dt);
      m.bumperCd = Math.max(0, m.bumperCd - dt);
      m.boostTimer = Math.max(0, m.boostTimer - dt);
      if (!racing || m.finished) continue;

      const brain = this.brains.get(m);
      if (brain) {
        const ref = this.opts.playerControlled && !this.player.eliminated ? this.player.progress : leaderProgress;
        const gap = m.progress - ref;
        const rubber = this.opts.playerControlled ? THREE.MathUtils.clamp(1 - gap / 650, 0.92, 1.06) : 1;
        brain.think(m, this.track, this.clock, this.rng, rubber);
      } else if (intent) {
        this.controlPlayer(m, intent);
      }

      // Check boost pads, bumpers, and ramp launch kicks
      this.applyTrackGimmicks(m);
    }

    for (const m of this.marbles) {
      if (m.eliminated) continue;
      const worldTheme = WORLDS[m.worldIdx]?.theme;
      const dragScale = worldTheme?.dragScale ?? 1.0;
      const speed = m.vel.length();
      const softCap = m.boostTimer > 0 ? CFG.speedCap.soft + 7 : CFG.speedCap.soft;
      if (speed > softCap) {
        const excess = speed - softCap;
        const k = (Math.min(excess, excess * CFG.speedCap.drag * dragScale * dt) * m.body.mass()) / speed;
        m.body.applyImpulse({ x: -m.vel.x * k, y: -m.vel.y * k, z: -m.vel.z * k }, true);
      }
    }

    this.world.step();

    // Sync knockable cones
    for (const c of this.cones) {
      const t = c.body.translation();
      const r = c.body.rotation();
      c.pos.set(t.x, t.y, t.z);
      c.quat.set(r.x, r.y, r.z, r.w);
    }

    for (const m of this.marbles) {
      if (m.eliminated) continue;
      m.syncFromBody();
      this.updateProgress(m);

      // Detect portal transition into a new world!
      const newWorld = this.worldIndexAt(m.progress);
      if (newWorld > m.worldIdx) {
        m.worldIdx = newWorld;
        if (m.isPlayer) {
          this.events.push(`portal:${newWorld}:${WORLDS[newWorld].name}`);
        }
      }

      if (racing) this.checkRespawn(m, dt);
      if (racing && !m.finished && m.progress >= this.finishDist) {
        m.finished = true;
        m.finishTime = this.raceTime;
        m.body.setLinearDamping(CFG.finishDamping);
        this.events.push(`finish:${m.id}`);
      }
    }

    if (this.state === 'racing') {
      this.raceTime += dt;
      if (this.mode === 'elimination' && this.raceTime >= this.nextCutAt) {
        this.runEliminationCut();
        this.nextCutAt += CFG.elimination.interval;
      }

      const remaining = this.marbles.filter((m) => !m.eliminated);
      const allAliveFinished = remaining.length > 0 && remaining.every((m) => m.finished);
      const classicDone = this.mode === 'classic' && this.player.finished;
      if (remaining.length <= 1 || allAliveFinished || classicDone) {
        this.state = 'finished';
        this.events.push('race-over');
      }
    }
  }

  private applyTrackGimmicks(m: Marble) {
    // 1. Boost Pads
    if (m.padCd <= 0) {
      for (const pad of this.boostPads) {
        if (Math.abs(m.progress - pad.def.dist) > pad.def.length * 0.65) continue;
        _dir.subVectors(m.pos, pad.center);
        const along = Math.abs(_dir.dot(pad.tangent));
        const lat = Math.abs(_dir.dot(pad.side));
        const vert = Math.abs(_dir.dot(pad.up));
        if (along < pad.def.length * 0.55 && lat < pad.def.width * 0.55 && vert < 1.3) {
          applyVelocityKick(m, pad.tangent, pad.def.kick);
          m.padCd = 0.65;
          m.boostTimer = 0.85;
          if (m.isPlayer) this.events.push('pad-boost');
          break;
        }
      }
    }

    // 2. Bumpers (extra arcade pinball bounce!)
    if (m.bumperCd <= 0) {
      for (const b of this.bumpers) {
        if (Math.abs(m.progress - b.def.dist) > 4.5) continue;
        _dir.subVectors(m.pos, b.pos);
        const vert = Math.abs(_dir.dot(b.up));
        _dir.addScaledVector(b.up, -_dir.dot(b.up));
        const d = _dir.length();
        const touchDist = b.def.radius + CFG.marble.radius + 0.12;
        if (d < touchDist && d > 1e-4 && vert < b.def.height * 0.65) {
          _dir.divideScalar(d);
          applyVelocityKick(m, _dir, b.def.bounce);
          m.bumperCd = 0.22;
          b.hitFlash = 1.0;
          if (m.isPlayer) this.events.push('bumper');
          break;
        }
      }
    }

    // 3. Jump ramps (extra upward pop near lip for BIG AIR feel)
    if (m.padCd <= 0) {
      for (const r of this.ramps) {
        if (Math.abs(m.progress - (r.def.dist + r.def.length * 0.35)) > 2.2) continue;
        _dir.subVectors(m.pos, r.center);
        const lat = Math.abs(_dir.dot(r.side));
        const vert = _dir.dot(r.up);
        if (lat < r.def.width * 0.5 && vert > 0.35 && vert < r.def.height + 1.2) {
          applyVelocityKick(m, r.up, r.def.launchKick);
          applyVelocityKick(m, r.tangent, 4.5);
          m.padCd = 0.9;
          m.boostTimer = 0.7;
          if (m.isPlayer) this.events.push('big-air');
          break;
        }
      }
    }
  }

  private runEliminationCut() {
    const alive = this.standings().filter((m) => !m.eliminated && !m.finished);
    if (alive.length <= 1) return;
    const count = Math.min(CFG.elimination.cutCount, alive.length - 1);
    const toCut = alive.slice(-count);
    this.lastEliminated = toCut;
    for (const m of toCut) {
      m.eliminated = true;
      m.eliminatedAt = this.raceTime;
      m.body.setEnabled(false);
      this.events.push(`eliminated:${m.id}:${m.name}`);
    }
  }

  private controlPlayer(m: Marble, intent: PlayerIntent) {
    const here = this.track.samples[m.trackIdx];
    _fwd.copy(intent.camForward).addScaledVector(here.up, -intent.camForward.dot(here.up));
    if (_fwd.lengthSq() < 1e-6) _fwd.copy(here.tangent);
    _fwd.normalize();
    _right.crossVectors(_fwd, here.up).normalize();

    _dir.set(0, 0, 0).addScaledVector(_fwd, intent.forward).addScaledVector(_right, intent.right);
    const len = _dir.length();
    if (len > 0.01) applyDrive(m, _dir.divideScalar(len), Math.min(1, len));

    if (intent.jump && m.grounded) {
      applyVelocityKick(m, here.up, CFG.jump.velocity);
      this.events.push('jump');
    }
    if (intent.boost && m.boostCd <= 0) {
      applyVelocityKick(m, _fwd, CFG.boost.velocity);
      m.boostCd = CFG.boost.cooldown;
      m.boostTimer = 0.9;
      this.events.push('boost');
    }
    if (intent.respawn) this.respawn(m);
  }

  private updateProgress(m: Marble) {
    m.trackIdx = this.track.nearestIndex(m.pos, m.trackIdx);
    const s = this.track.samples[m.trackIdx];
    m.progress = s.dist + _dir.subVectors(m.pos, s.pos).dot(s.tangent);
  }

  private checkRespawn(m: Marble, dt: number) {
    const s = this.track.samples[m.trackIdx];
    const rel = _dir.subVectors(m.pos, s.pos);
    const below = rel.dot(s.up) < -CFG.fallDepth;
    const outside = Math.abs(rel.dot(s.side)) > this.track.halfWidth + 6;
    if (below || outside) {
      this.respawn(m);
      return;
    }
    if (m.finished) return;
    m.stuckTimer += dt;
    if (m.progress - m.stuckRef > CFG.stuck.minGain) {
      m.stuckRef = m.progress;
      m.stuckTimer = 0;
    } else if (m.stuckTimer > CFG.stuck.seconds) {
      this.respawn(m);
    }
  }

  respawn(m: Marble) {
    const idx = Math.max(this.track.indexAt(this.startDist + 2), m.trackIdx - 2);
    const s = this.track.samples[idx];
    const p = s.pos
      .clone()
      .addScaledVector(s.up, CFG.marble.radius + 0.7)
      .addScaledVector(s.side, this.rng.range(-2.2, 2.2));
    m.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    m.body.setLinvel({ x: s.tangent.x * 5, y: s.tangent.y * 5, z: s.tangent.z * 5 }, true);
    m.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    m.syncFromBody();
    m.prevPos.copy(m.pos);
    m.trackIdx = idx;
    m.stuckRef = s.dist;
    m.stuckTimer = 0;
    m.respawns++;
    this.events.push(`respawn:${m.id}`);
  }

  // ---------------------------------------------------------------- queries

  /** Active world index (0-based) for a given track distance. */
  worldIndexAt(dist: number): number {
    let idx = 0;
    for (let i = 1; i < WORLD_STARTS.length; i++) {
      if (dist >= WORLD_STARTS[i]) idx = i;
    }
    return idx;
  }

  worldAt(dist: number): WorldDef {
    return WORLDS[this.worldIndexAt(dist)];
  }

  aliveCount(): number {
    let c = 0;
    for (const m of this.marbles) if (!m.eliminated) c++;
    return c;
  }

  /** Seconds until the next elimination cut. */
  timeToNextCut(): number {
    return Math.max(0, this.nextCutAt - this.raceTime);
  }

  /** Racers sorted: alive (finishers by time, then progress) before eliminated (survived longest first). */
  standings(): Marble[] {
    return [...this.marbles].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.eliminated && b.eliminated) {
        if (Math.abs(a.eliminatedAt - b.eliminatedAt) > 1e-3) return b.eliminatedAt - a.eliminatedAt;
        return b.progress - a.progress;
      }
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  dispose() {
    this.world.free();
  }
}
