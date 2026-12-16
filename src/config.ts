/**
 * Global tuning values. Tuned for weighty, high-momentum marble physics
 * inspired by Marble It Up! Ultra and Lost Marbles 2.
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
  { id: 'aurora', name: 'Aurora #10', primary: '#ff5a1f', secondary: '#0ea5e9', pattern: 'swirl' },
  { id: 'classic', name: 'Balón Clásico', primary: '#111827', secondary: '#ffffff', pattern: 'football' },
  { id: 'albiceleste', name: 'Albiceleste', primary: '#38bdf8', secondary: '#ffffff', pattern: 'stripes' },
  { id: 'canarinha', name: 'Canarinha', primary: '#facc15', secondary: '#16a34a', pattern: 'swirl' },
  { id: 'oro', name: 'Balón de Oro', primary: '#f59e0b', secondary: '#fef08a', pattern: 'gold' },
  { id: 'cyber', name: 'Neón Pulse', primary: '#a855f7', secondary: '#22d3ee', pattern: 'neon' },
];

export const CFG = {
  fixedDt: 1 / 60,
  /** Heavy gravity for crisp, grounded roller-coaster momentum */
  gravity: -32,
  racers: 36,
  seed: 1337,
  countdown: 3,
  finishGrace: 10,

  elimination: {
    enabled: true,
    firstCut: 7,
    interval: 5,
    cutCount: 3,
  },

  marble: {
    radius: 0.52,
    friction: 1.15,
    restitution: 0.42,
    linearDamping: 0.04,
    angularDamping: 0.25,
  },

  track: {
    width: 11.5,
    wallHeight: 2.9,
    wallThickness: 0.65,
    deckThickness: 1.35,
    spacing: 1,
    friction: 0.85,
    restitution: 0.22,
  },

  drive: {
    accel: 25, // punchy acceleration
    maxSpeed: 31, // active drive cap; gravity + boosts push way higher
    airControl: 0.44,
    coyoteTime: 0.14,
  },
  /** High soft speed cap so steep plunges & boosts feel blistering fast (150+ km/h) */
  speedCap: { soft: 42, drag: 1.9 },
  finishDamping: 1.6,
  jump: { velocity: 10.2 },
  boost: { velocity: 14.5, cooldown: 3.5 },

  bot: {
    lookahead: 11,
    skillMin: 0.88,
    skillMax: 1.04,
  },

  stuck: { seconds: 4.5, minGain: 2 },
  fallDepth: 10,
};
