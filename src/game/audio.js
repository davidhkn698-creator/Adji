/**
 * Adji soundscape: user-supplied ambience and seed recordings with short interface cues
 */

class AdjiAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.seedMoveBuffer = null;
    this.seedMoveLoadPromise = null;
    this.seedMoveCursor = 0;
    this.seedMovePending = 0;
    this.seedCaptureBuffer = null;
    this.seedCaptureLoadPromise = null;
    this.ambienceBuffers = [];
    this.ambienceLoadPromise = null;
    this.musicSource = null;
    this.musicGain = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.loadSeedMovement();
      this.loadSeedCapture();
      this.loadAmbience();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  loadSeedMovement() {
    if (!this.ctx || this.seedMoveLoadPromise) return this.seedMoveLoadPromise;
    const ctx = this.ctx;
    this.seedMoveLoadPromise = fetch('/seed-movement.wav')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the seed movement sound');
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        this.seedMoveBuffer = buffer;
        this.seedMoveLoadPromise = null;
        const pending = this.seedMovePending;
        this.seedMovePending = 0;
        for (let i = 0; i < pending; i++) {
          setTimeout(() => this.playSeedDrop(), i * 110);
        }
      })
      .catch(() => {
        this.seedMoveLoadPromise = null;
        this.seedMovePending = 0;
      });
    return this.seedMoveLoadPromise;
  }

  loadSeedCapture() {
    if (!this.ctx || this.seedCaptureLoadPromise) return this.seedCaptureLoadPromise;
    const ctx = this.ctx;
    this.seedCaptureLoadPromise = fetch('/seed-capture.wav')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the seed capture sound');
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        this.seedCaptureBuffer = buffer;
        this.seedCaptureLoadPromise = null;
      })
      .catch(() => {
        this.seedCaptureLoadPromise = null;
      });
    return this.seedCaptureLoadPromise;
  }

  playSeedDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.seedMoveBuffer) {
      this.seedMovePending++;
      this.loadSeedMovement();
      return;
    }
    const duration = Math.min(0.2, this.seedMoveBuffer.duration);
    const offset = this.seedMoveCursor;
    this.seedMoveCursor = (offset + duration) % this.seedMoveBuffer.duration;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.seedMoveBuffer;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.55, now + 0.008);
    gain.gain.setValueAtTime(0.55, now + duration * 0.72);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(now, offset, duration);
    source.stop(now + duration + 0.01);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
  }

  loadAmbience() {
    if (!this.ctx || this.ambienceLoadPromise || this.ambienceBuffers.length) return this.ambienceLoadPromise;
    const ctx = this.ctx;
    this.ambienceLoadPromise = Promise.all([
      '/ambience-drums-night.mp3',
      '/ambience-kalimba-loop.wav',
    ].map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not load ${url}`);
      return ctx.decodeAudioData(await response.arrayBuffer());
    })).then((buffers) => {
      this.ambienceBuffers = buffers;
      this.ambienceLoadPromise = null;
      if (this.enabled) this.startMusic();
    }).catch(() => {
      this.ambienceLoadPromise = null;
    });
    return this.ambienceLoadPromise;
  }

  setEnabled(val) {
    this.enabled = val;
    if (!val) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
  }

  /** Choose an ambience recording at random, then choose again when it ends. */
  startMusic() {
    if (!this.enabled || this.musicSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.ambienceBuffers.length) {
      this.loadAmbience();
      return;
    }
    const index = Math.floor(Math.random() * this.ambienceBuffers.length);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.ambienceBuffers[index];
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.8);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      if (this.musicSource !== source) return;
      source.disconnect();
      gain.disconnect();
      this.musicSource = null;
      this.musicGain = null;
      this.startMusic();
    };
    source.start();
    this.musicSource = source;
    this.musicGain = gain;
  }

  stopMusic() {
    if (this.musicSource) {
      const source = this.musicSource;
      this.musicSource = null;
      source.onended = null;
      try { source.stop(); } catch {}
      source.disconnect();
      this.musicGain?.disconnect();
      this.musicGain = null;
    }
  }

  /** A brighter, slightly faster excerpt of the supplied sound for seed captures. */
  playCapture(count = 2) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.seedCaptureBuffer) {
      this.loadSeedCapture();
      return;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.seedCaptureBuffer;
    source.playbackRate.setValueAtTime(1.12, ctx.currentTime);
    gain.gain.setValueAtTime(Math.min(0.68, 0.48 + Math.min(count, 10) * 0.018), ctx.currentTime);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start();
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
