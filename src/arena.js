/* Arenas do Versus. Cada uma é uma ilha com simetria de rotação: o que é feito de um lado aparece igual do outro, então nenhum time leva vantagem.
   As plantas seguem o que funciona nos mapas de tiro mais queridos, com desenho próprio: três rotas ligadas por um meio disputado, pontos altos
   sempre com três entradas e outro ponto alto de frente, nenhum beco sem saída e um marco no centro para ninguém se perder.
   Tudo que é sólido entra em `colliders` com o número do conjunto a que pertence (g): peças de conjuntos diferentes nunca se atravessam (o roteiro de teste mede). */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { baia } from './baia.js';
import { NOISE, colliders, gloss, groundAt, ilhotas, nt, pads, weather } from './world.js';

let G = 1, LEVE = false; const PISO = .12, /* LEVE: cantos com menos polígonos, para um mapa com muitas construções */ TAU = Math.PI * 2, ss = THREE.MathUtils.smoothstep; // altura do chão; espessura dos pisos
const redondo = (s, x, y, r) => { s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, r - y, r, -TAU / 4, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, TAU / 4); s.lineTo(r - x, y); s.absarc(r - x, y - r, r, TAU / 4, TAU / 2); s.lineTo(-x, r - y); s.absarc(r - x, r - y, r, TAU / 2, TAU * .75); return s; };
// caixa de cantos redondos, com a base em y = 0. b: quanto as bordas são arredondadas
function caixaG(hx, hz, h, r, b = .07) {
  b = Math.min(b, h * .45); const g = new THREE.ExtrudeGeometry(redondo(new THREE.Shape(), hx - b, hz - b, Math.max(.01, Math.min(r, hx, hz) - b)), { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: LEVE ? 2 : 3, curveSegments: LEVE ? h < .3 ? 3 : 5 : 9, steps: 1 });
  const c = toCreasedNormals(g.rotateX(-TAU / 4).translate(0, b, 0), .7); if (LEVE) c.userData.leve = () => new THREE.ExtrudeGeometry(redondo(new THREE.Shape(), hx, hz, Math.max(.01, Math.min(r, hx, hz))), { depth: h, bevelEnabled: false, curveSegments: r > .6 ? 2 : 1, steps: 1 }).rotateX(-TAU / 4); return c; // leve: a mesma caixa sem as bordas arredondadas, para ver de longe
}
const pisoMat = (cor, tabua) => { // ladrilho claro ou tábuas; o desenho segue a posição no mundo
  const m = new THREE.MeshPhysicalMaterial({ color: cor, roughness: tabua ? .5 : .22, clearcoat: tabua ? .25 : .7, clearcoatRoughness: .12 });
  m.onBeforeCompile = s => { s.uniforms.nt = nt; s.vertexShader = 'varying vec3 vG;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvG=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `varying vec3 vG; ${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q=${tabua ? 'vec2(vG.x/3.1+floor(vG.z/.34)*.37,vG.z/.34)' : 'vG.xz/1.5'},f=fract(q),w=min(fwidth(q),.3); vec2 e=smoothstep(vec2(0.),vec2(${tabua ? '.006,.05' : '.018,.018'})+w,min(f,1.-f)); float j=e.x*e.y,c=hash(floor(q)+3.);
        diffuseColor.rgb*=mix(${tabua ? '.5' : '.62'},${tabua ? '.8+.3*c+.12*(noise(vec2(vG.x*3.,vG.z*40.))-.5)' : '.93+.1*c'},j)*(.95+.08*fbm(vG.xz*1.7)); }`); };
  m.customProgramCacheKey = () => tabua ? 'tabua' : 'ladrilho'; return m;
};
let mats = null;
const materiais = k => mats ||= { ...k, piso: pisoMat(0xe4eff4), deck: pisoMat(0xd9a56a, true), quadra: pisoMat(0x58c6e6), coral: gloss(0xff7a4a, { roughness: .2 }), sol: gloss(0xffc531, { roughness: .2 }), teto: new THREE.MeshStandardMaterial({ color: 0x9a86a8, roughness: .8, envMapIntensity: .2, emissive: 0xdff0ff, emissiveIntensity: .42 }), lampada: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2fbff, emissiveIntensity: 1.1 }), janela: new THREE.MeshPhysicalMaterial({ color: 0x1b86b8, metalness: .35, roughness: .05, clearcoat: 1 }), azulejo: weather(gloss(0x86e2f2, { roughness: .16 }), .3) };

/* O canteiro de obras de uma arena. Medidas em metros, com x e z no centro da peça e hx, hz como metade da largura e da profundidade. */
class Obra {
  constructor(f, kit) { this.f = f; this.m = materiais(kit); this.k = kit; this.l = new Map(); this.g = 0; this.gira = false; Object.assign(f, { plantas: [], palmas: [], torres: [], curas: [], gira: [], copas: [] }); }
  // faz a peça dos dois lados: o segundo é o primeiro girado meia volta em torno do centro
  par(faz) { for (const v of [false, true]) { this.vira = v; faz(v ? this.m.coral : this.m.aqua, v); } this.vira = false; }
  p(x, z) { return this.vira ? [-x, -z] : [x, z]; }
  novo() { return ++this.g; }
  leve(v) { LEVE = v; this.longe = v; }
  nivel(y) { G = y; } get y() { return G; } // altura do chão em que as próximas peças se apoiam
  caixa(x, z, hx, hz, y, h, r, m) { this.poe(caixaG(hx, hz, h, r, .1), m, x, y, z); }
  poe(g, m, x, y, z) { [x, z] = this.p(x, z); const leve = g.userData.leve?.(); g = g.index ? g.toNonIndexed() : g.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (this.vira) g.rotateY(Math.PI); g.translate(x, y, z); if (leve) { if (this.vira) leve.rotateY(Math.PI); g.userData = { leve: leve.index ? leve.toNonIndexed().translate(x, y, z) : leve.translate(x, y, z) }; } if (!this.l.has(m)) this.l.set(m, []); this.l.get(m).push(g); }
  solta(g, m, x, y, z, camada = 0) { [x, z] = this.p(x, z); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (this.vira) o.rotation.y = Math.PI; o.layers.set(camada); this.f.grupo.add(o); return o; }
  solido(x, z, hx, hz, y0, y1, r, extra) { [x, z] = this.p(x, z); r = Math.min(r, hx, hz); colliders.push({ x, z, r: Math.hypot(hx - r, hz - r) + r, y0, y1, t: r, q: [hx - r, hz - r, 1, 0], g: this.g, ...extra }); }
  cilindro(x, z, r, y0, y1) { [x, z] = this.p(x, z); colliders.push({ x, z, r, y0, y1, g: this.g }); }
  // ---------- peças ----------
  piso(x, z, hx, hz, r = 1, m = this.m.piso) { this.novo(); this.solido(x, z, hx, hz, G - .6, G + PISO, r, { piso: 1 }); this.poe(caixaG(hx, hz, .7, r, .05), m, x, G + PISO - .7, z); this.poe(caixaG(hx + .07, hz + .07, .5, r + .07, .03), this.m.steel, x, G + .05 - .5, z); }
  faixa(x, z, hx, hz, y, r, m, h = .1) { this.poe(caixaG(hx + .035, hz + .035, h, r + .035, .03), m, x, y, z); }
  bloco(x, z, hx, hz, h, { r = .35, m = this.m.white, cor = this.m.aqua, y = G, topo = null } = {}) {
    this.solido(x, z, hx, hz, y, y + h, r); this.poe(caixaG(hx, hz, h + .3, r, .1), m, x, y - .3, z); this.faixa(x, z, hx, hz, y + h - .34, r, cor, .11); this.faixa(x, z, hx, hz, y + h - .45, r, this.m.lime, .05); this.faixa(x, z, hx + .05, hz + .05, y - .1, r, this.m.steel, .2 + PISO);
    if (topo) this.poe(caixaG(hx - .16, hz - .16, .06, Math.max(.05, r - .16), .02), topo, x, y + h - .02, z);
  }
  canteiro(x, z, hx, hz, h = .85, cor) { // jardineira com arbustos: serve de proteção baixa
    this.bloco(x, z, hx, hz, h, { r: .3, topo: this.m.soil, cor }); const L = Math.max(hx, hz), n = Math.max(1, Math.round(L * 1.5)), s = Math.min(hx, hz) * .62; for (let i = 0; i < n; i++) { const t = ((i + .5) / n * 2 - 1) * (L - .35), [a, b] = this.p(hx > hz ? x + t : x, hx > hz ? z : z + t); this.f.plantas.push([a, y0(h), b, s * (.9 + (i % 3) * .1), 0]); }
  }
  // parede reta de (x0, z0) a (x1, z1), só na horizontal ou na vertical da planta. vaos: [começo, fim, base, topo] medidos ao longo dela; base 0 é porta
  parede(x0, z0, x1, z1, y, h, vaos = [], t = .16) {
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, s = new THREE.Shape(), R = .28, b = .045, bate = (a, c, p, q) => { if (c - a < .02 || q - p < .02) return; const k = (a + c) / 2, m = (c - a) / 2; this.solido(x0 + dx * k, z0 + dz * k, Math.abs(dx) * m + Math.abs(dz) * t, Math.abs(dz) * m + Math.abs(dx) * t, y + p, y + q, t); };
    vaos = [...vaos].sort((a, c) => a[0] - c[0]); s.moveTo(0, 0); let u = 0; for (const [a, c, p, q] of vaos) {
      bate(u, a, 0, h); bate(a, c, q, h); if (p) bate(a, c, 0, p); u = c;
      if (!p) { s.lineTo(a, 0); s.lineTo(a, q - R); s.absarc(a + R, q - R, R, Math.PI, TAU / 4, true); s.lineTo(c - R, q); s.absarc(c - R, q - R, R, TAU / 4, 0, true); s.lineTo(c, 0); } else { const f = redondo(new THREE.Path(), (c - a) / 2, (q - p) / 2, R), pt = f.getPoints(8).map(v => new THREE.Vector2(v.x + (a + c) / 2, v.y + (p + q) / 2)); s.holes.push(new THREE.Path(pt)); }
      const w = (c - a) / 2, al = (q - p) / 2, aro = redondo(new THREE.Shape(), w + .09, al + .09, R + .09); aro.holes.push(redondo(new THREE.Path(), w - .02, al - .02, R - .02)); if (p) this.viga(new THREE.ExtrudeGeometry(aro, { depth: t * 2 + .1, bevelEnabled: false, curveSegments: 8 }).translate((a + c) / 2, (p + q) / 2, -t - .05), this.m.steel, x0, y, z0, dx, dz);
    }
    bate(u, L, 0, h); s.lineTo(L, 0); s.lineTo(L, h); s.lineTo(0, h); s.closePath(); this.viga(toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: (t - b) * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, b - t), .7), this.m.white, x0, y, z0, dx, dz);
  }
  viga(g, m, x, y, z, dx, dz) { this.poe(g.rotateY(-Math.atan2(dz, dx)), m, x, y, z); }
  laje(x, z, hx, hz, topo, { esp = .4, r = 1, m = this.m.white, piso = this.m.piso, cor = this.m.aqua } = {}) { this.solido(x, z, hx, hz, topo - esp, topo, r); this.poe(caixaG(hx, hz, esp, r, .1), m, x, topo - esp, z); this.poe(caixaG(hx - .2, hz - .2, .04, Math.max(.1, r - .2), .01), this.m.teto, x, topo - esp - .015, z);
    if (hx > 4 && hz > 3) for (const i of [-1, 1]) for (const j of [-1, 1]) { const u = x + i * hx * .48, v = z + j * hz * .46; this.poe(this.k.C(.42, .42, .03, 32), this.m.lampada, u, topo - esp - .03, v); this.poe(this.k.torus(.46, .045), this.m.steel, u, topo - esp - .03, v); } // luminárias
    if (piso) this.poe(caixaG(hx - .14, hz - .14, .05, Math.max(.1, r - .14), .02), piso, x, topo - .035, z); this.faixa(x, z, hx, hz, topo - esp * .62, r, cor, .1); this.faixa(x, z, hx, hz, topo - esp * .62 - .09, r, this.m.lime, .05); }
  // escada maciça que sobe de y0 a y1 no rumo dado ('x', '-x', 'z' ou '-z'); (x, z) é o meio do pé dela
  escada(x, z, rumo, larg, y0, y1, passo = .42) {
    const n = Math.round((y1 - y0) / .3), e = (y1 - y0) / n, s = rumo[0] === '-' ? -1 : 1, X = rumo.endsWith('x'), fim = n * passo; for (let i = 0; i < n; i++) { const m = (i * passo + fim) / 2, w = (fim - i * passo) / 2, d = passo / 2, c = i * passo + d; this.solido(x + (X ? s * m : 0), z + (X ? 0 : s * m), X ? w : larg / 2, X ? larg / 2 : w, y0 + (i ? i * e - .02 : -.1), y0 + (i + 1) * e, .04); this.poe(caixaG(X ? d + .02 : larg / 2, X ? larg / 2 : d + .02, (i + 1) * e + .1, .04, .03), this.m.white, x + (X ? s * c : 0), y0 - .1, z + (X ? 0 : s * c)); this.poe(new THREE.BoxGeometry(X ? .05 : larg - .1, .035, X ? larg - .1 : .05), this.m.aqua, x + (X ? s * (i * passo + .06) : 0), y0 + (i + 1) * e + .004, z + (X ? 0 : s * (i * passo + .06))); }
    return fim;
  }
  guarda(x0, z0, x1, z1, y, h = .95) { const hx = Math.abs(x1 - x0) / 2, hz = Math.abs(z1 - z0) / 2, x = (x0 + x1) / 2, z = (z0 + z1) / 2, X = hx > hz, L = Math.max(hx, hz); this.solido(x, z, Math.max(hx, .06), Math.max(hz, .06), y, y + h, .06); this.vidro ||= []; this.poe(new THREE.BoxGeometry(X ? L * 2 : .05, h - .1, X ? .05 : L * 2), this.m.glB, x, y + h / 2 - .02, z); this.poe(new THREE.CapsuleGeometry(.055, L * 2 - .1, 5, 10).rotateZ(TAU / 4).rotateY(X ? 0 : TAU / 4), this.m.steel, x, y + h, z); const n = Math.max(1, Math.round(L)); for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * (L - .06); this.poe(this.k.C(.035, .045, h, 10), this.m.steel, x + (X ? t : 0), y + h / 2, z + (X ? 0 : t)); } }
  coluna(x, z, r, y0, y1) { this.cilindro(x, z, r, y0, y1); this.poe(this.k.C(r, r, y1 - y0, 28), this.m.white, x, (y0 + y1) / 2, z); for (const [y, q] of [[y0 + .12, .1], [y1 - .1, .08]]) this.poe(this.k.C(r + q, r + q, .24, 32), this.m.white, x, y, z); this.poe(this.k.torus(r + .02, .04), this.m.aqua, x, y0 + .34, z); }
  // muro de vidro com moldura, alto o bastante para correr por ele
  vidraca(x0, z0, x1, z1, h = 4.6) { this.novo(); const hx = Math.abs(x1 - x0) / 2, hz = Math.abs(z1 - z0) / 2, x = (x0 + x1) / 2, z = (z0 + z1) / 2, X = hx > hz, L = Math.max(hx, hz), y = G + h; this.solido(x, z, Math.max(hx, .22), Math.max(hz, .22), G - .5, y, .22);
    this.poe(caixaG(X ? L : .22, X ? .22 : L, .75, .22, .06), this.m.white, x, G - .25, z); this.poe(caixaG(X ? L : .2, X ? .2 : L, .3, .2, .08), this.m.white, x, y - .3, z); this.faixa(x, z, X ? L : .22, X ? .22 : L, G + .36, .22, this.m.aqua, .06); this.poe(new THREE.BoxGeometry(X ? L * 2 - .3 : .12, h - .8, X ? .12 : L * 2 - .3), this.m.glB, x, G + .5 + (h - .8) / 2, z); const n = Math.max(1, Math.round(L / 2)); for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * (L - .2); this.poe(this.k.C(.13, .15, h - .3, 18), this.m.white, x + (X ? t : 0), G + h / 2, z + (X ? 0 : t)); } }
  // espelho d'água na altura do mar: quem entra recarrega a água. A borda é um anel de pedra clara
  lagoa(x, z, hx, hz, r = 1.2, aberta = false) {
    this.novo(); if (aberta) { this.f.fundos.push([x, z, hx, hz + 12, r]); for (const s of [-1, 1]) { this.solido(x + s * hx, z, .22, hz, -3, G + .18, .22); this.poe(caixaG(.22, hz, 4.18, .22, .05), this.m.azulejo, x + s * hx, G - 4, z); } return; } const [a, b] = this.p(x, z), e = .22; this.f.fundos.push([a, b, hx, hz, r]); const o = redondo(new THREE.Shape(), hx + e, hz + e, r + e); o.holes.push(redondo(new THREE.Path(), hx - e, hz - e, Math.max(.05, r - e)));
    this.poe(toCreasedNormals(new THREE.ExtrudeGeometry(o, { depth: 2.6, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelOffset: -.05, bevelSegments: 2, curveSegments: 9 }).rotateX(-TAU / 4).translate(0, G + .18 - 2.65, 0), .7), this.m.azulejo, x, 0, z);
    for (const s of [-1, 1]) { this.solido(x + s * hx, z, e, hz, -3, G + .18, e); this.solido(x, z + s * hz, hx, e, -3, G + .18, e); }
  }
  arvore(x, z, s = 1) { this.novo(); const [a, b] = this.p(x, z); this.cilindro(x, z, .28 * s, G - 1, G + 2 * s); this.f.plantas.push([a, G, b, s, 1]); this.f.copas.push({ x: a, y: G + 2.65 * s, z: b, r: 1.75 * s, g: this.g }); }
  palma(x, z, s = 1) { this.novo(); const [a, b] = this.p(x, z); this.cilindro(x, z, .24, G - 1, G + 3 * s); this.f.palmas.push([a, G, b, s]); }
  moita(x, z, s = .4) { const [a, b] = this.p(x, z); this.f.plantas.push([a, G - .04, b, s, 0]); }
  torre(x, z, r = 1.6, h = 5, y = G + 1) { const [a, b] = this.p(x, z); this.f.torres.push([a, b, r, h, y]); }
  cura(x, z, y = G + .5) { const [a, b] = this.p(x, z); this.f.curas.push([a, b, y]); }
  pula(x, z, y = G + .6) { // a bolha que lança para cima, igual à do jardim
    const k = this.k, [a, b] = this.p(x, z); y = groundAt(a, b, y).h; this.novo(); pads.push({ x: a, z: b, y, r: 1.7, k: 0, s: 0, sv: 0 }); this.poe(k.C(1.72, 1.95, .3), this.m.white, x, y + .1, z); this.poe(k.torus(1.5, .09), this.m.steel, x, y + .27, z); this.poe(k.torus(1.84, .035), this.m.aqua, x, y + .16, z); this.poe(k.C(1.44, 1.44, .06, 48), this.m.aqua, x, y + .24, z);
    const t = this.solta(k.padGeo, k.padMaterial(), x, y + .25, z, 1); t.renderOrder = 3; pads.at(-1).mesh = t;
  }
  barraca(x, z, a, b) { // balcão de feira com toldo listrado
    this.novo(); this.bloco(x, z, 1.5, .55, 1.05, { r: .25, cor: a }); for (const s of [-1, 1]) { this.cilindro(x + s * 1.3, z, .07, G + 1.05, G + 2.75); this.poe(this.k.C(.05, .05, 1.8, 12), this.m.steel, x + s * 1.3, G + 1.9, z); } this.solido(x, z, 1.8, 1.15, G + 2.7, G + 3.02, .2); this.poe(caixaG(1.8, 1.15, .14, .2, .06), this.m.white, x, G + 2.7, z);
    for (let i = 0; i < 6; i++) this.poe(new THREE.CylinderGeometry(1.15, 1.15, .6, 20, 1, false, -TAU / 4, TAU / 2).rotateZ(TAU / 4).rotateX(-TAU / 4).scale(1, .24, 1), i % 2 ? this.m.white : a, x - 1.5 + i * .6, G + 2.82, z); for (let i = 0; i < 4; i++) this.poe(new THREE.SphereGeometry(.17, 16, 12), [this.m.sol, this.m.coral, this.m.lime, this.m.aqua][i], x - .9 + i * .6, G + 1.2, z + (i % 2 ? .12 : -.12));
  }
  aneis(x, y, z, r) { for (const [q, t, m, e, v] of [[r, .09, this.m.steel, 'z', .5], [r * 1.12, .06, this.m.gold, 'y', -.4]]) { const o = this.solta(new THREE.TorusGeometry(q, t, 14, 80), m, x, y, z); o.castShadow = true; if (e === 'z') o.rotation.x = 1.2; else o.rotation.y = .8; this.f.gira.push([o, e, v]); } }
  // funde tudo por material: a arena inteira são poucos desenhos. zona: num mapa grande, um desenho por quadra de tantos metros, para a câmera pular as que não vê
  fecha(zona = 0) { const L = []; for (const [m, l] of this.l) { if (!zona) { L.push([m, l]); continue; } const Z = new Map(); for (const g of l) { g.computeBoundingBox(); const b = g.boundingBox, k = Math.round((b.min.x + b.max.x) / 2 / zona) * 100 + Math.round((b.min.z + b.max.z) / 2 / zona); if (!Z.has(k)) Z.set(k, []); Z.get(k).push(g); } for (const q of Z.values()) L.push([m, q]); } for (const [m, l] of L) { const o = new THREE.Mesh(mergeGeometries(l), m), fino = m === this.m.aqua || m === this.m.lime || m === this.m.coral || m.transparent; o.castShadow = !m.transparent; o.receiveShadow = !m.transparent; if (fino || (this.longe && m !== this.m.white && m !== this.m.deck && m !== this.m.janela && m !== this.m.lawn && m !== this.m.piso)) o.layers.set(1); this.f.grupo.add(o);
    if (this.longe && ![this.m.white, this.m.deck, this.m.janela, this.m.lawn, this.m.aqua, this.m.coral].includes(m)) { o.geometry.computeBoundingSphere(); (this.f.miudos ||= []).push(o); }
    else if (this.longe && l.some(g => g.userData.leve)) { o.geometry.computeBoundingSphere(); const q = new THREE.Mesh(mergeGeometries(l.map(g => g.userData.leve || g)), m); q.layers.mask = o.layers.mask; q.visible = false; this.f.grupo.add(q); (this.f.pares ||= []).push([o, q]); } } /* o que é miúdo some de longe (ver lod, em world.js) */ this.f.curas = this.f.curas.map(([x, z, y]) => [x, groundAt(x, z, y).h, z]); }
}
const y0 = h => G + h + .02;

// ---------- 1. duas casas frente a frente, com terraço, e uma praça no meio ----------
function casas(o) {
  const A = G + 4.2, T = A + .4; o.piso(0, 0, 8.2, 9, 2);
  o.novo(); o.cilindro(0, 0, 2.1, G - .5, G + .95); for (const [r, h, y] of [[2.1, .62, 0], [1.75, .95, 0]]) o.poe(o.k.C(r - .06, r, h + .3, 56), o.m.white, 0, G + (h - .3) / 2 + y, 0); o.poe(o.k.torus(2.02, .06), o.m.aqua, 0, G + .6, 0); o.poe(o.k.torus(1.7, .05), o.m.steel, 0, G + .95, 0); o.poe(new THREE.CylinderGeometry(1.74, 2.0, .34, 64, 1, true), o.k.fall, 0, G + .8, 0); o.poe(new THREE.SphereGeometry(.95, 40, 28), o.m.janela, 0, G + 2.5, 0); o.poe(o.k.C(.16, .3, .9, 24), o.m.white, 0, G + 1.3, 0); o.aneis(0, G + 2.5, 0, 1.55);
  o.par((cor, lado) => {
    o.novo(); o.solido(-19, 0, 7.1, 6.3, G - .6, G + PISO, .9, { piso: 1 }); o.poe(caixaG(7.1, 6.3, .7, .9, .05), o.m.deck, -19, G + PISO - .7, 0); const y = G + PISO - .05, h = A - y + .05;
    o.parede(-12.2, -5.9, -12.2, 5.9, y, h, [[.9, 4.9, 1, 2.65], [7.6, 10.2, 0, 2.9]]); o.parede(-25.8, -5.9, -25.8, 5.9, y, h, [[1.2, 3.8, 0, 2.9], [6.4, 10, 1, 2.65]]); o.parede(-25.8, -5.9, -12.2, -5.9, y, h, [[1.4, 4, 1, 2.65], [5.6, 8.2, 0, 2.9], [9.8, 12.2, 1, 2.65]]); o.parede(-25.8, 5.9, -12.2, 5.9, y, h, [[1.2, 3.8, 0, 2.9]]);
    o.laje(-19, 0, 7.3, 6.4, T, { r: 1, piso: o.m.deck, cor }); o.escada(-20.9, 7.45, 'x', 1.9, G, T); o.laje(-13.3, 7.45, 1.28, .95, T, { r: .1, piso: o.m.deck, cor });
    o.bloco(-11.98, -1.6, .16, 4.4, 1.05, { y: T, r: .15, cor }); o.guarda(-25.6, -6.2, -13.2, -6.2, T); o.guarda(-26.1, -5.6, -26.1, 1.4, T); o.guarda(-25.6, 6.2, -14.9, 6.2, T);
    for (const [x, z] of [[-15.4, -3.6], [-15.4, 3.6], [-22, -3.6], [-22, 3.6]]) o.coluna(x, z, .2, T, T + 3.1); o.laje(-18.7, 0, 4.4, 4.6, T + 3.45, { esp: .35, r: 1.4, piso: o.m.lawn, cor });
    o.novo(); o.bloco(-17.4, -.2, .5, 1.7, 1.1, { cor, y: G + PISO }); o.novo(); o.bloco(-22.4, 2.6, 1.3, .45, 1.1, { cor, y: G + PISO });
    o.novo(); o.bloco(-4.6, 4.9, 1.25, 2.9, 2.5, { r: 1.2, cor, y: G + PISO }); o.faixa(-4.6, 4.9, 1.25, 2.9, G + 1.35, 1.2, o.m.janela, .72); // cápsula do trem
    o.novo(); o.canteiro(-9.9, -3.6, .6, 1.9, .85, cor); o.piso(-17, -13, 9.4, 2.5); o.piso(-17, 13.4, 9.4, 2.5); o.piso(-31.4, -4.6, 3, 5.6, 1.2, o.m.deck);
    o.lagoa(-31.4, 6.6, 2.2, 3.9); o.novo(); o.bloco(-3.4, -12.6, 1.7, .6, 1.2, { cor }); o.novo(); o.canteiro(-16.6, -10.6 - 1.9, 1.9, .6, .85, cor); o.novo(); o.bloco(-10.4, 13.4, .7, 1.4, 1.3, { cor }); o.novo(); o.bloco(-19.8, 13.2, 1.2, .6, 1.1, { cor });
    o.vidraca(-13, -18.4, 1.5, -18.4); o.arvore(-20.4, -18.6, 1.1); o.arvore(-5.5, 18.6, 1.15); o.arvore(-30.6, 15.6, 1); o.arvore(-29.6, -15.4, 1.05); o.palma(-36, -8.5, 1); o.palma(-35.6, 13.5, 1.1);
    o.torre(-9.4, -9.4, 1.5, 4.6); o.torre(-25.4, 11.6, 1.5, 4.8); o.torre(-13.6, 18.2, 1.4, 4.4); o.pula(-28.4, 0); for (const [x, z] of [[-24.4, -9.6], [-8.5, 16.8], [-27.6, 9.4], [-34.4, 1.6]]) o.moita(x, z);
    o.cura(-22.6, -2.6); o.cura(-1.5, 14); o.cura(-28.6, -11.4); if (!lado) o.f.nasce = [[-31.4, -7.6], [-30.8, -2.6], [-26.2, -12.8], [-24, 15.6], [-33, -13.4], [-21.4, -9]];
  });
}
// ---------- 2. três pistas em volta de um pavilhão elevado, com piscina de um lado e quadra do outro ----------
function clube(o) {
  const A = G + 3.9, T = A + .4, B = G + 1.2; o.novo(); o.bloco(0, 0, 6.6, 5.2, 1.2, { r: 1.6, topo: o.m.piso });
  o.par(() => { o.escada(-8.3, 0, 'x', 3.6, G, B); o.escada(1.8, -6.9, 'z', 3.6, G, B); for (const z of [-3.6, 3.6]) o.coluna(-5, z, .3, B, B + 4.6); }); o.laje(0, 0, 6, 4.7, B + 5, { r: 2.2, piso: o.m.lawn });
  o.par(cor => { o.bloco(-3.6, 1.4, .35, 1.2, 1, { y: B, r: .3, cor }); }); o.torre(0, 0, 1.5, 3.2, B + .3); o.poe(new THREE.SphereGeometry(1.5, 44, 30), o.m.gl, 0, B + 7, 0); o.poe(o.k.C(.9, 1.2, .5, 40), o.m.white, 0, B + 5.2, 0); o.f.plantas.push([0, B + 5.45, 0, .42, 1]); o.novo(); o.cilindro(0, 0, 1.2, B + 5.02, B + 8.4); o.aneis(0, B + 7, 0, 2.1);
  o.par((cor, lado) => {
    o.piso(-14.6, 0, 5.8, 5.4, 1.4); o.piso(-29.5, 0, 6, 7.2, 1.4); o.piso(0, -10.6, 4.4, 2.7, 1);
    // pavilhão de dois andares, atravessável
    o.novo(); o.solido(-12.6, -12.6, 6.7, 3.7, G - .6, G + PISO, .8, { piso: 1 }); o.poe(caixaG(6.7, 3.7, .7, .8, .05), o.m.deck, -12.6, G + PISO - .7, -12.6); const y = G + PISO - .05, h = A - y + .05;
    o.parede(-19, -9.2, -6.2, -9.2, y, h, [[1.6, 4.2, 0, 2.8], [6.4, 11, 1, 2.6]]); o.parede(-19, -16, -6.2, -16, y, h, [[1.8, 6.2, 1, 2.6], [8.4, 11, 0, 2.8]]); o.parede(-19, -16, -19, -9.2, y, h, [[1, 3.4, 0, 2.8]]); o.parede(-6.2, -16, -6.2, -9.2, y, h, [[2.2, 4.8, 0, 2.8]]);
    o.laje(-12.6, -12.6, 6.8, 3.8, T, { r: .9, piso: o.m.deck, cor }); o.escada(-20.6, -5.9, '-z', 1.9, G, T); o.laje(-20.35, -13.2, 1.2, 1.4, T, { r: .1, piso: o.m.deck, cor }); o.guarda(-18.8, -8.95, -9.8, -8.95, T); o.guarda(-18.8, -16.25, -6.6, -16.25, T); o.bloco(-6.05, -12.6, .16, 2.1, 1, { y: T, r: .15, cor }); o.novo(); o.bloco(-12.4, -12.6, 1.5, .45, 1.1, { cor, y: G + PISO });
    // galeria: cobertura sobre dois blocos, com passagem no meio
    o.novo(); o.bloco(-16.2, 12.6, 2.4, 2.7, 3.3, { cor, r: .8 }); o.bloco(-8.6, 12.6, 1.9, 2.7, 3.3, { cor, r: .8 }); o.laje(-12.6, 12.6, 6.6, 3.1, G + 3.7, { r: .9, piso: o.m.deck, cor }); o.faixa(-16.2, 12.6, 2.4, 2.7, G + 1.2, .8, o.m.janela, .9); o.faixa(-8.6, 12.6, 1.9, 2.7, G + 1.2, .8, o.m.janela, .9);
    o.lagoa(-11, -22.4, 7.4, 2.5, 1.6); o.piso(-11, -18.5, 9, 1, .6, o.m.deck); o.piso(-13, 21.8, 9.6, 4.4, 1, o.m.quadra); for (const [x, z, a, b, c] of [[-8.6, 22.4, .9, .9, 1.25], [-14.4, 19.8, 1.6, .5, 1.2], [-17.6, 23.4, .5, 1.4, 1.2]]) { o.novo(); o.bloco(x, z, a, b, c, { cor, y: G + PISO }); }
    o.novo(); o.bloco(-14.2, -2.4, 1, 1, 2.1, { cor, r: .5, y: G + PISO }); o.novo(); o.canteiro(-12.4, 3, 1.9, .6, .85, cor); o.novo(); o.canteiro(-22.4, 1.6, .6, 2.4, .85, cor); o.novo(); o.bloco(-26.4, -4.6, .5, 1.5, 1.6, { cor, y: G + PISO });
    o.torre(-25.4, -11.6, 1.6, 5); o.torre(-22.6, 9.6, 1.5, 4.6); o.torre(-1, -18.6, 1.4, 4.4); o.pula(-22.6, 15.6); o.arvore(-31, -13, 1.1); o.arvore(-30.6, 13, 1.1); o.arvore(-24.4, -20.4, 1); o.arvore(-26.4, 23, 1.05); o.palma(-34.6, -9.8, 1.1); o.palma(-20.6, -27, 1); o.palma(-3.4, -27.2, 1.1); for (const [x, z] of [[-27.6, 9.4], [-28.6, -9], [-3.6, 17.4], [-20.6, 17.6]]) o.moita(x, z);
    o.cura(-16.4, -14.4); o.cura(-12.7, 16.9); o.cura(-20.6, -18.2); if (!lado) o.f.nasce = [[-31.5, -3.6], [-31.5, 3.4], [-28.4, 5.4], [-28.2, -16.6], [-28.6, 18], [-28.6, 0]];
  });
}
// ---------- 3. canal no meio, cruzado por três pontes, com salões e feira nas margens ----------
function canal(o) {
  const A = G + 3.9, T = A + .4, P = G + 1.5; o.lagoa(0, 0, 2.7, 33, .3, true);
  o.novo(); o.laje(0, 0, 3.6, 2.2, P, { esp: .32, r: .15 }); o.par(cor => { o.escada(-5.7, 0, 'x', 3.4, G, P); for (const z of [-2.05, 2.05]) { o.coluna(-3.25, z, .22, P, P + 3.2); } o.guarda(-2.9, -2.1, 2.9, -2.1, P); }); o.laje(0, 0, 3.9, 2.6, P + 3.55, { esp: .35, r: .6, piso: o.m.lawn }); o.aneis(0, P + 6.2, 0, 1.9); o.poe(new THREE.SphereGeometry(1.1, 40, 28), o.m.gl, 0, P + 6.2, 0); o.poe(o.k.C(.2, .5, 1.6, 28), o.m.white, 0, P + 4.3, 0); o.cilindro(0, 0, .5, P + 3.55, P + 5.1);
  o.par((cor, lado) => {
    o.novo(); o.laje(0, -17.6, 3.6, 1.7, P, { esp: .32, r: .15, cor }); for (const s of [-1, 1]) o.escada(s * 5.7, -17.6, s < 0 ? 'x' : '-x', 3, G, P); for (const s of [-1, 1]) o.guarda(-3.4, -17.6 + s * 1.6, 3.4, -17.6 + s * 1.6, P);
    // salão: atravessável, com terraço voltado para o canal
    o.novo(); o.solido(-14, 0, 5.1, 5.3, G - .6, G + PISO, .8, { piso: 1 }); o.poe(caixaG(5.1, 5.3, .7, .8, .05), o.m.deck, -14, G + PISO - .7, 0); const y = G + PISO - .05, h = A - y + .05;
    o.parede(-9.1, -5, -9.1, 5, y, h, [[.9, 3.4, 1, 2.6], [5.2, 8, 0, 2.8]]); o.parede(-18.9, -5, -18.9, 5, y, h, [[2, 4.8, 0, 2.8], [6.4, 9, 1, 2.6]]); o.parede(-18.9, -5, -9.1, -5, y, h, [[1, 3.4, 1, 2.6]]); o.parede(-18.9, 5, -9.1, 5, y, h, [[5.8, 8.4, 0, 2.8]]);
    o.laje(-14, 0, 5.2, 5.4, T, { r: .9, piso: o.m.deck, cor }); o.escada(-18.2, -6.45, 'x', 1.9, G, T); o.laje(-10.85, -6.35, 1.45, 1.05, T, { r: .1, piso: o.m.deck, cor }); o.bloco(-8.9, 0, .16, 3.4, 1, { y: T, r: .15, cor }); o.guarda(-18.8, -5.2, -12.4, -5.2, T); o.guarda(-19.1, -4.6, -19.1, 1.6, T); o.guarda(-18.8, 5.2, -9.6, 5.2, T); o.novo(); o.bloco(-14.2, .6, .45, 1.6, 1.1, { cor, y: G + PISO });
    // prédio cheio que separa a rota longa do meio, e a feira
    o.novo(); o.bloco(-13.6, -12, 4.2, 1.9, 3.6, { cor, r: 1.1, topo: o.m.lawn }); o.faixa(-13.6, -12, 4.2, 1.9, G + 1.3, 1.1, o.m.janela, 1); o.barraca(-13.8, 9.6, cor); o.barraca(-9.2, 13.2, o.m.sol); o.barraca(-17.6, 14.4, cor); o.novo(); o.bloco(-12.2, 21.6, 3.2, 1.4, 3.4, { cor, r: 1, topo: o.m.lawn }); o.faixa(-12.2, 21.6, 3.2, 1.4, G + 1.2, 1, o.m.janela, .9);
    o.piso(-6.1, -9.6, 1.9, 4.4, .8); o.piso(-15.4, -17.8, 9, 2.4, 1); o.piso(-27.4, 0, 5.4, 8, 1.4); o.piso(-13.6, 16.9 - .3, 8.2, 1, .6); o.novo(); o.bloco(-22, -17.6, .6, 1.4, 1.3, { cor, y: G + PISO }); o.novo(); o.canteiro(-6.2, -9.8, .6, 1.8, .85, cor); o.novo(); o.bloco(-25, 3.6, 1.1, 1.1, 1.3, { cor, y: G + PISO, r: .5 }); o.novo(); o.bloco(-23.6, -4.4, .5, 1.7, 1.2, { cor, y: G + PISO }); o.novo(); o.canteiro(-6.2, 6.4, .6, 1.4, .85, cor);
    o.torre(-22.4, -10.6, 1.6, 5); o.torre(-22.8, 10.6, 1.6, 5); o.torre(-6.4, 21.6, 1.4, 4.4); o.pula(-21.8, 0); o.arvore(-29.4, -12, 1.1); o.arvore(-29.6, 12.4, 1.1); o.arvore(-20.6, 21.4, 1.1); o.arvore(-8.6, -24.6, 1.05); o.palma(-27.4, -21, 1.1); o.palma(-17.4, -25.4, 1); o.palma(-34.6, 5.6, 1.1); for (const [x, z] of [[-26.4, 15.6], [-25.6, -14.8], [-17.6, 17.9 + .8], [-20.8, -21.6]]) o.moita(x, z);
    o.cura(-16.8, 3.2); o.cura(-7.4, 17.2); o.cura(-25.4, -8.8 - .6); if (!lado) o.f.nasce = [[-31, -4.4], [-31, 4.4], [-29.6, 0], [-25.6, -17.8], [-26, 18.6], [-27.6, -6]];
  });
}

// hx, hz: meio tamanho da ilha. fundos: lagoas, onde o terreno desce abaixo do mar
const arena = (nome, hx, hz, faz) => {
  const f = { nome, lados: [hx, hz], S: 2 * Math.max(hx, hz) + 58, limite: Math.hypot(hx, hz) + 4, fundos: [], monta(kit) { this.fundos.length = 0; const o = new Obra(this, kit); faz(o); o.fecha(); this.nasce = [this.nasce, this.nasce.map(([x, z]) => [-x, -z])]; } };
  const beira = (x, z) => { const r = 9, a = Math.abs(x) - hx + r, b = Math.abs(z) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r + 1.3 * Math.sin(x * .19 + 1) + 1.2 * Math.sin(z * .23 + x * .07); };
  const seco = (x, z) => { const d = beira(x, z); return d < 0 ? G : Math.max(G - 8 * ss(d, 0, 26), ilhotas(x, z)); };
  f.relevo = (x, z) => { for (const [a, b, u, v, r] of f.fundos) { const p = Math.abs(x - a) - u + r, q = Math.abs(z - b) - v + r; if (Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) < r) return Math.min(-1.6, seco(x, z)); } return seco(x, z); };
  f.nua = (x, z) => colliders.some(c => !c.s && c.y0 < G + .3 && Math.abs(x - c.x) < c.r + .1 && Math.abs(z - c.z) < c.r + .1 && (c.q ? Math.hypot(Math.max(Math.abs(x - c.x) - c.q[0], 0), Math.max(Math.abs(z - c.z) - c.q[1], 0)) < c.t + .12 : Math.hypot(x - c.x, z - c.z) < c.r + .1));
  return f;
};
export const ARENAS = [null, arena('Twin Villas', 38, 23, casas), arena('Marina Club', 37, 29, clube), arena('Canal Market', 36, 29, canal), baia(Obra)], NA_LISTA = [0, 4] /* os mapas que se pode escolher; os três pequenos estão guardados */, NOMES = ['Garden', ...ARENAS.slice(1).map(a => a.nome)];
