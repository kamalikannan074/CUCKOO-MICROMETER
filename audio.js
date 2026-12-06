'use strict';

/**
 * Procedural Web Audio API Sound Engine for Cuckoo Micrometer:
 * Synthesizes background music, gear ticks, pendulum tick-tock, marble rolling/landing,
 * micrometer ratchet clicks, cuckoo calls, pressure warnings, and victory/failure fanfares.
 */
const SoundEngine = {
  ctx: null,
  enabled: true,
  volume: 0.75,

  musicTimer: null,
  musicStep: 0,
  lastMicrometerClickTime: 0,
  lastRollSoundTime: 0,
  lastGearSoundTime: 0,

  ensureContext() {
    if (!this.enabled || this.volume <= 0) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  setSettings(enabled, volume) {
    this.enabled = enabled;
    this.volume = GameUtils.clamp(volume, 0, 1);
    if (!this.enabled || this.volume <= 0) {
      this.stopMusic();
    }
  },

  playTone(freq, duration = 0.08, type = 'triangle', gainScale = 0.14, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const peak = Math.max(0.001, gainScale * this.volume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  },

  /* ----------------------------- Background Music ---------------------------- */

  startMusic() {
    if (!this.enabled || this.volume <= 0) return;
    if (this.musicTimer !== null) return;

    // Gentle horological music-box arpeggio (A minor / C major pentatonic)
    const notes = [440, 523.25, 659.25, 587.33, 523.25, 440, 392, 523.25];
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || this.volume <= 0) return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      this.playTone(freq, 0.28, 'sine', 0.035);
    }, 520);
  },

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  },

  /* ---------------------------- Mechanical Sounds ---------------------------- */

  playUiClick(freq = 660, duration = 0.06) {
    this.playTone(freq, duration, 'triangle', 0.12);
  },

  playMicrometerClick() {
    const now = performance.now();
    if (now - this.lastMicrometerClickTime < 45) return;
    this.lastMicrometerClickTime = now;
    this.playTone(1350, 0.025, 'square', 0.045, 920);
  },

  playGearTick() {
    const now = performance.now();
    if (now - this.lastGearSoundTime < 220) return;
    this.lastGearSoundTime = now;
    this.playTone(310, 0.035, 'sawtooth', 0.035, 190);
  },

  playPendulumTick(isTock = false) {
    this.playTone(isTock ? 540 : 680, 0.04, 'triangle', 0.05, isTock ? 380 : 480);
  },

  playMarbleRollTick() {
    const now = performance.now();
    if (now - this.lastRollSoundTime < 140) return;
    this.lastRollSoundTime = now;
    this.playTone(210, 0.03, 'sine', 0.025, 175);
  },

  playMarbleLanding() {
    this.playTone(340, 0.055, 'triangle', 0.08, 160);
  },

  playCuckooCall() {
    this.playTone(784, 0.13, 'sine', 0.13, 760); // "Cuck-"
    window.setTimeout(() => {
      this.playTone(622.25, 0.2, 'sine', 0.13, 600); // "-oo!"
    }, 150);
  },

  playPressureWarning(zone) {
    if (zone === 'critical') {
      this.playTone(980, 0.07, 'sawtooth', 0.09);
      window.setTimeout(() => this.playTone(1120, 0.07, 'sawtooth', 0.09), 90);
    } else {
      this.playTone(620, 0.06, 'triangle', 0.07);
    }
  },

  playVictoryFanfare() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playTone(freq, 0.26, 'triangle', 0.14);
      }, idx * 110);
    });
  },

  playFailureSound() {
    this.playTone(330, 0.18, 'sawtooth', 0.11, 220);
    window.setTimeout(() => {
      this.playTone(200, 0.3, 'sawtooth', 0.12, 95);
    }, 160);
  },
};
