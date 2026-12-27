/* As tropas do golfinho. Cada bicho pede uma resposta diferente: a água-viva desce acendendo e dá um choque em volta (saia do círculo e bata enquanto
   ela murcha); o baiacu chega perto, incha e solta os espinhos, mas quem o derruba o transforma em bola: ele voa para onde o tiro ia e estoura nos outros;
   o caranguejo ameaça com as garras e corre de lado por uma faixa: tiros nessa hora, ou uma parede, o viram de barriga para cima. Os corpos estão em fauna.js. */
import * as THREE from 'three';
import { aura } from './enemies.js'; import { Baiacu, Medusa, Siri } from './fauna.js';
import { Corpo } from './golfinho.js'; import { ELITES, TYPES, velDe, vidaDe } from './foes.js'; import { mapa } from './caminho.js';
import { WORLD_R, chao, groundAt, heightAt, resolve, solidAt } from './world.js';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, RR = (a, b) => a + (b - a) * R();
const v1 = V(), v2 = V(), v3 = V(), MAR = 0x18b4ff, curva = a => Math.atan2(Math.sin(a), Math.cos(a));

class Vivo extends Corpo {
  constructor(g, k, x, z, wave, s) {
    const [tipo, el] = k.split('+'), T = TYPES[tipo], E = ELITES[el]; super(g, tipo, T, s, wave); this.el = E; this.hp = this.max = T.hp * vidaDe(wave) * (E?.vida || 1); this.dm *= E?.dano || 1; this.rt *= E?.ritmo || 1; this.sp = T.sp * velDe(wave) * (E?.vel || 1);
    const y = groundAt(x, z, 60).h; this.est = 'nasce'; this.t = 0; this.cd = RR(.6, 1.6) / this.rt; this.vez = R() < .5 ? -1 : 1; this.oculto = true; this.y0 = y; this.c = V(x, y - 2.2, z); this.yaw = R() * 6.28; this.pos.set(x, y - 60, z); this.poca = g.entradas.abre({ x, y, z, R: 1.7, cor: MAR, alt: 3, dura: 3 }); g.audio.foe.nasce(1.2, this.c.distanceTo(g.player.pos));
  }
  monta(m) { this.m = m; const a = this.el && aura(this.el); if (a) { this.anel = a; m.add(a); } m.visible = false; m.position.copy(this.c); this.g.scene.add(m); this.rig = { root: m, feet: m.feet || [], dispose: () => { this.poca?.fecha(); this.raio?.removeFromParent(); m.removeFromParent(); m.dispose(); } }; }
  vai(est) { this.est = est; this.t = 0; this.n = 0; }
  // sai da poça com um pulo; devolve true enquanto ainda está saindo
  nascendo(dt, alto) { if (this.est !== 'nasce') return false; const t = this.t - .45; if (t > 0) { if (this.oculto) { this.oculto = false; this.m.visible = true; this.g.fx.splash(v1.copy(this.c).setY(this.y0 + .3), 26, 5, .07); this.g.audio.foe.mergulho(.35); } const u = Math.min(1, t / .6); this.c.y = lerp(this.y0 - 2, this.y0 + alto, 1 - (1 - u) ** 2) + Math.sin(u * 3.14) * .9; if (u >= 1) { this.poca.fecha(); this.poca = null; this.vai('ronda'); } } return true; }
  hit(d, p, dir, part) {
    if (this.dead || this.oculto || this.est === 'solta') return; const g = this.g, critico = part === 'head'; d *= (this.aberto ? 1.5 : 1) * (critico ? g.player.k.cabeca : 1); this.hp -= d; g.stats.hit = critico || this.aberto ? 2 : 1; g.audio.foe.crack(); g.fx.splash(p, 5, 2.6, .05, v2.copy(dir).negate()); if (this.aberto) g.fx.bubbles(p, 2, 2.4, .1);
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw); this.fere(d, p, dir, dir.x * c - dir.z * n, dir.x * n + dir.z * c, clamp(d / 22, .15, 1)); if (this.hp <= 0) this.die(dir);
  }
  hurtEm(raio, dano, kb, alt = 4) { const P = this.g.player, x = P.pos.x - this.c.x, z = P.pos.z - this.c.z, d = Math.hypot(x, z) || 1; if (d > raio || Math.abs(P.pos.y + .9 - this.c.y) > alt) return false; this.g.hurt(dano * this.dm, v2.set(x / d, .45, z / d), kb); return true; }
  // o chefe caiu: vai embora em bolhas, sem contar como abatido
  parte() { if (this.dead) return; this.some(this.oculto ? 0 : 1); }
  some(k = 1) { this.dead = true; const g = this.g; if (k) { g.fx.splash(this.c, 34 * k | 0, 5, .08); g.fx.bubbles(this.c, 26 * k | 0, 4, .15); g.fx.rings.add(this.c.x, this.c.y, this.c.z, 0, 1, 0, 2.6, .45, 1); g.audio.foe.pop(); } this.rig.dispose(); }
  die() { this.some(); this.g.onKill(this); }
  separa(o, m = 3) { for (const e of this.g.enemies) if (e !== this && e.T.mar) { const x = this.c.x - e.c.x, z = this.c.z - e.c.z, d = Math.hypot(x, z); if (d < m && d > .01) { o.x += x / d * (1 - d / m) * 2; o.z += z / d * (1 - d / m) * 2; } } return o; }
  ocupados() { let n = 0; for (const e of this.g.enemies) if (e !== this && e.T.mar && e.atacando) n++; return n; }
  // voo: a velocidade perde força no ar, e o corpo desvia das paredes
  voa(dt, atrito, raio) { const p = this.c, v = this.vel; v.multiplyScalar(Math.exp(-atrito * dt)); p.addScaledVector(v, dt); const r = Math.hypot(p.x, p.z); if (r > WORLD_R - 6) { p.x *= (WORLD_R - 6) / r; p.z *= (WORLD_R - 6) / r; } v1.copy(p).setY(p.y - raio); resolve(v1, v, raio * .9, raio * 2); p.x = v1.x; p.z = v1.z; p.y = v1.y + raio; }
  piso() { return Math.max(.02, groundAt(this.c.x, this.c.z, this.c.y).h); }
  fecha(dt, s) { this.m.position.copy(this.c); this.pos.copy(this.c); this.pos.y -= s; if (this.oculto) this.pos.y = -60; if (this.anel) { this.anel.position.y = this.topo + Math.sin(this.tt * 3) * .05; this.anel.rotation.y += dt * 2; } }
}

/* ---------- água-viva ---------- */
const ARCOS = 8, SEG = 9, raioM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { f: { value: 1 } }, vertexShader: 'varying float x; void main(){ x=uv.x; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float x; uniform float f; void main(){ float d=abs(x*2.-1.); gl_FragColor=vec4(mix(vec3(1.,.55,.95),vec3(1.,1.,.85),smoothstep(.5,.0,d))*(pow(1.-d,2.)*.5+smoothstep(.35,.1,d)*1.6)*f,1.); }' });
const raios = () => { const n = ARCOS * (SEG + 1) * 4, g = new THREE.BufferGeometry(), uv = [], ix = []; for (let i = 0; i < n; i++) uv.push(i % 2, 0); for (let a = 0; a < ARCOS; a++) for (let k = 0; k < SEG; k++) { const q = (a * (SEG + 1) + k) * 4; for (const o of [0, 2]) ix.push(q + o, q + o + 1, q + o + 4, q + o + 1, q + o + 5, q + o + 4); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, raioM.clone()); m.frustumCulled = false; m.visible = false; m.layers.set(1); m.renderOrder = 5; return m; };
const ALCANCE = 4.4, CARGA = 1.2;
export class AguaViva extends Vivo {
  constructor(g, k, x, z, wave) { super(g, k, x, z, wave, 1.2); this.topo = 1.5; this.tt = R() * 9; const c = [[0xff5fc8, 0x7a5cff], [0x4fd8ff, 0x5a6cff], [0xff8a5c, 0xff4fa8]][R() * 3 | 0]; this.monta(new Medusa(1.35, ...c)); this.raio = raios(); g.scene.add(this.raio); this.raioT = 0; }
  hitTest(p, r) { return this.dead || this.oculto ? null : ((p.x - this.c.x) ** 2 + (p.z - this.c.z) ** 2) / (1.36 + r) ** 2 + ((p.y - this.c.y - .18) / (1 + r)) ** 2 < 1 ? 'torso' : null; }
  fere(d, p, dir, x, z, f) { this.m.leva(x, 0, z, f); this.vel.addScaledVector(dir, f * 1.6); if (R() < .35) this.g.audio.foe.bolha(RR(.8, 1.2)); }
  // arcos do sino até o chão, tremendo
  arcos() { const P = this.raio.geometry.attributes.position, c = this.c; let q = 0; for (let a = 0; a < ARCOS; a++) { const w = (a + R() * .8) / ARCOS * 6.283, l = ALCANCE * RR(.55, 1), x1 = c.x + Math.cos(w) * l, z1 = c.z + Math.sin(w) * l, y1 = chao(x1, z1) + .1, x0 = c.x + Math.cos(w) * .9, z0 = c.z + Math.sin(w) * .9, y0 = c.y - .2; for (let k = 0; k <= SEG; k++) { const u = k / SEG, j = Math.sin(u * 3.14) * .42, X = lerp(x0, x1, u) + RR(-j, j), Y = lerp(y0, y1, u) + RR(-j, j) + Math.sin(u * 3.14) * .5, Z = lerp(z0, z1, u) + RR(-j, j), e = .13 * (1 - u * .5); P.setXYZ(q++, X, Y - e, Z); P.setXYZ(q++, X, Y + e, Z); P.setXYZ(q++, X - Math.sin(w) * e, Y, Z + Math.cos(w) * e); P.setXYZ(q++, X + Math.sin(w) * e, Y, Z - Math.cos(w) * e); } } P.needsUpdate = true; }
  update(dt) {
    const g = this.g, P = g.player, m = this.m, c = this.c, A = g.audio.foe; this.t += dt; this.tt += dt; this.stun -= dt; const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz) || 1; let alvo = 3, em = 0; m.carga = m.murcha = m.susto = 0; m.bravo = .25; m.ritmo = .75 + this.sp * .05; m.forca = 1; this.yaw += curva(Math.atan2(-dx, -dz) - this.yaw) * (1 - Math.exp(-3 * dt)); m.giroY = this.yaw;
    if (this.nascendo(dt, 2.6)) { this.fecha(dt, 1.2); m.ritmo = 1.6; if (m.visible) m.molda(dt); return; }
    const E = this.est; if (E === 'ronda') { em = d > 1.6 ? 1 : .2; this.cd -= dt; if (this.cd < 0 && d < ALCANCE - 1.2 && this.ocupados() < 3) { this.vai('carrega'); this.atacando = true; this.marca = g.marks.add(c.x, this.piso(), c.z, ALCANCE, CARGA); A.carrega(CARGA); } }
    else if (E === 'carrega') { const u = this.t / CARGA; m.carga = u * u * .8 + .2; m.bravo = 1; m.ritmo = 2.6; m.forca = .35; alvo = 2.6; this.vel.multiplyScalar(Math.exp(-6 * dt)); if (R() < dt * 30 * u) g.fx.bubbles(v1.set(c.x + RR(-1.2, 1.2), c.y - .3, c.z + RR(-1, 1)), 1, 1.5, .07); if (u >= 1) { this.vai('choque'); A.choque(); this.hurtEm(ALCANCE, 18, 10); g.fx.rings.add(c.x, c.y - .4, c.z, 0, 1, 0, ALCANCE, .35, 1); g.fx.rings.add(c.x, this.piso() + .2, c.z, 0, 1, 0, ALCANCE, .5, 1); g.world.lawn.stamp(c.x, c.z, ALCANCE * .8, .5, 0, 0, 6); P.cam.shake = Math.max(P.cam.shake, clamp(.7 - d / 14, 0, .5)); } }
    else if (E === 'choque') { m.carga = 1 - this.t / .4; m.susto = 1; m.forca = 0; if ((this.raioT -= dt) < 0) { this.raioT = .045; this.arcos(); } this.raio.visible = true; this.raio.material.uniforms.f.value = 1 - this.t / .4; if (this.t > .4) { this.raio.visible = false; this.atacando = false; this.aberto = true; this.vai('murcha'); A.bolha(.55); } }
    else if (E === 'murcha') { const D = 2.1; m.murcha = this.t < D - .35 ? 1 : 0; m.ritmo = .35; alvo = this.t < D - .35 ? 1.3 : 2.9; if (this.t > D) { this.aberto = false; this.cd = RR(.6, 1.4) / this.rt; this.vai('ronda'); } }
    const i = this.oculto ? 0 : m.molda(dt, this.vel.x, this.vel.z), w = this.separa(v3.set(dx / d, 0, dz / d)); if (this.stun < 0) { const a = this.sp * 3.6 * em * i; this.vel.x += w.x * a * dt; this.vel.z += w.z * a * dt; }
    this.vel.y += ((this.piso() + alvo - c.y) * (E === 'murcha' ? 3.5 : 5) + i * 5 - (1 - i) * 1.4) * dt; this.voa(dt, E === 'murcha' ? 2.4 : 1.5, .7); if (c.y < this.piso() + .75) c.y = this.piso() + .75; this.fecha(dt, 1.2);
  }
  die() { const g = this.g; this.marca?.(); g.audio.foe.bolha(.4); g.audio.foe.splash(.6); super.die(); }
  parte() { this.marca?.(); super.parte(); }
}

/* ---------- baiacu ---------- */
const ESP = 3.7;
export class Peixe extends Vivo {
  constructor(g, k, x, z, wave) { super(g, k, x, z, wave, .72); this.topo = 1.15; this.tt = R() * 9; this.pit = 0; this.monta(new Baiacu(1.95)); }
  hitTest(p, r) { if (this.dead || this.oculto || this.est === 'solta') return null; return p.distanceTo(this.c) < Math.max(.6, this.m.raio) + r ? 'torso' : null; }
  fere(d, p, dir, x, z, f) { this.m.leva(x, dir.y, z, f); this.vel.addScaledVector(dir, f * 3); if (R() < .4) this.g.audio.foe.guincho(RR(1.1, 1.5), .14); }
  espinhos() { const g = this.g, c = this.c, y = Math.min(c.y, this.piso() + 1.1); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, o = v1.set(c.x + Math.cos(a) * .7, y, c.z + Math.sin(a) * .7); g.enemyShot(o, v2.set(Math.cos(a), 0, Math.sin(a)), 19, 12 * this.dm, .28, { c: [1, .85, .45, 1.5], t: (ESP - .7) / 19 }); } for (let i = 0; i < 16; i++) { v2.set(RR(-1, 1), RR(.1, 1), RR(-1, 1)).normalize(); g.fx.shards.add(v1.copy(c).addScaledVector(v2, .7), v2.clone().multiplyScalar(RR(5, 10)), RR(.06, .13)); } g.fx.rings.add(c.x, y, c.z, 0, 1, 0, ESP, .3, 1); }
  update(dt) {
    const g = this.g, P = g.player, m = this.m, c = this.c, A = g.audio.foe; this.t += dt; this.tt += dt; this.stun -= dt; const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz) || 1, E = this.est; let alvo = 1.25 + Math.sin(this.tt * 1.7) * .22, vira = 5; m.cheio = m.susto = m.vesgo = m.treme = m.palpebra = 0; m.bravo = .35; m.boca = .12 + .1 * Math.sin(this.tt * 5); m.asa = .7; m.nado = .55;
    if (this.nascendo(dt, 1.4)) { m.rotation.set(1 - this.t, this.yaw, 0, 'YXZ'); if (m.visible) m.molda(dt); this.fecha(dt, .72); return; }
    if (E === 'solta') { // virou bola: quica para onde o tiro ia e estoura em quem encontrar
      m.cheio = 1.12; m.susto = 1; m.vesgo = 1; m.boca = 1; m.nado = 0; m.asa = 1; m.treme = .5; this.vel.y -= 17 * dt; c.addScaledVector(this.vel, dt); v1.copy(c).setY(c.y - .7); const ox = v1.x, oz = v1.z; resolve(v1, this.vel, .65, 1.4); if (Math.hypot(v1.x - ox, v1.z - oz) > .02) { v3.set(v1.x - ox, 0, v1.z - oz).normalize(); this.vel.addScaledVector(v3, 7); A.guincho(1.5, .1); } c.x = v1.x; c.z = v1.z; const y = this.piso() + .72; if (c.y < y) { c.y = y; this.vel.y = Math.max(5, -this.vel.y * .7); A.bolha(1.4); m.mo.bate('ch', -4); g.fx.rings.add(c.x, y - .6, c.z, 0, 1, 0, 1.4, .3); }
      m.rotation.x -= dt * 9; m.rotation.z += dt * 4; m.molda(dt); this.fecha(dt, .72); if (this.t > .22) for (const e of g.enemies) if (e !== this && !e.dead && !e.oculto && e.type !== 'esfera' && (e.hitTest(c, .75) || e.T.mar && e.c.distanceTo(c) < 1.6)) return this.estoura(); if (this.t > 1.25) this.estoura(); return;
    }
    if (E === 'ronda') {
      this.cd -= dt; const f = clamp((d - 2.6) / 2, -1, 1), l = Math.sin(this.tt * 1.3) * .7 * Math.min(1, d / 8), w = this.separa(v3.set(dx / d * f - dz / d * l, 0, dz / d * f + dx / d * l), 2.6), k = Math.max(1, w.length()); if (this.stun < 0) { const a = 1 - Math.exp(-3.2 * dt); this.vel.x += (w.x / k * this.sp - this.vel.x) * a; this.vel.z += (w.z / k * this.sp - this.vel.z) * a; } if (P.pos.y - this.piso() > 2 && d < 9) alvo = Math.min(4, P.pos.y - this.piso() + 1);
      if (this.cd < 0 && d < 3.6 && this.ocupados() < 3) { this.vai('incha'); this.atacando = true; this.marca = g.marks.add(c.x + this.vel.x * .16, this.piso(), c.z + this.vel.z * .16, ESP, .85); A.infla(.8); }
    }
    else if (E === 'incha') { const u = this.t / .85; this.vel.multiplyScalar(Math.exp(-6 * dt)); m.cheio = u < .15 ? -.12 : ss(u, .15, .8) * 1.05; m.treme = u; m.bravo = 1; m.boca = .8 * (1 - u); m.vesgo = u * .5; m.nado = .15; if (u >= 1) { this.espinhos(); A.espinhos(); this.hurtEm(1.7, 14, 9, 2); this.vai('murcha'); this.atacando = false; this.aberto = true; this.vel.set(-dx / d * 9, 3.5, -dz / d * 9); A.chia(1.15); } }
    else if (E === 'murcha') { const u = this.t / 1.7; vira = 0; m.cheio = Math.max(0, .8 - u * 1.3); m.susto = 1 - u; m.vesgo = .8; m.boca = 1 - u * .8; m.nado = .9; if (u < .62) { this.yaw += dt * 11 * this.vez; const k = 20 * (1 - u); this.vel.x += Math.sin(this.yaw) * k * dt; this.vel.z += Math.cos(this.yaw) * k * dt; this.vel.y += Math.sin(this.t * 17) * 22 * dt; if (R() < dt * 45) g.fx.bubbles(c, 1, 2, .1); alvo = 2; } else { m.palpebra = .5; alvo = .9; } if (u >= 1) { this.aberto = false; this.cd = RR(1, 1.9) / this.rt; this.vez *= -1; this.vai('ronda'); } }
    this.vel.y += (this.piso() + alvo - c.y) * 9 * dt; this.voa(dt, .9, .55); this.vel.y *= Math.exp(-2.4 * dt); if (c.y < this.piso() + .6) c.y = this.piso() + .6; if (vira) { const e = curva(Math.atan2(-dx, -dz) - this.yaw); this.yaw += e * (1 - Math.exp(-vira * dt)); m.vira = clamp(e, -.8, .8) * 1.2; } this.pit += (clamp(this.vel.y * .12, -.5, .5) - this.pit) * (1 - Math.exp(-6 * dt)); m.rotation.set(this.pit, this.yaw, clamp(m.vira * .3, -.3, .3), 'YXZ'); m.molda(dt); this.fecha(dt, .72);
  }
  die(dir) { if (this.est === 'solta' || this.dead) return; this.marca?.(); this.hp = 0; this.aberto = this.atacando = false; this.vai('solta'); this.vel.set(dir.x, 0, dir.z).normalize().multiplyScalar(17).setY(6.5); this.g.audio.foe.guincho(1.7, .4); this.g.audio.foe.infla(.25); }
  estoura() { if (this.dead) return; const g = this.g; this.dead = true; g.foeBoom(this.c, 3.4, 8 * this.dm, 60); g.audio.foe.pop(); this.dead = false; for (let i = 0; i < 22; i++) { v2.set(RR(-1, 1), RR(-.3, 1), RR(-1, 1)).normalize(); g.fx.shards.add(v1.copy(this.c).addScaledVector(v2, .6), v2.clone().multiplyScalar(RR(4, 9)), RR(.06, .15)); } super.die(); }
  parte() { this.marca?.(); super.parte(); }
}

/* ---------- caranguejo ---------- */
const PESO = 26, CORRE = .74;
export class Caranguejo extends Vivo {
  constructor(g, k, x, z, wave) { super(g, k, x, z, wave, .7); this.topo = 1.7; this.tt = R() * 9; this.monta(new Siri(1.32)); this.alt = (x, z) => this.solo(x, z); this.m.pisou = () => { if (R() < .3) g.audio.foe.step('piso', .12); }; this.dir = V(1, 0, 0); this.gx = this.gz = 0; }
  solo(x, z) { const o = groundAt(x, z, this.c.y + .3); return o.water ? Math.max(-.45, heightAt(x, z)) : o.h; } // no mar ele anda com meio corpo dentro da água
  hitTest(p, r) { if (this.dead || this.oculto) return null; const e = 1.15, c = Math.cos(this.yaw), n = Math.sin(this.yaw), X = (p.x - this.c.x) / e, Z = (p.z - this.c.z) / e, y = (p.y - this.c.y) / e - .58, x = X * c - Z * n, z = X * n + Z * c; r /= e; if (x * x + z * z > 4) return null; if (!this.m.virado && z < -.2 && y > .1 && y < .55 + r && Math.abs(x) < .42 + r && z > -.75 - r) return 'head'; return (x / (.98 + r)) ** 2 + (y / (.42 + r)) ** 2 + (z / (.72 + r)) ** 2 < 1 || (z < 0 && z > -1.15 - r && Math.abs(Math.abs(x) - .62) < .3 + r && Math.abs(y + .05) < .35 + r) ? 'torso' : null; }
  fere(d, p, dir, x, z, f) { this.m.leva(x, z, f); if (this.est === 'ameaca' || this.est === 'corre') { this.soma += d; if (this.soma > this.max * .3) this.tomba(dir); } }
  tomba(dir) { this.marca = null; this.atacando = false; this.aberto = true; this.vai('vira'); this.vel.set(dir.x * 5, 8, dir.z * 5); this.grounded = false; if (this.fita) { this.fita.t = Math.max(this.fita.t, this.fita.d); this.fita = null; } const g = this.g; g.audio.foe.boom(); g.audio.foe.guincho(.8, .3); g.fx.splash(v1.copy(this.c).setY(this.c.y + .5), 20, 5, .06); g.score += 50; }
  update(dt) {
    const g = this.g, P = g.player, m = this.m, c = this.c, v = this.vel, A = g.audio.foe; this.t += dt; this.tt += dt; this.stun -= dt; const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz) || 1, E = this.est; let k = 0, vira = 6, alvo = Math.atan2(-dx, -dz), w = v3.set(0, 0, 0), ac = 9; Object.assign(m, { ergue: 0, guarda: .35, pinca: .15 + .12 * Math.sin(this.tt * 3), agacha: 0, tonto: 0, palpebra: 0, bravo: .45, treme: 0, virado: 0, olhar: 0 });
    if (this.nascendo(dt, 0)) { m.ergue = 1; m.pinca = .8; this.yaw = alvo; m.rotation.y = this.yaw; if (m.visible) { m.position.copy(c); m.molda(dt, 0, 0, this.alt); } this.fecha(dt, .7); this.pos.y = this.oculto ? -60 : c.y; return; }
    if (E === 'ronda') {
      this.cd -= dt; const f = clamp((d - 6) / 3, -1, 1), l = .85 * (1 - Math.abs(f) * .6); if (R() < dt * .35) this.vez *= -1; w.set(dx / d * f - dz / d * this.vez * l, 0, dz / d * f + dx / d * this.vez * l); this.contorna(dt, w, f); this.separa(w, 3.2); k = clamp(w.length(), .3, 1); m.olhar = clamp(curva(alvo - this.yaw), -.8, .8);
      if (this.cd < 0 && d < 12 && d > 2 && this.grounded && Math.abs(P.pos.y - c.y) < 2.2 && this.ocupados() < 3 && this.livre(P.pos.x, P.pos.z)) { this.vai('ameaca'); this.atacando = true; this.soma = 0; this.dir.set(dx + P.vel.x * .45, 0, dz + P.vel.z * .45).normalize(); this.lado = Math.cos(alvo) * this.dir.x - Math.sin(alvo) * this.dir.z >= 0 ? 1 : -1; const D = this.dir; this.fita = g.palco.faixa(c, v1.set(c.x + D.x * 14, 0, c.z + D.z * 14), 2.9, .8, false, 1); A.pinca(); }
      else if (this.cd < 0) this.cd = .2;
    }
    else if (E === 'ameaca') { const u = this.t / .8; alvo = Math.atan2(-this.dir.z * this.lado, this.dir.x * this.lado); vira = 9; m.ergue = 1; m.guarda = 0; m.bravo = 1; m.agacha = u > .75 ? 1 : 0; m.treme = u; if (this.t > .24 * (this.n + 1) && this.n < 3) { this.n++; A.pinca(.9 + this.n * .12); } m.pinca = Math.sin(this.t * 26) > 0 ? 1 : 0; m.olhar = this.lado * -.9; if (u >= 1) { this.vai('corre'); this.bateu = false; A.dash(); } }
    else if (E === 'corre') { vira = 0; const D = this.dir; v.x = D.x * 18.5; v.z = D.z * 18.5; m.guarda = .9; m.pinca = .9; m.bravo = 1; m.olhar = this.lado * -.9; if (!this.bateu && this.hurtEm(1.65, 17, 12, 1.6)) { this.bateu = true; A.pinca(.7); } if (R() < dt * 60) g.fx.splash(v1.copy(c).setY(c.y + .1), 1, 3, .05); g.world.lawn.stamp(c.x, c.z, .9, .6, D.x, D.z, 2); if (this.t > CORRE) { this.atacando = false; this.fita = null; v.multiplyScalar(.3); this.vai('cansa'); } }
    else if (E === 'cansa') { m.agacha = .7; m.guarda = 0; m.palpebra = .35; m.tonto = .15; if (this.t < .7 && R() < dt * 16) g.fx.bubbles(this.boca(v1), 1, .7, .07); if (this.t > .9) { this.cd = RR(1, 2) / this.rt; this.vai('ronda'); } }
    else if (E === 'vira') { const D = 2.9, t = this.t; vira = 0; ac = 2.5; m.virado = ss(t, 0, .35) * (1 - ss(t, D - .3, D)); m.tonto = t < D - .7 ? 1 : 0; m.susto = 1; m.pinca = .5 + .5 * Math.sin(t * 13); m.treme = t > D - .8 ? 1 : 0; if (t > D - .32 && !this.n) { this.n = 1; v.y = 6; this.grounded = false; A.pinca(1.3); } if (R() < dt * 5) g.fx.bubbles(this.boca(v1), 1, .8, .08); if (t > D) { this.aberto = false; this.cd = RR(.6, 1.3) / this.rt; this.vai('ronda'); } }
    // corpo no chão
    if (this.grounded && E !== 'corre') { const a = 1 - Math.exp(-ac * dt), l = Math.max(1, w.length()); if (this.stun < 0) { v.x += (w.x / l * this.sp * k - v.x) * a; v.z += (w.z / l * this.sp * k - v.z) * a; } } v.y -= PESO * dt; const oy = c.y, vx = v.x, vz = v.z; c.addScaledVector(v, dt); const r = Math.hypot(c.x, c.z); if (r > WORLD_R - 6) { c.x *= (WORLD_R - 6) / r; c.z *= (WORLD_R - 6) / r; } resolve(c, v, .85, 1.2);
    if (E === 'corre' && this.est === 'corre' && Math.hypot(v.x - vx, v.z - vz) > 9) { v1.copy(this.dir).negate(); this.tomba(v1.clone()); g.player.cam.shake = Math.max(g.player.cam.shake, .25); } // deu de cara na parede
    const s = this.solo(c.x, c.z), was = this.grounded; if (v.y <= 0 && (c.y <= s || (was && c.y - s < .45))) { if (!was && v.y < -4) { m.mo.bate('y', -4); A.step('piso', .7); g.fx.splash(v1.copy(c).setY(s + .1), 8, 3, .05); } c.y = s; v.y = 0; this.grounded = true; } else this.grounded = false; if (c.y < oy - 30) c.y = s;
    if (vira) this.yaw += curva(alvo - this.yaw) * (1 - Math.exp(-vira * dt)); m.position.copy(c); m.rotation.y = this.yaw; m.molda(dt, v.x, v.z, this.alt); for (const q of m.pes) { q.x = q.p.x; q.z = q.p.z; } this.fecha(dt, 0);
  }
  boca(o) { return o.set(-Math.sin(this.yaw) * .6 + this.c.x, this.c.y + (this.m.virado > .5 ? .35 : .5), -Math.cos(this.yaw) * .6 + this.c.z); }
  livre(x, z) { return mapa(1.3).reto(this.c.x, this.c.z, x, z); }
  contorna(dt, w, f) { if (f < .5) return; if ((this.tn = (this.tn ?? 0) - dt) < 0) { this.tn = .3; const M = mapa(1.3), P = this.g.player.pos; if (this.livre(P.x, P.z)) this.nav = null; else { M.campo(P, performance.now() / 1000); this.nav = M.rumo(this.c); } } if (this.nav) { const x = this.nav[0] - this.c.x, z = this.nav[1] - this.c.z, l = Math.hypot(x, z) || 1; w.set(x / l, 0, z / l); } }
  // as garras e a casca saltam inteiras e quebram no chão
  die(dir) {
    if (this.dead) return; const g = this.g, m = this.m; m.updateMatrixWorld(true); this.dead = true; this.fita && (this.fita.t = Math.max(this.fita.t, this.fita.d)); v1.copy(this.c).setY(this.c.y + .6); const solta = (o, n) => { const e = new THREE.Group(); o.getWorldPosition(e.position); g.scene.add(e); e.attach(o); g.falling.push({ m: e, v: V(this.vel.x * .3 + RR(-3, 3) + dir.x * 2.5, RR(4, 7), this.vel.z * .3 + RR(-3, 3) + dir.z * 2.5), w: V(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(), r: RR(4, 10), e: this, s: 1.1, b: n }); };
    for (const { o } of m.garras) solta(o, 8); solta(m.casco, 16); g.fx.splash(v1, 34, 5, .08); g.fx.bubbles(v1, 18, 4, .13); g.audio.foe.smash(.45); g.audio.foe.pinca(.7); this.poca?.fecha(); m.removeFromParent(); m.f.dispose(); m.b.dispose(); g.onKill(this);
  }
  burst(p, n, r, dir, s) { for (let i = 0; i < n; i++) { v2.set(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(); this.g.fx.shards.add(v1.copy(p).addScaledVector(v2, .25), v2.clone().multiplyScalar(RR(1, 4)).setY(RR(1, 4)), RR(.07, .2)); } if (n === 16) this.m.dispose(); }
}

export const BICHOS = { medusa: AguaViva, baiacu: Peixe, siri: Caranguejo };
// um de cada, minúsculo, desenhado no carregamento para compilar antes da luta; devolve quem os retira
export const aqueceMar = scene => { const l = [new Medusa(1), new Baiacu(1), new Siri(1), raios()]; l[2].molda(0); l[0].molda(0); for (const m of l) { m.visible = true; m.traverse(o => { o.frustumCulled = false; }); if (m.isGroup) m.scale.setScalar(.001); scene.add(m); } return () => { for (const m of l) m.removeFromParent(); }; };
