// NEON CLASH — sound: synthesized WebAudio effects only, no audio files.
// The AudioContext is created/resumed on the first user gesture only;
// every method is a no-op until then (and while muted).
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx && this.ctx.state === 'suspended' && !m) void this.ctx.resume();
  }

  tone(freq, dur, type, gain, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain, filterFreq) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t0);
  }

  punch() { this.noise(0.09, 0.5, 1800); this.tone(170, 0.08, 'square', 0.22, 90); }
  kick() { this.noise(0.13, 0.6, 1200); this.tone(120, 0.13, 'square', 0.3, 55); }
  fire() { this.tone(320, 0.22, 'sawtooth', 0.18, 880); this.noise(0.18, 0.2, 3200); }
  block() { this.tone(920, 0.06, 'triangle', 0.25, 700); this.noise(0.05, 0.18, 4200); }
  jump() { this.tone(280, 0.14, 'sine', 0.16, 620); }
  land() { this.noise(0.06, 0.22, 700); }
  ko() { this.tone(220, 0.55, 'sawtooth', 0.32, 42); this.noise(0.5, 0.4, 900); }
  round() { this.tone(520, 0.1, 'triangle', 0.25); setTimeout(() => this.tone(660, 0.12, 'triangle', 0.25), 110); }
  fight() { this.tone(440, 0.09, 'square', 0.22, 440); setTimeout(() => this.tone(880, 0.16, 'square', 0.26, 880), 100); }
  click() { this.tone(760, 0.05, 'triangle', 0.2, 760); }
  mega() { this.tone(240, 0.3, 'sawtooth', 0.22, 1400); this.noise(0.25, 0.25, 5000); }
}
