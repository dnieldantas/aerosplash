import * as THREE from 'three';
import { Rig, gelMaterial } from './rig.js';
import { WEAPONS, updateGun } from './weapons.js'; import { EQUIPA, PERKS, indice, sorteia } from './loadout.js'; import { arma, fichaCom, limpaPecas } from './attach.js';
import { SURFA, efeitos } from './powers.js';
import { castWorld, contactN, groundAt, heightAt, pads, resolve, solidAt, wallAt, lim, cabos } from './world.js';

const CORPO = 1.25; // câmera mais perto que isto do corpo, em metros: ele some e a primeira pessoa começa
const RUN = 10.5, SURF = 16, LINHA = 27 /* m/s no bondinho */, damp = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt)), clamp = THREE.MathUtils.clamp;
const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3(), RAD = .4, H = 1.9;

const DASH = 2.2; // segundos para recuperar cada carga do dash
export const ESPERA_AGUA = 2; // segundos sem atirar nem recarregar até o tanque começar a encher sozinho
export class Player {
  constructor(scene, game) {
    this.hand = 1; /* mão da arma: 1 direita, -1 esquerda; vale também para as próximas partidas */ this.g = game; this.arm = 2; this.lista = [2]; this.base = this.perks = []; this.up = {}; this.equipa(limpaPecas()); this.rig = new Rig(scene, { mat: () => this.gel ||= gelMaterial(), gun: this.modelo() });
    // reservatório da arma mostra a água restante
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.inp = new THREE.Vector2(); this.cam = { side: .65, dist: 4.3, y: 0, fov: 72, roll: 0, shake: 0, pos: new THREE.Vector3() }; this.reset();
  }
  // power-ups da partida: up guarda os níveis, k os valores já calculados
  power(id) { const antes = WEAPONS.map((_, i) => this.cabe(i)); this.up[id] = (this.up[id] || 0) + 1; this.calcula(); this.pente = this.pente.map((n, i) => n + this.cabe(i) - antes[i]); if (id === 'vida') this.hp = Math.min(this.k.vida, this.hp + 25); if (id === 'impulso') this.dashes++; if (id === 'escudo') this.guard = 0; }
  reset() { this.cabo = null; this.caboCd = .5; this.up = {}; this.rec = null; this.extra = this.base.includes('sorte') ? sorteia(this.base) : ''; this.serie = this.coldre = 0; this.tonto = 0; this.cargas = { letal: 9, tatico: 9 }; this.volta = { letal: 0, tatico: 0 }; this.solto = true; this.gastos = {}; this.bebeu = 0; this.golpe = 0; this.fole = 1; this.cansada = this.noMar = false; this.calcula(); for (const v in this.cargas) this.cargas[v] = this.maxCarga(v); this.pente = WEAPONS.map((_, i) => this.cabe(i)); this.empunha(this.lista[0]); this.guard = 0; this.fuel = 0; this.thrust = false; this.board = null; this.dual(false); this.pos.set(0, 5.3, 12); this.vel.set(0, 0, 0); Object.assign(this, { yaw: 0, pitch: -.05, hp: 100, water: 100, grounded: true, onWater: false, coyote: 0, buf: 0, jumps: 1, dashes: 2, dashT: 0, dashCd: 0, sliding: false, slopeV: 0, inv: 0, fireCd: 0, bombCd: 0, regen: 0, wet: 0, soak: 0, sunk: 0, depth: 0, gasp: 0, alerta: 0, adrift: false, wjT: 0, gliding: false, flow: 0, dead: false, wall: null, wallCd: 0, wallLast: null, touch: null, touchT: 0 }); this.cam.y = this.pos.y; }
  /* Bondinho: quem entra no aro de uma estação viaja pela linha dentro de uma bolha, podendo mirar e atirar; pular desce no meio do caminho */
  bondinho(dt, I) {
    const C = this.cabo, c = C.c, p = this.pos, v = this.vel, o = t1.copy(p), pressa = .35 + .65 * Math.min(1, 7 * Math.min(C.t, 1 - C.t) + .12); C.t = Math.min(1, C.t + dt * LINHA * pressa / c.L); const t = C.volta ? 1 - C.t : C.t, q = 1 - t;
    p.set(q * q * c.a.x + 2 * q * t * c.m.x + t * t * c.b.x, q * q * c.a.y + 2 * q * t * c.m.y + t * t * c.b.y, q * q * c.a.z + 2 * q * t * c.m.z + t * t * c.b.z); v.copy(p).sub(o).divideScalar(Math.max(dt, 1e-4)); this.grounded = this.onWater = this.sliding = this.thrust = this.gliding = false; this.slopeV = 0;
    if (I.jump && C.t > .06) { this.cabo = null; this.caboCd = 1.2; this.buf = 0; v.y = Math.max(v.y * .3, 0) + 8; this.jumps = this.k.pulos; this.g.audio.jump(1); this.g.fx.bubbles(p, 24, 4); } else if (C.t >= 1) { const s = c.sai[C.volta ? 0 : 1]; this.cabo = null; this.caboCd = 1; v.set(s.x - p.x, 0, s.z - p.z).normalize().multiplyScalar(6); p.copy(s); this.g.audio.land(); this.g.fx.bubbles(p, 24, 4); }
  }
  move(dt, I) {
    if (this.cabo) { this.inp.set(0, 0); this.dashT -= dt; this.inv -= dt; return this.bondinho(dt, I); } this.caboCd -= dt;
    const v = this.vel, p = this.pos, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // entrada analógica: teclas também aceleram/curvam suavemente
    this.inp.x = damp(this.inp.x, I.x, 13, dt); this.inp.y = damp(this.inp.y, I.y, 13, dt); const mag = Math.min(1, this.inp.length()), wx = mag > .02 ? (cy * this.inp.x + sy * this.inp.y) : 0, wz = mag > .02 ? (-sy * this.inp.x + cy * this.inp.y) : 0, wl = Math.hypot(wx, wz) || 1;
    this.coyote -= dt; this.buf -= dt; this.dashT -= dt; this.inv -= dt; if (this.dashes < this.k.impulsos && (this.dashCd -= dt * this.k.dash) <= 0) { this.dashes++; this.dashCd = DASH; }
    if (I.jump) this.buf = .13; if (this.grounded) { this.coyote = .11; this.jumps = this.k.pulos; }
    let sp = Math.hypot(v.x, v.z); const was = this.sliding; this.sliding = I.slide && this.grounded && !this.onWater && (was ? sp > 2 : sp > 4.5);
    const peso = this.w.passo; if (this.sliding && !was && sp < 15 * peso) { const k = Math.min(15 * peso, sp + 4 * peso) / sp; v.x *= k; v.z *= k; this.g.audio.dash(); }
    // mirar deixa o passo mais lento: 60% no chão, 46% com luneta de sniper, 56% com ACOG, e metade dessa perda no ar
    const freio = I.ads ? 1 - (1 - this.k.mirando) * (this.w.divisa ? 1.1 : this.w.luneta ? 1.35 : 1) * (this.grounded ? 1 : .5) : 1, max = (this.onWater ? SURF * (1 - .6 * this.sunk) : RUN) * this.k.passo * this.w.passo * freio * (this.tonto > 0 ? .5 : 1);
    this.wallRun(dt, I, wx / wl, wz / wl, mag, sp); sp = Math.hypot(v.x, v.z);
    if (this.wall) { /* wallRun já definiu a velocidade */ }
    else if (this.dashT > 0) { /* impulso mantém a velocidade */ }
    else if (this.sliding) { const n = this.slope(); v.x += n.x * 26 * dt; v.z += n.z * 26 * dt; v.x += wx / wl * mag * 7 * dt; v.z += wz / wl * mag * 7 * dt; const k = Math.exp(-.45 * dt); v.x *= k; v.z *= k; }
    else {
      const ts = Math.max(max * mag, mag > .3 && !I.ads ? sp - (this.grounded ? 7 : 1.5) * dt : 0), k = this.grounded ? (this.onWater ? 2.6 : mag > .1 ? 8.5 : 10) : mag > .1 ? (this.wjT > 0 ? .5 : 2.6) : .25; this.wjT -= dt;
      v.x = damp(v.x, wx / wl * ts, k, dt); v.z = damp(v.z, wz / wl * ts, k, dt);
    }
    if (I.dash && this.dashes > 0 && this.dashT <= 0) { this.endWall(.3); if (this.dashes === this.k.impulsos) this.dashCd = DASH; this.dashes--; this.dashT = .16; if (this.rec && this.perk('correndo')) this.apressa(); this.hitBy = new Set(); this.inv = Math.max(this.inv, .22); this.golpe = 1e9; const dx = mag > .1 ? wx / wl : -sy, dz = mag > .1 ? wz / wl : -cy, s = Math.max(24 * (1 + peso) / 2, sp + 6 * peso); v.x = dx * s; v.z = dz * s; v.y = Math.max(v.y, this.grounded ? 0 : 2); this.g.audio.dash(); this.g.fx.bubbles(t1.copy(p).setY(p.y + 1), 14, 3); this.endDash = true; this.g.fx.rings.add(p.x, p.y + .95, p.z, dx, 0, dz, 1.7, .45, 1); this.punchCam(0, 0, 13); this.cam.dash = 1; }
    if (this.endDash && this.dashT <= 0) { this.endDash = false; const s = Math.hypot(v.x, v.z), c = 16 * peso; if (s > c) { v.x *= c / s; v.z *= c / s; } }
    if (this.buf > 0 && !this.grounded && this.coyote <= 0 && this.touchT > 0) this.wallJump(wx / wl * mag, wz / wl * mag);
    if (this.buf > 0 && (this.coyote > 0 || this.jumps > 0)) { const air = this.coyote <= 0; if (air) this.jumps--; v.y = (10.8 + Math.max(0, this.slopeV) * .7) * (1 - .3 * this.sunk); this.buf = this.coyote = 0; this.grounded = false; this.dashT = 0; this.rig.land(-1.2); this.g.audio.jump(+air); if (air) { this.g.fx.bubbles(p, 12, 2.5); this.g.fx.rings.add(p.x, p.y + .05, p.z, 0, 1, 0, 1.3, .4, 1); } }
    // mochila a jato: segurar o pulo no ar gasta combustível e sobe, até um teto acima do chão
    this.thrust = this.fuel > 0 && !this.grounded && !this.wall && I.jumpHeld && this.dashT <= 0 && (this.thrust || v.y < 5); if (this.thrust) this.fuel = Math.max(0, this.fuel - dt);
    this.gliding = !this.thrust && !this.grounded && !this.wall && I.jumpHeld && v.y < -2.5 && this.jumps === 0; if (this.thrust) v.y = damp(v.y, p.y - Math.max(0, groundAt(p.x, p.z, p.y).h) > 16 ? -.5 : 7.5, 4, dt); else if (!this.grounded && !this.wall) { v.y -= (I.jumpHeld && v.y > 0 ? 21 : 29) * dt; if (this.gliding) v.y = Math.max(v.y, damp(v.y, -3, 9, dt)); if (this.dashT > 0) v.y = Math.max(v.y, -1); }
    const r = Math.hypot(p.x, p.z); if (r > lim.r) { v.x -= p.x / r * 60 * dt; v.z -= p.z / r * 60 * dt; }
    const oy = p.y, fall = v.y; let onSph = false; for (let i = 0, n = Math.max(1, Math.ceil(v.length() * dt / .5)); i < n; i++) { p.addScaledVector(v, dt / n); onSph = resolve(p, v, RAD, H); this.encosta(p, v); } const gr = groundAt(p.x, p.z, Math.max(p.y, oy)), wasG = this.grounded;
    if (this.wall) { const k = wallAt(p, 1.2, this.wall.c); if (k) { const pull = (k.gap - RAD - .01) * Math.min(1, dt * 25); p.x -= k.nx * pull; p.z -= k.nz * pull; } }
    if (this.aPrumo && gr.h <= heightAt(p.x, p.z) + .01) { this.grounded = this.onWater = this.sphN = false; if (p.y < gr.h) p.y = gr.h; if (v.y <= 0) { v.y = Math.max(v.y, -9); } }
    else if (v.y <= .01 && (p.y <= gr.h || (wasG && p.y - gr.h < .4 && this.coyote > .05))) {
      this.slopeV = wasG ? damp(this.slopeV, (gr.h - oy) / dt, 20, dt) : 0; p.y = gr.h; v.y = 0; this.grounded = true; this.sphN = false; this.onWater = gr.water;
      if (!wasG) { this.rig.land(clamp(-fall * .16, .5, 4)); if (fall < -5) this.punchCam(0, -Math.min(.05, -fall * .0022)); if (gr.water) this.g.audio.splash(clamp((-fall - 3) / 14, .15, 1), !!this.k.prancha); else this.g.audio.land(); if (fall < -11 && !gr.water) { const q = this.slope(); this.g.fx.rings.add(p.x + q.x * .12, p.y + .13, p.z + q.z * .12, q.x, 1, q.z, 1 + Math.min(1.6, -fall * .06), .55); } if (gr.water) { this.g.fx.splash(p, 40, 4, .1); } }
    } else { this.grounded = onSph && v.y <= 0; this.sphN = this.grounded; this.onWater = false; if (p.y < gr.h) p.y = gr.h; }
    for (const k of pads) if (Math.hypot(p.x - k.x, p.z - k.z) < k.r && p.y - k.y < .7 && p.y >= k.y - .3 && v.y <= 1) { v.y = 25; this.grounded = false; this.coyote = 0; this.jumps = this.k.pulos; k.k = 1; k.sv = -11; this.g.fx.rings.add(k.x, k.y + .5, k.z, 0, 1, 0, 2.6, .5, 1); this.rig.land(-3); this.g.audio.pad(); this.g.fx.bubbles(p, 24, 5); }
    if (cabos.length && this.caboCd <= 0) for (const c of cabos) for (const q of [c.a, c.b]) if (Math.hypot(p.x - q.x, p.z - q.z) < 1.55 && Math.abs(p.y - q.y) < 1.1) { this.endWall(); this.cabo = { c, t: 0, volta: q === c.b }; this.dashT = 0; this.g.audio.pad(); this.g.fx.bubbles(p, 24, 4); return; }
  }
  // encosta a prumo (mais de 52 graus) é parede: barra quem sobe e faz escorregar quem está nela
  encosta(p, v) {
    const h = heightAt(p.x, p.z); this.aPrumo = false; if (h < 1 || p.y > h + .02) return; const e = .45, gx = (heightAt(p.x + e, p.z) - heightAt(p.x - e, p.z)) / (2 * e), gz = (heightAt(p.x, p.z + e) - heightAt(p.x, p.z - e)) / (2 * e), g = Math.hypot(gx, gz); if (g < 1.28) return;
    const nx = -gx / g, nz = -gz / g, k = Math.min(.6, (h - p.y) / g); p.x += nx * k; p.z += nz * k; const d = v.x * nx + v.z * nz; if (d < 0) { v.x -= nx * d; v.z -= nz * d; } this.aPrumo = true; v.y = Math.max(v.y, -16);
  }
  endWall(cd = .25) { if (!this.wall) return; this.wallLast = this.wall.c; this.wallCd = cd; this.wall = null; }
  wallRun(dt, I, wx, wz, mag, sp) {
    const v = this.vel, p = this.pos; this.wallCd -= dt; this.touchT -= dt;
    if (this.grounded || this.dashT > 0 || I.slide) return this.endWall();
    const w = this.wall, k = wallAt(p, w ? 1.3 : RAD + .32, w?.c);
    if (k) { this.touch = k; this.touchT = .15; }
    if (!w) {
      if (!k || (k.c === this.wallLast && this.wallCd > 0) || mag < .3 || p.y - groundAt(p.x, p.z, p.y).h < .5) return;
      const along = v.x * -k.nz + v.z * k.nx, into = -(wx * k.nx + wz * k.nz); // precisa ir de lado e contra a parede
      if (Math.abs(along) < 3 || into < -.35 || v.y < -14) return;
      this.wall = { c: k.c, s: Math.sign(along), t: 0, sp: Math.max(Math.abs(along), sp * .9), ix: this.inp.x, iy: this.inp.y }; v.y = clamp(v.y, 2.5, 8); this.jumps = this.k.pulos; this.gliding = false; this.g.audio.dash(); this.g.fx.splash(t1.copy(p).setY(p.y + .3), 8, 2, .05);
      return this.wallRun(0, I, wx, wz, mag, sp);
    }
    w.t += dt;
    if (!k) { v.y = Math.max(v.y, 5); return this.endWall(.4); } // passou do topo: impulso para subir
    // sai ao soltar as teclas ou inverter a direção, sem depender da câmera
    if (mag < .25 || this.inp.x * w.ix + this.inp.y * w.iy < -.1 || w.t > 2.4) return this.endWall(.5);
    const top = Math.min(13, 6 + Math.abs(k.r) * 2.2) * this.w.passo; w.sp = damp(w.sp, top, w.sp > top ? 1.2 : 3, dt);
    v.x = -k.nz * w.s * w.sp; v.z = k.nx * w.s * w.sp; v.y = w.t < .9 ? damp(v.y, 3.2, 3, dt) : Math.max(-5, v.y - 6.5 * dt);
    const room = (k.c.s ? k.c.y + k.c.r * .5 : k.c.y1 - .45) - (p.y + 1); v.y = Math.min(v.y, Math.max(-4, room * 6)); // perto da borda, nivela em vez de passar do topo
    w.nx = k.nx; w.nz = k.nz; w.side = -(k.nx * Math.cos(this.yaw) - k.nz * Math.sin(this.yaw));
    if (!I.fire && !I.ads) this.yaw -= w.s * clamp(w.sp / k.r, -2.2, k.c.tp ? 2.8 : 2.2) * dt; // a câmera acompanha a curva, com limite
  }
  wallRing(k, r, d) { const p = this.pos, g = k.gap ?? .4; this.g.fx.rings.add(p.x - k.nx * (g - .1), p.y + .35, p.z - k.nz * (g - .1), k.nx, 0, k.nz, r, d); }
  wallJump(wx, wz) {
    this.wallRing(this.touch, 2, .6); const k = this.touch, v = this.vel, w = this.wall, tx = w ? v.x : v.x * .4, tz = w ? v.z : v.z * .4; v.x = tx * .9 + k.nx * 8.5 + wx * 2; v.z = tz * .9 + k.nz * 8.5 + wz * 2; v.y = 11;
    this.wjT = .55; this.endWall(.35); this.wallLast = k.c; this.wallCd = .35; this.touchT = 0; this.buf = 0; this.jumps = this.k.pulos; this.dashes = Math.min(this.k.impulsos, this.dashes + 1); this.flow = Math.min(1, this.flow + .06); this.rig.land(-2); this.g.audio.jump(1.5); this.punchCam(.12, .012, 7); this.g.fx.splash(t1.copy(this.pos).setY(this.pos.y + .4), 14, 3.5, .06); this.g.fx.bubbles(this.pos, 8, 2.5);
  }
  slope() { const p = this.pos, e = .4, y = p.y + .3; return { x: (groundAt(p.x - e, p.z, y).h - groundAt(p.x + e, p.z, y).h) / (2 * e), z: (groundAt(p.x, p.z - e, y).h - groundAt(p.x, p.z + e, y).h) / (2 * e) }; }
  update(dt, I) {
    this.recarregando(dt); this.repoe(dt); this.guardada(dt); this.tonto -= dt; if (I.reload && !this.rec && !this.recarrega() && !this.reserva) this.g.audio.empty(); if (this.rec) I.ads = false;
    this.yaw -= I.mx; this.pitch = clamp(this.pitch - I.my, -1.35, 1.3); const n = Math.max(1, Math.ceil(dt / .009)); for (let i = 0; i < n; i++) this.move(dt / n, i ? { ...I, jump: false, dash: false } : I);
    if (I.hand) { this.hand = -this.hand; this.g.audio.swap(); } const sp = Math.hypot(this.vel.x, this.vel.z), g = this.g;
    this.flow = clamp(this.flow + ((sp > 9 ? .16 + (sp - 9) * .02 : -.14) + (this.grounded ? 0 : .03)) * dt, 0, 1);
    // terra: recarga constante. mar: enche muito mais rápido, mas o corpo vai afundando; submerso, ele se afoga
    this.regen -= dt; this.wet -= dt; const sea = this.onWater && this.grounded; const surfa = this.k.prancha && !this.cansada; if (sea) this.noMar = true; else if (this.grounded || this.wall) this.noMar = false; if (this.k.prancha) { this.fole = clamp(this.fole + (this.noMar ? -dt / SURFA : this.grounded || this.wall ? dt / 6 : 0), 0, 1); /* pular no mar não para o relógio */ if (!this.fole) this.cansada = true; else if (this.fole >= .5) this.cansada = false; } if (sea) this.adrift = !surfa; else if (this.grounded || this.wall) this.adrift = false; if (sea ? this.wet < 0 : this.regen < 0) this.water = Math.min(100, this.water + (sea ? surfa ? 16 : 70 : 12) * this.k.recarga * dt);
    this.soak = clamp(this.soak + (this.adrift ? dt / 7.5 * this.k.afunda * (sp > 10 ? .6 : 1) : -dt / 2.5), 0, 1); const u = clamp((this.soak - .3) / .7, 0, 1), low = this.soak >= 1; this.sunk = sea ? u * u * (3 - 2 * u) : damp(this.sunk, 0, 5, dt); this.depth = damp(this.depth, this.sunk * 1.25 + (low && sea ? .42 : 0), 5, dt);
    if (sea && this.sunk > .15 && Math.random() < dt * (4 + this.sunk * 22)) g.fx.bubbles(t1.set(this.pos.x + (Math.random() - .5) * .6, .12, this.pos.z + (Math.random() - .5) * .6), 1, .7, .09); if (sea && this.adrift && this.soak > .55) { const q = (this.soak - .55) / .45; if ((this.alerta -= dt) < 0) { this.alerta = .85 - q * .43; g.audio.afunda(q); } } else this.alerta = 0; if (low && sea) { if ((this.gasp -= dt) < 0) { this.gasp = .5; g.drown(8); } } else this.gasp = .35;
    if (this.onWater && sp > 4) for (let i = 0; i < 6; i++) g.fx.drops.add(t1.copy(this.pos).add(t3.set((Math.random() - .5) * .5, .05, (Math.random() - .5) * .5)), t2.set(-this.vel.x * .15 + (Math.random() - .5) * 4, 1.5 + Math.random() * sp * .2, -this.vel.z * .15 + (Math.random() - .5) * 4), .02 + Math.random() * .05, 1);
    if (this.wall && Math.random() < .7) g.fx.drops.add(t1.set(this.pos.x - this.wall.nx * .35, this.pos.y + .15, this.pos.z - this.wall.nz * .35), t2.set(this.wall.nx * 1.5 - this.vel.x * .1, 1 + Math.random() * 1.5, this.wall.nz * 1.5 - this.vel.z * .1), .025 + Math.random() * .035, 1);
    if (this.sliding && Math.random() < .6) g.fx.bubbles(this.pos, 1, 1.5, .09); if (this.gliding && Math.random() < .3) g.fx.bubbles(t1.copy(this.pos).setY(this.pos.y + 1), 1, .8);
    // normal da superfície sob os pés: terreno, plataforma ou cúpula
    const N = this.N ||= new THREE.Vector3(0, 1, 0); if (this.sphN && this.grounded) N.copy(contactN); else if (this.grounded && !this.onWater) { const q = this.slope(); N.set(clamp(q.x, -1, 1), 1, clamp(q.z, -1, 1)).normalize(); } else N.set(0, 1, 0);
    const B = this.prancha(dt, sp);
    this.rig.update(dt, { board: B.k > .01 ? B : null, normal: N, pos: (this.rp ||= new THREE.Vector3()).copy(this.pos).setY(this.pos.y - this.depth), vel: this.vel, yaw: this.yaw, pitch: this.pitch, grounded: this.grounded || !!this.wall, wall: this.wall, slide: this.sliding, surf: this.onWater && sp > 1, hand: this.hand, groundY: this.wall ? null : this.sphN ? (x, z) => this.pos.y - ((x - this.pos.x) * N.x + (z - this.pos.z) * N.z) / N.y : (x, z) => groundAt(x, z, this.pos.y).h - this.depth, dash: this.dashT > 0, baixa: this.baixa, ready: I.ads || I.fire || this.fireCd > -.5, onStep: () => { g.audio.step(this.wall || this.sphN ? 'vidro' : this.pos.y > heightAt(this.pos.x, this.pos.z) + .2 ? 'piso' : 'grama', Math.min(1, sp / 13)); if (this.wall && this.touch) this.wallRing(this.touch, 1.25, .5); } });
    updateGun(this.rig.gun, dt, this.cheio, this.rig.lean, this.rig.kick); if (this.rig.gun2) updateGun(this.rig.gun2, dt, this.cheio, this.rig.lean, this.rig.kick);
  }
  // onde o voo atual termina: segundos até tocar e se é no mar. Refeito a cada quadro, porque pulo duplo, dash e jato mudam o destino
  pouso(max = 2.4) {
    const p = this.pos, v = this.vel, h = .06; let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z;
    for (let t = h; t < max; t += h) {
      const oy = y, ox = x, oz = z; vy -= (vy > 0 ? 25 : 29) * h; if (this.gliding) vy = Math.max(vy, -3); x += vx * h; z += vz * h; y += vy * h;
      const g = groundAt(x, z, oy, .1); if (vy <= 0 && y <= g.h) return { t, mar: g.water };
      if (y > .1 && solidAt(x, y + .3, z)) { if (vy <= 0 && solidAt(ox, y, oz)) return { t, mar: false }; x = ox; z = oz; vx = vz = 0; } // cúpula embaixo, ou parede que só barra o avanço
    }
    return null;
  }
  // prancha: aponta para onde se desliza, deita na curva e acompanha o pulo. Só se desfaz, ainda no ar, quando o voo vai acabar em terra; indo para o mar, forma-se antes do toque
  prancha(dt, sp) {
    const B = this.board ||= { k: 0, p: 0, on: false, troca: 0, ar: 0, yaw: 0, roll: 0, pitch: 0, y: 0, t: 0 }, v = this.vel, p = this.pos, mar = this.onWater && this.grounded, voa = !this.grounded && !this.wall; let on = false;
    if (!this.k.prancha || this.cansada || this.dead) on = false;
    else if (mar) on = groundAt(p.x + v.x * .22, p.z + v.z * .22, p.y).water; // chegando à praia, some antes da areia
    else if (voa) { const q = this.pouso(); on = !q ? B.on : q.mar ? B.on || q.t < .4 : B.on && q.t > .46; }
    B.troca = on === B.on ? 0 : B.troca + dt; if (B.troca > .05 || (on !== B.on && !voa)) { B.on = on; B.troca = 0; } // na beira da ilha a previsão oscila; espera firmar
    B.p = clamp(B.p + (B.on ? dt / .22 : -dt / (voa || mar ? .32 : .16)), 0, 1); B.k = B.p * B.p * (3 - 2 * B.p); B.ar = damp(B.ar, voa ? 1 : 0, voa ? 9 : 16, dt); B.t += dt;
    const to = sp > 1 ? Math.atan2(-v.x, -v.z) : B.k > .1 ? B.yaw : this.yaw; if (B.k < .02) B.yaw = to; const w = Math.atan2(Math.sin(to - B.yaw), Math.cos(to - B.yaw)) * (1 - Math.exp(-(voa ? 5 : 9) * dt)); B.yaw += w;
    B.roll = damp(B.roll, clamp(w / Math.max(dt, .004) * (.05 + sp * .012), -.55, .55), 7, dt); B.pitch = damp(B.pitch, voa ? clamp(v.y * .034, -.26, .4) : .02 + Math.min(.1, sp * .007) + Math.sin(B.t * 2.1) * .02, voa ? 9 : 11, dt); B.y = (Math.sin(B.t * 2.1 + 1) * .015 - .025) * (1 - B.ar) + B.ar * .13; // no ar o bico segue a subida e a queda, e os joelhos recolhem a prancha
    if (mar && B.on && sp > 5 && Math.abs(B.roll) > .18) for (let i = 0; i < 5; i++) { const s = Math.sign(B.roll), c = Math.cos(B.yaw), n = Math.sin(B.yaw), z = Math.random() * .9; this.g.fx.drops.add(t1.set(p.x - c * s * .3 + n * z, .08, p.z + n * s * .3 + c * z), t2.set(c * s * (3 + Math.random() * 5) + v.x * .3, 2 + Math.random() * 4 * Math.abs(B.roll) * 2, -n * s * (3 + Math.random() * 5) + v.z * .3), .03 + Math.random() * .06, 1); } // leque de água para fora da curva
    this.g.audio.surf(mar && B.k > .3 && sp > .8 ? Math.min(1, sp / 16) : 0, Math.min(1, Math.abs(B.roll) * 2.2)); return B;
  }
  // attachments: pecas guarda a lista de cada arma; a ficha da mão (w) já vem com o efeito deles
  equipa(pecas) { this.pecas = pecas; this.calcula(); this.guns = []; this.guns2 = []; this.visores = []; this.rec = null; if (this.rig) { this.dual(false); this.rig.setGun(this.modelo()); if (this.k) this.pente = WEAPONS.map((_, i) => this.cabe(i)); } }
  // loadout: as armas que você leva (lista), o equipamento e os perks. Gambler sorteia mais um a cada vida (extra)
  leva(L) { this.ld = L; this.base = L.perks; this.lista = [L.a, L.b].filter(Boolean).map(indice); this.equipa(limpaPecas({ [L.a]: L.pa, [L.b]: L.pb })); this.equip = { letal: L.letal, tatico: L.tatico }; this.empunha(this.lista[0]); }
  empunha(i) { if (i === this.arm && this.rig?.gun === this.guns[i]) return; this.arm = i; this.rec = null; this.burst = 0; this.rig?.setGun(this.modelo()); this.g.onPick?.(i, true); }
  perk(id) { return this.perks.includes(id); }
  // tudo que depende das peças, dos perks e dos power-ups: a ficha de cada arma e os valores do jogador
  calcula() { this.perks = this.extra ? [...this.base, this.extra] : this.base; this.k = efeitos(this.up); for (const p of this.perks) PERKS[p].k?.(this.k); this.fichas = WEAPONS.map((w, i) => { const f = fichaCom(i, this.pecas[w.nome]); for (const p of this.perks) PERKS[p].ficha?.(f); return f; }); }
  // equipamento: cada um tem uma carga, que volta sozinha com o tempo, e tira água do tanque ao ser usado
  maxCarga(v) { return !this.equip?.[v] ? 0 : this.perk(v === 'letal' ? 'maisletal' : 'maistatico') ? 2 : 1; }
  get tCarga() { return this.g.versus ? 16 : 8; }
  repoe(dt) { for (const v in this.cargas) { if (this.cargas[v] >= this.maxCarga(v)) { this.volta[v] = 0; continue; } if ((this.volta[v] += dt) >= this.tCarga) { this.volta[v] = 0; this.cargas[v]++; this.g.audio.tick(); } } }
  // o que falta para jogar: '' se pode
  custoDe(v) { return EQUIPA[this.equip[v]].agua * (v === 'letal' ? this.k.bombaAgua : 1) * (this.perk('cheio') ? .7 : 1); }
  // Self Reload: 2 segundos depois de guardada, a outra arma enche com a água do tanque. Com pouca água, espera juntar um quarto do pente
  guardada(dt) { const i = this.lista.find(n => n !== this.arm); if (i === undefined || !this.perk('coldre')) return; this.coldre += dt; const falta = this.cabe(i) - this.pente[i], n = Math.min(falta, Math.floor(this.water / this.fichas[i].agua + 1e-6)); if (this.coldre < 2 || falta <= 0 || n < Math.min(falta, this.cabe(i) / 4)) return; this.pente[i] += n; this.water -= n * this.fichas[i].agua; this.coldre = 0; this.g.audio.pente(2, 1.15); }
  // On the Go: cada impulso adianta metade da recarga
  apressa() { const R = this.rec; if (R.d === Infinity) { this.enche(Math.ceil((this.cabe() - this.pente[this.arm]) / 2)); this.g.audio.pente(1, 1); if (this.pente[this.arm] >= this.cabe()) this.paraRecarga(); } else R.t = Math.min(R.d - .05, R.t + R.d / 2); }
  get w() { return this.fichas[this.arm]; }
  modelo(L = this.guns) { return L[this.arm] ||= arma(this.arm, this.pecas[WEAPONS[this.arm].nome]); }
  // pente: cada arma tem o seu, e o que sobrou fica nela ao trocar. A água do tanque é a munição de todas: recarregar tira dele a água dos tiros que faltavam
  get reserva() { return Math.floor(this.water / this.w.agua + 1e-6); }
  enche(n) { n = Math.min(n, this.reserva); this.pente[this.arm] += n; this.water = Math.max(0, this.water - n * this.w.agua); this.regen = Math.max(this.regen, ESPERA_AGUA); return n; }
  cabe(i = this.arm) { return Math.round(this.fichas[i].pente * this.k.pente); }
  // escudo: na mão, à frente e com água, ele para o que vem de até 66° da direção do corpo. Cada ponto de dano parado custa água; sem ela, o resto passa
  get erguido() { return !!this.w.escudo && !this.dead && this.water >= 1 && this.rig.swap < .35; }
  tampa(d) { const l = Math.hypot(d.x, d.z); return this.erguido && l > .05 && (-Math.sin(this.yaw) * d.x - Math.cos(this.yaw) * d.z) / l < -.4; }
  bloqueia(n) { const c = this.w.escudo, p = Math.min(n, this.water / c); this.water -= p * c; this.regen = Math.max(this.regen, ESPERA_AGUA); this.wet = Math.max(this.wet, .75); return n - p; }
  get cheio() { return this.w.escudo ? this.water : this.pente[this.arm] / this.cabe() * 100; }
  recarrega() { if (this.rec || this.burst || this.pente[this.arm] >= this.cabe() || !this.reserva) return false; const w = this.w; this.rec = { t: 0, d: w.cartucho ? Infinity : w.recarga, n: .4 }; this.g.audio.pente(0, (1 + w.passo) / 2); return true; }
  // a arma desce, enche e volta. Na de cartuchos entra um por vez, até encher ou até você atirar
  recarregando(dt) {
    const R = this.rec, w = this.w; if (!R) { if (!this.pente[this.arm] && this.reserva >= Math.min(this.cabe() / 4, 100 / w.agua) /* sem água, espera juntar um quarto do pente */ && (this.fireCd <= 0 || this.fireCd < w.cd - .35)) this.recarrega(); return; } R.t += dt * this.k.pressa * (this.onWater && this.grounded ? 1.5 : 1); // dentro da água é mais rápido
    if (w.cartucho && R.d === Infinity && R.t >= R.n) { R.n += w.cartucho; if (this.enche(1)) { this.g.audio.pente(1, (1 + w.passo) / 2); this.rig.kick = .5; } if (this.pente[this.arm] >= this.cabe() || !this.reserva) this.paraRecarga(); }
    if (R.t >= R.d) { if (!w.cartucho) this.enche(this.cabe() - this.pente[this.arm]); this.rec = null; }
    else if (!w.cartucho && !R.som && R.t > R.d - .42) { R.som = 1; this.g.audio.pente(2, (1 + w.passo) / 2); }
  }
  paraRecarga() { const R = this.rec; if (R?.d === Infinity) { R.d = R.t + .25; this.g.audio.pente(2, (1 + this.w.passo) / 2); } }
  get baixa() { const R = this.rec; if (!R) return 0; const k = clamp(Math.min(R.t / .22, (R.d - R.t) / .25), 0, 1); return k * k * (3 - 2 * k); }
  // akimbo: uma segunda arma igual na outra mão
  dual(on) { const r = this.rig, w = on ? this.modelo(this.guns2) : null; if (r.gun2 === w || (!w && !r.gun2)) return; r.gun2?.removeFromParent(); r.gun2 = w; if (w) r.root.add(w); }
  // empurrões da câmera: recuo do tiro, tranco do impulso, mergulho no pouso
  punchCam(back, up, fov = 0, roll = 0) { const c = this.cam; c.rb = (c.rb || 0) + back; c.rp = (c.rp || 0) + up; c.fk = Math.max(c.fk || 0, fov); c.rr = (c.rr || 0) + roll; }
  // tecla 1: primária; 2: secundária
  vaga(n) { if (this.lista[n] !== undefined) this.pick(this.lista[n]); }
  passa(n) { const L = this.lista; if (L.length > 1) this.pick(L[(L.indexOf(this.arm) + n + L.length) % L.length]); }
  pick(i) { if (i === this.arm) return; this.arm = i; this.coldre = 0; this.rec = null; this.cam.mira = 0; this.rig.setGun(this.modelo()); this.fireCd = Math.max(this.fireCd, (.12 + this.w.tMira * .45) * this.k.troca); this.burst = 0; this.g.audio.swap(); this.g.onPick?.(i); }
  camera(dt, cam, I) {
    { // inércia: a câmera é uma massa presa por mola ao personagem; fica para trás na arrancada e passa do ponto na freada
      const c = this.cam, v = this.vel; c.o ||= new THREE.Vector3(); c.ov ||= new THREE.Vector3(); c.pv ||= v.clone(); const m = c.motion ?? 1; t1.subVectors(v, c.pv).clampLength(0, 14); c.pv.copy(v); c.ov.x -= t1.x * .2 * m; c.ov.z -= t1.z * .2 * m; c.ov.y -= t1.y * .1 * m;
      const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { c.ov.addScaledVector(c.o, -75 * h).multiplyScalar(1 - 11 * h); c.o.addScaledVector(c.ov, h); for (const [a, k, d] of [['rb', 190, 19], ['rp', 240, 21], ['rr', 170, 16]]) { const q = a + 'v'; c[q] = (c[q] || 0) + (-(c[a] || 0) * k - (c[q] || 0) * d) * h; c[a] = (c[a] || 0) + c[q] * h; } } c.o.clampLength(0, .75);
      c.fk = (c.fk || 0) * Math.exp(-5.5 * dt); c.tr = damp(c.tr || 0, clamp(I.mx / Math.max(dt, .004), -6, 6), 7, dt); c.bt = (c.bt || 0) + dt * Math.hypot(v.x, v.z) * .95; c.bw = damp(c.bw || 0, this.grounded && !this.sliding && !this.onWater ? Math.min(1, Math.hypot(v.x, v.z) / 9) : 0, 8, dt);
    }
    const c = this.cam, sp = Math.hypot(this.vel.x, this.vel.z), ads = I.ads, W = this.w; this.scoped = ads && !this.ombro; /* ombro: a mira fica em terceira pessoa */ c.mira = clamp((c.mira || 0) + (ads ? dt / W.tMira : -dt / .13), 0, 1); /* mira: quanto da arma já chegou ao olho */ c.sc = clamp((c.sc || 0) + (this.scoped ? dt / W.tMira : -dt / .13), 0, 1); const ent = Math.min(1, c.sc / .6), sc = ent * ent * (3 - 2 * ent); /* a câmera entra no olho antes, e sobra tempo para ver a arma subir */ c.side = damp(c.side, this.wall ? (this.wall.side > 0 ? -1 : 1) : (ads ? .98 : 1.12) * this.hand, 9, dt); c.dist = damp(c.dist, ads ? 3.5 : 5.3 + sp * .035, ads ? 2.1 / W.tMira : 9, dt);
    c.y = Math.abs(this.pos.y - c.y) > 4 ? this.pos.y - Math.sign(this.pos.y - c.y) * 4 : damp(c.y, this.pos.y - this.depth * .5, this.grounded ? 14 : 24, dt); c.fov = damp(c.fov, ads && W.luneta ? W.luneta[Math.min(this.zoomLv || 0, W.luneta.length - 1)].fov : ads ? W.zoom + 2 : (c.campo || 72) + Math.min(sp, 26) * .55, ads ? 1.9 / W.tMira : 8, dt); const mo = (c.motion ?? 1) * (ads ? .4 : 1); c.shake = Math.max(0, c.shake - dt * 2.2);
    const right = -(this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)) * .0016; c.roll = damp(c.roll, right + (this.wall ? this.wall.side * .2 : 0) + clamp(c.tr, -5, 5) * .012 * mo + (this.tonto > 0 ? Math.sin(performance.now() / 330) * .11 * Math.min(1, this.tonto) : 0), 9, dt);
    cam.rotation.set(this.pitch + c.rp * mo, this.yaw, c.roll + c.rr * mo + Math.sin(c.bt) * .0035 * c.bw * mo, 'YXZ'); const piv = t1.set(this.pos.x, c.y + 1.62 + (c.alto = damp(c.alto ?? .3, this.scoped ? 0 : .3, 9, dt)) /* por cima do ombro: o corpo fica no canto de baixo e a mira, livre; no olho da arma, volta à altura dele */ + Math.abs(Math.sin(c.bt)) * .035 * c.bw * mo - (this.sliding ? .35 : 0), this.pos.z), rt = t2.set(Math.cos(this.yaw) * Math.sign(c.side), 0, -Math.sin(this.yaw) * Math.sign(c.side));
    const see = this.wall && !this.wall.c.tp ? this.wall.c : null; if (see) see.off = true; // câmera atravessa o vidro em que se corre
    piv.addScaledVector(rt, castWorld(piv, rt, Math.abs(c.side), .2, .1) * (1 - sc)); const back = t3.set(0, 0, 1).applyEuler(cam.rotation); const d = castWorld(piv, back, Math.max(1.4, c.dist + c.rb * mo + c.fk * .03 * mo), .22, .12); if (see) see.off = false; c.real = d < (c.real ?? d) ? d : damp(c.real ?? d, d, 8, dt); piv.addScaledVector(back, c.real * (1 - sc));
    { const L = c.o.length() * mo; if (L > .005) { const w = t2.copy(c.o).normalize(); piv.addScaledVector(w, castWorld(piv, w, L, .2, .1)); } }
    const s = c.shake * c.shake * .25 * (c.treme ?? 1); cam.position.copy(piv).add(t2.set((Math.random() - .5) * s, (Math.random() - .5) * s, (Math.random() - .5) * s)); { const f = c.fov + c.fk * mo; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); } } cam.updateMatrixWorld(); this.rig.root.visible = c.real * (1 - sc) > CORPO; /* encostado numa parede, o corpo sai da frente em vez de encher a tela */
    if (this.rig.root.visible || !c.sc) c.sai = Math.min(c.sc, .9); c.olho = clamp((c.sc - c.sai) / (1 - c.sai), 0, 1); // quanto a arma já subiu até o olho: só começa quando o corpo sai da frente, e termina com a mira pronta
  }
}
