/* Duelo 1 contra 1. Cada PC manda no próprio boneco: a posição, a vida e a morte são decididas em casa e contadas ao outro.
   Quem atira decide se acertou, pelo que vê na própria tela; quem leva o tiro desconta a vida. Assim a mira não precisa adiantar o atraso
   da internet, e a conta fica igual para os dois lados. O rival entra na lista de inimigos e usa os mesmos tiros, bombas e tanques das hordas. */
import * as THREE from 'three';
import { Rig, contorno, gelMaterial } from './rig.js';
import { crackMaterial } from './glass.js';
import { Enemy, limpo } from './enemies.js';
import { WEAPONS, makeGun, updateGun } from './weapons.js';
import { colliders, groundAt, heightAt, solidAt } from './world.js';
import { Rede } from './rede.js'; import { Sala } from './sala.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, a1 = V(), a2 = V(), agora = () => performance.now() / 1000, giro = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const CONTA = 3, VOLTA = 3, PROTEGE = 1.5, CALMA = 5, CURA_S = 30; // segundos de contagem antes da partida; até renascer; de proteção ao nascer; sem levar dano até a vida voltar; vida por segundo
const TAXA = 1 / 40, CAMPOS = 19, BIT = { chao: 1, desliza: 2, mar: 4, dash: 8, pronto: 16, destro: 32, morto: 64, salvo: 128, jato: 256, parede: 512 }, COR = [1, .58, .2, 1.5];
const num = (v, m = 1e4) => Number.isFinite(v) ? clamp(v, -m, m) : 0, vet = (l, m) => Array.isArray(l) ? V(num(l[0], m), num(l[1], m), num(l[2], m)) : V(), r3 = v => [v.x, v.y, v.z].map(k => Math.round(k * 1000) / 1000);
export const limpaNome = s => String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Z}:]+/gu, ' ').trim().slice(0, 14).trim();
// regras que o líder escolhe: kills para vencer e minutos de partida (0: sem limite)
export const REGRAS = { k: [5, 10, 20, 30], m: [5, 10, 15, 0] }, limpaRegras = r => ({ k: REGRAS.k.includes(r?.k) ? r.k : 10, m: REGRAS.m.includes(r?.m) ? r.m : 10 });
const PERTO = 14, LONGE = 38; // metros: até onde o contorno do rival aparece inteiro; onde ele some de vez
const ADEUS = 1.8, FIM = 9; // depois do último ponto: segundos ainda no mapa; segundos até voltar à sala
const mapa = () => colliders.reduce((s, c) => (s * 31 + Math.round(c.x * 10) * 7 + Math.round(c.z * 10) * 13 + Math.round((c.r || 0) * 10)) % 1e9, colliders.length); // os dois precisam ter o mesmo cenário

class Rival {
  constructor(d) {
    const g = this.g = d.g; this.d = d; this.type = 'rival'; this.T = { nome: 'Rival', pts: 0 }; this.s = 1; this.pos = V(0, -99, 0); this.vel = V(); this.yaw = this.pitch = 0; this.dead = true; this.stun = 0; this.grounded = true; this.vida = -1; this.fotos = []; this.base = Infinity; this.jit = 0; this.espera = .08; this.arm = 2; this.agua = 100; this.jato = null; this.guns = []; this.f = 0;
    this.gel = gelMaterial(true); this.rig = new Rig(g.scene, { mat: () => this.gel, gun: this.guns[2] = makeGun(2) }); this.rig.root.visible = false; this.linha = contorno(this.rig, '#ff3d14'); this.bolha = d.bolha(); g.scene.add(this.bolha); this.levou = { n: 0, dir: V(), imp: V() };
  }
  hitTest(p, r) { return this.salvo ? null : Enemy.prototype.hitTest.call(this, p, r); }
  // acerto na minha tela: junta o dano do quadro e manda de uma vez
  hit(n, p, dir, parte) { if (this.dead || this.salvo || this.d.eco || this.d.etapa !== 'jogo') return; if (parte === 'head') n *= this.g.player.k.cabeca; this.levou.n += n; this.levou.dir.copy(dir); this.g.stats.hit = parte === 'head' ? 2 : 1; this.g.audio.foe.crack(); this.g.fx.splash(p, 6, 2.4, .04, dir); }
  chega(a) {
    if (a.length !== CAMPOS || !a.every(Number.isFinite)) return; const [t, vida, x, y, z] = a, off = agora() - t; if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 900) return;
    this.base = off < this.base ? off : this.base + (off - this.base) * .002; this.jit += (off - this.base - this.jit) * .06; const L = this.fotos; if (L.length && t <= L.at(-1)[0]) return; // pacote atrasado
    L.push(a); if (L.length > 60) L.shift();
  }
  get relogio() { return agora() - this.base - this.espera; } // o rival é visto um pouco no passado, para haver sempre duas posições entre as quais deslizar
  update() {} // quem o move é o duelo, uma vez por quadro, vivo ou morto
  anda(dt) {
    const L = this.fotos; if (!L.length) return; this.espera += (clamp(.045 + this.jit * 2.2, .05, .2) - this.espera) * Math.min(1, dt * 2); const t = this.relogio; while (L.length > 2 && L[1][0] <= t) L.shift();
    const a = L[0], b = L[1] || a, junto = a !== b && a[1] === b[1] && Math.hypot(a[2] - b[2], a[4] - b[4]) < 9, k = junto ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : t >= b[0] ? 1 : 0, q = k < .5 ? a : b, m = (i, j = i) => a[i] + (b[j] - a[j]) * k, F = q[11], tem = n => !!(F & BIT[n]);
    this.pos.set(m(2), m(3), m(4)); this.vel.set(m(5), m(6), m(7)); if (k === 1 && t > b[0]) this.pos.addScaledVector(this.vel, Math.min(t - b[0], .12) * (tem('morto') ? 0 : 1)); /* pacotes perdidos: segue em linha reta por um instante */ this.yaw = giro(a[8], b[8], k); this.pitch = m(9); const fundo = m(10); this.agua = q[15];
    const vivo = !tem('morto') && q[1] !== this.fim /* posições antigas que chegam depois da morte */, nasceu = vivo && (this.dead || q[1] !== this.vida); this.vida = q[1]; if (vivo === this.dead) { this.dead = !vivo; this.rig.root.visible = vivo; } this.salvo = tem('salvo'); this.grounded = tem('chao'); const antes = this.f; this.f = F;
    if (nasceu) { this.rig.pv.set(this.vel.x, 0, this.vel.z); this.g.fx.bubbles(a1.copy(this.pos).setY(this.pos.y + 1), 30, 4); this.g.fx.rings.add(this.pos.x, this.pos.y + .2, this.pos.z, 0, 1, 0, 3, .5, 1); this.d.som(this.pos, u => u.nasce?.(1)); }
    this.bolha.visible = vivo && this.salvo; if (this.bolha.visible) { this.bolha.position.copy(this.pos).setY(this.pos.y + 1); this.bolha.material.uniforms.k.value = .9; this.bolha.material.uniforms.t.value += dt; } if (!vivo) { this.jato = null; return; }
    const arma = clamp(q[12] | 0, 0, WEAPONS.length - 1); if (arma !== this.arm) { this.arm = arma; this.rig.setGun(this.guns[arma] ||= makeGun(arma)); } const caiu = n => tem(n) && !(antes & BIT[n]), sp = Math.hypot(this.vel.x, this.vel.z), P = this.pos;
    if (caiu('dash')) { this.d.som(P, u => u.dash()); this.g.fx.bubbles(a1.copy(P).setY(P.y + 1), 14, 3); if (sp > 1) this.g.fx.rings.add(P.x, P.y + .95, P.z, this.vel.x / sp, 0, this.vel.z / sp, 1.7, .45, 1); } if (caiu('chao') && !(antes & BIT.morto)) { this.rig.land(1.2); this.d.som(P, u => tem('mar') ? u.splash(.4) : u.land()); } else if ((antes & BIT.chao) && !tem('chao') && this.vel.y > 4) { this.rig.land(-1.2); this.d.som(P, u => u.jump()); }
    if (tem('mar') && sp > 4) for (let i = 0; i < 3; i++) this.g.fx.drops.add(a1.copy(P), a2.set(-this.vel.x * .15 + (Math.random() - .5) * 4, 1.5 + Math.random() * sp * .2, -this.vel.z * .15 + (Math.random() - .5) * 4), .02 + Math.random() * .05, 1);
    const parede = tem('parede') ? { nx: q[13], nz: q[14] } : null; this.jato = tem('jato') ? (this.jd ||= V()).set(m(16), m(17), m(18)).normalize() : null; if (this.jato) { this.rig.kick = Math.max(this.rig.kick, .4); if ((this.jt = (this.jt || 0) - dt) < 0) { this.jt = .085; this.d.som(P, u => u.noise(1500, .8, .12, .22, 'bandpass', 1100)); } }
    this.rig.update(dt, { pos: (this.rp ||= V()).copy(P).setY(P.y - fundo), vel: this.vel, yaw: this.yaw, pitch: this.pitch, grounded: this.grounded || !!parede, wall: parede, slide: tem('desliza'), surf: tem('mar') && sp > 1, hand: tem('destro') ? 1 : -1, dash: tem('dash'), ready: tem('pronto'), groundY: parede ? null : (x, z) => groundAt(x, z, P.y).h - fundo, onStep: () => this.d.som(P, u => u.step(parede ? 'vidro' : P.y > heightAt(P.x, P.z) + .2 ? 'piso' : 'grama', Math.min(1, sp / 13)), 26) });
    updateGun(this.rig.gun, dt, this.agua, this.rig.lean, this.rig.kick);
    const o = this.g.lente, D = o.position.distanceTo(a1.copy(P).setY(P.y + 1)), px = 2 * D * Math.tan(o.fov * Math.PI / 360) / innerHeight; this.linha.mostra(.9 * (1 - THREE.MathUtils.smoothstep(D, PERTO, LONGE)), clamp(px * 2.2, .008, .04)); // cerca de 2 pixels em qualquer distância
  }
  solta() { this.rig.dispose(); this.bolha.removeFromParent(); this.bolha.geometry.dispose(); this.bolha.material.dispose(); this.gel.dispose(); this.linha.m.dispose(); }
}

/* Etapas: 'sala' (os dois ligados, o líder escolhe as regras e começa), 'conta' (no mapa, sem andar nem atirar), 'jogo' e 'fim' (placar, e volta à sala).
   O líder manda nas regras, no começo e no fim; o resto cada PC conta por si, e o placar do líder vale se houver diferença. */
export class Duelo {
  // h: o que a partida empresta. bolha(), dispara(tiro), estilhaca(rig, p, dir), estoura(p), morre(dir), feriu(n, dir), renasce(x, y, z, yaw), refaz(), aviso(t), ligou(), mudou(), prepara(), valendo(), matou(valeu, k, fuiEu), acabou(), resultado(), voltou(), fase(f), caiu(motivo)
  constructor(g, h) {
    this.g = g; Object.assign(this, h); this.on = this.menu = this.eco = false; this.fila = []; this.pacote = new Float32Array(CAMPOS);
    this.nome = 'Player'; this.dele = 'Rival'; this.etapa = ''; this.regras = limpaRegras(); this.rede = new Rede({ aberta: () => { this.sala.fecha(); this.rede.manda({ t: 'oi', mapa: mapa(), nome: this.nome }); this.ligou(); }, certo: m => this.on && this.ouve(m), rapido: a => this.on && this.rival.chega(a), caiu: m => this.caiu(m) }); this.sala = new Sala(this.rede, f => this.fase(f));
  }
  comeca(criou) { Object.assign(this, { on: true, dele: 'Rival', menu: false, etapa: 'sala', chegou: false, aceito: false, criou, eu: 0, ele: 0, mortesEu: 0, mortesEle: 0, vida: 0, envio: 0, t0: agora(), ult: agora(), ferido: -99, salvo: Infinity, morto: 0, ping: 0, pingT: 0, eco: false }); this.fila.length = 0; this.rival = new Rival(this); }
  // ---------- a partida, do começo ao fim ----------
  escolhe(r) { this.regras = limpaRegras({ ...this.regras, ...r }); if (this.on && this.criou) this.rede.manda({ t: 'l', ...this.regras }); this.mudou(); }
  // o convidado diz que está pronto; sem isso o líder não começa. Vale para uma partida só
  aceita(v) { if (!this.on || this.criou || this.etapa !== 'sala') return; this.aceito = v; this.rede.manda({ t: 'k', v: v ? 1 : 0 }); this.mudou(); }
  inicia() { if (!this.on || !this.criou || !this.chegou || !this.aceito || this.etapa !== 'sala') return; this.rede.manda({ t: 's', ...this.regras }); this.comecou(); }
  comecou() {
    const R = this.rival; Object.assign(this, { etapa: 'conta', aceito: false, relogio: CONTA, resta: this.regras.m * 60, eu: 0, ele: 0, mortesEu: 0, mortesEle: 0, menu: false, envio: 0 }); this.fila.length = R.fotos.length = 0; R.fim = R.vida; R.dead = true; R.rig.root.visible = R.bolha.visible = false; R.jato = null; R.levou.n = 0; R.levou.imp.set(0, 0, 0);
    this.prepara(); this.nasce(true);
  }
  encerra(por) { if (this.etapa !== 'jogo') return; this.etapa = 'fim'; this.relogio = FIM; this.visto = false; if (this.criou) this.rede.manda({ t: 'f', a: this.eu, b: this.ele, p: por }); this.por = por; this.acabou(); }
  volta() { if (this.etapa !== 'fim') return; this.etapa = 'sala'; this.menu = false; this.voltou(); }
  confere() { if (!this.criou || this.etapa !== 'jogo') return; if (Math.max(this.eu, this.ele) >= this.regras.k) this.encerra('k'); else if (this.regras.m && this.resta <= 0) this.encerra('m'); }
  // relógios: andam em qualquer tela, mesmo com o menu aberto
  tempo() {
    const n = agora(), dt = Math.min(1, n - this.ult); this.ult = n; // tempo real: um PC lento não atrasa a partida
    if ((this.pingT -= dt) < 0) { this.pingT = 1; this.rede.manda({ t: 'p', k: this.hora }); }
    if (this.morto > 0) this.morto -= dt;
    if (this.etapa === 'conta') { if ((this.relogio -= dt) <= 0) { this.etapa = 'jogo'; this.salvo = PROTEGE; this.valendo(); } }
    else if (this.etapa === 'jogo') { if (this.regras.m) this.resta = Math.max(0, this.resta - dt); this.confere(); }
    else if (this.etapa === 'fim') { this.relogio -= dt; if (!this.visto && this.relogio < FIM - ADEUS) { this.visto = true; this.resultado(); } else if (this.relogio <= 0) this.volta(); }
  }
  desiste() { this.sala.fecha(); this.rede.fecha(); }
  sai() { this.desiste(); if (!this.on) return; this.on = this.menu = false; this.etapa = ''; this.g.enemies = this.g.enemies.filter(e => e !== this.rival); this.rival.solta(); this.rival = null; }
  // na sala o rival fica ao seu lado
  posa(dt, x, y, z, olho) { const R = this.rival; R.rig.root.visible = true; R.bolha.visible = false; R.linha.mostra(0, 0); R.pos.set(x, y, z); R.rig.update(dt, { pos: R.pos, vel: a1.set(0, 0, 0), yaw: Math.atan2(x - olho.x, z - olho.z) + .35, pitch: 0, grounded: true, ready: false }); updateGun(R.rig.gun, dt, 82, R.rig.lean, 0); }
  // som vindo de um ponto do mapa: mais baixo de longe e do lado certo do ouvido
  som(p, f, alcance = 70) { const d = p.distanceTo(this.g.olho), v = clamp(1 - d / alcance, 0, 1) ** 1.6; if (v < .01) return; a1.copy(p).sub(this.g.olho).normalize(); this.g.audio.longe(v, d < 1 ? 0 : a1.dot(a2.set(1, 0, 0).applyQuaternion(this.g.lente.quaternion)), f); }
  // lugar para nascer: chão limpo, longe do rival e, quando dá, fora da vista dele
  lugar(primeiro) {
    if (primeiro) return this.criou ? [0, 34] : [0, -26]; const R = this.rival, rx = R.dead ? 0 : R.pos.x, rz = R.dead ? 0 : R.pos.z; let m = null, mn = -1e9;
    for (let i = 0; i < 160; i++) { const a = Math.random() * 6.283, r = 16 + Math.random() * 38, x = Math.cos(a) * r, z = Math.sin(a) * r; if (heightAt(x, z) < 1 || !limpo(x, z, 1.4)) continue; const d = Math.hypot(x - rx, z - rz), y = heightAt(x, z) + 1.4; let ve = !R.dead; if (ve) for (let k = 1; k < 24 && ve; k++) if (solidAt(x + (rx - x) * k / 24, y + (R.pos.y + 1.4 - y) * k / 24, z + (rz - z) * k / 24)) ve = false; const n = Math.min(d, 42) - (d < 22 ? 60 : 0) - (ve ? 18 : 0) + Math.random() * 6; if (n > mn) { mn = n; m = [x, z]; } }
    return m || (this.criou ? [0, 34] : [0, -26]);
  }
  nasce(primeiro) { let [x, z] = this.lugar(primeiro); if (primeiro) for (let i = 0; i < 60 && !limpo(x, z, 1.4); i++) { x = Math.cos(i * 2.4) * i * .3; z = (this.criou ? 34 : -26) + Math.sin(i * 2.4) * i * .3; } const R = this.rival, tx = primeiro || R.dead ? 0 : R.pos.x, tz = primeiro || R.dead ? 0 : R.pos.z; this.vida++; this.morto = 0; this.salvo = this.etapa === 'conta' ? Infinity : PROTEGE; this.ferido = -99; this.renasce(x, groundAt(x, z, 60).h, z, Math.atan2(x - tx, z - tz)); if (!primeiro) this.refaz(); }
  // ---------- o que chega do outro PC ----------
  ouve(m) {
    const P = this.g.player, R = this.rival;
    if (m.t === 'oi') { if (m.mapa !== mapa()) { this.rede.fecha(); this.caiu('Your maps are different. Update both games'); } else { this.dele = limpaNome(m.nome) || 'Rival'; this.chegou = true; if (this.criou) this.rede.manda({ t: 'l', ...this.regras }); this.mudou(); } }
    else if (m.t === 'l' && !this.criou) { this.regras = limpaRegras(m); this.mudou(); }
    else if (m.t === 'k' && this.criou) { this.aceito = !!m.v; if (this.etapa === 'sala') { if (m.v) this.g.audio.full(); this.mudou(); } }
    else if (m.t === 's' && !this.criou && this.chegou) { this.regras = limpaRegras(m); this.comecou(); }
    else if (m.t === 'f' && !this.criou && this.etapa === 'jogo') { this.eu = num(m.b, 999) | 0; this.ele = num(m.a, 999) | 0; this.encerra(m.p === 'm' ? 'm' : 'k'); }
    else if (m.t === 'p') this.rede.manda({ t: 'r', k: num(m.k, 1e9) }); else if (m.t === 'r') this.ping = Math.max(0, Math.round((agora() - this.t0 - num(m.k, 1e9)) * 1000));
    else if (this.etapa === 'sala' || !this.etapa) return; // o que segue só faz sentido no mapa
    else if (m.t === 'x' && Array.isArray(m.l)) { if (this.fila.length < 120) this.fila.push({ t: num(m.q), k: clamp(m.k | 0, 0, WEAPONS.length - 1), b: !!m.b, l: m.l.slice(0, 16).map(l => vet(l, 260)) }); }
    else if (m.t === 'd') { if (P.dead || this.salvo > 0 || m.v !== this.vida || this.etapa !== 'jogo') return; const n = clamp(num(m.n), 0, 400), i = vet(m.i, 40); P.vel.add(i); if (i.y > 2) { P.grounded = false; P.coyote = 0; } if (n) { this.ferido = agora(); this.golpe = clamp(m.k | 0, 0, 6); P.hp -= n; const d = vet(m.d, 1); this.feriu(n, d); if (P.hp <= 0) this.morre(d); } }
    else if (m.t === 'm') { if (this.etapa === 'jogo') { this.mortesEle++; this.matou(!!m.r, clamp(m.k | 0, 0, 6), false); if (m.r) { this.eu++; this.aviso(`Splashed ${this.dele}!`); this.g.audio.chime([784, 1047, 1318]); } } R.fotos.length = 0; R.fim = R.vida; if (!R.dead) { R.dead = true; this.estilhaca(R, vet(m.d, 1)); } this.g.enemies = this.g.enemies.filter(e => e !== R); }
    else if (m.t === 'n') this.refaz();
    else if (m.t === 'b') this.estoura(vet(m.p, 400));
    else if (m.t === 'q') { const t = this.g.fx.tanks[m.i | 0]; if (t?.alive) { this.eco = true; t.smash(); this.eco = false; } }
    if (m.t === 'm') this.confere();
  }
  // ---------- o que sai daqui ----------
  get hora() { return agora() - this.t0; }
  atirou(k, vs, bomba = false) { if (!this.on) return; this.salvo = 0; /* quem atira perde a proteção */ this.rede.manda({ t: 'x', q: this.hora, k, b: bomba ? 1 : 0, l: vs.map(r3) }); }
  explodiu(p) { this.bombou = true; if (this.on) this.rede.manda({ t: 'b', p: r3(p) }); }
  tanque(t) { if (this.on && !this.eco) this.rede.manda({ t: 'q', i: this.g.fx.tanks.indexOf(t) }); }
  morri(dir) { this.morto = VOLTA; const dele = agora() - this.ferido < 5, vale = this.etapa === 'jogo'; this.algoz = dele ? this.dele : ''; this.rede.manda({ t: 'm', r: dele ? 1 : 0, k: this.golpe, d: r3(dir) }); if (vale) { this.mortesEu++; if (dele) this.ele++; this.matou(dele, this.golpe, true); this.confere(); } } // afogar-se sem ter sido atingido há pouco não dá ponto a ninguém
  // tudo que empurra o rival nesta tela (escopeta, bomba, tanque) vira um empurrão no PC dele
  antes() { if (this.on) (this.v0 ||= V()).copy(this.rival.vel); }
  depois() { if (!this.on) return; const R = this.rival, L = R.levou; L.imp.add(R.vel).sub(this.v0); R.vel.copy(this.v0); if (R.dead) { L.n = 0; L.imp.set(0, 0, 0); } else if (L.n || L.imp.lengthSq() > .01) { if (!R.salvo) this.rede.manda({ t: 'd', v: R.vida, n: Math.round(L.n * 100) / 100, k: this.bombou ? 6 : this.g.player.arm, d: r3(L.dir), i: r3(L.imp) }); L.n = 0; L.imp.set(0, 0, 0); } this.bombou = false; }
  update(dt, jato) {
    const g = this.g, P = g.player, R = this.rival; if (this.salvo > 0) this.salvo -= dt;
    R.anda(dt); if (!P.dead && P.soak < .5 /* afundando, a vida não volta */ && agora() - this.ferido > CALMA && P.hp < P.k.vida) P.hp = Math.min(P.k.vida, P.hp + CURA_S * dt); if (!R.dead && !g.enemies.includes(R)) g.enemies.push(R);
    // tiros do rival: saem do cano dele quando a tela chega àquele instante
    const t = R.relogio; while (this.fila.length && this.fila[0].t <= t) { const x = this.fila.shift(); if (R.dead) continue; const w = WEAPONS[x.k], m = R.rig.muzzle; for (const v of x.l) this.dispara(x.b ? { p: m.clone(), v, t: 3, r: .42, bomb: true, foe: true, eco: true, c: COR } : { k: x.k, o: m.clone(), grav: w.grav, p: m.clone(), v, t: w.vida, r: w.r, dmg: 0, c: COR, foe: true, eco: true }); if (!w.jato || x.b) { R.rig.kick = Math.min(1.8, .75 + w.rec * .25); if (w.bomba && !x.b) R.rig.gun.pump = 1; this.som(m, u => x.b ? u.jump(2) : u.fire(x.k), 95); g.fx.splash(m, 3, 1.6, .03, a2.copy(x.l[0] || a2).normalize()); } }
    if ((this.envio -= dt) > 0) return; this.envio = Math.max(-TAXA, this.envio) + TAXA; const S = this.pacote, w = P.wall, J = jato || a1.set(0, 0, 0);
    const F = (P.grounded ? BIT.chao : 0) | (P.sliding ? BIT.desliza : 0) | (P.onWater ? BIT.mar : 0) | (P.dashT > 0 ? BIT.dash : 0) | (this.pronto || P.fireCd > -.5 ? BIT.pronto : 0) | (P.hand > 0 ? BIT.destro : 0) | (P.dead ? BIT.morto : 0) | (this.salvo > 0 ? BIT.salvo : 0) | (jato ? BIT.jato : 0) | (w ? BIT.parede : 0);
    S.set([this.hora, this.vida, P.pos.x, P.pos.y, P.pos.z, P.vel.x, P.vel.y, P.vel.z, P.yaw, P.pitch, P.depth, F, P.arm, w?.nx || 0, w?.nz || 0, P.water, J.x, J.y, J.z]); this.rede.estado(S);
  }
}
