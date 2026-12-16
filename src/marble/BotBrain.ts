import * as THREE from 'three';
import { CFG } from '../config';
import type { Rng } from '../core/rng';
import type { Track } from '../track/Track';
import { applyDrive, applyVelocityKick } from './control';
import type { Marble } from './Marble';

const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * Simple racing AI: aims at a point a few metres ahead on the spline, keeps
 * its own racing line (lateral offset that slowly wanders) and boosts on straights.
 */
export class BotBrain {
  readonly skill: number;
  private readonly lineOffset: number;
  private readonly phase: number;
  private readonly boostEagerness: number;

  constructor(rng: Rng) {
    this.skill = rng.range(CFG.bot.skillMin, CFG.bot.skillMax);
    this.lineOffset = rng.range(-0.55, 0.55);
    this.phase = rng.range(0, Math.PI * 2);
    this.boostEagerness = rng.range(0.15, 0.6);
  }

  /** `rubber` > 1 speeds the bot up, < 1 slows it down. */
  think(m: Marble, track: Track, time: number, rng: Rng, rubber = 1) {
    const ti = Math.min(track.samples.length - 1, m.trackIdx + CFG.bot.lookahead);
    const s = track.samples[ti];
    const lateral = (this.lineOffset + Math.sin(time * 0.35 + this.phase) * 0.15) * track.halfWidth;
    _target.copy(s.pos).addScaledVector(s.side, lateral);
    _dir.subVectors(_target, m.pos);
    const here = track.samples[m.trackIdx];
    _dir.addScaledVector(here.up, -_dir.dot(here.up)); // stay in track plane
    if (_dir.lengthSq() < 1e-6) return;
    _dir.normalize();

    const skill = this.skill * rubber;
    applyDrive(m, _dir, Math.min(1, skill), CFG.drive.maxSpeed * skill);

    // Boost on straights (tangent barely changes over the next 20 m).
    if (m.boostCd <= 0 && m.grounded) {
      const ahead = track.samples[Math.min(track.samples.length - 1, m.trackIdx + 20)];
      const straight = here.tangent.dot(ahead.tangent) > 0.97;
      if (straight && rng.next() < this.boostEagerness * CFG.fixedDt * 2) {
        applyVelocityKick(m, here.tangent, CFG.boost.velocity * 0.9);
        m.boostCd = CFG.boost.cooldown;
      }
    }
  }
}
