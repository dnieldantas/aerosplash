// Matilha musical: os modelos do cão-chefe e dos quatro cães-robôs que ele invoca. O movimento está em canino.js e a luta em matilha.js.
// Brinquedo de plástico brilhante de uma cor só: cabeça chapada com luzes, focinho cromado e orelhas transparentes. As luzes formam o símbolo do som de cada um, e um acessório o identifica de longe. Frente em -z, origem no chão.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gloss } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
// volume arredondado: p = 2 é um elipsoide e valores maiores aproximam de uma caixa; fn deforma cada ponto
function blob(rx, ry, rz, p = 2.5, fn, w = 32, h = 22) {
  const g = new THREE.SphereGeometry(1, w, h), P = g.attributes.position, v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.divideScalar((Math.abs(v.x) ** p + Math.abs(v.y) ** p + Math.abs(v.z) ** p) ** (1 / p)); if (fn) fn(v); P.setXYZ(i, v.x * rx, v.y * ry, v.z * rz); }
  g.computeVertexNormals(); const N = g.attributes.normal, a = V(), b = V(); for (let r = 0; r <= h; r++) { const i = r * (w + 1), j = i + w; a.fromBufferAttribute(N, i).add(b.fromBufferAttribute(N, j)).normalize(); N.setXYZ(i, a.x, a.y, a.z); N.setXYZ(j, a.x, a.y, a.z); } return g; // emenda invisível
}
const M = {}, mats = () => M.cr ? M : Object.assign(M, { cr: new THREE.MeshPhysicalMaterial({ color: 0xeef3f7, metalness: 1, roughness: .1, clearcoat: 1 }), or: new THREE.MeshPhysicalMaterial({ color: 0xe9f8ff, transparent: true, opacity: .42, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, iridescence: .5, emissive: 0xbfeaff, emissiveIntensity: .1, side: THREE.DoubleSide, depthWrite: false }) });
const peca = (pai, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = !mat.transparent; m.receiveShadow = true; pai.add(m); return m; };

// luzes do rosto, [x, y, raio] a partir do centro: alto-falante, onda, equalizador, coração e, no chefe, um disco de cores
const roda = (n, R, r) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * TAU) * R, Math.cos(i / n * TAU) * R, r]);
const LUZES = {
  grave: [[0, 0, .088], ...roda(8, .195, .038)], agudo: [0, .1, 0, -.1, 0, .1, 0].map((y, i) => [(i - 3) * .083, y, .04]), ritmo: [2, 4, 3, 1].flatMap((n, c) => Array.from({ length: n }, (_, i) => [(c - 1.5) * .13, -.15 + i * .1, .043])),
  coro: [[0, .07], [-.09, .15], [.09, .15], [-.185, .1], [.185, .1], [-.17, -.01], [.17, -.01], [-.09, -.1], [.09, -.1], [0, -.18]].map(([x, y]) => [x, y, .04]), chefe: [[0, 0, .1], ...roda(8, .205, .05)]
};
const HX = .4, HY = .47, HZ = .23, HP = 4.2, larg = y => 1 - .07 * y, fundo = y => 1 - .16 * y; // cabeça: mais larga e funda embaixo
const face = (x, y) => { const k = 1 - Math.abs(x / HX / larg(y / HY)) ** HP - Math.abs(y / HY) ** HP; return -HZ * Math.max(0, k) ** (1 / HP) * fundo(y / HY); }; // z da frente da cabeça em (x, y)

// cor: a do plástico; or: ângulo das orelhas (0 para cima, 1.57 para o lado); luz: a cor de cada ponto aceso
export const CAES = {
  grave: { nome: 'Bass', cor: 0x35b4f2, luz: 0xffffff, or: 1.95 }, agudo: { nome: 'Treble', cor: 0xff7a12, luz: 0xfff2b0, or: .5 },
  ritmo: { nome: 'Beat', cor: 0x8fd41e, luz: 0xffffff, or: 1.25 }, coro: { nome: 'Choir', cor: 0xff7cc4, luz: 0xffffff, or: 1.6 }
};
const ARCO = [0xffffff, 0xff3b30, 0xff4aa6, 0xb45cff, 0x2f9bff, 0x28d7e8, 0x43d94a, 0xb8e62e, 0xffe033]; // luzes do chefe
function cao(tipo, { cor, luz, or }, coleira) {
  const chefe = tipo === 'chefe';
  const g = new THREE.Group(), m = mats(), P = gloss(cor, { roughness: .2 }), F = gloss(new THREE.Color(cor).multiplyScalar(chefe ? 2.2 : .72), { roughness: .35 });
  // corpo curto, com a traseira mais baixa, como quem está pronto para saltar
  const corpo = g.corpo = new THREE.Group(); g.add(corpo); peca(corpo, blob(.27, .25, .43, 2.9, v => { v.y -= .16 * v.z; v.x *= 1 - .08 * v.z; }), P, 0, .58, .14); peca(corpo, blob(.17, .17, .17, 2.4), P, 0, .72, -.22);
  const rabo = g.rabo = new THREE.Group(); rabo.position.set(0, .66, .49); corpo.add(rabo); peca(rabo, blob(.05, .12, .05, 2.2, v => { v.x *= 1 - .3 * v.y; v.z *= 1 - .3 * v.y; }), P, 0, .06, .06, .75);
  const eixo = (o, s, x, y, z, r) => { peca(o, new THREE.CylinderGeometry(r, r, .05, 28).rotateZ(Math.PI / 2), P, x, y, z); peca(o, new THREE.TorusGeometry(r * .62, r * .11, 8, 28).rotateY(Math.PI / 2), F, x + s * .027, y, z); peca(o, new THREE.SphereGeometry(r * .3, 14, 10), F, x + s * .018, y, z); };
  g.patas = []; for (const f of [-1, 1]) for (const s of [-1, 1]) { const o = new THREE.Group(); g.add(o); g.patas.push(o);
    if (f < 0) { peca(o, blob(.125, .29, .15, 2.9, v => { const k = 1 - .1 * v.y; v.x *= k; v.z *= k; }), P, s * .335, .34, -.2, .06); peca(o, blob(.14, .1, .2, 2.6, v => { if (v.y < 0) v.y *= .75; }), P, s * .335, .085, -.29); eixo(o, s, s * .445, .5, -.19, .085); }
    else { peca(o, blob(.12, .235, .25, 2.5), P, s * .325, .37, .42, -.35); peca(o, blob(.125, .095, .25, 2.6, v => { if (v.y < 0) v.y *= .75; }), P, s * .335, .083, .33); eixo(o, s, s * .425, .42, .42, .1); } }
  // cabeça grande e chapada
  const c = g.cabeca = new THREE.Group(); c.position.set(0, .95, -.47); c.rotation.x = .1; g.add(c); peca(c, blob(HX, HY, HZ, HP, v => { const y = v.y; v.x *= larg(y); v.z *= fundo(y); }, 56, 40), P);
  const moldura = Array.from({ length: 56 }, (_, i) => { const a = i / 56 * TAU, C = Math.cos(a), S = Math.sin(a), k = (Math.abs(C) ** 4.5 + Math.abs(S) ** 4.5) ** (1 / 4.5), y = S / k * .375, x = C / k * .315 * larg(y / HY); return V(x, y, face(x, y) - .001); }); peca(c, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(moldura, true), 112, .0065, 6, true), F).castShadow = false; // sulco em volta do rosto
  LUZES[tipo].forEach(([x, j, r], n) => { const y = .1 + j, z = face(x, y); peca(c, new THREE.TorusGeometry(r * 1.07, .007, 8, 28), F, x, y, z - .002); const l = peca(c, blob(r, r, .02, 2.3, null, 20, 10), P, x, y, z - .003); l.userData.luz = new THREE.Color(chefe ? ARCO[n] : luz); });
  peca(c, blob(.135, .062, .055, 2.3), m.cr, 0, -.235, face(0, -.235) - .012);
  g.orelhas = [-1, 1].map(s => { peca(c, blob(.085, .1, .085, 2.4), P, s * .27, HY - .005, .02, 0, 0, -s * .35); const o = new THREE.Group(); o.position.set(s * .3, HY + .03, .02); o.rotation.set(0, s * .25, -s * or); c.add(o); if (tipo === 'agudo') { const t = new THREE.LatheGeometry(new THREE.SplineCurve([[.035, 0], [.04, .14], [.055, .28], [.1, .39], [.165, .45]].map(q => new THREE.Vector2(...q))).getPoints(18), 32); peca(o, t, m.or).renderOrder = 2; peca(o, new THREE.TorusGeometry(.165, .013, 8, 36).rotateX(Math.PI / 2), m.cr, 0, .45, 0); peca(o, new THREE.CylinderGeometry(.03, .038, .09, 14), P, 0, .03, 0); return o; } // cornetas
    const e = peca(o, blob(.115, .235, .016, 2.5, v => { v.x *= .74 + .3 * v.y; }, 28, 20), m.or, 0, .27, 0); e.renderOrder = 2; peca(o, new THREE.CylinderGeometry(.03, .038, .09, 14), P, 0, .045, 0); return o; });
  extras(tipo, g, corpo, P, luz); if (coleira) { const col = new THREE.Group(); corpo.add(col); coleira(col); } return junta(tipo, g, P, F);
}
// acessórios: caixas de som, tambores e o anel de notas; o cão agudo já tem as cornetas no lugar das orelhas
function extras(tipo, g, corpo, P, luz) {
  const m = mats(), L = k => gloss(luz, { emissive: luz, emissiveIntensity: k }), escuro = M.esc ||= gloss(0x1d2732, { roughness: .4, side: THREE.DoubleSide });
  if (tipo === 'grave') for (const s of [-1, 1]) { const f = new THREE.Group(); (g.caixas ||= []).push(f); f.position.set(s * .37, .68, .13); f.rotation.set(0, s * Math.PI / 2, 0); corpo.add(f); peca(f, new THREE.CylinderGeometry(.18, .2, .16, 36, 1, true).rotateX(Math.PI / 2), P, 0, 0, -.07); peca(f, new THREE.TorusGeometry(.18, .02, 10, 40), m.cr); peca(f, new THREE.ConeGeometry(.17, .09, 36, 1, true).rotateX(-Math.PI / 2), escuro, 0, 0, -.045); peca(f, new THREE.SphereGeometry(.06, 20, 14), L(.5), 0, 0, -.05); }
  if (tipo === 'ritmo') [-.02, .2, .42].forEach((z, i) => { const y = .8 - z * .13, r = [.12, .105, .09][i]; peca(corpo, new THREE.CylinderGeometry(r, r * 1.05, .1, 32), P, 0, y + .04, z); peca(corpo, new THREE.TorusGeometry(r, .014, 8, 36).rotateX(Math.PI / 2), m.cr, 0, y + .09, z); peca(corpo, blob(r * .92, .025, r * .92, 2.4, null, 24, 10), L(.6), 0, y + .09, z); });
  if (tipo === 'coro') { const h = g.anel = new THREE.Group(); h.position.set(0, .66, .12); h.rotation.x = .14; corpo.add(h); peca(h, new THREE.TorusGeometry(.7, .011, 8, 72).rotateX(Math.PI / 2), L(.7)); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; peca(h, new THREE.SphereGeometry(i % 2 ? .05 : .075, 20, 14), i % 2 ? m.cr : P, Math.cos(a) * .7, 0, Math.sin(a) * .7); } }
}
// Junta as peças de cada parte móvel em uma malha por material: a matilha inteira custa menos do que um cão desmontado custaria.
// O plástico usa cor por vértice (P e F viram um material só) e as luzes guardam em cada vértice a cor e, no quarto canal, o brilho
const matLuz = () => { if (M.luz) return M.luz; const m = M.luz = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .12, clearcoat: 1 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vColor.a * 1.5;'); }; return m; };
const PARTES = g => ({ corpo: g.corpo, rabo: g.rabo, cabeca: g.cabeca, ...Object.fromEntries([...g.patas.map((o, i) => ['pata' + i, o]), ...g.orelhas.map((o, i) => ['orelha' + i, o]), ...(g.caixas || []).map((o, i) => ['caixa' + i, o]), ...(g.anel ? [['anel', g.anel]] : [])]) });
function junta(tipo, g, P, F) {
  const partes = PARTES(g), nos = new Set(Object.values(partes)), pl = gloss(0xffffff, { roughness: .22, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0 }); pl.name = 'plastico'; g.updateMatrixWorld(true);
  for (const nome in partes) {
    const no = partes[nome], inv = no.matrixWorld.clone().invert(), por = new Map(), faixas = [], fora = []; no.name = nome;
    const anda = o => { for (const f of o.children) { if (nos.has(f)) continue; if (f.isMesh) { const l = f.userData.luz, m = l ? matLuz() : f.material === P || f.material === F ? pl : f.material, q = f.geometry.clone().applyMatrix4(inv.clone().multiply(f.matrixWorld)), n = q.attributes.position.count; if (m === pl) { const c = f.material.color, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); } if (l) { q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); faixas.push({ n, cor: l.toArray() }); } if (!por.has(m)) por.set(m, []); por.get(m).push(q); } fora.push(f); anda(f); } };
    anda(no); for (const f of fora) if (!f.isGroup || ![...nos].some(n => n !== no && f.getObjectById(n.id))) f.removeFromParent();
    for (const [m, l] of por) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !m.transparent; o.receiveShadow = true; if (m.transparent) o.renderOrder = 2; if (faixas.length && m === M.luz) { o.name = 'luzes'; o.castShadow = false; o.userData.faixas = faixas; } no.add(o); }
  }
  return g;
}
// cada cão novo divide as malhas com o molde do seu tipo; só as luzes e o brilho do plástico são dele
const moldes = {}, molde = tipo => moldes[tipo] ||= tipo === 'chefe' ? chefao() : cao(tipo, CAES[tipo]);
export function makeDog(tipo) {
  const g = molde(tipo).clone(), n = k => g.getObjectByName(k), lista = k => [0, 1, 2, 3].map(i => n(k + i)).filter(Boolean), l = n('luzes'); g.tipo = tipo;
  Object.assign(g, { corpo: n('corpo'), rabo: n('rabo'), cabeca: n('cabeca'), patas: lista('pata'), orelhas: lista('orelha'), caixas: lista('caixa'), anel: n('anel') }); g.traverse(o => { if (o.material?.name === 'plastico') o.material = g.plastico ||= o.material.clone(); }); // cada um pisca sozinho ao levar tiro
  l.geometry = l.geometry.clone(); const F = l.userData.faixas, A = l.geometry.attributes.color, c = new THREE.Color(); g.nLuzes = F.length;
  // brilho das luzes: p é um número para todas ou uma função do índice; cor troca a de todas. Apagadas ficam cinza
  g.acende = (p = 1, cor = null) => { let v = 0; if (cor !== null) c.set(cor); F.forEach((f, i) => { const k = typeof p === 'number' ? p : p(i), a = Math.min(1, k), [r, G, b] = cor !== null ? [c.r, c.g, c.b] : f.cor; for (const e = v + f.n; v < e; v++) A.setXYZW(v, .27 + (r - .27) * a, .31 + (G - .31) * a, .34 + (b - .34) * a, k); }); A.needsUpdate = true; };
  g.dispose = () => { l.geometry.dispose(); g.plastico.dispose(); }; g.acende(); return g;
}
export const makeChefe = () => makeDog('chefe');
// o chefe: preto, com uma luz de cada cor. Ao invocar, as luzes tomam a cor do cão que ele chama
function chefao() {
  const g = cao('chefe', { cor: 0x0b0d12, or: 1.0 }, col => { const m = mats(), ouro = new THREE.MeshPhysicalMaterial({ color: 0xffc02a, metalness: .85, roughness: .16, clearcoat: 1 }); col.position.set(0, .7, -.17); col.rotation.x = 1.25; peca(col, new THREE.TorusGeometry(.27, .052, 12, 48), ouro);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; peca(col, new THREE.ConeGeometry(.036, .11, 16), m.cr, Math.cos(a) * .35, Math.sin(a) * .35, 0, 0, 0, a - Math.PI / 2); } }); return g;
}
