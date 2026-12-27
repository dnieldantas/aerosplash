/* A luta da matilha. O chefe cerca, ataca com aviso e uiva para chamar os cães; quem interrompe o uivo impede a invocação.
   Depois de cada ataque grande ele cansa com as luzes acesas: é a hora de acertar a cabeça. As luzes também são a vida: apagam uma a uma.
   Os cães seguem duas regras de alcateia: chegar até uma distância e abrir espaço dos outros. Atacam dois por vez (três na fúria),
   até o chefe mandar caçar: aí vão todos, um logo atrás do outro. Cada um atrapalha de um jeito: o Bass fica na frente do chefe,
   o Beat derruba sua água, o Treble acerta de longe e o Choir cura a matilha. */
import * as THREE from 'three';
import { Canino } from './canino.js';
import { CAES, makeDog } from './dogs.js';
import { mapa } from './caminho.js';
import { danoDe, laser, ritmoDe, velDe, vidaChefeDe, vidaDe } from './foes.js'; import { pintaAviso } from './perigo.js';
import { WORLD_R, castWorld, groundAt, resolve } from './world.js';

const { clamp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), RR = (a, b) => a + (b - a) * Math.random(), R = Math.random;
const v1 = V(), v2 = V(), v3 = V(), l0 = V(), OURO = [1, .72, .15, 1.7], LUZ = { grave: [.25, .8, 1, 1.7], agudo: [1, .5, .1, 1.8], ritmo: [.6, 1, .15, 1.6], coro: [1, .45, .8, 1.6] };
const TIPOS = { // dist: a que distância do jogador cada um quer ficar; voz: altura do latido
  grave: { nome: 'Bass', voz: .78, hp: 160, sp: 7.8, dist: 4, pts: 250, cd: [1, 1.7] }, agudo: { nome: 'Treble', voz: 1.65, hp: 75, sp: 8.6, dist: 15, pts: 250, cd: [1.2, 2] },
  ritmo: { nome: 'Beat', voz: 1.05, hp: 115, sp: 10.4, dist: 7, pts: 250, cd: [1, 1.8] }, coro: { nome: 'Choir', voz: 1.35, hp: 75, sp: 8.2, dist: 19, pts: 300, cd: [1.6, 2.6] },
};

class Bicho {
  constructor(g, type, tipo, T, s, x, z, wave) {
    const y = groundAt(x, z, g.player.pos.y + 2).h;
    Object.assign(this, { g, type, tipo, T, s, sp: T.sp * velDe(wave), dm: danoDe(wave) * (T.forca || 1), rt: ritmoDe(wave), pos: V(x, y, z), vel: V(), yaw: 0, stun: 0, dead: false, grounded: false, cd: RR(1.2, 2), est: 'cai', t: 0, giro: 5, vez: R() < .5 ? -1 : 1, atacando: false, aberto: false, idade: 0, cor: null, cheia: 0 });
    const m = this.m = makeDog(tipo); g.scene.add(m); this.an = new Canino(m, s); this.rig = { root: m, feet: this.an.feet, dispose: () => { this.som?.(); m.removeFromParent(); m.dispose(); } }; m.position.copy(this.pos); this.acesas = m.nLuzes;
    this.an.pisou = (i, u) => { if (type === 'boss') { g.audio.foe.step('piso', Math.min(1, u * .5)); if (u > 1.2) g.player.cam.shake = Math.max(g.player.cam.shake, .16 * clamp(1 - this.pos.distanceTo(g.player.pos) / 22, 0, 1)); } };
  }
  // salta de dentro do círculo de som aberto no chão de altura y, até h acima dele
  salta(y, h) { const f = 2.2 * this.s; this.brota = y; this.pos.y = y - f; this.vel.set(0, Math.sqrt(48 * (f + h)), 0); this.grounded = false; this.m.visible = true; this.oculto = false; }
  vai(est, pose = {}) { this.som?.(); this.som = null; /* quem muda de estado para de uivar */ this.est = est; this.t = 0; this.n = 0; this.an.pose(pose); }
  cabeca(o) { this.m.updateWorldMatrix(true, false); this.m.cabeca.updateWorldMatrix(false, false); return o.set(0, -.2, -.3).applyMatrix4(this.m.cabeca.matrixWorld); }
  hitTest(p, r) {
    if (this.dead || this.oculto || this.est === 'morre') return null; const s = this.s, c = Math.cos(this.yaw), n = Math.sin(this.yaw), x = p.x - this.pos.x, y = p.y - this.pos.y, z = p.z - this.pos.z; if (x * x + z * z > (1.25 * s + r) ** 2 || y < -r || y > 2.1 * s + r) return null;
    l0.set(x * c - z * n, y, x * n + z * c).divideScalar(s); const q = r / s, H = this.m.cabeca.position, dx = l0.x - H.x, dy = l0.y - H.y, dz = l0.z - H.z; if (Math.abs(dx) < .4 + q && Math.abs(dy) < .47 + q && Math.abs(dz) < .26 + q) return 'head';
    v3.copy(l0).sub(this.m.corpo.position); const e = this.m.corpo.rotation.x, yy = v3.y * Math.cos(e) + v3.z * Math.sin(e), zz = v3.z * Math.cos(e) - v3.y * Math.sin(e); if (((v3.x) / (.29 + q)) ** 2 + ((yy - .58) / (.28 + q)) ** 2 + ((zz - .12) / (.47 + q)) ** 2 < 1) return 'torso';
    return Math.abs(Math.abs(l0.x) - .33) < .14 + q && l0.y < .62 && Math.abs(l0.z - .08) < .5 + q ? 'legL' : null;
  }
  hit(dmg, p, dir, part) {
    if (this.dead || this.oculto || this.est === 'morre') return; const g = this.g, boss = this.type === 'boss', critico = part === 'head' && (!boss || this.aberto); if (critico) dmg *= g.player.k.cabeca;
    this.hp -= dmg; this.dor = (this.dor || 0) + dmg; g.stats.hit = critico ? 2 : 1; this.m.plastico.emissiveIntensity = critico ? .5 : .22; g.audio.foe.crack(); g.fx.splash(p, critico ? 9 : 5, 2.6, .045 * Math.min(2, this.s), v2.copy(dir).multiplyScalar(-.9)); if (critico) g.fx.bubbles(p, 3, 2.4, .1);
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw); this.an.tranco((dir.x * c - dir.z * n) * -1.1 / this.s, (dir.x * n + dir.z * c) * 1.1 / this.s, clamp(dmg / 14, .3, 2)); this.vel.addScaledVector(dir, 1.2 / this.s ** 2);
    const a = Math.max(0, Math.ceil(this.hp / this.max * this.m.nLuzes)); if (a < this.acesas) { this.acesas = a; this.cabeca(v1); g.fx.bubbles(v1, 6, 3, .1 * this.s); this.cacos(v1, 5, .3 * this.s, dir, this.s * .6); g.audio.foe.pop(); }
    if (this.hp <= 0) this.die(dir);
  }
  cacos(p, n, r, dir, s) { for (let i = 0; i < n; i++) { v3.set(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(); this.g.fx.shards.add(v2.copy(p).addScaledVector(v3, r), v3.multiplyScalar(RR(1, 4)).addScaledVector(dir, 2).setY(RR(0, 4)), RR(.08, .2) * s); } }
  burst(p, n, r, dir, s) { if (n === 20) this.m.dispose(); this.cacos(p, n, r, dir, s); this.g.fx.bubbles(p, 5, 2.6, .1 * s); }
  // o brinquedo se desmonta: cabeça, patas e rabo saltam inteiros e quebram no chão
  die(dir = UP) {
    if (this.dead) return; this.dead = true; this.som?.(); this.marca?.(); this.las?.removeFromParent(); const g = this.g, s = this.s, m = this.m; m.updateMatrixWorld(true); m.plastico.emissiveIntensity = 0;
    const solta = (o, x, y, z, b) => { const e = new THREE.Group(); e.position.set(x, y, z).applyMatrix4(o.matrixWorld); g.scene.add(e); e.attach(o); g.falling.push({ m: e, v: V(this.vel.x * .4 + RR(-3, 3) + dir.x * 2, RR(3, 7) * Math.sqrt(s / 1.3), this.vel.z * .4 + RR(-3, 3) + dir.z * 2), w: V(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(), r: RR(3, 9), e: this, s: s * 1.4, b }); };
    solta(m.cabeca, 0, 0, 0, 20); m.patas.forEach((o, i) => solta(o, i % 2 ? .33 : -.33, .3, i < 2 ? -.2 : .4, 9)); solta(m.rabo, 0, .05, 0, 4);
    v1.copy(this.pos).setY(this.pos.y + .6 * s); this.cacos(v1.clone(), 26, .35 * s, dir, s); g.fx.splash(v1.copy(this.pos).setY(this.pos.y + .6 * s), 40, 4.5, .08 * s); g.fx.bubbles(v1, 26, 5, .14 * s); g.fx.rings.add(v1.x, v1.y, v1.z, 0, 1, 0, 2.4 * s, .5, 1); g.audio.foe.smash(s > 2 ? 1.2 : .6); g.audio.foe.late(s > 2 ? .5 : 1.5, .6); m.removeFromParent(); g.onKill(this);
  }
  // corpo no mundo: acelera para (wx, wz), cai, encosta nas coisas. Devolve a força da batida contra uma parede
  anda(dt, wx, wz, k, ac = 6) {
    if (this.est === 'nasce') { this.vel.set(0, 0, 0); return 0; }
    if (this.brota !== undefined) { this.vel.y -= 24 * dt; this.pos.y += this.vel.y * dt; this.pousou = this.grounded = false; if (this.pos.y > this.brota) this.brota = undefined; return 0; } // ainda atravessa o chão
    const p = this.pos, v = this.vel, s = this.s, l = Math.max(1, Math.hypot(wx, wz)); if (this.av > 0) { this.av -= dt; const t = wx; wx = wx * .2 - wz * this.as; wz = wz * .2 + t * this.as; }
    if (this.grounded) { const a = 1 - Math.exp(-ac * dt); v.x += (wx / l * this.sp * k - v.x) * a; v.z += (wz / l * this.sp * k - v.z) * a; } v.y -= 24 * dt; const oy = p.y, vh = Math.hypot(v.x, v.z); p.addScaledVector(v, dt); const r0 = Math.hypot(p.x, p.z); if (r0 > WORLD_R - 6) { p.x *= (WORLD_R - 6) / r0; p.z *= (WORLD_R - 6) / r0; }
    const bx = p.x, bz = p.z; resolve(p, v, .4 * s, 1.35 * s); const bateu = Math.hypot(p.x - bx, p.z - bz) > .02 ? vh - Math.hypot(v.x, v.z) : 0, was = this.grounded, gr = groundAt(p.x, p.z, Math.max(p.y, oy)).h; if (bateu > .5 && was && !(this.av > 0)) { this.av = RR(.6, 1.1); this.as = R() < .5 ? 1 : -1; }
    this.pousou = false; if (v.y <= 0 && (p.y <= gr || (was && p.y - gr < .35))) { this.pousou = !was; if (!was) this.an.pousa(clamp(-v.y / 14, .3, 1.3)); p.y = gr; v.y = 0; this.grounded = true; } else this.grounded = false; return bateu;
  }
  olha(dt, x, z, k = this.giro) { const d = Math.atan2(-x, -z) - this.yaw, e = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += clamp(e * (1 - Math.exp(-k * dt)), -5 * dt, 5 * dt); return e; }
  // com uma parede no meio, troca o rumo w pelo caminho em volta dela
  contorna(dt, w) {
    const p = this.pos, P = this.g.player.pos, m = mapa(this.s); if ((this.tn = (this.tn ?? 0) - dt) < 0) { this.tn = .25; if (m.reto(p.x, p.z, P.x, P.z)) { this.nav = null; const l = Math.hypot(P.x - p.x, P.z - p.z) || 1, q = this.vez * 2.5 / l; if (!m.reto(p.x, p.z, p.x - (P.z - p.z) * q, p.z + (P.x - p.x) * q)) this.vez *= -1; } else { m.campo(P, performance.now() / 1000); this.nav = m.rumo(p); } }
    if (this.nav) { const x = this.nav[0] - p.x, z = this.nav[1] - p.z, l = Math.hypot(x, z) || 1; w.set(x / l, 0, z / l); } return w;
  }
  separa(o) { for (const e of this.g.enemies) if (e !== this) { const x = this.pos.x - e.pos.x, z = this.pos.z - e.pos.z, d = Math.hypot(x, z), m = 1.6 * (this.s + e.s); if (d < m && d > .01) { o.x += x / d * (1 - d / m) * 2.6; o.z += z / d * (1 - d / m) * 2.6; } } return o; }
  // parábola até um ponto, em T segundos
  pula(x, y, z, T) { const p = this.pos; this.vel.set((x - p.x) / T, (y - p.y) / T + 12 * T, (z - p.z) / T); this.grounded = false; }
  // ensaia o salto até (x, z) com a mesma física, em arcos cada vez mais altos. Devolve o que chega lá sem bater em nada, com o lugar e a hora do pouso; null: não dá
  ensaia(x, z, T0, erro = 1.2) {
    const s = this.s, y = groundAt(x, z, this.g.player.pos.y + 1).h, q = V(), v = V(), h = 1 / 60;
    for (const T of [T0, T0 * 1.25, T0 * 1.5, T0 * 1.8]) {
      q.copy(this.pos); v.set((x - q.x) / T, (y - q.y) / T + 12 * T, (z - q.z) / T); const vx = v.x, vz = v.z; let t = 0;
      while ((t += h) < T + 1) { v.y -= 24 * h; const oy = q.y; q.addScaledVector(v, h); resolve(q, v, .4 * s, 1.35 * s); if (Math.abs(v.x - vx) + Math.abs(v.z - vz) > .5) break; const gr = groundAt(q.x, q.z, Math.max(q.y, oy)).h; if (v.y <= 0 && q.y <= gr) { if (Math.hypot(q.x - x, q.z - z) < erro) return { x: q.x, y: gr, z: q.z, t, vx, vy: (y - this.pos.y) / T + 12 * T, vz }; break; } }
    } return null;
  }
  // batida no chão: anel que corre e se pula por cima
  tremor(n, sp, dmg, cor, r, area) {
    const g = this.g, p = this.pos, P = g.player; for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.enemyShot(v3.copy(p).setY(p.y + .45), v1.set(Math.cos(a), 0, Math.sin(a)), sp, dmg * this.dm, .3, { c: cor, t: 24 / sp }); }
    g.fx.rings.add(p.x, p.y + .15, p.z, 0, 1, 0, r * 2, .7); g.fx.splash(v1.copy(p).setY(p.y + .3), 14 * this.s | 0, 5, .08); g.world.lawn.stamp(p.x, p.z, r, .6, 0, 0, 10); g.audio.foe.boom(); const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z); P.cam.shake = Math.max(P.cam.shake, clamp(1 - d / 26, 0, .8)); if (area && d < r && Math.abs(P.pos.y - p.y) < 1.6) g.hurt(area * this.dm, v2.set((P.pos.x - p.x) / (d || 1), .5, (P.pos.z - p.z) / (d || 1)), 11);
  }
  encosta(alc, dmg, kb) { const P = this.g.player, x = P.pos.x - this.pos.x, z = P.pos.z - this.pos.z, d = Math.hypot(x, z) || 1; if (d < alc && Math.abs(P.pos.y - this.pos.y) < 1.2 * this.s) { this.g.hurt(dmg * this.dm, v2.set(x / d, .4, z / d), kb); return true; } return false; }
  luzes(dt) {
    const N = this.m.nLuzes, t = this.idade, a = this.acesas; this.m.plastico.emissiveIntensity *= Math.exp(-12 * dt); const f = this.est === 'tonto' ? () => R() < .5 ? .15 : .9 : this.aberto ? () => 1.25 + Math.sin(t * 18) * .45 : this.cheia > 0 ? i => i / N < this.cheia ? 1.7 : .25 : i => .5 + .6 * Math.max(0, Math.sin(t * 6.283 - i * .7)) ** 3;
    this.m.acende(i => i < a ? f(i) : 0, this.cor);
  }
}

export class Cao extends Bicho {
  constructor(g, tipo, x, z, wave) {
    super(g, 'cao', tipo, TIPOS[tipo], 1.3, x, z, wave); this.hp = this.max = this.T.hp * vidaDe(wave); this.cd = RR(1.6, 2.6); this.tLat = RR(.2, 2.5); this.nLat = 0;
    if (tipo === 'agudo') { this.las = laser(); this.las.visible = false; g.scene.add(this.las); this.mira = V(); }
  }
  livre() { if (this.caca > 0) return true; let n = 0, max = 2; for (const e of this.g.enemies) if (e !== this) { if (e.type === 'cao' && e.atacando) n++; else if (e.fase === 2) max = 3; } return n < max; }
  // latidos de enfeite, só rondando: séries de um a três, um cão por vez, e às vezes outro responde. Não avisam nada, então ficam baixos e calam durante o uivo do chefe
  tagarela(dt, d) {
    const g = this.g; this.tLat -= dt; if (this.est !== 'ronda' || this.cai !== undefined || this.tLat > 0) { if (this.est !== 'ronda') this.nLat = 0; return; }
    if (!this.nLat) { if (g.enemies.some(e => e !== this && (e.nLat > 0 || (e.type === 'boss' && e.som)))) { this.tLat = RR(.3, .9); return; } this.nLat = 1 + (R() * 3 | 0); }
    g.audio.foe.latido(this.T.voz, clamp(1.15 - d / 45, .2, 1)); this.an.late(.75); if (--this.nLat) this.tLat = RR(.2, .28); else { this.tLat = RR(5, 9); const o = g.enemies.filter(e => e !== this && e.type === 'cao'); for (const e of o) e.tLat = Math.max(e.tLat, RR(2.4, 4)); if (o.length && R() < .3) o[R() * o.length | 0].tLat = RR(.35, .6); }
  }
  // levou tiro andando: pula de lado, para onde houver espaço
  hit(dmg, p, dir, part) {
    super.hit(dmg, p, dir, part); if (this.dead || this.cai !== undefined || this.est !== 'ronda' || !this.grounded || this.idade < (this.esq || 0)) return; const q = this.pos, m = mapa(this.s), l = Math.hypot(dir.x, dir.z) || 1; let k = this.vez;
    for (let i = 0; i < 2; i++, k = -k) { const x = -dir.z / l * k, z = dir.x / l * k; if (!m.reto(q.x, q.z, q.x + x * 5, q.z + z * 5)) continue; this.esq = this.idade + RR(1.5, 2.4); this.vel.set(x * 10, 5, z * 10); this.grounded = false; this.vai('salta'); return; }
  }
  fim(cansa = .7) { this.atacando = false; this.cheia = 0; this.cd = RR(...this.T.cd) / this.rt; this.caca = 0; this.vai('cansa', { ofega: 1, cabisbaixo: .35 }); this.t = -cansa * .75; this.las && (this.las.visible = false); }
  update(dt) {
    const g = this.g, P = g.player, p = this.pos, dx = P.pos.x - p.x, dy = P.pos.y - p.y, dz = P.pos.z - p.z, d = Math.hypot(dx, dz) || .01, ux = dx / d, uz = dz / d, T = this.tipo; this.t += dt; this.idade += dt; this.stun -= dt; const w = l0.set(0, 0, 0).clone(); let k = 1, ac = 6, vira = 5, alvo = 0; this.tagarela(dt, d);
    if (this.cai !== undefined) { k = 0; vira = 0; this.cheia = 0; this.marca?.(); if (this.las) this.las.visible = false; this.an.pose({ cabisbaixo: 1 }); } // o chefe caiu: a matilha desliga junto
    else if (this.stun > 0 && !this.grounded) { if (this.est === 'sobe') this.marca?.(); this.atacando = false; this.cheia = 0; if (this.las) this.las.visible = false; if (this.est !== 'cai') this.vai('cai'); }
    else if (this.est === 'cai') { if (this.grounded) { this.vai('ronda'); } }
    else if (this.est === 'cansa') { k = 0; if (this.t > 0) this.vai('ronda'); }
    else if (this.est === 'ronda') {
      this.cd -= dt; if (this.caca > 0) { this.caca -= dt; this.cor = 0xffb52a; this.cheia = 1; } else this.cor = null; const chefe = g.enemies.find(e => e.type === 'boss'), D = this.T.dist, f = clamp((d - D) / 2.5, -1, 1), lado = Math.abs(f) < .6 ? .55 : .3; if (R() < dt * .25) this.vez *= -1; w.set(ux * f - uz * this.vez * lado, 0, uz * f + ux * this.vez * lado);
      if (T === 'grave' && chefe && !(this.caca > 0) && chefe.est !== 'morre') { const x = chefe.pos.x - P.pos.x, z = chefe.pos.z - P.pos.z, l = Math.hypot(x, z) || 1, r = Math.min(5, l * .5), gx = P.pos.x + x / l * r - p.x, gz = P.pos.z + z / l * r - p.z, c = Math.hypot(gx, gz); w.set(gx, 0, gz).multiplyScalar(c > 1 ? 1 / c : 0); } // guarda-costas: entre você e o chefe
      if (T === 'coro' && chefe) { const cx = chefe.pos.x + (chefe.pos.x - P.pos.x) * .5 - p.x, cz = chefe.pos.z + (chefe.pos.z - P.pos.z) * .5 - p.z, c = Math.hypot(cx, cz); w.set(cx, 0, cz).multiplyScalar(c > 2.5 ? 1 / c : 0); } // fica atrás do chefe
      if (T !== 'coro') this.contorna(dt, w); this.separa(w); if (w.length() < .4) k = 0; else k = clamp(w.length(), .35, 1); if (Math.abs(f) < 1 && k < .7) k = Math.min(k, .5); this.an.quer.danca = k < .1 ? 1 : 0;
      if (T === 'grave' && this.cd < 0 && this.grounded && d > 7 && d < (this.caca > 0 ? 26 : 17) && this.livre()) { this.pula(P.pos.x + P.vel.x * .4 - ux * 2.5, groundAt(P.pos.x, P.pos.z, P.pos.y + 1).h + .3, P.pos.z + P.vel.z * .4 - uz * 2.5, clamp(d / 15, .7, 1.2)); this.vai('salta'); g.audio.foe.late(.9, .8); } // o Bass deixa a guarda voando e pisa ao lado de você; na caçada, vem de mais longe
      else if (this.grounded && dy > 2.5 && d < 20 && P.grounded && this.cd < 1 && T !== 'coro' && T !== 'agudo') { this.pula(P.pos.x - ux * 2, P.pos.y + .4, P.pos.z - uz * 2, clamp(Math.sqrt(dy / 5), .9, 1.7)); this.cd = 1.2; this.vai('salta'); g.audio.foe.late(1.5, .5); }
      else if (this.cd < 0 && this.grounded) {
        if (T === 'coro') { if (g.enemies.some(e => e !== this && e.est !== 'morre' && e.hp < e.max * .97 && e.pos.distanceTo(p) < 26 && e.m)) { this.dor = 0; this.vai('canta', { uiva: 1, senta: 1 }); this.som = g.audio.foe.uivo(1.9, 1.3); } else this.cd = 1; }
        else if (this.livre() && d < { grave: 7.5, ritmo: 13, agudo: 32 }[T] && Math.abs(dy) < (T === 'agudo' ? 30 : 3) && (T !== 'agudo' || castWorld(this.cabeca(v1), v3.copy(P.pos).setY(P.pos.y + 1).sub(v1).normalize(), d, 0, .6) > d - 1.5)) { this.atacando = true; if (T === 'grave') { this.vai('sobe', { empina: 1 }); g.audio.foe.late(.85, .8); this.vel.set(0, 0, 0); this.marca = g.marks.add(p.x, p.y, p.z, 3.2, .85, 17 * this.dm); } else if (T === 'ritmo') { this.vai('mira', { agacha: 1 }); g.audio.foe.beep(1.2); } else { this.vai('foca', { encara: 1, agacha: .4 }); g.audio.foe.tone(700, 2100, 1.05, .035); } } else if (this.livre()) this.cd = .25; else this.cd = .5;
      }
    }
    else if (this.est === 'salta') { k = 0; if (this.grounded) this.vai('ronda'); }
    // Bass: empina e pisa com tudo
    else if (this.est === 'sobe') { k = 0; this.vel.x = this.vel.z = 0; this.cheia = this.t / .8; if (this.t > .72) { this.an.quer.empina = 0; } if (this.t > .85) { this.an.p.empina = 0; this.an.pousa(1.5); this.tremor(18, 13, 11, LUZ.grave, 3.2, 17); this.fim(1.3); } }
    // Beat: três investidas no compasso, remirando entre elas
    else if (this.est === 'mira') { k = 0; vira = 12; const T0 = this.n ? .3 : .55; this.cheia = clamp(this.t / T0, 0, 1); if (this.t > T0) { const n = this.n; this.vai('corre', { ofega: 1 }); this.n = n; this.dir = V(dx + P.vel.x * d / 26, 0, dz + P.vel.z * d / 26).normalize(); this.tocou = false; g.audio.foe.late(1.55 + n * .16, .7); g.fx.rings.add(p.x, p.y + .6, p.z, ux, 0, uz, 1.5, .35, 1); } }
    else if (this.est === 'corre') { vira = 0; this.vel.x = this.dir.x * 20; this.vel.z = this.dir.z * 20; w.copy(this.dir); k = 20 / this.sp; if (!this.tocou && this.encosta(1.5, 13, 9)) { this.tocou = true; const a = Math.min(P.water, 18); P.water -= a; if (a > 1) { g.fx.splash(v1.copy(P.pos).setY(P.pos.y + 1), 16, 4, .07); g.audio.foe.pop(); } } /* a trombada derrama sua água */ if (this.t > .36) { const n = this.n + 1; this.vel.multiplyScalar(.35); if (n < 3) { this.vai('mira', { agacha: 1 }); this.n = n; g.audio.foe.beep(1.2 + n * .2); } else this.fim(1.2); } }
    // Treble: a linha segue o ponto para onde você vai, trava um instante e então vem o feixe
    else if (this.est === 'foca') {
      k = 0; vira = 9; const o = this.cabeca(v1.clone()), trava = this.t > .85; this.cheia = this.t / 1.12; if (!trava) { const q = .27 + d / 80, y = P.grounded ? P.pos.y : Math.max(groundAt(P.pos.x, P.pos.z, P.pos.y).h, P.pos.y + P.vel.y * q - 12 * q * q); this.mira.copy(P.pos).addScaledVector(P.vel, q).setY(y + 1).sub(o).normalize(); } else vira = 0; const l = castWorld(o, this.mira, 60, 0, .5), L = this.las, e = trava ? .04 : .013; L.visible = true; L.position.copy(o); L.lookAt(v3.copy(o).add(this.mira)); L.scale.set(e, e, l); pintaAviso(L.material.color, 17 * this.dm); /* os três tiros não somam: só o primeiro fere */ L.material.opacity = trava ? .6 + .4 * Math.sin(this.t * 90) : .6;
      if (this.t > 1.12) { for (let i = 0; i < 3; i++) g.enemyShot(v2.copy(o).addScaledVector(this.mira, -i * 1.1), this.mira, 80, 17 * this.dm, .34, { c: LUZ.agudo, t: 1.1 }); g.fx.rings.add(o.x, o.y, o.z, this.mira.x, this.mira.y, this.mira.z, 1.3, .3, 1); g.audio.foe.shoot(1.6, 5); g.audio.foe.late(2, .8); this.an.late(1.2); this.fim(1); }
    }
    // Choir: canta e cura quem está perto; doeu, parou
    else if (this.est === 'canta') {
      k = 0; vira = 2; this.cheia = this.t / 1.3; if (this.dor > 32) { g.audio.foe.late(2.1, .7); this.an.late(1); this.fim(1.2); this.cd = 4.5; }
      else if (this.t > 1.3) { for (const e of g.enemies) if (e !== this && e.m && e.est !== 'morre' && e.pos.distanceTo(p) < 26) { e.hp = Math.min(e.max, e.hp + e.max * (e.type === 'boss' ? .035 : .3)); e.acesas = Math.ceil(e.hp / e.max * e.m.nLuzes); g.fx.rings.add(e.pos.x, e.pos.y + .2, e.pos.z, 0, 1, 0, 1.6 * e.s, .8, 1); g.fx.bubbles(v1.copy(e.pos).setY(e.pos.y + e.s * .7), 9, 2, .1 * e.s); } g.fx.rings.add(p.x, p.y + .9, p.z, 0, 1, 0, 6, .9, 1); g.audio.foe.chime([784, 988, 1175]); this.fim(.4); this.cd = RR(4.5, 6); }
    }
    if (vira) { if (this.est === 'ronda' && this.vel.length() > 5) this.olha(dt, this.vel.x, this.vel.z, 7); else this.olha(dt, dx, dz, vira); const a = Math.atan2(-dx, -dz) - this.yaw; alvo = Math.atan2(Math.sin(a), Math.cos(a)); }
    this.anda(dt, w.x, w.z, k, ac); if (this.dead) return; this.an.update(dt, { pos: p, vel: this.vel, yaw: this.yaw, grounded: this.grounded, alvo }); this.luzes(dt);
  }
}

const ORDEM = ['ritmo', 'coro', 'grave', 'agudo']; // toda dupla seguida tem um que vai para cima de você
export class Chefe extends Bicho {
  constructor(g, x, z, wave, T) { super(g, 'boss', 'chefe', T, 3.2, x, z, wave); this.hp = this.max = vidaChefeDe(T, wave); this.chamou = R() * 4 | 0; this.tUivo = 0; this.fase = 1; this.ult = ''; this.tCaca = 0; this.portais = []; this.oculto = true; this.m.visible = false; this.vai('nasce'); }
  get caes() { return this.g.enemies.filter(e => e.type === 'cao' && !e.dead); }
  cansa(t) { this.atacando = false; this.cheia = 0; this.cor = null; this.aberto = true; this.vai('cansa', { ofega: 1, cabisbaixo: .55 }); this.t = -t; }
  tonto(t) { this.atacando = false; this.cheia = 0; this.cor = null; this.aberto = true; this.vai('tonto', { cabisbaixo: 1 }); this.t = -t; }
  volta() { this.aberto = false; this.cor = null; this.cheia = 0; this.vai('ronda'); this.cd = RR(.9, 1.6) * (this.fase === 2 ? .72 : 1) + this.caes.length * .15; }
  die(dir) { // as luzes se apagam cambaleando; só depois ele desmonta, e a matilha cai junto
    if (this.est === 'morre') return; const g = this.g; this.hp = 0; this.marca?.(); this.acesas = this.m.nLuzes; this.dirM = dir.clone(); this.cor = null; this.cheia = 0; this.aberto = false; this.calaUivo(); this.vai('morre', { cabisbaixo: 1 }); g.audio.foe.uivo(.55, 1.5); g.player.cam.shake = .6; this.caes.forEach((c, i) => { c.stun = 9; c.cai = .5 + i * .3; });
  }
  calaUivo() { this.som?.(); this.som = null; for (const o of this.portais) o.luz.fecha(); this.portais = []; }
  // chama um grupo: três de uma vez, quatro na fúria, até quatro ou seis em campo. Só um Choir por vez; os outros podem repetir na fúria
  uiva() {
    const l = this.caes.map(c => c.tipo), n = Math.min(this.fase + 2, 2 + this.fase * 2 - l.length); this.fila = [];
    for (let i = 0; i < 12 && this.fila.length < n; i++) { const t = ORDEM[this.chamou++ % 4]; if ([...l, ...this.fila].filter(o => o === t).length < (t === 'coro' ? 1 : this.fase)) this.fila.push(t); }
    this.aberto = true; this.dor = 0; this.vai('uiva', { uiva: 1, senta: 1 }); this.som = this.g.audio.foe.uivo(.8, 2.6, this.fila.length);
    // cada cão convocado ganha um círculo de som na cor dele: mostra de onde ele vai saltar, e some se o uivo for interrompido
    this.portais = this.fila.map((t, i) => { const p = this.pos, a = this.yaw + (i - (this.fila.length - 1) / 2) * 1.5 + (this.fila.length < 3 ? 1.57 * this.vez : 0), x = p.x - Math.sin(a) * 6, z = p.z - Math.cos(a) * 6, y = groundAt(x, z, p.y + 2).h; return { t, x, y, z, luz: this.g.entradas.abre({ x, y, z, R: 2.1, cor: CAES[t].cor, som: 1, alt: 7 }) }; }); }
  // a chegada: três batidas graves no chão, cada uma mais forte, e ele salta de dentro
  chega() {
    const g = this.g, p = this.pos, A = g.audio.foe, perto = clamp(1.2 - p.distanceTo(g.player.pos) / 45, 0, 1), cam = g.player.cam; if (!this.palco) { this.chao = p.y; this.palco = g.entradas.abre({ x: p.x, y: p.y, z: p.z, R: 4.6, cor: 0xffb52a, som: 1, alt: 14 }); A.tone(40, 95, 1.7, .3); }
    if (this.n < 3 && this.t > .4 + this.n * .45) { const k = ++this.n; A.tone(150, 38, .4, .4 + k * .1); A.noise(140, .8, .25, .35 + k * .1, 'lowpass', 50); cam.shake = Math.max(cam.shake, (.15 + k * .16) * perto); g.fx.rings.add(p.x, this.chao + .15, p.z, 0, 1, 0, 5 + k * 3, .7); g.fx.bubbles(v1.set(p.x, this.chao + .4, p.z), 6 + k * 5, 3 + k, .16); g.world.lawn.stamp(p.x, p.z, 4 + k, .6, 0, 0, 6); }
    if (this.t < 1.8) return; this.salta(this.chao, 5); this.vai('cai'); A.boom(); A.late(.45, 1); cam.shake = Math.max(cam.shake, .6 * perto); g.fx.splash(v1.set(p.x, this.chao + .5, p.z), 60, 9, .1); g.fx.rings.add(p.x, this.chao + 1.5, p.z, 0, 1, 0, 9, .7, 1);
  }
  escolhe(d, dy) {
    const alto = dy > 3, l = [['late', d < 24 ? 3 : 1], ['bote', d > 5 ? 3 : 1.5], ['investe', d > 7 && Math.abs(dy) < 2.5 ? 2.6 : 0], ['compasso', d < 20 && !alto ? 2.4 : 0], ['comanda', this.tCaca < 0 && this.caes.length > 1 ? 9 : 0]].map(([n, k]) => [n, n === this.ult ? k * .25 : alto && n === 'bote' ? k * 3 : k]); let r = R() * l.reduce((a, b) => a + b[1], 0); const n = (l.find(a => (r -= a[1]) < 0) || l[0])[0]; this.ult = n; this.atacando = true; const A = this.g.audio.foe;
    if (n === 'late') { this.vai('late', { encara: 1 }); A.tone(120, 260, .5, .12, 'sawtooth'); } else if (n === 'bote') { this.vai('arma', { agacha: 1 }); this.pulos = this.fase + 1; A.late(.45, .7); }
    else if (n === 'compasso') { this.vai('compasso', { empina: 1 }); A.tone(55, 110, .9, .3); } else if (n === 'comanda') { this.vai('comanda', { encara: 1 }); this.tCaca = 12; A.tone(300, 900, .7, .08, 'sawtooth'); }
    else { this.voltas = this.fase; this.vai('cava', { cava: 1, agacha: .5 }); A.late(.5, .8); A.noise(300, .8, .7, .2, 'lowpass', 120); }
  }
  update(dt) {
    const g = this.g, P = g.player, p = this.pos, dx = P.pos.x - p.x, dy = P.pos.y - p.y, dz = P.pos.z - p.z, d = Math.hypot(dx, dz) || .01, ux = dx / d, uz = dz / d, w = V(); let k = 1, vira = 3.4, ac = 4; this.t += dt; this.idade += dt; this.stun -= dt; this.tUivo -= dt; this.tCaca -= dt;
    if (this.est === 'nasce') { k = 0; this.chega(); }
    else if (this.est === 'cai') { k = 0; if (this.grounded) { this.palco?.fecha(); this.palco = null; this.tremor(0, 1, 0, OURO, 5, 0); this.vai('entra', { sacode: 1 }); g.audio.foe.late(.5, 1); } }
    else if (this.est === 'entra') { k = 0; if (this.t > .7) this.an.pose({ encara: 1 }); if (this.t > 1.2) this.uiva(); }
    else if (this.est === 'cansa' || this.est === 'tonto') { k = 0; vira = this.est === 'tonto' ? 0 : 1; if (this.t > 0) { if (this.fase === 1 && this.hp < this.max * .5) this.furia(); else this.volta(); } }
    else if (this.est === 'furia') { k = 0; this.cor = 0xff3a2a; this.cheia = 1; if (this.n < 3 && this.t > .5 + this.n * .3) { this.n++; this.an.late(1.3); g.audio.foe.late(.5 - this.n * .03, 1); this.cabeca(v1); g.fx.rings.add(p.x, p.y + .5 + this.n, p.z, 0, 1, 0, 9, .6, 1); P.cam.shake = Math.max(P.cam.shake, .4); } if (this.t > 1.7) { this.volta(); this.cd = .3; this.tUivo = 0; } }
    else if (this.est === 'ronda') {
      this.cd -= dt; const f = d > 17 ? 1 : d < 8 ? -.8 : (d - 12) * .06; if (R() < dt * .2) this.vez *= -1; w.set(ux * f - uz * this.vez * .85, 0, uz * f + ux * this.vez * .85); this.contorna(dt, w); this.separa(w); k = this.nav || d > 20 ? 1.9 : 1;
      if (this.cd < 0 && this.grounded) { if (this.fase === 1 && this.hp < this.max * .5) this.furia(); else if (this.tUivo < 0 && this.caes.length <= this.fase) this.uiva(); else this.escolhe(d, dy); }
    }
    // uivo: parado, aberto e com as luzes na cor de quem vem. Bastante dano cala o uivo
    else if (this.est === 'uiva') {
      k = 0; vira = 0; const i = Math.min(this.fila.length - 1, this.t / 2.6 * this.fila.length | 0); this.cor = CAES[this.fila[i]].cor; this.cheia = clamp(this.t / 2.6, .15, 1); if ((this.t * 2.5 | 0) !== ((this.t - dt) * 2.5 | 0)) { this.cabeca(v1); g.fx.rings.add(v1.x, v1.y + .5, v1.z, 0, 1, 0, 5, .8, 1); }
      if (this.dor > this.max * .1 && this.t > .8) { this.calaUivo(); g.audio.foe.late(1.1, 1); g.audio.foe.smash(.4); this.an.tranco(1.5, 1, 1.5); this.tUivo = 8; g.score += 150; g.aviso?.('Howl interrupted'); this.tonto(2.2); }
      else if (this.t > 2.6) { for (const o of this.portais) { const c = new Cao(g, o.t, o.x, o.z, g.wave); c.salta(o.y, 2.2); g.enemies.push(c); g.fx.bubbles(v1.set(o.x, o.y + .5, o.z), 18, 4, .16); g.fx.splash(v1, 16, 5, .06); g.fx.rings.add(o.x, o.y + .15, o.z, 0, 1, 0, 3.4, .8); o.luz.fecha(); } this.portais = []; this.som = null; g.audio.foe.chime([392, 523, 659]); this.tUivo = 10; this.cansa(.6); }
    }
    // latidos: três leques de som, quatro na fúria, para onde você está indo; cada um passa pelos vãos do anterior
    else if (this.est === 'late') {
      k = 0; vira = 5; this.cheia = clamp(this.t / .7, 0, 1); if (this.t > .7 + this.n * .46) { const n = this.n++, m = this.fase === 1 ? 5 : 7, o = this.cabeca(v1.clone()); this.an.late(1.25); g.audio.foe.late(.62 + n * .07, 1); const a = v2.copy(P.pos).addScaledVector(P.vel, d / 27 * .7).setY(P.pos.y + 1).sub(o).normalize().clone(); g.fx.rings.add(o.x, o.y, o.z, a.x, a.y, a.z, 3.4, .4, 1); for (let i = 0; i < m; i++) g.enemyShot(o, v3.copy(a).applyAxisAngle(UP, (i - (m - 1) / 2 + (n % 2 ? .5 : 0)) * .15), 27, 14 * this.dm, .32, { c: OURO }); if (n === this.fase + 1) this.cansa(1.05); }
    }
    // bote: agacha, marca o ponto e salta; o pouso solta um anel. São dois seguidos, e três na fúria
    else if (this.est === 'arma') {
      k = 0; vira = 6; const T0 = this.pulos <= this.fase ? .4 : .75; this.cheia = clamp(this.t / T0, 0, 1); if (this.t > T0) { const T = clamp(d / 16, .75, 1.25), n = this.pulos; let c = null;
        for (const [f, e] of [[.7, .5], [0, .5], [0, 3.5]]) { const q = V(P.pos.x + P.vel.x * T * f - ux * e, 0, P.pos.z + P.vel.z * T * f - uz * e), l = Math.hypot(q.x - p.x, q.z - p.z), r = Math.hypot(q.x, q.z); if (l > 26) q.set(p.x + (q.x - p.x) * 26 / l, 0, p.z + (q.z - p.z) * 26 / l); else if (r > WORLD_R - 8) q.multiplyScalar((WORLD_R - 8) / r); if (c = this.ensaia(q.x, q.z, T)) break; }
        if (!c) { this.volta(); this.cd = .25; } // sem arco livre até você: não marca o chão e escolhe outro ataque
        else { this.marca = g.marks.add(c.x, c.y, c.z, 4.3, c.t, 26 * this.dm); this.vai('voa'); this.pulos = n - 1; this.salto = c; this.vel.set(c.vx, c.vy, c.vz); this.grounded = false; g.audio.foe.late(.6, 1); g.world.lawn.stamp(p.x, p.z, 3, .4, 0, 0, 8); } }
    }
    else if (this.est === 'voa') { k = 0; vira = 0; if (!this.grounded) { this.vel.x = this.salto.vx; this.vel.z = this.salto.vz; } /* tiro não desvia o salto */ if (this.grounded && this.t > .1) { this.tremor(this.fase === 1 ? 22 : 26, 15, 12, OURO, 4.3, 26); if (this.pulos > 0) { const n = this.pulos; this.vai('arma', { agacha: 1 }); this.pulos = n; } else this.cansa(1.35); } }
    // compasso: bate as patas no ritmo, um anel por batida. É pular na hora certa; o último vem dobrado, um rápido e um lento
    else if (this.est === 'compasso') {
      k = 0; vira = 2; const N = this.fase === 1 ? 4 : 6, B = this.fase === 1 ? .66 : .54, t = this.t - .85; this.cheia = t < 0 ? this.t / .85 : 1 - (t % B) / B; if (t > this.n * B) { const n = ++this.n; this.an.p.empina = 0; this.an.quer.empina = n < N ? 1 : 0; this.an.pousa(1.3); this.tremor(24, 14, 11, OURO, 3.8, 18); if (n === N) { this.tremor(20, 9, 11, [1, .3, .15, 1.7], 3.8, 0); this.cansa(1.6); } }
    }
    // caçada: um latido de ordem, as luzes da matilha acendem em dourado e todos atacam em sequência, enquanto o chefe continua a luta
    else if (this.est === 'comanda') {
      k = 0; vira = 5; this.cor = 0xffb52a; this.cheia = clamp(this.t / .7, 0, 1); if (this.t > .7) { this.an.late(1.4); g.audio.foe.late(.5, 1); g.audio.foe.chime([392, 392, 587]); this.cabeca(v1); g.fx.rings.add(v1.x, v1.y, v1.z, 0, 1, 0, 14, .7, 1); this.caes.filter(c => c.tipo !== 'coro').forEach((c, i) => { c.caca = 7; c.cd = .45 + i * .5; }); this.volta(); this.cd = .9; }
    }
    // investida: cava o chão e corre reto; quem o faz bater em algo o deixa tonto. Na fúria, errou, vira e vem de novo
    else if (this.est === 'cava') { k = 0; vira = this.t < (this.voltas < this.fase ? .35 : .75) ? 7 : 0; this.cheia = clamp(this.t / .95, 0, 1); if (R() < dt * 14) g.fx.splash(v1.set(p.x - Math.cos(this.yaw) * 1, p.y + .2, p.z + Math.sin(this.yaw) * 1), 2, 3, .07); if (this.t > (this.voltas < this.fase ? .5 : .95)) { this.vai('corre'); this.tocou = false; this.dir = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); g.audio.foe.late(.55, 1); } }
    else if (this.est === 'corre') {
      const a = Math.atan2(this.dir.x * uz - this.dir.z * ux, this.dir.x * ux + this.dir.z * uz); if (d > 4) this.dir.applyAxisAngle(UP, clamp(-a, -1.25 * dt, 1.25 * dt)); vira = 0; this.olha(dt, this.dir.x, this.dir.z, 12); w.copy(this.dir); k = 20 / this.sp; ac = 5; this.cheia = 1; if (!this.tocou && this.encosta(2.5, 26, 15)) this.tocou = true;
    }
    else if (this.est === 'morre') { k = 0; vira = 0; const N = this.m.nLuzes; const a = Math.max(0, Math.ceil(N * (1 - this.t / 1.5))); if (a < this.acesas) { this.acesas = a; g.audio.foe.pop(); this.cabeca(v1); g.fx.bubbles(v1, 7, 3, .2); } for (const c of this.caes) if (c.cai !== undefined && this.t > c.cai) c.die(UP); if (this.t > 1.75) { for (const c of this.caes) c.die(UP); g.marks.clear(); return super.die(this.dirM); } }
    if (vira) this.olha(dt, this.est === 'ronda' && this.vel.length() > 3 ? dx * .45 / d + this.vel.x / 8 : dx, this.est === 'ronda' && this.vel.length() > 3 ? dz * .45 / d + this.vel.z / 8 : dz, vira);
    const b = this.anda(dt, w.x, w.z, k, ac); if (this.est === 'corre') { if (b > 5) { this.cabeca(v1); g.fx.splash(v1, 30, 6, .12); this.cacos(v1.clone(), 12, .6, UP, 2); g.audio.foe.boom(); g.audio.foe.smash(.5); P.cam.shake = Math.max(P.cam.shake, .7); this.vel.set(-this.dir.x * 5, 5, -this.dir.z * 5); this.grounded = false; this.an.pousa(1.2); for (const t of g.fx.tanks) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < t.r + 3.4) t.hit(V(t.x + (p.x - t.x) * .5, p.y + 1.6, t.z + (p.z - t.z) * .5), 60); this.tonto(2.6); } else if (this.t > 1.5) { if (--this.voltas > 0) this.vai('cava', { cava: 1, agacha: .5 }); else this.cansa(1); } }
    const a = Math.atan2(-dx, -dz) - this.yaw; this.an.update(dt, { pos: p, vel: this.vel, yaw: this.yaw, grounded: this.grounded, alvo: this.est === 'morre' || this.est === 'tonto' ? 0 : Math.atan2(Math.sin(a), Math.cos(a)) }); this.luzes(dt);
  }
  furia() { this.fase = 2; this.aberto = false; this.atacando = false; this.vai('furia', { sacode: 1 }); this.g.audio.foe.uivo(.65, .9); }
}
// monta os cinco modelos e os deixa minúsculos na cena durante o carregamento, para a luta não travar ao começar; devolve quem os retira
export const aquece = scene => { const l = ['chefe', ...ORDEM].map(t => { const m = makeDog(t); m.traverse(o => { o.frustumCulled = false; }); m.scale.setScalar(.001); scene.add(m); return m; }); return () => { for (const m of l) m.removeFromParent(); /* sem dispose: soltar o último material apagaria o efeito já compilado */ }; };
