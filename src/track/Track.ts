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
 * Track = a banked 3D engineered deck (surface + walls + structural underside)
 * sampled every `spacing` metres along a Catmull-Rom spline.
 */
export class Track {
  readonly samples: TrackSample[] = [];
  readonly length: number;
  readonly width: number;
  readonly halfWidth: number;
  readonly spacing: number;
  readonly floor: MeshData;
  readonly walls: MeshData;
  readonly underside: MeshData;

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

    // Pass 2: aggressive rollercoaster bank angle from heading rate, then smoothed.
    const banks = raw.map((_, i) => {
      const a = Math.max(0, i - 4);
      const b = Math.min(n, i + 4);
      let dh = raw[b].heading - raw[a].heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const rate = dh / Math.max(1e-3, (b - a) * this.spacing);
      return THREE.MathUtils.clamp(rate * 9.5, -0.52, 0.52);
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
      const side = side0.clone().multiplyScalar(Math.cos(b)).addScaledVector(up0, -Math.sin(b));
      const up = up0.clone().multiplyScalar(Math.cos(b)).addScaledVector(side0, Math.sin(b));
      this.samples.push({ pos, tangent: tan, side, up, dist: i * this.spacing, bank: b });
    }

    this.floor = this.buildFloor();
    this.walls = this.buildWalls();
    this.underside = this.buildUnderside();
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
        indices.push(a, b, c, b, d, c);
      }
    });
    return { positions, uvs, indices };
  }

  /** Slice of floor/walls between sample index [startIdx, endIdx] for per-world PBR materials. */
  buildFloorSlice(startIdx: number, endIdx: number): MeshData {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hw = this.halfWidth;
    const count = endIdx - startIdx + 1;
    for (let k = 0; k < count; k++) {
      const s = this.samples[startIdx + k];
      const l = s.pos.clone().addScaledVector(s.side, -hw);
      const r = s.pos.clone().addScaledVector(s.side, hw);
      positions.push(l.x, l.y, l.z, r.x, r.y, r.z);
      const v = s.dist / this.width;
      uvs.push(0, v, 1, v);
      if (k < count - 1) {
        const a = 2 * k;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    return { positions, uvs, indices };
  }

  buildWallsSlice(startIdx: number, endIdx: number): MeshData {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hw = this.halfWidth;
    const h = CFG.track.wallHeight;
    const t = CFG.track.wallThickness;
    const count = endIdx - startIdx + 1;
    let base = 0;
    for (const sign of [-1, 1]) {
      for (let k = 0; k < count; k++) {
        const s = this.samples[startIdx + k];
        const innerB = s.pos.clone().addScaledVector(s.side, sign * hw);
        const innerT = innerB.clone().addScaledVector(s.up, h);
        const outerT = innerT.clone().addScaledVector(s.side, sign * t);
        const outerB = innerB.clone().addScaledVector(s.side, sign * t);
        for (const p of [innerB, innerT, outerT, outerB]) positions.push(p.x, p.y, p.z);
        const v = s.dist / 5;
        uvs.push(0, v, 0.35, v, 0.65, v, 1, v);
        if (k < count - 1) {
          const o = base + k * 4;
          const nx = o + 4;
          for (let j = 0; j < 3; j++) indices.push(o + j, nx + j, o + j + 1, o + j + 1, nx + j, nx + j + 1);
        }
      }
      base += count * 4;
    }
    return { positions, uvs, indices };
  }

  private buildWalls(): MeshData {
    return this.buildWallsSlice(0, this.samples.length - 1);
  }

  /** Heavy tapered 3D underside beam so the track has real architectural thickness. */
  private buildUnderside(): MeshData {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hwOuter = this.halfWidth + CFG.track.wallThickness;
    const hwBottom = this.halfWidth * 0.62;
    const depth = CFG.track.deckThickness;
    this.samples.forEach((s, i) => {
      const topL = s.pos.clone().addScaledVector(s.side, -hwOuter);
      const botL = s.pos.clone().addScaledVector(s.side, -hwBottom).addScaledVector(s.up, -depth);
      const botR = s.pos.clone().addScaledVector(s.side, hwBottom).addScaledVector(s.up, -depth);
      const topR = s.pos.clone().addScaledVector(s.side, hwOuter);
      for (const p of [topL, botL, botR, topR]) positions.push(p.x, p.y, p.z);
      const v = s.dist / 6;
      uvs.push(0, v, 0.3, v, 0.7, v, 1, v);
      if (i < this.samples.length - 1) {
        const o = i * 4;
        const nx = o + 4;
        for (let k = 0; k < 3; k++) {
          indices.push(o + k, nx + k, o + k + 1, o + k + 1, nx + k, nx + k + 1);
        }
      }
    });
    return { positions, uvs, indices };
  }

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

  frameQuat(s: TrackSample): THREE.Quaternion {
    const m = new THREE.Matrix4().makeBasis(s.side, s.up, s.tangent);
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }
}
