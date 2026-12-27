/* Tipos de inimigo, armas deles e o diretor das ondas. O que veio de outros jogos de horda: a força cresce em
   exponencial (CoD Zombies), cada fase estreia um tipo (Killing Floor, Gears), chefe em cadência fixa, rodada especial
   a cada 3 a 5 ondas, limite de vivos com reservas, e pelotões com respiro entre eles (Left 4 Dead). Quando a fila enche, o orçamento que sobra compra elites: a partida infinita muda em vez de só inchar. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gloss, glass } from './world.js';

// near/far: distância que o atirador procura; custo: peso no orçamento da onda; viva: quantos ao mesmo tempo
export const TYPES = {
  runner: { nome: 'Runner', hp: 55, sp: 9, glass: 0xa8f0ff, liquid: 0x12b5e8, eye: 0xff7a1a, scale: 1, pts: 100, custo: 1, desde: 1, melee: 13 },
  mini: { nome: 'Dripling', dica: 'hunts in packs and leaps at you', hp: 16, sp: 11, glass: 0xc8ffd8, liquid: 0x2fd66a, eye: 0xffd21c, scale: .62, pts: 50, custo: .5, desde: 2, melee: 7, bando: 3, viva: 5 },
  shooter: { nome: 'Gunner', dica: 'fires bursts from a distance', hp: 70, sp: 6.8, glass: 0xe6c8ff, liquid: 0x8a5cf0, eye: 0xff2f7a, scale: 1.08, pts: 150, custo: 1.5, desde: 2, gun: 'rifle', near: 12, far: 21, viva: 5 },
  bomber: { nome: 'Bubbler', dica: 'explodes up close, so pop it from afar', hp: 42, sp: 9.6, glass: 0xffd9b0, liquid: 0xff8a1e, eye: 0xff2a1a, scale: 1.05, pts: 150, custo: 1.5, desde: 3, viva: 4 },
  flyer: { nome: 'Balloonist', dica: 'pop the balloon to bring it down', hp: 48, sp: 7.4, glass: 0xffc8ec, liquid: 0xf04ab4, eye: 0xff2f7a, scale: .95, pts: 200, custo: 2, desde: 4, gun: 'pods', near: 9, far: 17, viva: 3 },
  shield: { nome: 'Shieldbearer', dica: 'flank it or break the shield', hp: 95, sp: 6, glass: 0xc8dcff, liquid: 0x2a66e8, eye: 0xffb01a, scale: 1.18, pts: 250, custo: 2.5, desde: 7, melee: 20, viva: 3 },
  sniper: { nome: 'Watcher', dica: 'get out of the red line', hp: 52, sp: 5.8, glass: 0xf4f0c0, liquid: 0xe8c81a, eye: 0xff1a3a, scale: 1.1, pts: 250, custo: 2.5, desde: 8, gun: 'longa', near: 24, far: 40, viva: 2 },
  mortar: { nome: 'Mortar', dica: 'leave the circle on the ground', hp: 135, sp: 4.4, glass: 0xc0f4e8, liquid: 0x12a890, eye: 0xff7a1a, scale: 1.34, pts: 300, custo: 3, desde: 9, gun: 'morteiro', near: 16, far: 30, viva: 2 },
  heavy: { nome: 'Colossus', dica: 'slow to reload, so strike in the pause', hp: 400, sp: 4.8, glass: 0xffc8c0, liquid: 0xe0322a, eye: 0xffd21c, scale: 1.75, pts: 700, custo: 6, desde: 12, gun: 'giratoria', near: 8, far: 18, melee: 24, viva: 1 },
  // tropas do golfinho (mar.js): só entram na luta dele
  medusa: { nome: 'Moon Jelly', hp: 50, sp: 4.6, scale: 1, pts: 200, custo: 1.5, desde: 999, viva: 3, forca: 1.4, mar: 1 },
  baiacu: { nome: 'Puffer', hp: 42, sp: 7.8, scale: 1, pts: 150, custo: 1, desde: 999, viva: 3, forca: 1.4, mar: 1 },
  siri: { nome: 'Crab', hp: 110, sp: 6.4, scale: 1, pts: 250, custo: 2, desde: 999, viva: 2, forca: 1.4, mar: 1 },
  boss: { nome: 'Giant', hp: 0, sp: 6.4, glass: 0xc6e2ff, liquid: 0x1566e0, eye: 0xff3a1a, scale: 2.8, pts: 2000, custo: 0, desde: 99, gun: 'rifle', near: 9, far: 18, melee: 28 },
};
// A força de um chefe vem da onda, não de quem ele é: vida, dano, velocidade e cadência saem da ESCADA, abaixo. corpo (vida) e forca (dano) só compensam o jeito de cada luta, para qualquer um poder cair em qualquer onda com a mesma dificuldade. Chefe novo: ajuste os dois medindo na onda 5
export const CHEFES = [
  { nome: 'Pack Leader', dica: 'hit it hard while it howls to stop the pack', matilha: 1, corpo: 1, sp: 5.4 }, // a luta está em matilha.js
  { nome: 'Crystal Dolphin', dica: 'shoot the crystal ball back to strand it', golfinho: 1, corpo: .6, forca: 1.7, reforco: 2.1, vivos: 7, tropas: ['medusa', 'baiacu', 'siri'] }, // a luta está em golfinho.js
  { nome: 'John Frutiger', dica: 'you broke his dogs, and now he wants a word', john: 1, sp: 6.2, corpo: .55, forca: 2.05, reforco: 0 }, // luta sozinho, sem tropas; está em john.js
  { nome: 'Tidal Giant', corpo: .84, glass: 0xb8f6e4, liquid: 0x0a9c86, salva: 1 }, // chuva de bolhas e pancada no chão
  { nome: 'Storm Giant', corpo: .7, forca: .68, glass: 0xe2ccff, liquid: 0x6a2be0, salva: 1, chama: 1 }, // também chama gotinhas
];
export const chefeDa = w => CHEFES[Math.max(0, Math.ceil(w / 5) - 1) % CHEFES.length];
// elites: um inimigo comum com um anel colorido e uma vantagem. Aparecem quando sobra orçamento, como no diretor de Risk of Rain 2
export const ELITES = {
  veloz: { nome: 'Swift', cor: 0xffe02a, vida: 1.25, vel: 1.2 },
  blindado: { nome: 'Armored', cor: 0x9fdcff, vida: 2.4 },
  furioso: { nome: 'Fierce', cor: 0xff3a2a, vida: 1.35, dano: 1.4, ritmo: 1.5 },
};
const EL = Object.keys(ELITES);
// rodadas temáticas. elite: todos com aquela vantagem ('*' sorteia); b: quanto do orçamento usa; n: tamanho máximo, mais um a cada 4 ondas
const ESPECIAIS = [
  { nome: 'Swarm', dica: 'packs from every side, so keep moving', t: ['mini', 'mini', 'mini', 'flyer'], n: 13 },
  { nome: 'Minefield', dica: 'one blast sets off the next', t: ['bomber', 'bomber', 'runner'] },
  { nome: 'Crossfire', dica: 'break their line of sight', t: ['shooter', 'sniper', 'mortar'] },
  { nome: 'Stampede', dica: 'they are all faster than you', t: ['runner', 'runner', 'mini'], elite: 'veloz', b: .55, n: 10 },
  { nome: 'Elite Guard', dica: 'few of them, all elite', t: ['shooter', 'shield', 'runner', 'mortar'], elite: '*', b: .6, n: 7 },
];

/* A escada: toda a dificuldade sai daqui. Cada onda sobe um degrau, e um degrau vale sempre a mesma porcentagem em cada
   estatística. Vencido um chefe, o jogo volta RECUO degraus e recomeça a subir. Dá uma serra que cresce em exponencial:
   a onda 6 tem a força da 4, a 7 a do primeiro chefe, e a 8 já passa dele. Para mudar o ritmo do jogo, mexa só nesta tabela: o valor da onda 1 sobe ou desce a curva inteira; o aumento muda a inclinação */
const RECUO = 2, ESCADA = { // valor na onda 1, aumento por degrau e limite
  vida: [1.08, .07], dano: [.62, .07, 2.4], vel: [.76, .04, 1.3], ritmo: [1, .025, 1.5], quantidade: [4.7, .24], vivos: [4.6, .11, 12],
  grupo: [3, .1], respiro: [4.9, -.09, 1.2], intervalo: [.58, -.08, .2],
  erro: [.072, -.08, .025], antecipa: [.35, .1, .95], vidaChefe: [1450, .12], escolta: [4.25, .1],
};
export const degrau = w => w - 1 - RECUO * Math.floor((w - 1) / 5);
const sobe = (k, w) => { const [v, p, fim] = ESCADA[k], n = v * (1 + p) ** degrau(w); return fim === undefined ? n : p < 0 ? Math.max(fim, n) : Math.min(fim, n); };
export const vidaDe = w => sobe('vida', w), danoDe = w => sobe('dano', w), velDe = w => sobe('vel', w), ritmoDe = w => sobe('ritmo', w); // ritmo: cadência dos tiros
export const erroDe = w => sobe('erro', w); // desvio da mira em radianos; .05 dá 80 cm a 16 m
export const antecipaDe = w => sobe('antecipa', w); // quanto do seu movimento o atirador prevê: quem não para de correr escapa mais
export const vidaChefeDe = (T, w) => sobe('vidaChefe', w) * (T.corpo || 1);
export const grupoDe = w => Math.round(sobe('grupo', w)), respiroDe = w => sobe('respiro', w), intervaloDe = w => sobe('intervalo', w); // inimigos por grupo; segundos entre os grupos e entre um inimigo e outro
const FILA = 36;
export const vivosDe = w => w % 5 ? Math.round(sobe('vivos', w)) : 5; // com chefe em campo, a escolta entra aos poucos
export class Diretor {
  reset() { this.esp = 7; this.ne = Math.random() * ESPECIAIS.length | 0; }
  constructor() { this.reset(); }
  // monta a onda w: { fila, titulo, dica }. Cada item da fila é 'tipo' ou 'tipo+elite'
  onda(w) {
    const boss = w % 5 === 0, novo = Object.keys(TYPES).filter(k => TYPES[k].desde === w), fila = [], n = {}; let b = sobe(boss ? 'escolta' : 'quantidade', w), titulo = `Wave ${w}`, dica = '', pool = Object.keys(TYPES).filter(k => TYPES[k].desde <= w), todos = '';
    const max = k => TYPES[k].mar ? 99 : k === 'heavy' ? 1 + Math.floor((w - 12) / 4) : k === 'runner' || k === 'mini' ? 99 : 1 + Math.ceil((w - TYPES[k].desde + 1) * .6), put = k => { const q = TYPES[k].bando || 1; for (let i = 0; i < q; i++) fila.push(k); n[k] = (n[k] || 0) + 1; b -= TYPES[k].custo * q; }, sorteia = l => l[Math.random() * l.length | 0], elite = k => sorteia(k === 'shield' ? ['veloz', 'furioso'] : EL); /* escudo e blindagem juntos viravam um muro */
    if (boss) { const c = chefeDa(w), q = chefesDe(w); titulo = `Wave ${w}: ${q > 1 ? q + ' Giants' : c.nome}`; dica = c.dica || ''; if (c.matilha) b *= w < 20 ? 0 : .6; b *= c.reforco ?? 1; pool = c.tropas || pool.filter(k => k !== 'heavy'); if (c.tropas) c.tropas.forEach(put); /* um de cada, pelo menos */ } // na primeira vez, os cães são o reforço
    else if (novo.length) { const k = novo[novo.length - 1]; for (const t of novo) { put(t); if (TYPES[t].custo < 2.5 && (w > 2 || !TYPES[t].bando)) put(t); } dica = novo.map(t => TYPES[t].dica ? `${TYPES[t].nome}: ${TYPES[t].dica}` : '').filter(Boolean).join(' · '); }
    else if (w >= this.esp && w % 5 !== 1) { /* a onda de respiro nunca é temática */ let e; do e = ESPECIAIS[this.ne++ % ESPECIAIS.length]; while (e.elite && w < 16); /* as só de elites ficam para depois */ pool = e.t.filter(k => TYPES[k].desde <= w); titulo = `Wave ${w}: ${e.nome}`; dica = e.dica; todos = e.elite || ''; this.esp = w + 3 + (Math.random() * 2 | 0); b *= e.b || 1.1; for (let i = 0; b > .4 && fila.length < (e.n ? e.n + w / 4 : FILA - 6) && i < 200; i++) put(sorteia(pool)); b = 0; }
    else if (pool.length > 5) { const l = []; while (l.length < 4) { const k = sorteia(pool); if (!l.includes(k)) l.push(k); } pool = l; } // elenco da onda: quatro tipos, para uma não parecer a outra
    if (!titulo.includes(':') || boss) for (let i = 0; b > .4 && fila.length < FILA && i < 300; i++) { const k = !TYPES[pool[0]].mar && Math.random() < .3 ? 'runner' : sorteia(pool); if ((n[k] || 0) < max(k) && TYPES[k].custo * (TYPES[k].bando || 1) <= b + .6) put(k); }
    for (let i = fila.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [fila[i], fila[j]] = [fila[j], fila[i]]; }
    // a fila tem limite; o que sobra do orçamento vira elite, até dois terços da onda
    if (todos) fila.forEach((k, i) => { fila[i] = k + '+' + (todos === '*' ? elite(k) : todos); }); else if (w > 6) { const d = degrau(w) - 4; let q = Math.max(1 + (d / 2 | 0), 0), teto = fila.length * Math.min(.66, .1 + .035 * Math.max(0, d)); for (let i = 0; i < fila.length && i < teto && (q > 0 || b > 0); i++) { b -= TYPES[fila[i]].custo * 1.5; q--; fila[i] += '+' + elite(fila[i]); } for (let i = fila.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [fila[i], fila[j]] = [fila[j], fila[i]]; } }
    if (boss) for (let i = 0; i < chefesDe(w); i++) fila.splice(Math.min(fila.length, i * 6), 0, 'boss');
    this.vivos = todos ? 6 : boss && chefeDa(w).vivos || vivosDe(w); // elites demais juntos não dão saída
    return { fila, titulo, dica };
  }
}
export const chefesDe = w => chefeDa(w).matilha || chefeDa(w).golfinho || chefeDa(w).john ? 1 : Math.min(3, 1 + Math.max(0, Math.floor((w - 10) / 15))); // dois a partir da 25, três a partir da 40

// ---------- armas dos inimigos: poucas malhas fundidas por material ----------
const cache = {}, V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = c => cache[c] ||= gloss(c, { roughness: .2 }), cyl = (a, b, h, x, y, z, n = 22) => new THREE.CylinderGeometry(a, b, h, n).rotateX(-Math.PI / 2).translate(x, y, z), cap = (r, l, x, y, z) => new THREE.CapsuleGeometry(r, l, 6, 18).rotateX(Math.PI / 2).translate(x, y, z), tor = (r, t, x, y, z) => new THREE.TorusGeometry(r, t, 8, 24).translate(x, y, z), grip = z => new THREE.CapsuleGeometry(.036, .11, 6, 12).rotateX(.3).translate(0, -.09, z);
const GUNS = { // [cor, geometrias], ponta e apoio da mão esquerda
  longa: { p: [[0xf2eeda, () => [cap(.062, .5, 0, .04, .02), cyl(.02, .02, .3, 0, .17, -.06)]], [0x2a3540, () => [cyl(.024, .03, .85, 0, .05, -.72), cyl(.045, .045, .12, 0, .05, -1.14), grip(.06), cyl(.04, .03, .07, 0, .17, -.22)]], [0xffc21a, () => [tor(.04, .014, 0, .05, -1.08), tor(.04, .012, 0, .17, -.24), tor(.06, .016, 0, .05, -.34)]]], m: V(0, .05, -1.2), f: V(0, 0, -.42) },
  morteiro: { p: [[0x18a894, () => [cyl(.15, .13, .8, 0, .1, -.12), new THREE.SphereGeometry(.13, 20, 14).translate(0, .1, .28)]], [0xeafff8, () => [tor(.15, .035, 0, .1, -.52), tor(.14, .025, 0, .1, .02), tor(.13, .025, 0, .1, .24)]], [0x25313c, () => [cyl(.12, .12, .02, 0, .1, -.5), grip(.05)]]], m: V(0, .1, -.6), f: V(0, -.08, -.32) },
  pods: { p: [[0xf04ab4, () => [cap(.075, .16, -.09, .04, -.1), cap(.075, .16, .09, .04, -.1)]], [0xffffff, () => [cyl(.04, .05, .16, -.09, .04, -.3), cyl(.04, .05, .16, .09, .04, -.3), new THREE.CapsuleGeometry(.03, .16, 6, 12).rotateZ(Math.PI / 2).translate(0, .04, -.04), grip(.05)]]], m: V(0, .04, -.42) },
  giratoria: { p: [[0xb8261e, () => [cap(.13, .2, 0, 0, .02), cyl(.15, .15, .05, 0, 0, -.62)]], [0xe4e7f0, () => [...Array.from({ length: 6 }, (_, i) => cyl(.028, .028, .62, Math.cos(i * 1.047) * .085, Math.sin(i * 1.047) * .085, -.42, 12)), tor(.13, .022, 0, 0, -.2)]], [0x25313c, () => [new THREE.TorusGeometry(.1, .025, 8, 20, Math.PI).translate(0, .12, .02), grip(.08)]]], m: V(0, 0, -.74), f: V(0, -.1, -.3), giro: 1 },
};
export function foeGun(k) {
  const D = GUNS[k], g = new THREE.Group(); g.scale.setScalar(1.25);
  D.p.forEach(([c, f], i) => { const geo = cache['g' + k + i] ||= mergeGeometries(f().map(x => x.index ? x.toNonIndexed() : x)), m = new THREE.Mesh(geo, M(c)); m.castShadow = true; g.add(m); if (D.giro && i === 1) g.spin = m; });
  g.muzzle = D.m.clone(); g.fore = D.f; return g;
}
// peças extras do corpo
export const balloon = () => { const g = new THREE.Group(), s = new THREE.Mesh(cache.bs ||= new THREE.SphereGeometry(.62, 32, 22).scale(1, 1.12, 1), new THREE.MeshPhysicalMaterial({ color: 0xff5cc0, transparent: true, opacity: .55, roughness: .04, clearcoat: 1, iridescence: .8 })), k = new THREE.Mesh(cache.bk ||= mergeGeometries([new THREE.ConeGeometry(.09, .12, 16).translate(0, -.72, 0), ...[0, 2.09, 4.19].map(a => new THREE.CylinderGeometry(.008, .008, .5, 5).rotateX(.28).translate(0, -.98, .1).rotateY(a))].map(x => x.toNonIndexed())), M(0xffffff)); s.castShadow = true; s.renderOrder = 3; g.add(s, k); return g; };
export const bomb = () => { const m = new THREE.MeshPhysicalMaterial({ color: 0xff7a1a, emissive: 0xff3a00, emissiveIntensity: .5, transparent: true, opacity: .72, roughness: .05, clearcoat: 1 }), g = new THREE.Group(), s = new THREE.Mesh(cache.bb ||= new THREE.SphereGeometry(.36, 28, 20), m), t = new THREE.Mesh(cache.bt ||= mergeGeometries([new THREE.TorusGeometry(.365, .03, 8, 32), new THREE.TorusGeometry(.365, .03, 8, 32).rotateY(Math.PI / 2)]), M(0xffffff)); s.castShadow = true; s.renderOrder = 3; g.add(s, t); g.m = m; return g; };
export const shieldGeo = () => { if (cache.sh) return cache.sh; const g = new THREE.SphereGeometry(1.25, 28, 20, -Math.PI / 2 - .62, 1.24, Math.PI / 2 - .66, 1.32).translate(0, 0, 1.25); return cache.sh = g; };
export const shieldRim = () => { const m = new THREE.Mesh(cache.sr ||= (() => { const pt = [], q = (a, b) => { const p = Math.PI / 2 + b; return V(-Math.sin(p) * Math.sin(a) * 1.25, Math.cos(p) * -1.25, 1.25 - Math.sin(p) * Math.cos(a) * 1.25); }, N = 48; for (let i = 0; i < N; i++) { const t = i / N * 6.283, c = Math.cos(t), s = Math.sin(t), k = Math.pow(c ** 8 + s ** 8, -1 / 8); pt.push(q(c * k * .62, s * k * .66)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt, true), 90, .035, 8, true); })(), M(0xffffff)); m.castShadow = true; return m; };
const lm = new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false, toneMapped: false }); // sem somar luz: contra o céu claro a cor sumiria; quem usa pinta com pintaAviso
export const laser = () => { const m = new THREE.Mesh(cache.la ||= new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), lm.clone()); m.layers.set(1); m.frustumCulled = false; m.renderOrder = 5; return m; };
