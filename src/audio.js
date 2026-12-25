// Todo o som é sintetizado: nenhum arquivo de áudio.
export class Audio {
  constructor() { this.v = .6; }
  start() {
    if (this.c) return this.c.resume();
    const c = this.c = new AudioContext(); this.out = c.createGain(); this.out.gain.value = this.v; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    const len = c.sampleRate * 2, b = this.nb = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const dl = this.echo = c.createDelay(1), fb = c.createGain(), eg = c.createGain(); dl.delayTime.value = .29; fb.gain.value = .42; eg.gain.value = .3; dl.connect(fb).connect(dl); dl.connect(eg).connect(this.out);
    const sea = this.src(0), lp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 480; g.gain.value = .05; lfo.frequency.value = .12; lg.gain.value = .03; lfo.connect(lg).connect(g.gain); lfo.start(); sea.loop = true; sea.connect(lp).connect(g).connect(this.out);
    this.next = c.currentTime + .2; this.bar = 0;
  }
  volume(v) { this.v = v; if (this.out) this.out.gain.value = v; }
  src(at) { const s = this.c.createBufferSource(); s.buffer = this.nb; s.start(at, Math.random()); return s; }
  tone(f0, f1, t, v, type = 'sine', at = 0, wet = false) { if (!this.c) return; const c = this.c, n = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .006); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g).connect(this.out); if (wet) g.connect(this.echo); o.start(n); o.stop(n + t + .02); }
  noise(f, qv, t, v, type = 'bandpass', f1 = f) { if (!this.c) return; const c = this.c, n = c.currentTime, s = this.src(n), b = c.createBiquadFilter(), g = c.createGain(); b.type = type; b.Q.value = qv; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(b).connect(g).connect(this.out); s.stop(n + t); }
  shoot(k = 1, w = 1) { const l = .09 * Math.sqrt(w); this.noise(1800 * k, 1.2, l, .2 + w * .025, 'bandpass', 700 * k); this.tone((620 + Math.random() * 120) * k, 240 * k, l, .12 + w * .012); if (w > 3) this.noise(300, .8, .25, .3, 'lowpass', 80); }
  // beber: goles que sobem de tom conforme o tanque enche
  gulp(k) { const f = 210 + k * 330; this.tone(f, f * 1.75, .085, .17); this.tone(f * 2.1, f * 3, .05, .05, 'sine', .03); if (Math.random() < .5) this.noise(700 + k * 900, 3, .07, .07); }
  full() { this.tone(988, 988, .5, .11, 'sine', 0, true); this.tone(1480, 1480, .7, .09, 'sine', .08, true); }
  flood() { this.noise(500, .7, .8, .3, 'lowpass', 1500); for (let i = 0; i < 7; i++) this.tone(220 + i * 65, 400 + i * 110, .1, .17, 'sine', i * .065); [659, 880, 1319].forEach((f, i) => this.tone(f, f, .7, .09, 'sine', .42 + i * .07, true)); }
  heal() { [392, 494, 587, 784].forEach((f, i) => { this.tone(f, f, .8, .12, 'triangle', i * .075, true); this.tone(f * 2, f * 2, .5, .04, 'sine', i * .075, true); }); }
  shotgun() { this.noise(1500, .6, .34, .75, 'lowpass', 110); this.noise(3200, .8, .1, .4, 'highpass', 1600); this.tone(150, 42, .3, .5); this.clack(.3, 1500); this.clack(.44, 2100); }
  clack(at, f) { if (!this.c) return; const c = this.c, n = c.currentTime + at, s = this.src(n), b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = 2.5; b.frequency.value = f; g.gain.setValueAtTime(.45, n); g.gain.exponentialRampToValueAtTime(.0001, n + .06); s.connect(b).connect(g).connect(this.out); s.stop(n + .08); this.tone(f * .3, f * .2, .04, .12, 'square', at); }
  pop() { this.tone(900, 180, .09, .2, 'triangle'); this.noise(2400, .7, .12, .25, 'highpass', 5000); } beep(k) { this.tone(780 * k, 780 * k, .06, .09, 'square'); }
  swap() { this.tone(520, 880, .07, .08); this.noise(2600, 2, .05, .1); }
  crack() { this.noise(5200, 2, .05, .22, 'highpass'); this.tone(2600 + Math.random() * 1600, 1900, .12, .05, 'triangle'); }
  smash(k = .6) { this.noise(3000, .6, .5, .5 * k, 'highpass', 6500); this.noise(700, .8, .8, .5 * k, 'lowpass', 180); for (let i = 0; i < 12; i++) this.tone(1800 + Math.random() * 4200, 1500 + Math.random() * 3000, .1 + Math.random() * .3, .045 * k, 'sine', Math.random() * .4, true); }
  jump(k = 0) { this.tone(300 + k * 130, 640 + k * 200, .16, .13); } land() { this.noise(260, 1, .12, .2, 'lowpass'); } step() { this.noise(900, 1.5, .04, .035); }
  dash() { this.noise(700, .8, .28, .3, 'bandpass', 2600); } pad() { this.tone(240, 1250, .4, .2, 'sine', 0, true); } hurt() { this.tone(230, 90, .25, .25, 'triangle'); } empty() { this.tone(190, 170, .06, .08, 'square'); }
  boom() { this.noise(420, .7, .6, .6, 'lowpass', 90); this.tone(170, 45, .5, .4); for (let i = 0; i < 5; i++) this.tone(500 + i * 170, 1100 + i * 200, .1, .06, 'sine', i * .04); }
  chime(n = [523, 784, 1047, 1318]) { n.forEach((f, i) => this.tone(f, f, 1.1, .1, 'sine', i * .11, true)); }
  music() { if (!this.c || this.c.currentTime < this.next - .3) return; const ch = [[261.6, 329.6, 392, 493.9], [220, 329.6, 392, 523.3], [174.6, 261.6, 349.2, 440], [196, 293.7, 392, 440]][this.bar++ % 4], at = this.next - this.c.currentTime; ch.forEach(f => { this.tone(f / 2, f / 2, 4.4, .035, 'triangle', at); }); for (let i = 0; i < 8; i++) if (Math.random() < .75) this.tone(ch[(i * 3 + this.bar) % 4] * 2, ch[(i * 3 + this.bar) % 4] * 2, .7, .022, 'sine', at + i * .5, true); this.next += 4; }
}
