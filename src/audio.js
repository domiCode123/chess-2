class SoundEngine {
  constructor() {
    this._ctx = null;
    this.enabled = true;
  }

  _ensureContext() {
    if (!this.enabled) return null;
    if (!this._ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this._ctx = new AudioCtx();
      }
    }
    if (this._ctx && this._ctx.state === "suspended") {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  _tone({ freq, endFreq = null, duration = 0.08, type = "triangle", gain = 0.14, delay = 0 }) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.linearRampToValueAtTime(gain, now + 0.008);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(vol);
    vol.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playMove() {
    this._tone({ freq: 240, endFreq: 130, duration: 0.07, type: "triangle", gain: 0.16 });
  }

  playCapture() {
    this._tone({ freq: 190, endFreq: 75, duration: 0.11, type: "sawtooth", gain: 0.14 });
    this._tone({ freq: 420, endFreq: 210, duration: 0.06, type: "triangle", gain: 0.08 });
  }

  playCastle() {
    this._tone({ freq: 220, endFreq: 150, duration: 0.065, type: "triangle", gain: 0.13, delay: 0 });
    this._tone({ freq: 300, endFreq: 200, duration: 0.075, type: "triangle", gain: 0.13, delay: 0.08 });
  }

  playCheck() {
    this._tone({ freq: 520, endFreq: 440, duration: 0.12, type: "sine", gain: 0.14, delay: 0 });
    this._tone({ freq: 680, endFreq: 520, duration: 0.14, type: "sine", gain: 0.11, delay: 0.08 });
  }

  playPromote() {
    this._tone({ freq: 330, duration: 0.08, type: "triangle", gain: 0.12, delay: 0 });
    this._tone({ freq: 440, duration: 0.08, type: "triangle", gain: 0.12, delay: 0.07 });
    this._tone({ freq: 660, duration: 0.16, type: "triangle", gain: 0.14, delay: 0.14 });
  }

  playGameOver() {
    this._tone({ freq: 392, duration: 0.14, type: "sine", gain: 0.13, delay: 0 });
    this._tone({ freq: 330, duration: 0.16, type: "sine", gain: 0.12, delay: 0.12 });
    this._tone({ freq: 262, duration: 0.28, type: "sine", gain: 0.14, delay: 0.26 });
  }
}

export const soundEngine = new SoundEngine();
