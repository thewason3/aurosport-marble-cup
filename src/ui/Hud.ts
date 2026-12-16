import { CFG } from '../config';
import type { Simulation } from '../core/Simulation';
import type { Marble } from '../marble/Marble';
import { WORLDS, WORLD_STARTS } from '../track/courses';

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** DOM HUD synced to Simulation state. */
export class Hud {
  private readonly posNum = document.getElementById('pos-num')!;
  private readonly posOf = document.getElementById('pos-of')!;
  private readonly statusBadge = document.getElementById('status-badge')!;
  private readonly aliveCount = document.getElementById('alive-count')!;
  private readonly cutPill = document.getElementById('cut-pill')!;
  private readonly cutTimer = document.getElementById('cut-timer')!;
  private readonly worldName = document.getElementById('world-name')!;
  private readonly worldCount = document.getElementById('world-count')!;
  private readonly worldBar = document.getElementById('world-bar')!;
  private readonly raceClock = document.getElementById('race-clock')!;
  private readonly nextWorld = document.getElementById('next-world')!;
  private readonly nwName = document.getElementById('nw-name')!;
  private readonly leaderboard = document.getElementById('leaderboard')!;
  private readonly railTrack = document.getElementById('rail-track')!;
  private readonly railPortal = document.getElementById('rail-portal')!;
  private readonly countdown = document.getElementById('countdown')!;
  private readonly elimToast = document.getElementById('elim-toast')!;
  private readonly boostRing = document.getElementById('boost-ring')!;
  private readonly boostLabel = document.getElementById('boost-label')!;
  private readonly results = document.getElementById('results')!;
  private readonly resKicker = document.getElementById('res-kicker')!;
  private readonly resTitle = document.getElementById('res-title')!;
  private readonly resStats = document.getElementById('res-stats')!;
  private readonly resPodium = document.getElementById('res-podium')!;

  private readonly railDots = new Map<Marble, HTMLDivElement>();
  private toastTimer = 0;
  private resultsShown = false;

  constructor(private readonly sim: Simulation) {
    this.posOf.textContent = `/ ${sim.marbles.length}`;
    if (WORLD_STARTS.length > 1) {
      const pct = (WORLD_STARTS[1] / sim.finishDist) * 100;
      this.railPortal.style.bottom = `${Math.min(100, pct)}%`;
    } else {
      this.railPortal.classList.add('hidden');
    }

    // Clear old dots if restarting
    this.railTrack.querySelectorAll('.rail-dot').forEach((n) => n.remove());
    for (const m of sim.marbles) {
      const dot = document.createElement('div');
      dot.className = m.isPlayer ? 'rail-dot me' : 'rail-dot';
      dot.style.background = `#${m.color.getHexString()}`;
      this.railTrack.appendChild(dot);
      this.railDots.set(m, dot);
    }
    this.results.classList.add('hidden');
    this.elimToast.classList.add('hidden');
    this.resultsShown = false;
  }

  update(dt: number) {
    const sim = this.sim;
    const st = sim.standings();
    const alive = sim.aliveCount();
    const me = sim.player;
    const myRank = st.indexOf(me) + 1;
    const inDanger = !me.eliminated && alive > 1 && myRank > alive - CFG.elimination.cutCount;

    // Top-left
    this.posNum.textContent = String(myRank);
    this.aliveCount.textContent = `${alive} vivos`;
    if (me.eliminated) {
      this.statusBadge.textContent = 'ELIMINADO';
      this.statusBadge.className = 'badge out';
    } else if (inDanger) {
      this.statusBadge.textContent = 'ZONA DE CORTE';
      this.statusBadge.className = 'badge danger';
    } else {
      this.statusBadge.textContent = 'ELIMINACIÓN';
      this.statusBadge.className = 'badge';
    }

    const tCut = sim.timeToNextCut();
    this.cutTimer.textContent = `${tCut.toFixed(1)}s`;
    this.cutPill.classList.toggle('urgent', sim.state === 'racing' && tCut <= 1.8);

    // Top-center: world & progress
    const focus = me.eliminated ? st[0] : me;
    const wIdx = sim.worldIndexAt(focus.progress);
    const world = WORLDS[wIdx];
    this.worldName.textContent = world.name.toUpperCase();
    this.worldCount.textContent = `${wIdx + 1} / ${WORLDS.length} MUNDOS`;
    const pct = Math.max(0, Math.min(100, ((focus.progress - sim.startDist) / (sim.finishDist - sim.startDist)) * 100));
    this.worldBar.style.width = `${pct.toFixed(1)}%`;
    this.raceClock.textContent = fmtClock(sim.raceTime);

    const nextIdx = wIdx + 1;
    if (nextIdx < WORLDS.length) {
      const distToPortal = WORLD_STARTS[nextIdx] - focus.progress;
      const showNext = distToPortal > 0 && distToPortal < 130;
      this.nextWorld.classList.toggle('hidden', !showNext);
      if (showNext) this.nwName.textContent = WORLDS[nextIdx].name.toUpperCase();
    } else {
      this.nextWorld.classList.add('hidden');
    }

    // Countdown
    if (sim.state === 'countdown') {
      this.countdown.classList.remove('hidden');
      this.countdown.textContent = String(Math.max(1, Math.ceil(sim.countdownLeft)));
    } else if (sim.raceTime < 0.7) {
      this.countdown.classList.remove('hidden');
      this.countdown.textContent = '¡YA!';
    } else {
      this.countdown.classList.add('hidden');
    }

    // Elimination toast from events
    while (sim.events.length > 0) {
      const ev = sim.events.shift()!;
      if (ev.startsWith('eliminated:') && sim.lastEliminated.length) {
        const names = sim.lastEliminated.map((m) => m.name).join(', ');
        this.elimToast.textContent = `ELIMINADOS: ${names}`;
        this.elimToast.classList.remove('hidden');
        this.toastTimer = 2.6;
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elimToast.classList.add('hidden');
    }

    // Leaderboard: Top 6 + player row if below 6
    const rows = st.slice(0, 6);
    if (myRank > 6) rows.push(me);
    this.leaderboard.innerHTML = rows
      .map((m) => {
        const rank = st.indexOf(m) + 1;
        const danger = !m.eliminated && alive > 1 && rank > alive - CFG.elimination.cutCount;
        const cls = `lb-row${m.isPlayer ? ' me' : ''}${danger ? ' danger' : ''}`;
        return `<div class="${cls}"><span class="lb-rank">${rank}</span><span class="lb-dot" style="background:#${m.color.getHexString()}"></span><span class="lb-name">${m.name}${m.eliminated ? ' ✕' : ''}</span></div>`;
      })
      .join('');

    // Left rail dots
    for (const m of sim.marbles) {
      const dot = this.railDots.get(m)!;
      if (m.eliminated) {
        dot.style.display = 'none';
      } else {
        dot.style.display = 'block';
        const p = Math.max(0, Math.min(100, ((m.progress - sim.startDist) / (sim.finishDist - sim.startDist)) * 100));
        dot.style.bottom = `${p.toFixed(1)}%`;
      }
    }

    // Boost indicator
    const ready = 1 - me.boostCd / CFG.boost.cooldown;
    const deg = Math.max(0, Math.min(360, ready * 360));
    this.boostRing.style.background = `conic-gradient(#f59e0b ${deg}deg, rgba(255,255,255,0.15) 0deg)`;
    if (me.boostCd <= 0) {
      this.boostLabel.textContent = 'SHIFT · TURBO';
      this.boostLabel.classList.remove('cooling');
    } else {
      this.boostLabel.textContent = `${me.boostCd.toFixed(1)}s`;
      this.boostLabel.classList.add('cooling');
    }

    // Results modal when race finishes (or player is eliminated and clicks? Show immediately on finish or player elimination!)
    if ((sim.state === 'finished' || me.eliminated) && !this.resultsShown) {
      this.showResults(st, myRank);
    }
  }

  private showResults(st: Marble[], myRank: number) {
    this.resultsShown = true;
    const me = this.sim.player;
    this.results.classList.remove('hidden');
    if (!me.eliminated && myRank === 1) {
      this.resKicker.textContent = '¡CAMPEÓN DE ELIMINACIÓN!';
      this.resTitle.textContent = '1.º LUGAR';
    } else if (me.eliminated) {
      this.resKicker.textContent = `ELIMINADO EN ${fmtClock(me.eliminatedAt)}`;
      this.resTitle.textContent = `PUESTO #${myRank} DE ${st.length}`;
    } else {
      this.resKicker.textContent = 'CARRERA TERMINADA';
      this.resTitle.textContent = `PUESTO #${myRank} DE ${st.length}`;
    }
    const world = this.sim.worldAt(me.progress);
    this.resStats.textContent = `Distancia: ${Math.max(0, me.progress - this.sim.startDist).toFixed(0)} m · Mundo alcanzado: ${world.name}`;
    this.resPodium.innerHTML = st
      .slice(0, 5)
      .map(
        (m, i) =>
          `<div class="podium-row"><span>#${i + 1} ${m.name}</span><span>${m.eliminated ? fmtClock(m.eliminatedAt) : 'SUPERVIVIENTE'}</span></div>`,
      )
      .join('');
  }
}
