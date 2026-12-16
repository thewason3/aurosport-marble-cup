import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CFG } from '../config';
import { makeRng, type Rng } from './rng';
import { Track, buildCoursePoints } from '../track/Track';
import { COURSE, START_GATE_DIST, WORLDS, WORLD_STARTS, type WorldDef } from '../track/courses';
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
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * Pure game simulation: physics world, track, racers, elimination rules.
 * Has no DOM/WebGL dependency so it also runs headless in Node.
 */
export class Simulation {
  static async create(opts: SimOptions) {
    await RAPIER.init();
    return new Simulation(opts);
  }

  readonly world: RAPIER.World;
  readonly track: Track;
  readonly marbles: Marble[] = [];
  readonly player: Marble;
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

  private constructor(private readonly opts: SimOptions) {
    this.rng = makeRng(opts.seed ?? CFG.seed);
    this.world = new RAPIER.World({ x: 0, y: CFG.gravity, z: 0 });
    this.world.timestep = CFG.fixedDt;

    this.track = new Track(buildCoursePoints(COURSE));
    this.finishDist = this.track.length - 20;
    this.buildTrackColliders();
    this.buildGateAndEndWall();

    const n = opts.racers ?? CFG.racers;
    const playerSlot = Math.min(n - 1, Math.floor(n / 2)); // middle of the grid
    let player: Marble | null = null;
    for (let i = 0; i < n; i++) {
      const isPlayer = i === playerSlot;
      const m = this.spawnMarble(i, isPlayer);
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
      .setFriction(0.3)
      .setRestitution(0.3);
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

  private spawnMarble(i: number, isPlayer: boolean): Marble {
    const perRow = 5;
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const s = this.track.sampleAt(Math.max(2, this.startDist - 1.2 - row * 1.4));
    const lateral = (col - (perRow - 1) / 2) * 1.75;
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
      ? new THREE.Color('#ff5a1f')
      : new THREE.Color().setHSL((i * 0.618) % 1, 0.78, 0.52);
    const m = new Marble(i, name, color, isPlayer, body, collider);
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
      if (this.countdownLeft <= 0) {
        this.state = 'racing';
        if (this.gate) this.world.removeCollider(this.gate, true);
        this.gate = null;
        this.events.push('go');
      }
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
      if (!racing || m.finished) continue;

      const brain = this.brains.get(m);
      if (brain) {
        const ref = this.opts.playerControlled && !this.player.eliminated ? this.player.progress : leaderProgress;
        const gap = m.progress - ref;
        const rubber = this.opts.playerControlled ? THREE.MathUtils.clamp(1 - gap / 600, 0.92, 1.06) : 1;
        brain.think(m, this.track, this.clock, this.rng, rubber);
      } else if (intent) {
        this.controlPlayer(m, intent);
      }
    }

    for (const m of this.marbles) {
      if (m.eliminated) continue;
      const speed = m.vel.length();
      if (speed > CFG.speedCap.soft) {
        const excess = speed - CFG.speedCap.soft;
        const k = (Math.min(excess, excess * CFG.speedCap.drag * dt) * m.body.mass()) / speed;
        m.body.applyImpulse({ x: -m.vel.x * k, y: -m.vel.y * k, z: -m.vel.z * k }, true);
      }
    }

    this.world.step();

    for (const m of this.marbles) {
      if (m.eliminated) continue;
      m.syncFromBody();
      this.updateProgress(m);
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
      if (CFG.elimination.enabled && this.raceTime >= this.nextCutAt) {
        this.runEliminationCut();
        this.nextCutAt += CFG.elimination.interval;
      }

      const remaining = this.marbles.filter((m) => !m.eliminated);
      const allAliveFinished = remaining.length > 0 && remaining.every((m) => m.finished);
      if (remaining.length <= 1 || allAliveFinished) {
        this.state = 'finished';
        this.events.push('race-over');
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

    if (intent.jump && m.grounded) applyVelocityKick(m, here.up, CFG.jump.velocity);
    if (intent.boost && m.boostCd <= 0) {
      applyVelocityKick(m, _fwd, CFG.boost.velocity);
      m.boostCd = CFG.boost.cooldown;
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
      .addScaledVector(s.up, CFG.marble.radius + 0.6)
      .addScaledVector(s.side, this.rng.range(-2, 2));
    m.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    m.body.setLinvel({ x: s.tangent.x * 4, y: s.tangent.y * 4, z: s.tangent.z * 4 }, true);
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
