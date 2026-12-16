/**
 * Data definitions for interactive track obstacles, gimmicks, pendulums, pistons, and signs.
 * Shared between Simulation (physics/gameplay) and SceneView (3D visuals).
 */

export interface BoostPadDef {
  id: number;
  dist: number;
  lateral: number;
  width: number;
  length: number;
  kick: number;
  color: string;
}

export interface BumperDef {
  id: number;
  dist: number;
  lateral: number;
  radius: number;
  height: number;
  bounce: number;
  style: 'stadium' | 'tire' | 'crystal' | 'lava';
}

export interface SpinnerDef {
  id: number;
  dist: number;
  lateral: number;
  armLength: number;
  speed: number;
  phase: number;
  color: string;
}

export interface PendulumDef {
  id: number;
  dist: number;
  pivotHeight: number;
  armLength: number;
  bobRadius: number;
  maxAngle: number; // radians
  speed: number; // rad/s
  phase: number;
  color: string;
}

export interface PistonDef {
  id: number;
  dist: number;
  /** -1 = left wall, +1 = right wall */
  side: -1 | 1;
  reach: number;
  speed: number;
  phase: number;
  color: string;
}

export interface RampDef {
  id: number;
  dist: number;
  lateral: number;
  width: number;
  length: number;
  height: number;
  launchKick: number;
  color: string;
}

export interface ConeDef {
  id: number;
  dist: number;
  lateral: number;
  color: string;
}

export interface SignGateDef {
  dist: number;
  label: string;
  color: string;
}

export interface CourseFeatures {
  boostPads: BoostPadDef[];
  bumpers: BumperDef[];
  spinners: SpinnerDef[];
  pendulums: PendulumDef[];
  pistons: PistonDef[];
  ramps: RampDef[];
  cones: ConeDef[];
  signs: SignGateDef[];
}

export function buildCourseFeatures(worldStarts: number[]): CourseFeatures {
  const boostPads: BoostPadDef[] = [];
  const bumpers: BumperDef[] = [];
  const spinners: SpinnerDef[] = [];
  const pendulums: PendulumDef[] = [];
  const pistons: PistonDef[] = [];
  const ramps: RampDef[] = [];
  const cones: ConeDef[] = [];
  const signs: SignGateDef[] = [];

  let padId = 0;
  let bumpId = 0;
  let spinId = 0;
  let pendId = 0;
  let pistId = 0;
  let rampId = 0;
  let coneId = 0;

  const w0 = worldStarts[0] ?? 0;
  const w1 = worldStarts[1] ?? 425;
  const w2 = worldStarts[2] ?? 855;
  const w3 = worldStarts[3] ?? 1280;

  // ---------------- WORLD 1: ESTADIO AURORA ----------------
  signs.push({ dist: w0 + 48, label: 'ESTADIO AURORA', color: '#22c55e' });
  boostPads.push(
    { id: padId++, dist: w0 + 56, lateral: 0, width: 3.6, length: 7.5, kick: 11.5, color: '#facc15' },
    { id: padId++, dist: w0 + 190, lateral: -0.36, width: 3.0, length: 7.0, kick: 11.5, color: '#facc15' },
    { id: padId++, dist: w0 + 190, lateral: 0.36, width: 3.0, length: 7.0, kick: 11.5, color: '#facc15' },
    { id: padId++, dist: w0 + 360, lateral: 0, width: 3.8, length: 8.0, kick: 12.5, color: '#38bdf8' },
  );

  // Knockable training cone clusters
  for (const baseDist of [w0 + 92, w0 + 290]) {
    const offsets = [
      [-0.45, 0],
      [0, 0],
      [0.45, 0],
      [-0.22, 2.2],
      [0.22, 2.2],
    ];
    for (const [lat, dz] of offsets) {
      cones.push({ id: coneId++, dist: baseDist + dz, lateral: lat, color: '#f97316' });
    }
  }

  bumpers.push(
    { id: bumpId++, dist: w0 + 138, lateral: -0.4, radius: 0.95, height: 2.0, bounce: 13.0, style: 'stadium' },
    { id: bumpId++, dist: w0 + 152, lateral: 0.38, radius: 0.95, height: 2.0, bounce: 13.0, style: 'stadium' },
    { id: bumpId++, dist: w0 + 245, lateral: 0, radius: 1.15, height: 2.2, bounce: 14.0, style: 'stadium' },
  );

  // First swinging pendulum hammer in Stadium!
  pendulums.push({
    id: pendId++,
    dist: w0 + 325,
    pivotHeight: 7.2,
    armLength: 5.9,
    bobRadius: 1.05,
    maxAngle: 0.72,
    speed: 2.1,
    phase: 0,
    color: '#facc15',
  });

  // ---------------- WORLD 2: POTRERO DE BARRIO ----------------
  signs.push({ dist: w1 + 135, label: 'ZONA DE IMPACTO', color: '#f97316' });
  boostPads.push(
    { id: padId++, dist: w1 + 42, lateral: 0, width: 3.6, length: 7.5, kick: 12.0, color: '#f97316' },
    { id: padId++, dist: w1 + 230, lateral: 0.3, width: 3.2, length: 7.0, kick: 12.0, color: '#f97316' },
    { id: padId++, dist: w1 + 370, lateral: 0, width: 3.8, length: 8.0, kick: 12.5, color: '#38bdf8' },
  );

  spinners.push(
    { id: spinId++, dist: w1 + 115, lateral: 0, armLength: 4.5, speed: 2.2, phase: 0, color: '#ef4444' },
    { id: spinId++, dist: w1 + 175, lateral: -0.26, armLength: 3.3, speed: -2.5, phase: 1.2, color: '#f59e0b' },
    { id: spinId++, dist: w1 + 195, lateral: 0.26, armLength: 3.3, speed: 2.5, phase: 2.5, color: '#f59e0b' },
  );

  // Hydraulic wall pistons
  pistons.push(
    { id: pistId++, dist: w1 + 275, side: -1, reach: 3.4, speed: 2.6, phase: 0, color: '#fb923c' },
    { id: pistId++, dist: w1 + 292, side: 1, reach: 3.4, speed: 2.6, phase: 2.8, color: '#fb923c' },
  );

  pendulums.push({
    id: pendId++,
    dist: w1 + 335,
    pivotHeight: 7.2,
    armLength: 5.9,
    bobRadius: 1.1,
    maxAngle: 0.78,
    speed: 2.4,
    phase: 1.4,
    color: '#ef4444',
  });

  bumpers.push(
    { id: bumpId++, dist: w1 + 78, lateral: -0.35, radius: 0.95, height: 1.8, bounce: 13.5, style: 'tire' },
    { id: bumpId++, dist: w1 + 78, lateral: 0.35, radius: 0.95, height: 1.8, bounce: 13.5, style: 'tire' },
  );

  // ---------------- WORLD 3: ESTADIO ALPINO ----------------
  signs.push(
    { dist: w2 + 86, label: 'GRAN SALTO', color: '#38bdf8' },
    { dist: w2 + 265, label: 'GLACIAR EXTREMO', color: '#22d3ee' },
  );

  boostPads.push(
    { id: padId++, dist: w2 + 38, lateral: 0, width: 3.8, length: 8.0, kick: 12.5, color: '#4ade80' },
    { id: padId++, dist: w2 + 80, lateral: 0, width: 4.0, length: 7.0, kick: 11.0, color: '#4ade80' },
    { id: padId++, dist: w2 + 220, lateral: -0.35, width: 3.0, length: 7.5, kick: 12.5, color: '#4ade80' },
    { id: padId++, dist: w2 + 220, lateral: 0.35, width: 3.0, length: 7.5, kick: 12.5, color: '#4ade80' },
    { id: padId++, dist: w2 + 370, lateral: 0, width: 4.0, length: 8.0, kick: 13.0, color: '#fb923c' },
  );

  ramps.push(
    { id: rampId++, dist: w2 + 95, lateral: 0, width: 5.6, length: 8.0, height: 1.75, launchKick: 9.0, color: '#38bdf8' },
    { id: rampId++, dist: w2 + 305, lateral: 0, width: 5.2, length: 7.5, height: 1.6, launchKick: 8.5, color: '#22d3ee' },
  );

  bumpers.push(
    { id: bumpId++, dist: w2 + 155, lateral: -0.44, radius: 0.95, height: 2.3, bounce: 14.0, style: 'crystal' },
    { id: bumpId++, dist: w2 + 155, lateral: 0.44, radius: 0.95, height: 2.3, bounce: 14.0, style: 'crystal' },
    { id: bumpId++, dist: w2 + 173, lateral: 0, radius: 1.1, height: 2.4, bounce: 14.5, style: 'crystal' },
  );

  pistons.push(
    { id: pistId++, dist: w2 + 252, side: -1, reach: 3.3, speed: 2.8, phase: 0.5, color: '#38bdf8' },
    { id: pistId++, dist: w2 + 268, side: 1, reach: 3.3, speed: 2.8, phase: 3.5, color: '#38bdf8' },
  );

  spinners.push({ id: spinId++, dist: w2 + 340, lateral: 0, armLength: 4.5, speed: 2.7, phase: 0.4, color: '#38bdf8' });

  // ---------------- WORLD 4: ARENA VOLCÁNICA ----------------
  signs.push(
    { dist: w3 + 55, label: 'FINAL DE FUEGO', color: '#f97316' },
    { dist: w3 + 295, label: 'SPRINT COPA AURORA', color: '#facc15' },
  );

  boostPads.push(
    { id: padId++, dist: w3 + 42, lateral: 0, width: 4.0, length: 8.0, kick: 13.0, color: '#f97316' },
    { id: padId++, dist: w3 + 185, lateral: 0, width: 3.8, length: 7.5, kick: 13.0, color: '#fbbf24' },
    { id: padId++, dist: w3 + 308, lateral: -0.35, width: 3.2, length: 8.5, kick: 14.0, color: '#facc15' },
    { id: padId++, dist: w3 + 308, lateral: 0.35, width: 3.2, length: 8.5, kick: 14.0, color: '#facc15' },
  );

  bumpers.push(
    { id: bumpId++, dist: w3 + 98, lateral: -0.42, radius: 1.0, height: 2.4, bounce: 15.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 98, lateral: 0.42, radius: 1.0, height: 2.4, bounce: 15.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 116, lateral: 0, radius: 1.2, height: 2.5, bounce: 15.5, style: 'lava' },
    { id: bumpId++, dist: w3 + 134, lateral: -0.36, radius: 0.95, height: 2.4, bounce: 15.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 134, lateral: 0.36, radius: 0.95, height: 2.4, bounce: 15.0, style: 'lava' },
  );

  pendulums.push(
    {
      id: pendId++,
      dist: w3 + 215,
      pivotHeight: 7.4,
      armLength: 6.1,
      bobRadius: 1.15,
      maxAngle: 0.82,
      speed: 2.8,
      phase: 0,
      color: '#f97316',
    },
    {
      id: pendId++,
      dist: w3 + 238,
      pivotHeight: 7.4,
      armLength: 6.1,
      bobRadius: 1.15,
      maxAngle: 0.82,
      speed: 2.8,
      phase: Math.PI,
      color: '#ef4444',
    },
  );

  spinners.push(
    { id: spinId++, dist: w3 + 268, lateral: 0, armLength: 4.8, speed: 3.1, phase: 0, color: '#f97316' },
  );

  ramps.push({
    id: rampId++,
    dist: w3 + 338,
    lateral: 0,
    width: 5.8,
    length: 8.0,
    height: 1.6,
    launchKick: 9.0,
    color: '#facc15',
  });

  return { boostPads, bumpers, spinners, pendulums, pistons, ramps, cones, signs };
}
