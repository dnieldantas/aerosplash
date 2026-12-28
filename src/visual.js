/* O visual do boneco: a cor do corpo e até três acessórios (cabeça, rosto e costas). Cada acessório muda o contorno do boneco, para as pessoas
   se distinguirem de longe, e não muda nada no jogo: o alvo dos tiros continua sendo o corpo.
   Para criar um acessório, basta uma linha em ACESSORIOS: monta(p) junta as peças, e a cor A vira a que mais contrasta com o corpo. */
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
const A = 'par', BRANCO = 0xf6fbff, ESCURO = 0x1d2a34, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

// junta peças numa malha só, com a cor em cada vértice: um acessório inteiro custa um ou dois desenhos
class Pecas {
  constructor(par) { this.par = par; this.g = []; }
  add(geo, cor, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(cor === A ? this.par : cor), k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set([c.r, c.g, c.b], i * 3);
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z); this.g.push(g); return this;
  }
  malha(m = opaco) { const o = new THREE.Mesh(mergeGeometries(this.g), m); o.castShadow = m === opaco; o.receiveShadow = m === opaco; o.frustumCulled = false; return o; }
}
const opaco = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .26, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide });
const lente = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: .68, roughness: .04, clearcoat: 1, envMapIntensity: 1.7, depthWrite: false, side: THREE.DoubleSide });
const esfera = (r, a = 24, b = 16, ...x) => new THREE.SphereGeometry(r, a, b, ...x), cil = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), anel = (r, t, arco = PI * 2, n = 36) => new THREE.TorusGeometry(r, t, 12, n, arco), tubo = (L, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(p => V(...p))), 24, r, 10), torno = L => new THREE.LatheGeometry(L.map(p => new THREE.Vector2(...p)), 36);
const estrela = r => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, q = i % 2 ? r * .5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .015, bevelEnabled: true, bevelSize: .014, bevelThickness: .01, bevelSegments: 3 }); };
const aba = (w, l) => { const g = esfera(1, 28, 10, PI, PI).scale(w, .02, l), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - (p.getX(i) / w) ** 2 * .05); g.computeVertexNormals(); return g; };
const hastes = (p, cor) => { for (const s of [-1, 1]) p.add(tubo([[s * .19, .03, -.215], [s * .275, .035, -.11], [s * .285, .03, .06]], .012), cor); return p; }; // pernas dos óculos

/* Origem de cada lugar. Cabeça e rosto: o centro da cabeça, de raio .275; costas: a base do tronco, que tem .68 de altura. A frente é -z.
   mexe(grupo, t, dt, s): o que se move sozinho; s: { sp velocidade, dx e dz inclinação do corpo, ar } */
export const ACESSORIOS = {
  cabeca: {
    fones: { nome: 'Headphones', monta(p) { p.add(anel(.318, .034, PI), A); for (const s of [-1, 1]) p.add(cil(.12, .135, .08), A, s * .315, 0, 0, 0, 0, PI / 2).add(cil(.09, .09, .05), ESCURO, s * .275, 0, 0, 0, 0, PI / 2).add(anel(.075, .02), BRANCO, s * .358, 0, 0, 0, PI / 2); return [p.malha()]; } },
    bone: { nome: 'Cap', monta(p) { p.add(esfera(.296, 28, 14, 0, PI * 2, 0, PI * .5).scale(1, .95, 1), A, 0, .1).add(aba(.225, .25), BRANCO, 0, .118, -.2, .16).add(esfera(.03), BRANCO, 0, .385).add(anel(.29, .012), BRANCO, 0, .105, 0, PI / 2); return [p.malha()]; } },
    gorro: { nome: 'Beanie', monta(p) { p.add(esfera(.298, 28, 14, 0, PI * 2, 0, PI * .5).scale(1, 1.05, 1), A, 0, .09).add(anel(.278, .04).scale(1, 1, 1.35), BRANCO, 0, .13, 0, PI / 2); for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4; p.add(esfera(.034, 8, 6), BRANCO, Math.cos(a) * r * .058, .42 + y * .058, Math.sin(a) * r * .058); } return [p.malha()]; } },
    helice: { nome: 'Propeller', monta(p, par) { for (let i = 0; i < 6; i++) p.add(esfera(.294, 8, 14, i * PI / 3, PI / 3, 0, PI * .5).scale(1, .86, 1), i % 2 ? A : BRANCO, 0, .11); p.add(aba(.2, .19), BRANCO, 0, .125, -.2, .16).add(cil(.012, .016, .1, 10), ESCURO, 0, .4); const h = new Pecas(par); for (const s of [-1, 1]) h.add(esfera(1, 16, 8).scale(.15, .009, .045), A, s * .14, 0, 0, s * .35); const m = h.add(esfera(.032), BRANCO).malha(); m.position.y = .455; return [p.malha(), m]; }, mexe(g, t, dt, s) { const h = g.children[1]; h.rotation.y += dt * (2.5 + s.sp * 2.6 + s.ar * 16); } },
    broto: { nome: 'Sprout', monta(p) { p.add(tubo([[0, .25, 0], [.012, .35, 0], [-.008, .45, 0]], .018), 0x4fae14); for (const s of [-1, 1]) { const f = esfera(1, 20, 12).scale(.16, .02, .085), q = f.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / .16; q.setY(i, q.getY(i) + (1 - x * x) * .035); q.setZ(i, q.getZ(i) * (1 - s * x * .45)); } f.computeVertexNormals(); p.add(f, s < 0 ? 0x7ed321 : 0x5fc41a, s * .145 - .005, .485, 0, 0, 0, s * .42); } return [p.malha()]; }, mexe(g, t, dt, s) { g.rotation.set(s.dz * -.35 + Math.sin(t * 2.3) * .05, 0, s.dx * .35 + Math.sin(t * 1.7) * .07); } },
    coroa: { nome: 'Crown', monta(p) { const O = 0xffb81a; p.add(torno([[.232, 0], [.25, .1], [.262, .1], [.246, 0], [.232, 0]]), O, 0, .2).add(anel(.243, .02), O, 0, .205, 0, PI / 2); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 2, x = Math.cos(a) * .254, z = Math.sin(a) * .254; p.add(new THREE.ConeGeometry(.075, .16, 14).scale(1, 1, .32), O, x, .36, z, 0, -a + PI / 2).add(esfera(.027, 14, 10), BRANCO, x * 1.01, .445, z * 1.01).add(esfera(.026, 14, 10), A, x * 1.03, .255, z * 1.03); } return [p.malha()]; } },
    chapeu: { nome: 'Bucket Hat', monta(p) { p.add(torno([[0, .32], [.15, .318], [.215, .295], [.24, .24], [.285, .09], [.345, .03], [.425, -.035], [.415, -.05], [.33, .01], [.275, .07]]), A, 0, .085).add(torno([[.272, .145], [.288, .092], [.3, .08], [.288, .15]]), BRANCO, 0, .085); return [p.malha()]; } },
  },
  rosto: {
    visor: { nome: 'Visor', monta(p, par) { const L = new Pecas(par), ini = PI * 1.5 - 1.25; p.add(esfera(.297, 40, 6, ini, 2.5, PI * .5 - .3, .045), BRANCO).add(esfera(.297, 40, 6, ini, 2.5, PI * .5 + .13, .035), A); for (const s of [-1, 1]) p.add(new THREE.CapsuleGeometry(.03, .05, 6, 12), A, s * .286, .035, -.06); L.add(esfera(.292, 40, 10, ini, 2.5, PI * .5 - .29, .44), 0x123a5c); const m = L.malha(lenteEscura); return [p.malha(), m]; } },
    oculos: { nome: 'Round Glasses', monta(p, par) { const L = new Pecas(par); for (const s of [-1, 1]) { p.add(anel(.092, .016), A, s * .112, .03, -.262, 0, s * -.36); L.add(new THREE.CircleGeometry(.09, 28), 0xbdeeff, s * .112, .03, -.264, 0, s * -.36); } p.add(tubo([[-.03, .045, -.288], [0, .055, -.297], [.03, .045, -.288]], .012), A); hastes(p, A); return [p.malha(), L.malha(lente)]; } },
    mergulho: { nome: 'Snorkel', monta(p, par) { const L = new Pecas(par), s = new THREE.Shape(); s.absellipse(0, 0, .19, .115, 0, PI * 2); const c = new THREE.EllipseCurve(0, 0, .195, .12).getPoints(40).map(q => V(q.x, q.y + .035, -.31 + q.x * q.x * 2.1)); p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, true), 48, .026, 10, true), A).add(anel(.283, .02).scale(1, 1, 1.6), ESCURO, 0, .035, .0, PI / 2); const g = new THREE.ShapeGeometry(s, 24), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getX(i) ** 2 * 2.1); g.computeVertexNormals(); L.add(g, 0x8fe6ff, 0, .035, -.315); p.add(tubo([[.09, -.15, -.285], [.24, -.14, -.22], [.335, 0, -.05], [.335, .22, .0], [.33, .4, .02]], .026), BRANCO).add(cil(.031, .031, .09, 16), A, .33, .4, .02).add(esfera(.04, 14, 10), ESCURO, .08, -.15, -.28); return [p.malha(), L.malha(lente)]; } },
    estrelas: { nome: 'Star Shades', monta(p) { for (const s of [-1, 1]) p.add(estrela(.125), A, s * .118, .03, -.272, 0, s * -.36).add(estrela(.075), ESCURO, s * .124, .03, -.29, 0, s * -.36); p.add(tubo([[-.04, .04, -.285], [.04, .04, -.285]], .014), A); hastes(p, A); return [p.malha()]; } },
  },
  costas: {
    mochila: { nome: 'Backpack', monta(p) { p.add(new RoundedBoxGeometry(.42, .46, .2, 5, .085), A, 0, .37, .4).add(new RoundedBoxGeometry(.3, .19, .1, 4, .045), BRANCO, 0, .27, .5).add(new RoundedBoxGeometry(.43, .05, .21, 3, .022), BRANCO, 0, .475, .4).add(anel(.05, .014, PI), ESCURO, 0, .59, .4); for (const s of [-1, 1]) p.add(tubo([[s * .16, .56, .32], [s * .19, .635, .08], [s * .2, .52, -.21], [s * .23, .33, -.27], [s * .27, .2, -.14], [s * .22, .2, .3]], .024), BRANCO); return [p.malha()]; } },
    capa: { nome: 'Cape', monta(p, par) { const C = new Pecas(par), g = new THREE.PlaneGeometry(1, 1, 24, 14), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) * 2, v = .5 - q.getY(i), a = u * (1.15 - v * .3), r = .27 + v * .2 + Math.cos(u * 9) * .022 * v; q.setXYZ(i, Math.sin(a) * r, -v * .92, Math.cos(a) * r - .02); } g.computeVertexNormals(); const m = C.add(g, A).malha(); m.position.y = .6; p.add(anel(.215, .03).scale(1.05, 1, 1.4), BRANCO, 0, .6, 0, PI / 2).add(esfera(.04, 16, 12), BRANCO, 0, .585, -.235); return [p.malha(), m]; }, mexe(g, t, dt, s) { const m = g.children[1], k = Math.min(1.05, s.sp * .06 + s.ar * .3); m.rotation.x += (-k * .75 - m.rotation.x) * (1 - Math.exp(-7 * dt)); m.scale.x = 1 + Math.sin(t * (2 + s.sp * .7)) * (.015 + s.sp * .004); m.rotation.y = Math.sin(t * (1.6 + s.sp * .5)) * (.03 + s.sp * .006); } },
    asas: { nome: 'Wings', monta(p, par) { const asa = (l, w) => { const f = new THREE.Shape(); f.moveTo(0, 0); f.bezierCurveTo(l * .3, w * .5, l * .85, w * .75, l, w * .1); f.bezierCurveTo(l * 1.05, -w * .35, l * .5, -w * .5, 0, 0); return new THREE.ShapeGeometry(f, 14); }; const L = [-1, 1].map(s => { const a = new Pecas(par), b = new Pecas(par), G = new THREE.Group(); for (const [l, w, z, y] of [[.78, .4, .42, .05], [.58, .34, -.35, -.03]]) { a.add(asa(l, w), 0xaef2ff, 0, y, 0, 0, 0, z); b.add(tubo([[0, 0, 0], [l * .45, w * .36, 0], [l * .97, w * .17, 0]], .011), A, 0, y, 0, 0, 0, z); } G.add(a.malha(lente), b.malha()); if (s < 0) G.scale.x = -1; G.position.set(s * .05, .42, .3); return G; }); p.add(new THREE.CapsuleGeometry(.045, .16, 6, 14), A, 0, .42, .29); return [p.malha(), ...L]; }, mexe(g, t, dt, s) { const v = .32 + Math.sin(t * (3 + s.sp * 1.2) + 0) * (.12 + Math.min(.2, s.sp * .012)) + (s.ar ? Math.sin(t * 34) * .22 * s.ar : 0); g.children[1].rotation.y = v; g.children[2].rotation.y = -v; } },
    boia: { nome: 'Swim Ring', monta(p) { for (let i = 0; i < 8; i++) p.add(new THREE.TorusGeometry(.42, .115, 18, 8, PI / 4), i % 2 ? A : BRANCO, 0, .16, 0, PI / 2, 0, i * PI / 4); return [p.malha()]; }, mexe(g, t, dt, s) { g.rotation.set(s.dz * -.12 + Math.sin(t * 2.1) * .015, 0, s.dx * .12); } },
  },
};
const lenteEscura = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.8, iridescence: .7, iridescenceIOR: 1.6, side: THREE.DoubleSide });
export const LUGARES = Object.keys(ACESSORIOS), PADRAO = { cor: null, cabeca: '', rosto: '', costas: '' }; // cor nula: azul nas hordas; no Versus, a primeira que ninguém escolheu
// o que vem da rede ou do disco só passa se existir na lista
export const limpaVisual = v => ({ cor: Number.isInteger(v?.cor) && CORES[v.cor] ? v.cor : null, ...Object.fromEntries(LUGARES.map(l => [l, typeof v?.[l] === 'string' && Object.hasOwn(ACESSORIOS[l], v[l]) ? v[l] : ''])) });
export const sorteiaVisual = () => { const um = L => L[Math.random() * L.length | 0]; return { cor: um(CORES.map((_, i) => i)), ...Object.fromEntries(LUGARES.map(l => [l, um(['', ...Object.keys(ACESSORIOS[l]), ...Object.keys(ACESSORIOS[l])])])) }; };
const geis = []; export const gelDe = cor => geis[cor] ||= gelMaterial(CORES[cor].gel);
const cria = (lugar, id, cor) => { const a = ACESSORIOS[lugar][id], g = new THREE.Group(), par = CORES[cor].par; g.add(...a.monta(new Pecas(par), par)); g.userData.mexe = a.mexe; return g; };
const solta = g => { g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); };
// veste um boneco: só refaz o que mudou
export function veste(rig, v, cor) {
  const R = rig.visual ||= {}; for (const l of LUGARES) { const k = v[l] ? v[l] + cor : ''; if (R[l]?.k === k) continue; if (R[l]?.g) solta(R[l].g); R[l] = { k, g: null }; if (k) { R[l].g = cria(l, v[l], cor); (l === 'costas' ? rig.parts.torso : rig.parts.head).add(R[l].g); } }
}
export function mexe(rig, dt, s) { for (const l in rig.visual) { const g = rig.visual[l].g; g?.userData.mexe?.(g, s.t, dt, s); } }
export const despe = rig => { for (const l in rig.visual) if (rig.visual[l].g) solta(rig.visual[l].g); rig.visual = null; };
// miniaturas dos acessórios para a tela de personalização, com a cor de detalhe do corpo escolhido
export function miniaturas(renderer, env, lugar, cor) {
  const N = 176, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .1, 20), rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), px = new Uint8Array(N * N * 4), old = renderer.getRenderTarget(), tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate, ca = renderer.getClearAlpha(), cc = renderer.getClearColor(new THREE.Color()); sc.environment = env; const luz = new THREE.DirectionalLight(0xffffff, 2.6); luz.position.set(-2, 4, lugar === 'costas' ? 3 : -3); sc.add(luz); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false;
  const out = {}; for (const id in ACESSORIOS[lugar]) {
    const g = cria(lugar, id, cor); sc.add(g); g.userData.mexe?.(g, .3, 0, { sp: 0, dx: 0, dz: 0, ar: 0 }); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()), f = lugar === 'costas' && id !== 'boia' ? 1 : -1; cam.position.copy(b.center).add(V(-.42, .34, f).normalize().multiplyScalar(b.radius / Math.sin(11 / 57.3) * .9)); cam.lookAt(b.center);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); const k = document.createElement('canvas'); k.width = k.height = N; const x = k.getContext('2d'), d = x.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let a = 0; a < N; a++) { const s = ((N - 1 - y) * N + a) * 4, t = (y * N + a) * 4; for (let e = 0; e < 3; e++) d.data[t + e] = 255 * Math.pow(px[s + e] / 255, 1 / 2.2); d.data[t + 3] = px[s + 3]; } x.putImageData(d, 0, 0); out[id] = k.toDataURL(); solta(g);
  }
  renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh; rt.dispose(); return out;
}
