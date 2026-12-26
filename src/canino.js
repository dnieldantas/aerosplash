// Movimento dos cães, todo por código: um relógio de passada move as quatro patas, e molas cuidam do que balança.
// Marchas: no passo as patas pousam uma a uma; no trote, em pares diagonais; no galope, traseiras e depois dianteiras, com dois instantes no ar (corpo esticado e corpo recolhido).
import * as THREE from 'three';
import { groundAt } from './world.js';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), fr = x => x - Math.floor(x);
const PE = [V(-.335, 0, -.26), V(.335, 0, -.26), V(-.33, 0, .36), V(.33, 0, .36)], QUADRIL = [V(-.335, .55, -.2), V(.335, .55, -.2), V(-.325, .5, .42), V(.325, .5, .42)], PESCOCO = V(0, .95, -.47);
// instante em que cada pata pousa (dianteira esquerda, dianteira direita, traseira esquerda, traseira direita) e fração do ciclo com a pata no chão
const PASSO = [.25, .75, 0, .5], TROTE = [.5, 0, 0, .5], GALOPE = [.62, .5, 0, .12], APOIO = [.64, .5, .25];
const mola = (o, alvo, k, c, dt) => { o.v += ((alvo - o.x) * k - o.v * c) * dt; o.x += o.v * dt; return o.x; }, M = (x = 0) => ({ x, v: 0 });
const a = V(), b = V(), h = V(), f = V(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), eu = new THREE.Euler();
// poses que a luta pede, de 0 a 1; cada uma chega na sua velocidade
const POSES = { agacha: 9, uiva: 5, senta: 6, empina: 9, cabisbaixo: 6, sacode: 14, danca: 4, cava: 8, encara: 6, ofega: 5 };
export class Canino {
  constructor(g, s) {
    this.g = g; this.s = s; g.scale.setScalar(s); g.rotation.order = 'YXZ'; this.t = Math.random() * 9; this.fase = 0; this.off = [...PASSO]; this.apoio = .64; this.ga = 0; this.tr = 0; this.yaw0 = null; this.quer = {}; this.p = {}; for (const k in POSES) this.p[k] = this.quer[k] = 0;
    this.sv = M(); this.arf = M(); this.rol = M(); this.cab = M(); this.bico = M(); this.ore = [M(), M()]; this.orx = [M(), M()]; this.rab = M(); this.ar = 0; this.incl = 0; this.alt = 0; this.vy = 0; this.feet = PE.map(() => ({ x: 0, z: 0, t: 0, h: 1 })); this.pisou = null; this.chao = [0, 0, 0, 0]; this.olho = 0;
  }
  pose(o) { for (const k in this.quer) this.quer[k] = o[k] || 0; }
  // latido: a cabeça avança e o corpo recua; as orelhas chicoteiam atrás
  late(k = 1) { this.bico.v += 9.5 * k; this.cab.v += 8 * k; this.arf.v += 1.5 * k; for (const o of this.ore) o.v -= 9 * k; this.sv.v -= .7 * k; }
  pousa(k = 1) { this.sv.v -= 2.6 * k; this.cab.v -= 5 * k; for (const o of this.ore) o.v += 8 * k; }
  tranco(x, z, k) { this.rol.v += x * k; this.arf.v += z * k; }
  update(dt, { pos, vel, yaw, grounded, alvo = 0 }) {
    const g = this.g, s = this.s, p = this.p, t = this.t += dt, cy = Math.cos(yaw), sy = Math.sin(yaw), T = 2 * t; for (const k in p) p[k] += (this.quer[k] - p[k]) * (1 - Math.exp(-POSES[k] * dt));
    if (this.yaw0 === null) this.yaw0 = yaw; let w = Math.atan2(Math.sin(yaw - this.yaw0), Math.cos(yaw - this.yaw0)) / Math.max(dt, 1e-3); this.yaw0 = yaw; w = this.w = lerp(this.w || 0, clamp(w, -6, 6), 1 - Math.exp(-12 * dt));
    const lx = (vel.x * cy - vel.z * sy) / s, lz = (vel.x * sy + vel.z * cy) / s, sp = Math.hypot(lx, lz), gira = Math.abs(w) * .4, u = sp * Math.sqrt(s / 5.9), anda = ss(sp + gira, .12, .7), suave = 1 - Math.exp(-7 * dt);
    this.tr += (ss(u, .55, .95) - this.tr) * suave; this.ga += (ss(u, 1.7, 2.4) - this.ga) * suave; const { tr, ga } = this;
    // relógio: a passada cresce com a velocidade, então as patas não disparam
    const passada = lerp(lerp(.72, 1.25, tr), 2.35 + Math.min(.9, u * .22), ga), hz = Math.max(anda * .8, (sp + gira) / passada); this.fase = fr(this.fase + hz * dt); this.apoio = lerp(lerp(APOIO[0], APOIO[1], tr), APOIO[2], ga);
    this.ar += ((grounded ? 0 : 1) - this.ar) * (1 - Math.exp(-(grounded ? 18 : 10) * dt)); const ar = this.ar, F = this.fase, no = 1 - ar;
    // tronco: no trote sobe duas vezes por ciclo; no galope balança, estica e recolhe como a coluna de um cão correndo
    const estica = Math.cos((F - .44) * TAU) * ga * no, pica = no * (ga * .15 * Math.cos((F - .2) * TAU)), sobe = no * anda * ((1 - ga) * (.012 + tr * .026) * Math.cos((F - .3) * TAU * 2) + ga * .055 * Math.cos((F - .44) * TAU * 2));
    const bat = Math.abs(Math.sin(t * Math.PI * 2)), dan = p.danca * (1 - anda), respira = Math.sin(t * (2.2 + p.ofega * 13)) * (.006 + p.ofega * .016), treme = p.agacha * Math.sin(t * 46) * .006, sac = p.sacode * Math.sin(t * 33);
    mola(this.sv, 0, 210, 15, dt); mola(this.arf, clamp((lz - (this.lz0 ?? lz)) / Math.max(dt, .004) * -.006, -.2, .2) + ar * clamp(vel.y / s * .07, -.5, .45), 130, 14, dt); this.lz0 = lerp(this.lz0 ?? lz, lz, 1 - Math.exp(-14 * dt)); mola(this.rol, clamp(w * Math.min(sp, 5) * .022, -.28, .28), 90, 12, dt);
    const ergue = Math.max(p.senta, p.empina), rx = this.incl + this.arf.x + pica + p.senta * .42 + p.empina * .82 - p.agacha * .1 + dan * Math.sin(t * TAU) * .035 + p.cabisbaixo * -.06 + p.cava * -.12, rz = this.rol.x + sac * .24 + dan * Math.sin(t * Math.PI) * .07 + p.cabisbaixo * Math.sin(t * 2.6) * .07;
    const dy = clamp(this.alt + sobe + this.sv.x + respira + treme - p.agacha * .17 - p.senta * .19 - p.cabisbaixo * .07 - dan * .045 * bat + p.empina * .02, -.32, .3), pz = lerp(.1, .42, ergue), dx = dan * Math.sin(t * Math.PI) * .035, dz = p.agacha * .1 + treme;
    const C = g.corpo, k = 1 + estica * .085 + ar * clamp(vel.y / s * .02, -.05, .09) - this.sv.x * .3; C.rotation.set(rx, w * -.02 * no, rz); C.scale.set(1 - (k - 1) * .4 + respira, 1 - (k - 1) * .5 + respira, k); a.set(0, .55, pz); b.copy(a).multiply(C.scale).applyEuler(C.rotation); C.position.copy(a).sub(b).add(V(dx, dy, dz)); C.updateMatrix();
    // cabeça: chega um pouco depois do corpo, olha para o alvo e quase não acompanha a inclinação dele
    mola(this.cab, clamp(-this.sv.v * .1, -.3, .3) - pica * .5, 120, 11, dt); mola(this.bico, 0, 190, 17, dt); this.olho += (clamp(alvo, -.75, .75) - this.olho) * (1 - Math.exp(-7 * dt));
    const H = g.cabeca; H.position.copy(PESCOCO).applyMatrix4(C.matrix); H.position.z -= this.bico.x * .55 + estica * .05 - p.uiva * .1 - p.cava * -.04; H.position.y += this.cab.x * .1 - p.agacha * .07 - p.cabisbaixo * .16 + p.uiva * .05 - p.cava * .1 - dan * bat * .03 - Math.sin(t * 1.7) * .006;
    H.rotation.set(.1 + this.cab.x * .5 - pica * .7 - this.arf.x * .55 - this.incl * .7 + this.bico.x * .9 + p.uiva * (.62 + Math.sin(t * 9) * .02) - p.senta * .34 - p.empina * .55 + p.agacha * .08 - p.cabisbaixo * .42 - p.cava * .2 + dan * (.05 - bat * .13), this.olho * (1 - p.uiva) + (p.cabisbaixo * Math.sin(t * 2.6 + .6) * .22) + p.sacode * Math.sin(t * 33 - .9) * .25, rz * -.4 + p.sacode * Math.sin(t * 33 - .9) * .42 + dan * Math.sin(t * Math.PI - .5) * .12 + p.encara * .16);
    // orelhas e rabo: molas soltas, atrasadas em relação à cabeça
    g.orelhas.forEach((o, i) => { const d = i ? 1 : -1, r0 = (o.userData.z ??= o.rotation.z), y0 = (o.userData.y ??= o.rotation.y), tique = fr(t * .19 + i * .37) < .025 ? .3 : 0; mola(this.ore[i], p.cabisbaixo * .55 + p.agacha * .28 - p.encara * .25 + tique + this.sv.v * -.12 + ar * clamp(vel.y / s * -.09, -.5, .4) + p.sacode * Math.sin(t * 33 - 1.6 + i) * .7 + dan * bat * .16, 150, 9, dt); mola(this.orx[i], clamp(sp * .075, 0, .6) + this.arf.x * .6 + p.uiva * .5 + Math.sin(F * TAU * (1 + tr * (1 - ga)) - 1.1) * anda * .1, 120, 9, dt); const abre = clamp(this.ore[i].x, -.8, .8); o.rotation.set(this.orx[i].x, y0, r0 - d * abre * (Math.abs(r0) > 1.7 ? .5 : 1)); });
    const feliz = .22 + dan * .35 + p.agacha * .5 + p.encara * .3; mola(this.rab, Math.sin(t * (8 + p.agacha * 16 + dan * 4.6)) * feliz * (1 - p.cabisbaixo) - w * .08, 260, 13, dt); g.rabo.rotation.set(lerp(0, .7, p.cabisbaixo) - ar * .3 - ga * .35 + p.agacha * -.3, 0, this.rab.x + sac * .5);
    if (g.anel) { g.anel.rotation.y += dt * (.9 + p.uiva * 7 + sp * .2); g.anel.position.y = .66 + Math.sin(t * 2.1) * .03 + p.uiva * .16; g.anel.rotation.z = Math.sin(t * 1.3) * .09; } for (const o of g.caixas) o.scale.setScalar(1 + (dan * bat * .1 + p.empina * .16 + Math.max(0, this.bico.x) * .3));
    // patas: no apoio ficam presas ao mundo; no balanço vão pelo ar até o próximo pouso. Contam também o giro do corpo
    const alvoOff = ga > .5 ? GALOPE : tr > .5 ? TROTE : PASSO; let hf = 0, ht = 0;
    for (let i = 0; i < 4; i++) {
      let d = alvoOff[i] - this.off[i]; d -= Math.round(d); this.off[i] = fr(this.off[i] + d * suave); const ph = fr(F - this.off[i]), ap = this.apoio, r = PE[i], diant = i < 2, vx = lx + w * r.z, vz = lz - w * r.x, meio = ap / Math.max(hz, .3) / 2; let m, sob = 0;
      if (ph < ap) m = 1 - 2 * ph / ap; else { const e = (ph - ap) / (1 - ap), c = e * e * (3 - 2 * e); m = -1 + 2 * c; sob = Math.sin(e * Math.PI) ** .8 * (.07 + tr * .06 + ga * .13); }
      let ox = vx * meio * m * anda, oz = vz * meio * m * anda; const L = Math.hypot(ox, oz), lim = .5; if (L > lim) { ox *= lim / L; oz *= lim / L; } sob *= anda;
      f.set(r.x + ox, 0, r.z + oz); const W = this.feet[i]; W.x = pos.x + (f.x * cy + f.z * sy) * s; W.z = pos.z + (-f.x * sy + f.z * cy) * s; const ch = grounded ? clamp((groundAt(W.x, W.z, pos.y + .3 * s).h - pos.y) / s, -.3, .3) : 0; this.chao[i] += (ch - this.chao[i]) * (1 - Math.exp(-20 * dt)); if (diant) hf += this.chao[i] / 2; else ht += this.chao[i] / 2;
      if (p.cava > .02 && i === 1) { const e = fr(t * 2.6); oz = p.cava * lerp(-.2, .16, e < .6 ? e / .6 : 1 - (e - .6) / .4); sob = p.cava * (e < .6 ? .01 : Math.sin((e - .6) / .4 * Math.PI) * .16); f.z = r.z + oz; }
      f.x += dan * (diant ? 1 : 0) * Math.sign(r.x) * .015; f.z += p.agacha * (diant ? -.12 : .05) + p.senta * (diant ? .06 : -.1); f.x *= 1 + p.agacha * .16; f.y = this.chao[i] + sob + (dan && diant && (i === (fr(t * .5) < .5 ? 0 : 1)) ? dan * Math.max(0, Math.sin(t * TAU)) * .05 : 0);
      h.copy(QUADRIL[i]).applyMatrix4(C.matrix); if (ar > .01 || (diant && p.empina > .01)) { const n = Math.max(ar, diant ? p.empina : 0), up = clamp(vel.y / s * .1, -1, 1); b.copy(r).sub(QUADRIL[i]); b.y += .06 + (diant ? p.empina * .1 : 0); b.z += ar * (diant ? -.2 + up * .1 : .16 + up * .16) - (diant ? p.empina * .24 : 0); if (diant && p.empina) b.z += Math.sin(t * 14 + i * 3) * .04 * p.empina; b.applyEuler(C.rotation).add(h); f.lerp(b, n); }
      a.copy(r).sub(QUADRIL[i]).normalize(); b.copy(f).sub(h).normalize(); q.setFromUnitVectors(a, b); q.slerp(qi, .22); const O = g.patas[i]; O.quaternion.copy(q); O.position.copy(f).sub(a.copy(r).applyQuaternion(q)); O.position.x += dx * .3;
      const era = W.h, toca = grounded && anda > .3 && sob < .015; W.h = grounded ? sob : 1; W.t = ph < ap ? 1 : 0; if (toca && era >= .015 && era < 1) this.pisou?.(i, u);
    }
    const kk = 1 - Math.exp(-9 * dt); this.incl += (Math.atan2(hf - ht, .62) * .85 - this.incl) * kk; this.alt += ((hf + ht) / 2 - this.alt) * kk; g.position.copy(pos); g.rotation.set(0, yaw, 0);
  }
}
