/* A luta do John Frutiger. Na onda 5 você quebrou os cães dele; agora ele veio cobrar, sozinho. Ele luta como você: corre, esquiva, desliza e recarrega. Cola em você, atira andando e sai da frente dos seus tiros enquanto tem fôlego. Corre, pula, escorrega e dá piruetas para qualquer lado. Cada golpe tem resposta:
   dois no peito e um na cabeça, no ritmo (esquive de cada um); o escorregão (pule); o lápis de cristal (saia do círculo); a moeda de ouro (atire nela antes dele); e a recarga
   (acerte enquanto ele troca o pente). O terno segura quase todo tiro. Recarga interrompida, moeda devolvida ou escorregão no vazio o põem de joelhos, com o paletó aberto.
   Na segunda metade a luz vira neon, ele tira o paletó, atira mais vezes seguidas e chega o filhote de cão-robô, que não luta: só late e entrega onde ele está. */
import * as THREE from 'three';
import { Canino } from './canino.js'; import { makeDog } from './dogs.js'; import { Corpo } from './golfinho.js'; import { limpo, spawnPoint } from './enemies.js'; import { mapa } from './caminho.js';
import { Pessoa, lapis, moeda, pistola } from './gente.js';
import { antecipaDe, velDe, vidaChefeDe } from './foes.js'; import { pintaAviso } from './perigo.js'; import { castWorld, groundAt, heightAt, resolve } from './world.js';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, RR = (a, b) => a + (b - a) * R();
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), curva = a => Math.atan2(Math.sin(a), Math.cos(a)), AQUA = 0x35d0ff;
// a mira trava um instante antes do tiro: a previsão soma essa espera ao tempo de voo. Quem corre reto leva; quem muda de direção na trava escapa
const DANO = { passo: 12, tiro: 14, cabeca: 23, coronha: 18, desliza: 22, lapis: 25, moeda: 27 }, R_LAPIS = 3.7; // antes da força da onda

/* ---------- andar, contornar, ser acertada e mirar ---------- */
// anda para (wx, wz) com a velocidade sp; e.c são os pés. Não entra no mar. Devolve true se bateu em algo
function anda(e, dt, wx, wz, sp, ac = 9, raio = .42) {
  const c = e.c, v = e.vel, L = Math.max(1, Math.hypot(wx, wz)), a = 1 - Math.exp(-ac * dt); if (e.stun <= 0) { v.x += (wx / L * sp - v.x) * a; v.z += (wz / L * sp - v.z) * a; } else { v.x *= Math.exp(-4 * dt); v.z *= Math.exp(-4 * dt); }
  let x = c.x + v.x * dt, z = c.z + v.z * dt, bateu = false; if (heightAt(x, z) < .35 && groundAt(x, z, c.y + .7).h < .35) { x = c.x; z = c.z; v.x *= -.3; v.z *= -.3; bateu = true; }
  v1.set(x, c.y + .02, z); resolve(v1, v, raio * e.s, 1.9 * e.s); if (Math.hypot(v1.x - x, v1.z - z) > .02 + sp * dt * .5) bateu = true; c.x = v1.x; c.z = v1.z; const h = Math.max(.02, groundAt(c.x, c.z, c.y + .7).h); v.y -= 26 * dt; c.y += v.y * dt; if (c.y <= h) { c.y = c.y < h - .02 ? lerp(c.y, h, 1 - Math.exp(-22 * dt)) : h; if (v.y < 0) v.y = 0; } else if (c.y - h < .3 && v.y <= 0) c.y = lerp(c.y, h, 1 - Math.exp(-18 * dt)); return bateu;
}
// troca o rumo w pelo caminho em volta dos obstáculos quando não dá para ir reto
function contorna(e, dt, w, alvo = e.g.player.pos) { if ((e.tn = (e.tn ?? 0) - dt) < 0) { e.tn = .3; const M = mapa(1.3); if (M.reto(e.c.x, e.c.z, alvo.x, alvo.z)) e.nav = null; else { M.campo(e.g.player.pos, performance.now() / 1000); e.nav = M.rumo(e.c); } } if (e.nav) { const x = e.nav[0] - e.c.x, z = e.nav[1] - e.c.z, l = Math.hypot(x, z) || 1; w.set(x / l, 0, z / l); } return w; }
const guarda = e => { e.m.ponto('cabeca', e.hd ||= V(), .27); e.m.ponto('peito', e.pt ||= V(), .1); }; // onde estão a cabeça e o peito neste quadro
const acerta = (e, p, r) => { if (!e.hd) return null; if (p.distanceTo(e.hd) < .31 * e.s + r) return 'head'; v4.subVectors(e.pt, e.c); const t = clamp(v2.subVectors(p, e.c).dot(v4) / (v4.lengthSq() || 1), 0, 1); return v4.multiplyScalar(t).add(e.c).distanceTo(p) < (.2 + .2 * t) * e.s + r ? 'torso' : null; };
const enxerga = (e, P) => { v1.copy(e.c).setY(e.c.y + 1.3 * e.s); v2.copy(P.pos).setY(P.pos.y + 1.1).sub(v1); const l = v2.length(); return castWorld(v1, v2.divideScalar(l), l, 0, .6) > l - 1.4; };
// pose de quem mira: sobe a altura do alvo, em radianos; lado 1 é a mão direita
const mira = (sobe, lado = 1) => ({ x: lado * .17, y: 1.17 + Math.sin(sobe) * .3, z: -.52, dir: V(0, Math.sin(sobe), -Math.cos(sobe)), cima: V(0, Math.cos(sobe), Math.sin(sobe)), v: 20 });
// brilho que acende antes do tiro, no cano ou na moeda, na escala de vermelho do jogo: maior e mais forte quanto mais dói
let halo; const luz = () => { if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.22, 'rgba(255,255,255,.85)'); q.addColorStop(.5, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); halo = new THREE.CanvasTexture(c); } return halo; };
class Brilho {
  constructor(g) { this.m = new THREE.Sprite(new THREE.SpriteMaterial({ map: luz(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.m.visible = false; g.scene.add(this.m); }
  acende(o, dano, k) { const m = this.m; m.visible = k > 0; m.position.copy(o); m.scale.setScalar((.35 + dano * .016) * (.35 + .65 * k)); pintaAviso(m.material.color, dano).multiplyScalar(1 + k * 1.6); m.material.opacity = Math.min(1, .25 + k); }
  apaga() { this.m.visible = false; } some() { this.m.removeFromParent(); this.m.material.dispose(); }
}

/* ---------- moeda no ar: quem atirar nela primeiro escolhe para onde ela manda a bala ---------- */
class Moeda extends Corpo {
  constructor(g, dono, p, alvo) { super(g, 'moeda', { nome: 'Gold Coin', pts: 0, melee: 0 }, .7, dono.wave); this.dono = dono; this.hp = this.max = 1; this.a = p.clone(); this.b = alvo; const m = this.m = moeda(.44); m.position.copy(p); g.scene.add(m); this.rig = { root: m, feet: [], dispose: () => m.removeFromParent() }; this.lugar(); }
  lugar() { this.pos.copy(this.m.position); this.pos.y -= this.s; this.vel.set(0, 0, 0); }
  hitTest(p, r) { return !this.dead && !this.volta && this.t > .12 && p.distanceTo(this.m.position) < .62 + r ? 'torso' : null; }
  hit(d, p) { if (this.dead || this.volta) return; const g = this.g; this.volta = true; this.t = 0; g.stats.hit = 2; g.audio.foe.moeda(1.3, 1.5); g.fx.rings.add(this.m.position.x, this.m.position.y, this.m.position.z, 0, 1, 0, 1.6, .3, 1); g.fx.bubbles(p, 10, 4, .1); this.dono.perdeuMoeda(); }
  some() { if (this.dead) return; this.dead = true; this.rig.dispose(); } die() { this.some(); } parte() { this.some(); }
  update(dt) {
    this.t += dt; const m = this.m, p = m.position; m.rotation.x += dt * (this.volta ? 40 : 17); m.rotation.y += dt * 2;
    if (this.volta) { this.dono.m.ponto('peito', v1, .1); v2.subVectors(v1, p); const d = v2.length(); p.addScaledVector(v2, Math.min(1, dt * (26 + this.t * 60) / d)); if (R() < dt * 70) this.g.fx.bubbles(p, 1, 1, .09); if (d < .7 || this.t > 1.2) { this.some(); this.dono.levouMoeda(v2.normalize()); } }
    else { const u = Math.min(1, this.t / .55), k = 1 - (1 - u) ** 2; p.lerpVectors(this.a, this.b, k); if (u >= 1) p.y = this.b.y - .35 * (this.t - .55) ** 2 + Math.sin(this.t * 5) * .05; }
    this.lugar();
  }
}

/* ---------- o filhote ---------- */
class Filhote {
  constructor(g, p) { this.g = g; this.d = makeDog('ritmo'); g.scene.add(this.d); this.can = new Canino(this.d, .72); this.pos = p.clone(); this.vel = V(); this.yaw = 0; this.cl = 1; this.alvo = p.clone(); this.pose = {}; }
  late(k = 1) { this.can.late(1); this.g.audio.foe.latido(1.75, .55 * k); this.aceso = 1; }
  update(dt, para, perto = 1.7, sp = 7) {
    const p = this.pos, x = para.x - p.x, z = para.z - p.z, d = Math.hypot(x, z) || 1, v = d > perto ? Math.min(sp, (d - perto) * 4 + 1) : 0, a = 1 - Math.exp(-8 * dt); this.vel.x += (x / d * v - this.vel.x) * a; this.vel.z += (z / d * v - this.vel.z) * a; p.x += this.vel.x * dt; p.z += this.vel.z * dt; const h = Math.max(0, groundAt(p.x, p.z, p.y + 1).h); p.y = lerp(p.y, h, 1 - Math.exp(-16 * dt));
    const P = this.g.player.pos, olha = v > .5 ? Math.atan2(-x, -z) : Math.atan2(p.x - (this.olha || P).x, p.z - (this.olha || P).z); this.yaw += curva(olha - this.yaw) * (1 - Math.exp(-7 * dt)); this.aceso = (this.aceso || 0) * Math.exp(-6 * dt); this.d.acende(.55 + this.aceso); this.can.pose(this.pose); this.can.update(dt, { pos: p, vel: this.vel, yaw: this.yaw, grounded: true }); return d;
  }
  some(festa) { if (!this.d) return; if (festa) { v1.copy(this.pos).setY(this.pos.y + .3); this.g.fx.bubbles(v1, 24, 3, .14); this.g.fx.splash(v1, 14, 3, .06); } this.d.removeFromParent(); this.d.dispose(); this.d = null; }
}

/* ---------- o chefe ---------- */
const TAM = 1.5, FECHADO = .5; // tamanho; quanto do dano passa pelo terno
const SO_UMA = new Set(['nasce', 'arremessa', 'coronha', 'lapis', 'moeda', 'surpresa', 'recarga', 'joelhos', 'levanta']); // a mão esquerda está ocupada: a segunda pistola fica no coldre
export class John extends Corpo {
  constructor(g, x, z, wave, T) {
    super(g, 'boss', T, TAM, wave); this.hp = this.max = vidaChefeDe(T, wave); const m = this.m = new Pessoa(TAM), y = groundAt(x, z, 60).h; m.visible = false; g.scene.add(m); this.armas = [pistola(0x25c4ff, true), pistola(0xff4fb0, true)]; m.segura(1, this.armas[0]); m.segura(0, this.armas[1]); this.brilho = new Brilho(g); m.pisou = (i, k) => { if (k > .4) g.audio.foe.step?.('piso', .35 * clamp(1.2 - this.dist / 22, 0, 1)); };
    Object.assign(this, { c: V(x, y, z), y0: y, tt: R() * 9, yaw: Math.atan2(x - g.player.pos.x, z - g.player.pos.z), cd: 1, fase: 1, golpes: 0, ult: '', lapis: [], ce: 2, vez: 1, oculto: true, dist: 20, spd: T.sp * velDe(wave), previsao: antecipaDe(wave), folego: 3, cg: 1, ar: 1, tp: 1, vai1: 0, abertas: 0, ca: 1, braco: 0, td: V(0, 0, 1), mi: V(), agenda: [], ai: 0, soma: 0 }); this.alt = (x, z) => groundAt(x, z, this.c.y + .7).h;
    this.rig = { root: m, feet: m.feet, dispose: () => { this.poca?.fecha(); this.limpa(); this.brilho.some(); this.cao?.some(); this.cao = null; g.neonAlvo = 0; m.removeFromParent(); m.dispose(); } }; this.vai('nasce'); this.poca = g.entradas.abre({ x, y, z, R: 2.2, cor: AQUA, alt: 4.5, dura: 4 }); g.audio.foe.nasce(.6, this.c.distanceTo(g.player.pos)); this.pos.copy(this.c).setY(-60);
  }
  vai(est) { this.est = est; this.t = 0; this.n = 0; if (est === 'ronda') { const q = this.armas[0].pente; q.position.y = -.045; q.visible = true; } } // recarga interrompida: o pente volta à pistola
  depoisDe(t, f) { this.agenda.push({ t, f }); }
  // apaga tudo o que está para acontecer
  limpa() { this.marca?.(); this.marca = null; this.brilho?.apaga(); this.moeda?.some(); this.moeda = null; this.mao?.removeFromParent(); this.mao = null; for (const o of this.lapis) { o.m.removeFromParent(); o.marca?.(); } this.lapis = []; if (this.fita) { this.fita.t = Math.max(this.fita.t, this.fita.d); this.fita = null; } }
  hitTest(p, r) { return this.dead || this.oculto || this.est === 'morre' ? null : acerta(this, p, r); }
  hit(d, p, dir, part) {
    if (this.dead || this.oculto || this.est === 'morre') return; const g = this.g, cab = part === 'head', bruto = d; d *= this.aberto ? 1.5 : cab ? FECHADO * 1.6 : FECHADO; if (cab && this.aberto) d *= g.player.k.cabeca; this.hp -= d; g.stats.hit = this.aberto || cab ? 2 : 1; const n = Math.sin(this.yaw), c = Math.cos(this.yaw); this.m.leva(dir.x * c - dir.z * n, dir.x * n + dir.z * c, clamp(bruto / 34, .08, this.aberto ? .9 : .5), cab);
    if (this.aberto) { g.audio.foe.crack(); g.fx.splash(p, 8, 3, .055, v2.copy(dir).negate()); g.fx.bubbles(p, 2, 2.4, .1); if (R() < .16) g.audio.foe.gemido(RR(.85, 1), .2); } else { g.audio.foe.clack(0, RR(500, 760)); g.fx.splash(p, 3, 2.2, .035, v2.copy(dir).negate()); if (!cab) this.cobre = .7; } // de paletó fechado, ele puxa a lapela para a frente do rosto
    if (this.est === 'recarga') { this.susto = (this.susto || 0) + bruto; if (this.susto > this.max * .045) { this.derrubaPente(); return this.hp <= 0 ? this.die(dir) : this.abre('recarga'); } } if (this.hp <= 0) this.die(dir);
  }
  derrubaPente() { const g = this.g; this.armas[0].pente.getWorldPosition(v1); for (let i = 0; i < 10; i++) g.fx.shards.add(v1.clone(), V(RR(-3, 3), RR(2, 6), RR(-3, 3)), RR(.05, .12)); g.audio.foe.clique(.6); }
  // de joelhos: o paletó abre e os tiros entram
  abre(causa) { if (this.dead || this.est === 'morre' || this.aberto) return; this.limpa(); this.agenda = []; this.vai('joelhos'); this.aberto = true; this.dura = { moeda: 4.2, recarga: 3.8, desliza: 2.9 }[causa]; this.abertas++; const g = this.g; g.audio.foe.gemido(.8, .4); g.audio.foe.boom(); g.fx.rings.add(this.c.x, this.c.y + .2, this.c.z, 0, 1, 0, 3, .45, 1); g.score += 150; }
  perdeuMoeda() { this.moeda = null; this.brilho.apaga(); if (this.est === 'moeda') { this.vai('surpresa'); } }
  levouMoeda(dir) { if (this.dead || this.est === 'morre') return; this.m.leva(0, 1, 1.2, true); this.g.fx.splash(v1, 30, 6, .08); this.abre('moeda'); }

  /* ---------- escolha do golpe ---------- */
  // três jeitos de sair da frente, em qualquer direção: arranque, escorregão atirando ou pirueta
  salta(x, z, lado, jeito = 'arranque') { const l = Math.hypot(x, z) || 1; (this.foge ||= V()).set(x / l, 0, z / l); this.ladoE = lado; this.cdg = this.cd; this.vai('esquiva'); this.jeito = jeito; if (jeito === 'pirueta') this.pula(8.6); else if (jeito === 'arranque') this.pula(3.6); if (jeito === 'escorrega') this.g.audio.foe.risco(.45); else this.g.audio.foe.dash(); }
  // vê o tiro vindo e sai da linha dele, mais vezes quanto mais alta a onda. Tem três esquivas de fôlego, que voltam aos poucos: insistir cansa ele
  desvia(ux, uz) {
    if (this.ce > 0 || this.folego < 1) return false; const c = this.c;
    for (const b of this.g.shots) { if (b.foe || b.john) continue; v1.copy(c).setY(c.y + 1.2 * TAM).sub(b.p); const vv = b.v.lengthSq(), t = v1.dot(b.v) / vv; if (t < 0 || t > .3) continue; v2.copy(b.v).multiplyScalar(t).sub(v1); if (v2.lengthSq() > 2.2) continue; b.john = true; /* cada tiro é julgado uma vez só */ if (R() > lerp(.25, .75, this.previsao) + (this.fase > 1 ? .13 : 0)) continue;
      const M = mapa(1.3); let l = v2.x * -uz + v2.z * ux > 0 ? -1 : 1; if (!M.reto(c.x, c.z, c.x - uz * l * 4.5, c.z + ux * l * 4.5)) l = -l; this.folego--; this.ce = .12; const k = this.dist > 6 ? RR(-.3, 1.1) : RR(-1.1, .2), q = R(); /* longe, avança na diagonal; perto, recua */ this.salta(-uz * l + ux * k, ux * l + uz * k, l, q < .45 ? 'arranque' : q < .68 ? 'escorrega' : 'pirueta'); return true; }
    return false;
  }
  // movimento livre: troca de rumo toda hora, para qualquer lado, mantendo a distância pedida; pula de vez em quando
  solta(dt, w, ux, uz, perto, sp) {
    const d = this.dist; if ((this.tr = (this.tr || 0) - dt) < 0) { this.tr = RR(.35, .95); this.vez = R() < .62 ? -this.vez : this.vez; this.vai1 = RR(-.75, .75); const M = mapa(1.3), c = this.c; if (!M.reto(c.x, c.z, c.x - uz * this.vez * 3.5, c.z + ux * this.vez * 3.5)) this.vez *= -1; }
    const f = clamp((d - perto) / 3 + this.vai1, -1, 1); w.set(ux * f - uz * this.vez, 0, uz * f + ux * this.vez); if (this.est === 'ronda' && !this.voa && this.tp < 0 && R() < dt * .5) this.pula(8.2); return sp * this.spd;
  }
  pula(v) { this.vel.y = v; this.voa = true; this.tp = 1.6; this.g.audio.foe.infla?.(.25); this.g.fx.bubbles(v1.copy(this.c).setY(this.c.y + .1), 8, 2.5, .12); }
  // só levanta a pistola da vez, como o jogador: o outro braço balança solto com o corpo
  get vezDe() { return Math.floor(this.braco / (this.fase === 1 ? 2 : 3)) & 1; } // cada mão dá a rajada inteira antes de trocar
  solto(p, ve) { const i = this.vezDe, mira1 = ve && this.dist < 28; for (const k of [0, 1]) if (!(mira1 && (k === i ? this.ca < .6 : this.dep > 0))) p[k ? 'maoE' : 'maoD'] = null; }
  // atira andando, uma pistola por rajada: o cano acende, a mira trava num ponto e o tiro sai
  atira(dt, ve) {
    const P = this.g.player, d = this.dist, F = this.fase; if (!ve || d > 28) { this.ca = .4; return; } this.ca -= dt; const i = this.vezDe, o = this.armas[i].boca.getWorldPosition(V());
    if (this.ca < .3) { if (this.ca > .12) this.mi.copy(P.pos).addScaledVector(P.vel, (d / 76 + .12) * this.previsao).setY(P.pos.y + 1); this.brilho.acende(o, DANO.passo * this.dm, 1 - Math.max(0, this.ca) / .3); }
    if (this.ca < 0) { this.tiro(i, DANO.passo, 76, .2); this.dep = .2; this.braco++; this.ca = this.braco % (F === 1 ? 2 : 3) ? .24 : (F === 1 ? .55 : .42) / this.rt; }
  }
  // pausa até o próximo golpe; às vezes emenda um no outro, no máximo dois seguidos
  folga(a, b) { this.emenda = !this.emenda && R() < (this.fase > 1 ? .5 : .3); return this.emenda ? .06 : RR(a, b) * 1.3 / this.rt; }
  escolhe() {
    const F = this.fase, d = this.dist, ve = enxerga(this, this.g.player), l = { trio: ve ? 2.6 : 0, desliza: ve && d < 17 && Math.abs(this.g.player.pos.y - this.c.y) < 2 ? 2.2 : 0, lapis: 1.9, moeda: ve ? 1.9 : 0, sombra: F > 1 ? 1.7 : 0 }; delete l[this.ult]; let r = R() * Object.values(l).reduce((a, b) => a + b, 0); for (const k in l) if ((r -= l[k]) < 0) return k; return 'lapis';
  }
  ataca() {
    const F = this.fase; if (F === 1 && this.hp < this.max * .5) return this.vai('furia'); if (this.golpes >= (F === 1 ? 3 : 4)) { this.golpes = 0; return this.recarrega(); }
    const k = this.escolhe();
    this.ult = k; if (k !== 'sombra') this.golpes++; const A = this.g.audio.foe; this.vai(k);
    if (k === 'trio') { this.serie = F === 1 ? [[.7, 0], [1.12, 0], [1.72, 1]] : [[.6, 0], [.95, 0], [1.3, 0], [1.65, 0], [2.2, 1]]; A.clique(1); }
    else if (k === 'desliza') A.gemido(.9, .16); else if (k === 'sombra') this.sombra();
  }
  // procura um canto atrás de alguma coisa; sem canto, recua e recarrega ali mesmo
  recarrega() {
    const P = this.g.player.pos, M = mapa(1.3), c = this.c; let m = null, b = 1e9; for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = RR(3, 13), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, d = Math.hypot(x - P.x, z - P.z); if (d < 8 || d > 21 || !limpo(x, z, .9) || !M.reto(c.x, c.z, x, z)) continue; const y = groundAt(x, z, c.y + 2).h; v1.set(P.x, P.y + 1.4, P.z); v2.set(x, y + 1, z).sub(v1); const l = v2.length(), t = castWorld(v1, v2.divideScalar(l), l, 0, .4) < l - .8 ? 0 : 14, n = r + t; if (n < b) { b = n; m = V(x, y, z); } }
    this.canto = m || c.clone(); this.vai('corre');
  }
  sombra() { const g = this.g, P = g.player.pos; v1.copy(this.c).setY(this.c.y + 1); g.fx.bubbles(v1, 46, 5, .2); g.fx.splash(v1, 26, 5, .07); g.audio.foe.infla(.4); g.audio.foe.dash(); this.oculto = true; this.m.visible = false; let q = null; for (let i = 0; i < 60 && !q; i++) { const a = R() * 6.283, d = RR(9, 14), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (limpo(x, z, 1.2) && Math.hypot(x - this.c.x, z - this.c.z) > 8) q = V(x, groundAt(x, z, 60).h, z); } if (!q) { const [x, z] = spawnPoint(P, 9, 16); q = V(x, groundAt(x, z, 60).h, z); } this.novo = q; }
  tiro(i, dano, sp, r) { const o = this.armas[i ? 1 : 0].boca.getWorldPosition(v1), dir = v2.subVectors(this.mi, o).normalize(), g = this.g; g.enemyShot(o, dir, sp, dano * this.dm, r, { t: 1.6, c: dano > 20 ? [1, .08, .1, 2.2] : [1, .42, .28, 1.9] }); g.fx.splash(o, 6, 3, .035, dir); g.audio.foe.pistola(dano > 20 ? .78 : RR(.95, 1.08), true); this.m.coice(i ? 0 : 1, dano > 20 ? 1.4 : .9); }
  die() {
    if (this.est === 'morre' || this.dead) return; const g = this.g; this.hp = 0; this.aberto = false; this.limpa(); this.agenda = []; g.palco.limpa(); g.marks.clear(); g.neonAlvo = 0; for (const e of [...g.enemies]) if (e !== this && e.type === 'moeda') e.parte();
    this.vai('morre'); g.audio.foe.gemido(.7, .6); if (!this.cao) this.chama();
  }
  chama() { const [x, z] = spawnPoint(this.c, 9, 15); this.cao = new Filhote(this.g, V(x, groundAt(x, z, 60).h, z)); }
  estoura() { this.dead = true; const g = this.g, p = this.c.clone().setY(this.c.y + .9); g.fx.bubbles(p, 70, 5, .24); g.fx.splash(p, 40, 5, .08); g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, 6, .8, 1); this.cao?.some(true); this.cao = null; g.audio.foe.chime([392, 523, 659, 1047]); g.audio.foe.pop(); this.rig.dispose(); g.onKill(this); }

  /* ---------- a cada quadro ---------- */
  update(dt) {
    const g = this.g, P = g.player, m = this.m, c = this.c, A = g.audio.foe, F = this.fase; this.t += dt; this.tt += dt; this.stun = 0; this.cobre = (this.cobre || 0) - dt; this.ce -= dt; this.cg -= dt; this.ar -= dt; this.tp -= dt; this.dep = (this.dep || 0) - dt; if (this.est !== 'esquiva') this.folego = Math.min(3, this.folego + dt * this.rt * (this.fase > 1 ? .55 : .4)); const ag = this.agenda; if (ag.length) { this.agenda = []; for (const o of ag) (o.t -= dt) > 0 ? this.agenda.push(o) : o.f(); }
    const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = this.dist = Math.hypot(dx, dz) || 1, olha = Math.atan2(-dx, -dz), ux = dx / d, uz = dz / d, E = this.est, sobe = Math.atan2(P.pos.y + 1.1 - c.y - 1.3 * TAM, d), T = this.tt; this.brilho.apaga(); this.atualizaLapis(dt);
    let sp = 0, ac = 9, vira = 13, yaw = olha, w = v3.set(0, 0, 0), chao = true; const p = { bravo: .75, guarda: .7, agacha: .15, maoD: mira(sobe, 1), maoE: mira(sobe, -1), olhaX: -sobe * -.6 };
    if (E === 'nasce') { // sobe da água de costas retas, ajeita a gravata e encara
      const u = clamp((this.t - .6) / .9, 0, 1); if (this.t > .6 && this.oculto) { this.oculto = false; m.visible = true; A.mergulho(.7); g.fx.splash(v1.copy(c).setY(this.y0 + .3), 40, 6, .08); } c.y = this.y0 - 3 * (1 - (1 - (1 - u) ** 2)); chao = false; p.agacha = p.guarda = 0; p.olhaX = .25 * (1 - ss(this.t, 1.6, 2)); p.maoD = null; p.maoE = null; if (this.t > 1.5) { const k = Math.sin(this.t * 16) * .012; p.maoE = { x: -.05, y: 1.16 + k, z: -.42, dir: V(.5, .7, -.2) }; p.maoD = null; p.torce = .12 * Math.sin(this.t * 5); } if (u >= 1 && this.poca) { this.poca.fecha(); this.poca = null; } if (this.t > 2.5) { A.clique(.9); this.vai('ronda'); this.cd = 1; } }
    else if (E === 'ronda') { // cola em você e circula atirando; longe ou sem visão, corre e arranca até alcançar
      const ve = (this.tv = (this.tv || 0) - dt) < 0 ? (this.tv = .2, this.ve = enxerga(this, P)) : this.ve, longe = d > 13 || !ve; this.cd -= dt; this.tl = longe ? (this.tl || 0) + dt : 0; if (longe) { w.set(ux, 0, uz); contorna(this, dt, w); sp = this.spd * (ve ? 1.8 : 2.2); ac = 14; if (!ve) { p.maoD = p.maoE = null; p.guarda = p.agacha = 0; } yaw = ve ? olha : Math.atan2(-w.x, -w.z); if (R() < .02) this.vez *= -1; } else { sp = this.solta(dt, w, ux, uz, 5.5, 1.6); ac = 13; }
      if (this.desvia(ux, uz)) { /* já saiu da frente */ } else if (longe && this.ar < 0 && d > 9 && this.t > .25) { this.ar = 2.6; this.salta(w.x, w.z, 0); } else if (d < 3 && this.cg < 0 && Math.abs(P.pos.y - c.y) < 1.4) this.vai('coronha');
      this.solto(p, ve); if (this.est === 'ronda') this.atira(dt, ve);
      if (this.est === 'ronda' && this.cd < 0 && (!longe || this.tl > 1.6)) this.ataca();
    }
    else if (E === 'esquiva') {
      const J = this.jeito, D = J === 'arranque' ? .24 : J === 'pirueta' ? .56 : .5, u = Math.min(1, this.t / D), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lx = this.foge.x * cy - this.foge.z * sy, lz = this.foge.x * sy + this.foge.z * cy; w.copy(this.foge); ac = 40; p.semPasso = 1; // (lx, lz): a direção vista por ele
      if (J === 'arranque') { sp = 21; const k = Math.sin(u * 3.14); p.lad = -.75 * lx * k; p.inc = -.65 * lz * k; p.agacha = .6; p.ar = .7; if (R() < dt * 110) g.fx.bubbles(v1.copy(c).setY(c.y + RR(.3, 1.8)), 1, 1, .12); }
      else if (J === 'escorrega') { sp = lerp(20, 11, u); vira = 16; const k = ss(u, 0, .18) * (1 - ss(u, .82, 1)); Object.assign(p, { q: { y: -.36 * k, rx: -lz * .7 * k, rz: lx * .7 * k }, peD: { x: .17 + lx * .55 * k, y: .03 + .05 * k, z: lz * .55 * k, rx: .4 * k }, peE: { x: -.17 + lx * .4 * k, y: .03, z: lz * .4 * k }, abre: .4 * k }); this.atira(dt, this.ve); if (R() < dt * 90) g.fx.splash(v1.copy(c).setY(c.y + .1), 2, 3, .05); g.world.lawn.stamp(c.x, c.z, .8, .7, this.vel.x * .02, this.vel.z * .02, 3); }
      else { sp = 13; const e = u * u * (3 - 2 * u); p.giro = { x: lx, z: lz, a: e * 6.283 }; p.agacha = 1; p.maoD = p.maoE = null; p.peD = { x: .15, y: .34, z: -.14 }; p.peE = { x: -.15, y: .34, z: -.08 }; p.abre = .5; if (R() < dt * 70) g.fx.bubbles(v1.copy(c).setY(c.y + RR(.4, 1.6)), 1, 1, .12); }
      if (this.t > D) { this.vai('ronda'); this.cd = this.cdg; this.ca = Math.min(this.ca, .45); } } // sai da esquiva já mirando
    // coronhada: arma o golpe e avança; o círculo é o alcance
    else if (E === 'coronha') { const D = .36; if (!this.n) { this.n = 1; this.bateu = false; this.dir = V(ux, 0, uz); v1.copy(c).addScaledVector(this.dir, 1.5); this.marca = g.marks.add(v1.x, c.y, v1.z, 2, D, DANO.coronha * this.dm); this.alvoG = v1.clone(); } const u = this.t / D; p.torce = u < 1 ? -.9 * Math.min(1, u * 1.6) : .9; p.maoD = u < 1 ? { x: .5, y: 1.6, z: .15, dir: V(.2, 1, 0), v: 26 } : { x: -.2, y: 1.05, z: -.62, dir: V(-.7, 0, -.6), v: 40 }; yaw = Math.atan2(-this.dir.x, -this.dir.z); if (u > .7 && u < 1.15) { w.copy(this.dir); sp = 9; ac = 30; } if (u >= 1 && !this.bateu) { this.bateu = true; this.marca = null; A.dash(); const q = this.alvoG; if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 2 && Math.abs(P.pos.y - c.y) < 1.5) { v2.copy(this.dir).setY(.35); g.hurt(DANO.coronha * this.dm, v2, 9); A.boom(); } } if (this.t > D + .3) { this.cg = RR(1.8, 2.6) / this.rt; this.vai('ronda'); } }
    // dois no peito, um na cabeça: o cano acende antes de cada um. O da cabeça passa por cima de quem desliza
    else if (E === 'trio') { const q = this.serie[this.n]; p.agacha = .2; p.bravo = 1; sp = this.solta(dt, w, ux, uz, 9, 1.05); if (!q) { if (this.t > this.fim + .35) { this.vai('ronda'); this.cd = this.folga(.35, .65); } } else { const [t, cab] = q, i = this.n % 2, o = this.armas[i].boca.getWorldPosition(V()), trava = this.t > t - .17, D = cab ? DANO.cabeca : DANO.tiro; if (!trava) this.mi.copy(P.pos).addScaledVector(P.vel, (d / 84 + .17) * this.previsao).setY(P.pos.y + (cab ? 1.6 : 1)); this.brilho.acende(o, D * this.dm, ss(this.t, t - .38, t)); if (this.t > t) { this.tiro(i, D, 84, cab ? .24 : .18); this.n++; this.fim = this.t; } } }
    // escorregão: abaixa, a faixa mostra o caminho e ele vem rente ao chão
    else if (E === 'desliza') {
      if (this.t < .55) { p.agacha = 1; p.inc = .5; p.maoE = { x: -.55, y: .8, z: -.2 }; if (!this.fita) { const L = clamp(d + 5, 9, 18); this.dir = V(ux, 0, uz); this.L = L; this.fita = g.palco.faixa(c, v1.copy(c).addScaledVector(this.dir, L), 1.9, .55, DANO.desliza * this.dm, false, 1); this.andou = 0; this.pegou = false; } yaw = Math.atan2(-this.dir.x, -this.dir.z); }
      else { if (!this.n) { this.n = 1; A.risco(.7); this.fita = null; this.vel.set(this.dir.x * 14, 0, this.dir.z * 14); } yaw = Math.atan2(-this.dir.x, -this.dir.z); w.copy(this.dir); sp = 22; ac = 14; this.andou += Math.hypot(this.vel.x, this.vel.z) * dt; Object.assign(p, { q: { y: -.4, rx: .75, z: .08 }, peD: { x: .17, y: .03, z: -.6, rx: .6 }, peE: { x: -.17, y: .03, z: -.34 }, maoE: { x: -.62, y: .82, z: .3 }, olhaX: 0, abre: .35 }); if (R() < dt * 80) g.fx.splash(v1.copy(c).setY(c.y + .1), 2, 3, .05); g.world.lawn.stamp(c.x, c.z, .8, .8, this.vel.x * .02, this.vel.z * .02, 3);
        if (d < 1.45 && P.pos.y - c.y < .75 && P.pos.y - c.y > -1.5) { this.vai('arremessa'); v2.copy(this.dir).setY(.62); g.hurt(DANO.desliza * this.dm, v2, 19); A.gemido(.95, .2); } else if (this.andou > this.L || this.bate || this.t > 1.7) { this.bate ? A.boom() : A.risco(.4); this.abre('desliza'); } } }
    else if (E === 'arremessa') { const u = Math.min(1, this.t / .4); p.torce = lerp(-.7, .9, u); p.inc = lerp(.5, -.1, u); p.maoE = { x: lerp(-.1, -.5, u), y: lerp(.8, 1.6, u), z: -.5, dir: V(0, .5, -1), v: 30 }; if (this.t > .8) { this.vai('ronda'); this.cd = .7 / this.rt; } }
    // lápis de cristal: vem em arco, crava e estoura; na segunda metade são três
    else if (E === 'lapis') { const u = this.t / .5; sp = this.solta(dt, w, ux, uz, 9, 1.1); if (!this.mao && !this.n) { this.mao = lapis(); m.segura(0, this.mao); } p.torce = u < 1 ? .6 * Math.min(1, u) : -.6; p.maoE = u < 1 ? { x: -.42, y: 1.55, z: .22, dir: V(0, .5, .6), v: 22 } : { x: -.05, y: 1.1, z: -.6, dir: V(0, -.2, -1), v: 32 }; if (u >= 1 && !this.n) { this.n = 1; this.mao.getWorldPosition(v1); const o = v1.clone(); this.mao.removeFromParent(); this.mao = null; for (let i = 0; i < (F === 1 ? 1 : 3); i++) this.arremessa(o, i); A.dash(); } if (this.t > .95) { this.vai('ronda'); this.cd = this.folga(.4, .75); } }
    // moeda: sobe girando e vai ficando vermelha até o tiro bater nela. Atirada por você antes, ela volta nele
    else if (E === 'moeda') {
      const M = this.moeda; sp = this.solta(dt, w, ux, uz, 10, .8); if (this.t < .4) { p.maoE = { x: -.3, y: .95 + Math.min(1, this.t / .3) * .1, z: -.5, dir: V(0, .3, -1) }; } else if (!this.n) { this.n = 1; m.ponto('mao0', v1, -.05); const s = R() < .5 ? -1 : 1, b = V(c.x + ux * 2.5 - uz * s * 3.4, c.y + 5, c.z + uz * 2.5 + ux * s * 3.4); this.moeda = new Moeda(g, this, v1, b); g.enemies.push(this.moeda); A.moeda(1); m.coice(0, 1); } else if (M) {
        const q = M.m.position, s = Math.atan2(q.y - c.y - 1.3 * TAM, Math.hypot(q.x - c.x, q.z - c.z)); p.olhaX = s * .7; p.maoD = mira(s, 1); p.maoE = { x: -.55, y: .9, z: -.1 }; yaw = Math.atan2(c.x - q.x, c.z - q.z); const Tt = F === 1 ? 2.15 : 1.9, trava = this.t > Tt - .24; if (!trava) this.td = V().copy(P.pos).addScaledVector(P.vel, (P.pos.distanceTo(q) / 78 + .24) * this.previsao).setY(P.pos.y + 1).sub(q).normalize(); this.brilho.acende(q, DANO.moeda * this.dm, ss(this.t, 1, Tt)); if (this.t > Tt) { A.pistola(.8, true); A.moeda(.8, 1.3); m.coice(1, 1.2); g.enemyShot(q, this.td, 78, DANO.moeda * this.dm, .2, { t: 1.4, c: [1, .06, .1, 2.4] }); g.fx.rings.add(q.x, q.y, q.z, 0, 1, 0, 1.4, .3, 1); M.some(); this.moeda = null; this.vai('ronda'); this.cd = this.folga(.45, .8); } }
    }
    else if (E === 'surpresa') { p.medo = 1; p.bravo = 0; p.boca = .8; p.inc = -.25; p.maoE = { x: -.4, y: 1.5, z: -.3 }; if (this.t > 1.4) { this.vai('ronda'); this.cd = .5; } }
    // recarga: corre para um canto, agacha e troca o pente
    else if (E === 'corre') { v1.subVectors(this.canto, c); const l = Math.hypot(v1.x, v1.z); w.set(v1.x / (l || 1), 0, v1.z / (l || 1)); sp = this.spd * 1.75; yaw = l > .7 ? Math.atan2(-w.x, -w.z) : olha; p.maoD = p.maoE = null; p.agacha = 0; if (l < .7 || this.t > 2) { this.vai('recarga'); this.susto = 0; A.clique(.75); } }
    else if (E === 'recarga') { const D = 2.9 / this.rt, u = this.t / D, a = this.armas[0]; sp = this.solta(dt, w, ux, uz, 14, .4); p.agacha = .8; p.guarda = 1; p.inc = .15; p.olhaX = -.25; p.bravo = .4; p.maoD = { x: .1, y: 1.05, z: -.42, dir: V(-.35, .25, -1), cima: V(.6, 1, 0) }; const k = u < .25 ? ss(u, .05, .25) : u < .6 ? 1 : 1 - ss(u, .6, .74); p.maoE = { x: lerp(.02, -.34, k), y: lerp(.93, .68, k), z: lerp(-.42, -.12, k), dir: V(.3, .6, -.6) }; a.pente.position.y = -.045 - (u < .7 ? Math.min(.4, ss(u, .05, .22) * .4) : .4 * (1 - ss(u, .7, .78))); a.pente.visible = u < .2 || u > .66; if (u > .78 && !this.n) { this.n = 1; A.clique(1.15); } if (u >= 1) { this.vai('ronda'); this.cd = .35; } }
    // de joelhos: ofega, a gravata balança, tenta se levantar e a perna falha
    else if (E === 'joelhos') { const t = this.t, D = this.dura, cai = ss(t, 0, .35), ten = Math.max(0, Math.sin(t * 2.1 - 1)) ** 6, of = .5 + .5 * Math.sin(t * 7.5); yaw = this.yaw; Object.assign(p, { q: { y: -.3 * cai + ten * .09, z: .03, rx: -.05 }, peD: { x: .19, y: .06, z: .3, rx: -1 }, peE: { x: -.19, y: .06, z: .34 - ten * .5, rx: -1 }, inc: .34 - ten * .2 + of * .05, olhaX: -.12 + ten * .3, olhaY: Math.sin(t * 1.3) * .25, abre: cai, solto: .6, dor: .45 + ten * .4, medo: .5, bravo: 0, boca: .3 + of * .45, tonto: t < 1.4 ? 1 : 0, treme: ten, maoD: { x: .42, y: .7, z: -.35, dir: V(0, -1, -.3) }, maoE: t % 3 > 1.7 && t % 3 < 2.5 ? { x: -.1, y: 1.5, z: -.44, dir: V(.7, .5, 0) } : { x: -.36, y: .72, z: -.4, dir: V(0, -1, -.2) } }); m.cansaco = 1; if (R() < dt * 5) g.fx.bubbles(v1.copy(this.hd || c), 1, 1, .09); if (R() < dt * .9) A.gemido(RR(.75, .9), .24); if (t > D) { this.aberto = false; m.cansaco = 0; this.vai('levanta'); } }
    else if (E === 'levanta') { const u = Math.min(1, this.t / .4), k = Math.sin(this.t * 15) * .012; p.q = { y: -.2 * (1 - u) }; p.guarda = 0; p.agacha = 0; p.bravo = u; p.maoE = { x: -.05, y: 1.16 + k, z: -.42, dir: V(.5, .7, -.2) }; p.maoD = null; p.torce = .14 * Math.sin(this.t * 9); if (this.t > 1) { this.vai('ronda'); this.cd = .5; this.golpes = 0; if (F === 1 && this.hp < this.max * .5) this.vai('furia'); } }
    // segunda metade: apaga-se o dia, o paletó voa e ele saca as duas pistolas de novo
    else if (E === 'furia') { p.agacha = p.guarda = 0; const t = this.t; if (t < .7) { p.maoD = { x: .3, y: 1.12, z: -.38, dir: V(-.6, .3, -.3) }; p.maoE = { x: -.3, y: 1.12, z: -.38, dir: V(.6, .3, -.3) }; p.abre = t; p.olhaX = -.2; } else if (t < 1.3) { if (!this.n) { this.n = 1; this.fase = 2; g.neonAlvo = 1; this.jogaPaleto(); A.dash(); A.motor(1.4, .7); A.chime([196, 294, 392, 587]); this.chama(); } p.maoD = { x: .72, y: 1.35, z: .1, dir: V(1, .2, 0) }; p.maoE = { x: -.72, y: 1.35, z: .1, dir: V(-1, .2, 0) }; p.boca = .7; p.olhaX = .2; } else { if (this.n < 2) { this.n = 2; A.clique(1.2); } const g2 = ss(t, 1.3, 1.7); p.maoD.cima = V(-.8 * (1 - g2), 1, 0); } if (t > 2.3) { this.vai('ronda'); this.cd = .2; this.golpes = 0; } }
    // some nas bolhas; o filhote corre até onde ele vai sair e late
    else if (E === 'sombra') { chao = false; if (this.t > 1.35) { c.copy(this.novo); this.y0 = c.y; this.vel.set(0, 0, 0); this.oculto = false; m.visible = true; m.yaw0 = null; this.yaw = Math.atan2(c.x - P.pos.x, c.z - P.pos.z); v1.copy(c).setY(c.y + 1); g.fx.bubbles(v1, 34, 5, .18); g.fx.splash(v1, 20, 5, .07); A.pop(); this.ult = ''; this.golpes = Math.min(this.golpes, 2); this.vai('ronda'); this.cd = .12; } }
    else if (E === 'morre') { // senta; o filhote deita ao lado; os dois viram bolhas
      const u = ss(this.t, 0, .7), of = .5 + .5 * Math.sin(this.t * 3); yaw = this.yaw; const s = ss(this.t, 1.9, 2.5); Object.assign(p, { agacha: 0, guarda: 0, q: { y: -.56 * u, z: .05, rx: .1 * u }, peD: { x: .2, y: .03, z: -.5 * u, rx: .4 }, peE: { x: -.2, y: .03, z: -.45 * u, rx: .4 }, inc: .1 + of * .03, maoD: { x: .55, y: .62, z: .05, dir: V(0, -1, 0) }, maoE: { x: lerp(-.55, -.62, s), y: lerp(.62, .72, s), z: lerp(.05, -.28, s), dir: V(0, -1, -.3) }, bravo: 0, pisca: .35 + .4 * ss(this.t, 2.8, 3.4), olhaY: .55 * s, olhaX: -.25 * s, feliz: s, boca: .15 * of, abre: .3, dor: .25 * (1 - s) }); if (R() < dt * 8 * u) g.fx.bubbles(v1.copy(c).setY(c.y + RR(.3, 1.6)), 1, 1.2, .13); if (this.t > 4) return this.estoura(); }
    if (this.cobre > 0 && !this.aberto && (E === 'ronda' || E === 'corre') && F === 1) p.maoE = { x: .02, y: 1.42, z: -.4, dir: V(.35, .1, -1), v: 26 };
    this.armas[0].visible = E !== 'morre' && !(E === 'furia' && this.t < 1.3); this.armas[1].visible = this.armas[0].visible && !SO_UMA.has(E);
    if (this.oculto && E !== 'nasce') this.pos.set(c.x, -60, c.z); else { if (chao) { this.bate = anda(this, dt, w.x, w.z, sp, ac); const alto = c.y - this.alt(c.x, c.z); if (this.voa && this.vel.y <= 0 && alto < .05) { this.voa = false; g.fx.bubbles(v1.copy(c).setY(c.y + .1), 6, 2, .1); } if (alto > .12) { p.noAr = 1; p.ar = Math.max(p.ar || 0, ss(alto, .12, .5)); } } this.yaw += curva(yaw - this.yaw) * (1 - Math.exp(-vira * dt)); m.position.copy(c); m.rotation.y = this.yaw; m.neon = g.neon || 0; m.pose(p); m.molda(dt, chao ? this.vel.x : 0, chao ? this.vel.z : 0, chao ? this.alt : null, chao ? this.vel.y : 0); if (this.oculto) this.pos.copy(c).setY(-60); else { this.pos.copy(c); guarda(this); } } this.grounded = !this.oculto && chao;
    this.guiaCao(dt);
  }
  guiaCao(dt) {
    const k = this.cao; if (!k) return; k.cl -= dt; const c = this.c, E = this.est; if (E === 'morre') { const q = v2.set(c.x - Math.cos(this.yaw) * 1.35 - Math.sin(this.yaw) * .4, c.y, c.z + Math.sin(this.yaw) * 1.35 - Math.cos(this.yaw) * .35), d = k.update(dt, q, .12, 11); k.olha = c; k.pose = d < .5 ? { cabisbaixo: 1, agacha: .8 } : {}; if (d < .5 && !k.viu) { k.viu = 1; this.g.audio.foe.latido(1.9, .3); } return; }
    if (E === 'sombra') { const d = k.update(dt, this.novo, .9, 26); k.pose = { empina: d < 3 ? .6 : 0 }; if (k.cl < 0 && d < 6) { k.cl = .24; k.late(1.6); this.g.fx.rings.add(k.pos.x, k.pos.y + .4, k.pos.z, 0, 1, 0, 2.4, .35, 1); } return; }
    const s = Math.sin(this.tt * .7) * 2; v2.set(c.x + Math.cos(this.tt * .5) * 2.4, c.y, c.z + s); k.update(dt, v2, .8, 9); k.pose = this.aberto ? { cabisbaixo: .7 } : { danca: this.dist < 14 ? .5 : 0 }; if (k.cl < 0) { k.cl = this.aberto ? 1.3 : RR(1.6, 3.4); k.late(.8); }
  }
  // o paletó sai voando inteiro e estoura em bolhas no chão
  jogaPaleto() { const g = this.g, m = this.m, e = new THREE.Group(); m.updateMatrixWorld(true); m.tronco.getWorldPosition(e.position); m.tronco.getWorldQuaternion(e.quaternion); e.scale.setScalar(TAM); const q = m.paleto.map(o => { const n = new THREE.Mesh(o.geometry.clone(), o.material); n.castShadow = true; e.add(n); return n; }); g.scene.add(e); m.tiraPaleto(); g.falling.push({ m: e, v: V(RR(-2, 2), 8, RR(-2, 2)).addScaledVector(v1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 5), w: V(1, .4, .3).normalize(), r: 5, s: 1, b: 12, e: { burst: p => { g.fx.bubbles(p, 26, 4, .16); for (const n of q) n.geometry.dispose(); } } }); }
  arremessa(o, i) {
    const g = this.g, P = g.player, d = this.dist, T = clamp(d / 21, .5, .95), k = this.previsao, a = i ? (i === 1 ? 1 : -1) * 1.5 : 0, x = P.pos.x + P.vel.x * T * k * (i ? .4 : .8), z = P.pos.z + P.vel.z * T * k * (i ? .4 : .8), ux = (P.pos.x - this.c.x) / d, uz = (P.pos.z - this.c.z) / d, X = x - uz * a * 2.6, Z = z + ux * a * 2.6, y = Math.max(.02, groundAt(X, Z, P.pos.y + 1).h), m = lapis(), fuso = .85 + i * .16; m.scale.setScalar(1.9); m.position.copy(o); g.scene.add(m); this.lapis.push({ m, a: o.clone(), b: V(X, y, Z), T, t: 0, fuso, marca: g.marks.add(X, y, Z, R_LAPIS, T + fuso, DANO.lapis * this.dm) });
  }
  atualizaLapis(dt) {
    const g = this.g, P = g.player; for (const o of this.lapis) { o.t += dt; const u = o.t / o.T, m = o.m, b = o.b; if (u < 1) { const pt = (k, q) => { q.lerpVectors(o.a, b, k); q.y += 4 * 1.7 * k * (1 - k); return q; }; pt(u, m.position); m.lookAt(pt(Math.min(1.02, u + .05), v1)); m.rotateY(Math.PI); m.rotateZ(o.t * 16); if (R() < dt * 50) g.fx.bubbles(m.position, 1, .8, .08); continue; }
      if (!o.preso) { o.preso = true; g.audio.foe.crack(); g.audio.foe.cristal(1.2, .8); m.position.copy(b).setY(b.y + .55); m.rotation.set(-1.25, R() * 6.28, 0, 'YXZ'); g.fx.splash(v1.copy(b).setY(b.y + .1), 10, 3, .04); } const k = (o.t - o.T) / o.fuso; m.scale.setScalar(1.9 + .25 * Math.sin(o.t * (14 + k * 40)) * k); if (k < 1) continue; o.fim = true; m.removeFromParent(); const x = P.pos.x - b.x, z = P.pos.z - b.z, l = Math.hypot(x, z) || 1; if (l < R_LAPIS && Math.abs(P.pos.y - b.y) < 1.8) g.hurt(DANO.lapis * this.dm, v2.set(x / l, .5, z / l), 11);
      for (let i = 0; i < 34; i++) { v2.set(RR(-1, 1), RR(.05, 1), RR(-1, 1)).normalize(); g.fx.shards.add(v1.copy(b).setY(b.y + .4), v2.clone().multiplyScalar(RR(4, 11)), RR(.07, .28)); } g.fx.rings.add(b.x, b.y + .2, b.z, 0, 1, 0, R_LAPIS, .4, 1); g.audio.foe.smash(.7); g.world.lawn.stamp(b.x, b.z, R_LAPIS * .8, .5, 0, 0, 8); P.cam.shake = Math.max(P.cam.shake, clamp(.8 - l / 14, 0, .6)); } this.lapis = this.lapis.filter(o => !o.fim);
  }
}

// ele e o que carrega, minúsculos, desenhados no carregamento para compilar antes da luta; devolve quem os retira
export const aqueceJohn = scene => { const g = new THREE.Group(), p = new Pessoa(); g.add(p, new THREE.Sprite(new THREE.SpriteMaterial({ map: luz(), transparent: true, blending: THREE.AdditiveBlending })), pistola(0x25c4ff, true), lapis(), moeda()); p.molda(0); g.traverse(o => { o.frustumCulled = false; }); g.scale.setScalar(.001); scene.add(g); return () => g.removeFromParent(); };
