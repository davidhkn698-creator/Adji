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
    this.bgmTimer = null;
    this.bgmStep = 0;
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
    if (!val) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
  }

  /**
   * Gentle ancient Beninese traditional background music loop
   * (West African pentatonic balafon + soft talking-drum / djembe pulse + subtle shekere)
   */
  startMusic() {
    if (!this.enabled || this.bgmTimer) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Warm royal Dahomey pentatonic melody (D4, F4, G4, A4, C5, D5)
    const melody = [
      293.66, 0, 349.23, 392.0, 440.0, 0, 392.0, 349.23,
      293.66, 0, 440.0, 0, 523.25, 440.0, 392.0, 0,
      349.23, 0, 392.0, 440.0, 587.33, 0, 523.25, 440.0,
      392.0, 349.23, 293.66, 0, 349.23, 0, 293.66, 0,
    ];
    const djembeHits = [1, 0, 0, 2, 0, 0, 1, 0, 2, 0, 1, 0, 0, 2, 0, 0];

    const playStep = () => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.bgmStep % melody.length;
      const note = melody[idx];

      // Soft warm wooden balafon tone
      if (note > 0) {
        const osc = this.ctx.createOscillator();
        const over = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note, now);
        over.type = 'triangle';
        over.frequency.setValueAtTime(note * 2, now);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.012, now);
        og.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);

        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.042, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.44);

        osc.connect(g);
        over.connect(og);
        og.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        over.start(now);
        osc.stop(now + 0.46);
        over.stop(now + 0.18);
      }

      // Soft djembe / gong pulse underneath
      const hit = djembeHits[idx % djembeHits.length];
      if (hit > 0) {
        const d = this.ctx.createOscillator();
        const dg = this.ctx.createGain();
        d.type = 'sine';
        const fStart = hit === 1 ? 112 : 168;
        const fEnd = hit === 1 ? 56 : 92;
        d.frequency.setValueAtTime(fStart, now);
        d.frequency.exponentialRampToValueAtTime(fEnd, now + 0.14);
        dg.gain.setValueAtTime(0.0005, now);
        dg.gain.linearRampToValueAtTime(hit === 1 ? 0.048 : 0.025, now + 0.008);
        dg.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
        d.connect(dg);
        dg.connect(this.ctx.destination);
        d.start(now);
        d.stop(now + 0.2);
      }

      // Subtle dry shekere shaker every 2nd beat
      if (this.noiseBuffer && idx % 2 === 1) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.setValueAtTime(4200, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.012, now);
        ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
        n.connect(flt);
        flt.connect(ng);
        ng.connect(this.ctx.destination);
        n.start(now);
        n.stop(now + 0.045);
      }

      this.bgmStep++;
    };

    playStep();
    this.bgmTimer = setInterval(playStep, 310);
  }

  stopMusic() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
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
   * Wooden clock tick-tock ("clic clac") for Chrono mode.
   * When urgent (<= 5s left), higher & sharper tone.
   */
  playClockTick(urgent = false, alt = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = urgent ? 'square' : 'triangle';
    const base = urgent ? (alt ? 980 : 1220) : alt ? 640 : 820;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.48, now + 0.032);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(urgent ? 0.14 : 0.09, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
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
