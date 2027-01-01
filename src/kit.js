/* Oficina das armas: materiais e ferramentas para montar um modelo a partir do perfil lateral (u = para a frente, v = para cima), extrudado com
   chanfro redondo e furos de verdade; reservatórios têm líquido que balança e baixa com o uso. A mão segura em u = -0,1. */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { liquidMaterial } from './glass.js';
import { gloss } from './world.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// ---------- materiais ----------
let _m; export const mats = () => _m ||= (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); for (const [a, b] of [[16, 16], [48, 48]]) { const g = x.createRadialGradient(a, b, 1, a, b, 17); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(a - 16, b - 16, 32, 32); }
  const dots = new THREE.CanvasTexture(c); dots.wrapS = dots.wrapT = THREE.RepeatWrapping; dots.repeat.set(26, 26); const rub = color => new THREE.MeshPhysicalMaterial({ color, roughness: .52, bumpMap: dots, bumpScale: 1.6, clearcoat: .25, clearcoatRoughness: .4 }), clear = (color, opacity) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: .04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true });
  return { pearl: gloss(0xe4e7f0, { roughness: .22, iridescence: .35, iridescenceIOR: 1.25 }), chrome: new THREE.MeshStandardMaterial({ color: 0xdfe8ee, metalness: 1, roughness: .16 }), dark: gloss(0x25313c, { roughness: .36, clearcoat: .6 }), grey: gloss(0xaab6c0, { roughness: .4, clearcoat: .5 }), blue: gloss(0x1257c9, { roughness: .2 }), navy: gloss(0x1b35c4, { roughness: .16 }), aqua: gloss(0x18bfe4, { roughness: .18 }), lime: gloss(0x4fd42a, { roughness: .16 }), green: gloss(0x25b516, { roughness: .2 }), yellow: gloss(0xffd21c, { roughness: .2 }), orange: gloss(0xff7a18, { roughness: .2 }), red: gloss(0xe8302a, { roughness: .2 }), sky: gloss(0x4fb4f5, { roughness: .16 }), coral: gloss(0xff5a4a, { roughness: .16 }), cream: gloss(0xfff0dc, { roughness: .24 }), gold: new THREE.MeshStandardMaterial({ color: 0xffc65a, metalness: 1, roughness: .2 }), ice: clear(0xeafcff, .34),
    teal: rub(0x0f9fae), rubber: rub(0x2c3943), clear: clear(0xd8f4ff, .24), violet: clear(0xa98be8, .34), azure: clear(0x3f7cf0, .36), lens: new THREE.MeshPhysicalMaterial({ color: 0x0b6fb0, emissive: 0x0a4a80, emissiveIntensity: .5, roughness: .02, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 }), led: new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x22d8ff, emissiveIntensity: 2.4 }) };
})();
/* Montar um modelo custa de 10 a 35 ms, um engasgo no meio da partida. Cada um é montado uma vez só (o molde) e daí em diante copiado: a cópia divide a geometria e os materiais, e tem líquido próprio,
   porque o nível é de cada arma. As referências que o modelo guarda (ferrolho, partes, tanques) são trocadas pelas peças da cópia */
export function copia(G) {
  const C = G.clone(true), A = [], B = [], par = new Map(); G.traverse(o => A.push(o)); C.traverse(o => B.push(o)); A.forEach((o, i) => par.set(o, B[i]));
  const novo = v => v?.isObject3D ? par.get(v) ?? v : v?.isVector3 ? v.clone() : Array.isArray(v) ? v.map(novo) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, novo(x)])) : v;
  A.forEach((o, i) => { for (const k of Object.keys(o)) if (!Object.hasOwn(B[i], k)) B[i][k] = novo(o[k]); }); for (const t of C.tanks || []) t.l.material = liquidMaterial(t.l.material.uniforms.col.value); return C;
}
// ---------- construção ----------
export function outline(pts, r, S = new THREE.Shape()) { // polígono de cantos arredondados
  const n = pts.length; let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) pts = [...pts].reverse(); // sentido único, senão a extrusão tampa os furos
  for (let i = 0; i < n; i++) { const p = pts[(i + n - 1) % n], c = pts[i], q = pts[(i + 1) % n], a = Math.hypot(p[0] - c[0], p[1] - c[1]), b = Math.hypot(q[0] - c[0], q[1] - c[1]), k = Math.min(c[2] ?? r, a * .48, b * .48), x0 = c[0] + (p[0] - c[0]) / a * k, y0 = c[1] + (p[1] - c[1]) / a * k; i ? S.lineTo(x0, y0) : S.moveTo(x0, y0); S.quadraticCurveTo(c[0], c[1], c[0] + (q[0] - c[0]) / b * k, c[1] + (q[1] - c[1]) / b * k); } S.closePath(); return S;
}
const fina = p => { let A = 0, L = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; L += Math.hypot(a[0] - b[0], a[1] - b[1]); }); return Math.abs(A) / L; }; // largura média de um perfil
// encaixes, em [u, v]: trilho (mira), boca (mais o raio do cano; quem tem várias saídas não tem) e baixo (empunhadura)
// flanco: ponto na lateral do corpo (peças de tiro e garrafa extra); movel: a mira anda com o ferrolho; punho: garrafa extra embaixo do punho
// cresce: [topo, escala, fundo, u do eixo, se for um tambor] do carregador, montado como parte 'pente' (o que estica) e 'base' (a tampa, que só desce)
// parte: nome do pedaço que está sendo montado, para poder tirá-lo depois, como a luneta de um sniper
export class Kit {
  constructor(o) { this.g = new THREE.Group(); this.by = new Map(); this.parte = ''; this.tanks = []; Object.assign(this, o); }
  put(m, g) { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const lugar = this.moving ? 'slide' : this.parte, key = lugar + m.uuid; if (!this.by.has(key)) this.by.set(key, [m, lugar]); this.by.get(key).push(g); return this; }
  // perfil extrudado, w = largura total
  side(m, pts, w, { r = .02, b = .018, holes = [], at = 0 } = {}) { const s = outline(pts, r); for (const h of holes) s.holes.push(outline(h, h.r ?? .025, new THREE.Path())); b = Math.min(b, w * .48); let q = holes.length ? Math.min(b, .013) : b; if (this.macio && !holes.length) q = Math.min(q, fina(pts) * .3); /* numa peça fina, o chanfro largo amassaria as pontas */ /* chanfro maior que a parede dobraria a tampa sobre o furo */ let g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: q, bevelOffset: -q, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, b - w / 2); g = toCreasedNormals(g, .7); return this.put(m, g.rotateY(Math.PI / 2).translate(at, 0, 0)); }
  both(m, pts, w, at, o) { return this.side(m, pts, w, { ...o, at }).side(m, pts, w, { ...o, at: -at }); }
  // sólido de revolução ao longo do cano: [u, raio]
  turn(m, pts, v = 0, x = 0, n = 28) { return this.put(m, new THREE.LatheGeometry(pts.map(([u, r]) => new THREE.Vector2(r, u)), n).rotateX(-Math.PI / 2).translate(x, v, 0)); }
  tube(m, r, u0, u1, v = 0, x = 0) { const c = Math.min(.008, r * .3); return this.turn(m, [[u0, 0], [u0, r - c], [u0, r - c], [u0 + c, r], [u0 + c, r], [u1 - c, r], [u1 - c, r], [u1, r - c], [u1, r - c], [u1, 0]], v, x); }
  ring(m, r, t, u, v = 0, x = 0) { return this.put(m, new THREE.TorusGeometry(r, t, 10, 28).translate(x, v, -u)); }
  knob(m, r, w, u, v) { return this.put(m, new THREE.CylinderGeometry(r, r, w, 24).rotateZ(Math.PI / 2).translate(0, v, -u)); }
  decal(draw, u, v, w, h, x) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(s * Math.PI / 2), m); q.position.set(s * x, v, -u); this.g.add(q); } return this; }
  // reservatório: casca transparente e líquido por dentro
  tank(shell, geo, color, hv, hl, center, k = .9) { const s = new THREE.Mesh(geo, shell), l = new THREE.Mesh(geo, liquidMaterial(color)); s.position.copy(center); l.position.copy(center); l.scale.setScalar(k); l.renderOrder = 1; s.renderOrder = 2; s.castShadow = true; (this.parte ? (this.g.partes ||= {})[this.parte] ||= new THREE.Group() : this.g).add(l, s); this.tanks.push({ l, hv: hv * k, hl: hl * k }); return this; }
  end() { const G = this.g; G.slide = new THREE.Group(); G.add(G.slide); for (const [m, mv, ...gs] of this.by.values()) { const o = new THREE.Mesh(mergeGeometries(gs), m); o.castShadow = true; (mv === 'slide' ? G.slide : mv ? (G.partes ||= {})[mv] ||= new THREE.Group() : G).add(o); } for (const n in G.partes) G.add(G.partes[n]); G.encaixe = { trilho: this.trilho, movel: this.movel, boca: this.boca, baixo: this.baixo, flanco: this.flanco, punho: this.punho, cresce: this.cresce }; G.cores = [...this.by.values()].map(b => b[0]); G.scale.setScalar(this.scale); G.muzzle = V(0, this.mz[1], -this.mz[0]); G.fore = this.fore && V(0, this.fore[1], -this.fore[0]); G.tanks = this.tanks; G.otica = this.otica; return G; }
}
export const lathe = (pts, n = 36) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(30).map(p => (p.x = Math.max(0, p.x), p)), n);
export const lying = g => g.rotateX(-Math.PI / 2);
export const txt = (x, s, a, b, px, color = '#fff', w = 700) => { x.font = `italic ${w} ${px}px Frutiger,"Segoe UI","Open Sans","Noto Sans",sans-serif`; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(s, a, b); };
export const wave = (x, cx, cy, r, color) => { x.save(); x.strokeStyle = x.fillStyle = color; x.lineWidth = r * .14; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.clip(); x.beginPath(); x.moveTo(cx - r, cy + r * .1); x.bezierCurveTo(cx - r * .4, cy - r * .6, cx + r * .2, cy + r * .7, cx + r, cy - r * .1); x.lineTo(cx + r, cy + r); x.lineTo(cx - r, cy + r); x.fill(); x.restore(); };
