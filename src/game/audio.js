/**
 * Adji soundscape: user-supplied ambience and seed recordings with short interface cues
 */

class AdjiAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.seedDropBuffer = null;
    this.seedDropLoadPromise = null;
    this.seedDropPending = 0;
    this.seedCaptureBuffer = null;
    this.seedCaptureLoadPromise = null;
    this.seedPickupBuffer = null;
    this.seedPickupLoadPromise = null;
    this.seedPickupPending = 0;
    this.ambienceBuffers = [];
    this.ambienceLoadPromise = null;
    this.musicSource = null;
    this.musicGain = null;
    this.musicVolume = 0.25;
    this.musicPaused = false;
    this.musicBuffer = null;
    this.musicOffset = 0;
    this.musicStartedAt = 0;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.loadSeedDrop();
      this.loadSeedCapture();
      this.loadSeedPickup();
      this.loadAmbience();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  loadSeedDrop() {
    if (!this.ctx || this.seedDropLoadPromise) return this.seedDropLoadPromise;
    const ctx = this.ctx;
    this.seedDropLoadPromise = fetch('/seed-drop.wav')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the seed drop sound');
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        this.seedDropBuffer = buffer;
        this.seedDropLoadPromise = null;
        const pending = this.seedDropPending;
        this.seedDropPending = 0;
        for (let i = 0; i < pending; i++) {
          setTimeout(() => this.playSeedDrop(), i * 110);
        }
      })
      .catch(() => {
        this.seedDropLoadPromise = null;
        this.seedDropPending = 0;
      });
    return this.seedDropLoadPromise;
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

  loadSeedPickup() {
    if (!this.ctx || this.seedPickupLoadPromise) return this.seedPickupLoadPromise;
    const ctx = this.ctx;
    this.seedPickupLoadPromise = fetch('/seed-pickup.mp3')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the seed pickup sound');
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        this.seedPickupBuffer = buffer;
        this.seedPickupLoadPromise = null;
        const pending = this.seedPickupPending;
        this.seedPickupPending = 0;
        for (let i = 0; i < pending; i++) setTimeout(() => this.playSeedPickup(), i * 100);
      })
      .catch(() => {
        this.seedPickupLoadPromise = null;
        this.seedPickupPending = 0;
      });
    return this.seedPickupLoadPromise;
  }

  /** Play only the first second of the supplied pickup recording. */
  playSeedPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.seedPickupBuffer) {
      this.seedPickupPending++;
      this.loadSeedPickup();
      return;
    }
    const duration = Math.min(1, this.seedPickupBuffer.duration);
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.seedPickupBuffer;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.52, now + 0.025);
    gain.gain.setValueAtTime(0.52, now + Math.max(0.03, duration - 0.09));
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(now, 0, duration);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
  }

  playSeedDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.seedDropBuffer) {
      this.seedDropPending++;
      this.loadSeedDrop();
      return;
    }
    const duration = this.seedDropBuffer.duration;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.seedDropBuffer;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.006);
    gain.gain.setValueAtTime(0.42, now + duration * 0.76);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(now, 0, duration);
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
      if (this.enabled && !this.musicPaused) this.startMusic();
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
    if (!this.enabled || this.musicPaused || this.musicSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.ambienceBuffers.length) {
      this.loadAmbience();
      return;
    }
    if (!this.musicBuffer || this.musicOffset >= this.musicBuffer.duration) {
      const index = Math.floor(Math.random() * this.ambienceBuffers.length);
      this.musicBuffer = this.ambienceBuffers[index];
      this.musicOffset = 0;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.musicBuffer;
    const offset = Math.max(0, Math.min(this.musicOffset, source.buffer.duration - 0.001));
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.38 * this.musicVolume, ctx.currentTime + 0.8);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      if (this.musicSource !== source) return;
      source.disconnect();
      gain.disconnect();
      this.musicSource = null;
      this.musicGain = null;
      this.musicBuffer = null;
      this.musicOffset = 0;
      this.startMusic();
    };
    source.start(0, offset);
    this.musicOffset = offset;
    this.musicStartedAt = ctx.currentTime - offset;
    this.musicSource = source;
    this.musicGain = gain;
  }

  pauseMusic() {
    this.musicPaused = true;
    if (!this.musicSource || !this.ctx) return;

    const source = this.musicSource;
    const gain = this.musicGain;
    this.musicOffset = Math.min(
      this.musicBuffer?.duration || 0,
      Math.max(0, this.ctx.currentTime - this.musicStartedAt)
    );
    this.musicSource = null;
    this.musicGain = null;
    source.onended = null;
    const now = this.ctx.currentTime;
    gain?.gain.cancelScheduledValues(now);
    gain?.gain.setTargetAtTime(0, now, 0.025);
    try { source.stop(now + 0.12); } catch {}
    source.onended = () => {
      source.disconnect();
      gain?.disconnect();
    };
  }

  resumeMusic() {
    if (!this.enabled) return;
    this.musicPaused = false;
    this.startMusic();
  }

  setMusicVolume(value) {
    this.musicVolume = Math.max(0, Math.min(1, Number(value) || 0));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0.38 * this.musicVolume, this.ctx.currentTime, 0.06);
    }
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
