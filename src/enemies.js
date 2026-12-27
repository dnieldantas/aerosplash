import * as THREE from 'three';
import { Rig, makeBlaster } from './rig.js';
import { addCrack, crackMaterial, setRest } from './glass.js';
import { ELITES, TYPES, antecipaDe, balloon, bomb, chefeDa, danoDe, erroDe, foeGun, laser, ritmoDe, shieldGeo, shieldRim, velDe, vidaChefeDe, vidaDe } from './foes.js'; import { pintaAviso } from './perigo.js';
import { mapa } from './caminho.js';
import { castWorld, gloss, groundAt, heightAt, resolve, solidAt } from './world.js';

const RR = (a, b) => a + (b - a) * Math.random(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), nv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const AURA = new THREE.TorusGeometry(.32, .055, 10, 36).rotateX(Math.PI / 2), auraM = {}; // auréola dos elites
export const aura = el => new THREE.Mesh(AURA, auraM[el.cor] ||= gloss(el.cor, { emissive: el.cor, emissiveIntensity: 1.5 }));
export class Enemy {
  constructor(g, type, x, z, wave, y = 60) { // type: 'tipo' ou 'tipo+elite'; y: procura o chão daí para baixo
    let el; [type, el] = type.split('+'); const E = this.el = ELITES[el]; let T = TYPES[type]; if (type === 'boss') T = { ...T, ...chefeDa(wave) }; this.T = T; this.g = g; this.type = type; this.hp = this.max = (type === 'boss' ? vidaChefeDe(T, wave) : T.hp * vidaDe(wave)) * (E?.vida || 1); this.dm = danoDe(wave) * (E?.dano || 1) * (T.forca || 1); this.rt = ritmoDe(wave) * (E?.ritmo || 1); this.s = T.scale; this.sp = T.sp * velDe(wave) * (E?.vel || 1); this.pos = new THREE.Vector3(x, 0, z); this.pos.y = groundAt(x, z, y).h; this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.leaks = []; this.level = 1; this.cd = RR(1, 3); this.hop = RR(1, 3); this.str = Math.random() < .5 ? -1 : 1; this.grounded = false; this.dead = false; this.atk = 0; this.stun = 0; this.ph = 0;
    this.rig = new Rig(g.scene, { glass: T.glass, liquid: T.liquid, scale: T.scale, gun: T.gun ? T.gun === 'rifle' ? makeBlaster(0xf0e8ff, T.eye) : foeGun(T.gun) : null }); this.extras(type, wave); const em = this.eye = gloss(T.eye, { emissive: T.eye, emissiveIntensity: 1.6 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 10).scale(1, 1.5, .6), em); m.position.set(s * .095, .03, -.25); this.rig.parts.head.add(m); }
    this.nasce = { t: 0, y: this.pos.y, d: type === 'boss' ? 2.7 : type === 'heavy' ? 1.5 : type === 'mini' ? .8 : 1.1 }; this.oculto = true; this.rig.root.visible = false; this.pos.y -= 2.2 * this.s; this.level = .08;
  }
  extras(type, wave) {
    const R = this.rig.root; if (this.el) { R.add(this.aura = aura(this.el)); }
    if (type === 'flyer') { this.bal = balloon(); R.add(this.bal); this.bhp = 18; this.alt = RR(4.2, 6.2); }
    if (type === 'bomber') { this.bomb = bomb(); R.add(this.bomb); }
    if (type === 'shield') { this.sm = crackMaterial(0xbfe6ff, 4); const s = this.sh = new THREE.Group(), m = new THREE.Mesh(setRest(shieldGeo(), new THREE.Vector3()), this.sm); m.renderOrder = 3; m.frustumCulled = false; s.add(m, shieldRim()); R.add(s); this.shp = this.shm = 110 * vidaDe(wave); }
    if (type === 'sniper') { this.las = laser(); this.las.visible = false; this.g.scene.add(this.las); this.aimD = new THREE.Vector3(); }
  }
  // enxerga o jogador de (x, y, z)?
  ve(P, x, y, z) { if (this.type === 'mortar') return true; /* atira por cima */ const o = v2.set(x, y + 1.2 * this.s, z), d = v3.copy(P.pos).setY(P.pos.y + 1).sub(o), l = d.length(); return castWorld(o, d.divideScalar(l), l, 0, .6) > l - 1.5; }
  // para onde andar, em volta dos obstáculos: devolve um ponto, ou null quando dá para ir reto até o jogador.
  // Quem atira se aproxima até enxergar e então circula entre pontos alcançáveis, sempre com visão
  navega(dt, P, dist) {
    if (this.bal) return null; const p = this.pos, m = mapa(this.s), n = this.nav; this.tn = (this.tn ?? RR(0, .25)) - dt; this.tp = (this.tp || 0) - dt; if (!this.grounded || (this.tn > 0 && !(n && Math.hypot(n[0] - p.x, n[1] - p.z) < .8))) return n; this.tn = .25;
    if (this.posto && n && dist < this.T.far + 3 && this.tp > 0 && Math.hypot(n[0] - p.x, n[1] - p.z) > .8 && m.reto(p.x, p.z, n[0], n[1])) return n;
    if (this.T.gun && dist < this.T.far && this.ve(P, p.x, p.y, p.z)) {
      this.posto = true; this.tp = RR(1.6, 3.2); if (Math.random() < .3) this.str *= -1; const a = Math.atan2(p.z - P.pos.z, p.x - P.pos.x);
      for (let i = 0; i < 12; i++) { if (i === 6) this.str *= -1; const b = a + this.str * RR(.25, .9), r = THREE.MathUtils.clamp(dist + RR(-4, 4), this.T.near, this.T.far - 1), x = P.pos.x + Math.cos(b) * r, z = P.pos.z + Math.sin(b) * r; if (m.reto(p.x, p.z, x, z) && this.ve(P, x, groundAt(x, z, p.y + 1).h, z)) return this.nav = [x, z]; }
    }
    this.posto = false; if (!this.T.gun && m.reto(p.x, p.z, P.pos.x, P.pos.z)) return this.nav = null; m.campo(P.pos, performance.now() / 1000); return this.nav = m.rumo(p);
  }
  // sai de uma nascente no chão, enchendo de líquido. Já pode ser atingido assim que aparece
  nascendo(dt) {
    const g = this.g, N = this.nasce, p = this.pos, s = this.s, P = g.player.pos, boss = this.type === 'boss', o = N.t; if (!N.f) { N.f = g.entradas.abre({ x: p.x, y: N.y, z: p.z, R: boss ? 4.4 : .5 + s * .95, cor: this.T.liquid, alt: boss ? 13 : 3 + s * 2 }); g.audio.foe.nasce(boss ? 0 : 1.25 - s * .3, p.distanceTo(P)); }
    N.t += dt; this.vel.set(0, 0, 0); const a = Math.min(1, N.t / N.d), k = Math.max(0, (a - .28) / .72), e = 1 - (1 - k) ** 2.4; this.yaw = Math.atan2(p.x - P.x, p.z - P.z);
    if (boss) this.cupula(N, o); else { this.oculto = k <= .12; p.y = N.y + (e - 1) * 2.2 * s; if (k > 0 && Math.random() < dt * 34) { const b = Math.random() * 6.283, c = Math.cos(b), n = Math.sin(b); g.fx.drops.add(v1.set(p.x + c * .5 * s, N.y + .1, p.z + n * .5 * s), v2.set(c * RR(.4, 1.6), RR(1.5, 4.5), n * RR(.4, 1.6)), RR(.02, .055), 1.4, N.y); } }
    this.rig.root.visible = k > 0; this.level = .08 + .9 * Math.min(1, Math.max(0, (a - .35) / .6)); this.rig.update(dt, { pos: p, vel: this.vel, yaw: this.yaw, pitch: 0, grounded: boss && a > .8, normal: UP, groundY: (x, z) => groundAt(x, z, Math.max(p.y, N.y)).h, ready: true }); this.rig.setLevel(this.level); this.dress(dt);
    if (a < 1) return; this.nasce = null; this.oculto = false; N.f.fecha(); p.y = N.y; if (boss) { this.grounded = true; return; } this.vel.y = 4.2; this.grounded = false; g.fx.splash(v1.copy(p).setY(p.y + .3), 9 * s | 0, 2.6, .05); g.fx.rings.add(p.x, p.y + .12, p.z, 0, 1, 0, 1.6 * s + .6, .5, 1);
  }
  // chefe: uma cúpula de água brota da nascente, ele sobe lá dentro e ela desaba em volta dele
  cupula(N, o) {
    const g = this.g, t = N.t, p = this.pos, Q = g.cupula, u = Q.u, s = this.s, passou = q => o < q && t >= q, sobe = Math.min(1, Math.max(0, (t - .45) / .8)), k = Math.min(1, Math.max(0, (t - 1.75) / .62)), H = 2.75 * s * (1 - (1 - sobe) ** 2.5) * (1 - k * k);
    p.y = N.y + (Math.min(1, Math.max(0, (t - .55) / 1.1)) ** .7 - 1) * 2.2 * s; this.oculto = k < .35; const perto = Math.max(0, 1 - p.distanceTo(g.player.pos) / 45), treme = q => { g.player.cam.shake = Math.max(g.player.cam.shake, q * perto); };
    if (sobe > 0 && k < 1) { Q.mostra(true); u.c.value.set(p.x, N.y - .3, p.z); u.inc.value.set(0, 0); u.R.value = s * (.7 + .55 * sobe) + 2.6 * k ** 1.3; u.H.value = Math.max(.001, H); u.p.value = 2.1 + 1.6 * (1 - k) ** 3; u.k.value = .22 + .78 * k; } else Q.mostra(false);
    if (t < 1.75) { treme(.16 + .2 * sobe); if (sobe > 0) for (let i = 0; i < 3; i++) { const b = Math.random() * 6.283, c = Math.cos(b), n = Math.sin(b), r = u.R.value; g.fx.drops.add(v1.set(p.x + c * r, N.y + Math.random() * H, p.z + n * r), v2.set(c * RR(1, 3), RR(2, 6), n * RR(1, 3)), RR(.04, .12), 1.6, N.y); } }
    if (passou(.45)) g.audio.foe.nasce(0, 0);
    if (passou(1.75)) { treme(.85); g.audio.foe.boom(); g.fx.splash(v1.copy(p).setY(N.y + s), 90, 9, .1); g.fx.bubbles(v1, 26, 7, .2); g.fx.rings.add(p.x, N.y + .15, p.z, 0, 1, 0, 12, .9); g.fx.rings.add(p.x, N.y + s, p.z, 0, 1, 0, 8, .7, 1); g.world.lawn.stamp(p.x, p.z, 7, .6, 0, 0, 10); }
    if (k > 0 && k < 1 && g.fx.fluid.inside(Math.floor(p.x / g.fx.fluid.C), Math.floor(p.z / g.fx.fluid.C))) g.fx.fluid.jorra(p.x, p.z, 7 * (t - o) / .62, u.R.value * .9, 4); // perto do jogador, a água corre de verdade
  }
  // posição das peças extras, no espaço do corpo
  dress(dt) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), t = this.rig.time || 0;
    if (this.aura) { this.aura.position.copy(this.rig.parts.head.position); this.aura.position.y += .46 + Math.sin(t * 2.4) * .03; this.aura.rotation.set(.22 + Math.sin(t * 1.7) * .14, 0, Math.cos(t * 1.7) * .14); }
    if (this.bal) { this.bal.position.set(-this.vel.x * .03, 2.95 + Math.sin(t * 1.6) * .04, -this.vel.z * .03); this.bal.rotation.set(this.vel.z * .03, 0, -this.vel.x * .03); }
    if (this.bomb) { const k = this.fuse > 0 ? .5 + .5 * Math.sin(this.fuse * 45) : 0; this.bomb.position.copy(this.rig.parts.torso.position); this.bomb.position.x += s * .5; this.bomb.position.z += c * .5; this.bomb.position.y += .42; this.bomb.rotation.y = this.yaw; this.bomb.scale.setScalar(1 + k * .3 + (this.fuse > 0 ? (.65 - this.fuse) * .5 : 0)); this.bomb.m.emissiveIntensity = .5 + k * 3; }
    if (this.sh) { this.shk = (this.shk || 0) * Math.exp(-9 * dt); this.sh.position.set(-s * (.72 - this.shk * .12 + this.rig.punch * .3), 1.02, -c * (.72 - this.shk * .12 + this.rig.punch * .3)); this.sh.rotation.set(this.shk * .12, this.yaw, 0, 'YXZ'); this.sm.uniforms.flash.value *= Math.exp(-dt * 13); }
  }
  popBalloon(dir) { if (!this.bal) return; this.bal.removeFromParent(); this.bal.getWorldPosition(v1); this.bal = null; this.g.fx.bubbles(v1, 26, 5); this.g.fx.splash(v1, 24, 4, .06); this.g.audio.foe.pop(); this.cd = 9; }
  breakShield(dir) { if (!this.sh) return; this.sh.getWorldPosition(v1); this.burst(v1.clone(), 40, .7, dir, 1); this.sh.removeFromParent(); this.sh = null; this.g.audio.foe.smash(.7); this.stun = 1; this.sp *= 1.35; }
  hitTest(p, r) { // devolve a parte de vidro mais próxima
    if (this.oculto) return null;
    if (this.sh) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), S = this.s, x = p.x - this.pos.x, y = p.y - this.pos.y - 1.02 * S, z = p.z - this.pos.z, f = -(x * s + z * c), l = x * c - z * s; if (f > .3 * S && f < .95 * S + r && Math.abs(l) < .74 * S + r && Math.abs(y) < .78 * S + r) return 'shield'; }
    if (this.bal) { v1.copy(this.pos); v1.y += 2.95 * this.s; if (v1.distanceTo(p) < .68 * this.s + r) return 'balloon'; }
    if (this.bomb) { v1.copy(this.bomb.position).multiplyScalar(this.s).add(this.pos); if (v1.distanceTo(p) < .38 * this.s + r) return 'torso'; }
    v1.copy(this.pos); v1.y += .95 * this.s; if (v1.distanceToSquared(p) > (1.5 * this.s + r) ** 2) return null; let best = null, bd = 1e9;
    for (const k in this.rig.parts) { const m = this.rig.parts[k]; v1.copy(m.position); if (k === 'torso') v1.y += .33; else if (/leg/.test(k)) v1.y += .27; v1.multiplyScalar(this.s).add(this.pos); const R = (k === 'torso' ? .43 : k === 'head' ? .3 : /leg/.test(k) ? .28 : .22) * this.s, d = v1.distanceTo(p) - R; if (d < r && d < bd) { bd = d; best = k; } }
    return best;
  }
  hit(dmg, p, dir, part) {
    if (this.dead || this.oculto) return; this.g.stats.hit = 1;
    if (part === 'shield') { this.shp -= dmg; this.shk = 1; const q = this.sh.worldToLocal(v1.copy(p)); q.z = 0; addCrack(this.sm, q, .16 + (1 - this.shp / this.shm) * .4); this.g.audio.foe.crack(); this.g.fx.splash(p, 8, 3, .04, v2.copy(dir).multiplyScalar(-1.4)); if (this.shp <= 0) this.breakShield(dir); return; }
    if (part === 'balloon') { this.bhp -= dmg; this.g.stats.hit = 2; this.g.fx.splash(p, 6, 2, .04); if (this.bhp <= 0) this.popBalloon(dir); return; }
    const m = this.rig.parts[part]; if (part === 'head') dmg *= this.g.player.k.cabeca; this.hp -= dmg; this.g.stats.hit = part === 'head' ? 2 : 1; this.g.audio.foe.crack();
    const loc = m.worldToLocal(v1.copy(p)); const lim = part === 'head' ? .275 : .15; if (part === 'torso') { const y = THREE.MathUtils.clamp(loc.y, .05, .6); loc.y = 0; loc.setLength(.37 - Math.max(0, y - .2) * .42); loc.y = y; } else if (part === 'head') loc.setLength(lim); else { const y = THREE.MathUtils.clamp(loc.y, ...(/leg/.test(part) ? [.05, .42] : [-.2, .16])); loc.y = 0; if (loc.lengthSq() < 1e-6) loc.x = 1; loc.setLength(lim); loc.y = y; }
    addCrack(this.rig.gm, v2.copy(loc).add(m.userData.rest), (.24 + (1 - this.hp / this.max) * .42) * (this.type === 'boss' ? .8 : 1)); this.leaks.push({ m, l: loc.clone(), t: 5 }); if (this.leaks.length > 8) this.leaks.shift();
    this.g.fx.splash(p, 7, 2.4, .045 * this.s, v2.copy(dir).multiplyScalar(-.8)); for (let i = 0; i < 2; i++) this.g.fx.shards.add(p, v2.set(RR(-2, 2), RR(1, 4), RR(-2, 2)), RR(.04, .1));
    this.vel.addScaledVector(dir, 1.6 / this.s ** 2); if (this.hp <= 0) this.die(dir);
  }
  die(dir) {
    if (this.dead) return; this.dead = true; if (this.nasce) { this.nasce.f?.fecha(); if (this.type === 'boss') this.g.cupula.mostra(false); } this.las?.removeFromParent(); this.popBalloon(dir); this.rig.gm.uniforms.flash.value = 0; const g = this.g, s = this.s, big = this.type === 'boss' ? 2.2 : 1; this.rig.root.updateMatrixWorld(true);
    for (const k in this.rig.parts) {
      const m = this.rig.parts[k]; m.getWorldPosition(v1);
      if (k === 'torso') this.burst(v1.setY(v1.y + (.3 * s)), 34 * big, .28 * s, dir, s);
      else { // cabeça e membros caem inteiros e estilhaçam no chão
        g.scene.attach(m); m.material = this.rig.gm; g.falling.push({ m, v: new THREE.Vector3(this.vel.x * .5 + RR(-2, 2) + dir.x * 2, RR(1, 4.5), this.vel.z * .5 + RR(-2, 2) + dir.z * 2), w: new THREE.Vector3(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(), r: RR(3, 9), e: this, s, b: k === 'head' ? 16 : 12 });
      }
    }
    v1.copy(this.pos).setY(this.pos.y + 1.1 * s); g.fx.splash(v1, (30 + 70 * this.level) * big | 0, 4.2, .09 * s, v2.copy(dir).multiplyScalar(.5)); if (!g.fx.fluid.add(this.pos.x, this.pos.z, (.16 + .5 * this.level) * s * s, .55 * s)) g.fx.puddles.add(this.pos.x, groundAt(this.pos.x, this.pos.z, this.pos.y).h, this.pos.z, 1.7 * s, 14); g.audio.foe.smash(big > 1 ? 1.2 : .65); g.world.flowers.burst(this.pos.x, this.pos.z, 14 * big, 3.6 * s); this.sh?.removeFromParent(); this.bomb?.removeFromParent(); this.rig.root.removeFromParent(); g.onKill(this); if (this.bomb) g.foeBoom(v1.copy(this.pos).setY(this.pos.y + .9), 4.4, 30 * this.dm, 75);
  }
  burst(p, n, r, dir, s) { for (let i = 0; i < n; i++) { v3.set(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(); this.g.fx.shards.add(v2.copy(p).addScaledVector(v3, r), v3.multiplyScalar(RR(1, 4)).addScaledVector(dir, 2).setY(RR(0, 4)), RR(.1, .26) * s); } }
  update(dt) {
    if (this.nasce) return this.nascendo(dt);
    const g = this.g, P = g.player, p = this.pos, v = this.vel, boss = this.type === 'boss'; v1.subVectors(P.pos, p); const dy = v1.y, dist = Math.hypot(v1.x, v1.z) || .01, dx = v1.x / dist, dz = v1.z / dist; this.cd -= dt * (this.T.gun && !(this.aiming > 0) ? this.rt : 1); this.hop -= dt; this.atk -= dt; this.stun -= dt;
    const nav = this.navega(dt, P, dist); let wx = dx, wz = dz, k = 1; if (nav) { const x = nav[0] - p.x, z = nav[1] - p.z, l = Math.hypot(x, z) || 1; wx = x / l; wz = z / l; if (this.fuse > 0) k = .25; } else if (this.T.gun) { const near = this.T.near, far = this.T.far, f = dist > far ? 1 : dist < near ? -1 : 0; wx = dx * f - dz * this.str * .8; wz = dz * f + dx * this.str * .8; if (Math.random() < dt * .35) this.str *= -1; } else if (this.fuse > 0) k = .25; else if (dist < 1.3 * Math.min(1.2, this.s)) k = 0; else { const w = Math.sin(performance.now() * .0013 + this.sp * 9) * .5; wx += -dz * w; wz += dx * w; }
    for (const o of g.enemies) if (o !== this) { const ex = p.x - o.pos.x, ez = p.z - o.pos.z, d = Math.hypot(ex, ez), m = 1.1 * (this.s + o.s); if (d < m && d > .01) { wx += ex / d * (1 - d / m) * 2.4; wz += ez / d * (1 - d / m) * 2.4; } }
    if (this.av > 0) { this.av -= dt; const t = wx; wx = wx * .25 - wz * this.as; wz = wz * .25 + t * this.as; } // contorna o obstáculo em que bateu
    if (this.aiming > 0 || this.spin > 0) k = .12;
    const wl = Math.max(1, Math.hypot(wx, wz)); if (this.stun <= 0) { const a = 1 - Math.exp(-(this.grounded ? 5 : .7) * dt); v.x += (wx / wl * this.sp * k - v.x) * a; v.z += (wz / wl * this.sp * k - v.z) * a; }
    if (this.type === 'mini' && this.grounded && dist < 6.5 && dist > 2 && this.hop < 2.6) { this.hop = RR(3.2, 4.2); v.set(dx * 11.5, 6.4, dz * 11.5); this.stun = .55; this.grounded = false; this.rig.land(-2); }
    else if (this.grounded && this.hop < 0 && !boss && !this.sh && !(this.fuse > 0) && this.type !== 'mortar' && this.type !== 'heavy') { this.hop = RR(1.6, 4); if (dy > 2.5 && dist < 22 && P.grounded) { const h = Math.min(dy + 2, 22), T = Math.sqrt(2 * h / 24) * 1.45; v.y = Math.sqrt(48 * h); v.x = dx * Math.min(dist / T, 15); v.z = dz * Math.min(dist / T, 15); this.stun = T * .8; this.grounded = false; } else if (Math.random() < .4) { v.y = 8; this.grounded = false; } }
    if (this.bal) { const ty = Math.max(groundAt(p.x, p.z, p.y).h + this.alt, Math.min(P.pos.y + 3.4, groundAt(p.x, p.z, p.y).h + 14)) + Math.sin((this.rig.time || 0) * 1.3) * .5; v.y += ((ty - p.y) * 2.2 - v.y) * Math.min(1, dt * 3); const a = Math.min(1, dt * 1.8); v.x += (wx / wl * this.sp * k - v.x) * a; v.z += (wz / wl * this.sp * k - v.z) * a; } else v.y -= 24 * dt; const oy = p.y; p.addScaledVector(v, dt); const bx = p.x, bz = p.z; resolve(p, v, .4 * this.s, 1.9 * this.s); const gr = groundAt(p.x, p.z, Math.max(p.y, oy)), was = this.grounded; const bate = Math.hypot(p.x - bx, p.z - bz) > .02; /* encostou e parou: escorrega para o lado mais aberto */ this.emp = bate && Math.hypot(v.x, v.z) < this.sp * .35 ? (this.emp || 0) + dt : 0; if (was && this.emp > .2 && !(this.av > 0)) { const c = (p.x - bx) * wz - (p.z - bz) * wx; this.emp = 0; this.av = .7; this.as = Math.abs(c) > .002 ? Math.sign(c) : Math.random() < .5 ? 1 : -1; } if (this.grounded && bate && !boss && this.hop < 1.4) { v.y = 9.5; this.hop = 2; this.str *= -1; this.grounded = false; }
    if (v.y <= 0 && (p.y <= gr.h || (was && p.y - gr.h < .35))) { if (!was) { this.rig.land(2); if (boss && this.slam) this.quake(); if (this.type === 'flyer' && !this.bal && !this.fell) { this.fell = true; p.y = gr.h; this.hit(45, v3.copy(p).setY(p.y + 1), UP.clone().negate(), 'torso'); if (this.dead) return; this.stun = 1.2; } } p.y = gr.h; v.y = 0; this.grounded = true; } else this.grounded = false;
    this.yaw += Math.atan2(Math.sin(Math.atan2(-dx, -dz) - this.yaw), Math.cos(Math.atan2(-dx, -dz) - this.yaw)) * (1 - Math.exp(-(this.sh ? 2.6 : this.locked ? 0 : 8) * dt)); this.pitch = Math.atan2(dy + 1.1 - 1.3 * this.s, dist);
    this.rig.update(dt, { pos: p, vel: v, yaw: this.yaw, pitch: this.pitch, grounded: this.grounded, normal: this.grounded ? nv.set((heightAt(p.x - .5, p.z) - heightAt(p.x + .5, p.z)), 1, (heightAt(p.x, p.z - .5) - heightAt(p.x, p.z + .5))).normalize() : UP, groundY: (x, z) => groundAt(x, z, p.y).h, ready: true }); this.dress(dt);
    if (this.bomb) { // chega perto, pisca e estoura
      if (this.fuse > 0) { const o = this.fuse; this.fuse -= dt; if ((o * 8 | 0) !== (this.fuse * 8 | 0)) g.audio.foe.beep(1 + (.65 - this.fuse)); if (this.fuse <= 0) return this.die(v3.set(0, 1, 0).clone()); } else if (dist < 2.8 && Math.abs(dy) < 2.6) this.fuse = .65;
    } else if (this.T.melee) { const reach = 1.5 * (boss ? 1.9 : this.s > 1 ? this.s : 1); if (dist < reach && Math.abs(dy) < 1.8 * this.s && this.atk < 0) { this.atk = 1.1; this.rig.punch = 1.2; g.hurt(this.T.melee * this.dm, v2.set(dx, .35, dz), this.sh || boss ? 13 : this.type === 'mini' ? 5 : 9); } }
    if (boss && !this.furia && this.hp < this.max / 2) this.enfurece();
    if (this.T.gun && this.cd < .45) this.eye.emissiveIntensity = 4; else this.eye.emissiveIntensity = 1.6;
    if (this.type === 'sniper') this.snipe(dt, dist); else if (this.type === 'heavy') this.gatling(dt, dist); else if (this.T.gun && this.cd < 0 && dist < 60 && !(this.type === 'flyer' && !this.bal && !this.fell)) {
      const o = this.rig.muzzle.clone(), lead = dist / 29, tgt = v2.copy(P.pos).addScaledVector(P.vel, lead * antecipaDe(g.wave)).setY(P.pos.y + 1.1 + P.vel.y * lead * .2), d = tgt.sub(o).normalize(); this.rig.kick = 1;
      /* ninguém acerta sempre: cada rajada sai desviada, e mais ainda se você corre */ if (this.type !== 'mortar') { if (!((this.burstN || 0) % 3)) { this.ex = RR(-1, 1) + RR(-1, 1); this.ey = (RR(-1, 1) + RR(-1, 1)) * .5; } const q = erroDe(g.wave) * (.6 + .8 * Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 12)) * (boss ? .5 : 1); d.applyAxisAngle(UP, this.ex * q).setY(d.y + this.ey * q).normalize(); }
      if (this.type === 'mortar') { this.ph++; this.lob(P, 1.1); this.cd = this.ph % 2 ? .55 : RR(3, 4.2); this.rig.kick = 1.6; }
      else if (this.type === 'flyer') { for (let i = -1; i <= 1; i++) g.enemyShot(o, v1.copy(d).applyAxisAngle(UP, i * .11), 20, 9 * this.dm, .24, { c: [1, .3, .75, 1.6] }); this.cd = RR(1.9, 2.9); }
      else if (boss) { this.ph++; if (this.T.salva && this.ph % 6 === 2) { for (let i = 0; i < 6; i++) this.lob(P, i ? 6 : .5); this.cd = 1.8; } else if (this.T.salva && this.ph % 6 === 5 && this.grounded) { const T = 1.1; v.set(dx * Math.min(dist / T, 14), 13, dz * Math.min(dist / T, 14)); this.stun = T; this.slam = true; this.grounded = false; this.cd = 2.4; } else if (this.T.chama && this.ph % 7 === 0 && g.enemies.length < 4) { g.summon('mini', 2, p); this.cd = 1.4; } else if (this.ph % 4 === 0) { for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; g.enemyShot(v3.copy(p).setY(p.y + 1), v1.set(Math.cos(a), 0, Math.sin(a)), 16, 15 * this.dm, .3); } g.audio.foe.boom(); this.cd = 1.6; } else { for (let i = -2; i <= 2; i++) g.enemyShot(o, v1.copy(d).applyAxisAngle(UP, i * .13), 27, 13 * this.dm, .26); this.cd = .95; } }
      else { v3.copy(d); if (castWorld(o, v3, Math.min(dist, 40), 0, .6) > Math.min(dist, 40) - 2.5) { g.enemyShot(o, d, 30, 11 * this.dm, .19); this.burstN = (this.burstN || 0) + 1; this.cd = this.burstN % 3 ? .2 : RR(1.7, 2.8); } else this.cd = .5; }
    }
    this.level = Math.max(.08, this.level + (Math.max(0, this.hp / this.max) * .92 + .06 - this.level) * dt * 1.6); this.rig.setLevel(this.level); // o nível desce enquanto vaza
for (const l of this.leaks) { l.t -= dt; if (l.t <= 0) continue; const k = Math.min(1, l.t / 3); l.m.updateWorldMatrix(true, false); v1.copy(l.l).applyMatrix4(l.m.matrixWorld); v2.copy(l.l).setY(l.l.y * .2).transformDirection(l.m.matrixWorld);
      const fl = groundAt(p.x, p.z, p.y).h; if (k > .25) { v3.copy(v2).multiplyScalar(1.9 * k * Math.sqrt(this.s)); v3.x += v.x * .4; v3.z += v.z * .4; v3.y = Math.min(v3.y, 1.2); const [ex, ez] = g.fx.jets.add(v1, v3, .013 * this.s * (.5 + k * .5), fl); g.fx.fluid.add(ex, ez, .012 * this.s * k * dt, .15); }
      if (Math.random() < dt * 9) g.fx.drops.add(v1, v2.multiplyScalar(RR(.3, 1.6) * k).addScaledVector(v, .6), RR(.012, .024) * this.s, 1.6); }
  }
}
Object.assign(Enemy.prototype, {
  // bolha em arco: o anel no chão marca onde e quando ela cai
  lob(P, err) {
    const g = this.g, o = this.rig.muzzle.clone(), a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * err, T = THREE.MathUtils.clamp(o.distanceTo(P.pos) / 13, 1.15, 2.3), x = P.pos.x + P.vel.x * T * .45 + Math.cos(a) * q, z = P.pos.z + P.vel.z * T * .45 + Math.sin(a) * q, y = groundAt(x, z, P.pos.y + 1).h, G = 18;
    v3.set((x - o.x) / T, (y - o.y) / T + G * T / 2, (z - o.z) / T); const sp = v3.length(); g.enemyShot(o, v3.divideScalar(sp), sp, 24 * this.dm, .34, { grav: G, splash: 3, t: T + 1.5, c: [1, .55, .12, 1.7] }); g.marks.add(x, y, z, 3, T, 24 * this.dm); g.audio.foe.tone(210, 90, .22, .16); g.audio.foe.noise(500, 1, .16, .16, 'lowpass', 120);
  },
  // metade da vida: o gigante acelera até o fim da luta
  enfurece() { const g = this.g, p = this.pos; this.furia = true; this.rt *= 1.25; this.sp *= 1.15; this.cd = 1; g.audio.foe.boom(); g.fx.splash(v1.copy(p).setY(p.y + this.s), 50, 7, .09); for (let i = 0; i < 3; i++) g.fx.rings.add(p.x, p.y + .15 + i * this.s * .7, p.z, 0, 1, 0, 5 + i * 2, .6 + i * .15, 1); g.player.cam.shake = Math.max(g.player.cam.shake, .6); },
  quake() { const g = this.g, p = this.pos; this.slam = false; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; g.enemyShot(v3.copy(p).setY(p.y + .45), v1.set(Math.cos(a), 0, Math.sin(a)), 15, 13 * this.dm, .3, { c: [.3, .8, 1, 1.7], t: 1.6 }); } g.fx.rings.add(p.x, p.y + .15, p.z, 0, 1, 0, 8, .8); g.fx.splash(v1.copy(p).setY(p.y + .3), 60, 6, .1); g.audio.foe.boom(); g.player.cam.shake = Math.max(g.player.cam.shake, .8); },
  // Vigia: a linha vermelha segue você, trava por um instante e só então vem o tiro
  snipe(dt, dist) {
    const g = this.g, P = g.player, o = this.rig.muzzle, L = this.las; this.locked = false; if (this.aiming === undefined) this.aiming = 0;
    if (this.aiming <= 0) { L.visible = false; if (this.cd < 0 && dist < 65 && this.grounded) { v3.copy(P.pos).setY(P.pos.y + 1).sub(o); const l = v3.length(); if (castWorld(o, v3.divideScalar(l), l, 0, .5) > l - 1.5) { this.aiming = 1.35; g.audio.foe.tone(500, 1500, 1.2, .035); } else this.cd = .6; } return; }
    this.aiming -= dt; const lock = this.aiming < .32; if (!lock) this.aimD.copy(P.pos).setY(P.pos.y + 1).sub(o).normalize(); this.locked = lock; const l = castWorld(o, this.aimD, 70, 0, .5), w = lock ? .035 : .012; L.visible = true; L.position.copy(o); L.lookAt(v3.copy(o).add(this.aimD)); L.scale.set(w, w, l); pintaAviso(L.material.color, 30 * this.dm); L.material.opacity = lock ? .6 + .4 * Math.sin(this.aiming * 90) : .6;
    if (this.aiming <= 0) { L.visible = false; this.rig.kick = 1.8; g.enemyShot(o, this.aimD, 95, 30 * this.dm, .16, { c: [1, .85, .2, 1.9], t: 1.2 }); g.audio.foe.shoot(.6, 5); this.cd = RR(2.6, 4); }
  },
  // Colosso: gira os canos, despeja a rajada varrendo e depois para para recarregar
  gatling(dt, dist) {
    const g = this.g, P = g.player, gun = this.rig.gun; this.spin = Math.max(0, (this.spin || 0) - dt); this.rot = (this.rot || 0) + ((this.spin > 0 ? 26 : 1.5) - (this.rot || 0)) * dt * 4; gun.spin.rotation.z += this.rot * dt;
    if (this.spin <= 0) { if (this.cd < 0 && dist < 40) { this.spin = 2.6; this.cd = 6.2; this.tick = .85; g.audio.foe.tone(90, 320, .9, .1, 'sawtooth'); } return; }
    if ((this.tick -= dt) < 0) { this.tick = .085; const o = this.rig.muzzle; v3.copy(P.pos).addScaledVector(P.vel, dist / 32 * .5).setY(P.pos.y + 1).sub(o).normalize(); v3.x += RR(-.055, .055); v3.y += RR(-.03, .03); v3.z += RR(-.055, .055); g.enemyShot(o, v3.normalize(), 32, 7 * this.dm, .17, { c: [1, .25, .15, 1.7] }); this.rig.kick = .5; g.audio.foe.noise(900, 1.4, .05, .09, 'bandpass', 400); }
  },
});
export function updateFalling(g, dt) {
  g.falling = g.falling.filter(f => { f.v.y -= 22 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotateOnWorldAxis(f.w, f.r * dt); const h = groundAt(f.m.position.x, f.m.position.z, f.m.position.y + .3).h; if (f.m.position.y > h + .12 * f.s) return true; f.e.burst(f.m.position, f.b, .1 * f.s, v3.set(0, 0, 0).clone(), f.s); g.fx.splash(f.m.position, 6, 2, .05 * f.s); g.audio.foe.crack(); f.m.removeFromParent(); return false; });
}
// lugar limpo para uma nascente de raio r: chão firme, sem degrau e sem nada em cima
export const limpo = (x, z, r) => { const h = groundAt(x, z, 60).h; if (h > heightAt(x, z) + 1) return false; for (let i = 0; i < 6; i++) if (Math.abs(groundAt(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r, 60).h - h) > .3 + r * .35) return false; return !solidAt(x, h + r + .3, z, r); };
export function spawnPoint(P, dMin = 18, dMax = 38, r = 1.4) { for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, d = RR(dMin, dMax), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (heightAt(x, z) > .5 && (i > 60 || limpo(x, z, r))) return [x, z]; } const a = Math.random() * 6.283; return [Math.cos(a) * 30, Math.sin(a) * 30]; }
