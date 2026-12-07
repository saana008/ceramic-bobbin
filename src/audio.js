(function (global) {
  "use strict";

  const CB = (global.CeramicBobbin = global.CeramicBobbin || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastWarnTime = 0;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone({ freq = 440, endFreq = null, type = "sine", duration = 0.14, gain = 0.14, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playMount() {
      this.playTone({ freq: 340, endFreq: 520, type: "triangle", duration: 0.12, gain: 0.14 });
      this.playTone({ freq: 680, endFreq: 860, type: "sine", duration: 0.1, gain: 0.09, delay: 0.04 });
    }

    playDismount() {
      this.playTone({ freq: 440, endFreq: 260, type: "triangle", duration: 0.11, gain: 0.1 });
    }

    playPerfect(combo) {
      const base = 523.25 * Math.pow(1.06, Math.min(combo, 8));
      this.playTone({ freq: base, endFreq: base * 1.25, type: "sine", duration: 0.16, gain: 0.16 });
      this.playTone({ freq: base * 1.5, type: "triangle", duration: 0.2, gain: 0.1, delay: 0.04 });
    }

    playGood() {
      this.playTone({ freq: 440, endFreq: 554, type: "triangle", duration: 0.12, gain: 0.12 });
    }

    playMiss() {
      this.playTone({ freq: 190, endFreq: 98, type: "sawtooth", duration: 0.18, gain: 0.11 });
    }

    playBobbinComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone({ freq: n, type: "sine", duration: 0.22, gain: 0.13, delay: i * 0.065 });
      });
    }

    playDamage() {
      this.playTone({ freq: 150, endFreq: 58, type: "sawtooth", duration: 0.26, gain: 0.18 });
      this.playTone({ freq: 110, endFreq: 45, type: "square", duration: 0.22, gain: 0.1, delay: 0.03 });
    }

    playLowThreadWarn() {
      const now = performance.now();
      if (now - this.lastWarnTime < 2200) return;
      this.lastWarnTime = now;
      this.playTone({ freq: 720, type: "triangle", duration: 0.1, gain: 0.1 });
      this.playTone({ freq: 580, type: "triangle", duration: 0.12, gain: 0.1, delay: 0.12 });
    }

    playLevelWin() {
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((n, i) => {
        this.playTone({ freq: n, type: "triangle", duration: 0.28, gain: 0.14, delay: i * 0.08 });
      });
    }

    playGameOver() {
      const notes = [330, 293.66, 246.94, 174.61];
      notes.forEach((n, i) => {
        this.playTone({ freq: n, type: "sawtooth", duration: 0.25, gain: 0.1, delay: i * 0.11 });
      });
    }
  }

  CB.SoundEngine = SoundEngine;
})(window);
