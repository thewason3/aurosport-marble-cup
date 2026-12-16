import * as THREE from 'three';
import { CFG } from '../config';

/** One piece of a course: length in metres, heading change in degrees (+ = right), height drop in metres. */
export interface Segment {
  len: number;
  turn?: number;
  drop?: number;
}

export interface TrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  side: THREE.Vector3; // points to the right of travel
  up: THREE.Vector3; // track surface normal (includes banking)
  dist: number;
  bank: number;
}

export interface MeshData {
  positions: number[];
  uvs: number[];
  indices: number[];
}

/** Turns a list of segments into spline control points (heading 0 = -Z). */
export function buildCoursePoints(segs: Segment[], start = new THREE.Vector3(), heading = 0): THREE.Vector3[] {
  const step = 5;
  const pts = [start.clone()];
  let p = start.clone();
  let h = heading;
  for (const s of segs) {
    const n = Math.max(1, Math.round(s.len / step));
    const dh = THREE.MathUtils.degToRad(s.turn ?? 0) / n;
    const dy = (s.drop ?? 0) / n;
    const l = s.len / n;
    for (let i = 0; i < n; i++) {
      h += dh;
      p = p.clone().add(new THREE.Vector3(Math.sin(h) * l, -dy, -Math.cos(h) * l));
      pts.push(p);
    }
  }
  return pts;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

/**
 * Track = a banked ribbon with walls, sampled every `spacing` metres along a
 * Catmull-Rom spline. Samples drive gameplay (progress, bots, respawn) and the
 * same data produces render + physics geometry.
 */
export class Track {
  readonly samples: TrackSample[] = [];
  readonly length: number;
  readonly width: number;
  readonly halfWidth: number;
  readonly spacing: number;
  readonly floor: MeshData;
  readonly walls: MeshData;

  constructor(points: THREE.Vector3[], width = CFG.track.width, spacing = CFG.track.spacing) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    this.length = curve.getLength();
    this.width = width;
    this.halfWidth = width / 2;
    const n = Math.ceil(this.length / spacing);
    this.spacing = this.length / n;

    // Pass 1: positions, tangents, headings.
    const raw: { pos: THREE.Vector3; tan: THREE.Vector3; heading: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const tan = curve.getTangentAt(t).normalize();
      raw.push({ pos: curve.getPointAt(t), tan, heading: Math.atan2(tan.x, -tan.z) });
    }

    // Pass 2: bank angle from heading rate, then smoothed.
    const banks = raw.map((_, i) => {
      const a = Math.max(0, i - 4);
      const b = Math.min(n, i + 4);
      let dh = raw[b].heading - raw[a].heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const rate = dh / Math.max(1e-3, (b - a) * this.spacing); // rad per metre
      return THREE.MathUtils.clamp(rate * 7, -0.4, 0.4);
    });
    const smooth = banks.map((_, i) => {
      let sum = 0;
      let c = 0;
      for (let j = i - 6; j <= i + 6; j++) {
        if (j >= 0 && j <= n) {
          sum += banks[j];
          c++;
        }
      }
      return sum / c;
    });

    // Pass 3: frames.
    for (let i = 0; i <= n; i++) {
      const { pos, tan } = raw[i];
      const side0 = new THREE.Vector3().crossVectors(tan, WORLD_UP).normalize();
      const up0 = new THREE.Vector3().crossVectors(side0, tan).normalize();
      const b = smooth[i];
      // Turning right (b>0) lowers the right edge → normal tilts toward the turn centre.
      const side = side0.clone().multiplyScalar(Math.cos(b)).addScaledVector(up0, -Math.sin(b));
      const up = up0.clone().multiplyScalar(Math.cos(b)).addScaledVector(side0, Math.sin(b));
      this.samples.push({ pos, tangent: tan, side, up, dist: i * this.spacing, bank: b });
    }

    this.floor = this.buildFloor();
    this.walls = this.buildWalls();
  }

  private buildFloor(): MeshData {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hw = this.halfWidth;
    this.samples.forEach((s, i) => {
      const l = s.pos.clone().addScaledVector(s.side, -hw);
      const r = s.pos.clone().addScaledVector(s.side, hw);
      positions.push(l.x, l.y, l.z, r.x, r.y, r.z);
      const v = s.dist / this.width;
      uvs.push(0, v, 1, v);
      if (i < this.samples.length - 1) {
        const a = 2 * i;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c); // winding → normal = +up
      }
    });
    return { positions, uvs, indices };
  }

  private buildWalls(): MeshData {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hw = this.halfWidth;
    const h = CFG.track.wallHeight;
    const t = CFG.track.wallThickness;
    let base = 0;
    for (const sign of [-1, 1]) {
      this.samples.forEach((s, i) => {
        const innerB = s.pos.clone().addScaledVector(s.side, sign * hw);
        const innerT = innerB.clone().addScaledVector(s.up, h);
        const outerT = innerT.clone().addScaledVector(s.side, sign * t);
        const outerB = innerB.clone().addScaledVector(s.side, sign * t);
        for (const p of [innerB, innerT, outerT, outerB]) positions.push(p.x, p.y, p.z);
        const v = s.dist / 4;
        uvs.push(0, v, 0.4, v, 0.6, v, 1, v);
        if (i < this.samples.length - 1) {
          const o = base + i * 4;
          const nx = o + 4;
          for (let k = 0; k < 3; k++) indices.push(o + k, nx + k, o + k + 1, o + k + 1, nx + k, nx + k + 1);
        }
      });
      base += this.samples.length * 4;
    }
    return { positions, uvs, indices };
  }

  /** Index of the sample closest to `pos`, searching around `hint`. */
  nearestIndex(pos: THREE.Vector3, hint: number, back = 12, ahead = 40): number {
    let best = hint;
    let bestD = Infinity;
    const lo = Math.max(0, hint - back);
    const hi = Math.min(this.samples.length - 1, hint + ahead);
    for (let i = lo; i <= hi; i++) {
      const d = this.samples[i].pos.distanceToSquared(pos);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  indexAt(dist: number): number {
    return THREE.MathUtils.clamp(Math.round(dist / this.spacing), 0, this.samples.length - 1);
  }

  sampleAt(dist: number): TrackSample {
    return this.samples[this.indexAt(dist)];
  }

  /** Rotation whose X/Y/Z axes are side/up/tangent at a sample. */
  frameQuat(s: TrackSample): THREE.Quaternion {
    const m = new THREE.Matrix4().makeBasis(s.side, s.up, s.tangent);
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }
}
