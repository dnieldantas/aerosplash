// Matilha musical: o cão-chefe e os quatro cães-robôs que ele invoca. Só os modelos, sem comportamento.
// Peças inteiriças e flutuantes, como o personagem; frente em -z, origem no chão. O rosto é uma tela de luzes (veja CARAS).
import * as THREE from 'three';
import { gloss } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
// volume arredondado: p = 2 é um elipsoide e valores maiores aproximam de uma caixa; fn deforma cada ponto
function blob(rx, ry, rz, p = 2.5, fn, w = 30, h = 18) {
  const g = new THREE.SphereGeometry(1, w, h), P = g.attributes.position, v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.divideScalar((Math.abs(v.x) ** p + Math.abs(v.y) ** p + Math.abs(v.z) ** p) ** (1 / p)); if (fn) fn(v); P.setXYZ(i, v.x * rx, v.y * ry, v.z * rz); }
  g.computeVertexNormals(); const N = g.attributes.normal, a = V(), b = V(); for (let r = 0; r <= h; r++) { const i = r * (w + 1), j = i + w; a.fromBufferAttribute(N, i).add(b.fromBufferAttribute(N, j)).normalize(); N.setXYZ(i, a.x, a.y, a.z); N.setXYZ(j, a.x, a.y, a.z); } return g; // emenda invisível
}
const lathe = (pts, n = 32) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(20).map(p => (p.x = Math.max(0, p.x), p)), n);
const friso = (rx, ry, p, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** p + Math.abs(s) ** p) ** (1 / p); return V(c / k * rx, s / k * ry, 0); }), true), 72, r, 7, true); // anel que acompanha a seção do corpo
const geleia = (color, opacity = .62) => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: .16, transparent: true, opacity, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, side: THREE.DoubleSide });
const luz = (color, k = 1.5) => gloss(color, { emissive: color, emissiveIntensity: k });
const M = {}; const mats = () => M.p ? M : Object.assign(M, { p: gloss(0xf3f8fc, { roughness: .16 }), cr: new THREE.MeshPhysicalMaterial({ color: 0xe6eef4, metalness: 1, roughness: .09, clearcoat: 1 }), bk: gloss(0x141c26, { roughness: .2 }), rub: new THREE.MeshPhysicalMaterial({ color: 0x27323e, roughness: .55, clearcoat: .3, side: THREE.DoubleSide }) });

// rosto: 30 x 16 pontos de luz atrás do vidro. Cada cara diz se o ponto (x, y) acende; x e y vão de -1 a 1, y para cima
const olho = (x, y, r = .24, cy = .12) => Math.hypot((Math.abs(x) - .5) * 1.75, y - cy) < r * 1.7;
export const CARAS = {
  calmo: (x, y) => olho(x, y), bravo: (x, y) => olho(x, y, .32, .05) && y < -.32 + Math.abs(x) * 1.05, feliz: (x, y) => { const d = Math.hypot((Math.abs(x) - .5) * 1.75, y + .12); return d < .55 && d > .29 && y > -.08; },
  grave: (x, y) => { const d = Math.hypot(x * 1.75, y); return d < .24 || d > .5 && d < .78; }, agudo: (x, y) => Math.abs(y - Math.sin(x * 9) * .5) < .17, ritmo: (x, y) => { const k = Math.round((x + 1) * 3.5), h = [.35, .8, .5, 1, .65, .9, .45, .7][k] || 0; return Math.abs((x + 1) * 3.5 - k) < .36 && y < h * 1.7 - .9 && y > -.9; },
  coro: (x, y) => { const X = x * 1.35, Y = y * .95 + .08; return (X * X + Y * Y - .3) ** 3 < X * X * Y * Y * Y * 1.6; }
};
function tela(cor) {
  const c = document.createElement('canvas'); c.width = 480; c.height = 256; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const hex = '#' + new THREE.Color(cor).getHexString();
  const draw = f => { x.fillStyle = '#000'; x.fillRect(0, 0, 480, 256); for (let j = 0; j < 16; j++) for (let i = 0; i < 30; i++) { const on = f((i - 14.5) / 14.5, (7.5 - j) / 7.5), X = i * 16 + 8, Y = j * 16 + 8; x.globalAlpha = on ? 1 : .13; x.fillStyle = hex; x.beginPath(); x.arc(X, Y, on ? 6.6 : 3.4, 0, 7); x.fill(); if (on) { x.globalAlpha = .75; x.fillStyle = '#fff'; x.beginPath(); x.arc(X, Y, 3.1, 0, 7); x.fill(); } } x.globalAlpha = 1; t.needsUpdate = true; };
  return { mat: new THREE.MeshPhysicalMaterial({ color: 0x05090f, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.5 }), draw };
}
// visor: um recorte da própria superfície da cabeça, um pouco para fora, com a tela esticada nele
function visor(rx, ry, rz, p, ax, y0, y1, out = 1.025) {
  const W = 28, H = 16, pos = [], uv = [], ix = [], raio = Math.min(1, .5); for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
    let u = i / W * 2 - 1, v = j / H * 2 - 1; const U = u * Math.sqrt(1 - v * v * raio * .5), T = v * Math.sqrt(1 - u * u * raio * .72), a = U * ax, d = V(Math.sin(a), y0 + (y1 - y0) * (T + 1) / 2, -Math.cos(a)); // cantos arredondados
    const k = (Math.abs(d.x) ** p + Math.abs(d.y) ** p + Math.abs(d.z) ** p) ** (1 / p), e = 1 - .03 * Math.max(Math.abs(u), Math.abs(v)) ** 10; pos.push(d.x / k * rx * out * e, d.y / k * ry * out * e, d.z / k * rz * out * e); uv.push((U + 1) / 2, (T + 1) / 2); if (i < W && j < H) { const n = j * (W + 1) + i; ix.push(n, n + W + 1, n + 1, n + 1, n + W + 1, n + W + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const peca = (pai, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = !mat.transparent; m.receiveShadow = true; pai.add(m); return m; };
// alto-falante virado para +z: aro cromado, borracha, cone e miolo colorido
function falante(r, cor) {
  const g = new THREE.Group(), m = mats(); peca(g, new THREE.CylinderGeometry(r * 1.03, r * 1.12, r * .7, 40, 1, true).rotateX(Math.PI / 2), gloss(cor), 0, 0, -r * .35); peca(g, new THREE.TorusGeometry(r, r * .1, 8, 40), m.cr); peca(g, lathe([[0, -.3], [.26, -.28], [.62, -.06], [.8, .07], [.96, 0]]).rotateX(Math.PI / 2).scale(r, r, r), m.rub); peca(g, new THREE.TorusGeometry(r * .6, r * .025, 8, 40), luz(cor, 1.1), 0, 0, -r * .03);
  g.miolo = peca(g, new THREE.SphereGeometry(r * .3, 18, 12).scale(1, 1, .6), luz(cor, .5), 0, 0, -r * .2); return g;
}
function pata(cor, r, h) { // origem no chão
  const g = new THREE.Group(), m = mats(); peca(g, lathe([[0, 0], [r * .8, .01 * h], [r * 1.12, .1 * h], [r * 1.08, .3 * h], [r * .88, .6 * h], [r * .92, h - r * .95], [r * .7, h - r * .3], [r * .3, h - r * .03], [0, h]]), m.p); peca(g, blob(r * 1.3, r * .62, r * 1.55, 2.6, v => { if (v.y < 0) v.y *= .6; }), cor.mat, 0, r * .38, -r * .3); peca(g, new THREE.TorusGeometry(r * .9, r * .09, 8, 40), m.cr, 0, h * .6, 0, Math.PI / 2);
  for (const s of [-1, 0, 1]) peca(g, blob(r * .3, r * .26, r * .34, 2.3), m.p, s * r * .62, r * .3, -r * (s ? 1.5 : 1.68)); return g;
}
const helice = (r, cor, n = 5) => { // orelha em disco, que gira
  const g = new THREE.Group(), m = mats(), s = new THREE.Shape(); s.moveTo(0, .12); s.bezierCurveTo(.34, .3, .42, .75, .12, .95); s.bezierCurveTo(-.12, .9, -.16, .5, 0, .12); const k = new THREE.ExtrudeGeometry(s, { depth: .03, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 8 }).scale(r, r, r); peca(g, new THREE.TorusGeometry(r, r * .085, 8, 40), m.p); peca(g, new THREE.TorusGeometry(r * .9, r * .03, 8, 40), luz(cor, 1.1)); g.pas = new THREE.Group(); g.add(g.pas); for (let i = 0; i < n; i++) peca(g.pas, k, geleia(cor, .72), 0, 0, 0, 0, .3, i / n * TAU); peca(g.pas, new THREE.SphereGeometry(r * .2, 18, 12).scale(1, 1, .8), m.cr, 0, 0, r * .03); return g;
};

// w, h, l: largura, altura e comprimento do corpo; leg: altura das patas; r: grossura delas
export const CAES = {
  grave: { nome: 'Bass', cor: 0x1a7dff, w: .43, h: .37, l: .5, leg: .5, r: .155, cab: 1.12 }, agudo: { nome: 'Treble', cor: 0xffb000, w: .28, h: .27, l: .43, leg: .72, r: .108, cab: .9 },
  ritmo: { nome: 'Beat', cor: 0x54d414, w: .31, h: .24, l: .64, leg: .5, r: .11, cab: .92 }, coro: { nome: 'Choir', cor: 0xff4aa6, w: .4, h: .39, l: .42, leg: .4, r: .13, cab: 1.06 }
};
function cabeca(tipo, cor, k) {
  const g = new THREE.Group(), m = mats(), t = tela(cor), rx = .36 * k, ry = .3 * k, rz = .33 * k, p = 2.6; peca(g, blob(rx, ry, rz, p, v => { v.x *= 1 + .07 * (.2 - v.y); }, 48, 30), m.p); const r = peca(g, visor(rx, ry, rz, p, .98, -.32, .62), t.mat); r.castShadow = false;
  peca(g, blob(.16 * k, .1 * k, .17 * k, 2.4), m.p, 0, -.155 * k, -.33 * k); peca(g, blob(.062 * k, .045 * k, .045 * k, 2.2), luz(cor, .35), 0, -.105 * k, -.485 * k); peca(g, new THREE.TorusGeometry(.045 * k, .008 * k, 6, 16, Math.PI).rotateZ(Math.PI), m.bk, 0, -.165 * k, -.492 * k, 0, 0, tipo === 'chefe' ? Math.PI : 0); g.tela = t; t.draw(CARAS.calmo); g.or = []; return g;
}
function orelhas(tipo, c, cor, k) {
  const m = mats(), J = geleia(cor, .8), L = gloss(cor); for (const s of [-1, 1]) {
    const o = new THREE.Group(); c.add(o); c.or.push(o);
    if (tipo === 'grave') { o.position.set(s * .4 * k, .2 * k, .03); o.rotation.set(.1, 0, s * .22); peca(o, blob(.085 * k, .29 * k, .17 * k, 2.4, v => { v.z *= .82 - .3 * v.y; }), L, 0, -.2 * k, 0); peca(o, blob(.05 * k, .19 * k, .1 * k, 2.3), m.p, s * .052 * k, -.23 * k, 0); } // caídas e pesadas
    if (tipo === 'agudo') { o.position.set(s * .2 * k, .22 * k, .06); o.rotation.set(-.12, 0, -s * .24); peca(o, lathe([[.035, 0], [.05, .1], [.055, .3], [.085, .47], [.17, .6], [.185, .615], [.165, .6], [.07, .45], [.0, .36]]).scale(k, k, k), new THREE.MeshPhysicalMaterial({ ...{ color: cor, roughness: .22, clearcoat: 1, side: THREE.DoubleSide } })); peca(o, new THREE.TorusGeometry(.18 * k, .016 * k, 8, 40), m.cr, 0, .61 * k, 0, Math.PI / 2); peca(o, new THREE.SphereGeometry(.05 * k, 18, 12), luz(cor, 1.6), 0, .48 * k, 0); } // cornetas
    if (tipo === 'ritmo') for (let i = 0; i < 3; i++) { o.position.set(s * .25 * k, .17 * k, .1 * k); o.rotation.set(1.0, 0, -s * .3); peca(o, blob(.028 * k, (.34 - i * .07) * k, .075 * k, 2.2, v => { v.z *= 1 - .45 * v.y; }), i ? J : L, s * i * .05 * k, (.25 - i * .05) * k, i * .075 * k, 0, 0, -s * i * .12); } // lâminas para trás
    if (tipo === 'coro') { o.position.set(s * .43 * k, .1 * k, .02); o.rotation.set(0, s * (Math.PI / 2 - .42), 0); o.add(c.disco = helice(.26 * k, cor)); }
  }
}
export function makeDog(tipo) {
  const D = CAES[tipo], g = new THREE.Group(), m = mats(), cor = { hex: D.cor, mat: gloss(D.cor) }, y = D.leg + D.h * .72, corpo = g.corpo = new THREE.Group(); corpo.position.y = y; g.add(corpo); g.tipo = tipo;
  peca(corpo, blob(D.w, D.h, D.l, 2.5, v => { const a = 1 - .13 * v.z; v.x *= a; v.y *= a; }, 48, 30), m.p); for (const z of [-.42, .46]) { const q = (1 - Math.abs(z) ** 2.5) ** .4 * (1 - .13 * z); peca(corpo, friso(D.w * q * 1.005, D.h * q * 1.005, 2.5, .017), z < 0 ? cor.mat : m.cr, 0, 0, z * D.l); }
  g.patas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([s, f]) => { const p = pata(cor, D.r, D.leg * 1.06); p.position.set(s * (D.w * .82 + D.r * .35), 0, f * D.l * .64); g.add(p); return p; });
  const k = D.cab, c = g.cabeca = cabeca(tipo, D.cor, k); c.position.set(0, y + D.h * .55 + .34 * k, -D.l * .9 - .08); g.add(c); orelhas(tipo, c, D.cor, k); peca(corpo, new THREE.TorusGeometry(.17, .045, 8, 40), cor.mat, 0, D.h * .72, -D.l * .72, 1.0);
  const r = g.rabo = new THREE.Group(); r.position.set(0, D.h * .45, D.l * .93); r.rotation.x = .55; corpo.add(r); peca(r, new THREE.CapsuleGeometry(.022, .2, 6, 14), m.cr, 0, .13, 0); peca(r, new THREE.SphereGeometry(.075, 18, 12), luz(D.cor, .9), 0, .31, 0);
  if (tipo === 'grave') for (const s of [-1, 1]) { const f = falante(.25, D.cor); f.position.set(s * (D.w + .115), 0, .03); f.rotation.y = s * Math.PI / 2; corpo.add(f); }
  if (tipo === 'agudo') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) peca(corpo, new THREE.TorusGeometry(.036 + i * .032, .008, 8, 32), i ? cor.mat : luz(D.cor, 1.4), s * D.w * 1.0, .02, .02, 0, Math.PI / 2, 0);
  if (tipo === 'ritmo') for (let i = 0; i < 3; i++) { const z = (i - 1) * .29 + .06, h = D.h * (1 - Math.abs(z / D.l) ** 2.5) ** .4 * (1 - .13 * z / D.l); peca(corpo, new THREE.CylinderGeometry(.12, .13, .06, 40), m.cr, 0, h, z); peca(corpo, blob(.105, .035, .105, 2.4), luz(D.cor, i === 1 ? 1.5 : .55), 0, h + .032, z); } // tambores
  if (tipo === 'coro') { const h = g.halo = new THREE.Group(); h.position.set(0, .05, 0); corpo.add(h); h.rotation.x = .16; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, b = i % 3; peca(h, new THREE.SphereGeometry([.085, .055, .068][b], 18, 12), geleia([D.cor, 0xffc4e6, 0xb06cff][b], .72), Math.cos(a) * .7, Math.sin(a * 2) * .05, Math.sin(a) * .7); } peca(h, new THREE.TorusGeometry(.7, .012, 8, 40), luz(0xffb6de, .9), 0, 0, 0, Math.PI / 2); } // esferas que protegem
  return g;
}
// o chefe: cada ombro tem a cor e o sinal de um dos cães, e acende para mostrar qual ele está chamando
export function makeChefe() {
  const g = new THREE.Group(), m = mats(), T = ['grave', 'agudo', 'ritmo', 'coro'], corpo = g.corpo = new THREE.Group(); corpo.position.y = 1.5; g.add(corpo); peca(corpo, blob(.62, .55, .95, 2.6, v => { const a = 1 - .16 * v.z; v.x *= a; v.y *= a; }, 56, 36), m.p); for (const z of [-.36, .5]) { const q = (1 - Math.abs(z) ** 2.6) ** (1 / 2.6) * (1 - .16 * z); peca(corpo, friso(.62 * q * 1.005, .55 * q * 1.005, 2.6, .024), m.cr, 0, 0, z * .95); }
  g.modulos = T.map((t, i) => { const s = i % 2 ? 1 : -1, f = i < 2 ? -1 : 1, D = CAES[t], cor = { mat: gloss(D.cor) }, o = new THREE.Group(); o.position.set(s * .8, 0, f * .6); g.add(o); const p = pata(cor, .26, 1.1); o.add(p); const b = new THREE.Group(); b.position.set(s * .06, 1.42, 0); b.rotation.set(0, -s * (f < 0 ? .95 : 1.75), 0); o.add(b); peca(b, blob(.4, .4, .38, 2.4), cor.mat); const tl = tela(D.cor), v = peca(b, visor(.4, .4, .38, 2.4, .85, -.42, .5, 1.035), tl.mat); v.castShadow = false; tl.draw(CARAS[t]); peca(b, friso(.4, .4, 2.4, .02), m.cr); b.tela = tl; return b; });
  const f = g.peito = falante(.33, 0x2fd6ff); f.position.set(0, -.04, -1.17); f.rotation.y = Math.PI; corpo.add(f);
  const c = g.cabeca = cabeca('chefe', 0x35e0ff, 2); c.position.set(0, 2.5, -1.2); c.rotation.x = -.06; g.add(c); peca(corpo, blob(.27, .3, .27, 2.3), m.cr, 0, .5, -.68, -.4);
  const col = peca(corpo, new THREE.TorusGeometry(.42, .085, 8, 40), gloss(0xffc21a, { metalness: .6 }), 0, .4, -.66, 1.05); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; peca(col, new THREE.ConeGeometry(.06, .17, 18), m.cr, Math.cos(a) * .53, Math.sin(a) * .53, 0, 0, 0, a - Math.PI / 2); } // coleira de líder
  for (const s of [-1, 1]) { const o = helice(.56, s < 0 ? 0x1a9dff : 0xff4aa6, 6); o.position.set(s * .86, .34, .06); o.rotation.set(0, s * (Math.PI / 2 - .6), 0); c.add(o); c.or.push(o); }
  g.barras = []; for (let i = 0; i < 7; i++) { const z = -.38 + i * .19, h = [.2, .34, .5, .62, .48, .34, .2][i], q = .55 * (1 - Math.abs(z / .95) ** 2.6) ** (1 / 2.6) * (1 - .16 * z / .95), k = new THREE.Color().setHSL([.58, .52, .44, .3, .13, .04, .92][i], 1, .55); g.barras.push(peca(corpo, blob(.11, h / 2, .062, 3.2), geleia(k, .85), 0, q + h * .36, z)); } // equalizador nas costas
  const r = g.rabo = new THREE.Group(); r.position.set(0, .3, .86); corpo.add(r); T.forEach((t, i) => peca(r, new THREE.SphereGeometry(.15 - i * .022, 18, 12), luz(CAES[t].cor, .55), 0, .12 + i * .2, .1 + i * .1 - i * i * .012)); return g;
}
