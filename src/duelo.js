/* Versus, de 2 a 6 jogadores: free for all ou dois times (team deathmatch). No jogo em times os aliados ficam fora da lista de inimigos, então nada seu os acerta. Cada PC manda no próprio boneco: a posição, a vida e a morte são decididas em casa e contadas aos outros.
   Quem atira decide se acertou, pelo que vê na própria tela; quem leva o tiro desconta a vida. Assim a mira não precisa adiantar o atraso
   da internet, e a conta fica igual para todos. Os rivais entram na lista de inimigos e usam os mesmos tiros, bombas e tanques das hordas. */
import * as THREE from 'three';
import { Rig, contorno } from './rig.js'; import { CORES, LIVRE, PADRAO, paletaDe, despe, gelDe, limpaVisual, mexe, sorteiaVisual, veste } from './visual.js';
import { crackMaterial } from './glass.js';
import { Enemy, limpo } from './enemies.js';
import { WEAPONS, makeGun, updateGun } from './weapons.js'; import { arma as comPecas, deBits, paraBits } from './attach.js';
import { LETAIS, bitsDe, temBit } from './loadout.js'; import { colliders, emArena, groundAt, heightAt, solidAt } from './world.js'; import { ARENAS, NA_LISTA } from './arena.js';
import { Bot, LOADOUTS, NIVEIS, NOMES_BOT } from './bot.js'; import { rotaDe } from './rota.js'; import { Malha, VAGAS } from './malha.js'; import { Sala } from './sala.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, a1 = V(), a2 = V(), agora = () => performance.now() / 1000, giro = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const CONTA = 3, VOLTA = 3, PROTEGE = 1.5, CALMA = 5, CURA_S = 30; // segundos de contagem antes da partida; até renascer; de proteção ao nascer; sem levar dano até a vida voltar; vida por segundo
const BOMBA = WEAPONS.length, LETAL = Object.keys(LETAIS), FIMK = BOMBA + LETAL.length - 1, FACA = BOMBA + LETAL.indexOf('faca'); // na lista de kills, depois da última arma vêm os letais
const TAXA = 1 / 40, CAMPOS = 20, PRACA = 30, BIT = { chao: 1, desliza: 2, mar: 4, dash: 8, pronto: 16, destro: 32, morto: 64, salvo: 128, jato: 256, parede: 512, recarga: 1024 };
const num = (v, m = 1e4) => Number.isFinite(v) ? clamp(v, -m, m) : 0, vet = (l, m) => Array.isArray(l) ? V(num(l[0], m), num(l[1], m), num(l[2], m)) : V(), r3 = v => [v.x, v.y, v.z].map(k => Math.round(k * 1000) / 1000);
export const limpaNome = s => String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Z}:]+/gu, ' ').trim().slice(0, 14).trim();
// regras que o líder escolhe: em times (1) ou todos contra todos (0); kills para vencer, somadas no time; e minutos de partida (0: sem limite)
export const TIMES = [0, 1], /* a cor de cada time, em CORES */ MODOS = ['Free for All', 'Team Deathmatch'], REGRAS = { k: [5, 10, 20, 30], m: [5, 10, 15, 0] }, limpaRegras = r => ({ mp: NA_LISTA.includes(r?.mp) ? r.mp : NA_LISTA.at(-1), eq: r?.eq === 1 ? 1 : 0, k: REGRAS.k.includes(r?.k) ? r.k : 10, m: REGRAS.m.includes(r?.m) ? r.m : 10 });
export const SKILL = [...NIVEIS.map(n => n.nome), 'Mixed'], /* Mixed: cada bot de um nível */ limpaBots = b => ({ bn: Number.isInteger(b?.bn) ? clamp(b.bn, 0, VAGAS - 1) : 0, bf: Number.isInteger(b?.bf) && b.bf >= 0 && b.bf < SKILL.length ? b.bf : 1 }); // bn: quantos bots; bf: a habilidade deles
const BOT = 50; // os bots são os jogadores de número 50 em diante
const corCerta = (c, id) => Number.isInteger(c) && (CORES[c] || (c >= LIVRE && c < LIVRE * 2)) ? c : id;
const PERTO = 14, LONGE = 38; // metros: até onde o contorno do rival aparece inteiro; onde ele some de vez
const TANQUES = 25; // segundos entre uma volta e outra dos tanques quebrados, na mesma hora para todos
const ADEUS = 1.8, FIM = 9; // depois do último ponto: segundos ainda no mapa; segundos até voltar à sala
let digital; const mapa = () => digital ??= colliders.reduce((s, c) => (s * 31 + Math.round(c.x * 10) * 7 + Math.round(c.z * 10) * 13 + Math.round((c.r || 0) * 10)) % 1e9, colliders.length); // os dois precisam ter o mesmo cenário

class Rival {
  constructor(d, j) {
    const g = this.g = d.g; this.d = d; this.j = j; this.cor = paletaDe(j.cor); this.fila = []; this.type = 'rival'; this.T = { nome: 'Rival', pts: 0 }; this.s = 1; this.pos = V(0, -99, 0); this.vel = V(); this.yaw = this.pitch = 0; this.dead = true; this.stun = 0; this.grounded = true; this.vida = -1; this.fotos = []; this.base = Infinity; this.jit = 0; this.espera = .08; this.arm = 2; this.agua = 100; this.baixa = this.bits = 0; this.jato = null; this.guns = {}; this.f = 0;
    this.gel = gelDe(j.cor); this.rig = new Rig(g.scene, { mat: () => this.gel, gun: this.guns['2/0'] = makeGun(2) }); this.rig.root.visible = false; this.linha = contorno(this.rig, this.cor.linha); this.bolha = d.bolha(); g.scene.add(this.bolha); this.levou = { n: 0, esc: 0, dir: V(), imp: V() }; this.rig.mexe = mexe; this.veste();
  }
  veste() { const { cor, visual } = this.j; this.cor = paletaDe(cor); this.gel = gelDe(cor); for (const m of Object.values(this.rig.parts)) m.material = this.gel; this.linha.m.uniforms.cor.value.set(this.cor.linha); veste(this.rig, visual, cor); }
  hitTest(p, r) { return this.salvo ? null : this.noEscudo(p, r) ? 'shield' : Enemy.prototype.hitTest.call(this, p, r); }
  // o escudo dele, como aparece nesta tela: erguido e com água. A chapa vai do joelho à testa, então os pés ficam de fora
  get erguido() { return !!WEAPONS[this.arm].escudo && this.agua >= 1 && this.rig.swap < .35; }
  noEscudo(p, r) { if (!this.erguido) return false; const G = this.rig.gun.position, s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = p.x - this.pos.x - G.x, y = p.y - this.pos.y - G.y, z = p.z - this.pos.z - G.z, f = -(x * s + z * c), l = x * c - z * s; return Math.abs(l) < .46 + r && y > -.8 - r && y < .64 + r && Math.abs(f - .22 + l * l * .6) < .13 + r; }
  tampa(d) { const l = Math.hypot(d.x, d.z); return this.erguido && l > .05 && (-Math.sin(this.yaw) * d.x - Math.cos(this.yaw) * d.z) / l < -.4; }
  // acerto na minha tela: junta o dano do quadro e manda de uma vez
  hit(n, p, dir, parte) { if (this.dead || this.salvo || this.d.eco || this.d.etapa !== 'jogo') return; if (parte === 'shield') { this.levou.esc += n; this.levou.dir.copy(dir); this.d.aparou(this, n, p, dir); return; } if (parte === 'head') n *= this.g.player.k.cabeca; this.levou.n += n; this.levou.dir.copy(dir); this.g.stats.hit = parte === 'head' ? 2 : 1; this.g.audio.foe.crack(); this.g.fx.splash(p, 6, 2.4, .04, dir); }
  chega(a) {
    if (a.length !== CAMPOS || !a.every(Number.isFinite)) return; const [t, vida, x, y, z] = a, off = agora() - t; if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 900) return;
    this.base = off < this.base ? off : this.base + (off - this.base) * .002; this.jit += (off - this.base - this.jit) * .06; const L = this.fotos; if (L.length && t <= L.at(-1)[0]) return; // pacote atrasado
    L.push(a); if (L.length > 60) L.shift();
  }
  get relogio() { return agora() - this.base - this.espera; } // o rival é visto um pouco no passado, para haver sempre duas posições entre as quais deslizar
  perk(p) { return temBit(this.furtivo || 0, p); }
  get aliado() { return this.d.aliados(this.j, this.d.eu); }
  atirou() { this.visto = { t: agora(), x: this.pos.x, z: this.pos.z }; } // o tiro entrega no minimapa onde ele estava
  get desde() { return agora() - (this.visto?.t ?? -99); }
  // som do corpo: passos, pulos e impulsos. Dead Silence apaga; Amplify, de quem ouve, aumenta
  mexeu(f, alcance = 70) { if (this.perk('silencio')) return; const o = this.d.g.player.perk('ouvido'); this.d.som(this.pos, f, alcance * (o ? 1.8 : 1), o ? 1.9 : 1); }
  update() {} // quem o move é o duelo, uma vez por quadro, vivo ou morto
  anda(dt) {
    const L = this.fotos; if (!L.length) return; this.espera += (clamp(.045 + this.jit * 2.2, .05, .2) - this.espera) * Math.min(1, dt * 2); const t = this.relogio; while (L.length > 2 && L[1][0] <= t) L.shift();
    const a = L[0], b = L[1] || a, junto = a !== b && a[1] === b[1] && Math.hypot(a[2] - b[2], a[4] - b[4]) < 9, k = junto ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : t >= b[0] ? 1 : 0, q = k < .5 ? a : b, m = (i, j = i) => a[i] + (b[j] - a[j]) * k, F = q[11], tem = n => !!(F & BIT[n]);
    this.pos.set(m(2), m(3), m(4)); this.vel.set(m(5), m(6), m(7)); if (k === 1 && t > b[0]) this.pos.addScaledVector(this.vel, Math.min(t - b[0], .12) * (tem('morto') ? 0 : 1)); /* pacotes perdidos: segue em linha reta por um instante */ this.yaw = giro(a[8], b[8], k); this.pitch = m(9); const fundo = m(10); this.agua = q[15];
    const vivo = !tem('morto') && q[1] !== this.fim /* posições antigas que chegam depois da morte */, nasceu = vivo && (this.dead || q[1] !== this.vida); this.vida = q[1]; if (vivo === this.dead) { this.dead = !vivo; this.rig.root.visible = vivo; } this.salvo = tem('salvo'); this.grounded = tem('chao'); const antes = this.f; this.f = F;
    if (nasceu) { this.visto = null; this.rig.pv.set(this.vel.x, 0, this.vel.z); this.g.fx.bubbles(a1.copy(this.pos).setY(this.pos.y + 1), 30, 4); this.g.fx.rings.add(this.pos.x, this.pos.y + .2, this.pos.z, 0, 1, 0, 3, .5, 1); this.d.som(this.pos, u => u.nasce?.(1)); }
    this.bolha.visible = vivo && this.salvo; if (this.bolha.visible) { this.bolha.position.copy(this.pos).setY(this.pos.y + 1); this.bolha.material.uniforms.k.value = .9; this.bolha.material.uniforms.t.value += dt; } if (!vivo) { this.jato = null; return; }
    const arma = clamp(q[12] | 0, 0, WEAPONS.length - 1), bits = q[19] & 0xffff; this.furtivo = q[19] >> 16 /* perks que importam aos outros */; if (arma !== this.arm || bits !== this.bits) { this.arm = arma; this.bits = bits; const l = deBits(arma, bits); this.mudo = l.includes('silencer'); this.rig.setGun(this.guns[arma + '/' + bits] ||= comPecas(arma, l)); } const caiu = n => tem(n) && !(antes & BIT[n]), sp = Math.hypot(this.vel.x, this.vel.z), P = this.pos;
    if (caiu('dash')) { this.mexeu(u => u.dash()); this.g.fx.bubbles(a1.copy(P).setY(P.y + 1), 14, 3); if (sp > 1) this.g.fx.rings.add(P.x, P.y + .95, P.z, this.vel.x / sp, 0, this.vel.z / sp, 1.7, .45, 1); } if (caiu('chao') && !(antes & BIT.morto)) { this.rig.land(1.2); this.mexeu(u => tem('mar') ? u.splash(.4) : u.land()); } else if ((antes & BIT.chao) && !tem('chao') && this.vel.y > 4) { this.rig.land(-1.2); this.mexeu(u => u.jump()); }
    if (tem('mar') && sp > 4) for (let i = 0; i < 3; i++) this.g.fx.drops.add(a1.copy(P), a2.set(-this.vel.x * .15 + (Math.random() - .5) * 4, 1.5 + Math.random() * sp * .2, -this.vel.z * .15 + (Math.random() - .5) * 4), .02 + Math.random() * .05, 1);
    const parede = tem('parede') ? { nx: q[13], nz: q[14] } : null; this.jato = tem('jato') ? (this.jd ||= V()).set(m(16), m(17), m(18)).normalize() : null; if (this.jato) { this.rig.kick = Math.max(this.rig.kick, .4); if ((this.jt = (this.jt || 0) - dt) < 0) { this.jt = .085; this.d.som(P, u => u.noise(1500, .8, .12, .22, 'bandpass', 1100)); } }
    this.rig.update(dt, { pos: (this.rp ||= V()).copy(P).setY(P.y - fundo), vel: this.vel, yaw: this.yaw, pitch: this.pitch, grounded: this.grounded || !!parede, wall: parede, slide: tem('desliza'), surf: tem('mar') && sp > 1, hand: tem('destro') ? 1 : -1, dash: tem('dash'), baixa: this.baixa += ((tem('recarga') ? 1 : 0) - this.baixa) * (1 - Math.exp(-11 * dt)), ready: tem('pronto'), groundY: parede ? null : (x, z) => groundAt(x, z, P.y).h - fundo, onStep: () => this.mexeu(u => u.step(parede ? 'vidro' : P.y > heightAt(P.x, P.z) + .2 ? 'piso' : 'grama', Math.min(1, sp / 13)), 26) });
    updateGun(this.rig.gun, dt, this.agua, this.rig.lean, this.rig.kick);
    if (this.jato && !this.mudo) this.atirou();
    const o = this.g.lente, D = o.position.distanceTo(a1.copy(P).setY(P.y + 1)), px = 2 * D * Math.tan(o.fov * Math.PI / 360) / innerHeight; const z = this.d.nitido(this); this.linha.mostra(.9 * (1 - THREE.MathUtils.smoothstep(D, PERTO * z, LONGE * z)), clamp(px * 2.2, .008, .04)); // cerca de 2 pixels em qualquer distância
  }
  solta() { despe(this.rig); this.rig.dispose(); this.bolha.removeFromParent(); this.bolha.geometry.dispose(); this.bolha.material.dispose(); this.linha.m.dispose(); }
}

/* Etapas: 'sala' (o líder escolhe as regras e começa quando todos estão prontos), 'conta' (no mapa, sem andar nem atirar), 'jogo' e 'fim' (placar, e
   volta à sala). O líder manda nas regras, em quem está na sala, no começo e no fim; o resto cada PC conta por si, e o placar do líder vale se houver diferença. */
export class Duelo {
  // h: o que a partida empresta. bolha(), dispara(tiro), estilhaca(rival, dir), granada(rival, mensagem, vet), aparou(rival ou null se foi o seu escudo, dano, ponto, dir), estourou(rival, ponto) e abateu(ponto) do foguete, foi(rival), morre(dir), feriu(n, dir, semDirecao), vesteEu(), renasce(x, y, z, yaw), refaz(), aviso(t), ligou(), mudou(), prepara(), valendo(), matou(quem ou null, arma, quem morreu), saiu(jogador), acabou(), resultado(), voltou(), fase(f), caiu(motivo)
  constructor(g, h) {
    this.g = g; this.h = h; mapa(); /* a impressão digital do cenário é sempre a do jardim */ for (const k in h) if (k !== 'mudou') this[k] = h[k]; this.on = this.menu = this.eco = false; this.pacote = new Float32Array(CAMPOS); this.nome = 'Player'; this.visual = PADRAO; this.etapa = ''; this.regras = limpaRegras(); this.bots = limpaBots(); this.gente = new Map();
    this.malha = new Malha({ aberta: () => { this.sala.fecha(); this.malha.manda({ t: 'oi', mapa: mapa(), nome: this.nome, v: this.visual }, 0); }, veio() {}, saiu: id => this.perdeu(id), certo: (de, m) => this.ouve(de, m), rapido: (de, a) => this.on && this.gente.get(de)?.rival?.chega(a), caiu: m => this.caiu(m), pode: () => this.on && this.etapa !== 'sala' ? 'jogo' : '' });
    this.sala = new Sala(this.malha, f => this.fase(f), () => ({ nome: this.eu?.nome || this.nome, g: this.pessoas, ...this.regras, e: this.etapa === 'sala' ? 0 : 1 }));
  }
  get lider() { return this.malha.lider; } get eu() { return this.gente.get(this.malha.eu); } get rivais() { return [...this.gente.values()].filter(j => j.rival).map(j => j.rival); }
  get outros() { return [...this.gente.values()].filter(j => j.rival); } get ordem() { return [...this.gente.values()].sort((a, b) => b.k - a.k || a.d - b.d || a.id - b.id); }
  aliados(a, b) { return !!this.regras.eq && !!a && !!b && a.time === b.time; } get inimigos() { return this.rivais.filter(R => !R.aliado); }
  doTime(t) { return [...this.gente.values()].filter(j => j.time === t); } soma(t) { return this.doTime(t).reduce((n, j) => n + j.k, 0); }
  get cheios() { return !this.regras.eq || TIMES.every(t => this.doTime(t).length); } // nenhum time vazio
  get prontos() { return this.gente.size === 1 || this.cheios && this.outros.every(j => j.aceito); } get chegou() { return this.gente.size > 1; }
  // ---------- bots: só existem enquanto não há mais ninguém na sala, e rodam todos neste PC (bot.js) ----------
  get pessoas() { return [...this.gente.values()].filter(j => !j.bot).length; } get treino() { return this.on && this.lider && this.pessoas === 1; } get parado() { return this.treino && this.menu && (this.etapa === 'conta' || this.etapa === 'jogo'); } // com o menu aberto a partida espera
  // monta antes da contagem as armas que os bots podem trazer: durante a partida, só cópias
  armaBots() { for (const j of this.outros) if (j.bot) for (const l of LOADOUTS[j.bot.nivel]) for (const [n, p] of [[l.a, l.pa], [l.b, l.pb]]) comPecas(WEAPONS.findIndex(w => w.nome === n), p); }
  mudaBots(b) { this.bots = limpaBots({ ...this.bots, ...b }); this.poeBots(); this.mudou(); }
  poeBots() {
    if (!this.on || !this.lider || this.etapa !== 'sala') return; const L = this.outros.filter(j => j.bot), n = this.treino ? this.bots.bn : 0; for (const j of L.slice(n)) this.tira(j);
    for (let i = 0; i < n; i++) { let j = this.gente.get(BOT + i); if (!j) { const v = limpaVisual({ ...sorteiaVisual(), cor: null }); j = this.poe(BOT + i, this.livre(NOMES_BOT[i]), true, v, this.vaga1()); } const q = NIVEIS[this.bots.bf] ? this.bots.bf : i % NIVEIS.length; if (j.bot?.nivel !== q) j.bot = new Bot(this, j, q); } this.colore();
  }
  // onde está alguém, seja você, um bot ou um rival
  corpo(j) { const c = j.onde ||= {}; if (j.bot) { const P = c.P = j.bot.P; c.pos = P.pos; c.vel = P.vel; c.morto = P.dead; c.salvo = j.bot.salvo > 0; } else if (j === this.eu) { const P = c.P = this.g.player; c.pos = P.pos; c.vel = P.vel; c.morto = P.dead; c.salvo = this.salvo > 0; } else { const R = j.rival; c.pos = R.pos; c.vel = R.vel; c.morto = R.dead; c.salvo = R.salvo; } return c; }
  get rota() { return rotaDe(ARENAS[this.regras.mp]); }
  // tiro de um bot: aparece como o de um rival, mas é aqui que se decide em quem ele pega
  solta(R, k, vs, w, bot) { if (!R.mudo && !w.golpe) this.ouviram(R.pos, R.j); this.disparou(R, k, vs, { bot, dmg: w.dmg * bot.forca, cai: w.cai, cab: w.cab, kb: w.kb, d: 0 }); }
  acertou(b, R, parte, dir) {
    const n = b.dmg * (b.cai ? 1 - clamp((b.d - b.cai[0]) / (b.cai[1] - b.cai[0]), 0, 1) * (1 - b.cai[2]) : 1) * (parte === 'head' ? b.bot.P.k.cabeca * (b.cab || 1) : 1), esc = parte === 'shield' || (!R && this.g.player.tampa(dir));
    if (R && !this.aliados(b.de.j, R.j)) esc ? this.aparou(R, n, b.p, dir) : this.g.fx.splash(b.p, 6, 2.4, .04, dir); this.fere(b.de.j, R ? R.j : this.eu, n, b.k, dir, a1.copy(dir).multiplyScalar((b.kb || 0) * (1 - clamp(b.d / 22, 0, 1))), esc);
  }
  // dano que um bot causa em alguém; esc: parou no escudo
  fere(de, j, n, k, dir, imp, esc) { if (this.etapa !== 'jogo' || this.aliados(de, j)) return; const m = { t: 'd', n: esc ? 0 : n, ...(esc && { e: n }), k, d: r3(dir), i: r3(imp) }; if (j === this.eu) this.ouve(de.id, { ...m, v: this.vida }); else j.bot?.leva(m, de); }
  // quem um bot pode atingir agora. toca(p, r): a parte do corpo em que o ponto pega
  alvosDe(bot) { const L = []; for (const j of this.gente.values()) { if (j === bot.j || this.aliados(j, bot.j)) continue; const c = this.corpo(j); if (c.morto || c.salvo) continue; const eu = j === this.eu, e = eu ? this.g.player : j.rival; L.push({ j, e, c, toca: eu ? (p, r) => Math.hypot(p.x - e.pos.x, p.y - clamp(p.y, e.pos.y + .2, e.pos.y + 1.75), p.z - e.pos.z) < r + .36 && 'torso' : (p, r) => e.hitTest(p, r) }); } return L; }
  // explosão de um bot, com as mesmas contas das suas (boom, em main.js); devolve o raio. k: o letal, ou a arma do foguete
  explodiu(bot, p, F, k, voo) {
    const B = bot.P.k.bomba, R = 6.5 * B * (F.raio || 1); for (const { j, e, c } of this.alvosDe(bot)) { const n = V(c.pos.x, c.pos.y + 1, c.pos.z).sub(p), l = n.length(), d = Math.max(0, l - .5); if (d >= R) continue; n.divideScalar(l || 1); if (bot.P.perk('recon')) bot.sabe(c.pos); this.fere(bot.j, j, 96 * B * (F.dano || 1) * (1 - d / R * .6), typeof k === 'number' ? k : BOMBA + LETAL.indexOf(k), n, a1.copy(n).multiplyScalar(12).setY(7), e.tampa(voo && d < .9 ? voo : n)); } return R;
  }
  golpeBot(bot, j, d) { this.fere(bot.j, j, LETAIS.faca.golpe, FACA, d, a1.set(0, 0, 0), (j === this.eu ? this.g.player : j.rival).tampa(d)); }
  explosivo(k) { return (k >= BOMBA && k !== FACA) || !!WEAPONS[k]?.foguete; }
  // tiro sem silenciador: os bots rivais por perto vão ver o que é
  ouviram(p, de) { for (const j of this.outros) if (j.bot && j !== de && !this.aliados(j, de)) j.bot.ouve(p); }
  // clarão ou concussão: R é quem jogou, ou nulo se foi você
  sentem(tipo, p, raio, R) { const de = R ? R.j : this.eu; if (this.on) for (const j of this.outros) if (j.bot && (j === de || !this.aliados(j, de))) j.bot.sente(tipo, p, raio); }
  manda(m, para) { const j = this.gente.get(para); if (j?.bot) { if (m.t === 'd') j.bot.leva(m, this.eu); } else this.malha.manda(m, para); }
  mudou() { if (this.on && this.etapa === 'sala') this.h.mudou(); }
  // ---------- quem está na sala ----------
  // o cartão da sala, antes de entrar: o que veio da rede passa pela mesma limpeza do resto
  procura(codigo, mostra) { return this.sala.olha(codigo, (m, erro) => mostra(m && { nome: limpaNome(m.nome) || 'Player', gente: clamp(num(m.g) | 0, 1, VAGAS), regras: limpaRegras(m), jogo: !!m.e }, erro)); }
  abre() { this.malha.abre(); this.comeca(); this.poeBots(); this.mudou(); }
  comeca() { Object.assign(this, { on: true, menu: false, etapa: 'sala', vida: 0, envio: 0, t0: agora(), ult: agora(), ferido: -99, golpe: null, salvo: Infinity, morto: 0, pingT: 0, eco: false }); this.gente.clear(); const id = this.malha.eu; this.gente.set(id, { id, nome: this.nome, k: 0, d: 0, ping: 0, aceito: false, rival: null, visual: this.visual, cor: this.visual.cor ?? id }); this.vesteEu(); }
  poe(id, nome, aceito, visual, cor) { let j = this.gente.get(id); const novo = !j; if (novo) this.gente.set(id, j = { id, k: 0, d: 0, ping: 0 }); Object.assign(j, { nome, aceito, visual, cor }); if (novo) j.rival = new Rival(this, j); else j.rival.veste(); return j; }
  // cada um fica com a cor que escolheu, mesmo repetida; quem não escolheu fica com uma livre. Só o líder decide, e na sala: no meio da partida ninguém muda de cor
  colore() {
    const L = [...this.gente.values()].sort((a, b) => a.id - b.id); if (this.regras.eq) { for (const j of L) if (j.bot) j.time = undefined; /* os bots completam os times, seja qual for o seu */ for (const j of L) { j.time ??= this.doTime(0).length > this.doTime(1).length ? 1 : 0; this.pinta(j, TIMES[j.time]); } return; } // em times, a cor é a do time; quem chega vai para o menor
    const usa = new Set(L.map(j => j.visual.cor).filter(c => c !== null)); for (const j of L) { let c = j.visual.cor; if (c === null) { c = j.cor; if (c === undefined || usa.has(c)) c = CORES.findIndex((_, i) => !usa.has(i)); usa.add(c); } this.pinta(j, c); }
  }
  pinta(j, c) { if (c !== j.cor) { j.cor = c; j.rival ? j.rival.veste() : this.vesteEu(); } }
  troca() { if (!this.on || !this.regras.eq || this.etapa !== 'sala') return; if (this.lider) this.mudaTime(this.eu); else this.malha.manda({ t: 'tm' }, 0); }
  mudaTime(j) { j.time = j.time ? 0 : 1; this.conta(); this.mudou(); }
  // mudar o visual na sala: vale na hora aqui, e o líder conta aos outros
  mudaVisual(v) { this.visual = v; if (!this.on) return this.vesteEu(); const j = this.eu; j.visual = v; if (v.cor !== null && !this.regras.eq) j.cor = v.cor; this.vesteEu(); if (this.lider) this.conta(); else this.malha.manda({ t: 'v', v }, 0); this.mudou(); }
  mudaNome(n) { this.nome = n; if (!this.on || this.etapa !== 'sala') return; if (this.lider) { this.eu.nome = this.livre(n, this.malha.eu); this.conta(); this.mudou(); } else this.malha.manda({ t: 'nm', n }, 0); }
  tira(j) { if (j.rival) this.foi(j.rival); this.g.enemies = this.g.enemies.filter(e => e !== j.rival); j.rival?.solta(); this.gente.delete(j.id); if (this.golpe?.de === j.id) this.golpe = null; }
  perdeu(id) { const j = this.gente.get(id); if (!this.on || !j) return; this.tira(j); if (this.lider) this.conta(); this.poeBots(); this.mudou(); this.saiu(j); }
  vaga1() { const usa = new Set([...this.gente.values()].map(j => j.cor)); return Math.max(0, CORES.findIndex((_, i) => !usa.has(i))); } // a primeira cor livre
  // nomes repetidos ganham um número, senão o placar não se entende
  livre(nome, id) { const L = [...this.gente.values()].filter(j => j.id !== id).map(j => j.nome.toLowerCase()); let n = nome; for (let i = 2; L.includes(n.toLowerCase()); i++) n = `${nome.slice(0, 12)} ${i}`; return n; }
  conta() { if (!this.lider) return; if (this.etapa === 'sala') this.colore(); this.malha.manda({ t: 'l', ...this.regras, mapa: mapa(), g: [...this.gente.values()].map(j => [j.id, j.nome, j.aceito ? 1 : 0, j.visual, j.cor, j.time ? 1 : 0]) }); }
  // o convidado recebe do líder a lista inteira a cada mudança
  lista(m) {
    if (!Array.isArray(m.g) || !m.g.some(x => x?.[0] === this.malha.eu)) return; if (m.mapa !== mapa()) { this.malha.fecha(); return this.caiu('Your maps are different. Update both games'); }
    const nova = !this.on; if (nova) { this.ligou(); this.comeca(); } const L = new Map(m.g.filter(x => Array.isArray(x) && this.malha.gente.has(x[0])).map(x => [x[0], x])); for (const j of this.outros) if (!L.has(j.id)) this.tira(j);
    for (const [id, x] of L) this.poe(id, limpaNome(x[1]) || 'Player', !!x[2], limpaVisual(x[3]), corCerta(x[4], id)).time = x[5] ? 1 : 0; const eu = m.g.find(x => x?.[0] === this.malha.eu); this.eu.nome = limpaNome(eu[1]) || this.nome; this.eu.aceito = !!eu[2]; this.eu.time = eu[5] ? 1 : 0; const cor = corCerta(eu[4], this.malha.eu); if (cor !== this.eu.cor) { this.eu.cor = cor; this.vesteEu(); } this.regras = limpaRegras(m); this.mudou();
  }
  // ---------- a partida, do começo ao fim ----------
  escolhe(r) { this.regras = limpaRegras({ ...this.regras, ...r }); if (this.on) this.conta(); this.mudou(); }
  // cada convidado diz que está pronto; sem isso o líder não começa. Vale para uma partida só
  aceita(v) { if (!this.on || this.lider || this.etapa !== 'sala') return; this.eu.aceito = v; this.malha.manda({ t: 'k', v: v ? 1 : 0 }, 0); this.mudou(); }
  inicia() { if (!this.on || !this.lider || !this.prontos || this.etapa !== 'sala') return; const o = [...this.gente.keys()].sort(() => Math.random() - .5); if (this.regras.eq) o.sort((a, b) => this.gente.get(a).time - this.gente.get(b).time); /* cada time começa junto, num lado da praça */ this.malha.manda({ t: 's', ...this.regras, o }); this.comecou(o); }
  comecou(o) {
    Object.assign(this, { so: this.gente.size === 1, etapa: 'conta', relogio: CONTA, tanqueT: TANQUES, resta: this.regras.m * 60, menu: false, envio: 0, golpe: null }); for (const j of this.gente.values()) { j.k = j.d = 0; j.aceito = !!j.bot; }
    for (const R of this.rivais) { R.fila.length = R.fotos.length = 0; R.fim = R.vida; R.dead = true; R.rig.root.visible = R.bolha.visible = false; R.jato = null; R.levou.n = R.levou.esc = 0; R.levou.imp.set(0, 0, 0); }
    this.vaga = Math.max(0, o.indexOf(this.malha.eu)) / Math.max(1, o.length) * 6.283; this.prepara(); this.nasce(true); for (const j of this.outros) if (j.bot) j.bot.nasce(...this.roda(j, Math.max(0, o.indexOf(j.id)) / o.length * 6.283), Infinity);
  }
  encerra() { if (this.etapa !== 'jogo') return; this.etapa = 'fim'; this.relogio = FIM; this.visto = false; if (this.lider) this.malha.manda({ t: 'f', g: [...this.gente.values()].map(j => [j.id, j.k, j.d]) }); this.acabou(); }
  get limite() { return this.so ? 0 : this.regras.m; } // minutos de partida; sozinho, para conhecer o mapa, não há fim
  volta() { if (this.etapa !== 'fim' && !this.treino) return; this.etapa = 'sala'; this.menu = false; this.voltou(); }
  confere() { if (this.lider && !this.so && this.etapa === 'jogo' && ((this.regras.eq ? !this.cheios || TIMES.some(t => this.soma(t) >= this.regras.k) : [...this.gente.values()].some(j => j.k >= this.regras.k)) || (this.regras.m && this.resta <= 0))) this.encerra(); }
  // lugar na tabela; empatados dividem o mesmo
  get lugarFinal() {
    if (this.regras.eq) { const t = this.eu.time, a = this.soma(t), b = this.soma(1 - t), so = !this.doTime(1 - t).length; return { n: so || a >= b ? 1 : 2, empate: !so && a === b }; }
    const n = 1 + this.outros.filter(j => j.k > this.eu.k).length; return { n, empate: n === 1 && this.outros.some(j => j.k === this.eu.k) }; }
  // relógios: andam em qualquer tela, mesmo com o menu aberto
  tempo() {
    const n = agora(), dt = this.parado ? 0 : Math.min(1, n - this.ult); this.ult = n; // tempo real: um PC lento não atrasa a partida
    if ((this.pingT -= dt) < 0) { this.pingT = 1; this.malha.manda({ t: 'p', k: this.hora }); }
    if (this.morto > 0) this.morto -= dt;
    if (this.etapa === 'conta') { if ((this.relogio -= dt) <= 0) { this.etapa = 'jogo'; this.salvo = PROTEGE; for (const j of this.outros) if (j.bot) j.bot.salvo = PROTEGE; this.valendo(); } }
    else if (this.etapa === 'jogo') { if (this.lider && (this.tanqueT -= dt) < 0) { this.tanqueT = TANQUES; this.malha.manda({ t: 'n' }); this.refaz(); } if (this.limite) this.resta = Math.max(0, this.resta - dt); this.confere(); }
    else if (this.etapa === 'fim') { this.relogio -= dt; if (!this.visto && this.relogio < FIM - ADEUS) { this.visto = true; this.resultado(); } else if (this.relogio <= 0) this.volta(); }
  }
  desiste() { this.sala.fecha(); this.malha.fecha(); }
  sai() { this.desiste(); if (!this.on) return; this.on = this.menu = false; this.etapa = ''; for (const j of this.outros) this.tira(j); this.gente.clear(); this.vesteEu(); }
  // na sala, os bonecos dos outros; o lugar de cada um (lx, lz) vem do lobby
  posa(dt, y, olho) { for (const R of this.rivais) { const { lx, lz } = R.j; if (lx === undefined) continue; R.rig.root.visible = true; R.bolha.visible = false; R.linha.mostra(0, 0); R.pos.set(lx, y, lz); R.rig.update(dt, { pos: R.pos, vel: a1.set(0, 0, 0), yaw: Math.atan2(R.pos.x - olho.x, R.pos.z - olho.z) + .35, pitch: 0, grounded: true, ready: false }); updateGun(R.rig.gun, dt, 82, R.rig.lean, 0); } }
  // som vindo de um ponto do mapa: mais baixo de longe e do lado certo do ouvido
  som(p, f, alcance = 70, ganho = 1) { const d = p.distanceTo(this.g.olho), v = Math.min(1.4, clamp(1 - d / alcance, 0, 1) ** 1.6 * ganho); if (v < .01) return; a1.copy(p).sub(this.g.olho).normalize(); this.g.audio.longe(v, d < 1 ? 0 : a1.dot(a2.set(1, 0, 0).applyQuaternion(this.g.lente.quaternion)), f); }
  // quanto de longe se vê o contorno e o nome de um rival: Incog encurta, Keen Eye alonga
  nitido(R) { return (R.perk('incognito') ? .28 : 1) * (this.g.player.perk('olhos') ? 2 : 1); }
  // no começo, todos em roda, à mesma distância uns dos outros
  // no todos contra todos, os lugares da arena ficam espalhados por ela inteira (iguais em todos os PCs)
  get soltos() { const r = this.rota; return r.soltos ||= r.espalha(ARENAS[this.regras.mp].grande ? 30 : 14, ...ARENAS[this.regras.mp].nasce[0][0]); }
  roda(eu = this.eu, vaga = this.vaga) {
    const N = ARENAS[this.regras.mp]?.nasce; if (N) { const L = this.regras.eq ? this.doTime(eu.time) : [...this.gente.values()], i = Math.max(0, L.sort((a, b) => a.id - b.id).indexOf(eu)); return this.regras.eq ? N[eu.time][i % N[0].length] : this.soltos[i % this.soltos.length]; } // arena: cada um no seu lugar marcado
    for (let i = 0; i < 80; i++) { const a = vaga + Math.sin(i * 2.4) * i * .006, r = PRACA + Math.cos(i * 2.4) * i * .25, x = Math.sin(a) * r, z = Math.cos(a) * r; if (heightAt(x, z) >= 1 && limpo(x, z, 1.4)) return [x, z]; } return [Math.sin(vaga) * PRACA, Math.cos(vaga) * PRACA];
  }
  // lugar para renascer: chão limpo, longe dos rivais e, quando dá, fora da vista deles
  lugar(eu = this.eu) {
    const L = [...this.gente.values()].filter(j => j !== eu && !this.aliados(j, eu)).map(j => this.corpo(j)).filter(c => !c.morto); let m = null, mn = -1e9;
    const N = ARENAS[this.regras.mp]?.nasce, grande = ARENAS[this.regras.mp]?.grande, F = N && (this.regras.eq && !grande ? N.flat() : this.soltos); for (let i = 0; i < (F ? F.length : 160); i++) {
      const a = Math.random() * 6.283, r = 16 + Math.random() * 38, [x, z] = F ? F[i] : [Math.cos(a) * r, Math.sin(a) * r]; if (!F && (heightAt(x, z) < 1 || !limpo(x, z, 1.4))) continue; const y = heightAt(x, z) + 1.4; let n = Math.random() * 6, perto = 60;
      for (const { pos: q } of L) { const d = Math.hypot(x - q.x, z - q.z); perto = Math.min(perto, d); if (d < 60) { let ve = true; for (let k = 1; k < 24 && ve; k++) if (solidAt(x + (q.x - x) * k / 24, y + (q.y + 1.4 - y) * k / 24, z + (q.z - z) * k / 24)) ve = false; if (ve) n -= 18; } }
      n += Math.min(perto, 42) - (perto < 22 ? 60 : 0); if (grande && L.length) { const d = Math.min(...L.map(c => Math.hypot(x - c.pos.x, z - c.pos.z))); n -= Math.max(0, d - 70) * .5; } /* mapa grande: longe do perigo, mas a poucos segundos da briga */ if (n > mn) { mn = n; m = [x, z]; }
    }
    return m || this.roda(eu);
  }
  nasce(primeiro) { const [x, z] = primeiro ? this.roda() : this.lugar(), R = primeiro ? null : this.inimigos.filter(R => !R.dead).sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z))[0]; this.vida++; this.morto = 0; this.salvo = this.etapa === 'conta' ? Infinity : PROTEGE; this.ferido = -99; this.golpe = null; this.renasce(x, groundAt(x, z, emArena() ? heightAt(x, z) + 1 : 60).h, z, Math.atan2(x - (R?.pos.x || 0), z - (R?.pos.z || 0))); }
  // ---------- o que chega dos outros PCs ----------
  ouve(de, m) {
    if (this.lider && m.t === 'oi') { if (m.mapa !== mapa()) return this.conta(); if (!this.on) { this.ligou(); this.comeca(); } /* códigos longos: a sala nasce quando alguém chega */ if (this.gente.has(de)) return; for (const j of this.outros) if (j.bot) this.tira(j); /* chegou gente: os bots saem */ { const v = limpaVisual(m.v); this.poe(de, this.livre(limpaNome(m.nome) || 'Player', de), false, v, v.cor ?? this.vaga1()); } this.conta(); this.g.audio.chime(); return this.mudou(); }
    if (!this.lider && de === 0 && m.t === 'l') return this.lista(m); const j = this.gente.get(de), R = j?.rival, P = this.g.player; if (!this.on || !R) return;
    if (m.t === 'v' && this.lider) { if (this.etapa === 'sala') { j.visual = limpaVisual(m.v); this.conta(); this.mudou(); R.veste(); } }
    else if (m.t === 'nm' && this.lider) { if (this.etapa === 'sala') { j.nome = this.livre(limpaNome(m.n) || 'Player', de); this.conta(); this.mudou(); } }
    else if (m.t === 'k' && this.lider) { j.aceito = !!m.v; if (m.v && this.etapa === 'sala') this.g.audio.full(); this.conta(); this.mudou(); }
    else if (m.t === 'cu') this.pegou(m.i | 0);
    else if (m.t === 'tm' && this.lider) { if (this.etapa === 'sala' && this.regras.eq) this.mudaTime(j); }
    else if (m.t === 's' && !this.lider && de === 0 && Array.isArray(m.o)) { this.regras = limpaRegras(m); this.comecou(m.o); }
    else if (m.t === 'f' && !this.lider && de === 0 && Array.isArray(m.g)) { for (const x of m.g) { const q = this.gente.get(x?.[0]); if (q) { q.k = num(x[1], 999) | 0; q.d = num(x[2], 999) | 0; } } this.encerra(); }
    else if (m.t === 'p') this.malha.manda({ t: 'r', k: num(m.k, 1e9) }, de); else if (m.t === 'r') j.ping = Math.max(0, Math.round((agora() - this.t0 - num(m.k, 1e9)) * 1000));
    else if (this.etapa === 'sala') return; // o que segue só faz sentido no mapa
    else if (m.t === 'x' && Array.isArray(m.l)) { if (R.fila.length < 120) R.fila.push({ t: num(m.q), k: clamp(m.k | 0, 0, WEAPONS.length - 1), l: m.l.slice(0, 16).map(l => vet(l, 260)) }); }
    else if (m.t === 'd') { if (P.dead || this.salvo > 0 || m.v !== this.vida || this.etapa !== 'jogo') return; const k = clamp(m.k | 0, 0, FIMK), e = clamp(num(m.e), 0, 400), n = (clamp(num(m.n), 0, 400) + (e && P.erguido ? P.bloqueia(e) : 0)) * (this.explosivo(k) && P.perk('colete') ? .55 : 1), i = vet(m.i, 40).multiplyScalar(P.k.empurra); P.vel.add(i); if (e) this.aparou(null, e, null, vet(m.d, 1)); if (i.y > 2) { P.grounded = false; P.coyote = 0; } if (n) { this.ferido = agora(); this.golpe = { de, k }; P.hp -= n; const d = vet(m.d, 1); this.feriu(n, d, R.perk('oculto')); if (P.hp <= 0) this.morre(d); } }
    else if (m.t === 'm') { this.ponto(j, this.gente.get(m.q), clamp(m.k | 0, 0, FIMK)); R.fotos.length = 0; R.fim = R.vida; if (!R.dead) { R.dead = true; this.estilhaca(R, vet(m.d, 1)); } this.g.enemies = this.g.enemies.filter(e => e !== R); this.confere(); }
    else if (m.t === 'n' && de === 0) this.refaz();
    else if (m.t === 'b') this.estourou(R, vet(m.p, 900)); else if (m.t === 'bz') { if (m.d === this.malha.eu) this.abateu(vet(m.p, 900)); }
    else if (['ga', 'gu', 'gh', 'gz'].includes(m.t)) this.granada(R, m, vet);
    else if (m.t === 'q') { const t = this.g.fx.tanks[m.i | 0]; if (t?.alive) { this.eco = true; t.smash(); this.eco = false; } }
  }
  // uma morte: quem morreu conta aos outros quem o acertou por último
  ponto(morto, quem, k) { if (this.etapa !== 'jogo') return; morto.d++; if (quem === morto) quem = null; if (quem) { quem.k++; quem.bot?.quebrou(); } this.matou(quem || null, k, morto); if (quem && quem === this.eu) { this.aviso(`Splashed ${morto.nome}!`); this.g.audio.chime([784, 1047, 1318]); } }
  // ---------- o que sai daqui ----------
  get hora() { return agora() - this.t0; }
  atirou(k, vs) { if (!this.on) return; this.salvo = 0; /* quem atira perde a proteção */ if (!this.g.player.w.mudo && !WEAPONS[k].golpe) this.ouviram(this.g.player.pos, this.eu); this.malha.manda({ t: 'x', q: this.hora, k, l: vs.map(r3) }); }
  letal(tipo) { this.bombou = typeof tipo === 'number' ? tipo : BOMBA + LETAL.indexOf(tipo); } // o que ferir neste quadro foi este letal, ou o foguete desta arma
  foguete(p) { if (this.on) this.malha.manda({ t: 'b', p: r3(p) }); }
  conta1(m) { if (this.on && this.etapa !== 'sala') { if (m.t === 'ga') this.salvo = 0; this.malha.manda(m); } }
  tanque(t) { if (this.on && !this.eco) this.malha.manda({ t: 'q', i: this.g.fx.tanks.indexOf(t) }); }
  morri(dir) { this.morto = VOLTA; const G = agora() - this.ferido < 5 ? this.golpe : null, quem = G && this.gente.get(G.de); this.algoz = quem ? quem.rival?.perk('anonimo') ? '???' : quem.nome : ''; this.malha.manda({ t: 'm', q: quem ? quem.id : -1, k: G?.k || 0, d: r3(dir) }); this.ponto(this.eu, quem, G?.k || 0); this.confere(); } // afogar-se sem ter sido atingido há pouco não dá ponto a ninguém
  // tudo que empurra um rival nesta tela (escopeta, bomba, tanque) vira um empurrão no PC dele
  antes() { if (this.on) for (const R of this.rivais) (R.v0 ||= V()).copy(R.vel); }
  depois() {
    if (!this.on) return; for (const R of this.rivais) { const L = R.levou; if (!R.v0) continue; L.imp.add(R.vel).sub(R.v0); R.vel.copy(R.v0); if (!R.dead && !R.salvo && (L.n || L.esc || L.imp.lengthSq() > .01)) this.manda({ t: 'd', v: R.vida, n: Math.round(L.n * 100) / 100, ...(L.esc && { e: Math.round(L.esc * 100) / 100 }), k: this.bombou || this.g.player.arm, d: r3(L.dir), i: r3(L.imp) }, R.j.id); if (R.dead || L.n || L.esc || L.imp.lengthSq() > .01) { L.n = L.esc = 0; L.imp.set(0, 0, 0); } } this.bombou = 0;
  }
  // tiros de um rival saindo do cano dele, com o som e o coice
  disparou(R, k, l, mais) {
    const g = this.g, a = R.cor.agua, w = WEAPONS[k], m = R.rig.muzzle; if (!w.golpe && !R.mudo) R.atirou(); if (w.golpe) { R.rig.golpeia(w.cd * .8); this.som(R.pos, u => u.fire(k), 32); return; } for (const v of l) this.dispara({ k: k, o: m.clone(), grav: w.grav, p: m.clone(), v, t: w.vida, r: w.r, jato: w.jato, fog: w.foguete, dmg: 0, c: a || w.c, foe: true, eco: true, de: R, ...mais }); if (!w.jato) { R.rig.kick = Math.min(1.8, .75 + w.rec * .25); if (w.bomba) R.rig.gun.pump = 1; this.som(m, u => u.fire(k, 0, R.mudo), R.mudo ? 32 : 95); g.fx.splash(m, 3, 1.6, .03, a2.copy(l[0] || a2).normalize()); }
  }
  update(dt, jato) {
    if (this.parado) return; const g = this.g, P = g.player; for (const j of this.outros) j.bot?.tick(dt); if (this.salvo > 0) this.salvo -= dt; if (!P.dead && P.soak < .5 /* afundando, a vida não volta */ && agora() - this.ferido > CALMA * (P.perk('icu') ? .5 : 1) && P.hp < P.k.vida) P.hp = Math.min(P.k.vida, P.hp + CURA_S * dt);
    for (const R of this.rivais) {
      R.anda(dt); if (!R.dead && !R.aliado && !g.enemies.includes(R)) g.enemies.push(R);
      // tiros do rival: saem do cano dele quando a tela chega àquele instante
      const t = R.relogio; while (R.fila.length && R.fila[0].t <= t) { const x = R.fila.shift(); if (R.dead) continue; this.disparou(R, x.k, x.l); }
    }
    if ((this.envio -= dt) > 0) return; this.envio = Math.max(-TAXA, this.envio) + TAXA; this.malha.estado(this.estado(P, this.vida, this.salvo, jato, this.hora, this.pacote));
  }
  // o retrato de um jogador, seu ou de um bot, como vai para os outros PCs
  estado(P, vida, salvo, jato, hora, S) {
    const w = P.wall, J = jato || a1.set(0, 0, 0), F = (P.grounded ? BIT.chao : 0) | (P.sliding ? BIT.desliza : 0) | (P.onWater ? BIT.mar : 0) | (P.dashT > 0 ? BIT.dash : 0) | (P === this.g.player && this.pronto || P.fireCd > -.5 ? BIT.pronto : 0) | (P.hand > 0 ? BIT.destro : 0) | (P.dead ? BIT.morto : 0) | (salvo > 0 ? BIT.salvo : 0) | (jato ? BIT.jato : 0) | (w ? BIT.parede : 0) | (P.rec && P.baixa > .3 ? BIT.recarga : 0);
    S.set([hora, vida, P.pos.x, P.pos.y, P.pos.z, P.vel.x, P.vel.y, P.vel.z, P.yaw, P.pitch, P.depth, F, P.arm, w?.nx || 0, w?.nz || 0, P.cheio, J.x, J.y, J.z, paraBits(P.pecas[WEAPONS[P.arm].nome]) + bitsDe(P.perks) * 65536]); return S;
  }
}
