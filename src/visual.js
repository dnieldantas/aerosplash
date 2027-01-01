/* O visual do boneco: a cor do corpo e até três acessórios (cabeça, rosto e costas). Cada acessório muda o contorno do boneco, para as pessoas
   se distinguirem de longe, e não muda nada no jogo: o alvo dos tiros continua sendo o corpo.
   Para criar um acessório, basta uma linha em ACESSORIOS: monta(p) junta as peças, e a cor A vira a que o jogador escolheu para ele ou, no automático, a que mais contrasta com o corpo. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { gelMaterial } from './rig.js';

// txt: nome e placar; claro: nome no mapa; linha: contorno; vidro: o corpo ao quebrar; agua: os tiros; gel: ver gelMaterial em rig.js; par: a cor dos detalhes. agua e gel nulos: o azul de sempre
export const CORES = [
  { nome: 'Blue', txt: '#1595cb', claro: '#a8e6ff', linha: '#0636d8', vidro: '#39c4ff', agua: null, gel: null, par: 0xff8a1f },
  { nome: 'Orange', txt: '#e07a08', claro: '#ffb366', linha: '#ff3d14', vidro: '#ff9a3c', agua: [1, .58, .2, 1.5], gel: [[1, 0, 0], [.14, .62, 0], [0, 0, .35], [1, .6, .3]], par: 0x18a8f0 },
  { nome: 'Purple', txt: '#8a4be0', claro: '#d9c2ff', linha: '#6a1cff', vidro: '#a26bff', agua: [.62, .36, 1, 1.5], gel: [[.4, 0, .92], [.45, .3, .1], [0, .5, 0], [.8, .66, 1]], par: 0x9be01c },
  { nome: 'Pink', txt: '#e0368f', claro: '#ffb0d8', linha: '#ff0a78', vidro: '#ff6fb8', agua: [1, .35, .68, 1.5], gel: [[1, 0, .36], [.1, .42, .5], [0, .5, 0], [1, .66, .85]], par: 0x20c8e8 },
  { nome: 'Red', txt: '#d42a2a', claro: '#ff9c94', linha: '#8a0010', vidro: '#ff5a50', agua: [1, .22, .18, 1.5], gel: [[.82, 0, .02], [.2, .1, .08], [0, .5, .5], [1, .55, .5]], par: 0xffd21f },
  { nome: 'Yellow', txt: '#a58a00', claro: '#fff08a', linha: '#c07800', vidro: '#ffe14a', agua: [1, .88, .2, 1.5], gel: [[.95, .62, 0], [.1, .5, .05], [0, 0, .8], [1, .9, .5]], par: 0x8a4be0 },
  { nome: 'White', txt: '#6f8794', claro: '#ffffff', linha: '#5a7484', vidro: '#e4f4fa', agua: [.9, .97, 1, 1.5], gel: [[.7, .77, .84], [.32, .27, .2], [0, 0, 0], [1, 1, 1], 0xdfe8ee], par: 0x18a8f0 },
  { nome: 'Black', txt: '#3a444c', claro: '#d5dde3', linha: '#10161c', vidro: '#5c6872', agua: [.4, .46, .52, 1.5], gel: [[.045, .055, .065], [.1, .13, .16], [0, 0, 0], [.5, .56, .62], 0x1a2026], par: 0xff4f8f },
];
/* Cor livre: o jogador escolhe qualquer uma. Viaja como número (LIVRE + 0xRRGGBB), para conviver com os índices de CORES, que continuam valendo para times, bots e a cor automática.
   paletaDe devolve a ficha completa de qualquer cor: a escolhida é a do corpo, e as outras saem dela (a do nome escurece até dar leitura no branco, a do mapa clareia, a do contorno satura). */
export const LIVRE = 0x1000000, livre = hex => LIVRE + (hex & 0xffffff), hexDe = c => c >= LIVRE ? c - LIVRE : new THREE.Color(CORES[c ?? 0].vidro).getHex();
const fichas = new Map(), corValida = c => Number.isInteger(c) && (!!CORES[c] || (c >= LIVRE && c < LIVRE * 2));
const ficha = hex => {
  const C = new THREE.Color(hex), h = C.getHSL({}), [R, G, B] = C.toArray(), lum = c => c.r * .2126 + c.g * .7152 + c.b * .0722, hsl = (s, l) => new THREE.Color().setHSL(h.h, s, l), css = c => '#' + c.getHexString(); let t = h.l; while (t > .05 && lum(hsl(h.s, t)) > .2) t -= .02;
  // o gel tem três tons: o lado do sol (fundo), a luz que atravessa (clara) e o brilho. Resolve a mistura para que a parte clara seja a cor pedida, um pouco mais viva
  const F = [R, G, B].map(x => x * .44 + .01), L = [R, G, B].map(x => x * 1.24 + .045), t1 = F.map((f, i) => Math.max(0, (L[i] - f / .72) / .727)), t0 = F.map((f, i) => Math.max(0, (f - .11 * t1[i]) / .72)), sr = C.clone().convertLinearToSRGB().toArray();
  return { nome: 'Custom', txt: css(hsl(h.s, t)), claro: css(hsl(h.s, Math.max(.84, h.l))), linha: css(hsl(Math.min(1, h.s * 1.25), Math.min(.42, Math.max(.07, h.l * .7)))), vidro: css(C), agua: [...sr.map(x => Math.max(.3, x)), 1.5], gel: [t0, t1, [R, G, B].map(x => (1 - x) * .22), [R, G, B].map(x => .45 + x * .55), hex], par: hsl(Math.max(.7, h.s), .5).offsetHSL(.5, 0, 0).getHex() };
};
export const paletaDe = c => { if (CORES[c]) return CORES[c]; if (!corValida(c)) return CORES[0]; let f = fichas.get(c); if (!f) { if (fichas.size > 300) fichas.clear(); fichas.set(c, f = ficha(c - LIVRE)); } return f; };
export const SO_COR = true; // os acessórios estão guardados por enquanto: ninguém os veste. O código deles continua aqui, e a escolha de cada um, no computador
// as cores dos acessórios; aqui o verde pode, porque o corpo continua à vista na grama
export const TONS = [{ nome: 'Blue', hex: 0x18a8f0 }, { nome: 'Green', hex: 0x7fd01c }, { nome: 'Yellow', hex: 0xffd21f }, { nome: 'Orange', hex: 0xff8a1f }, { nome: 'Red', hex: 0xf02c34 }, { nome: 'Pink', hex: 0xff4f9f }, { nome: 'Purple', hex: 0x8a4be0 }, { nome: 'White', hex: 0xf4f7f9 }, { nome: 'Black', hex: 0x20272d }];
const A = 'par', BRANCO = 0xfffaf5, ESCURO = 0x1d2a34, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

const tom = (hex, k, claro = 0) => new THREE.Color(hex).lerp(new THREE.Color(1, 1, 1), claro).multiplyScalar(k).getHex(); // a mesma cor, mais escura ou mais clara

// junta peças numa malha só, com a cor em cada vértice: um acessório inteiro custa um ou dois desenhos
class Pecas {
  constructor(par) { this.par = par; this.g = []; this.troca = par === TONS[7].hex ? { [BRANCO]: 0xc3d0d8 } : par === TONS[8].hex ? { [ESCURO]: 0x5a6b78 } : {}; } // troca: num acessório todo branco ou preto, os detalhes da mesma cor sumiriam
  add(geo, cor, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(cor === A ? this.par : this.troca[cor] ?? cor), k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set([c.r, c.g, c.b], i * 3);
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z); this.g.push(g); return this;
  }
  inclina(a) { for (const g of this.g) g.rotateX(a); return this; } // para trás: a frente sobe e deixa livre o que está no rosto
  malha(m = opaco) { const o = new THREE.Mesh(mergeGeometries(this.g), m); o.castShadow = m === opaco; o.receiveShadow = m === opaco; o.frustumCulled = false; return o; }
}
const opaco = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .26, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .75, side: THREE.DoubleSide });
const membrana = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .62, depthWrite: false, side: THREE.DoubleSide }); // a luz não muda a cor: na sombra, a asa ficaria marrom
const lente = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: .68, roughness: .04, clearcoat: 1, envMapIntensity: 1.7, depthWrite: false, side: THREE.DoubleSide });
const esfera = (r, a = 24, b = 16, ...x) => new THREE.SphereGeometry(r, a, b, ...x), cil = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), anel = (r, t, arco = PI * 2, n = 36) => new THREE.TorusGeometry(r, t, 12, n, arco), tubo = (L, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(p => V(...p))), 24, r, 10), torno = L => new THREE.LatheGeometry(L.map(p => new THREE.Vector2(...p)), 36);
const estrela = r => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, q = i % 2 ? r * .5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .015, bevelEnabled: true, bevelSize: .014, bevelThickness: .01, bevelSegments: 3 }); };
// superfície qualquer: f(u, v) devolve o ponto, com u e v de 0 a 1
const folha = (f, nu, nv) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + .5, .5 - p.getY(i))); g.computeVertexNormals(); return g; };
const faixa = (r, a0, a1, y, h) => folha((u, v) => { const a = a0 + (a1 - a0) * u; return [Math.sin(a) * r, y + (.5 - v) * h, -Math.cos(a) * r]; }, 28, 1); // tira em volta da cabeça; a: ângulo a partir da frente
// aba de boné: sai da copa, avança mais no meio e cai um pouco dos lados. r, y: a borda da copa; l: comprimento
const aba = (p, r, y, l, cor, fio) => {
  const L = 1.02, f = (u, s, d = 0) => { const a = (u * 2 - 1) * L, q = Math.cos(a / L * PI / 2) ** .55; return [Math.sin(a) * (r + s * .035), y - .16 * Math.sin(a) ** 2 * s * .3 - s * s * .018 + d, -Math.cos(a) * r - s * l * q]; };
  p.add(folha((u, v) => f(u, v, .008), 32, 8), cor).add(folha((u, v) => f(u, v, -.008), 32, 8), ESCURO).add(tubo(Array.from({ length: 25 }, (_, i) => f(i / 24, 1)), .0115), cor); for (const s of [.45, .72]) p.add(tubo(Array.from({ length: 21 }, (_, i) => f(.08 + i / 20 * .84, s, .0095)), .0028), fio);
};
const hastes = (p, cor, y, com) => { for (const s of [-1, 1]) p.add(tubo(com.cabeca === 'fones' ? [[s * .19, y, -.215], [s * .24, y, -.17], [s * .262, y, -.142]] : [[s * .19, y, -.215], [s * .275, y, -.11], [s * .285, y, .06]], .012), cor); return p; }; // pernas dos óculos; com o fone, somem debaixo dele
// contorno do óculos de mergulho, em ângulos na superfície da cabeça: um retângulo arredondado com o recorte do nariz. k: tamanho
const mascara = (t, k = 1) => { const c = Math.cos(t), s = Math.sin(t), q = v => Math.sign(v) * Math.abs(v) ** .62, a = .74 * q(c) * k; let e = .315 * q(s) * k; if (s < 0) e += .17 * Math.exp(-((a / .17) ** 2)) * k; return [a, e - .04]; };
const naCabeca = ([a, e], r) => [Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r];

/* O rosto fica abaixo da testa (y < .12) e os chapéus começam acima dela, inclinados para trás: assim nenhum par se atravessa. Quando ainda
   assim dois disputam o mesmo lugar, monta() recebe em `com` o que mais o boneco veste e desvia ou esconde a parte coberta.
   Origem de cada lugar. Cabeça e rosto: o centro da cabeça, de raio .275; costas: a base do tronco, que tem .68 de altura. A frente é -z.
   mexe(grupo, t, dt, s): o que se move sozinho; s: { sp velocidade, dx e dz inclinação do corpo, ar } */
export const ACESSORIOS = {
  cabeca: {
    fones: { nome: 'Headphones', monta(p) { p.add(anel(.318, .034, PI), A); for (const s of [-1, 1]) p.add(cil(.12, .135, .08), A, s * .315, 0, 0, 0, 0, PI / 2).add(cil(.09, .09, .05), ESCURO, s * .275, 0, 0, 0, 0, PI / 2).add(anel(.075, .02), BRANCO, s * .358, 0, 0, 0, PI / 2); return [p.malha()]; } },
    bone: { nome: 'Cap', monta(p) {
      const R = .292, Y = .1, copa = (u, v, d = 0) => { const a = u * PI * 2, e = v * PI / 2, c = Math.cos(e), sulco = Math.exp(-(((u * 6 % 1 + 1) % 1 - .5) ** 2 < .25 ? Math.min((u * 6 % 1 + 1) % 1, 1 - (u * 6 % 1 + 1) % 1) ** 2 * 260 : 0)) * .007 * c, frente = Math.max(0, Math.cos(a)) * .03 * Math.sin(e * 2), r = R + d - sulco; return [Math.sin(a) * c * r, Y + Math.sin(e) * r * .92 + frente, -Math.cos(a) * c * r]; };
      for (let i = 0; i < 6; i++) p.add(folha((u, v) => copa((i + u) / 6, v), 12, 14), i === 0 || i === 5 ? BRANCO : A); // seis gomos; os dois da frente são claros
      for (let i = 0; i < 6; i++) { p.add(tubo(Array.from({ length: 12 }, (_, k) => copa(i / 6, k / 11 * .97, .002)), .0032), i === 1 || i === 5 ? A : BRANCO); if (i && i < 5) { const [x, y, z] = copa((i + .5) / 6, .55, .002); p.add(anel(.013, .005, PI * 2, 14), BRANCO, x, y, z, 0, Math.atan2(x, z)); } }
      p.add(folha((u, v) => copa(.5 + (u - .5) * .2, .02 + v * .3 * Math.sin(u * PI) ** .5, .003), 16, 6), ESCURO).add(folha((u, v) => copa(.5 + (u - .5) * .24, v * .1, .009), 16, 2), BRANCO).add(esfera(.026, 16, 10).scale(1, .55, 1), A, 0, Y + R * .92 + .004); // abertura e tira de trás; botão
      p.add(anel(R + .001, .011), A, 0, Y, 0, PI / 2); aba(p, R - .004, Y, .25, A, BRANCO);
      const gota = new THREE.Shape(); gota.moveTo(0, .066); gota.bezierCurveTo(.012, .04, .044, .014, .044, -.014); gota.bezierCurveTo(.044, -.072, -.044, -.072, -.044, -.014); gota.bezierCurveTo(-.044, .014, -.012, .04, 0, .066); const G = new THREE.ExtrudeGeometry(gota, { depth: .006, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 3, curveSegments: 16 }), q = G.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, ...copa((1 - q.getX(i) * 1.15 / R / PI / 2) % 1, .29 + q.getY(i) * 1.15 / R / PI * 2, q.getZ(i) + .004)); G.computeVertexNormals(); p.add(G, A); // o emblema: uma gota, curvada junto com a copa
      return [p.inclina(.15).malha()];
    } },
    gorro: { nome: 'Beanie', monta(p) { p.add(folha((u, v) => { const a = u * PI * 2, e = v * PI / 2, r = .284 + Math.cos(a * 22) * .005 * Math.cos(e); return [Math.sin(a) * Math.cos(e) * r, .125 + Math.sin(e) * r * 1.02, -Math.cos(a) * Math.cos(e) * r]; }, 132, 12), A).add(anel(.272, .038).scale(1, 1, 1.35), BRANCO, 0, .135, 0, PI / 2); for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4; p.add(esfera(.034, 8, 6), BRANCO, Math.cos(a) * r * .058, .45 + y * .058, Math.sin(a) * r * .058); } return [p.inclina(.2).malha()]; } },
    helice: { nome: 'Propeller', monta(p, par) { for (let i = 0; i < 6; i++) p.add(esfera(.294, 8, 14, i * PI / 3, PI / 3, 0, PI * .5).scale(1, .86, 1), i % 2 ? A : BRANCO, 0, .11); aba(p, .288, .112, .16, A, BRANCO); p.add(anel(.292, .01), BRANCO, 0, .112, 0, PI / 2).add(cil(.012, .016, .1, 10), ESCURO, 0, .4); const h = new Pecas(par); for (const s of [-1, 1]) h.add(esfera(1, 16, 8).scale(.15, .009, .045), A, s * .14, 0, 0, s * .35); const m = h.add(esfera(.032), BRANCO).malha(); m.position.set(0, .455, .068); m.rotation.x = .15; return [p.inclina(.15).malha(), m]; }, mexe(g, t, dt, s) { const h = g.children[1]; h.rotation.y += dt * (2.5 + s.sp * 2.6 + s.ar * 16); } },
    broto: { nome: 'Sprout', auto: 0x7ed321, monta(p, par) { p.add(tubo([[0, .25, 0], [.012, .35, 0], [-.008, .45, 0]], .018), tom(par, .55)); for (const s of [-1, 1]) { const f = esfera(1, 20, 12).scale(.16, .02, .085), q = f.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / .16; q.setY(i, q.getY(i) + (1 - x * x) * .035); q.setZ(i, q.getZ(i) * (1 - s * x * .45)); } f.computeVertexNormals(); p.add(f, s < 0 ? A : tom(par, .75), s * .145 - .005, .485, 0, 0, 0, s * .42); } return [p.malha()]; }, mexe(g, t, dt, s) { g.rotation.set(s.dz * -.35 + Math.sin(t * 2.3) * .05, 0, s.dx * .35 + Math.sin(t * 1.7) * .07); } },
    coroa: { nome: 'Crown', auto: 0xffb81a, monta(p, par) { const joia = par === TONS[4].hex ? TONS[2].hex : TONS[4].hex; p.add(torno([[.232, 0], [.25, .1], [.262, .1], [.246, 0], [.232, 0]]), A, 0, .2).add(anel(.243, .02), A, 0, .205, 0, PI / 2); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 2, x = Math.cos(a) * .254, z = Math.sin(a) * .254; p.add(new THREE.ConeGeometry(.075, .16, 14).scale(1, 1, .32), A, x, .36, z, 0, -a + PI / 2).add(esfera(.027, 14, 10), BRANCO, x * 1.01, .445, z * 1.01).add(esfera(.026, 14, 10), joia, x * 1.03, .255, z * 1.03); } return [p.malha()]; } },
    chapeu: { nome: 'Bucket Hat', monta(p) { p.add(torno([[0, .32], [.15, .318], [.215, .295], [.24, .24], [.285, .09], [.345, .03], [.425, -.035], [.415, -.05], [.33, .01], [.275, .07]]), A, 0, .085).add(torno([[.272, .145], [.288, .092], [.3, .08], [.288, .15]]), BRANCO, 0, .085); return [p.inclina(.12).malha()]; } },
  },
  rosto: {
    visor: { nome: 'Visor', monta(p, par, com) { const L = new Pecas(par), fones = com.cabeca === 'fones', w = fones ? 2.04 : 2.5, ini = PI * 1.5 - w / 2; p.add(esfera(.297, 40, 6, ini, w, PI * .5 - .3, .045), BRANCO).add(esfera(.297, 40, 6, ini, w, PI * .5 + .13, .035), A); if (!fones) for (const s of [-1, 1]) p.add(new THREE.CapsuleGeometry(.03, .05, 6, 12), A, s * .286, .035, -.06); L.add(esfera(.292, 40, 10, ini, w, PI * .5 - .29, .44), 0x123a5c); const m = L.malha(lenteEscura); return [p.malha(), m]; } },
    oculos: { nome: 'Round Glasses', monta(p, par, com) { const L = new Pecas(par), y = .002; for (const s of [-1, 1]) { p.add(anel(.088, .015), A, s * .11, y, -.264, 0, s * -.36); L.add(new THREE.CircleGeometry(.086, 28), 0xbdeeff, s * .11, y, -.266, 0, s * -.36); } p.add(tubo([[-.03, y + .015, -.29], [0, y + .025, -.299], [.03, y + .015, -.29]], .012), A); hastes(p, A, y, com); return [p.malha(), L.malha(lente)]; } },
    mergulho: { nome: 'Dive Mask', monta(p, par, com) {
      const L = new Pecas(par), N = 72, volta = (r, k) => Array.from({ length: N }, (_, i) => V(...naCabeca(mascara(i / N * PI * 2, k), r))), laco = (r, k, t, n) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(volta(r, k), true), 120, t, n || 10, true), fones = com.cabeca === 'fones';
      p.add(folha((u, v) => naCabeca(mascara(u * PI * 2, 1.02 + v * .1), .33 - v * v * .058), 72, 5), ESCURO).add(laco(.332, 1, .019), A).add(laco(.343, .9, .006, 8), BRANCO); // a borracha que veda no rosto, o aro e o friso
      L.add(folha((u, v) => naCabeca(mascara(u * PI * 2, v * .97), .35 - v * v * .02), 72, 8), 0x9deaff); p.add(esfera(1, 20, 14).scale(.05, .05, .034), ESCURO, 0, -.062, -.312); // vidro abaulado e o nariz
      for (const s of [-1, 1]) { p.add(new RoundedBoxGeometry(.03, .062, .05, 3, .011), A, s * .243, -.012, -.206, 0, s * -.86).add(faixa(.29, s * .95, s * (fones ? 1.06 : PI), -.012, .05), ESCURO); if (fones) p.add(faixa(.29, s * 2.08, s * PI, -.012, .05), ESCURO); } // fivelas e tira; com o fone, a tira some debaixo dele
      const x = { fones: .425, chapeu: .475 }[com.cabeca] || .368; p.add(tubo([[.055, -.148, -.268], [.15, -.165, -.27], [fones ? .33 : .29, fones ? -.175 : -.14, -.19], [x, fones ? -.06 : -.03, -.05], [x, .16, 0], [x - .005, .36, .025]], .023), BRANCO).add(new RoundedBoxGeometry(.075, .034, .045, 3, .014), ESCURO, .045, -.146, -.262, 0, -.15); // o tubo passa por fora do que houver na cabeça
      for (let i = 0; i < 5; i++) p.add(anel(.024, .006, PI * 2, 16), A, x, .02 + i * .022, -.036 + i * .006, PI / 2); p.add(cil(.03, .03, .085, 20), A, x - .005, .375, .026, .1).add(cil(.031, .031, .018, 20), BRANCO, x - .005, .366, .0255, .1);
      return [p.malha(), L.malha(lente)];
    } },
    estrelas: { nome: 'Star Shades', monta(p, par, com) { const y = -.012; for (const s of [-1, 1]) p.add(estrela(.112), A, s * .115, y, -.274, 0, s * -.36).add(estrela(.066), ESCURO, s * .121, y, -.291, 0, s * -.36); p.add(tubo([[-.04, y + .01, -.287], [.04, y + .01, -.287]], .014), A); hastes(p, A, y, com); return [p.malha()]; } },
  },
  costas: {
    mochila: { nome: 'Backpack', monta(p) { p.add(new RoundedBoxGeometry(.42, .46, .2, 5, .085), A, 0, .37, .4).add(new RoundedBoxGeometry(.3, .19, .1, 4, .045), BRANCO, 0, .27, .5).add(new RoundedBoxGeometry(.43, .05, .21, 3, .022), BRANCO, 0, .475, .4).add(anel(.05, .014, PI), ESCURO, 0, .59, .4); for (const s of [-1, 1]) p.add(tubo([[s * .16, .53, .33], [s * .16, .61, .17], [s * .16, .655, 0], [s * .165, .6, -.15], [s * .19, .48, -.225], [s * .25, .33, -.23], [s * .375, .21, -.06], [s * .335, .2, .16], [s * .19, .22, .33]], .022), BRANCO); return [p.malha()]; } },
    asas: { nome: 'Wings', monta(p, par) { const asa = (l, w) => { const f = new THREE.Shape(); f.moveTo(0, 0); f.bezierCurveTo(l * .3, w * .5, l * .85, w * .75, l, w * .1); f.bezierCurveTo(l * 1.05, -w * .35, l * .5, -w * .5, 0, 0); return new THREE.ShapeGeometry(f, 14); }; const L = [-1, 1].map(s => { const a = new Pecas(par), b = new Pecas(par), G = new THREE.Group(); for (const [l, w, z, y] of [[.78, .4, .42, .05], [.58, .34, -.35, -.03]]) { a.add(asa(l, w), tom(par, 1, .3), 0, y, 0, 0, 0, z); b.add(tubo([[0, 0, 0], [l * .45, w * .36, 0], [l * .97, w * .17, 0]], .011), A, 0, y, 0, 0, 0, z); } G.add(a.malha(membrana), b.malha()); if (s < 0) G.scale.x = -1; G.position.set(s * .05, .42, .3); return G; }); p.add(new THREE.CapsuleGeometry(.045, .16, 6, 14), A, 0, .42, .29); return [p.malha(), ...L]; }, mexe(g, t, dt, s) { const v = .32 + Math.sin(t * (3 + s.sp * 1.2) + 0) * (.12 + Math.min(.2, s.sp * .012)) + (s.ar ? Math.sin(t * 34) * .22 * s.ar : 0); g.children[1].rotation.y = v; g.children[2].rotation.y = -v; } },
    boia: { nome: 'Swim Ring', monta(p) { for (let i = 0; i < 8; i++) p.add(new THREE.TorusGeometry(.385, .1, 18, 8, PI / 4), i % 2 ? A : BRANCO, 0, .12, 0, PI / 2, 0, i * PI / 4); return [p.malha()]; }, mexe(g, t, dt, s) { g.rotation.set(s.dz * -.12 + Math.sin(t * 2.1) * .015, 0, s.dx * .12); } },
  },
};
const lenteEscura = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.8, iridescence: .7, iridescenceIOR: 1.6, side: THREE.DoubleSide });
export const LUGARES = Object.keys(ACESSORIOS), PADRAO = { cor: null, cabeca: '', rosto: '', costas: '', tomcabeca: null, tomrosto: null, tomcostas: null }; // cor nula: azul nas hordas; no Versus, a primeira que ninguém escolheu. tom…: a cor de cada acessório, em TONS; nulo, a que contrasta com o corpo
// o que vem da rede ou do disco só passa se existir na lista
const numero = (n, L) => Number.isInteger(n) && L[n] ? n : null;
export const limpaVisual = v => ({ cor: corValida(v?.cor) ? v.cor : null, ...Object.fromEntries(LUGARES.map(l => ['tom' + l, numero(v?.['tom' + l], TONS)])), ...Object.fromEntries(LUGARES.map(l => [l, !SO_COR && typeof v?.[l] === 'string' && Object.hasOwn(ACESSORIOS[l], v[l]) ? v[l] : ''])) });
export const corViva = () => livre(new THREE.Color().setHSL(Math.random(), .55 + Math.random() * .45, .42 + Math.random() * .28).getHex());
export const sorteiaVisual = () => { const um = L => L[Math.random() * L.length | 0]; const cor = um(CORES.map((_, i) => i)), tons = TONS.map((_, i) => i).filter(i => TONS[i].nome !== CORES[cor].nome); return { cor, ...Object.fromEntries(LUGARES.map(l => ['tom' + l, um([null, um(tons)])])), ...Object.fromEntries(LUGARES.map(l => [l, um(['', ...Object.keys(ACESSORIOS[l]), ...Object.keys(ACESSORIOS[l])])])) }; };
const geis = new Map(); export const gelDe = cor => { let m = geis.get(cor); if (!m) { for (const k of geis.keys()) { if (geis.size < 40) break; if (k >= LIVRE) { geis.get(k).dispose(); geis.delete(k); } } geis.set(cor, m = gelMaterial(paletaDe(cor).gel)); } return m; }; // só ficam as 40 mais recentes
let prova; export const gelProva = cor => { const t = paletaDe(cor).gel; return prova ? prova.tinge(t) : prova = gelMaterial(t); }; // a do seletor de cor, enquanto se arrasta: um material só
const parDe = (v, l, id, cor) => TONS[v['tom' + l]]?.hex ?? ACESSORIOS[l][id]?.auto ?? paletaDe(cor).par; // auto: a cor natural de um acessório, como o dourado da coroa
const cria = (lugar, id, par, com = {}) => { const a = ACESSORIOS[lugar][id], g = new THREE.Group(); g.add(...a.monta(new Pecas(par), par, com)); g.userData.mexe = a.mexe; return g; };
const solta = g => { g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); };
// veste um boneco: só refaz o que mudou
export function veste(rig, v, cor) {
  const R = rig.visual ||= {}; rig.folga = v.costas === 'boia' ? .13 : 0; /* a boia afasta os braços soltos */ for (const l of LUGARES) { const par = parDe(v, l, v[l], cor), k = v[l] ? v[l] + par + (l === 'rosto' ? v.cabeca : '') : ''; if (R[l]?.k === k) continue; if (R[l]?.g) solta(R[l].g); R[l] = { k, g: null }; if (k) { R[l].g = cria(l, v[l], par, v); (l === 'costas' ? rig.parts.torso : rig.parts.head).add(R[l].g); } }
}
export function mexe(rig, dt, s) { for (const l in rig.visual) { const g = rig.visual[l].g; g?.userData.mexe?.(g, s.t, dt, s); } }
export const despe = rig => { for (const l in rig.visual) if (rig.visual[l].g) solta(rig.visual[l].g); rig.visual = null; };
// miniaturas dos acessórios para a tela de personalização, na cor em que o boneco os usaria
export function miniaturas(renderer, env, lugar, v, cor) {
  const N = 176, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .1, 20), rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), px = new Uint8Array(N * N * 4), old = renderer.getRenderTarget(), tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate, ca = renderer.getClearAlpha(), cc = renderer.getClearColor(new THREE.Color()); sc.environment = env; const luz = new THREE.DirectionalLight(0xffffff, 2.6); luz.position.set(-2, 4, lugar === 'costas' ? 3 : -3); sc.add(luz); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false;
  const out = {}; for (const id in ACESSORIOS[lugar]) {
    const g = cria(lugar, id, parDe(v, lugar, id, cor)); sc.add(g); g.userData.mexe?.(g, .3, 0, { sp: 0, dx: 0, dz: 0, ar: 0 }); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()), f = lugar === 'costas' && id !== 'boia' ? 1 : -1; cam.position.copy(b.center).add(V(-.42, .34, f).normalize().multiplyScalar(b.radius / Math.sin(11 / 57.3) * .9)); cam.lookAt(b.center);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); const k = document.createElement('canvas'); k.width = k.height = N; const x = k.getContext('2d'), d = x.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let a = 0; a < N; a++) { const s = ((N - 1 - y) * N + a) * 4, t = (y * N + a) * 4; for (let e = 0; e < 3; e++) d.data[t + e] = 255 * Math.pow(px[s + e] / 255, 1 / 2.2); d.data[t + 3] = px[s + 3]; } x.putImageData(d, 0, 0); out[id] = k.toDataURL(); solta(g);
  }
  renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh; rt.dispose(); return out;
}
