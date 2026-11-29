// Every sound in Skyfall Isle is synthesised in the browser — no audio files.
export class SoundKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoise();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  makeNoise() {
    const length = Math.floor(this.ctx.sampleRate * 1.6);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.7 + white * 0.3;
      data[i] = last;
    }
    return buffer;
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, freqEnd = null, delay = 0 } = {}) {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.02, dur * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { freq = 800, q = 0.8, gain = 0.25, type = 'lowpass', delay = 0 } = {}) {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.03, dur * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  ui() {
    this.tone(540, 0.06, { type: 'triangle', gain: 0.08 });
  }

  mine(blockId) {
    const pitch = 70 + (blockId % 5) * 16;
    this.noise(0.1, { freq: 1500 - (blockId % 4) * 180, gain: 0.24 });
    this.tone(pitch, 0.13, { type: 'triangle', gain: 0.16, freqEnd: pitch * 0.55 });
  }

  place() {
    this.noise(0.06, { freq: 2200, gain: 0.12, type: 'highpass' });
    this.tone(210, 0.09, { type: 'square', gain: 0.055, freqEnd: 150 });
  }

  deny() {
    this.tone(120, 0.09, { type: 'square', gain: 0.05 });
    this.tone(96, 0.11, { type: 'square', gain: 0.05, delay: 0.1 });
  }

  collect() {
    this.tone(740, 0.16, { type: 'sine', gain: 0.16 });
    this.tone(988, 0.2, { type: 'sine', gain: 0.13, delay: 0.07 });
    this.tone(1480, 0.34, { type: 'triangle', gain: 0.09, delay: 0.14 });
    this.noise(0.22, { freq: 4200, gain: 0.05, type: 'highpass', delay: 0.04 });
  }

  crumble() {
    this.noise(1.4, { freq: 320, q: 0.6, gain: 0.42, type: 'lowpass' });
    this.noise(0.7, { freq: 900, gain: 0.14, type: 'bandpass', delay: 0.15 });
    this.tone(58, 1.1, { type: 'sine', gain: 0.22, freqEnd: 32 });
    this.tone(70, 0.6, { type: 'triangle', gain: 0.1, freqEnd: 44, delay: 0.2 });
  }

  fall() {
    this.tone(520, 0.7, { type: 'sine', gain: 0.13, freqEnd: 85 });
    this.noise(0.5, { freq: 1200, gain: 0.1, type: 'bandpass' });
  }

  jump() {
    this.tone(300, 0.1, { type: 'sine', gain: 0.05, freqEnd: 380 });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this.tone(f, 0.5, { type: 'triangle', gain: 0.14, delay: i * 0.13 });
      this.tone(f * 2, 0.3, { type: 'sine', gain: 0.04, delay: i * 0.13 });
    });
    this.tone(1046.5, 1.4, { type: 'sine', gain: 0.08, delay: 0.7 });
  }
}
