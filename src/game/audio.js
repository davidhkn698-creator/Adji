/**
 * Procedural Web Audio Synthesizer for Authentic Adji Soundscape
 * - Tactile wood-on-wood seed clacks
 * - Soft hollow pit drop resonance
 * - Balafon / royal gong chime on capture
 * - Warm djembe victory fanfare
 */

class AdjiAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.12;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.015));
    }
    this.noiseBuffer = buf;
  }

  setEnabled(val) {
    this.enabled = val;
  }

  /**
   * Realistic woody clack when a seed drops into a carved wooden pit.
   * Higher seedCount produces slightly brighter multi-seed rattle.
   */
  playSeedDrop(seedCount = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Sharp wooden transient
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = 260 + Math.min(seedCount, 10) * 28 + (Math.random() - 0.5) * 32;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    // Filtered click burst simulating seed shell hitting hardwood / other seeds
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 + Math.random() * 650, now);
      filter.Q.setValueAtTime(4.5, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.055);
    }

    // Subtle secondary rattle if dropping onto existing seeds
    if (seedCount >= 2) {
      const t2 = now + 0.028 + Math.random() * 0.015;
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(980 + Math.random() * 340, t2);
      osc2.frequency.exponentialRampToValueAtTime(420, t2 + 0.032);
      g2.gain.setValueAtTime(0.09, t2);
      g2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.04);
      osc2.connect(g2);
      g2.connect(ctx.destination);
      osc2.start(t2);
      osc2.stop(t2 + 0.045);
    }
  }

  /**
   * Warm hollow scoop when picking up seeds from a pit
   */
  playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.026;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 + i * 110, t);
      osc.frequency.exponentialRampToValueAtTime(190 + i * 50, t + 0.045);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  /**
   * Balafon pentatonic shimmer on capture!
   */
  playCapture(count = 2) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // West African pentatonic notes (G4, A4, B4, D5, E5, G5)
    const scale = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
    const notesCount = Math.min(scale.length, Math.max(2, count));

    for (let i = 0; i < notesCount; i++) {
      const t = now + i * 0.055;
      const freq = scale[i];

      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      over.type = 'triangle';
      over.frequency.setValueAtTime(freq * 2.0, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.045, t);
      overGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(gain);
      over.connect(overGain);
      overGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      over.start(t);
      osc.stop(t + 0.45);
      over.stop(t + 0.16);
    }
  }

  /**
   * Subtle wooden tap for UI / hover
   */
  playTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.04);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /**
   * Royal Djembe + Balafon Victory Fanfare
   */
  playVictory(won = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const melody = won
      ? [392, 493.88, 587.33, 783.99, 659.25, 783.99]
      : [392, 349.23, 329.63, 261.63];

    melody.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });

    // Deep djembe bass pulse
    [0, 0.22, 0.44].forEach((offset) => {
      const t = now + offset;
      const bass = ctx.createOscillator();
      const g = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(115, t);
      bass.frequency.exponentialRampToValueAtTime(52, t + 0.22);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      bass.connect(g);
      g.connect(ctx.destination);
      bass.start(t);
      bass.stop(t + 0.35);
    });
  }
}

export const audio = new AdjiAudio();
