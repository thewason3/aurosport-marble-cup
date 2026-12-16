/**
 * Global tuning values. Everything gameplay-related lives here so it can be
 * tweaked in one place after playtesting.
 */
export const CFG = {
  fixedDt: 1 / 60,
  gravity: -20,
  racers: 30,
  seed: 1337,
  countdown: 3,
  /** Seconds the race keeps running after the player finishes. */
  finishGrace: 10,

  elimination: {
    enabled: true,
    /** Seconds before the first cut so the pack spreads out. */
    firstCut: 6,
    /** Seconds between cuts. */
    interval: 5,
    /** Bottom N alive racers eliminated each cut. */
    cutCount: 3,
  },

  marble: {
    radius: 0.5,
    friction: 1.0,
    restitution: 0.35,
    linearDamping: 0.08,
    angularDamping: 0.4,
  },

  track: {
    width: 10,
    wallHeight: 2.6,
    wallThickness: 0.5,
    spacing: 1, // metres between samples
    friction: 0.8,
    restitution: 0.15,
  },

  drive: {
    accel: 16, // m/s² of push while grounded
    maxSpeed: 24, // no more push above this forward speed
    airControl: 0.35,
  },
  /** Above this speed extra drag kicks in (keeps marbles on the track). */
  speedCap: { soft: 27, drag: 3 },
  /** Linear damping applied after crossing the finish line. */
  finishDamping: 1.6,
  jump: { velocity: 7 },
  boost: { velocity: 10, cooldown: 4 },

  bot: {
    lookahead: 10, // samples ahead to aim at
    skillMin: 0.86,
    skillMax: 1.02,
  },

  /** No progress of at least `minGain` metres in `seconds` → auto respawn. */
  stuck: { seconds: 5, minGain: 2 },
  /** Falling this far below the track surface triggers a respawn. */
  fallDepth: 8,
};
