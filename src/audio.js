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
  // --- armas: cada uma tem voz própria, feita em camadas (estalo, corpo, água, cauda) num canal saturado ---
  bus(v, drive = 2, wet = 0) { const c = this.c, g = c.createGain(), w = c.createWaveShaper(), o = c.createGain(); const k = this.curves ||= {}; w.curve = k[drive] ||= Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * drive) / Math.tanh(drive)); o.gain.value = v; g.connect(w).connect(o).connect(this.out); if (wet) { const e = c.createGain(); e.gain.value = wet; o.connect(e).connect(this.echo); } return g; }
  // tom com curva de altura [f0, f1] em t, dentro de um canal; a = ataque
  osc(b, f0, f1, t, v, { at = 0, type = 'sine', a = .002, hold = 0, fm = 0, ratio = 1.5 } = {}) { const c = this.c, n = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), e = n + hold + t; o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, e); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); if (hold) g.gain.setValueAtTime(v, n + a + hold); g.gain.exponentialRampToValueAtTime(.0001, e); if (fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f0 * ratio; mg.gain.setValueAtTime(f0 * fm, n); mg.gain.exponentialRampToValueAtTime(1, e); m.connect(mg).connect(o.frequency); m.start(n); m.stop(e); } o.connect(g).connect(b); o.start(n); o.stop(e + .02); }
  air(b, type, f0, f1, q, t, v, at = 0, a = .001) { const n = this.c.currentTime + at, s = this.src(n), l = this.c.createBiquadFilter(), g = this.c.createGain(); l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f0, n); l.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0001, n + a + t); s.connect(l).connect(g).connect(b); s.stop(n + a + t + .02); }
  fire(i, k = 0) { if (this.c) this['w' + i](k, .96 + Math.random() * .08); }
  // Droplet: estalo seco, soco curto e uma gota que "pinga" para cima
  w0(k, r) { const b = this.bus(.62, 2.6, .22); this.air(b, 'highpass', 5200, 2600, .7, .022, .9); this.osc(b, 340 * r, 62, .11, 1); this.air(b, 'bandpass', 2300 * r, 520, 1.1, .1, .75); this.osc(b, 520 * r, 1750 * r, .075, .42, { at: .035, a: .006 }); this.osc(b, 900 * r, 2500 * r, .05, .16, { at: .085, a: .005 }); }
  // Squirt: jato contínuo; cada tiro só mantém a torneira aberta, com gorgolejo por cima
  w1(k, r) {
    const c = this.c, n = c.currentTime; if (!this.jet) { const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2700; f.Q.value = .9; h.type = 'peaking'; h.frequency.value = 850; h.Q.value = 3; h.gain.value = 13; l.frequency.value = 17; lg.gain.value = 650; l.connect(lg).connect(f.frequency); l.start(); g.gain.value = 0; s.connect(f).connect(h).connect(g).connect(this.out); s.start(); this.jet = g; this.jetT = -1; }
    const g = this.jet.gain; if (n - this.jetT > .2) { const b = this.bus(.3, 2); this.air(b, 'bandpass', 900, 3400, 1.2, .08, .9); this.osc(b, 260, 700, .07, .5); } this.jetT = n; g.cancelScheduledValues(n); g.setTargetAtTime(.3, n, .012); g.setTargetAtTime(0, n + .075, .035);
    if (Math.random() < .55) { const f = (420 + Math.random() * 700) * r; this.tone(f, f * 1.7, .045, .05); }
  }
  // Tide: pistão de água; batida grave e alternada, com um tique mecânico
  w2(k, r) { const e = this.tp = !this.tp, m = e ? 1 : .89, b = this.bus(.3, 3); this.osc(b, 230 * m * r, 58, .075, 1.1); this.air(b, 'bandpass', 1500 * m * r, 420, 1, .07, .95); this.air(b, 'highpass', 6500, 4000, .7, .014, .55); this.osc(b, 1350 * m, 1150 * m, .018, .22, { type: 'square', at: .038 }); this.osc(b, 380 * r, 820 * r, .045, .24, { at: .022, a: .005 }); }
  // Pulse: três pulsos elétricos que sobem; o último ressoa
  w3(k, r) { const p = [1, 1.122, 1.335][k % 3], end = k % 3 === 2, b = this.bus(.34, 2.2, end ? .5 : .12); this.osc(b, 1180 * p, 250 * p, end ? .19 : .1, .8, { fm: 1.4, ratio: 1.5 }); this.osc(b, 210 * p, 70, .08, .9); this.air(b, 'highpass', 4800, 2500, .8, .03, .5); if (end) { this.osc(b, 1568, 1560, .3, .13, { at: .03, a: .01 }); this.osc(b, 600, 1500, .1, .25, { at: .06, a: .01 }); } }
  // Hydro: calibre 12; estouro, subgrave, enxurrada e a bomba "chac-chac"
  w4(k, r) { const b = this.bus(.78, 3.2, .3); this.air(b, 'highpass', 3000, 1300, .6, .05, 1); this.air(b, 'lowpass', 3800 * r, 130, .8, .34, 1.5); this.osc(b, 165 * r, 34, .36, 1.5); this.osc(b, 90, 40, .2, .7, { type: 'triangle' }); this.air(b, 'bandpass', 1500, 520, .8, .42, .4, .07, .04); for (let i = 0; i < 5; i++) this.osc(b, 300 + Math.random() * 500, 900 + Math.random() * 900, .05, .1, { at: .14 + i * .035, a: .008 }); this.clack(.3, 1500); this.clack(.44, 2100); }
  // Iris: chicote supersônico, cauda que se afasta e a recarga subindo
  w5(k, r) { const b = this.bus(.62, 3.4, .75); this.air(b, 'highpass', 8000, 1800, .8, .045, 1.2); this.osc(b, 2900 * r, 130, .1, .9); this.osc(b, 125, 32, .42, 1.3); this.air(b, 'lowpass', 5200, 240, .9, .5, .75); this.air(b, 'bandpass', 3600, 700, 5, .75, .5, .06, .03); const h = this.bus(.1, 1.5); this.osc(h, 320, 1280, .34, .5, { at: .48, type: 'triangle', a: .12 }); this.osc(h, 1976, 1976, .16, .5, { at: .84 }); }
  clack(at, f) { if (!this.c) return; const c = this.c, n = c.currentTime + at, s = this.src(n), b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = 2.5; b.frequency.value = f; g.gain.setValueAtTime(.45, n); g.gain.exponentialRampToValueAtTime(.0001, n + .06); s.connect(b).connect(g).connect(this.out); s.stop(n + .08); this.tone(f * .3, f * .2, .04, .12, 'square', at); }
  pop() { this.tone(900, 180, .09, .2, 'triangle'); this.noise(2400, .7, .12, .25, 'highpass', 5000); } beep(k) { this.tone(780 * k, 780 * k, .06, .09, 'square'); }
  tick() { this.tone(1250, 1320, .05, .045); } select() { this.tone(880, 880, .12, .1, 'triangle'); this.tone(1320, 1320, .3, .09, 'sine', .07, true); }
  swap() { this.tone(520, 880, .07, .08); this.noise(2600, 2, .05, .1); }
  crack() { this.noise(5200, 2, .05, .22, 'highpass'); this.tone(2600 + Math.random() * 1600, 1900, .12, .05, 'triangle'); }
  smash(k = .6) { this.noise(3000, .6, .5, .5 * k, 'highpass', 6500); this.noise(700, .8, .8, .5 * k, 'lowpass', 180); for (let i = 0; i < 12; i++) this.tone(1800 + Math.random() * 4200, 1500 + Math.random() * 3000, .1 + Math.random() * .3, .045 * k, 'sine', Math.random() * .4, true); }
  jump(k = 0) { this.tone(300 + k * 130, 640 + k * 200, .16, .13); } land() { this.noise(260, 1, .12, .2, 'lowpass'); } step() { this.noise(900, 1.5, .04, .035); }
  dash() { this.noise(700, .8, .28, .3, 'bandpass', 2600); } pad() { this.tone(240, 1250, .4, .2, 'sine', 0, true); } hurt() { this.tone(230, 90, .25, .25, 'triangle'); } empty() { this.tone(190, 170, .06, .08, 'square'); }
  boom() { this.noise(420, .7, .6, .6, 'lowpass', 90); this.tone(170, 45, .5, .4); for (let i = 0; i < 5; i++) this.tone(500 + i * 170, 1100 + i * 200, .1, .06, 'sine', i * .04); }
  chime(n = [523, 784, 1047, 1318]) { n.forEach((f, i) => this.tone(f, f, 1.1, .1, 'sine', i * .11, true)); }
  // cada trilha toca num canal próprio; trocar de tela abaixa o canal antigo sem cortar o som
  quiet() { if (!this.c || !this.mus) return; const m = this.mus, n = this.c.currentTime; m.gain.cancelScheduledValues(n); m.gain.setValueAtTime(m.gain.value, n); m.gain.linearRampToValueAtTime(0, n + .7); setTimeout(() => m.disconnect(), 6000); this.mus = null; }
  music(k = 'jogo') {
    if (!this.c || this.c.state !== 'running') return; const c = this.c; if (!this.mus) { this.mus = c.createGain(); this.mus.connect(this.out); this.wetM = c.createGain(); this.wetM.gain.value = .5; this.mus.connect(this.wetM).connect(this.echo); this.next = c.currentTime + .25; this.bar = 0; }
    if (c.currentTime > this.next + 1) this.next = c.currentTime + .1; if (c.currentTime < this.next - .35) return; this.next += k === 'menu' ? this.lounge(this.next, this.bar++) : this.calm(this.next, this.bar++);
  }
  note(f, at, t, v, type = 'sine', a = .006) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + t); o.connect(g).connect(this.mus); o.start(at); o.stop(at + t + .03); }
  calm(at, b) { const ch = [[261.6, 329.6, 392, 493.9], [220, 329.6, 392, 523.3], [174.6, 261.6, 349.2, 440], [196, 293.7, 392, 440]][b % 4]; ch.forEach(f => this.note(f / 2, at, 4.4, .035, 'triangle')); for (let i = 0; i < 8; i++) if (Math.random() < .75) this.note(ch[(i * 3 + b + 1) % 4] * 2, at + i * .5, .7, .022); return 4; }
  // música do menu: bossa leve em Fá, 16 compassos em volta; marimba na melodia, piano elétrico nos contratempos, baixo e chocalho
  lounge(at, b) {
    const q = 60 / 104, e = q / 2, hz = m => 440 * 2 ** ((m - 69) / 12), B = b % 16, sw = i => at + i * e + (i & 1 ? e * .12 : 0);
    // [baixo, acorde]; notas em MIDI
    const [r, ch] = [[41, [57, 60, 64, 67]], [38, [57, 60, 65, 69]], [43, [58, 62, 65, 69]], [36, [58, 62, 64, 69]], [45, [55, 60, 64, 67]], [38, [54, 60, 64, 69]], [43, [58, 62, 65, 70]], [36, [58, 62, 65, 69]]][B % 8];
    const M = [[0, 72, 3, 76, 6, 79], [1, 77, 3, 76, 4, 72], [0, 74, 3, 77, 6, 81], [2, 79, 5, 76], [0, 79, 2, 76, 5, 72], [1, 74, 3, 78, 6, 81], [0, 82, 3, 81, 5, 77, 7, 74], [2, 76, 4, 72], [0, 84, 3, 81, 4, 79, 6, 76], [1, 77, 4, 81], [0, 82, 2, 81, 3, 77, 6, 74], [1, 79, 4, 82], [0, 81, 3, 79, 6, 76], [0, 78, 3, 81, 5, 84], [0, 82, 2, 79, 4, 77, 6, 74], [1, 76, 3, 79, 4, 77]][B];
    for (let i = 0; i < M.length; i += 2) { const f = hz(M[i + 1]), t = sw(M[i]); this.note(f, t, 1.1, .085, 'sine', .004); this.note(f * 3.98, t, .16, .022, 'sine', .002); this.note(f / 2, t, .5, .02, 'triangle'); }
    for (const [i, l] of [[0, 1.5], [3, .9], [6, 1.1]]) for (const m of ch) { const f = hz(m), t = sw(i); this.note(f, t, l, .021, 'triangle', .012); this.note(f * 2.003, t, l * .6, .008, 'sine', .01); }
    for (const [i, m, v] of [[0, r, .15], [3, r + 7, .1], [4, r + 7, .12], [7, r, .08]]) { this.note(hz(m), sw(i), .75, v, 'sine', .012); this.note(hz(m) * 2, sw(i), .4, v * .25, 'triangle', .01); }
    const hit = (t, f, v, l) => { const c = this.c, s = c.createBufferSource(), n = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; n.type = 'bandpass'; n.frequency.value = f; n.Q.value = 1.4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + l); s.connect(n).connect(g).connect(this.mus); s.start(t, Math.random()); s.stop(t + l + .02); };
    if (b > 1) for (let i = 0; i < 8; i++) hit(sw(i), 7000, i & 1 ? .02 : .034, .07); if (b > 3) for (const i of B & 1 ? [2, 5] : [0, 3, 6]) this.note(1650, sw(i), .045, .03, 'triangle', .001);
    return q * 4;
  }
}
