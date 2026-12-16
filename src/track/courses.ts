import type { Segment } from './Track';

/** A themed section of the course. Worlds are chained; a portal sits at each boundary. */
export interface WorldDef {
  id: string;
  name: string;
  segments: Segment[];
}

/**
 * Two football worlds for v1. Geometry only for now (gray-box); themes are
 * applied in the art phase.
 */
export const WORLDS: WorldDef[] = [
  {
    id: 'estadio',
    name: 'Estadio Aurora',
    segments: [
      { len: 30 }, // start area (flat)
      { len: 60, drop: 4 },
      { len: 50, turn: 70, drop: 4 },
      { len: 40, drop: 5 },
      { len: 60, turn: -110, drop: 6 },
      { len: 30, drop: 8 }, // steep drop
      { len: 70, turn: 90, drop: 4 },
      { len: 50, turn: -60, drop: 4 },
      { len: 40, drop: 2 },
      { len: 70, turn: 180, drop: 6 }, // hairpin
      { len: 50, drop: 4 },
    ],
  },
  {
    id: 'potrero',
    name: 'Potrero de Barrio',
    segments: [
      { len: 40, drop: 2 }, // portal zone
      { len: 50, turn: -90, drop: 4 },
      { len: 30, turn: 60, drop: 2 }, // chicane
      { len: 30, turn: -60, drop: 2 },
      { len: 60, drop: 7 },
      { len: 90, turn: 200, drop: 7 }, // long sweeping turn
      { len: 40, drop: 3 },
      { len: 50, turn: -80, drop: 4 },
      { len: 60, turn: 80, drop: 5 },
      { len: 50, drop: 3 },
      { len: 40 }, // run-out (flat)
    ],
  },
];

export const COURSE: Segment[] = WORLDS.flatMap((w) => w.segments);

/** Approximate start distance of each world along the track. */
export const WORLD_STARTS: number[] = WORLDS.reduce<number[]>((acc, w, i) => {
  if (i === 0) return [0];
  const prev = WORLDS[i - 1].segments.reduce((a, s) => a + s.len, 0);
  return [...acc, acc[i - 1] + prev];
}, []);

/** Distance from the start where the starting gate sits. */
export const START_GATE_DIST = 22;
