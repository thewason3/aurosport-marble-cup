/**
 * Data definitions for interactive track obstacles, gimmicks, and overhead signs.
 * Shared between Simulation (physics/gameplay) and SceneView (3D visuals).
 */

export interface BoostPadDef {
  id: number;
  dist: number;
  /** Lateral offset in [-0.75, 0.75] of halfWidth */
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
  speed: number; // rad/s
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
  ramps: RampDef[];
  cones: ConeDef[];
  signs: SignGateDef[];
}

/**
 * Generates hand-tuned obstacles and arcade gimmicks across all 4 football worlds.
 * Positions are expressed relative to each world's start distance.
 */
export function buildCourseFeatures(worldStarts: number[]): CourseFeatures {
  const boostPads: BoostPadDef[] = [];
  const bumpers: BumperDef[] = [];
  const spinners: SpinnerDef[] = [];
  const ramps: RampDef[] = [];
  const cones: ConeDef[] = [];
  const signs: SignGateDef[] = [];

  let padId = 0;
  let bumpId = 0;
  let spinId = 0;
  let rampId = 0;
  let coneId = 0;

  const w0 = worldStarts[0] ?? 0;
  const w1 = worldStarts[1] ?? 420;
  const w2 = worldStarts[2] ?? 840;
  const w3 = worldStarts[3] ?? 1260;

  // ---------------- WORLD 1: ESTADIO AURORA ----------------
  signs.push({ dist: w0 + 48, label: 'ESTADIO AURORA', color: '#22c55e' });
  boostPads.push(
    { id: padId++, dist: w0 + 55, lateral: 0, width: 3.4, length: 7, kick: 8.5, color: '#facc15' },
    { id: padId++, dist: w0 + 185, lateral: -0.35, width: 2.8, length: 6.5, kick: 8.5, color: '#facc15' },
    { id: padId++, dist: w0 + 185, lateral: 0.35, width: 2.8, length: 6.5, kick: 8.5, color: '#facc15' },
    { id: padId++, dist: w0 + 345, lateral: 0, width: 3.6, length: 7.5, kick: 9.5, color: '#38bdf8' },
  );

  // Training cone clusters (knockable!)
  for (const baseDist of [w0 + 92, w0 + 280]) {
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

  // Stadium slalom bumpers
  bumpers.push(
    { id: bumpId++, dist: w0 + 135, lateral: -0.4, radius: 0.9, height: 1.9, bounce: 9.5, style: 'stadium' },
    { id: bumpId++, dist: w0 + 148, lateral: 0.38, radius: 0.9, height: 1.9, bounce: 9.5, style: 'stadium' },
    { id: bumpId++, dist: w0 + 235, lateral: 0, radius: 1.1, height: 2.1, bounce: 10.5, style: 'stadium' },
    { id: bumpId++, dist: w0 + 315, lateral: -0.32, radius: 0.85, height: 1.9, bounce: 9.5, style: 'stadium' },
    { id: bumpId++, dist: w0 + 315, lateral: 0.32, radius: 0.85, height: 1.9, bounce: 9.5, style: 'stadium' },
  );

  // ---------------- WORLD 2: POTRERO DE BARRIO ----------------
  signs.push({ dist: w1 + 140, label: 'ZONA DE BARRERAS', color: '#f97316' });
  boostPads.push(
    { id: padId++, dist: w1 + 42, lateral: 0, width: 3.4, length: 7, kick: 9.0, color: '#f97316' },
    { id: padId++, dist: w1 + 220, lateral: 0.3, width: 3.0, length: 6.5, kick: 9.0, color: '#f97316' },
    { id: padId++, dist: w1 + 355, lateral: 0, width: 3.6, length: 7.5, kick: 9.5, color: '#38bdf8' },
  );

  // Rotating wooden crossbars (like Castle Siege / Playroom)
  spinners.push(
    { id: spinId++, dist: w1 + 115, lateral: 0, armLength: 4.3, speed: 2.1, phase: 0, color: '#ef4444' },
    { id: spinId++, dist: w1 + 165, lateral: -0.25, armLength: 3.2, speed: -2.4, phase: 1.2, color: '#f59e0b' },
    { id: spinId++, dist: w1 + 185, lateral: 0.25, armLength: 3.2, speed: 2.4, phase: 2.5, color: '#f59e0b' },
    { id: spinId++, dist: w1 + 295, lateral: 0, armLength: 4.4, speed: -2.5, phase: 0.7, color: '#ef4444' },
  );

  // Tire / barrel bumpers
  bumpers.push(
    { id: bumpId++, dist: w1 + 78, lateral: -0.35, radius: 0.95, height: 1.7, bounce: 11.0, style: 'tire' },
    { id: bumpId++, dist: w1 + 78, lateral: 0.35, radius: 0.95, height: 1.7, bounce: 11.0, style: 'tire' },
    { id: bumpId++, dist: w1 + 250, lateral: -0.42, radius: 0.9, height: 1.7, bounce: 10.5, style: 'tire' },
    { id: bumpId++, dist: w1 + 264, lateral: 0.42, radius: 0.9, height: 1.7, bounce: 10.5, style: 'tire' },
  );

  // ---------------- WORLD 3: ESTADIO ALPINO (NIEVE) ----------------
  signs.push(
    { dist: w2 + 88, label: 'GRAN SALTO', color: '#38bdf8' },
    { dist: w2 + 258, label: 'PISTA HELADA', color: '#22d3ee' },
  );

  // Big Air jump ramps + green chevron boost strips
  boostPads.push(
    { id: padId++, dist: w2 + 38, lateral: 0, width: 3.6, length: 7.5, kick: 9.5, color: '#4ade80' },
    { id: padId++, dist: w2 + 82, lateral: 0, width: 3.8, length: 6.5, kick: 8.0, color: '#4ade80' },
    { id: padId++, dist: w2 + 215, lateral: -0.35, width: 2.8, length: 7.0, kick: 9.5, color: '#4ade80' },
    { id: padId++, dist: w2 + 215, lateral: 0.35, width: 2.8, length: 7.0, kick: 9.5, color: '#4ade80' },
    { id: padId++, dist: w2 + 350, lateral: 0, width: 3.8, length: 7.5, kick: 10.0, color: '#fb923c' },
  );

  ramps.push(
    { id: rampId++, dist: w2 + 95, lateral: 0, width: 5.2, length: 7.5, height: 1.55, launchKick: 6.5, color: '#38bdf8' },
    { id: rampId++, dist: w2 + 295, lateral: 0, width: 4.8, length: 7.0, height: 1.4, launchKick: 6.0, color: '#22d3ee' },
  );

  bumpers.push(
    { id: bumpId++, dist: w2 + 150, lateral: -0.45, radius: 0.9, height: 2.2, bounce: 11.0, style: 'crystal' },
    { id: bumpId++, dist: w2 + 150, lateral: 0.45, radius: 0.9, height: 2.2, bounce: 11.0, style: 'crystal' },
    { id: bumpId++, dist: w2 + 168, lateral: 0, radius: 1.05, height: 2.3, bounce: 11.5, style: 'crystal' },
    { id: bumpId++, dist: w2 + 250, lateral: -0.3, radius: 0.85, height: 2.2, bounce: 10.5, style: 'crystal' },
    { id: bumpId++, dist: w2 + 266, lateral: 0.3, radius: 0.85, height: 2.2, bounce: 10.5, style: 'crystal' },
  );

  spinners.push(
    { id: spinId++, dist: w2 + 325, lateral: 0, armLength: 4.2, speed: 2.6, phase: 0.4, color: '#38bdf8' },
  );

  // ---------------- WORLD 4: ARENA VOLCÁNICA ----------------
  signs.push(
    { dist: w3 + 55, label: 'FINAL DE FUEGO', color: '#f97316' },
    { dist: w3 + 275, label: 'SPRINT COPA AURORA', color: '#facc15' },
  );

  boostPads.push(
    { id: padId++, dist: w3 + 42, lateral: 0, width: 3.8, length: 7.5, kick: 10.0, color: '#f97316' },
    { id: padId++, dist: w3 + 175, lateral: 0, width: 3.6, length: 7.0, kick: 10.0, color: '#fbbf24' },
    { id: padId++, dist: w3 + 288, lateral: -0.35, width: 3.0, length: 8.0, kick: 10.5, color: '#facc15' },
    { id: padId++, dist: w3 + 288, lateral: 0.35, width: 3.0, length: 8.0, kick: 10.5, color: '#facc15' },
  );

  // Volcanic pinball gauntlet
  bumpers.push(
    { id: bumpId++, dist: w3 + 95, lateral: -0.42, radius: 0.95, height: 2.3, bounce: 12.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 95, lateral: 0.42, radius: 0.95, height: 2.3, bounce: 12.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 112, lateral: 0, radius: 1.15, height: 2.4, bounce: 12.5, style: 'lava' },
    { id: bumpId++, dist: w3 + 129, lateral: -0.35, radius: 0.9, height: 2.3, bounce: 12.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 129, lateral: 0.35, radius: 0.9, height: 2.3, bounce: 12.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 235, lateral: -0.4, radius: 1.0, height: 2.3, bounce: 12.0, style: 'lava' },
    { id: bumpId++, dist: w3 + 250, lateral: 0.4, radius: 1.0, height: 2.3, bounce: 12.0, style: 'lava' },
  );

  spinners.push(
    { id: spinId++, dist: w3 + 195, lateral: 0, armLength: 4.5, speed: 3.0, phase: 0, color: '#f97316' },
    { id: spinId++, dist: w3 + 215, lateral: 0, armLength: 4.5, speed: -3.0, phase: 1.57, color: '#ef4444' },
  );

  ramps.push(
    { id: rampId++, dist: w3 + 318, lateral: 0, width: 5.5, length: 7.5, height: 1.45, launchKick: 6.5, color: '#facc15' },
  );

  return { boostPads, bumpers, spinners, ramps, cones, signs };
}
