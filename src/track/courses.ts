import type { Segment } from './Track';

export interface WorldTheme {
  floorColor: string;
  wallColor: string;
  skyTop: string;
  skyHorizon: string;
  skyBottom: string;
  sunColor: string;
  fogColor: string;
  accentColor: string;
  ambientGround: string;
  dragScale: number;
  roughness: number;
}

/** A themed section of the course. Worlds are chained; a portal sits at each boundary. */
export interface WorldDef {
  id: 'estadio' | 'potrero' | 'alpino' | 'volcan';
  name: string;
  subtitle: string;
  theme: WorldTheme;
  segments: Segment[];
}

/**
 * 4 dramatic, high-verticality interconnected worlds (~1,720 m total).
 * Features steep roller-coaster plunges, banked sweepers, and rapid elevation drops.
 */
export const WORLDS: WorldDef[] = [
  {
    id: 'estadio',
    name: 'Estadio Aurora',
    subtitle: 'Césped profesional · Reflectores',
    theme: {
      floorColor: '#258a3e',
      wallColor: '#1e3a5f',
      skyTop: '#0f2547',
      skyHorizon: '#4a8ec2',
      skyBottom: '#1c324a',
      sunColor: '#ffd89b',
      fogColor: '#3a6f9e',
      accentColor: '#facc15',
      ambientGround: '#1a3822',
      dragScale: 1.0,
      roughness: 0.72,
    },
    segments: [
      { len: 30 }, // start grid
      { len: 55, drop: 7 },
      { len: 55, turn: 68, drop: 8 }, // banked right sweeper
      { len: 45, drop: 11 }, // steep stadium plunge
      { len: 65, turn: -95, drop: 9 },
      { len: 45, drop: 12 }, // second fast drop
      { len: 70, turn: 78, drop: 8 },
      { len: 60, drop: 6 },
    ],
  },
  {
    id: 'potrero',
    name: 'Potrero de Barrio',
    subtitle: 'Atardecer dorado · Péndulos y barreras',
    theme: {
      floorColor: '#b8683c',
      wallColor: '#7c2d12',
      skyTop: '#2c1638',
      skyHorizon: '#e87a42',
      skyBottom: '#4a2018',
      sunColor: '#ffae52',
      fogColor: '#b85d3c',
      accentColor: '#fb923c',
      ambientGround: '#4a2414',
      dragScale: 1.0,
      roughness: 0.82,
    },
    segments: [
      { len: 45, drop: 6 }, // portal entry
      { len: 60, turn: -72, drop: 9 },
      { len: 40, turn: 58, drop: 6 }, // fast chicane
      { len: 40, turn: -58, drop: 6 },
      { len: 65, drop: 14 }, // dramatic canyon drop
      { len: 75, turn: 88, drop: 9 },
      { len: 55, turn: -48, drop: 7 },
      { len: 50, drop: 6 },
    ],
  },
  {
    id: 'alpino',
    name: 'Estadio Alpino',
    subtitle: 'Glaciar reflectante · Gran salto',
    theme: {
      floorColor: '#9ad0eb',
      wallColor: '#254e6b',
      skyTop: '#0d3159',
      skyHorizon: '#a8d8f0',
      skyBottom: '#2d4e66',
      sunColor: '#eef8ff',
      fogColor: '#86bedb',
      accentColor: '#22d3ee',
      ambientGround: '#32546e',
      dragScale: 0.65,
      roughness: 0.2,
    },
    segments: [
      { len: 45, drop: 6 },
      { len: 70, drop: 14 }, // big air plunge
      { len: 60, turn: 76, drop: 9 },
      { len: 60, turn: -86, drop: 9 },
      { len: 60, drop: 13 },
      { len: 70, turn: 68, drop: 8 },
      { len: 60, drop: 7 },
    ],
  },
  {
    id: 'volcan',
    name: 'Arena Volcánica',
    subtitle: 'Caldera de magma · Copa Aurora',
    theme: {
      floorColor: '#262124',
      wallColor: '#4a1d14',
      skyTop: '#0e070c',
      skyHorizon: '#8a2314',
      skyBottom: '#260908',
      sunColor: '#ff5e1a',
      fogColor: '#451412',
      accentColor: '#f97316',
      ambientGround: '#3b1109',
      dragScale: 1.0,
      roughness: 0.62,
    },
    segments: [
      { len: 45, drop: 7 },
      { len: 70, drop: 14 }, // fiery descent into pinball gauntlet
      { len: 60, turn: -76, drop: 9 },
      { len: 65, drop: 12 }, // twin spinners + pendulums
      { len: 70, turn: 72, drop: 9 },
      { len: 75, drop: 9 }, // final turbo sprint
      { len: 50 }, // finish arena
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

export const START_GATE_DIST = 22;
