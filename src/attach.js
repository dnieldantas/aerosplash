/* Attachments: peças que se prendem às armas. Cada peça tem um lugar (grupo), um modelo e um efeito na ficha da arma; só cabe uma por lugar, e quantas o loadout permitir (MAX, ou 3 com o perk).
   Os modelos usam os encaixes de cada arma (ver Kit) e a cor dela nos detalhes. Para criar outra: uma linha em PECAS e o nome dela em CABE.
   A posição na lista vai pela rede, como um bit: novas entram no fim. */
import * as THREE from 'three';
import { copia, Kit, V, lying, mats } from './kit.js';
import { WEAPONS, makeGun } from './weapons.js';
import { caixa, luneta } from './arsenal.js'; import { vidroDe } from './otica.js';

export const MAX = 2, /* por arma; o perk Extra Attachment dá mais uma */ LUGARES = { mira: 'Sight', cano: 'Barrel', baixo: 'Grip', pente: 'Magazine', tiro: 'Fire' };
const X25 = { fov: 32.4, x: 2.5 }, X35 = { fov: 23.5, x: 3.5 }, longe = (w, k) => w.cai = w.cai ? [w.cai[0] * k, w.cai[1] * k, w.cai[2]] : k < 1 ? [30, 70, .7] : null;
const quadro = (w, h, t, d) => { const s = new THREE.Shape(), q = new THREE.Path(), f = (p, a, b, r) => { p.moveTo(-a + r, -b); p.lineTo(a - r, -b); p.quadraticCurveTo(a, -b, a, -b + r); p.lineTo(a, b - r); p.quadraticCurveTo(a, b, a - r, b); p.lineTo(-a + r, b); p.quadraticCurveTo(-a, b, -a, b - r); p.lineTo(-a, -b + r); p.quadraticCurveTo(-a, -b, -a + r, -b); }; f(s, w, h, .022); f(q, w - t, h - t, .014); s.holes.push(q); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .005, bevelSize: .004, bevelOffset: -.004, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -d / 2); };
// forro de dentro da moldura: uma fita que acompanha o furo, virada para o centro
const forro = (w, h, d, r = .014) => { const P = [], N = [], U = [], n = 8, c = [[w - r, h - r], [r - w, h - r], [r - w, r - h], [w - r, r - h]], q = []; c.forEach(([x, y], i) => { for (let j = 0; j <= n; j++) { const t = (i + j / n) * Math.PI / 2; q.push([x + Math.cos(t) * r, y + Math.sin(t) * r, -Math.cos(t), -Math.sin(t)]); } }); q.forEach((a, i) => { const b = q[(i + 1) % q.length]; for (const [p, z] of [[a, 1], [b, 1], [b, -1], [a, 1], [b, -1], [a, -1]]) { P.push(p[0], p[1], z * d / 2); N.push(p[2], p[3], 0); U.push(0, 0); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; };
const base = (k, m, h = .06) => k.side(m, [[-h, -.012], [-h + .012, .024], [h - .012, .024], [h, -.012]], .056, { b: .014, r: .014 });
let _f; const fosco = () => _f ||= new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: .95, envMapIntensity: .25 }); // tinta preta de dentro das miras: sem ela, a parede reflete e parece um véu

// olho: altura do centro da mira, para as que se olha por dentro (visor.js)
// monta(k, m, cor, r): r é o raio do cano; efeito(w): muda a cópia da ficha
export const PECAS = {
  dot: { nome: 'Red Dot', lugar: 'mira', olho: .072, txt: 'Clear red dot, 20% faster to aim', efeito: w => { w.tMira *= .8; w.zoom *= .92; w.reticula = 'dot'; },
    monta: (k, m, cor) => { base(k, m.dark, .05); k.turn(cor, [[-.032, .036], [-.034, .043], [-.028, .049], [.028, .049], [.034, .043], [.032, .036], [-.032, .036]], .072, 0, 36).turn(fosco(), [[.0325, .0354], [-.0325, .0354]], .072, 0, 48).put(vidroDe('dot', .072), new THREE.CircleGeometry(.0356, 48).translate(0, .072, -.012)).put(m.chrome, new THREE.CylinderGeometry(.011, .011, .012, 18).rotateZ(Math.PI / 2).translate(.053, .072, 0)); } },
  holo: { nome: 'Holographic', lugar: 'mira', olho: .082, txt: 'Closer view, 20% steadier aim', efeito: w => { w.zoom *= .8; w.esp = [w.esp[0] * .8, w.esp[1]]; w.reticula = 'holo'; },
    monta: (k, m, cor) => { base(k, m.dark, .062); k.side(cor, [[-.06, .012], [-.055, .04, .02], [.055, .04, .02], [.06, .012]], .078, { b: .016, r: .015 }).put(cor, quadro(.05, .042, .011, .05).translate(0, .082, -.012)).put(fosco(), forro(.0386, .0306, .06).translate(0, .082, -.012)).put(vidroDe('holo', .082), new THREE.PlaneGeometry(.079, .063).translate(0, .082, -.022)); } },
  acog: { nome: 'ACOG', lugar: 'mira', txt: '2.5× scope (3.5× on marksman rifles), 50% steadier aim, a little slower to aim', efeito: w => { w.tMira = w.luneta ? w.tMira * .75 : w.tMira + .03; w.esp = [w.esp[0] * .5, w.esp[1]]; w.luneta = [!w.luneta && w.zoom < 40 ? X35 : X25]; /* nas marksman, que já aproximam mais, ela também aproxima mais */ w.divisa = 1; },
    monta: (k, m, cor) => { base(k, m.dark, .07); luneta(k, m, m.dark, cor, 0, .08, .24, .036); k.side(m.orange, [[-.04, .108], [-.034, .122], [.034, .122], [.04, .108]], .014, { b: .005, r: .006 }); } },
  zoom: { nome: 'Variable Zoom', lugar: 'mira', txt: '4×, 8× and 12× scope, 10% slower to aim', efeito: w => { w.tMira *= 1.1; w.luneta = [...w.luneta, { fov: 6.93, x: 12 }]; },
    monta: (k, m, cor) => { base(k, m.dark, .12); luneta(k, m, m.pearl, cor, .02, .1, .58, .047); for (let i = 0; i < 3; i++) k.ring(m.yellow, .0375, .0055, -.11 + i * .02, .1); k.turn(m.dark, [[.2, .036], [.205, .044], [.235, .044], [.24, .036]], .1); } },
  silencer: { nome: 'Silencer', lugar: 'cano', txt: 'Much quieter and 20% less recoil, 10% less range', cano: .22, efeito: w => { w.mudo = 1; w.rec *= .8; w.mira *= .8; longe(w, .9); },
    monta: (k, m, cor, r) => { const R = Math.max(r * 1.18, .043); k.turn(m.dark, [[-.035, r * .9], [-.03, r * 1.08], [.005, r * 1.08], [.02, R * .8], [.2, R * .8], [.2, 0]]).turn(cor, [[.004, R * .82], [.01, R], [.05, R], [.056, R * .82]], 0, 0, 36).turn(cor, [[.17, R * .82], [.176, R], [.212, R * .96], [.222, R * .8], [.222, R * .42], [.19, R * .38]], 0, 0, 36).turn(m.azure, [[.05, R * .95], [.176, R * .95]], 0, 0, 36); for (let i = 0; i < 3; i++) k.ring(m.pearl, R * .84, .006, .083 + i * .03); } },
  brake: { nome: 'Muzzle Brake', lugar: 'cano', txt: '12% more range, 10% slower to aim', cano: .1, efeito: w => { longe(w, 1.12); w.tMira *= 1.1; },
    monta: (k, m, cor, r) => { const R = r * 1.22; k.turn(cor, [[-.035, r * .95], [-.03, r * 1.1], [0, R], [.018, R], [.024, R * .84], [.034, R * .84], [.04, R], [.056, R], [.062, R * .84], [.072, R * .84], [.078, R], [.092, R * .95], [.1, R * .8], [.1, R * .5], [.05, R * .45]], 0, 0, 36).ring(m.pearl, R * .84, .005, .029).ring(m.pearl, R * .84, .005, .067); } },
  grip: { nome: 'Foregrip', lugar: 'baixo', txt: '30% less recoil', efeito: w => { w.rec *= .7; w.mira *= .7; },
    monta: (k, m, cor) => { k.side(m.dark, [[-.055, .03], [-.05, -.012, .02], [.05, -.012, .02], [.055, .03]], .07, { b: .02, r: .015 }).side(cor, [[-.034, .0], [-.03, -.07, .04], [-.036, -.15, .03], [.034, -.15, .03], [.026, -.07, .04], [.036, .0]], .066, { b: .032 }).side(m.rubber, [[-.038, -.135], [-.04, -.168, .02], [.038, -.168, .02], [.036, -.135]], .074, { b: .026, r: .015 }); } },
  ext: { nome: 'Extended Mag', lugar: 'pente', txt: '40% more shots, 10% slower to reload', efeito: w => { w.pente = Math.round(w.pente * 1.4); w.recarga *= 1.1; } }, // o recipiente da arma cresce; ver monta()
  rapid: { nome: 'Rapid Fire', lugar: 'tiro', txt: '15% faster fire, 20% more recoil', efeito: w => { w.cd /= 1.15; w.rec *= 1.2; w.mira *= 1.1; w.esp = w.esp.map(e => e * 1.15); },
    monta: (k, m, cor) => { const x = g => g.rotateZ(-Math.PI / 2); k.put(cor, x(new THREE.CylinderGeometry(.044, .05, .032, 36)).translate(.012, 0, 0)).put(m.pearl, new THREE.TorusGeometry(.042, .009, 12, 36).rotateY(Math.PI / 2).translate(.028, 0, 0)).put(m.dark, x(new THREE.CylinderGeometry(.036, .036, .004, 30)).translate(.029, 0, 0)); for (let i = 0; i < 5; i++) k.put(m.yellow, new THREE.CapsuleGeometry(.006, .017, 4, 10).translate(0, .02, 0).rotateX(i * 1.2566 + .3).translate(.032, 0, 0)); k.put(m.orange, new THREE.SphereGeometry(.0115, 16, 12).translate(.034, 0, 0)); } },
  slug: { nome: 'Slugs', lugar: 'tiro', txt: 'One heavy slug instead of pellets: more range, half the damage up close', efeito: w => { w.dmg *= w.n * .5; w.n = 1; w.esp = [.002, .02]; w.cai = [20, 50, .5]; w.ret = 1; w.r *= 1.2; },
    monta: (k, m, cor) => { k.side(m.dark, [[-.095, .02], [-.09, -.022, .012], [.09, -.022, .012], [.095, .02]], .03, { b: .01, r: .012, at: .01 }); for (let i = 0; i < 4; i++) { const z = -(-.065 + i * .043); k.put(cor === m.coral ? m.yellow : m.coral, new THREE.CapsuleGeometry(.0165, .05, 6, 18).translate(.021, .022, z)).put(m.gold, new THREE.CylinderGeometry(.0185, .0185, .02, 20).translate(.021, -.022, z)); } } },
};
const IDS = Object.keys(PECAS), AUTO = 'dot holo acog silencer brake grip ext rapid', CACA = 'dot holo acog silencer brake grip ext', SNIPER = 'acog zoom silencer ext';
// o que cabe em cada arma. Quem tem mais de uma saída (Geyser, Pulse e Fizz) não recebe nada no cano; a Geyser só guarda dois tiros, então também não aumenta
const CABE = { Droplet: 'dot holo silencer brake ext', Squirt: 'dot ext', Geyser: 'dot holo', Brook: AUTO, Drizzle: AUTO, Fizz: 'dot holo ext rapid', Tide: AUTO, Pulse: 'dot holo acog grip ext rapid', Current: AUTO, Rapids: AUTO, Torrent: AUTO, Monsoon: AUTO, Heron: CACA, Crystal: CACA + ' rapid', Hydro: 'dot holo silencer brake grip ext slug', Surge: 'dot holo silencer brake ext slug', Coral: SNIPER, Abyss: SNIPER, Typhoon: '', Marlin: '', Reef: '' };
export const pecasDe = i => IDS.filter(p => CABE[WEAPONS[i].nome].split(' ').includes(p));
// qualquer coisa vinda do disco ou da rede vira uma lista válida: só o que cabe, uma por lugar, até max
export const limpaLista = (i, l, max = 3) => { const usa = new Set(), c = pecasDe(i); return (Array.isArray(l) ? l : []).filter(p => c.includes(p) && !usa.has(PECAS[p].lugar) && usa.size < max && usa.add(PECAS[p].lugar)); };
export const limpaPecas = o => Object.fromEntries(WEAPONS.map((w, i) => [w.nome, limpaLista(i, o?.[w.nome])]));
export const fichaCom = (i, l = []) => { const w = { ...WEAPONS[i] }; for (const p of l) PECAS[p].efeito(w); return w; };
/* As notas da arma com as peças, de 0 a 100 (a nota da ficha vezes dez), na ordem de WEAPONS, e por último os tiros do pente.
   As diferenças saem dos números que o jogo usa de verdade, então uma peça nova já aparece aqui sem mais nada. */
const vista = w => Math.tan(Math.PI / 5) / Math.tan((w.luneta ? w.luneta[w.luneta.length - 1].fov : w.zoom) * Math.PI / 360), perde = (a, b) => b ? 1 - a / b : 0;
export function notasCom(i, l = []) {
  const o = WEAPONS[i], w = fichaCom(i, l), [d, c, p, a, m] = o.notas.map(n => n * 10), dano = x => x.dmg * (x.n || 1), fim = x => x.cai ? x.cai[1] : 88;
  return [d * dano(w) / dano(o), c * o.cd / w.cd, p + 25 * perde(w.rec, o.rec) + 25 * perde(w.esp[0], o.esp[0]) + 6 * Math.log2(vista(w) / vista(o)), a * fim(w) / fim(o), m + 40 * perde(w.tMira, o.tMira) + 40 * perde(w.recarga, o.recarga)].map(n => Math.max(1, Math.round(n))).concat(w.pente);
}
export const paraBits = l => l.reduce((b, p) => b | 1 << IDS.indexOf(p), 0), deBits = (i, b) => limpaLista(i, IDS.filter((_, n) => b >> n & 1));

const NEUTRAS = ['pearl', 'dark', 'grey', 'chrome', 'rubber', 'cream', 'clear', 'ice', 'azure', 'violet', 'lens', 'led'];
export function peca(p, cor = mats().aqua, r = .04) { const k = new Kit({ macio: 1, scale: 1, mz: [0, 0] }); PECAS[p].monta(k, mats(), cor, r); return k.end(); }
const garrafa = (deitada, cor) => { // recipiente extra, para as armas em que o tanque fica dentro do corpo
  const k = new Kit({ macio: 1, scale: 1, mz: [0, 0] }), m = mats(); if (deitada) { k.tank(m.clear, lying(new THREE.CapsuleGeometry(.04, .17, 10, 28)), 0x19b8f0, .04, .12, V(-.036, 0, 0), .9); for (const u of [-.06, .06]) k.put(cor, new THREE.TorusGeometry(.041, .0075, 10, 32).translate(-.036, 0, -u)); k.put(m.chrome, new THREE.CylinderGeometry(.013, .013, .03, 18).rotateX(Math.PI / 2).translate(-.036, 0, -.135)); }
  else { k.tank(m.clear, caixa([[-.07, .045], [.075, .045], [.068, -.1, .03], [-.082, -.11, .03]], .092), 0x19b8f0, .08, .07, V(0, 0, 0), .9).side(cor, [[-.082, -.08], [-.088, -.125, .025], [.07, -.115, .025], [.07, -.07]], .104, { b: .03, r: .02 }); } return k.end();
};
const raio = new THREE.Raycaster(), a = V(), b = V();
// a arma i com as peças da lista l, presas nos encaixes
const moldes = new Map(); export const arma = (i, l = []) => { if (!l.length) return makeGun(i); const k = i + l.join(); if (!moldes.has(k)) moldes.set(k, monta(i, l)); return copia(moldes.get(k)); }; // cada combinação é montada uma vez
function monta(i, l) {
  const G = makeGun(i), E = G.encaixe, m = mats(), cor = G.cores.find(c => !NEUTRAS.some(n => m[n] === c)) || m.aqua;
  const poe = (o, u, v, x = 0, pai = G) => { o.position.set(x, v, -u); pai.add(o); G.tanks.push(...o.tanks); return o; };
  const lado = s => { const [u, v] = E.flanco; G.updateMatrixWorld(true); raio.set(G.localToWorld(a.set(s, v, -u)), b.set(-s, 0, 0)); const h = raio.intersectObject(G, true)[0]; return h ? G.worldToLocal(a.copy(h.point)).x : s * .06; }; // onde fica a lateral do corpo, medida no próprio modelo
  for (const p of l) {
    const q = PECAS[p];
    if (q.lugar === 'mira') { G.partes?.luneta?.removeFromParent(); G.partes?.pes?.removeFromParent(); G.partes?.ferro?.removeFromParent(); /* a mira de ferro ficaria no meio do vidro */ const s = peca(p, cor), o = s.otica; poe(s, E.trilho[0], E.trilho[1], 0, E.movel ? G.slide : G); G.otica = o && { ...o, u: o.u + E.trilho[0], v: o.v + E.trilho[1], peca: s }; }
    else if (q.lugar === 'cano') { const [u, v, r] = E.boca; poe(peca(p, cor, r), u, v); G.muzzle.z -= q.cano; }
    else if (q.lugar === 'baixo') { poe(peca(p, cor), ...E.baixo); G.fore = V(0, E.baixo[1] - .05, -E.baixo[0]); }
    else if (q.lugar === 'tiro') poe(peca(p, cor), ...E.flanco, lado(1) - .004);
    else if (E.cresce) { const [topo, s, fim, tambor] = E.cresce, g = G.partes.pente; g.scale.y = s; g.position.y = topo * (1 - s); if (tambor) { g.scale.x = g.scale.z = s; g.position.z = -tambor * (1 - s); } /* um tambor cresce redondo */ for (const t of G.tanks) if (t.l.parent === g) t.k = s; if (G.partes.base) G.partes.base.position.y = (fim - topo) * (s - 1); }
    else if (E.punho) poe(garrafa(false, cor), ...E.punho); else poe(garrafa(true, cor), ...E.flanco, lado(-1) + .006);
  }
  return G;
}
