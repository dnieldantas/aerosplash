// Todo o som é sintetizado: nenhum arquivo de áudio.
import { WEAPONS } from './weapons.js';
// Canais de volume: cada som passa pelo canal do seu método; o que não está na lista vai para "efeitos"
const CANAL = { music: 'musica', fire: 'armas', jet: 'armas', empty: 'armas', swap: 'armas', boom: 'armas', shoot: 'inimigos', beep: 'inimigos', late: 'inimigos', uivo: 'inimigos', step: 'passos', land: 'passos', sink: 'mar', surf: 'mar', splash: 'mar' };
export class Audio {
  constructor() {
    this.vol = { geral: .6, musica: 1, armas: 1, inimigos: 1, passos: 1, mar: 1, efeitos: 1 };
    for (const k in CANAL) { const f = this[k]; this[k] = (...a) => this.em(CANAL[k], () => f.apply(this, a)); }
    this.foe = new Proxy(this, { get: (_, k) => (...a) => this.em('inimigos', () => this[k](...a)) }); // audio.foe.x() toca x no canal dos inimigos
  }
  // roda f com as saídas trocadas para as do canal; um som chamado por outro fica no canal de quem chamou
  em(canal, f) { if (!this.ch || this.preso) return f(); const { out, echo } = this; this.preso = true; this.out = this.ch[canal].seco; this.echo = this.ch[canal].eco; try { return f(); } finally { this.out = out; this.echo = echo; this.preso = false; } }
  // som num ponto do mapa: v é o volume pela distância; lado vai de -1 (esquerda) a 1 (direita)
  longe(v, lado, f) {
    if (!this.c || this.preso) return; const c = this.c, k = this.ch.inimigos, p = c.createStereoPanner(), g = c.createGain(), e = c.createGain(), { out, echo } = this; g.gain.value = v; e.gain.value = v; p.pan.value = Math.max(-.85, Math.min(.85, lado)); g.connect(p).connect(k.seco); e.connect(k.eco);
    this.preso = true; this.out = g; this.echo = e; try { f(this); } finally { this.out = out; this.echo = echo; this.preso = false; } setTimeout(() => { p.disconnect(); g.disconnect(); e.disconnect(); }, 4000);
  }
  start() {
    if (this.c) return this.c.resume();
    const c = this.c = new AudioContext(), M = this.geral = c.createGain(), comp = c.createDynamicsCompressor(); M.connect(comp).connect(c.destination); this.olho = c.createAnalyser(); this.olho.fftSize = 32768; this.prova = new Float32Array(32768); /* mais longo que uma volta do eco */ M.connect(this.olho);
    const len = c.sampleRate * 2, b = this.nb = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const dl = c.createDelay(1), fb = c.createGain(), eg = c.createGain(); dl.delayTime.value = .29; fb.gain.value = .42; eg.gain.value = .3; dl.connect(fb).connect(dl); dl.connect(eg).connect(M);
    this.ch = {}; for (const k in this.vol) if (k !== 'geral') { const seco = c.createGain(), eco = c.createGain(); seco.connect(M); eco.connect(dl); this.ch[k] = { seco, eco }; } this.out = this.ch.efeitos.seco; this.echo = this.ch.efeitos.eco; for (const k in this.vol) this.volume(k, this.vol[k]);
    const sea = this.src(0), lp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 480; g.gain.value = .05; lfo.frequency.value = .12; lg.gain.value = .03; lfo.connect(lg).connect(g.gain); lfo.start(); sea.loop = true; sea.connect(lp).connect(g).connect(this.ch.mar.seco);
    this.next = c.currentTime + .2; this.bar = 0;
  }
  // nos canais o ganho é o quadrado do controle, que soa mais uniforme ao ouvido: 50% são 12 dB a menos
  volume(k, v) { this.vol[k] = v; if (!this.ch) return; if (k === 'geral') this.geral.gain.value = v; else this.ch[k].seco.gain.value = this.ch[k].eco.gain.value = v * v; }
  // amostra de cada canal, para ajustar o volume de ouvido
  amostra(k) { if (!this.c) return; if (k === 'musica') { if (!this.mus) this.em(k, () => this.chime([349, 440, 523])); } else if (k === 'armas') this.fire(0); else if (k === 'inimigos') this.shoot(.8, 2); else if (k === 'passos') for (let i = 0; i < 4; i++) setTimeout(() => this.step(), i * 140); else if (k === 'mar') this.splash(.6, true); else if (k === 'efeitos') this.ping(); else this.select(); }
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
  fire(i, k = 0, mudo = 0) { const [v, tom] = WEAPONS[i].som; if (this.c) { const r = tom * (.96 + Math.random() * .08); mudo ? this.sopro(WEAPONS[i], v, r) : this['w' + v](k, r); } } // a voz e o tom vêm da ficha da arma
  /* Com silenciador o estouro dá lugar a outro som, agudo, curto e seco: o gás que escapa ("pfft"), um assobio que despenca ("thwip") e o mecanismo, que antes sumia atrás do tiro, batendo logo depois.
     Sem grave e sem eco. h: 0 nas armas rápidas, 1 nas pesadas, que sopram por mais tempo e batem o ferrolho; cada voz tem sua altura */
  sopro(w, v, r) {
    const h = Math.min(1, Math.max(0, (w.cd - .09) / .7)), m = r * (1.14 - h * .26) * (.93 + v * 7 % 5 * .035), b = this.bus(.17 + h * .07, 1.5);
    this.air(b, 'bandpass', 5600 * m, 2700 * m, .8, .05 + h * .07, 1.5); this.air(b, 'highpass', 7600, 5600, .7, .09 + h * .12, .42, .012, .008); this.osc(b, 3100 * m, 1050 * m, .04 + h * .03, .55); this.osc(b, 430 * m, 210, .035, .4);
    for (const [t, f, a] of h > .45 ? [[.13, 3000, .9], [.2, 3900, 1.1]] : [[.04, 4300, .8], [.066, 3300, .65]]) { this.air(b, 'bandpass', f * m, f * m * .9, 7, .02, a * 2, t); this.osc(b, f * 1.31 * m, f * 1.3 * m, .035, .09, { at: t, type: 'triangle' }); }
  }
  // Droplet: tiro de pistola com silenciador; estalo, soco no peito, sopro de pressão e o ferrolho voltando
  w0(k, r) { const b = this.bus(.72, 3.6, .2); this.air(b, 'highpass', 4200, 1800, .7, .018, 1.3); this.osc(b, 190 * r, 46, .13, 1.5); this.air(b, 'lowpass', 5200 * r, 320, .9, .11, 1.5); this.air(b, 'bandpass', 1700 * r, 750, 1, .06, 1); this.osc(b, 1500 * r, 210, .045, .45); this.air(b, 'bandpass', 2600, 1100, .7, .2, .16, .05, .02); this.air(b, 'bandpass', 3400, 2900, 3, .02, .5, .075); this.air(b, 'bandpass', 2300, 1900, 3, .025, .42, .115); }
  // ruído branco estéreo para o jato; a forma do som vem dos filtros, então criar isto custa poucos milissegundos
  spray() { const c = this.c, n = c.sampleRate * 3 | 0, B = c.createBuffer(2, n, c.sampleRate); for (let h = 0; h < 2; h++) { const d = B.getChannelData(h); for (let i = 0; i < n; i++) d[i] = Math.random() * .5 - .25; } return B; }
  // Squirt: um som só, contínuo; abre quando o gatilho é apertado e fecha quando é solto. Os disparos não tocam nada
  w1() {}
  jet(on) {
    if (!this.c || on === !!this.jetOn || (on && this.c.state !== 'running' && !this.c.startRendering)) return; this.jetOn = on; const c = this.c, n = c.currentTime;
    // água sob alta pressão num bico fino: chiado agudo, estreito e firme, sem grave nem borbulho; o bico assobia de leve
    if (!this.jetG) {
      const s = c.createBufferSource(), g = c.createGain(), F = (type, f, q, v = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = v; return b; };
      const hp = F('highpass', 1300, .6), body = F('peaking', 3400, .9, 8), top = F('lowpass', 9500, .5), nz = F('bandpass', 2500, 9), ng = c.createGain(); ng.gain.value = .9; s.buffer = this.spray(); s.loop = true; g.gain.value = 0;
      s.connect(hp).connect(body).connect(top).connect(g); s.connect(nz).connect(ng).connect(g); g.connect(this.out); s.start(); this.jetG = g.gain; this.jetF = [[body.frequency, 3400, 1500], [nz.frequency, 2500, 1100], [top.frequency, 9500, 2600]];
    }
    // a pressão sobe e cai depressa: abre com um "tss" e fecha seco
    for (const [a, v, t] of [[this.jetG, on ? .3 : 0, on ? .012 : .035], ...this.jetF.map(([a, x, y]) => [a, on ? x : y, on ? .03 : .05])]) { a.cancelAndHoldAtTime(n); a.setTargetAtTime(v, n, t); }
  }
  // prancha cortando a água: som contínuo que engrossa e clareia com a velocidade k (0 a 1) e chia na curva c (0 a 1); 0 é silêncio
  surf(k = 0, c = 0) {
    if (!this.c || (!k && !this.sfK) || (k && this.c.state !== 'running' && !this.c.startRendering)) return; const a = this.c, n = a.currentTime, B = (type, f, q) => { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    if (!this.sf) {
      const s = a.createBufferSource(), o = a.createGain(), hp = B('highpass', 130, .5), f = this.sf = { corpo: B('lowpass', 500, .5), chiado: B('bandpass', 2600, .6) }; s.buffer = this.spray(); s.loop = true; o.gain.value = 1; s.connect(hp);
      for (const x of ['corpo', 'chiado']) { const g = a.createGain(); g.gain.value = 0; hp.connect(f[x]).connect(g).connect(o); f['g' + x] = g.gain; }
      // marolas: duas ondas lentas e fora de passo fazem o volume respirar, sem virar um chiado parado
      for (const [h, v] of [[2.3, .16], [5.7, .1]]) { const l = a.createOscillator(), g = a.createGain(); l.frequency.value = h; g.gain.value = v; l.connect(g).connect(o.gain); l.start(); } o.connect(this.out); s.start(0, Math.random());
    }
    this.sfK = k; const f = this.sf, v = Math.min(1, k); for (const [p, x] of [[f.gcorpo, v ** .8 * 1.9], [f.gchiado, v * v * (.26 + c * .3)], [f.corpo.frequency, 380 + v * 900], [f.chiado.frequency, 1700 + v * 700 + c * 600]]) p.setTargetAtTime(x, n, k ? .07 : .05);
  }
  // queda na água: pancada, espirro que se abre e gotas caindo de volta; com a prancha, o casco estala antes. k: força (0 a 1)
  splash(k = .6, casco = false) {
    if (!this.c) return; const b = this.bus(.3 + k * .3, 1.5, .1), r = .92 + Math.random() * .16; if (casco) { this.air(b, 'bandpass', 900 * r, 420, 1.1, .05, 1.5); this.osc(b, 210 * r, 88, .09, .8); }
    this.osc(b, 125 * r, 44, .17, .5 + k * .5); this.air(b, 'lowpass', 1500 * r, 280, .6, .26, 1.4, .01, .008); this.air(b, 'bandpass', 1900 * r, 3300, .5, .34 + k * .22, .6, .035, .05); this.air(b, 'highpass', 4300, 2600, .5, .5 + k * .3, .1, .1, .09);
    for (let i = 0, n = 5 + k * 6 | 0; i < n; i++) { const f = 480 + Math.random() * 900; this.osc(b, f, f * 1.7, .045, .07 + Math.random() * .06, { at: .22 + Math.random() * .45, a: .006 }); }
  }
  // Tide: pistão de água; batida grave e alternada, com um tique mecânico
  w2(k, r) { const e = this.tp = !this.tp, m = e ? 1 : .89, b = this.bus(.3, 3); this.osc(b, 230 * m * r, 58, .075, 1.1); this.air(b, 'bandpass', 1500 * m * r, 420, 1, .07, .95); this.air(b, 'highpass', 6500, 4000, .7, .014, .55); this.osc(b, 1350 * m, 1150 * m, .018, .22, { type: 'square', at: .038 }); this.osc(b, 380 * r, 820 * r, .045, .24, { at: .022, a: .005 }); }
  // Pulse: três pulsos elétricos que sobem; o último ressoa
  w3(k, r) { const p = [1, 1.122, 1.335][k % 3], end = k % 3 === 2, b = this.bus(.34, 2.2, end ? .5 : .12); this.osc(b, 1180 * p, 250 * p, end ? .19 : .1, .8, { fm: 1.4, ratio: 1.5 }); this.osc(b, 210 * p, 70, .08, .9); this.air(b, 'highpass', 4800, 2500, .8, .03, .5); if (end) { this.osc(b, 1568, 1560, .3, .13, { at: .03, a: .01 }); this.osc(b, 600, 1500, .1, .25, { at: .06, a: .01 }); } }
  // Surge: calibre 12 de bombear; estouro, subgrave, enxurrada e a bomba "chac-chac"
  w4(k, r) { const b = this.bus(.78, 3.2, .3); this.air(b, 'highpass', 3000, 1300, .6, .05, 1); this.air(b, 'lowpass', 3800 * r, 130, .8, .34, 1.5); this.osc(b, 165 * r, 34, .36, 1.5); this.osc(b, 90, 40, .2, .7, { type: 'triangle' }); this.air(b, 'bandpass', 1500, 520, .8, .42, .4, .07, .04); for (let i = 0; i < 5; i++) this.osc(b, 300 + Math.random() * 500, 900 + Math.random() * 900, .05, .1, { at: .14 + i * .035, a: .008 }); this.clack(.3, 1500); this.clack(.44, 2100); }
  // snipers: chicote supersônico, cauda que se afasta e a recarga subindo
  w5(k, r) { const b = this.bus(.62, 3.4, .75); this.air(b, 'highpass', 8000, 1800, .8, .045, 1.2); this.osc(b, 2900 * r, 130, .1, .9); this.osc(b, 125, 32, .42, 1.3); this.air(b, 'lowpass', 5200, 240, .9, .5, .75); this.air(b, 'bandpass', 3600, 700, 5, .75, .5, .06, .03); const h = this.bus(.1, 1.5); this.osc(h, 320, 1280, .34, .5, { at: .48, type: 'triangle', a: .12 }); this.osc(h, 1976, 1976, .16, .5, { at: .84 }); }
  // Geyser: estalo de metal que canta e um jorro de vapor subindo
  w6(k, r) { const b = this.bus(.62, 3, .3); this.air(b, 'highpass', 4200, 2200, .8, .022, 1.2); this.osc(b, 330 * r, 95, .12, 1.3); this.osc(b, 940 * r, 900 * r, .26, .42, { type: 'triangle', at: .01, fm: .8, ratio: 1.41 }); this.air(b, 'bandpass', 1200, 4600, 2.5, .3, .55, .05, .05); }
  // submetralhadoras: estalo curto e leve
  w7(k, r) { const e = this.tq = !this.tq, m = (e ? 1 : .94) * r, b = this.bus(.24, 2.8); this.osc(b, 310 * m, 85, .05, 1); this.air(b, 'bandpass', 2300 * m, 800, 1.1, .045, .9); this.air(b, 'highpass', 7200, 4600, .7, .011, .5); this.osc(b, 700 * m, 1250 * m, .03, .2, { at: .014, a: .004 }); }
  // Fizz: bolhas saindo; cada disparo é um "blup" de altura diferente
  w8(k, r) { const b = this.bus(.2, 1.6), f = (420 + Math.random() * 620) * r; this.osc(b, f, f * 2.1, .05, .8, { a: .006 }); this.osc(b, f * .6, f * 1.5, .04, .4, { at: .02, a: .006 }); this.air(b, 'bandpass', 3000, 2000, 1.2, .035, .22); }
  // metralhadoras: batida pesada e úmida
  w9(k, r) { const e = this.tm = !this.tm, m = (e ? 1 : .92) * r, b = this.bus(.42, 3.4, .08); this.osc(b, 165 * m, 42, .11, 1.4); this.air(b, 'lowpass', 3200 * m, 260, .9, .1, 1.2); this.air(b, 'highpass', 5200, 3000, .7, .018, .6); this.osc(b, 940 * m, 760 * m, .022, .2, { type: 'square', at: .05 }); }
  // Heron: chicotada aguda e limpa, com eco e o ferrolho no fim
  w10(k, r) { const b = this.bus(.6, 2.4, .8); this.air(b, 'highpass', 5200, 3800, .9, .035, 1.6); this.osc(b, 3400 * r, 520 * r, .11, 1); this.osc(b, 260 * r, 110, .09, .7); this.air(b, 'bandpass', 3000, 1300, 5, .4, .5, .04, .02); this.clack(.24, 2600); this.clack(.36, 1900); }
  // Hydro: respingo largo, que se espalha em várias gotas
  w11(k, r) { const b = this.bus(.6, 2.6, .12); this.osc(b, 135 * r, 58, .13, 1.1); this.air(b, 'bandpass', 1050 * r, 640, .9, .15, 1.9); for (let i = 0; i < 6; i++) this.air(b, 'bandpass', 1500 + Math.random() * 2200, 1200, 3, .035, .75, .03 + i * .022); this.clack(.15, 3100); }
  // Typhoon: baque oco do tubo e o jorro que leva o foguete embora
  w12(k, r) { const b = this.bus(.72, 3, .35); this.osc(b, 150 * r, 36, .3, 1.5); this.air(b, 'lowpass', 2400 * r, 200, .8, .3, 1.3); this.air(b, 'bandpass', 700, 3000, .8, .7, .6, .05, .06); this.osc(b, 340 * r, 900 * r, .4, .16, { at: .05, a: .08 }); this.clack(.02, 700); }
  // Marlin: a lâmina corta o ar, com um brilho de vidro
  w13(k, r) { const b = this.bus(.34, 1.8, .15); this.air(b, 'bandpass', 900 * r, 4200 * r, 1.4, .17, 1.3, .06); this.air(b, 'highpass', 5200, 7600, .8, .12, .4, .05, .03); this.osc(b, 2100 * r, 2600 * r, .16, .1, { at: .04, a: .03 }); }
  // Reef: empurrão pesado
  w14(k, r) { const b = this.bus(.42, 2, .15); this.air(b, 'lowpass', 500 * r, 1500 * r, .8, .2, 1.2, .05); this.osc(b, 130 * r, 70, .18, .8, { a: .02 }); }
  // Current: batida cheia e redonda, com um anel metálico curto no fim
  w15(k, r) { const b = this.bus(.32, 2.2, .14); this.osc(b, 270 * r, 120, .09, 1.1); this.osc(b, 700 * r, 690 * r, .13, .55, { type: 'triangle', at: .006, fm: .6, ratio: 2.7 }); this.air(b, 'bandpass', 850 * r, 520, 1.4, .07, .9); this.air(b, 'highpass', 5000, 3500, .7, .012, .5); }
  // Rapids: seco e rasgado, quase sem grave, como lona rasgando
  w16(k, r) { const e = this.tr = !this.tr, m = (e ? 1.08 : .95) * r, b = this.bus(.27, 5); this.air(b, 'bandpass', 3100 * m, 1900 * m, 2.2, .055, 1.5); this.osc(b, 520 * m, 170, .035, .8, { type: 'sawtooth' }); this.air(b, 'highpass', 8000, 6000, .8, .02, .7, .012); }
  // Drizzle: pingo de agulha: um "pi" fino e muito curto
  w17(k, r) { const p = [1, 1.19, .89][(this.td = (this.td || 0) + 1) % 3] * r, b = this.bus(.26, 1.8, .05); this.osc(b, 1500 * p, 620 * p, .04, 1); this.osc(b, 3000 * p, 1400 * p, .022, .35); this.air(b, 'highpass', 6800, 5200, .8, .016, .6); }
  // Monsoon: tambor grande: pancada funda e oca, com o tambor girando atrás
  w18(k, r) { const b = this.bus(.5, 2.4, .2); this.osc(b, 98 * r, 47, .2, 1.6); this.osc(b, 196 * r, 120, .1, .5, { type: 'triangle' }); this.air(b, 'lowpass', 700 * r, 160, 1.2, .16, 1.3); for (const t of [.045, .075]) this.air(b, 'bandpass', 1250, 1000, 6, .016, .9, t); }
  // Crystal: vidro que estala e canta
  w19(k, r) { const b = this.bus(.4, 1.5, .55); this.air(b, 'highpass', 7000, 4200, .8, .02, 1.1); this.osc(b, 240 * r, 70, .1, .9); [[1320, .5, .34], [2110, .34, .26], [3480, .2, .16]].forEach(([f, v, t]) => this.osc(b, f * r, f * r * .995, t, v, { a: .001 })); }
  // Abyss: canhão do fundo do mar: estalo, uma onda grave longa e bolhas subindo
  w20(k, r) { const b = this.bus(.78, 3.4, .8); this.air(b, 'highpass', 3000, 700, .7, .05, 1.3); this.osc(b, 88 * r, 24, .85, 1.7); this.osc(b, 176 * r, 40, .3, .9, { type: 'triangle' }); this.air(b, 'lowpass', 1500, 90, .9, .95, 1.4); for (let i = 0; i < 6; i++) this.osc(b, 160 + i * 45, 380 + i * 90, .07, .22, { at: .3 + i * .07, a: .012 }); this.clack(.75, 700); this.clack(.95, 1000); }
  // o escudo parou um golpe: vidro grosso cheio de água, mais grave quando o golpe é forte (k: 0 a 1); e o corte da faca que acertou
  aparou(k = .3) { if (!this.c) return; const b = this.bus(.3 + k * .3, 2.2, .25), f = 760 - k * 330; this.osc(b, f, f * .92, .24, .8, { a: .002 }); this.osc(b, f * 2.41, f * 2.3, .14, .35, { a: .002 }); this.osc(b, 150, 60, .1 + k * .1, .9); this.air(b, 'bandpass', 2600, 1400, 1, .06, .6); }
  cortou() { if (!this.c) return; const b = this.bus(.5, 2.6, .15); this.air(b, 'highpass', 2600, 6400, .8, .09, 1.2); this.osc(b, 520, 120, .11, 1.1); this.osc(b, 2700, 1900, .12, .25, { type: 'triangle' }); }
  // recarga: 0 o recipiente sai, 1 entra um cartucho, 2 encaixa e o líquido assenta. Arma pesada soa mais grave
  pente(k, leve = 1) { if (!this.c) return; const f = leve ** 2; if (k === 0) { this.clack(0, 1500 * f); this.clack(.09, 1050 * f); this.tone(520 * f, 260 * f, .14, .07, 'sine', .06); } else if (k === 1) { this.clack(0, 1900 * f); this.tone(420 * f, 900 * f, .08, .1); } else { this.tone(340 * f, 980 * f, .22, .09); this.clack(.16, 1300 * f); this.clack(.25, 2200 * f); } }
    clack(at, f) { if (!this.c) return; const c = this.c, n = c.currentTime + at, s = this.src(n), b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = 2.5; b.frequency.value = f; g.gain.setValueAtTime(.45, n); g.gain.exponentialRampToValueAtTime(.0001, n + .06); s.connect(b).connect(g).connect(this.out); s.stop(n + .08); this.tone(f * .3, f * .2, .04, .12, 'square', at); }
  estalo(k) { this.tone(1150 * k, 320 * k, .06, .16, 'triangle'); this.noise(3200 * k, .8, .05, .12, 'highpass', 5200); } // bolha do cenário: k mais alto para as pequenas
  pop() { this.tone(900, 180, .09, .2, 'triangle'); this.noise(2400, .7, .12, .25, 'highpass', 5000); } beep(k) { this.tone(780 * k, 780 * k, .06, .09, 'square'); }
  tick() { this.tone(1250, 1320, .05, .045); } select() { this.tone(880, 880, .12, .1, 'triangle'); this.tone(1320, 1320, .3, .09, 'sine', .07, true); }
  swap() { this.tone(520, 880, .07, .08); this.noise(2600, 2, .05, .1); }
  // nascente se abrindo: água que sobe borbulhando; k 0 é o ronco grave dos chefes, d a distância até o jogador
  nasce(k, d = 0) {
    const v = Math.max(0, 1 - d / 55); if (!v) return; if (!k) { this.noise(90, .7, 1.7, .55, 'lowpass', 420); this.tone(38, 92, 1.6, .4 * v); for (let i = 0; i < 9; i++) this.tone(120 + i * 26, 260 + i * 50, .14, .09 * v, 'sine', .25 + i * .15); return; }
    this.noise(420 * k, .8, .75, .1 * v, 'lowpass', 1500 * k); for (let i = 0; i < 5; i++) this.tone((230 + i * 85) * k, (400 + i * 130) * k, .1, .075 * v, 'sine', .06 + i * .13);
  }
  // golfinho. Assobio: um tom puro que sobe, treme e cai, com um sopro de oitava; k é a altura, d a duração
  assobio(k = 1, d = .7, v = 1) {
    if (!this.c) return; const c = this.c, n = c.currentTime, b = this.bus(.15 * v, 1.4, .5), N = 48, f = new Float32Array(N), g = new Float32Array(N), f0 = 1500 * k, a = Math.random() * 6; for (let i = 0; i < N; i++) { const x = i / (N - 1); f[i] = f0 * (1 + .85 * Math.sin(x * 2.6) ** 2 + .05 * Math.sin(x * d * 62 + a) * Math.sin(3.14 * x) - .2 * x); g[i] = Math.min(1, x * 9) * (1 - x) ** .7 * (.75 + .25 * Math.sin(x * d * 38)); }
    for (const [m, q] of [[1, .8], [2, .13]]) { const o = c.createOscillator(), G = c.createGain(); o.frequency.setValueCurveAtTime(f.map(x => x * m), n, d); G.gain.value = 0; G.gain.setValueCurveAtTime(g.map(x => x * q), n, d); o.connect(G).connect(b); o.start(n); o.stop(n + d + .02); } this.air(b, 'bandpass', f0 * 2, f0 * 1.4, 6, d * .8, .16);
  }
  // estalidos do sonar: aceleram até virar um rangido, como quem mira
  estalos(d = .7, v = 1) { if (!this.c) return; const b = this.bus(.2 * v, 2, .25); for (let t = 0, i = 0; t < d && i < 40; i++) { const x = t / d; this.air(b, 'bandpass', 2600 + x * 2200, 1900, 5, .016, .5 + x * .7, t); this.osc(b, 1700 + x * 900, 700, .014, .3, { at: t }); t += .085 * (1 - x) ** 1.3 + .014; } }
  // pulso do sonar: um "pim" redondo que se afasta
  sonar(k = 1) { if (!this.c) return; const b = this.bus(.34, 1.6, .7); this.osc(b, 940 * k, 900 * k, .75, .7, { a: .004 }); this.osc(b, 1880 * k, 1790 * k, .4, .16, { a: .004 }); this.osc(b, 160, 52, .22, .9); }
  // corpo grande caindo na água
  mergulho(k = 1) { if (!this.c) return; const b = this.bus(.42 * k, 2.2, .3); this.osc(b, 120, 34, .42, 1.3); this.air(b, 'lowpass', 2200, 200, .7, .6, 1.2, .01, .012); this.air(b, 'bandpass', 1500, 3400, .5, .85, .55, .06, .08); for (let i = 0; i < 9; i++) { const f = 300 + Math.random() * 700; this.osc(b, f, f * 1.8, .06, .09, { at: .3 + Math.random() * .7, a: .008 }); } }
  // onda gigante chegando: ronco que cresce por d segundos, passa e se desfaz
  onda(d = 3) { if (!this.c) return; const b = this.bus(.42, 1.8, .2); this.air(b, 'lowpass', 160, 900, .6, d * .7, 1.1, 0, d * .75); this.air(b, 'bandpass', 900, 2600, .5, d * .6, .3, d * .15, d * .7); this.osc(b, 44, 62, d * .6, .6, { a: d * .5 }); }
  cristal(k = 1, v = 1) { [1568, 2349, 3136].forEach((f, i) => this.tone(f * k, f * k * .998, .5 - i * .1, .07 * v, 'sine', i * .012, true)); }
  // tropas do golfinho: água-viva carrega e descarrega, baiacu incha, solta espinhos, guincha e murcha, caranguejo estala a garra
  carrega(d = 1) { if (!this.c) return; const b = this.bus(.16, 3, .25); this.osc(b, 70, 340, d, .7, { type: 'sawtooth', a: d * .8, fm: 40, ratio: .5 }); this.osc(b, 900, 2600, d, .22, { a: d * .9, fm: 300, ratio: 3 }); for (let t = .1; t < d; t += .13 * (1.1 - t / d)) this.air(b, 'highpass', 4200, 6500, 2, .03, .35 + t * .4, t); }
  choque() { if (!this.c) return; const b = this.bus(.42, 3.5, .35); this.air(b, 'highpass', 2200, 7000, .7, .4, 1.1); this.osc(b, 180, 42, .35, 1.1, { type: 'sawtooth' }); for (let i = 0; i < 9; i++) this.air(b, 'bandpass', 1500 + Math.random() * 5000, 900, 3, .035, 1, i * .035 + Math.random() * .02); this.osc(b, 2400, 500, .22, .3, { fm: 900, ratio: 2.7 }); }
  bolha(k = 1) { if (!this.c) return; const b = this.bus(.22, 1.5, .2); this.osc(b, 260 * k, 560 * k, .14, .8, { a: .01 }); this.osc(b, 420 * k, 820 * k, .1, .4, { at: .07 }); }
  infla(d = .8) { if (!this.c) return; const b = this.bus(.24, 1.8, .12); this.air(b, 'bandpass', 500, 1700, 1.6, d, .8, 0, d * .5); for (let i = 0; i < 4; i++) this.osc(b, 240 + i * 90, 380 + i * 130, d * .22, .5, { at: i * d * .24, a: .03, type: 'triangle' }); }
  espinhos() { if (!this.c) return; const b = this.bus(.36, 2.4, .25); this.osc(b, 520, 90, .16, 1); this.air(b, 'highpass', 5200, 2600, .8, .18, .9); for (let i = 0; i < 6; i++) this.osc(b, 2600 + Math.random() * 1500, 1900, .07, .22, { at: .02 + i * .016, type: 'triangle' }); }
  guincho(k = 1, d = .16) { if (!this.c) return; const b = this.bus(.13, 1.6, .15); this.osc(b, 720 * k, 1180 * k, d, .8, { type: 'triangle', a: .015, fm: 60, ratio: .06 }); this.osc(b, 1440 * k, 2360 * k, d, .22, { a: .015 }); }
  chia(d = 1.1) { if (!this.c) return; const b = this.bus(.2, 2.4, .1); for (let t = 0; t < d; t += .034) { const u = t / d; this.air(b, 'bandpass', 1250 - u * 700 + Math.sin(t * 26) * 260, 700 - u * 300, 3.5, .03, .9 * (1 - u * .7), t); this.osc(b, (300 - u * 140) * (1 + .18 * Math.sin(t * 26)), 170 - u * 60, .028, .42 * (1 - u * .6), { at: t, type: 'square' }); } }
  pinca(k = 1) { if (!this.c) return; const b = this.bus(.3, 2.2, .18); for (const [t, f] of [[0, 1], [.055, .8]]) { this.air(b, 'bandpass', 2300 * k * f, 1700 * k * f, 4, .035, 1, t); this.osc(b, 760 * k * f, 420 * k * f, .04, .6, { at: t, type: 'triangle' }); } }
  // John Frutiger: pistola de água com silenciador, clique da arma, moeda, escorregão, motor e a voz de quem leva um golpe
  pistola(k = 1, abafado = false) { if (!this.c) return; if (abafado) return this.abafado(k); const b = this.bus(.4, 2.6, .2); this.air(b, 'bandpass', 2600 * k, 900 * k, 1.1, .07, 1.3); this.osc(b, 420 * k, 90 * k, .09, 1.1); this.air(b, 'highpass', 5200, 3000, .7, .13, .35, .015); this.osc(b, 1500 * k, 620 * k, .05, .3, { at: .01 }); }
  // com silenciador: baque surdo, sopro curto e grave e só o ferrolho batendo
  abafado(k = 1) { const b = this.bus(.5, 1.8, .06); this.osc(b, 170 * k, 52, .1, 1.3); this.air(b, 'lowpass', 1500 * k, 220, .8, .1, 1.5); this.air(b, 'bandpass', 760 * k, 380, 1.1, .16, .5, .008, .012); this.air(b, 'bandpass', 2700, 2300, 4, .018, .3, .07); this.air(b, 'bandpass', 1900, 1600, 4, .022, .26, .105); }
  clique(k = 1) { if (!this.c) return; const b = this.bus(.3, 2, .12); for (const [t, f] of [[0, 1], [.07, 1.35]]) { this.air(b, 'bandpass', 3100 * k * f, 2300 * k * f, 5, .028, 1.2, t); this.osc(b, 1700 * k * f, 1100 * k * f, .03, .35, { at: t, type: 'triangle' }); } }
  moeda(k = 1, v = 1) { if (!this.c) return; const b = this.bus(.2 * v, 1.4, .5); [2093, 3340, 4710, 6270].forEach((f, i) => this.osc(b, f * k, f * k * .998, .9 - i * .16, .6 / (i + 1), { fm: 14, ratio: .004 })); this.air(b, 'highpass', 6000, 7000, 1, .02, .5); }
  risco(d = .6) { if (!this.c) return; const b = this.bus(.3, 1.8, .1); this.air(b, 'bandpass', 900, 380, .8, d, 1, 0, .03); this.air(b, 'highpass', 3600, 1800, .7, d * .8, .35, 0, .03); this.osc(b, 120, 70, d * .7, .35, { a: .03 }); }
  motor(d = 1, k = 1) { if (!this.c) return; const b = this.bus(.17, 3.2, .1); this.osc(b, 62 * k, 176 * k, d, .9, { type: 'sawtooth', a: d * .25, fm: 26, ratio: .5 }); this.osc(b, 124 * k, 352 * k, d, .3, { type: 'square', a: d * .3 }); this.air(b, 'bandpass', 320, 1100, 1.4, d, .5, 0, d * .5); }
  gemido(k = 1, d = .22) { if (!this.c) return; const c = this.c, n = c.currentTime, b = this.bus(.26, 2, .16), o = c.createOscillator(), e = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(168 * k, n); o.frequency.exponentialRampToValueAtTime(92 * k, n + d); e.gain.setValueAtTime(0, n); e.gain.linearRampToValueAtTime(1, n + .015); e.gain.setTargetAtTime(0, n + d * .5, d * .22); for (const [f0, f1, q, z] of [[640, 420, 5, 1.6], [1120, 860, 7, .9], [2500, 2300, 8, .25]]) { const F = c.createBiquadFilter(), G = c.createGain(); F.type = 'bandpass'; F.Q.value = q; F.frequency.setValueAtTime(f0, n); F.frequency.linearRampToValueAtTime(f1, n + d); G.gain.value = z; o.connect(F).connect(G).connect(e); } e.connect(b); this.air(b, 'bandpass', 900, 600, 1, d * .7, .22); o.start(n); o.stop(n + d + .25); }
  crack() { this.noise(5200, 2, .05, .22, 'highpass'); this.tone(2600 + Math.random() * 1600, 1900, .12, .05, 'triangle'); }
  smash(k = .6) { this.noise(3000, .6, .5, .5 * k, 'highpass', 6500); this.noise(700, .8, .8, .5 * k, 'lowpass', 180); for (let i = 0; i < 12; i++) this.tone(1800 + Math.random() * 4200, 1500 + Math.random() * 3000, .1 + Math.random() * .3, .045 * k, 'sine', Math.random() * .4, true); }
  // morte: tudo afunda num grave enquanto o vidro range; depois estoura e a água escorre
  dying() { if (!this.c) return; const b = this.bus(.5, 2, .5); this.osc(b, 220, 38, 1, .9); this.osc(b, 440, 415, .8, .2, { type: 'triangle', a: .05 }); this.air(b, 'bandpass', 400, 2600, 4, .8, .5, 0, .5); }
  shatter() { if (!this.c) return; const b = this.bus(.8, 2.6, .5); this.air(b, 'highpass', 2600, 6500, .6, .6, .9); this.osc(b, 130, 30, .6, 1.3); this.air(b, 'lowpass', 2600, 260, .8, 1.7, .9, .04, .06); this.smash(.8); for (let i = 0; i < 14; i++) this.tone(260 + Math.random() * 500, 600 + Math.random() * 800, .08, .07, 'sine', .3 + i * .1 + Math.random() * .06, true); [784, 622, 523, 392].forEach((f, i) => this.tone(f, f, 1.3, .07, 'sine', .9 + i * .28, true)); }
  // afundando: borbulho grave
  sink() { if (!this.c) return; this.noise(420, .8, .3, .22, 'lowpass', 160); for (let i = 0; i < 5; i++) { const f = 150 + Math.random() * 160; this.tone(f, f * 1.8, .09, .13, 'sine', i * .06 + Math.random() * .03); } }
  // alerta de quem afunda: dois bipes que caem, o corpo batendo e água na garganta. k de 0 (começou) a 1 (submerso): mais alto, agudo e urgente. Fica nos efeitos, para avisar mesmo com o mar mudo
  afunda(k = 0) {
    if (!this.c) return; const b = this.bus(.2 + k * .1, 1.8, .18), f = 660 * (1 + k * .22), F = this.c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 1900 + k * 1400; F.connect(b); this.osc(F, f, f * .98, .13, .55, { type: 'square', a: .006 }); this.osc(F, f * .707, f * .68, .17, .6, { type: 'square', at: .13, a: .006 });
    this.osc(b, 105, 46, .2, .9, { a: .004 }); for (let i = 0; i < 4; i++) { const g = 170 + Math.random() * 190; this.osc(b, g, g * 1.9, .07, .32, { at: .04 + i * .065 + Math.random() * .03, a: .01 }); }
  }
  // latido de brinquedo: um "au" curto com duas ressonâncias de garganta que abrem e fecham; k é a altura (chefe perto de .5, cães acima de 1)
  late(k = 1, v = 1) {
    if (!this.c) return; const b = this.bus(.34 * v, 2.4, .22), r = k * (.95 + Math.random() * .1), c = this.c, n = c.currentTime, t = .1 + .07 / k; for (const [f0, f1, q, g] of [[520, 980, 4, 1.5], [1250, 2100, 6, .8]]) { const F = c.createBiquadFilter(), G = c.createGain(); F.type = 'bandpass'; F.Q.value = q; const e = .7 + r * .3; F.frequency.setValueAtTime(f0 * e, n); F.frequency.linearRampToValueAtTime(f1 * e, n + t * .4); F.frequency.exponentialRampToValueAtTime(f0 * e * .8, n + t); G.gain.value = g; F.connect(G).connect(b); this.osc(F, 330 * r, 150 * r, t, 1.1, { type: 'sawtooth', a: .008 }); this.air(F, 'bandpass', 1500, 700, .7, t * .7, .7); }
    this.osc(b, 210 * r, 85 * r, t, .7, { a: .004 }); if (k < .8) this.osc(b, 90, 38, .3, .9);
  }
  // latido robótico dos cães: o "au" sobe depressa e cai, com garganta e ar; junto, a mesma melodia em degraus de meio tom, picotada e num tubo curto, e um bipe ao fechar a boca. k: altura; v: volume
  latido(k = 1, v = 1) {
    if (!this.c) return; const c = this.c, n = c.currentTime, r = k * (.95 + Math.random() * .1), t = .1 + .06 / k, b = this.bus(.17 * v, 2, .16), e = .7 + r * .3, alto = 560 * r, pts = [[0, .55], [.22, 1], [.5, .82], [1, .4]];
    const w = this.lata ||= c.createPeriodicWave(new Float32Array(16), Float32Array.from({ length: 16 }, (_, i) => i % 2 ? 1 / i ** .8 : i ? .12 / i : 0)), garg = c.createGain();
    for (const [f0, f1, q, z] of [[560, 1000, 3.5, 1.5], [1300, 2000, 5, .9]]) { const F = c.createBiquadFilter(), G = c.createGain(); F.type = 'bandpass'; F.Q.value = q; F.frequency.setValueAtTime(f0 * e, n); F.frequency.linearRampToValueAtTime(f1 * e, n + t * .35); F.frequency.exponentialRampToValueAtTime(f0 * e * .75, n + t); G.gain.value = z; garg.connect(F).connect(G).connect(b); }
    const env = p => { const g = c.createGain(); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(p, n + .009); g.gain.setValueAtTime(p, n + t * .45); g.gain.linearRampToValueAtTime(0, n + t); return g; }, voz = c.createOscillator(), vg = env(1); voz.type = 'sawtooth'; pts.forEach(([x, y], i) => i ? voz.frequency.exponentialRampToValueAtTime(alto * y, n + x * t) : voz.frequency.setValueAtTime(alto * y, n)); voz.connect(vg).connect(garg); this.air(garg, 'bandpass', 1600, 800, .7, t * .7, .8);
    const o = c.createOscillator(), og = env(.5), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), tubo = c.createDelay(.05), volta = c.createGain(); o.setPeriodicWave(w); for (let i = 0; i < 6; i++) { const x = i / 5; let j = 1; while (pts[j][0] < x) j++; const [a, u] = pts[j - 1], [d, y] = pts[j]; o.frequency.setValueAtTime(55 * 2 ** (Math.round(12 * Math.log2(alto * (u + (y - u) * (x - a) / (d - a)) / 55)) / 12), n + i / 6 * t); }
    am.gain.value = .6; l.type = 'square'; l.frequency.value = 62; lg.gain.value = .4; l.connect(lg).connect(am.gain); tubo.delayTime.value = .0043; volta.gain.value = .5; o.connect(og).connect(am); am.connect(b); am.connect(tubo); tubo.connect(volta).connect(tubo); tubo.connect(b);
    for (const x of [voz, o, l]) { x.start(n); x.stop(n + t + .02); } this.osc(b, 230 * r, 95 * r, t * .8, .5, { a: .004 }); this.osc(b, alto * 2, alto * 2, .028, .13, { type: 'square', at: t + .005, a: .003 });
  }
  /* Uivo, a partir de medidas de lobos (Palacios 2007, Hennelly 2017): uma voz só, de 150 a 1.000 Hz, que entra grave, quebra para
     cima num salto, ondula sem ficar parada e cai no fim. A garganta é de vogal, do "a" aberto ao "u" fechado, com ar misturado.
     Por cima, a metade robô: a mesma melodia em degraus de meio tom, com timbre metálico, e bipes ao ligar e ao desligar.
     k: altura; d: duração; coro: vozes que respondem depois. Devolve a função que cala tudo no meio */
  uivo(k = 1, d = 2.4, coro = 0) {
    if (!this.c) return; const c = this.c, n = c.currentTime, corta = c.createGain(), eco = c.createGain(); corta.connect(this.out); eco.gain.value = .3; corta.connect(eco).connect(this.echo);
    this.voz(corta, k, d, .2, n); for (let i = 0; i < coro; i++) this.voz(corta, 1.15 + i * .33 + Math.random() * .12, d * (.68 + Math.random() * .14), .075, n + d * .36 + i * .24 + Math.random() * .12);
    return () => corta.gain.setTargetAtTime(0, c.currentTime, .035);
  }
  voz(dest, k, d, v, n) {
    const c = this.c, R = (a, b) => a + (b - a) * Math.random(), N = Math.max(48, d * 90 | 0), pico = 500 * Math.pow(k, .8) * R(.96, 1.04), tq = Math.min(.1, .16 / d) * R(.8, 1.2), fases = [R(0, 6), R(0, 6), R(0, 6)];
    // altura ao longo do uivo, em fração do pico; entre tq e tq + um quadro está a quebra
    const P = [[0, .5], [tq, .62], [tq + .012, .85], [R(.2, .28), 1], [.42, .95], [.58, .985], [.78, .88], [.92, .7], [1, .48]], curva = x => { let i = 1; while (P[i][0] < x) i++; const [a, u] = P[i - 1], [b, w] = P[i], q = (x - a) / (b - a); return u + (w - u) * (.5 - .5 * Math.cos(Math.PI * q)); };
    const f = new Float32Array(N), g = new Float32Array(N); let tr = 0;
    for (let i = 0; i < N; i++) { const x = i / (N - 1), t = x * d, m = Math.sin(Math.PI * x); tr = tr * .8 + R(-1, 1) * .2; f[i] = pico * curva(x) * (1 + .012 * Math.sin(t * 7.5 + fases[0]) + .007 * Math.sin(t * 13 + fases[1]) + .011 * m * x * Math.sin(t * 31 + fases[2]) + .008 * tr); g[i] = Math.min(1, x / .09) ** 1.4 * Math.min(1, (1 - x) / .3) ** 1.3 * (.86 + .1 * Math.sin(t * 4.1 + fases[1]) + .08 * tr); }
    f[N - 1] = f[N - 2]; g[N - 1] = 0;
    // harmônicos que caem depressa: a nota principal domina, como na gravação de um uivo
    const w = this.gar ||= c.createPeriodicWave(new Float32Array(15), Float32Array.from({ length: 15 }, (_, i) => i && [1, .52, .3, .2, .12, .085, .06, .042, .03, .022, .016, .012, .009, .007][i - 1]));
    const o = c.createOscillator(), a = c.createGain(), ar = this.src(n), ag = c.createGain(), fim = c.createGain(), t = .55 + .45 / Math.pow(k, .35); o.setPeriodicWave(w); o.frequency.setValueCurveAtTime(f, n, d); a.gain.setValueAtTime(0, c.currentTime); a.gain.setValueCurveAtTime(g, n, d); fim.gain.value = v; ar.loop = true; ag.gain.value = .07; ar.connect(ag).connect(a); const vivo = c.createGain(); vivo.gain.value = .72; o.connect(vivo).connect(a);
    this.robo(a, f, n, d, pico);
    const direto = c.createBiquadFilter(), dg = c.createGain(); direto.type = 'lowpass'; direto.frequency.value = pico * 1.5; direto.Q.value = .5; dg.gain.value = .5; a.connect(direto).connect(dg).connect(fim); // o corpo da nota passa sem depender da vogal
    for (const [f0, f1, q, z] of [[680, 390, 2.2, 1.1], [1150, 960, 4, .85], [2500, 2300, 6, .22]]) { const F = c.createBiquadFilter(), G = c.createGain(); F.type = 'bandpass'; F.Q.value = q; F.frequency.setValueAtTime(f0 * t, n); F.frequency.setTargetAtTime(f1 * t, n + d * .12, d * .16); F.frequency.setTargetAtTime(f1 * .82 * t, n + d * .75, d * .12); G.gain.value = z; a.connect(F).connect(G).connect(fim); }
    fim.connect(dest); o.start(n); o.stop(n + d + .02); ar.stop(n + d + .02);
  }
  // metade robô do uivo: altura presa aos meios tons, trocada 15 vezes por segundo; tremor elétrico e um tubo curto dão o metal
  robo(dest, f, n, d, pico) {
    const c = this.c, w = this.lata ||= c.createPeriodicWave(new Float32Array(16), Float32Array.from({ length: 16 }, (_, i) => i % 2 ? 1 / i ** .8 : i ? .12 / i : 0)), o = c.createOscillator(), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), tubo = c.createDelay(.05), volta = c.createGain(), g = c.createGain();
    o.setPeriodicWave(w); const q = d * 15 | 0; for (let i = 0; i < q; i++) o.frequency.setValueAtTime(55 * 2 ** (Math.round(12 * Math.log2(f[i / q * (f.length - 1) | 0] / 55)) / 12), n + i / 15);
    am.gain.value = .62; l.type = 'square'; l.frequency.value = 47; lg.gain.value = .3; l.connect(lg).connect(am.gain); tubo.delayTime.value = .0052; volta.gain.value = .55; g.gain.value = .34; o.connect(am); am.connect(g); am.connect(tubo); tubo.connect(volta).connect(tubo); tubo.connect(g); g.connect(dest);
    for (const x of [o, l]) { x.start(n); x.stop(n + d + .02); }
    for (let i = 0; i < 3; i++) for (const [t, m] of [[.02 + i * .055, [1, 1.5, 2][i]], [d * .9 + i * .06, [1.5, 1, .75][i]]]) { const b = c.createOscillator(), v = c.createGain(); b.type = 'square'; b.frequency.value = pico * 2 * m; v.gain.setValueAtTime(0, n); v.gain.setValueAtTime(.16, n + t); v.gain.setTargetAtTime(0, n + t + .025, .008); b.connect(v).connect(dest); b.start(n + t); b.stop(n + t + .09); }
  }
  // tanque se refazendo: vidro que canta subindo, depois água enchendo num tom que sobe
  regrow(up) { if (!this.c) return; const b = this.bus(.3, 1.4, .5), d = up ? .6 : 0; if (up) { this.osc(b, 320, 1240, .7, .2, { a: .1 }); this.osc(b, 643, 2490, .7, .08, { a: .1 }); this.air(b, 'highpass', 3000, 8000, .7, .5, .18, 0, .2); } this.air(b, 'bandpass', 380, 1500, 1.6, 1.5, .55, d, .25); for (let i = 0; i < 9; i++) this.osc(b, 230 + i * 45, 420 + i * 85, .09, .14, { at: d + .1 + i * .15 + Math.random() * .05, a: .01 }); }
  ping() { this.tone(1175, 1175, .6, .06, 'sine', 0, true); this.tone(1760, 1760, .8, .05, 'sine', .07, true); }
  jump(k = 0) { this.tone(300 + k * 130, 640 + k * 200, .16, .13); } land() { this.noise(260, 1, .12, .2, 'lowpass'); }
  // passo: onde = 'grama' (terra fofa), 'piso' (batida oca) ou 'vidro' (toque que ressoa); k de 0 a 1 pela velocidade. Os pés alternam e nenhum passo sai igual
  step(onde = 'grama', k = .5) {
    if (!this.c) return; const p = this.pe = !this.pe, r = (p ? 1 : .9) * (.94 + Math.random() * .12), b = this.bus((.135 + k * .135) * (.85 + Math.random() * .3), onde === 'grama' ? 1.1 : 1.6, onde === 'grama' ? 0 : .12);
    // grama: pé afundando em terra fofa; tudo grave e de ataque macio, porque é o som que mais se repete no jogo. Agudo aqui soa a vidro
    if (onde === 'grama') { const f = .85 + Math.random() * .3, m = this.c.createBiquadFilter(); m.type = 'lowpass'; m.frequency.value = 620; m.Q.value = .4; m.connect(b); this.osc(b, 98 * r, 54, .08, .22, { a: .01 }); this.air(m, 'bandpass', 330 * r * f, 190, .6, .1, 1.9, 0, .014); this.air(m, 'bandpass', 640 * f, 360, .6, .1 + k * .03, .85, .028, .03); }
    else if (onde === 'piso') { this.osc(b, 230 * r, 92, .07, .8); this.air(b, 'bandpass', 1500 * r, 600, 1, .05, .9); this.air(b, 'highpass', 4200, 3000, .7, .016, .3); }
    else { this.osc(b, 260 * r, 120, .05, .55); this.osc(b, 1480 * r, 1440 * r, .16, .22); this.osc(b, 2630 * r, 2600 * r, .09, .1); this.air(b, 'highpass', 5000, 3500, .7, .018, .4); }
  }
  thrust() { this.noise(620, .7, .2, .1, 'lowpass', 260); }
  dash() { this.noise(700, .8, .28, .3, 'bandpass', 2600); } pad() { this.tone(240, 1250, .4, .2, 'sine', 0, true); } hurt() { this.tone(230, 90, .25, .25, 'triangle'); } empty() { this.tone(190, 170, .06, .08, 'square'); }
  boom() { this.noise(420, .7, .6, .6, 'lowpass', 90); this.tone(170, 45, .5, .4); for (let i = 0; i < 5; i++) this.tone(500 + i * 170, 1100 + i * 200, .1, .06, 'sine', i * .04); }
  chime(n = [523, 784, 1047, 1318]) { n.forEach((f, i) => this.tone(f, f, 1.1, .1, 'sine', i * .11, true)); }
  // cada trilha toca num canal próprio; trocar de tela abaixa o canal antigo sem cortar o som
  quiet() { if (!this.c || !this.mus) return; const m = this.mus, n = this.c.currentTime; m.gain.cancelScheduledValues(n); m.gain.setValueAtTime(m.gain.value, n); m.gain.linearRampToValueAtTime(0, n + .7); setTimeout(() => m.disconnect(), 6000); this.mus = null; }
  /* O som não pode sumir no meio do jogo. Uma vez por segundo: se o sistema parou a saída (troca de fone, suspensão), pede para voltar; se um valor inválido entrou no eco ou no
     compressor, que têm memória e ficariam mudos para sempre, a mesa de som é refeita */
  vigia() {
    const n = performance.now(); if (!this.c || n < (this.visto || 0) + 1000) return; this.visto = n; if (this.c.state !== 'running') { this.c.resume?.(); return; }
    this.olho.getFloatTimeDomainData(this.prova); let q = 0; for (const v of this.prova) q += v; if (Number.isFinite(q)) return; this.c.close(); this.c = this.jetG = this.sf = this.mus = this.lata = this.gar = null; this.jetOn = false; this.sfK = 0; this.start();
  }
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
