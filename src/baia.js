/* Sugarloaf Bay: o mapa grande do Versus. É a península da Urca, no Rio de Janeiro, em escala de 1 para 5 (uns 330 por 180 m), com as alturas mais baixas que as reais: o bairro
   na beira da baía, ao norte; o Morro da Urca no meio; o Pão de Açúcar a leste; a Praia Vermelha ao sul; o Morro Cara de Cão, com o forte, a nordeste; e o da Babilônia a sudoeste.
   Eixos: x cresce para leste e z para o sul. Cada morro tem uma trilha, e o bondinho liga a praia aos dois maiores.
   O relevo é calculado uma vez, numa grade, e tanto o desenho quanto as colisões leem essa mesma grade: o pé nunca afunda nem flutua. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cabos, colliders, gloss, groundAt, perto } from './world.js';

const S = 440, N = 321, CEL = S / (N - 1), CHAO = 1, TAU = Math.PI * 2, ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
// a terra firme: cápsulas [x0, z0, x1, z1, raio] que se fundem
const TERRA = [[-138, -30, -62, -46, 40], [-62, -50, 66, -54, 32], [66, -54, 126, -60, 25], [-12, 12, 26, 12, 46], [70, 20, 112, 20, 37], [-140, -14, -124, 56, 37], [-88, 30, -46, 20, 30]];
const PRAIAS = [[-70, 62, 34], [-22, -86, 24], [142, -26, 30]]; // areia em declive suave; no resto da costa, a beira desce logo
// morros: centro, raios, altura e quanto do raio é o topo plano. trilha: [ângulo de saída, quanto gira, meia largura]
const MORROS = [
  { x: 6, z: 14, rx: 54, rz: 37, h: 26, topo: .4, redondo: 1, trilha: [2.75, -3.3, 2.5] }, // Urca
  { x: 110, z: 20, rx: 34, rz: 29, h: 44, topo: .3, redondo: 1, trilha: [3.6, -7.2, 2.3] }, // Pão de Açúcar
  { x: 122, z: -62, rx: 27, rz: 19, h: 12, topo: .5, trilha: [3.3, -2.5, 2.3] }, // Cara de Cão
  { x: -132, z: 56, rx: 34, rz: 27, h: 19, topo: .36, trilha: [-.6, -3.1, 2.4] }, // Babilônia
  { x: 69, z: 16, rx: 17, rz: 17, h: 4.5, topo: .2 }, // o istmo entre os dois maiores
];
const PATAMARES = [[2, -15.5, 4.2, 14]]; // degraus na pedra, alcançados por bolha de pulo: x, z, raio, altura
// ruas: [tipo, meia largura, pontos]. tipo 1 é rua, 2 é calçadão de ondas
const RUAS = [[1, 3, [[-150, -40], [-132, -70], [-112, -73], [-50, -73], [-34, -70], [-6, -70], [10, -73], [62, -75], [92, -70], [96, -58]]], [1, 2.6, [[-148, -44], [-118, -50], [80, -50], [90, -40], [84, -14], [70, -6]]],
  ...[-100, -60, -20, 20, 60].map(x => [1, 2.2, [[x, -73], [x, x === -60 ? -30 : -50]]]), [1, 3, [[-60, -50], [-66, -20], [-72, 10], [-74, 24]]], [1, 2.6, [[-148, -44], [-130, -2], [-112, 14], [-90, 24]]], [2, 9, [[-88, 36], [-54, 36]]], [2, 3.4, [[-92, 46], [-70, 47], [-44, 49]]], [2, 3, [[-46, -77], [-38, -75], [-4, -75], [6, -78]]]];

// redondo: cúpula de granito, que desce a prumo no pé; os outros são colinas
const perfil = (m, r) => { if (!m.redondo) return 1 - ss(r, m.topo, 1); const q = clamp((r - m.topo) / (1 - m.topo), 0, 1); return (1 - q ** 1.9) ** .8; }, torto = a => 1 + .05 * Math.sin(a * 3 + 1) + .03 * Math.sin(a * 7 + 2);
const raioDe = (m, x, z) => { const u = (x - m.x) / m.rx, v = (z - m.z) / m.rz; return Math.hypot(u, v) * torto(Math.atan2(v, u)); };
function bruto(x, z) {
  let d = 1e9; for (const [a, b, c, e, r] of TERRA) { const ex = c - a, ez = e - b, t = clamp(((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez), 0, 1), q = Math.hypot(x - a - ex * t, z - b - ez * t) - r, k = clamp(.5 + .5 * (d - q) / 16, 0, 1); d = d === 1e9 ? q : d * (1 - k) + q * k - 16 * k * (1 - k); }
  d += 1.6 * Math.sin(x * .11 + 1) + 1.3 * Math.sin(z * .13 + x * .05); let p = 0; for (const [a, b, r] of PRAIAS) p = Math.max(p, 1 - ss(Math.hypot(x - a, z - b), r * .55, r));
  const costa = d < 0 ? CHAO : Math.max(-3, CHAO - d * .85), praia = CHAO - ss(d, -13, 15) * 3.6, y = costa + (praia - costa) * p - 5.5 * ss(d, 6, 34);
  let h = 0; for (const m of MORROS) h = Math.max(h, m.h * perfil(m, raioDe(m, x, z))); return y + h * clamp(-d / 5, 0, 1);
}
// pontos da trilha de um morro: sobem em ritmo constante, cada um onde a encosta já tem aquela altura
function trilha(m) {
  const [a0, giro] = m.trilha, L = [], n = 160; for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + giro * t, alvo = Math.min(.995, t); let lo = m.topo, hi = 1.06; for (let k = 0; k < 22; k++) { const q = (lo + hi) / 2; if (perfil(m, q) > alvo) lo = q; else hi = q; } const r = lo / torto(Math.atan2(Math.sin(a), Math.cos(a))); L.push([m.x + Math.cos(a) * r * m.rx, m.z + Math.sin(a) * r * m.rz, CHAO + m.h * t]); } return L;
}
let H = null, trilhas = [];
function grade() {
  if (H) return H; H = new Float32Array(N * N); const perto = new Float32Array(N * N).fill(1e9), alvo = new Float32Array(N * N), larg = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = bruto(i * CEL - S / 2, j * CEL - S / 2);
  const crava = (x, z, y, w, R) => { for (let j = Math.max(0, Math.ceil((z - R + S / 2) / CEL)); j <= Math.min(N - 1, (z + R + S / 2) / CEL); j++) for (let i = Math.max(0, Math.ceil((x - R + S / 2) / CEL)); i <= Math.min(N - 1, (x + R + S / 2) / CEL); i++) { const d = Math.hypot(i * CEL - S / 2 - x, j * CEL - S / 2 - z) - w, k = j * N + i; if (d < perto[k]) { perto[k] = d; alvo[k] = y; larg[k] = R - w; } } };
  trilhas = MORROS.filter(m => m.trilha).map(m => { const L = trilha(m), w = m.trilha[2]; for (const [x, z, y] of L) crava(x, z, y, w, w + 3); return { w, L }; }); for (const [x, z, r, y] of PATAMARES) crava(x, z, y, r, r + 2.5);
  for (let k = 0; k < H.length; k++) if (perto[k] < larg[k]) H[k] += (alvo[k] - H[k]) * (1 - ss(perto[k], 0, larg[k])); return H;
}
// a altura exata da malha desenhada, no triângulo em que o ponto cai
function relevo(x, z) {
  const g = H || grade(), u = (x + S / 2) / CEL, v = (z + S / 2) / CEL, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return -8; const a = u - i, b = v - j, k = j * N + i, B = g[k + N], D = g[k + 1];
  if (a + b < 1) { const A = g[k]; return A + a * (D - A) + b * (B - A); } const C = g[k + N + 1]; return C + (1 - a) * (B - C) + (1 - b) * (D - C);
}
const ingreme = (x, z) => Math.hypot(relevo(x + .7, z) - relevo(x - .7, z), relevo(x, z + .7) - relevo(x, z - .7)) / 1.4;
// o chão em placas de 55 m: a câmera só desenha as que enxerga
function chao(mat) {
  const g = grade(), P = 40, grupo = new THREE.Group(), n = (N - 1) / P, h = (i, j) => g[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
  for (let J = 0; J < n; J++) for (let I = 0; I < n; I++) {
    const pos = [], nor = [], id = []; let alto = -9; for (let j = 0; j <= P; j++) for (let i = 0; i <= P; i++) { const a = I * P + i, b = J * P + j, y = h(a, b), x = h(a - 1, b) - h(a + 1, b), z = h(a, b - 1) - h(a, b + 1), l = Math.hypot(x, 2 * CEL, z); alto = Math.max(alto, y); pos.push(a * CEL - S / 2, y, b * CEL - S / 2); nor.push(x / l, 2 * CEL / l, z / l); if (i < P && j < P) { const k = j * (P + 1) + i; id.push(k, k + P + 1, k + 1, k + P + 1, k + P + 2, k + 1); } }
    if (alto < -5) continue; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(id); const m = new THREE.Mesh(o, mat); m.receiveShadow = true; m.renderOrder = 5; grupo.add(m);
  }
  return grupo;
}
// distância até uma linha quebrada
const ate = (L, x, z) => { let m = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], ex = L[i][0] - a, ez = L[i][1] - b, t = clamp(((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez || 1), 0, 1); m = Math.min(m, Math.hypot(x - a - ex * t, z - b - ez * t)); } return m; };
/* Pintura do chão, no mesmo desenho da sombra de contato (400 m de lado): vermelho é a sombra, verde a terra batida das trilhas, azul a rua; verde e azul juntos, o calçadão. */
let tinta = null; const pintado = (x, z) => { const o = ((z + 200) * tinta.k | 0) * tinta.n + ((x + 200) * tinta.k | 0); return Math.abs(x) < 199 && Math.abs(z) < 199 && Math.max(tinta.d[o * 4 + 1], tinta.d[o * 4 + 2]) > 90; };
function pinta(ao, n) {
  const d = new Uint8Array(n * n * 4), k = n / 400, risca = (L, w, g, b) => { for (let s = 1; s < L.length; s++) { const [x0, z0] = L[s - 1], [x1, z1] = L[s], R = w + .8, i0 = Math.max(0, (Math.min(x0, x1) - R + 200) * k | 0), i1 = Math.min(n - 1, (Math.max(x0, x1) + R + 200) * k), j1 = Math.min(n - 1, (Math.max(z0, z1) + R + 200) * k); for (let j = Math.max(0, (Math.min(z0, z1) - R + 200) * k | 0); j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = 255 * (1 - ss(ate([L[s - 1], L[s]], i / k - 200, j / k - 200), w - .35, w + .35)), o = (j * n + i) * 4; if (q < 1) continue; if (g) d[o + 1] = Math.max(d[o + 1], q); else if (d[o + 1]) d[o + 1] = Math.min(d[o + 1], 255 - q); if (b) d[o + 2] = Math.max(d[o + 2], q); } } };
  for (const t of trilhas) risca(t.L, t.w - .5, 1, 0); for (const [t, w, L] of RUAS) risca(L, w, t === 2, 1); for (let i = 0; i < n * n; i++) { d[i * 4] = ao[i]; d[i * 4 + 3] = 255; } tinta = { d, n, k }; return d;
}

// ---------- construções ----------
// sobrado de dois andares: sala que se atravessa, escada por fora e terraço. vira: gira meia volta
function casa(o, X, Z, cor, vira = false) {
  const s = vira ? -1 : 1, x = X * s, z = Z * s, m = o.m, G = o.y, A = G + 3.9, T = A + .4, y = G + .07, h = A - y + .05; o.vira = vira;
  o.novo(); o.solido(x, z, 5.1, 5.3, G - .6, G + .12, .8, { piso: 1 }); o.caixa(x, z, 5.1, 5.3, G - .58, .7, .8, m.deck);
  o.parede(x + 4.9, z - 5, x + 4.9, z + 5, y, h, [[.9, 3.4, 1, 2.6], [5.2, 8, 0, 2.8]]); o.parede(x - 4.9, z - 5, x - 4.9, z + 5, y, h, [[2, 4.8, 0, 2.8], [6.4, 9, 1, 2.6]]); o.parede(x - 4.9, z - 5, x + 4.9, z - 5, y, h, [[1, 3.4, 1, 2.6]]); o.parede(x - 4.9, z + 5, x + 4.9, z + 5, y, h, [[1, 3.4, 1, 2.6], [5.8, 8.4, 0, 2.8]]);
  o.laje(x, z, 5.2, 5.4, T, { r: .9, piso: m.deck, cor }); o.escada(x - 4.2, z - 6.45, 'x', 1.9, G, T); o.laje(x + 3.15, z - 6.35, 1.45, 1.05, T, { r: .1, piso: m.deck, cor }); o.bloco(x + 5.1, z, .16, 3.4, 1, { y: T, r: .15, cor }); o.guarda(x - 4.8, z - 5.2, x + 1.6, z - 5.2, T); o.guarda(x - 5.1, z - 4.6, x - 5.1, z + 4.8, T);
  for (const u of [-3.4, 3.4]) o.coluna(x + u, z + 3.6, .18, T, T + 2.8); for (const u of [-3.4, 3.4]) o.coluna(x + u, z - 1.6, .18, T, T + 2.8); o.laje(x, z + 1, 4.2, 3.4, T + 3.1, { esp: .3, r: 1.3, piso: m.lawn, cor }); o.novo(); o.bloco(x - .2, z + .6, .45, 1.6, 1.1, { cor, y: G + .12 }); o.vira = false;
}
// prédio cheio, com faixas de janela e jardim em cima: paredes longas para correr
function predio(o, x, z, hx, hz, h, cor) { o.novo(); o.bloco(x, z, hx, hz, h, { cor, r: 1.3, topo: o.m.lawn }); for (let y = 1.1; y < h - 1.4; y += 2.6) o.faixa(x, z, hx, hz, o.y + y, 1.3, o.m.janela, 1.1);
  // montantes nas janelas, porta com marquise e, nos altos, um andar recuado no telhado, que também serve de cobertura
  const G = o.y, n = Math.round(hx / 1.1); for (const s of [-1, 1]) { for (let i = -n + 1; i < n; i++) o.poe(new THREE.BoxGeometry(.09, h - 1.2, .12), o.m.white, x + i * (hx - 1.2) / n, G + (h - .4) / 2 + .2, z + s * hz); o.poe(new THREE.BoxGeometry(1.9, 2.5, .1), o.m.janela, x, G + 1.25, z + s * (hz + .03)); o.caixa(x, z + s * (hz + .55), 1.5, .65, G + 2.7, .2, .5, cor); } if (h > 8) o.bloco(x - hx * .25, z, hx * .48, hz * .5, 1.7, { cor, r: .8, y: G + h, topo: o.m.lawn });
}
// barco de passeio: casco, cabine de vidro e toldo
function barco(o, x, z, cor, eixo = 'z') { const X = eixo === 'x', q = (a, b) => X ? [b, a] : [a, b]; o.novo(); const [a, b] = q(1.3, 3.6); o.solido(x, z, a, b, -1, 1.15, 1.2); o.caixa(x, z, a, b, -.5, 1.65, 1.2, o.m.white); o.faixa(x, z, a, b, .62, 1.2, cor, .16); const [c, d] = q(.85, 1.2); o.solido(x, z, c, d, 1.15, 2.5, .5); o.caixa(x, z, c, d, 1.1, 1.2, .5, o.m.janela); const [e, f] = q(1.05, 1.6); o.caixa(x, z, e, f, 2.3, .2, .5, o.m.white); }
// estação do bondinho: plataforma redonda e o aro por onde a bolha entra
function estacao(o, x, z, rumo) {
  const G = o.y, k = o.k, m = o.m; o.novo(); o.cilindro(x, z, 2.5, G - .8, G + .2); o.poe(k.C(2.5, 2.7, 1, 48), m.white, x, G - .3, z); o.poe(k.torus(2.35, .07), m.aqua, x, G + .2, z); o.poe(k.torus(1.75, .05), m.steel, x, G + .21, z); o.poe(k.C(1.7, 1.7, .05, 48), m.aqua, x, G + .2, z);
  for (const s of [-1, 1]) { const a = rumo + s * TAU / 4, px = x + Math.cos(a) * 2.9, pz = z + Math.sin(a) * 2.9; o.cilindro(px, pz, .32, G - 1, G + 4.4); o.poe(k.C(.2, .34, 4.8, 24), m.white, px, G + 1.9, pz); o.poe(k.torus(.3, .05), m.lime, px, G + 1.1, pz); o.poe(new THREE.SphereGeometry(.34, 24, 18), m.gl, px, G + 4.5, pz); } o.poe(new THREE.TorusGeometry(2.9, .16, 14, 48, Math.PI).rotateY(TAU / 4 - rumo), m.aqua, x, G + 4.3, z); o.poe(new THREE.TorusGeometry(2.6, .07, 12, 48, Math.PI).rotateY(TAU / 4 - rumo), m.steel, x, G + 4.3, z);
  const t = o.solta(k.padGeo, k.padMaterial(), x, G + .2, z, 1); t.scale.set(1.25, 1.5, 1.25); t.renderOrder = 3; t.material.uniforms.wob.value = .15; return new THREE.Vector3(x, G + .25, z);
}
// cabo entre duas estações: uma curva que sobe depressa e chega por cima. sai: onde se desce de cada lado
function liga(o, a, b, k, alto) {
  const m = a.clone().lerp(b, k).setY(Math.max(a.y, b.y) + alto), d = b.clone().sub(a).setY(0).normalize(), c = new THREE.QuadraticBezierCurve3(a, m, b), sai = [a.clone().addScaledVector(d, -3.9), b.clone().addScaledVector(d, 3.9)]; for (const s of sai) s.y = groundAt(s.x, s.z, s.y + 1.5).h; cabos.push({ a, m, b, L: c.getLength(), sai });
  for (const s of [-1, 1]) o.poe(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(...[a, m, b].map(p => p.clone().add(new THREE.Vector3(-d.z * .9 * s, 2.3, d.x * .9 * s)))), 60, .045, 6), o.m.steel, 0, 0, 0);
  const n = Math.round(c.getLength() / 11), t = new THREE.Vector3(); for (let i = 1; i < n; i++) { const p = c.getPointAt(i / n); c.getTangentAt(i / n, t); o.poe(new THREE.TorusGeometry(1.95, .07, 10, 40).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t)), i % 2 ? o.m.aqua : o.m.steel, p.x, p.y + .9, p.z); }
}
function monta(o) {
  const m = o.m, { aqua, coral, sol, lime } = m, U = MORROS[0], PA = MORROS[1], topo = k => CHAO + MORROS[k].h; o.nivel(CHAO);
  // o bairro: duas fileiras de quadras entre a beira da baía e o morro
  for (const [x, z, c, v] of [[-89, -61, aqua, 0], [-32, -61, coral, 1], [30, -62, sol, 0], [-73, -39, coral, 1], [-46, -39, aqua, 0], [34, -38, aqua, 1], [78, -60, coral, 0], [-116, -61.5, sol, 1]]) casa(o, x, z, c, !!v);
  for (const [x, z, a, b, h, c] of [[-72, -61.5, 4.6, 4.8, 8.6, sol], [-48, -61.5, 4.6, 4.6, 6.2, lime], [48, -62, 4.6, 5, 9, aqua], [-88, -39.5, 4.6, 4.6, 6.4, aqua], [-31, -39.5, 4.2, 4.2, 9, sol], [50, -39, 4.6, 4.4, 6.4, lime], [-110, -39, 4.6, 4.4, 8.6, coral]]) predio(o, x, z, a, b, h, c);
  // o cassino, sobre a praia da Urca: duas alas ligadas por um terraço, com a rua passando por baixo
  for (const s of [-1, 1]) predio(o, 1 + s * 8.4, -61.6, 3.6, 5, 4.6, s < 0 ? aqua : coral); o.novo(); o.laje(1, -61.6, 12.4, 5.4, CHAO + 5.05, { r: 1.2, piso: m.deck }); o.novo(); o.bloco(1, -61.6, 3.4, 2.6, 2.6, { y: CHAO + 5.05, r: 1.2, cor: sol, topo: m.lawn }); o.aneis(1, CHAO + 11, -61.6, 1.9); o.poe(new THREE.SphereGeometry(1.15, 40, 28), m.gl, 1, CHAO + 11, -61.6); o.poe(o.k.C(.2, .5, 2.2, 28), m.white, 1, CHAO + 8.8, -61.6); o.pula(1, -53.8);
  // a marina e a mureta
  for (const [x, l] of [[-104, 11], [-84, 13]]) { o.novo(); o.laje(x, -79 - l, 1.5, l, CHAO + .32, { esp: .35, r: .3, piso: m.deck }); for (let i = 0; i < 3; i++) o.coluna(x + 1.3, -80 - i * l * .8, .16, -4, CHAO + 1.1); } barco(o, -99.6, -92, coral); barco(o, -108.6, -95, aqua); barco(o, -79.6, -94, sol); barco(o, -88.4, -99, aqua);
  for (const x of [-68, -56, 16, 28, 40, 52]) { o.novo(); o.bloco(x, x < 0 ? -78.3 : -80.2, 4.4, .32, .95, { r: .3 }); }
  // o palácio do campus, a oeste: galeria de colunas entre duas alas
  for (const z of [-34, -8]) predio(o, -137, z, 5.4, 4.2, 5.6, aqua); o.novo(); o.laje(-137, -21, 4.6, 8.6, CHAO + 5.1, { r: .8, piso: m.deck }); for (const x of [-140.6, -133.4]) for (const z of [-27, -21, -15]) o.coluna(x, z, .34, CHAO, CHAO + 4.75); o.piso(-137, -21, 4.6, 8.4, .8, m.deck); for (const z of [-24, -17.6]) { o.novo(); o.canteiro(-137, z, 1.9, .6, .85); } o.pula(-128.6, -21);
  // a Praia Vermelha: praça, quiosques e a primeira estação
  predio(o, -101, -4, 5, 7, 8.6, coral); casa(o, -101, 29, aqua, true); predio(o, -84, 3, 4.4, 4.4, 5.8, sol); o.barraca(-84, 41.4, coral); o.barraca(-74, 42.2, sol); o.barraca(-50, 43.6, aqua);
  o.novo(); o.cilindro(-76, 33, 1.5, CHAO - .5, CHAO + 1.1); o.poe(o.k.C(1.4, 1.6, 1.3, 48), m.white, -76, CHAO + .45, 33); o.poe(o.k.torus(1.48, .06), aqua, -76, CHAO + .8, 33); o.poe(new THREE.SphereGeometry(.95, 40, 28), m.janela, -76, CHAO + 2.6, 33); o.poe(o.k.C(.14, .3, 1, 20), m.white, -76, CHAO + 1.4, 33); o.aneis(-76, CHAO + 2.6, 33, 1.5);
  for (const [x, z, a, b] of [[-88, 30, 1.9, .6], [-67, 27.4, .6, 1.9], [-84, 52, 2.2, .6]]) { o.novo(); o.canteiro(x, z, a, b, .85); } const E1 = estacao(o, -56, 29, 0);
  // o istmo e a praia de fora
  for (const [x, z, a, b, h, c] of [[62, -10, 1.8, .6, 1.2, aqua], [88, -28, .6, 1.8, 1.3, coral], [74, -24, 1.4, 1.4, 2.2, sol], [104, -30, 1.8, .6, 1.2, aqua], [66, 44, 1.8, .6, 1.2, coral], [44, 52.4, .6, 1.6, 1.2, aqua]]) { o.nivel(relevo(x, z)); o.novo(); o.bloco(x, z, a, b, h, { cor: c }); }
  // alto do Morro da Urca: mirante coberto entre as duas estações
  o.nivel(topo(0)); const E2 = estacao(o, -11.5, 14, 0), E3 = estacao(o, 23.5, 14, 0); o.piso(6, 14, 7, 5.4, 1.6); o.novo(); for (const x of [1.6, 10.4]) for (const z of [10.6, 17.4]) o.coluna(x, z, .26, CHAO + U.h, CHAO + U.h + 4); o.laje(6, 14, 6, 4.6, CHAO + U.h + 4.4, { r: 2, piso: m.deck }); o.novo(); o.bloco(6, 14, 1.9, .7, 1.25, { r: .5, y: o.y + .12 }); o.aneis(6, CHAO + U.h + 7, 14, 1.5); o.poe(new THREE.SphereGeometry(.9, 36, 24), m.gl, 6, CHAO + U.h + 7, 14);
  for (const [x, z, a, b, c] of [[-4, 5.4, 1.7, .55, coral], [-2.4, 23, 1.7, .55, sol], [15.4, 23.4, 1.7, .55, aqua], [16, 5.2, .55, 1.5, coral]]) { o.novo(); o.bloco(x, z, a, b, 1.2, { cor: c }); } o.torre(5, 2.4, 1.4, 4.4);
  // alto do Pão de Açúcar
  o.nivel(topo(1)); const E4 = estacao(o, 102, 20, 0); o.novo(); for (const [x, z] of [[110, 16.6], [110, 23.4], [116.4, 20]]) o.coluna(x, z, .24, o.y, o.y + 3.6); o.laje(112, 20, 4.6, 4.2, o.y + 4, { r: 2, piso: m.deck }); o.novo(); o.bloco(112.4, 20, .6, 1.5, 1.2, { cor: coral }); o.novo(); o.bloco(108.4, 27, 1.5, .5, 1.1, { cor: sol }); o.novo(); o.bloco(109, 12.8, 1.5, .5, 1.1, {}); o.torre(118.4, 24.6, 1.2, 3.8);
  // o forte, no Cara de Cão
  o.nivel(topo(2)); o.novo(); o.cilindro(122, -62, 2.3, o.y - .6, o.y + 3.4); o.poe(o.k.C(2.3, 2.5, 4, 48), m.white, 122, o.y + 1.4, -62); for (const y of [.5, 2.9]) o.poe(o.k.torus(2.38, .08), aqua, 122, o.y + y, -62); o.poe(o.k.C(2.32, 2.32, .9, 48), m.janela, 122, o.y + 1.8, -62); for (const [x, z, a, b] of [[115, -65.6, .5, 1.5], [128.6, -58.6, .5, 1.7], [121, -69, 1.9, .5], [124, -55, 1.9, .5]]) { o.novo(); o.bloco(x, z, a, b, 1.25, { cor: coral }); }
  // alto da Babilônia
  o.nivel(topo(3)); o.novo(); for (const [x, z] of [[-135, 53.4], [-129, 53.4], [-132, 59]]) o.coluna(x, z, .24, o.y, o.y + 3.4); o.laje(-132, 55.4, 4.4, 4, o.y + 3.8, { r: 2, piso: m.deck }); for (const [x, z, a, b] of [[-132, 55.6, 1.5, .5], [-138.4, 58, .5, 1.3], [-126, 50.4, 1.3, .5]]) { o.novo(); o.bloco(x, z, a, b, 1.2, { cor: sol }); }
  liga(o, E1, E2, .3, 7); liga(o, E3, E4, .36, 9);
  // patamar na pedra: da rua ao alto do morro em dois pulos
  o.nivel(CHAO); o.pula(2, -29.5); o.nivel(PATAMARES[0][3]); o.pula(2, -14.6); o.nivel(CHAO); for (const [x, z] of [[-60, -61], [40, -50.4], [-94, 16], [58, -62]]) o.pula(x, z);
  // tanques e cruzes
  for (const [x, z, r, h] of [[-15, -40, 1.6, 5], [17, -41, 1.5, 4.6], [-60, -33, 1.5, 4.6], [63, -40, 1.6, 5], [-122, -47, 1.6, 5], [-119, 2, 1.5, 4.8], [-64, 14, 1.5, 4.8], [94, -52, 1.5, 4.6], [60, 30, 1.6, 5], [-38, -51 + 7.4, 1.3, 4]]) { o.nivel(relevo(x, z)); o.torre(x, z, r, h); }
  for (const [x, z] of [[-89, -60], [-73, -38], [30, -61], [34, -39], [1, -50], [-137, -13], [-101, 30], [-66, 40], [6, 21.4], [113, 15], [127, -65], [-133, 62], [70, 16], [92, -16], [20, 54], [-98, -76], [60, -52 + 6]]) { o.nivel(relevo(x, z)); o.cura(x, z); }
  mata(o); o.nivel(CHAO); for (const t of MORROS) void t; PA.pronto = true;
  o.f.nasce = [[[-146, -44], [-150, -26], [-146, 2], [-124, 12], [-118, -18], [-146, -52], [-128, -30], [-112, 8]], [[92, -12], [84, -34], [98, -40], [70, -44], [66, -18], [88, -46], [76, -4], [104, -36]]];
}
// a mata: semeada sempre igual, nas encostas que dão pé, longe das ruas, das trilhas e das construções
function mata(o) {
  let s = 91; const R = () => (s = s * 16807 % 2147483647) / 2147483647, postas = [], livre = (x, z, r) => relevo(x, z) > .95 && trilhas.every(t => ate(t.L, x, z) > t.w + r) && RUAS.every(([, w, L]) => ate(L, x, z) > w + r) && o.f.nasce0(x, z) && !cabos.some(c => [c.a, c.b, ...c.sai].some(p => Math.hypot(p.x - x, p.z - z) < 5)) && !o.f.torres.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + r + 1) && !o.f.curas.some(t => Math.hypot(t[0] - x, t[1] - z) < r + 1.4) && !colliders.some(c => Math.hypot(Math.max(Math.abs(x - c.x) - (c.q ? c.q[0] + c.t : c.r), 0), Math.max(Math.abs(z - c.z) - (c.q ? c.q[1] + c.t : c.r), 0)) < r);
  const poe = (n, dist, r, cabe, faz) => { for (let i = 0, k = 0; i < 9000 && k < n; i++) { const x = R() * 330 - 172, z = R() * 190 - 92; if (!cabe(x, z) || postas.some(([a, b, d]) => Math.hypot(a - x, b - z) < Math.max(d, dist)) || !livre(x, z, r)) continue; o.nivel(relevo(x, z)); faz(x, z); postas.push([x, z, dist]); k++; } };
  poe(120, 6, 2, (x, z) => relevo(x, z) > 1.6 && relevo(x, z) < 26 && ingreme(x, z) < 1.3, (x, z) => o.arvore(x, z, .95 + R() * .5)); poe(56, 7, 2.2, (x, z) => relevo(x, z) < 1.6, (x, z) => o.arvore(x, z, .95 + R() * .3)); poe(90, 2.6, 1, (x, z) => ingreme(x, z) < 2, (x, z) => o.moita(x, z, .35 + R() * .4));
  for (const L of [[-94, 52, -50, 54, 8], [-44, -79.4, 4, -79.4, 6], [-148, -56, -126, -75, 4], [60, -79, 92, -76, 4], [126, -36, 132, -24, 3], [60, 52, 92, 53, 4]]) for (let i = 0; i < L[4]; i++) { const t = (i + .5) / L[4], x = L[0] + (L[2] - L[0]) * t + R() * 2, z = L[1] + (L[3] - L[1]) * t + R() * 2; if (relevo(x, z) < .4 || colliders.some(c => Math.hypot(c.x - x, c.z - z) < Math.min(c.r, 3) + 1)) continue; o.nivel(relevo(x, z)); o.palma(x, z, .95 + R() * .3); }
}
// o que se vê ao longe: a serra da cidade a oeste, Niterói a leste e as torres de Botafogo
function horizonte(grupo, k) {
  const serra = new THREE.MeshLambertMaterial({ color: 0x3f8f58 }), G = [], morro = (x, z, r, h, e = 1) => { const p = []; for (let i = 0; i <= 14; i++) { const q = i / 14; p.push(new THREE.Vector2(r * (1 - q) + .01, -4 + (h + 4) * ss(q, 0, 1) ** .8)); } const g = new THREE.LatheGeometry(p, 28).scale(1, 1, e); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const f = 1 + .1 * Math.sin(a.getX(i) * .07 + a.getZ(i) * .05 + r); a.setXYZ(i, a.getX(i) * f, a.getY(i) * (.94 + .06 * f), a.getZ(i) * f); } G.push(g.translate(x, 0, z)); };
  for (const [x, z, r, h, e] of [[-430, -80, 120, 92, 1.3], [-500, 60, 130, 70, 1.4], [-390, 130, 80, 46, 1], [-420, -230, 130, 60, 1.2], [-330, -300, 90, 34, 1.3], [470, -120, 110, 40, 1.6], [520, 40, 130, 58, 1.3], [430, 160, 70, 30, 1], [200, -470, 130, 22, .7], [-60, -520, 170, 26, .6], [-560, -60, 150, 130, 1]]) morro(x, z, r, h, e);
  const s = new THREE.Mesh(mergeGeometries(G), serra); s.geometry.computeVertexNormals(); grupo.add(s);
  const A = [], B = []; let d = 17; const R = () => (d = d * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 30; i++) { const a = Math.PI + .12 + i / 30 * 1.0, r = 262 + R() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 16 + R() * 34, w = 5 + R() * 5; A.push(new THREE.CylinderGeometry(w * .8, w, h, i % 3 ? 20 : 6).translate(x, h / 2 - 2, z)); for (let y = 4; y < h - 3; y += 4.4) B.push(new THREE.CylinderGeometry(w * (1 - .2 * y / h) + .12, w * (1 - .2 * y / h) + .18, .7, i % 3 ? 20 : 6).translate(x, y, z)); }
  grupo.add(new THREE.Mesh(mergeGeometries(A), gloss(0x3aa6d6, { roughness: .08, metalness: .3 })), new THREE.Mesh(mergeGeometries(B), k.white)); const p = new THREE.Mesh(new THREE.CylinderGeometry(70, 78, 4, 40).scale(1, 1, 1.7).translate(-290, -1.4, -120), serra); grupo.add(p);
}
export const baia = Obra => ({
  nome: 'Sugarloaf Bay', grande: true, S, limite: 186, lados: [182, 100], teto: 62, fundos: [], ruas: RUAS, trilhas: () => trilhas, relevo, chao, pinta, nasce0: () => true,
  monta(kit) { grade(); this.nasce0 = (x, z) => !(this.nasce || []).flat().some(p => Math.hypot(p[0] - x, p[1] - z) < 4); const o = new Obra(this, kit); monta(o); o.fecha(90); horizonte(this.grupo, kit); },
  nua: (x, z) => { const h = relevo(x, z); return h < .2 || pintado(x, z) || ingreme(x, z) > .85 || perto(x, z).some(c => !c.s && c.y0 < h + .3 && Math.abs(x - c.x) < c.r + .1 && Math.abs(z - c.z) < c.r + .1 && (c.q ? Math.hypot(Math.max(Math.abs(x - c.x) - c.q[0], 0), Math.max(Math.abs(z - c.z) - c.q[1], 0)) < c.t + .12 : Math.hypot(x - c.x, z - c.z) < c.r + .1)); },
});
