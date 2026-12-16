import * as THREE from 'three';
import './style.css';
import { CFG } from './config';
import { Simulation } from './core/Simulation';
import { Input } from './core/Input';
import { ChaseCamera, trackTangentAt } from './camera/ChaseCamera';
import { SceneView } from './view/SceneView';
import { Hud } from './ui/Hud';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const input = new Input(canvas);
const chase = new ChaseCamera(window.innerWidth / window.innerHeight);

let sim: Simulation | null = null;
let view: SceneView | null = null;
let hud: Hud | null = null;
let accum = 0;
let lastTs = performance.now();
let runSeed = CFG.seed;

const _focus = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

async function startRace(seed: number) {
  if (sim) sim.dispose();
  if (view) view.dispose();

  sim = await Simulation.create({ playerControlled: true, seed });
  view = new SceneView(canvas, sim);
  hud = new Hud(sim);
  accum = 0;
  lastTs = performance.now();

  const p = sim.player;
  chase.reset(p.pos, trackTangentAt(sim.track, p.trackIdx));
}

window.addEventListener('resize', () => {
  chase.resize(window.innerWidth / window.innerHeight);
  view?.resize();
});

document.getElementById('btn-cam')!.addEventListener('click', () => chase.toggleMode());
document.getElementById('btn-restart')!.addEventListener('click', () => {
  runSeed++;
  void startRace(runSeed);
});
document.getElementById('btn-play-again')!.addEventListener('click', () => {
  runSeed++;
  void startRace(runSeed);
});

function loop(now: number) {
  requestAnimationFrame(loop);
  if (!sim || !view || !hud) return;

  const frameDt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  accum += frameDt;

  if (input.consumeCamToggle()) chase.toggleMode();

  while (accum >= CFG.fixedDt) {
    const axes = input.axes();
    sim.step({
      forward: axes.forward,
      right: axes.right,
      jump: input.consumeJump(),
      boost: input.consumeBoost(),
      respawn: input.consumeRespawn(),
      camForward: chase.forward(_camFwd),
    });
    accum -= CFG.fixedDt;
  }

  const alpha = accum / CFG.fixedDt;
  const target = sim.player.eliminated ? sim.standings()[0] : sim.player;
  _focus.lerpVectors(target.prevPos, target.pos, alpha);
  const { dx, dy } = input.consumeDrag();
  chase.update(_focus, trackTangentAt(sim.track, target.trackIdx), dx, dy, frameDt);

  view.render(chase.camera, _focus, alpha, sim.clock);
  hud.update(frameDt);
}

void startRace(runSeed).then(() => requestAnimationFrame(loop));
