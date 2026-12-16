import * as THREE from 'three';
import './style.css';
import { CFG, PLAYER_SKINS, type GameMode, type MarbleSkin } from './config';
import { Simulation } from './core/Simulation';
import { Input } from './core/Input';
import { ChaseCamera, trackTangentAt } from './camera/ChaseCamera';
import { SceneView } from './view/SceneView';
import { Hud } from './ui/Hud';
import { SoundEngine } from './audio/SoundEngine';
import { WORLDS } from './track/courses';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const input = new Input(canvas);
const chase = new ChaseCamera(window.innerWidth / window.innerHeight);
const sfx = new SoundEngine();

const lobbyEl = document.getElementById('lobby')!;
const modeElimBtn = document.getElementById('mode-elim')!;
const modeClassicBtn = document.getElementById('mode-classic')!;
const skinPickerEl = document.getElementById('skin-picker')!;
const btnSound = document.getElementById('btn-sound')!;

let sim: Simulation | null = null;
let view: SceneView | null = null;
let hud: Hud | null = null;
let accum = 0;
let lastTs = performance.now();
let runSeed = CFG.seed;
let selectedMode: GameMode = 'elimination';
let selectedSkin: MarbleSkin = PLAYER_SKINS[0];
let lobbyOpen = true;

const _focus = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

function renderSkinPicker() {
  skinPickerEl.innerHTML = '';
  for (const skin of PLAYER_SKINS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skin-btn${skin.id === selectedSkin.id ? ' active' : ''}`;
    btn.innerHTML = `<span class="skin-swatch" style="background:linear-gradient(135deg,${skin.primary},${skin.secondary})"></span><span>${skin.name}</span>`;
    btn.addEventListener('click', () => {
      selectedSkin = skin;
      renderSkinPicker();
      if (lobbyOpen) void startRace(runSeed, true);
    });
    skinPickerEl.appendChild(btn);
  }
}

function setMode(mode: GameMode) {
  selectedMode = mode;
  modeElimBtn.classList.toggle('active', mode === 'elimination');
  modeClassicBtn.classList.toggle('active', mode === 'classic');
}

modeElimBtn.addEventListener('click', () => setMode('elimination'));
modeClassicBtn.addEventListener('click', () => setMode('classic'));

async function startRace(seed: number, keepLobby = false) {
  if (sim) sim.dispose();
  if (view) view.dispose();

  lobbyOpen = keepLobby;
  lobbyEl.classList.toggle('hidden', !keepLobby);

  sim = await Simulation.create({
    playerControlled: true,
    seed,
    mode: selectedMode,
    playerSkin: selectedSkin,
  });
  view = new SceneView(canvas, sim);
  hud = new Hud(sim, {
    onTick: () => sfx.tick(),
    onGo: () => {
      sfx.go();
      chase.addShake(0.25);
    },
    onJump: () => sfx.jump(),
    onBoost: () => {
      sfx.boost();
      chase.addShake(0.32);
      if (sim && view) view.emitBurst(sim.player.pos, '#fbbf24', 18, 8);
    },
    onPadBoost: () => {
      sfx.boost();
      chase.addShake(0.38);
      if (sim && view) view.emitBurst(sim.player.pos, '#38bdf8', 22, 9);
    },
    onBumper: () => {
      sfx.bumper();
      chase.addShake(0.45);
      if (sim && view) view.emitBurst(sim.player.pos, '#f97316', 20, 10);
    },
    onClack: () => {
      sfx.clack();
      chase.addShake(0.18);
      if (sim && view) view.emitBurst(sim.player.pos, '#ffffff', 10, 6);
    },
    onBigAir: () => {
      sfx.jump();
      chase.addShake(0.28);
      if (sim && view) view.emitBurst(sim.player.pos, '#22d3ee', 22, 9);
    },
    onPortal: (worldIdx) => {
      sfx.portal();
      chase.addShake(0.5);
      const accent = WORLDS[worldIdx]?.theme.accentColor ?? '#38bdf8';
      if (sim && view) view.emitBurst(sim.player.pos, accent, 32, 12);
    },
    onEliminated: () => sfx.eliminated(),
    onFinish: (won) => sfx.finish(won),
  });
  accum = 0;
  lastTs = performance.now();

  const p = sim.player;
  chase.reset(p.pos, trackTangentAt(sim.track, p.trackIdx));
}

window.addEventListener('resize', () => {
  chase.resize(window.innerWidth / window.innerHeight);
  view?.resize();
});

window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
window.addEventListener('keydown', () => sfx.unlock(), { once: true });

document.getElementById('btn-start-game')!.addEventListener('click', () => {
  sfx.unlock();
  runSeed++;
  void startRace(runSeed, false);
});

document.getElementById('btn-menu')!.addEventListener('click', () => {
  lobbyOpen = true;
  lobbyEl.classList.remove('hidden');
});

document.getElementById('btn-results-menu')!.addEventListener('click', () => {
  document.getElementById('results')!.classList.add('hidden');
  lobbyOpen = true;
  lobbyEl.classList.remove('hidden');
});

document.getElementById('btn-cam')!.addEventListener('click', () => chase.toggleMode());
document.getElementById('btn-restart')!.addEventListener('click', () => {
  sfx.unlock();
  runSeed++;
  void startRace(runSeed, false);
});
document.getElementById('btn-play-again')!.addEventListener('click', () => {
  sfx.unlock();
  runSeed++;
  void startRace(runSeed, false);
});
btnSound.addEventListener('click', () => {
  sfx.unlock();
  const muted = sfx.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
});

function loop(now: number) {
  requestAnimationFrame(loop);
  if (!sim || !view || !hud) return;

  const frameDt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  if (input.consumeCamToggle()) chase.toggleMode();

  if (!lobbyOpen) {
    accum += frameDt;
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
  } else {
    // Discard queued inputs while in lobby
    input.consumeJump();
    input.consumeBoost();
    input.consumeRespawn();
  }

  const alpha = lobbyOpen ? 1 : accum / CFG.fixedDt;
  const target = sim.player.eliminated ? sim.standings()[0] : sim.player;
  _focus.lerpVectors(target.prevPos, target.pos, alpha);
  const { dx, dy } = input.consumeDrag();
  chase.update(
    _focus,
    trackTangentAt(sim.track, target.trackIdx),
    lobbyOpen ? 12 * frameDt : dx,
    lobbyOpen ? 0 : dy,
    frameDt,
    target.vel.length(),
    target.boostTimer > 0,
  );

  view.render(chase.camera, _focus, alpha, lobbyOpen ? now * 0.001 : sim.clock, frameDt);
  hud.update(frameDt, lobbyOpen);
}

renderSkinPicker();
void startRace(runSeed, true).then(() => requestAnimationFrame(loop));
