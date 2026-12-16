import { CFG } from '../config';
import type { Simulation } from '../core/Simulation';
import type { Marble } from '../marble/Marble';
import { WORLDS, WORLD_STARTS } from '../track/courses';

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export interface HudEventCallbacks {
  onTick?: () => void;
  onGo?: () => void;
  onJump?: () => void;
  onBoost?: () => void;
  onPadBoost?: () => void;
  onBumper?: () => void;
  onClack?: () => void;
  onBigAir?: () => void;
  onPortal?: (worldIdx: number, name: string) => void;
  onEliminated?: (names: string[]) => void;
  onFinish?: (won: boolean) => void;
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
  private readonly countdown = document.getElementById('countdown')!;
  private readonly actionBanner = document.getElementById('action-banner')!;
  private readonly elimToast = document.getElementById('elim-toast')!;
  private readonly portalFlash = document.getElementById('portal-flash')!;
  private readonly boostRing = document.getElementById('boost-ring')!;
  private readonly boostLabel = document.getElementById('boost-label')!;
  private readonly speedNum = document.getElementById('speed-num')!;
  private readonly results = document.getElementById('results')!;
  private readonly resKicker = document.getElementById('res-kicker')!;
  private readonly resTitle = document.getElementById('res-title')!;
  private readonly resStats = document.getElementById('res-stats')!;
  private readonly resPodium = document.getElementById('res-podium')!;

  private readonly railDots = new Map<Marble, HTMLDivElement>();
  private toastTimer = 0;
  private bannerTimer = 0;
  private resultsShown = false;

  constructor(
    private readonly sim: Simulation,
    private readonly callbacks: HudEventCallbacks = {},
  ) {
    this.posOf.textContent = `/ ${sim.marbles.length}`;
    this.cutPill.classList.toggle('hidden', sim.mode !== 'elimination');

    // Rebuild portal ticks & racer dots on left rail
    this.railTrack.innerHTML = '';
    for (let i = 1; i < WORLD_STARTS.length; i++) {
      const tick = document.createElement('div');
      tick.className = 'rail-portal';
      tick.title = `Portal: ${WORLDS[i].name}`;
      tick.style.background = WORLDS[i].theme.accentColor;
      tick.style.boxShadow = `0 0 6px ${WORLDS[i].theme.accentColor}`;
      const pct = ((WORLD_STARTS[i] - sim.startDist) / (sim.finishDist - sim.startDist)) * 100;
      tick.style.bottom = `${Math.max(0, Math.min(100, pct))}%`;
      this.railTrack.appendChild(tick);
    }

    for (const m of sim.marbles) {
      const dot = document.createElement('div');
      dot.className = m.isPlayer ? 'rail-dot me' : 'rail-dot';
      dot.style.background = `#${m.color.getHexString()}`;
      this.railTrack.appendChild(dot);
      this.railDots.set(m, dot);
    }

    this.results.classList.add('hidden');
    this.elimToast.classList.add('hidden');
    this.actionBanner.classList.add('hidden');
    this.resultsShown = false;
  }

  private showBanner(text: string, color: string, duration = 1.6) {
    this.actionBanner.textContent = text;
    this.actionBanner.style.borderColor = color;
    this.actionBanner.style.color = color;
    this.actionBanner.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  private triggerPortalFlash(color: string) {
    this.portalFlash.style.background = `radial-gradient(circle, transparent 25%, ${color} 100%)`;
    this.portalFlash.classList.remove('flash-active');
    void this.portalFlash.offsetWidth;
    this.portalFlash.classList.add('flash-active');
  }

  update(dt: number, lobbyOpen = false) {
    const sim = this.sim;
    const st = sim.standings();
    const alive = sim.aliveCount();
    const me = sim.player;
    const myRank = st.indexOf(me) + 1;
    const inDanger =
      sim.mode === 'elimination' && !me.eliminated && alive > 1 && myRank > alive - CFG.elimination.cutCount;

    // Top-left
    this.posNum.textContent = String(myRank);
    this.aliveCount.textContent = sim.mode === 'elimination' ? `${alive} vivos` : '4 mundos';
    if (me.eliminated) {
      this.statusBadge.textContent = 'ELIMINADO';
      this.statusBadge.className = 'badge out';
    } else if (inDanger) {
      this.statusBadge.textContent = 'ZONA DE CORTE';
      this.statusBadge.className = 'badge danger';
    } else if (sim.mode === 'classic') {
      this.statusBadge.textContent = 'COPA CLÁSICA';
      this.statusBadge.className = 'badge classic';
    } else {
      this.statusBadge.textContent = 'ELIMINACIÓN';
      this.statusBadge.className = 'badge';
    }

    if (sim.mode === 'elimination') {
      const tCut = sim.timeToNextCut();
      this.cutTimer.textContent = `${tCut.toFixed(1)}s`;
      this.cutPill.classList.toggle('urgent', sim.state === 'racing' && tCut <= 1.8);
    }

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
      const showNext = distToPortal > 0 && distToPortal < 120;
      this.nextWorld.classList.toggle('hidden', !showNext);
      if (showNext) this.nwName.textContent = WORLDS[nextIdx].name.toUpperCase();
    } else {
      this.nextWorld.classList.add('hidden');
    }

    // Countdown (hidden while lobby is open)
    if (lobbyOpen) {
      this.countdown.classList.add('hidden');
    } else if (sim.state === 'countdown') {
      this.countdown.classList.remove('hidden');
      this.countdown.textContent = String(Math.max(1, Math.ceil(sim.countdownLeft)));
    } else if (sim.raceTime < 0.7) {
      this.countdown.classList.remove('hidden');
      this.countdown.textContent = '¡YA!';
    } else {
      this.countdown.classList.add('hidden');
    }

    // Consume simulation events for UI, audio & VFX
    let elimNames: string[] | null = null;
    while (sim.events.length > 0) {
      const ev = sim.events.shift()!;
      if (ev.startsWith('tick:')) {
        this.callbacks.onTick?.();
      } else if (ev === 'go') {
        this.callbacks.onGo?.();
      } else if (ev === 'jump') {
        this.callbacks.onJump?.();
      } else if (ev === 'boost') {
        this.callbacks.onBoost?.();
      } else if (ev === 'pad-boost') {
        this.callbacks.onPadBoost?.();
        this.showBanner('¡TURBO PAD!', '#facc15', 0.9);
      } else if (ev === 'bumper') {
        this.callbacks.onBumper?.();
      } else if (ev === 'clack') {
        this.callbacks.onClack?.();
      } else if (ev === 'big-air') {
        this.callbacks.onBigAir?.();
        this.showBanner('¡GRAN SALTO!', '#38bdf8', 1.2);
      } else if (ev.startsWith('portal:')) {
        const [, idxStr, name] = ev.split(':');
        const idx = Number(idxStr) || 0;
        const accent = WORLDS[idx]?.theme.accentColor ?? '#38bdf8';
        this.triggerPortalFlash(accent);
        this.showBanner(`MUNDO ${idx + 1}: ${name.toUpperCase()}`, accent, 2.0);
        this.callbacks.onPortal?.(idx, name);
      } else if (ev.startsWith('eliminated:') && sim.lastEliminated.length) {
        elimNames = sim.lastEliminated.map((m) => m.name);
      }
    }

    if (elimNames) {
      this.elimToast.textContent = `ELIMINADOS: ${elimNames.join(', ')}`;
      this.elimToast.classList.remove('hidden');
      this.toastTimer = 2.6;
      this.callbacks.onEliminated?.(elimNames);
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elimToast.classList.add('hidden');
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.actionBanner.classList.add('hidden');
    }

    // Leaderboard: Top 6 + player row if below 6
    const rows = st.slice(0, 6);
    if (myRank > 6) rows.push(me);
    this.leaderboard.innerHTML = rows
      .map((m) => {
        const rank = st.indexOf(m) + 1;
        const danger =
          sim.mode === 'elimination' && !m.eliminated && alive > 1 && rank > alive - CFG.elimination.cutCount;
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

    // Speedometer & Boost ring
    const kmh = Math.round(focus.vel.length() * 3.6);
    this.speedNum.textContent = String(kmh);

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

    // Results modal
    if ((sim.state === 'finished' || me.eliminated) && !this.resultsShown && !lobbyOpen) {
      this.showResults(st, myRank);
    }
  }

  private showResults(st: Marble[], myRank: number) {
    this.resultsShown = true;
    const me = this.sim.player;
    const won = !me.eliminated && myRank === 1;
    this.callbacks.onFinish?.(won);
    this.results.classList.remove('hidden');

    if (won) {
      this.resKicker.textContent =
        this.sim.mode === 'elimination' ? '¡CAMPEÓN DE ELIMINACIÓN!' : '¡CAMPEÓN DE LA COPA AURORA!';
      this.resTitle.textContent = '🏆 1.º LUGAR';
    } else if (me.eliminated) {
      this.resKicker.textContent = `ELIMINADO EN ${fmtClock(me.eliminatedAt)}`;
      this.resTitle.textContent = `PUESTO #${myRank} DE ${st.length}`;
    } else {
      this.resKicker.textContent = 'CARRERA TERMINADA';
      this.resTitle.textContent = `PUESTO #${myRank} DE ${st.length}`;
    }

    const world = this.sim.worldAt(me.progress);
    const distM = Math.max(0, me.progress - this.sim.startDist).toFixed(0);
    this.resStats.textContent = `Distancia: ${distM} m · Mundo alcanzado: ${world.name} (${this.sim.worldIndexAt(me.progress) + 1}/${WORLDS.length})`;
    this.resPodium.innerHTML = st
      .slice(0, 5)
      .map(
        (m, i) =>
          `<div class="podium-row${m.isPlayer ? ' me' : ''}"><span>#${i + 1} ${m.name}</span><span>${
            m.eliminated ? fmtClock(m.eliminatedAt) : m.finished ? fmtClock(m.finishTime) : 'SUPERVIVIENTE'
          }</span></div>`,
      )
      .join('');
  }
}
