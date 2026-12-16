/**
 * Global tuning values. Everything gameplay-related lives here so it can be
 * tweaked in one place after playtesting.
 */
export type GameMode = 'elimination' | 'classic';

export interface MarbleSkin {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  pattern: 'football' | 'swirl' | 'stripes' | 'gold' | 'neon' | 'ice';
}

export const PLAYER_SKINS: MarbleSkin[] = [
  { id: 'aurora', name: 'Aurora #10', primary: '#ff5a1f', secondary: '#fff7ed', pattern: 'swirl' },
  { id: 'classic', name: 'Balón Clásico', primary: '#111827', secondary: '#ffffff', pattern: 'football' },
  { id: 'albiceleste', name: 'Albiceleste', primary: '#38bdf8', secondary: '#ffffff', pattern: 'stripes' },
  { id: 'canarinha', name: 'Canarinha', primary: '#facc15', secondary: '#16a34a', pattern: 'swirl' },
  { id: 'oro', name: 'Balón de Oro', primary: '#f59e0b', secondary: '#fef08a', pattern: 'gold' },
  { id: 'cyber', name: 'Neón Pulse', primary: '#a855f7', secondary: '#22d3ee', pattern: 'neon' },
];

export const CFG = {
  fixedDt: 1 / 60,
  gravity: -22,
  racers: 36,
  seed: 1337,
  countdown: 3,
  /** Seconds the race keeps running after the player finishes. */
  finishGrace: 10,

  elimination: {
    enabled: true,
    /** Seconds before the first cut so the pack spreads out. */
    firstCut: 7,
    /** Seconds between cuts (matches Lost Marbles 2: bottom 3 every 5s!). */
    interval: 5,
    /** Bottom N alive racers eliminated each cut. */
    cutCount: 3,
  },

  marble: {
    radius: 0.5,
    friction: 1.0,
    restitution: 0.38,
    linearDamping: 0.07,
    angularDamping: 0.35,
  },

  track: {
    width: 11,
    wallHeight: 2.8,
    wallThickness: 0.55,
    spacing: 1, // metres between samples
    friction: 0.8,
    restitution: 0.18,
  },

  drive: {
    accel: 18, // m/s² of push while grounded
    maxSpeed: 26, // no more push above this forward speed
    airControl: 0.38,
  },
  /** Above this speed extra drag kicks in (keeps marbles on the track). */
  speedCap: { soft: 31, drag: 2.6 },
  /** Linear damping applied after crossing the finish line. */
  finishDamping: 1.6,
  jump: { velocity: 7.8 },
  boost: { velocity: 11, cooldown: 3.8 },

  bot: {
    lookahead: 10, // samples ahead to aim at
    skillMin: 0.87,
    skillMax: 1.03,
  },

  /** No progress of at least `minGain` metres in `seconds` → auto respawn. */
  stuck: { seconds: 4.5, minGain: 2 },
  /** Falling this far below the track surface triggers a respawn. */
  fallDepth: 8,
};
