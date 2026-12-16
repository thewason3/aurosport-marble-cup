/**
 * Zero-asset procedural Web Audio synthesizer for arcade feedback.
 * Unlocks automatically on the first user gesture and supports instant mute.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delay = 0,
  ) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  tick() {
    this.tone(520, 480, 0.12, 'triangle', 0.12);
  }

  go() {
    this.tone(660, 880, 0.25, 'triangle', 0.18);
    this.tone(880, 1175, 0.28, 'sine', 0.12, 0.06);
  }

  jump() {
    this.tone(240, 560, 0.16, 'sine', 0.13);
  }

  boost() {
    this.tone(220, 740, 0.26, 'sawtooth', 0.09);
    this.tone(440, 980, 0.28, 'triangle', 0.1, 0.03);
  }

  bumper() {
    this.tone(360, 180, 0.14, 'square', 0.09);
    this.tone(620, 820, 0.1, 'sine', 0.1);
  }

  clack() {
    this.tone(1100, 420, 0.06, 'triangle', 0.11);
    this.tone(1650, 880, 0.045, 'sine', 0.07);
  }

  portal() {
    this.tone(392, 587, 0.35, 'sine', 0.12, 0);
    this.tone(523, 784, 0.38, 'triangle', 0.1, 0.05);
    this.tone(659, 1046, 0.42, 'sine', 0.09, 0.1);
  }

  eliminated() {
    this.tone(220, 110, 0.32, 'sawtooth', 0.1);
    this.tone(165, 92, 0.35, 'triangle', 0.12, 0.08);
  }

  finish(won: boolean) {
    if (won) {
      this.tone(523, 523, 0.16, 'triangle', 0.14, 0);
      this.tone(659, 659, 0.16, 'triangle', 0.14, 0.12);
      this.tone(784, 784, 0.18, 'triangle', 0.14, 0.24);
      this.tone(1046, 1046, 0.45, 'triangle', 0.16, 0.36);
    } else {
      this.tone(440, 523, 0.25, 'triangle', 0.12, 0);
      this.tone(523, 659, 0.35, 'sine', 0.12, 0.14);
    }
  }
}
