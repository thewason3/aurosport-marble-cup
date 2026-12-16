/**
 * Headless validation: runs a full elimination race with every marble driven by the bot AI
 * and reports survival times, respawns and track sanity. `npm run sim`
 */
import { Simulation } from '../src/core/Simulation';

const seeds = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const runSeeds = seeds.length ? seeds : [1, 2];

for (const seed of runSeeds) {
  const sim = await Simulation.create({ playerControlled: false, seed });
  const t = sim.track;

  let overlaps = 0;
  for (let i = 0; i < t.samples.length; i += 4) {
    for (let j = i + 40; j < t.samples.length; j += 4) {
      const a = t.samples[i].pos;
      const b = t.samples[j].pos;
      const dxz = Math.hypot(a.x - b.x, a.z - b.z);
      if (dxz < t.width + 2 && Math.abs(a.y - b.y) < 6) overlaps++;
    }
  }

  const maxSteps = 60 * 180;
  let steps = 0;
  let maxSpeed = 0;
  while (sim.state !== 'finished' && steps < maxSteps) {
    sim.step(null);
    for (const m of sim.marbles) {
      if (!m.eliminated) maxSpeed = Math.max(maxSpeed, m.vel.length());
    }
    steps++;
  }
  const st = sim.standings();
  const alive = st.filter((m) => !m.eliminated);
  const respawns = sim.marbles.reduce((a, m) => a + m.respawns, 0);
  console.log(`\n=== seed ${seed} | track ${t.length.toFixed(0)} m | overlaps ${overlaps} ===`);
  console.log(
    `state=${sim.state} raceTime=${sim.raceTime.toFixed(1)}s alive=${alive.length}/${st.length} respawns=${respawns} maxSpeed=${maxSpeed.toFixed(1)} m/s`,
  );
  st.slice(0, 5).forEach((m, i) => {
    const tag = m.eliminated
      ? `OUT@${m.eliminatedAt.toFixed(1)}s`
      : m.finished
        ? `FIN@${m.finishTime.toFixed(2)}s`
        : `ALIVE(${m.progress.toFixed(0)}m)`;
    console.log(`  ${i + 1}. ${m.name.padEnd(14)} ${tag} resp=${m.respawns}`);
  });
  sim.dispose();
}
