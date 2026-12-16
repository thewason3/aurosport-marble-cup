import type { Segment } from './Track';

export interface WorldTheme {
  floorColor: string;
  wallColor: string;
  skyColor: string;
  fogColor: string;
  accentColor: string;
  portalColor: string;
  ambientGround: string;
  /** Extra slippery feel for ice world, etc. */
  dragScale: number;
}

/** A themed section of the course. Worlds are chained; a portal sits at each boundary. */
export interface WorldDef {
  id: string;
  name: string;
  subtitle: string;
  theme: WorldTheme;
  segments: Segment[];
}

/**
 * 4 interconnected football worlds (~1,640 m total).
 * Carefully curved to keep zero self-overlaps while providing dramatic downhill flow.
 */
export const WORLDS: WorldDef[] = [
  {
    id: 'estadio',
    name: 'Estadio Aurora',
    subtitle: 'Césped profesional · Reflectores',
    theme: {
      floorColor: '#29a34a',
      wallColor: '#1e4b85',
      skyColor: '#6ec4e8',
      fogColor: '#8ad4f0',
      accentColor: '#facc15',
      portalColor: '#38bdf8',
      ambientGround: '#1e3f28',
      dragScale: 1.0,
    },
    segments: [
      { len: 30 }, // start grid (flat)
      { len: 55, drop: 4 },
      { len: 50, turn: 65, drop: 4 },
      { len: 45, drop: 5 },
      { len: 60, turn: -95, drop: 6 },
      { len: 35, drop: 7 }, // fast plunge
      { len: 65, turn: 75, drop: 5 },
      { len: 60, drop: 4 },
    ],
  },
  {
    id: 'potrero',
    name: 'Potrero de Barrio',
    subtitle: 'Arcilla dorada · Barreras giratorias',
    theme: {
      floorColor: '#c97846',
      wallColor: '#9a3412',
      skyColor: '#f0a870',
      fogColor: '#f2b886',
      accentColor: '#fb923c',
      portalColor: '#38bdf8',
      ambientGround: '#5c3018',
      dragScale: 1.0,
    },
    segments: [
      { len: 45, drop: 3 }, // portal entry
      { len: 55, turn: -70, drop: 5 },
      { len: 40, turn: 55, drop: 3 }, // chicane
      { len: 40, turn: -55, drop: 3 },
      { len: 60, drop: 7 },
      { len: 70, turn: 85, drop: 6 },
      { len: 50, turn: -45, drop: 4 },
      { len: 50, drop: 4 },
    ],
  },
  {
    id: 'alpino',
    name: 'Estadio Alpino',
    subtitle: 'Cancha helada · Gran salto',
    theme: {
      floorColor: '#a9dcf4',
      wallColor: '#2c5f7c',
      skyColor: '#cde9f8',
      fogColor: '#dff2fc',
      accentColor: '#22d3ee',
      portalColor: '#fb923c',
      ambientGround: '#4a708a',
      dragScale: 0.72,
    },
    segments: [
      { len: 45, drop: 3 }, // portal entry
      { len: 65, drop: 7 }, // ramp approach & landing
      { len: 55, turn: 75, drop: 5 },
      { len: 55, turn: -85, drop: 5 },
      { len: 55, drop: 7 },
      { len: 65, turn: 65, drop: 5 },
      { len: 60, drop: 4 },
    ],
  },
  {
    id: 'volcan',
    name: 'Arena Volcánica',
    subtitle: 'Final de fuego · Copa Aurora',
    theme: {
      floorColor: '#342c30',
      wallColor: '#7c2d12',
      skyColor: '#2a1218',
      fogColor: '#451a1c',
      accentColor: '#f97316',
      portalColor: '#facc15',
      ambientGround: '#3d150c',
      dragScale: 1.0,
    },
    segments: [
      { len: 45, drop: 4 }, // portal entry
      { len: 65, drop: 7 }, // pinball gauntlet
      { len: 55, turn: -75, drop: 5 },
      { len: 60, drop: 7 }, // twin spinners
      { len: 65, turn: 70, drop: 5 },
      { len: 70, drop: 5 }, // final sprint + jump
      { len: 45 }, // finish run-out (flat)
    ],
  },
];

export const COURSE: Segment[] = WORLDS.flatMap((w) => w.segments);

/** Approximate start distance of each world along the track. */
export const WORLD_STARTS: number[] = WORLDS.reduce<number[]>((acc, _w, i) => {
  if (i === 0) return [0];
  const prev = WORLDS[i - 1].segments.reduce((a, s) => a + s.len, 0);
  return [...acc, acc[i - 1] + prev];
}, []);

/** Distance from the start where the starting gate sits. */
export const START_GATE_DIST = 22;
