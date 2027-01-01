/* Bots do Versus, para jogar sem ninguém na sala. Cada um é um jogador de verdade rodando neste PC: o mesmo corpo, as mesmas armas e a mesma água (Player, sem
   som nem desenho próprios). O que ele faz chega ao Rival da tela pelos mesmos pacotes que viriam da rede, então o resto do jogo não sabe a diferença. */
import * as THREE from 'three';
import { Player } from './player.js'; import { WEAPONS, makeGun } from './weapons.js'; import { EQUIPA, LETAIS, limpaLoadout } from './loadout.js';
import { heightAt, groundAt, solidAt, emArena } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, RR = (a, b) => a + Math.random() * (b - a), um = L => L[Math.random() * L.length | 0], volta = a => Math.atan2(Math.sin(a), Math.cos(a)), agora = () => performance.now() / 1000;
const nada = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : nada, apply: () => nada }); // responde a tudo e não faz nada: os sons e os efeitos de quem não está nesta tela
export const NOMES_BOT = ['Bubbles', 'Pebble', 'Breeze', 'Drift', 'Sprout'];
/* Dificuldade. erro: da mira, em radianos; reage: segundos até o primeiro tiro; vira: radianos por segundo; agil: com que frequência pula, desliza, dá impulso e
   foge de granada; pausa: segundos entre rajadas; granada: vontade de usar o equipamento, por segundo; troca: chance de sacar a outra arma em vez de recarregar. */
export const NIVEIS = [
  { nome: 'Easy', erro: .1, reage: .9, vira: 4, agil: .1, pausa: .8, granada: .05, troca: .35 }, { nome: 'Normal', erro: .058, reage: .5, vira: 7, agil: .35, pausa: .4, granada: .14, troca: .7 },
  { nome: 'Hard', erro: .032, reage: .28, vira: 11, agil: .65, pausa: .15, granada: .3, troca: 1 }, { nome: 'Expert', erro: .016, reage: .16, vira: 16, agil: .9, pausa: 0, granada: .45, troca: 1 },
];
/* Loadouts de cada nível, no formato dos seus e com as mesmas regras (limpaLoadout corta o que não couber): arma, peças, secundária, peças, letal, tático, perks.
   Easy leva armas puras e no máximo uma granada; daí em diante entram peças, tático e perks, até combinações completas no Expert. */
const ld = (a, pa, b, pb, letal, tatico, perks) => limpaLoadout({ a, pa: pa.split(' '), b, pb: pb.split(' '), letal, tatico, perks: perks.split(' ') });
export const LOADOUTS = [
  [ld('Tide', '', 'Droplet', '', 'frag', '', ''), ld('Current', '', 'Droplet', '', '', '', ''), ld('Brook', '', 'Squirt', '', 'bolha', '', ''), ld('Hydro', '', 'Droplet', '', '', '', ''), ld('Torrent', '', 'Squirt', '', 'frag', '', ''), ld('Crystal', '', 'Droplet', '', '', '', '')],
  [ld('Current', 'dot', 'Droplet', '', 'frag', 'clarao', 'destreza foco'), ld('Drizzle', 'holo', 'Squirt', '', 'semtex', '', 'maratona correndo'), ld('Pulse', 'grip', 'Droplet', '', 'frag', 'atordoa', 'firme'), ld('Surge', '', 'Droplet', 'dot', 'bolha', '', 'carrega ancora'), ld('Monsoon', 'grip', 'Geyser', '', 'frag', '', 'carrega colete'), ld('Heron', 'acog', 'Droplet', '', '', 'sensor', 'rapido')],
  [ld('Rapids', 'holo grip', 'Geyser', 'dot', 'semtex', 'clarao', 'destreza rapido firme sereno'), ld('Brook', 'dot ext', 'Marlin', '', 'faca', 'atordoa', 'agil maratona silencio correndo'), ld('Surge', 'ext', 'Reef', '', 'bolha', 'nevoa', 'carrega colete ancora destreza correndo'), ld('Torrent', 'holo grip', 'Typhoon', '', 'mina', 'trofeu', 'carrega cheio icu recon'), ld('Crystal', 'acog grip', 'Geyser', 'dot', 'frag', 'sensor', 'firme rapido longe foco'), ld('Coral', '', 'Droplet', 'dot ext', 'mina', 'clarao', 'rapido incognito coldre oculto')],
  [ld('Current', 'acog brake', 'Geyser', 'holo', 'semtex', 'clarao', 'firme destreza rapido sereno'), ld('Drizzle', 'holo ext', 'Marlin', '', 'faca', 'atordoa', 'agil silencio destreza correndo'), ld('Abyss', 'ext', 'Brook', 'dot', 'mina', 'sensor', 'dupla rapido coldre oculto'), ld('Hydro', 'dot ext', 'Reef', '', 'semtex', 'clarao', 'agil colete ancora correndo'), ld('Monsoon', 'holo grip', 'Typhoon', '', 'frag', 'trofeu', 'sequencia carrega colete foco'), ld('Heron', 'acog grip', 'Drizzle', 'holo', 'frag', 'nevoa', 'dupla firme rapido carrega')],
];
const LONGE = [10, 9, 16, 18, 24, 6, 30, 1.2]; const pref = w => w.foguete ? 18 : LONGE[w.classe], serve = (w, l) => Math.abs(Math.log(l / pref(w))); // distância que cada classe de arma prefere, na ordem de CLASSES

class Corpo extends Player { modelo() { return this.g.molde ||= makeGun(0); } } // a arma que se vê é a do Rival

export class Bot {
  // d: o Duelo; j: a ficha dele na sala
  constructor(d, j, nivel) {
    this.d = d; this.j = j; this.nivel = nivel; this.N = NIVEIS[nivel]; const g = { audio: nada, fx: nada, versus: true, drown: n => this.leva({ n, k: 0, d: [0, 0, 0], i: [0, 0, 0] }, null) };
    const P = this.P = new Corpo(new THREE.Group(), g); P.rig.update = () => {}; this.vida = 0; this.olho = V(); this.mira = V(); this.visto = V(); this.passoV = V(); this.q = V(); this.dir = V(); this.I = {}; P.dead = true; this.morto = 0; this.salvo = Infinity; this.ferido = -99; this.pacote = new Float32Array(20);
  }
  get R() { return this.j.rival; }
  // um dos loadouts do nível dele; como um jogador, de vez em quando troca ao renascer
  equipa() { if (this.P.ld && Math.random() < .6) return; const L = LOADOUTS[this.nivel].filter(l => l !== this.P.ld), usados = this.d.outros.map(j => j.bot?.P.ld), V = L.filter(l => !usados.includes(l)); this.P.leva(um(V.length ? V : L)); }
  // o que os perks fazem quando ele quebra alguém
  quebrou() { const P = this.P; if (P.dead) return; P.serie++; if (P.perk('anonimo')) P.hp = Math.min(P.k.vida, P.hp + 40); if (P.perk('coleta')) { P.water = Math.min(100, P.water + 40); for (const v in P.cargas) P.cargas[v] = Math.min(P.maxCarga(v), P.cargas[v] + 1); } }
  get forca() { const P = this.P; return P.k.dano * (P.perk('sequencia') ? 1 + .1 * Math.min(4, P.serie) : 1); }
  nasce(x, z, salvo) {
    const P = this.P; this.equipa(); P.reset(); P.rig.swap = 0; P.pos.set(x, groundAt(x, z, emArena() ? heightAt(x, z) + 1 : 60).h, z); P.yaw = Math.atan2(x, z); P.pitch = 0; P.dead = false; this.vida++; this.salvo = salvo; this.ferido = -99; this.golpe = null;
    Object.assign(this, { alvo: null, desde: 0, memoria: 0, olha: RR(0, .2), pensa: 0, rota: null, destino: null, lado: um([-1, 1]), ladoT: 0, parado: 0, rajada: 0, cego: 0, ex: 0, ey: 0, erroT: 0, acao: 1, preso: V().copy(P.pos), presoT: 0, segura: 0, desliza: 0, aperta: false, trocaT: 0, usaT: RR(1, 3), corte: null, escuta: 5, foge: null, jorro: 0 });
  }
  // dano: de um tiro seu, de outro bot ou do mar
  leva(m, de) {
    const P = this.P; if (P.dead || this.salvo > 0 || this.d.etapa !== 'jogo' || (m.v !== undefined && m.v !== this.vida)) return; const q = P.k.empurra, n = ((m.n || 0) + (m.e && P.erguido ? P.bloqueia(m.e) : 0)) * (P.perk('colete') && this.d.explosivo(m.k) ? .55 : 1); P.vel.x += m.i[0] * q; P.vel.y += m.i[1] * q; P.vel.z += m.i[2] * q; if (m.i[1] * q > 2) P.grounded = false; if (!n) return;
    P.hp -= n; if (de) { this.ferido = agora(); this.golpe = { de: de.id, k: m.k }; if (!this.alvo) { const c = this.d.corpo(de); this.sabe(c.pos, 3); } }
    if (P.hp <= 0) { const G = agora() - this.ferido < 5 ? this.golpe : null; P.dead = true; this.morto = 3; this.manda(); this.d.ouve(this.j.id, { t: 'm', q: G ? G.de : -1, k: G?.k || 0, d: m.d }); }
  }
  // clarão ou concussão por perto
  sente(tipo, p, raio) { const P = this.P; if (P.dead) return; const d = p.distanceTo(P.pos), k = P.perk('sereno') ? .4 : 1; if (tipo === 'clarao' && d < 24 && this.ve(p)) { this.cego = Math.max(this.cego, 3 * k * (1 - d / 24 * .6)); this.alvo = null; } else if (tipo === 'atordoa' && d < raio) { P.tonto = Math.max(P.tonto, k * (1.6 + 3 * (1 - d / raio))); this.ex = RR(-.4, .4); this.erroT = .8; } }
  ouve(p) { if (this.P.dead || this.alvo || this.memoria > 0 || p.distanceTo(this.P.pos) > 34) return; this.sabe(p); }
  // alguém está por ali: vai ver
  sabe(p, s = 4) { if (this.alvo) return; this.visto.copy(p); this.memoria = s; this.rota = null; }
  ve(p, alto = .25) {
    const P = this.P, a = this.olho.copy(P.pos).setY(P.pos.y + 1.55), b = this.q.copy(p).setY(p.y + alto), l = a.distanceTo(b), n = Math.ceil(l / .45); for (let k = 1; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n, z = a.z + (b.z - a.z) * k / n; if (solidAt(x, y, z)) return false; } return !this.d.enevoado(a, b);
  }
  // quem ele enxerga: o mais perto, à frente ou bem próximo
  procura() {
    const P = this.P; let m = null, mn = 75; for (const j of this.d.gente.values()) { if (j === this.j || this.d.aliados(j, this.j)) continue; const c = this.d.corpo(j); if (c.morto) continue; let l = c.pos.distanceTo(P.pos); if (j === this.alvo) l *= .7; /* não troca de alvo à toa */ if (l >= mn) continue; const a = Math.abs(volta(Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z) - P.yaw)); if (j !== this.alvo && a > 1.15 && l > (c.P?.perk('silencio') ? 2.5 : P.perk('ouvido') ? 14 : 7)) continue; /* pelas costas, só ouvindo os passos */ if (l > 32 && j !== this.alvo && c.P?.perk('incognito')) continue; if (this.ve(c.pos, 1.2) || this.ve(c.pos, 1.7)) { m = j; mn = l; } } return m;
  }
  vai(q) { this.destino = (this.destino || V()).copy(q); this.rota = this.d.rota.acha(this.P.pos, q); this.pensa = RR(.9, 1.5); }
  // próximo ponto do caminho: o mais distante da lista que dá para alcançar em linha reta
  passo() {
    const L = this.rota, T = this.d.rota, p = this.P.pos; if (!L) return null; while (L.length && Math.hypot(T.x[L[0]] - p.x, T.z[L[0]] - p.z) < .55 && Math.abs(T.h[L[0]] - p.y) < .9) L.shift(); if (!L.length) { this.rota = null; return null; }
    if (this.P.grounded) for (let k = Math.min(6, L.length - 1); k > 0; k--) if (T.reto(p, L[k])) { L.splice(0, k); break; } return T.ponto(L[0], this.passoV);
  }
  tick(dt) {
    const P = this.P, d = this.d, N = this.N, I = Object.assign(this.I, { x: 0, y: 0, mx: 0, my: 0, jump: false, jumpHeld: false, dash: false, slide: false, fire: false, ads: false, reload: false }); dt = Math.min(dt, .1);
    if (P.dead) { if (d.etapa === 'jogo' && (this.morto -= dt) <= 0) { const [x, z] = d.lugar(this.j); this.nasce(x, z, 1.5); } this.manda(); return; } if (this.salvo > 0) this.salvo -= dt;
    if (d.etapa === 'jogo') this.joga(dt, I); P.update(dt, I); P.cam.mira = clamp((P.cam.mira || 0) + (I.ads && !P.rec ? dt / P.w.tMira : -dt / .13), 0, 1); if (d.etapa === 'jogo') this.atira(dt, I);
    if (P.soak < .5 && agora() - this.ferido > 5 * (P.perk('icu') ? .5 : 1) && P.hp < P.k.vida) P.hp = Math.min(P.k.vida, P.hp + 30 * dt); if (!P.dead) this.manda();
  }
  // qual das duas armas usar agora
  escolhe(l) {
    const P = this.P, [a, b] = P.lista; if (b === undefined || this.trocaT > 0 || P.burst || P.fireCd > .1) return; const A = P.fichas[a], B = P.fichas[b], vai = i => { P.pick(i); this.trocaT = 1.1; };
    if (P.arm === a) {
      if (!l) return; const seca = !P.pente[a] || (P.rec && (P.rec.d === Infinity ? P.pente[a] < 2 : P.rec.d - P.rec.t > .6)), quer = seca && Math.random() < this.N.troca; if (seca && !quer) this.trocaT = .8;
      if (B.golpe ? l < (B.escudo ? 9 : 5) && (quer || (B.escudo ? P.hp < 45 : l < 3)) : P.pente[b] && (B.foguete ? l > 8 && l < 32 && (quer || Math.random() < this.N.granada * .15) : quer ? l < 30 : B.classe && serve(B, l) + .5 < serve(A, l))) vai(b);
    } else if (!l ? this.memoria < 2 : B.golpe ? l > (B.escudo ? 13 : 7) : !P.pente[b] || (B.foguete ? l < 6 : P.pente[a] && serve(A, l) + .5 < serve(B, l))) vai(a);
  }
  // equipamento: granada em quem está à vista ou acabou de se esconder, mina e sensor pelo caminho, névoa para fugir
  usa(dt, c) {
    const P = this.P, l = this.visto.distanceTo(P.pos); if ((this.usaT -= dt) > 0 || P.bombCd > 0 || P.burst || this.salvo > 0) return; this.usaT = .5; const alvo = c || this.memoria > 1.5;
    for (const v of ['letal', 'tatico']) {
      const t = P.equip[v], F = EQUIPA[t]; if (!t || !P.cargas[v] || P.water < P.custoDe(v) + 10) continue; const solta = F.sente || t === 'sensor' || t === 'trofeu', pode = solta ? !c && P.grounded : t === 'nevoa' ? c && P.hp < 50 : t === 'faca' ? c && l < 20 : alvo && l > 7 && l < 25;
      if (pode && Math.random() < this.N.granada * (solta ? .4 : t === 'nevoa' ? 2 : 1) * .5 * (c ? 1 : 1.6) && this.lanca(v, t, F, c, solta || t === 'nevoa')) { this.usaT = RR(2, 4); return; }
    }
  }
  lanca(v, t, F, c, perto) {
    const P = this.P, o = V(P.pos.x, P.pos.y + 1.5, P.pos.z), s = F.vel || 30, g = t === 'faca' ? 5 : 16, d = V(), q = V(); // o mesmo peso de Granadas.anda()
    if (perto) d.set(-Math.sin(P.yaw), -.5, -Math.cos(P.yaw)).normalize().multiplyScalar(s);
    else {
      q.copy(this.visto); if (c) q.addScaledVector(c.vel, Math.min(.5, this.visto.distanceTo(P.pos) / s)); if (t === 'faca') q.y += 1.1; const e = this.N.erro * 1.4, x = q.x - o.x, z = q.z - o.z, h = Math.hypot(x, z), y = q.y - o.y; let a, f = s;
      if (c) { const k = s ** 4 - g * (g * h * h + 2 * y * s * s); if (k < 0) return false; a = Math.atan((s * s - Math.sqrt(k)) / (g * h)); } else { a = .87; const k = h * Math.tan(a) - y; f = Math.sqrt(g * h * h / (2 * Math.cos(a) ** 2 * Math.max(.5, k))); if (f > s) return false; } // escondido: por cima da cobertura
      const w = Math.atan2(x, z) + RR(-e, e); a += RR(-e, e); d.set(Math.sin(w) * Math.cos(a), Math.sin(a), Math.cos(w) * Math.cos(a)).multiplyScalar(f);
    }
    P.cargas[v]--; P.water -= P.custoDe(v); P.bombCd = .7 * P.k.troca; P.fireCd = Math.max(P.fireCd, .4); P.regen = 2; P.wet = .75; this.salvo = 0; this.d.lancou(this, t, o.addScaledVector(q.copy(d).normalize(), .5), d); return true;
  }
  // faca e escudo: o golpe pega um instante depois de começar, em quem está à frente e ao alcance
  corta(dt) {
    const C = this.corte, P = this.P; if (!C || (C.t -= dt) > 0) return; this.corte = null; if (P.w.nome !== C.w.nome) return; const w = C.w;
    for (const { j, e, c } of this.d.alvosDe(this)) { const n = V(c.pos.x - P.pos.x, 0, c.pos.z - P.pos.z), l = n.length(); if (l > w.golpe.alc + .4 || Math.abs(c.pos.y - P.pos.y) > 2 || !this.ve(c.pos, 1.1)) continue; n.divideScalar(l || 1); if (-Math.sin(P.yaw) * n.x - Math.cos(P.yaw) * n.z < .55) continue; this.d.fere(this.j, j, w.dmg * this.forca, P.arm, n, n.clone().multiplyScalar(w.kb || 0).setY((w.kb || 0) * .35), e.tampa(n)); this.d.g.fx.splash(V(c.pos.x, c.pos.y + 1.1, c.pos.z), 14, 4, .05); }
  }
  joga(dt, I) {
    const P = this.P, d = this.d, N = this.N, p = P.pos; this.cego -= dt; this.memoria -= dt; this.pensa -= dt; this.ladoT -= dt; this.acao -= dt; this.trocaT -= dt;
    if (P.perk('escuta') && (this.escuta -= dt) < 0) { this.escuta = 10; const L = d.alvosDe(this).filter(x => !x.c.P?.perk('semsinal')).sort((a, b) => a.c.pos.distanceTo(p) - b.c.pos.distanceTo(p)); if (L[0]) this.sabe(L[0].c.pos); }
    if ((this.olha -= dt) < 0) { this.olha = RR(.12, .2); const a = this.cego > 0 ? null : this.procura(); if (a !== this.alvo) { this.alvo = a; this.desde = 0; if (a) { this.erroT = 0; this.rota = null; } } this.escolhe(a && d.corpo(a).pos.distanceTo(p)); const q = Math.random() < N.agil && d.perigo(this.j, p); this.foge = q ? V().copy(p).sub(q).setY(0) : null; }
    const a = this.alvo, c = a && d.corpo(a); let wx = 0, wz = 0, yaw = P.yaw, pitch = 0;
    if (c && !c.morto) {
      this.desde += dt; this.visto.copy(c.pos); this.memoria = 4; const w = P.w, l = Math.max(.5, c.pos.distanceTo(p)), longe = pref(w), t = w.vel ? l / w.vel : 0;
      // erro da mira: muda aos poucos e diminui enquanto ele mantém o alvo; alvo rápido é mais difícil
      if ((this.erroT -= dt) < 0) { this.erroT = RR(.25, .55); const k = N.erro * (.45 + .9 * Math.exp(-this.desde * .9)) * (1 + Math.hypot(c.vel.x, c.vel.z) * .05) * (P.grounded ? 1 : 1.4); this.ex = RR(-1, 1) * k; this.ey = RR(-.7, .5) * k; }
      const m = this.mira.copy(c.pos).addScaledVector(c.vel, t * .85); m.y += c.vel.y * t * -.85 + (w.foguete ? .3 : 1.15) /* foguete: no pé */ + (w.grav || 0) * t * t / 2; const x = m.x - p.x, z = m.z - p.z, y = m.y - p.y - 1.45; yaw = Math.atan2(-x, -z) + this.ex; pitch = Math.atan2(y, Math.hypot(x, z)) + this.ey;
      if (l > longe * 1.35) { if (this.pensa < 0 || !this.rota) this.vai(c.pos); const q = this.passo(); if (q) { wx = q.x - p.x; wz = q.z - p.z; if (q.y - p.y > .5) this.pula(q, I); } }
      else { const s = this.lado, ux = x / Math.hypot(x, z), uz = z / Math.hypot(x, z), r = l < longe * .45 || (N.agil > .5 && !w.golpe && (P.rec || P.hp < 30)) ? -.8 : l > longe ? .5 : 0; if (this.ladoT < 0) { this.ladoT = RR(.45, 1.3); this.lado = um([-1, 1]); this.parado = Math.random() < .18; } wx = -uz * s + ux * r; wz = ux * s + uz * r; if (this.parado) wx = wz = 0; else if (!this.chao(wx, wz)) { this.lado = -s; this.ladoT = .5; wx = wz = 0; } }
      const err = Math.hypot(volta(yaw - P.yaw) * Math.cos(pitch), pitch - P.pitch); I.ads = l > 9 && !w.golpe; if (this.desde > N.reage && err < .05 + .5 / l && !c.salvo) { if (this.rajada <= -N.pausa) this.rajada = RR(.5, 1.1); this.rajada -= dt; I.fire = (this.rajada > 0 || !N.pausa) && (!w.golpe || l < w.golpe.alc + (w.golpe.bote ? 1.6 : .6)) && (!w.foguete || l > 5); } else this.rajada -= dt;
      if (this.acao < 0) { this.acao = RR(.8, 2); if (Math.random() < N.agil) { const k = Math.random(); if (k < .5) I.jump = true; else if (k < .8 && this.chao(wx * 4, wz * 4)) I.dash = true; else this.desliza = .5; } }
    } else {
      if (this.memoria > 0) { if (this.pensa < 0 || !this.rota) { if (this.visto.distanceTo(p) < 1.6) this.memoria = 0; else this.vai(this.visto); } }
      else if (!this.rota) { // sem ninguém à vista: na maior parte das vezes vai para perto de um rival, senão passeia
        const L = [...d.gente.values()].filter(j => j !== this.j && !d.aliados(j, this.j) && !d.corpo(j).morto), T = d.rota; if (L.length && Math.random() < .65) { const q = d.corpo(um(L)).pos; this.vai(this.mira.set(q.x + RR(-7, 7), q.y, q.z + RR(-7, 7))); } else this.vai(T.ponto(T.sorteia(), this.mira)); }
      const q = this.passo(); if (q) { wx = q.x - p.x; wz = q.z - p.z; yaw = Math.atan2(-wx, -wz); if (q.y - p.y > .5) this.pula(q, I); }
      if (this.memoria > 0) { const x = this.visto.x - p.x, z = this.visto.z - p.z; if (Math.hypot(x, z) > 2) yaw = Math.atan2(-x, -z); } I.reload = !P.rec && P.pente[P.arm] < P.cabe() * .5; if (this.acao < 0) { this.acao = RR(2, 5); if (this.rota?.length > 7 && Math.random() < N.agil) this.desliza = .6; }
    }
    this.usa(dt, c && !c.morto ? c : null); if (this.foge && this.chao(this.foge.x, this.foge.z)) { wx = this.foge.x; wz = this.foge.z; if (P.dashes > 1) I.dash = true; }
    if ((this.desliza -= dt) > 0) I.slide = true; if (P.soak > .35 && P.onWater && !this.rota) this.vai(d.rota.ponto(d.rota.sorteia(), this.mira)); // ficou no mar: sai
    // vira com velocidade limitada, freando perto do alvo
    const k = 1 - Math.exp(-N.vira * 1.6 * dt), gira = (e, m) => clamp(e * k, -m * dt, m * dt); I.mx = -gira(volta(yaw - P.yaw), N.vira); I.my = -gira(clamp(pitch, -1.2, 1.2) - P.pitch, N.vira * .7);
    const l = Math.hypot(wx, wz); if (l > .05) { wx /= Math.max(l, 1e-3); wz /= Math.max(l, 1e-3); const s = Math.sin(P.yaw), C = Math.cos(P.yaw); I.x = C * wx - s * wz; I.y = s * wx + C * wz; }
    if ((this.segura -= dt) > 0) I.jumpHeld = true; if (I.jump) { I.jumpHeld = true; this.segura = .45; }
    // preso numa quina: pula e pensa de novo
    if (l > .05 && (this.presoT += dt) > .8) { if (this.preso.distanceTo(p) < .7) { I.jump = true; this.segura = .4; this.rota = null; this.pensa = 0; this.lado = -this.lado; if (!c) this.memoria = 0; } this.preso.copy(p); this.presoT = 0; }
  }
  pula(q, I) { const P = this.P; if (P.grounded && Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < 1.9) I.jump = true; }
  // há chão firme, no mesmo andar, um passo adiante?
  chao(x, z) { const p = this.P.pos, X = p.x + x * 1.3, Z = p.z + z * 1.3, g = groundAt(X, Z, p.y + .3); return !g.water && Math.abs(g.h - p.y) < 1 && this.d.rota.livre(X, g.h, Z); }
  // a mesma cadência, rajada, abertura e recarga de shoot(), em main.js, sem a câmera
  atira(dt, I) {
    const P = this.P, w = P.w; P.fireCd -= dt; P.bombCd -= dt; this.jorro -= dt; P.rig.swap = Math.max(0, P.rig.swap - 5 * dt); this.corta(dt); if (!I.fire) this.aperta = false; if ((!I.fire && !P.burst) || P.dead) return; if (P.rec) { if (w.cartucho && P.pente[P.arm] && I.fire) P.paraRecarga(); P.burst = 0; return; }
    if (w.golpe) { if (I.fire && P.fireCd <= 0) { P.fireCd = w.cd; this.salvo = 0; this.corte = { t: w.golpe.t[0] + .05, w }; const s = w.golpe.bote ? 13 : w.golpe.passo || 0; P.vel.x -= Math.sin(P.yaw) * s; P.vel.z -= Math.cos(P.yaw) * s; this.d.solta(this.R, P.arm, [], w, this); } return; }
    if (P.fireCd > 0 || (w.semi && this.aperta && !P.burst)) { if (P.fireCd <= 0) { this.aperta = false; P.fireCd = RR(.04, .16); } return; } if (!P.pente[P.arm]) { P.burst = 0; P.recarrega(); return; } this.aperta = true;
    if (w.rj) { P.burst = (P.burst || w.rj) - 1; P.fireCd = P.burst ? .055 : w.cd - .11; } else P.fireCd = w.cd; if (!--P.pente[P.arm]) P.burst = 0; P.regen = 2; P.wet = w.cd + .15; this.salvo = 0;
    const R = this.R, m = R.rig.muzzle, cp = Math.cos(P.pitch), f = this.dir.set(-Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp), l = this.alvo ? Math.max(3, this.d.corpo(this.alvo).pos.distanceTo(P.pos)) : 20, dir = V(P.pos.x, P.pos.y + 1.45, P.pos.z).addScaledVector(f, l).sub(m).normalize(); if (dir.dot(f) < .6) dir.copy(f);
    const esp = w.esp[1] + (w.esp[0] - w.esp[1]) * P.cam.mira, tiros = []; for (let i = 0; i < (w.n || 1); i++) { const q = Math.sqrt(Math.random()) * esp, a = Math.random() * 6.283, v = dir.clone(); v.x += Math.cos(a) * q * Math.cos(P.yaw); v.z -= Math.cos(a) * q * Math.sin(P.yaw); v.y += Math.sin(a) * q; tiros.push(v.normalize().multiplyScalar(w.vel * (w.n ? .85 + Math.random() * .3 : 1))); }
    P.pitch += .004 * Math.min(w.rec, 4); this.ey += RR(0, .002) * w.rec; if (w.jato) { this.jorro = .12; (this.jd ||= V()).copy(dir); } this.d.solta(R, P.arm, tiros, w, this);
  }
  manda() { this.R.chega(this.d.estado(this.P, this.vida, this.salvo, this.jorro > 0 && !this.P.dead ? this.jd : null, agora(), this.pacote.slice())); }
}
