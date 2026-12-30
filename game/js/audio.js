// Sound effects and a little tune per planet, all made with the Web Audio API.
export class Audio {
  constructor() {
    this.ctx = null; this.on = true; this.music = null; this.grind = null;
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.on ? 0.55 : 0;
    this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    this.mus = this.ctx.createGain(); this.mus.gain.value = 0.22; this.mus.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (this.pendingSong) this.song(this.pendingSong);
  }

  get ready() { return this.ctx && this.ctx.state === 'running'; }

  toggle() {
    this.on = !this.on;
    if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.55 : 0, this.ctx.currentTime, 0.05);
    return this.on;
  }

  tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0, dest) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }

  hiss(dur, freq = 1200, vol = 0.3, q = 1, slideTo = 0, delay = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  play(name, k = 0) {
    switch (name) {
      case 'jump': this.tone(300, 0.15, 'square', 0.08, 2.2); break;
      case 'djump': this.tone(420, 0.18, 'square', 0.08, 2.4); this.hiss(0.2, 3000, 0.08, 2, 6000); break;
      case 'land': this.hiss(0.1, 400, 0.15, 1); break;
      case 'swing': this.hiss(0.14, 1500, 0.12, 2, 600); break;
      case 'smash': this.hiss(0.25, 700, 0.5, 0.8, 200); this.tone(110, 0.18, 'triangle', 0.3, 0.5); break;
      case 'clank': this.tone(900, 0.12, 'square', 0.1, 0.8); this.tone(1350, 0.1, 'triangle', 0.08); break;
      case 'boom': this.hiss(0.7, 300, 0.8, 0.5, 60); this.tone(70, 0.5, 'sawtooth', 0.35, 0.4); break;
      case 'tick': this.tone(1200, 0.05, 'square', 0.06); break;
      case 'nut': this.tone(1100 + Math.min(k, 20) * 40, 0.08, 'sine', 0.12); this.tone(1650 + Math.min(k, 20) * 60, 0.06, 'sine', 0.06, 0, 0.03); break;
      case 'gear': [0, 4, 7, 12, 16].forEach((s, i) => this.tone(523 * 2 ** (s / 12), 0.35, 'triangle', 0.15, 0, i * 0.08)); break;
      case 'check': [0, 7, 12].forEach((s, i) => this.tone(659 * 2 ** (s / 12), 0.25, 'sine', 0.15, 0, i * 0.07)); break;
      case 'bounce': this.tone(200, 0.3, 'sine', 0.25, 4); break;
      case 'zip': this.hiss(0.5, 800, 0.25, 1.5, 3000); this.tone(500, 0.3, 'sine', 0.08, 2); break;
      case 'fall': this.tone(600, 0.6, 'triangle', 0.15, 0.25); break;
      case 'goal': [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => this.tone(392 * 2 ** (s / 12), 0.3, 'square', 0.09, 0, i * 0.11)); break;
      case 'blast': this.hiss(0.34, 900, 0.7, 0.6, 120); this.tone(150, 0.2, 'sawtooth', 0.25, 0.35); [0, 4, 7].forEach((s) => this.tone(233 * 2 ** (s / 12), 0.22, 'square', 0.05, 0.8)); break;
      case 'rivet': this.hiss(0.05, 2600, 0.16, 2, 900); this.tone(520 + Math.random() * 90, 0.05, 'square', 0.07, 0.4); break;
      case 'chip': this.tone(1500 + Math.random() * 500, 0.05, 'triangle', 0.07, 0.8); break;
      case 'thump': this.tone(95, 0.28, 'sine', 0.5, 2.2); this.hiss(0.14, 500, 0.35, 1, 160); break;
      case 'swap': this.tone(300, 0.16, 'sine', 0.2, 5); this.tone(1500, 0.16, 'sine', 0.12, 0.2); break;
      case 'swapped': [0, 7, 12, 19].forEach((s, i) => this.tone(494 * 2 ** (s / 12), 0.16, 'sine', 0.13, 1.1, i * 0.035)); this.hiss(0.2, 3000, 0.12, 3, 800); break;
      case 'bubble': this.tone(280, 0.22, 'sine', 0.24, 2.6); break;
      case 'bubblecatch': this.tone(420, 0.3, 'sine', 0.2, 1.9); this.tone(640, 0.25, 'sine', 0.1, 1.7, 0.06); break;
      case 'bubblepop': this.tone(900, 0.06, 'sine', 0.25, 2.4); this.hiss(0.06, 4000, 0.2, 2); break;
      case 'boing': this.tone(170, 0.4, 'sine', 0.32, 3.6); this.tone(260, 0.3, 'triangle', 0.1, 3); break;
      case 'uhoh': [0, -3].forEach((s, i) => this.tone(620 * 2 ** (s / 12), 0.16, 'triangle', 0.18, 0.85, i * 0.17)); this.tone(700, 0.9, 'triangle', 0.13, 0.22, 0.5); break;
      case 'empty': this.tone(210, 0.05, 'square', 0.08, 0.7); this.tone(150, 0.05, 'square', 0.07, 0.8, 0.07); break;
      case 'wheel': this.hiss(0.12, 1400, 0.08, 2, 3000); this.tone(440, 0.1, 'sine', 0.08, 1.4); break;
      case 'pick': this.tone(740, 0.07, 'triangle', 0.14, 1.3); this.hiss(0.05, 3500, 0.08, 3); break;
      case 'strike': this.tone(330 * (1 + (k || 1) * 0.25), 0.3, 'triangle', 0.3, 0.8); this.tone(990 * (1 + (k || 1) * 0.25), 0.2, 'sine', 0.12); this.hiss(0.12, 900, 0.3, 1); break;
      case 'door': this.hiss(0.7, 500, 0.3, 1, 1400); this.tone(120, 0.6, 'sawtooth', 0.08, 1.8); this.tone(880, 0.14, 'square', 0.07, 1.5); break;
      case 'press': this.hiss(0.3, 220, 0.5, 0.8, 70); this.tone(62, 0.25, 'triangle', 0.35, 0.6); break;
      case 'power': this.tone(70, 3.2, 'sawtooth', 0.14, 7); this.hiss(3.4, 200, 0.3, 0.8, 3200); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone(262 * 2 ** (s / 12), 0.7, 'triangle', 0.14, 0, 0.9 + i * 0.28)); break;
      case 'zone': [0, 7].forEach((s, i) => this.tone(392 * 2 ** (s / 12), 0.4, 'triangle', 0.12, 0, i * 0.12)); break;
      case 'dot': [0, 5, 3, 8].forEach((s, i) => this.tone(1200 * 2 ** (s / 12), 0.05, 'square', 0.035, 1.2, i * 0.07)); break;
      case 'alert': this.tone(700, 0.1, 'square', 0.08, 1.6); this.tone(1050, 0.12, 'square', 0.07, 1.3, 0.09); break;
      case 'wind': for (let i = 0; i < 7; i++) this.tone(500 + i * 90, 0.04, 'square', 0.05, 0, i * 0.07); break;
      case 'bonk': this.tone(180, 0.22, 'triangle', 0.35, 0.5); this.tone(620, 0.3, 'sine', 0.12, 0.7); break;
      case 'skid': this.hiss(0.3, 1800, 0.14, 2, 700); break;
      case 'spring': this.tone(160, 0.28, 'triangle', 0.22, 3.4); break;
      case 'drill': this.tone(180, 0.5, 'sawtooth', 0.06, 3); break;
      case 'dive': this.tone(1300, 0.45, 'sawtooth', 0.06, 0.4); this.hiss(0.4, 2400, 0.1, 2, 700); break;
      case 'pop': this.hiss(0.22, 1200, 0.45, 0.8, 300); this.tone(420, 0.2, 'square', 0.1, 0.3); [0, 5, 9].forEach((s, i) => this.tone(700 * 2 ** (s / 12), 0.12, 'triangle', 0.1, 0, 0.06 + i * 0.05)); break;
      case 'ouch': this.tone(520, 0.22, 'square', 0.12, 0.45); this.hiss(0.12, 500, 0.3, 1); break;
      case 'heart': [0, 5, 12].forEach((s, i) => this.tone(587 * 2 ** (s / 12), 0.2, 'sine', 0.16, 0, i * 0.06)); break;
      case 'menu': this.tone(880, 0.06, 'square', 0.05); break;
      case 'slam': this.hiss(0.4, 250, 0.6, 0.7, 80); this.tone(80, 0.3, 'triangle', 0.35, 0.5); break;
    }
  }

  grinding(on) {
    if (!this.ready) return;
    if (on && !this.grind) {
      const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 3;
      const g = this.ctx.createGain(); g.gain.value = 0.09;
      s.connect(f); f.connect(g); g.connect(this.sfx); s.start();
      this.grind = { s, g };
    } else if (!on && this.grind) {
      this.grind.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      this.grind.s.stop(this.ctx.currentTime + 0.2); this.grind = null;
    }
  }

  // A simple loop: bass, arpeggio and soft chords in the planet's scale.
  song(m) {
    this.stopSong();
    if (!this.ctx) { this.pendingSong = m; return; }
    this.pendingSong = m;
    const ctx = this.ctx, beat = 60 / m.bpm, step = beat / 2;
    const prog = [0, 3, 4, 2];
    const note = (deg, oct = 0) => { const sc = m.scale, n = sc.length; const o = Math.floor(deg / n); return m.root * 2 ** ((sc[((deg % n) + n) % n] + 12 * (o + oct)) / 12); };
    let i = 0, next = ctx.currentTime + 0.1;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(this.mus);
    const voice = (f, t, d, type, vol) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + d + 0.05);
    };
    const tick = () => {
      while (next < ctx.currentTime + 0.3) {
        const bar = Math.floor(i / 16) % prog.length, pos = i % 16, root = prog[bar];
        if (pos % 4 === 0) voice(note(root, -2), next, beat * 1.6, 'triangle', 0.5);
        if (pos % 8 === 6) voice(note(root + 4, -2), next, beat * 0.6, 'triangle', 0.35);
        const arp = [0, 2, 4, 7, 4, 2, 5, 4][pos % 8];
        voice(note(root + arp, 0), next, step * 0.9, m.wave, m.wave === 'sine' ? 0.22 : 0.09);
        if (pos === 0) for (const d of [0, 2, 4]) voice(note(root + d, -1), next, beat * 7.5, 'sine', 0.08);
        if (pos % 4 === 2) {
          const s = ctx.createBufferSource(); s.buffer = this.noise;
          const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
          const g = ctx.createGain(); g.gain.setValueAtTime(0.12, next); g.gain.exponentialRampToValueAtTime(0.0001, next + 0.05);
          s.connect(f); f.connect(g); g.connect(this.mus); s.start(next, Math.random()); s.stop(next + 0.06);
        }
        next += step; i++;
      }
    };
    tick();
    this.music = setInterval(tick, 100);
  }

  stopSong() { if (this.music) clearInterval(this.music); this.music = null; }
}
