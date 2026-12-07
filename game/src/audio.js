// audio.js — every sound is synthesized with WebAudio: no files, no network.
// One job: whistle, kick thump, tackle thud and a crowd that roars on goals.

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdNodes = null;
  }

  /** Browsers only allow audio after a user gesture: call on first input. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.startCrowdBed();
    } catch {
      this.ctx = null; // no audio available: the game stays silent, never crashes
    }
  }

  get on() { return !!this.ctx && !this.muted; }

  toggleMute() {
    this.muted = !this.muted;
    if (this.crowdGain) this.crowdGain.gain.value = this.muted ? 0 : 0.035;
    return this.muted;
  }

  /** A low looping filtered-noise bed: the crowd murmuring through the match. */
  startCrowdBed() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.crowdGain = gain;
    this.crowdNodes = { src, filter };
  }

  /** Short tone burst. `type` is an oscillator type, `slide` bends the pitch. */
  blip(freq, dur, type = 'sine', vol = 0.2, slide = 0) {
    if (!this.on) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Filtered noise burst, for kicks, thuds and the crowd's roar. */
  noise(dur, vol, freq = 800, type = 'lowpass') {
    if (!this.on) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  /** A boot on the ball: soft pass, hard shot. */
  kick(hard) {
    if (hard) {
      this.noise(0.12, 0.5, 900);
      this.blip(140, 0.1, 'triangle', 0.25, -60);
    } else {
      this.noise(0.07, 0.3, 1200);
      this.blip(190, 0.07, 'triangle', 0.18, -40);
    }
  }

  /** Ball hitting the woodwork: a bright metallic ping. */
  post() {
    this.blip(1180, 0.16, 'square', 0.1, -500);
    this.blip(1760, 0.1, 'sine', 0.06, -300);
  }

  tackle() {
    this.noise(0.14, 0.45, 500);
    this.blip(90, 0.12, 'sine', 0.3, -30);
  }

  /** Referee's whistle: `blasts` of 1 (goal / restart), 2 (kick-off) or 3 (full time). */
  whistle(blasts = 1) {
    if (!this.on) return;
    const gap = 0.28;
    for (let i = 0; i < blasts; i++) {
      const at = i * gap;
      setTimeout(() => this.blip(2350, 0.22, 'square', 0.08), at * 1000);
      setTimeout(() => this.blip(2450, 0.22, 'square', 0.05), (at + 0.02) * 1000);
    }
  }

  /** The crowd erupts: a swell of noise plus a rising cheer tone. */
  cheer() {
    if (!this.on) return;
    this.noise(1.6, 0.55, 1400, 'bandpass');
    this.blip(520, 0.7, 'sawtooth', 0.05, 260);
    this.blip(660, 0.7, 'sawtooth', 0.04, 220);
    if (this.crowdGain) {
      const g = this.crowdGain.gain;
      const t = this.ctx.currentTime;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.14, t + 0.15);
      g.linearRampToValueAtTime(0.035, t + 2.2);
    }
  }

  /** Tiny UI click for menu actions. */
  click() {
    this.blip(880, 0.05, 'sine', 0.12);
  }
}
