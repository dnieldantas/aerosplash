/* Seis armas de água. Cada uma nasce do perfil lateral (u = para a frente, v = para cima), extrudado com chanfro
   redondo e furos de verdade; reservatórios têm líquido que balança e baixa com o uso. A mão segura em u = -0,1. */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { liquidMaterial } from './glass.js';
import { gloss } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// ---------- materiais ----------
let _m; const mats = () => _m ||= (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); for (const [a, b] of [[16, 16], [48, 48]]) { const g = x.createRadialGradient(a, b, 1, a, b, 17); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(a - 16, b - 16, 32, 32); }
  const dots = new THREE.CanvasTexture(c); dots.wrapS = dots.wrapT = THREE.RepeatWrapping; dots.repeat.set(26, 26); const rub = color => new THREE.MeshPhysicalMaterial({ color, roughness: .52, bumpMap: dots, bumpScale: 1.6, clearcoat: .25, clearcoatRoughness: .4 }), clear = (color, opacity) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: .04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  return { pearl: gloss(0xe4e7f0, { roughness: .22, iridescence: .35, iridescenceIOR: 1.25 }), chrome: new THREE.MeshStandardMaterial({ color: 0xdfe8ee, metalness: 1, roughness: .16 }), dark: gloss(0x25313c, { roughness: .36, clearcoat: .6 }), grey: gloss(0xaab6c0, { roughness: .4, clearcoat: .5 }), blue: gloss(0x1257c9, { roughness: .2 }), navy: gloss(0x1b35c4, { roughness: .16 }), aqua: gloss(0x18bfe4, { roughness: .18 }), lime: gloss(0x4fd42a, { roughness: .16 }), green: gloss(0x25b516, { roughness: .2 }), yellow: gloss(0xffd21c, { roughness: .2 }), orange: gloss(0xff7a18, { roughness: .2 }), red: gloss(0xe8302a, { roughness: .2 }),
    teal: rub(0x0f9fae), rubber: rub(0x2c3943), clear: clear(0xd8f4ff, .24), violet: clear(0xa98be8, .34), azure: clear(0x3f7cf0, .36), lens: new THREE.MeshPhysicalMaterial({ color: 0x0b6fb0, emissive: 0x0a4a80, emissiveIntensity: .5, roughness: .02, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 }), led: new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x22d8ff, emissiveIntensity: 2.4 }) };
})();
// ---------- construção ----------
function outline(pts, r, S = new THREE.Shape()) { // polígono de cantos arredondados
  const n = pts.length; let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) pts = [...pts].reverse(); // sentido único, senão a extrusão tampa os furos
  for (let i = 0; i < n; i++) { const p = pts[(i + n - 1) % n], c = pts[i], q = pts[(i + 1) % n], a = Math.hypot(p[0] - c[0], p[1] - c[1]), b = Math.hypot(q[0] - c[0], q[1] - c[1]), k = Math.min(c[2] ?? r, a * .48, b * .48), x0 = c[0] + (p[0] - c[0]) / a * k, y0 = c[1] + (p[1] - c[1]) / a * k; i ? S.lineTo(x0, y0) : S.moveTo(x0, y0); S.quadraticCurveTo(c[0], c[1], c[0] + (q[0] - c[0]) / b * k, c[1] + (q[1] - c[1]) / b * k); } S.closePath(); return S;
}
class Kit {
  constructor(o) { this.g = new THREE.Group(); this.by = new Map(); this.tanks = []; Object.assign(this, o); }
  put(m, g) { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const key = (this.moving ? 'M' : '') + m.uuid; if (!this.by.has(key)) this.by.set(key, [m, !!this.moving]); this.by.get(key).push(g); return this; }
  // perfil extrudado, w = largura total
  side(m, pts, w, { r = .02, b = .018, holes = [], at = 0 } = {}) { const s = outline(pts, r); for (const h of holes) s.holes.push(outline(h, h.r ?? .025, new THREE.Path())); b = Math.min(b, w * .48); const q = holes.length ? Math.min(b, .013) : b; /* chanfro maior que a parede dobraria a tampa sobre o furo */ let g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: q, bevelOffset: -q, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, b - w / 2); g = toCreasedNormals(g, .7); return this.put(m, g.rotateY(Math.PI / 2).translate(at, 0, 0)); }
  both(m, pts, w, at, o) { return this.side(m, pts, w, { ...o, at }).side(m, pts, w, { ...o, at: -at }); }
  // sólido de revolução ao longo do cano: [u, raio]
  turn(m, pts, v = 0, x = 0, n = 28) { return this.put(m, new THREE.LatheGeometry(pts.map(([u, r]) => new THREE.Vector2(r, u)), n).rotateX(-Math.PI / 2).translate(x, v, 0)); }
  tube(m, r, u0, u1, v = 0, x = 0) { const c = Math.min(.008, r * .3); return this.turn(m, [[u0, 0], [u0, r - c], [u0, r - c], [u0 + c, r], [u0 + c, r], [u1 - c, r], [u1 - c, r], [u1, r - c], [u1, r - c], [u1, 0]], v, x); }
  ring(m, r, t, u, v = 0, x = 0) { return this.put(m, new THREE.TorusGeometry(r, t, 10, 28).translate(x, v, -u)); }
  knob(m, r, w, u, v) { return this.put(m, new THREE.CylinderGeometry(r, r, w, 24).rotateZ(Math.PI / 2).translate(0, v, -u)); }
  decal(draw, u, v, w, h, x) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(s * Math.PI / 2), m); q.position.set(s * x, v, -u); this.g.add(q); } return this; }
  // reservatório: casca transparente e líquido por dentro
  tank(shell, geo, color, hv, hl, center, k = .9) { const s = new THREE.Mesh(geo, shell), l = new THREE.Mesh(geo, liquidMaterial(color)); s.position.copy(center); l.position.copy(center); l.scale.setScalar(k); l.renderOrder = 1; s.renderOrder = 2; s.castShadow = true; this.g.add(l, s); this.tanks.push({ l, hv: hv * k, hl: hl * k }); return this; }
  end() { const G = this.g; G.slide = new THREE.Group(); G.add(G.slide); for (const [m, mv, ...gs] of this.by.values()) { const o = new THREE.Mesh(mergeGeometries(gs), m); o.castShadow = true; (mv ? G.slide : G).add(o); } G.scale.setScalar(this.scale); G.muzzle = V(0, this.mz[1], -this.mz[0]); G.fore = this.fore && V(0, this.fore[1], -this.fore[0]); G.tanks = this.tanks; return G; }
}
const lathe = (pts, n = 36) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(30).map(p => (p.x = Math.max(0, p.x), p)), n);
const lying = g => g.rotateX(-Math.PI / 2), txt = (x, s, a, b, px, color = '#fff', w = 700) => { x.font = `italic ${w} ${px}px Frutiger,"Segoe UI","Open Sans","Noto Sans",sans-serif`; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(s, a, b); };
const wave = (x, cx, cy, r, color) => { x.save(); x.strokeStyle = x.fillStyle = color; x.lineWidth = r * .14; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.clip(); x.beginPath(); x.moveTo(cx - r, cy + r * .1); x.bezierCurveTo(cx - r * .4, cy - r * .6, cx + r * .2, cy + r * .7, cx + r, cy - r * .1); x.lineTo(cx + r, cy + r); x.lineTo(cx - r, cy + r); x.fill(); x.restore(); };

const build = [
  () => { // Gota: pistola compacta, ferrolho cromado e punho emborrachado
    const k = new Kit({ scale: 1.25, mz: [.44, .083] }), m = mats();
    k.side(m.pearl, [[-.235, .035], [.36, .035], [.385, -.0], [.37, -.045], [.25, -.062], [.215, -.15, .05], [.1, -.178, .05], [.0, -.15], [-.03, -.3], [-.2, -.31], [-.165, -.11, .05], [-.245, -.02, .05]], .104, { b: .03, holes: [[[.2, -.066], [.165, -.13], [.085, -.146], [.022, -.115], [.03, -.06]]] });
    k.side(m.teal, [[-.022, -.1], [-.04, -.288], [-.188, -.297], [-.155, -.1, .05], [-.2, -.028], [-.1, -.03]], .118, { b: .03 }).side(m.pearl, [[-.028, -.29], [-.026, -.328], [-.206, -.338], [-.203, -.3]], .112, { b: .02, r: .012 });
    k.side(m.pearl, [[.125, -.055], [.095, -.1, .03], [.105, -.137], [.08, -.137], [.07, -.09, .03], [.085, -.055]], .03, { b: .01, r: .012 });
    k.knob(m.chrome, .022, .112, .13, -.012).knob(m.grey, .014, .116, -.005, -.13);
    k.moving = 1; k.side(m.chrome, [[-.235, .04], [-.215, .128, .03], [.335, .128, .03], [.39, .108], [.39, .04]], .096, { b: .024 }).side(m.teal, [[-.205, .052], [-.192, .11], [-.075, .11], [-.1, .052]], .106, { b: .02, r: .012 });
    for (let i = 0; i < 5; i++) k.both(m.dark, [[.2 + i * .022, .06], [.206 + i * .022, .112], [.212 + i * .022, .112], [.206 + i * .022, .06]], .008, .046, { b: .002, r: .002 });
    k.side(m.dark, [[-.2, .125], [-.195, .146], [-.17, .146], [-.165, .125]], .04, { b: .005, r: .004 }).side(m.aqua, [[.31, .125], [.318, .144], [.332, .144], [.338, .125]], .014, { b: .003, r: .003 }); k.moving = 0;
    k.turn(m.chrome, [[.3, .036], [.415, .036], [.425, .032], [.425, .024], [.4, .021], [.3, .021]], .085).tube(m.dark, .021, .3, .4, .085).tube(m.chrome, .014, .3, .4, .032).ring(m.aqua, .034, .005, .408, .085);
    k.tank(m.clear, lying(new THREE.CapsuleGeometry(.024, .19, 8, 20)).scale(2.65, 1, 1), 0x19b8f0, .024, .1, V(0, .004, -.27), .92);
    return k.decal((x, w, h) => { txt(x, 'GOTA', 10, h / 2, h * .8, '#7d8b96'); x.fillStyle = '#18bfe4'; x.fillRect(w * .62, h * .44, w * .36, h * .12); }, -.07, .008, .22, .036, .0535).end();
  },
  () => { // Esguicho: brinquedo translúcido com garrafinha deitada
    const k = new Kit({ scale: 1.25, mz: [.5, .068] }), m = mats();
    k.side(m.green, [[-.13, .035], [.33, .025], [.35, .06], [.33, .11], [.05, .11], [-.1, .075]], .09, { b: .028 }).side(m.green, [[-.02, .05], [-.035, -.1, .04], [-.055, -.29], [-.215, -.275], [-.165, -.08, .05], [-.16, .05]], .092, { b: .032 });
    k.both(m.green, [[.02, .04], [.03, .19], [.09, .245], [.21, .245], [.27, .17], [.25, .04]], .026, .09, { b: .01, r: .03, holes: [Object.assign([[.075, .075], [.075, .115], [.215, .115], [.215, .075]], { r: .014 })] });
    k.side(m.lime, [[-.27, .238], [-.1, .272, .06], [.2, .272, .05], [.345, .205], [.345, .165], [.19, .235, .05], [-.09, .243, .06], [-.26, .218]], .1, { b: .016, r: .012 }).side(m.green, [[.29, .19], [.345, .19], [.35, .07], [.3, .07]], .1, { b: .02 });
    for (let i = 0; i < 4; i++) k.both(m.lime, [[-.045 - i * .006, -.07 - i * .05], [-.05 - i * .006, -.09 - i * .05], [-.16 - i * .009, -.085 - i * .05], [-.155 - i * .009, -.065 - i * .05]], .012, .045, { b: .005, r: .008 });
    k.tube(m.green, .05, .32, .43, .068); for (let i = 0; i < 4; i++) k.ring(m.lime, .05, .006, .34 + i * .022, .068);
    k.turn(m.yellow, [[.42, 0], [.42, .043], [.44, .043], [.455, .03], [.49, .024], [.5, .018], [.5, .01], [.46, .01]], .068).tube(m.yellow, .06, .25, .34, .165); for (let i = 0; i < 12; i++) k.put(m.yellow, new THREE.CapsuleGeometry(.006, .06, 3, 6).rotateX(Math.PI / 2).translate(Math.cos(i * .5236) * .06, .165 + Math.sin(i * .5236) * .06, -.295));
    k.moving = 1; k.tube(m.chrome, .011, -.03, .06, -.045).turn(m.red, [[.05, 0], [.05, .02], [.075, .028], [.085, .022], [.085, 0]], -.045); k.moving = 0;
    const st = Array.from({ length: 10 }, (_, i) => { const a = i * .6283 + Math.PI / 2, r = i % 2 ? .014 : .032; return [.145 + Math.cos(a) * r, .185 + Math.sin(a) * r]; }); k.both(m.yellow, st, .012, .106, { b: .004, r: .002 });
    k.tank(m.violet, lying(lathe([[0, -.3], [.035, -.293], [.068, -.262], [.078, -.21], [.078, .1], [.076, .2], [.055, .25], [.045, .27]])), 0x8a5cf0, .078, .28, V(0, .165, .0), .93);
    return k.end();
  },
  () => { // Maré: fuzil compacto de coronha integrada, carregador de água
    const k = new Kit({ scale: 1.08, mz: [.74, .092], fore: [.36, -.02] }), m = mats();
    k.side(m.pearl, [[-.6, .15, .04], [-.2, .172], [.12, .172, .06], [.35, .13], [.36, .055], [.2, .012, .05], [.17, -.1, .04], [.02, -.118, .04], [-.02, -.2, .05], [-.15, -.225, .05], [-.24, -.19, .06], [-.29, -.07, .06], [-.6, -.14, .04]], .128, { b: .042, holes: [[[.125, .02], [.12, -.06], [.03, -.075], [.0, -.02], [.015, .02]], [[-.12, .03], [-.115, -.05], [-.15, -.14], [-.205, -.135], [-.225, -.02], [-.21, .03]]] });
    k.side(m.rubber, [[-.655, .15], [-.59, .152], [-.59, -.14], [-.645, -.148]], .132, { b: .03 }); for (let i = 0; i < 5; i++) k.side(m.dark, [[-.664, .115 - i * .055], [-.64, .12 - i * .055], [-.64, .09 - i * .055], [-.664, .085 - i * .055]], .12, { b: .01, r: .008 });
    k.side(m.dark, [[-.21, .165], [-.185, .255, .03], [-.05, .288, .05], [.09, .284, .05], [.2, .205, .05], [.37, .168], [.37, .12], [.12, .165]], .088, { b: .03 }).both(m.aqua, [[-.13, .19], [-.12, .205], [.1, .205], [.14, .19]], .01, .043, { b: .003, r: .006 }); k.side(m.lens, [[-.186, .185], [-.172, .245], [-.16, .245], [-.17, .185]], .06, { b: .006, r: .006, }).side(m.lens, [[.1, .235], [.125, .262], [.18, .218], [.165, .2]], .058, { b: .006, r: .006 });
    k.side(m.dark, [[.19, .0], [.33, .058], [.5, .065], [.53, .035], [.5, -.0, .04], [.38, -.055, .05], [.25, -.055, .04]], .112, { b: .035 }).both(m.aqua, [[.27, -.012], [.3, .008], [.47, .028], [.45, .012], [.33, -.018]], .01, .054, { b: .003, r: .006 });
    k.tube(m.dark, .034, .33, .52, .092).tube(m.chrome, .02, .5, .68, .092).turn(m.chrome, [[.64, .02], [.645, .033], [.735, .033], [.742, .028], [.742, .016], [.7, .014]], .092); for (const u of [.665, .69, .715]) k.ring(m.dark, .033, .005, u, .092); k.ring(m.aqua, .034, .006, .53, .092);
    for (let i = 0; i < 2; i++) k.both(m.dark, [[-.04 + i * .19, .135], [-.035 + i * .19, .148], [.12 + i * .15, .146], [.12 + i * .15, .133]], .01, .061, { b: .003, r: .005 });
    k.side(m.orange, [[.085, .018], [.065, -.02, .02], [.075, -.05], [.055, -.05], [.045, -.01, .02], [.055, .018]], .026, { b: .008, r: .01 }); k.moving = 1; k.both(m.chrome, [[-.07, .095], [-.07, .118], [.01, .118], [.01, .095]], .014, .064, { b: .004, r: .01 }); k.moving = 0;
    { const s = outline([[-.055, .14], [.055, .13], [.07, -.135], [-.045, -.14]], .02), g = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelThickness: .014, bevelSize: .014, bevelOffset: -.014, bevelSegments: 3 }).translate(0, 0, -.02); k.tank(m.clear, toCreasedNormals(g, .7).rotateY(Math.PI / 2), 0x19b8f0, .13, .06, V(0, -.2, .37), .92); }
    k.side(m.aqua, [[-.45, -.322], [-.45, -.345], [-.285, -.345], [-.285, -.322]], .074, { b: .012, r: .01 }); for (let i = 0; i < 3; i++) k.both(m.pearl, [[-.33 - i * .032, -.13], [-.322 - i * .032, -.13], [-.31 - i * .032, -.31], [-.318 - i * .032, -.31]], .006, .034, { b: .002, r: .002 });
    return k.decal((x, w, h) => { wave(x, h * .5, h * .5, h * .4, '#18bfe4'); txt(x, 'MARÉ', h * 1.1, h * .5, h * .62, '#5f7482'); }, -.42, .06, .24, .07, .0645).end();
  },
  () => { // Pulso: bloco branco minimalista com fita de luz
    const k = new Kit({ scale: 1.02, mz: [.64, .07], fore: [.36, -.05] }), m = mats(), du = p => p.map(([u, v, r]) => [u - .07, v, r]);
    k.side(m.pearl, du([[.66, .205, .03], [.68, .16], [.68, -.03], [.66, -.07, .03], [.08, -.07, .04], [.045, -.13, .05], [.035, -.225], [-.17, -.228, .05], [-.4, -.06, .05], [-.45, .06], [-.28, .19, .06]]), .15, { b: .034, holes: [du([[-.085, -.02], [-.07, -.16], [-.17, -.168], [-.33, -.04], [-.31, .0]]), Object.assign(du([[.115, .012], [.115, -.045], [.235, -.045], [.235, .012]]), { r: .028 })] });
    k.side(m.grey, du([[-.26, .182, .06], [-.4, .165], [-.66, .158, .04], [-.69, .12], [-.69, -.035], [-.66, -.07, .04], [-.44, -.07], [-.34, .07, .05]]), .156, { b: .04 }).both(m.pearl, du([[.6, .185], [.6, .045], [-.22, .045], [-.25, .185]]), .014, .074, { b: .007, r: .05 });
    for (const s of [-1, 1]) k.put(m.led, new THREE.CapsuleGeometry(.0075, .68, 6, 12).rotateX(Math.PI / 2).translate(s * .081, .118, -.12));
    { const o = outline(du([[.1, .027], [.1, -.06], [.25, -.06], [.25, .027]]), .042); o.holes.push(outline(du([[.13, .002], [.13, -.036], [.22, -.036], [.22, .002]]), .018, new THREE.Path())); const g = new THREE.ExtrudeGeometry(o, { depth: .14, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelOffset: -.008, bevelSegments: 3 }).translate(0, 0, -.07); k.put(m.orange, toCreasedNormals(g, .7).rotateY(Math.PI / 2)); }
    k.side(m.chrome, du([[.165, .0], [.15, -.02], [.158, -.036], [.143, -.036], [.137, -.01], [.148, .0]]), .03, { b: .006, r: .006 }).both(m.grey, du([[.29, .0], [.29, -.028], [.35, -.028], [.35, .0]]), .012, .076, { b: .005, r: .013 });
    for (let i = 0; i < 6; i++) k.side(m.grey, du([[.05 - i * .003, -.105 - i * .019], [.05 - i * .003, -.112 - i * .019], [.0, -.112 - i * .019], [.0, -.105 - i * .019]]), .156, { b: .002, r: .002 });
    for (const [v, r] of [[.15, .026], [.07, .034], [-.01, .026]]) k.turn(m.chrome, [[.56, r + .012], [.62, r + .012], [.632, r + .006], [.632, r - .008], [.59, r - .01]], v).tube(m.led, r - .012, .58, .6, v).ring(m.aqua, r + .012, .004, .612, v);
    k.moving = 1; k.side(m.aqua, du([[-.05, .195], [-.04, .217], [.12, .217], [.13, .195]]), .05, { b: .008, r: .01 }); k.moving = 0;
    k.tank(m.clear, lying(new THREE.CapsuleGeometry(.05, .2, 8, 24)).scale(1.64, 1, 1), 0x19c8f4, .05, .15, V(0, .06, .57), .93);
    const G = k.end(); G.led = m.led; return G;
  },
  () => { // Hidro: canhão azul com garrafão em cima
    const k = new Kit({ scale: 1.05, mz: [.68, .095], fore: [.36, -.08] }), m = mats();
    k.side(m.blue, [[-.52, .06], [-.47, .135, .04], [-.2, .165], [.5, .178], [.56, .14], [.56, .0], [.5, -.03], [-.3, -.015], [-.5, -.03]], .145, { b: .03 });
    k.side(m.rubber, [[.18, -.005], [.155, -.135, .04], [.01, -.155, .04], [-.04, -.275], [-.19, -.285, .03], [-.44, -.2, .04], [-.525, -.02, .04], [-.3, .0]], .108, { b: .03, holes: [[[.13, -.035], [.11, -.105], [.015, -.115], [.0, -.035]], [[-.2, -.045], [-.205, -.2], [-.34, -.165], [-.42, -.05]]] });
    k.side(m.dark, [[.53, .172], [.63, .155, .04], [.655, .11], [.655, .02], [.62, -.02, .03], [.53, -.024]], .158, { b: .035 }).turn(m.chrome, [[.6, .05], [.67, .05], [.682, .043], [.682, .026], [.64, .022]], .095).ring(m.aqua, .05, .006, .66, .095).knob(m.grey, .02, .164, .59, .03).knob(m.grey, .02, .164, .59, .15);
    k.moving = 1; k.side(m.dark, [[.19, -.015], [.52, -.02], [.5, -.09, .03], [.45, -.115], [.24, -.115], [.2, -.07, .03]], .15, { b: .025 }); for (let i = 0; i < 6; i++) k.both(m.rubber, [[.235 + i * .042, -.04], [.255 + i * .042, -.04], [.24 + i * .042, -.1], [.22 + i * .042, -.1]], .012, .074, { b: .005, r: .005 });
    for (const s of [-1, 1]) k.tube(m.dark, .017, -.06, .28, .112, s * .076); k.moving = 0; k.knob(m.orange, .024, .16, .02, .055).knob(m.chrome, .012, .166, .02, .055);
    k.side(m.orange, [[.085, -.03], [.06, -.07, .02], [.07, -.1], [.05, -.1], [.04, -.06, .02], [.052, -.03]], .028, { b: .008, r: .01 });
    k.put(m.dark, new THREE.CylinderGeometry(.062, .075, .045, 32).translate(0, .188, .1)).put(m.grey, new THREE.CylinderGeometry(.05, .05, .04, 32).translate(0, .222, .1)); for (const s of [.06, .2, .34]) k.side(m.dark, [[s, .168], [s + .01, .19], [s + .09, .19], [s + .1, .168]], .05, { b: .008, r: .008 });
    k.tank(m.clear, lathe([[.032, -.175], [.036, -.15], [.075, -.115], [.092, -.07], [.09, -.03], [.093, .06], [.091, .1], [.07, .15], [.03, .168], [0, .168]]), 0x19b8f0, .16, .09, V(0, .41, .1), .92);
    return k.decal((x, w, h) => { x.fillStyle = '#fff'; txt(x, 'HIDRO', w * .02, h * .3, h * .4); for (let i = 0; i < 9; i++) { x.beginPath(); const a = w * (.62 + i * .042); x.moveTo(a, h * .12); x.lineTo(a + w * .022, h * .12); x.lineTo(a - w * .0, h * .46); x.lineTo(a - w * .022, h * .46); x.fill(); } wave(x, w * .09, h * .76, h * .17, '#8fe6ff'); x.fillStyle = '#ffffffb0'; x.fillRect(w * .2, h * .68, w * .55, h * .03); x.fillRect(w * .2, h * .78, w * .4, h * .03); txt(x, 'H₂O 400', w * .2, h * .92, h * .12, '#fff', 500); }, .4, .075, .27, .13, .0735).end();
  },
  () => { // Íris: precisão, luneta e tanque longo atrás
    const k = new Kit({ scale: .92, mz: [1.0, .075], fore: [.32, -.03] }), m = mats();
    k.side(m.pearl, [[-.33, .14, .04], [-.08, .165], [.28, .15, .05], [.5, .115], [.52, .04], [.3, -.005], [.12, -.025], [.09, -.11, .04], [-.0, -.13], [-.045, -.275], [-.18, -.29], [-.17, -.12, .05], [-.24, -.045, .05], [-.35, .02]], .112, { b: .034, holes: [[[.075, -.03], [.06, -.09], [.0, -.1], [-.015, -.03]]] });
    k.side(m.navy, [[.13, -.03], [.22, .05], [.5, .055], [.555, .03], [.47, -.035, .04], [.24, -.06, .04]], .124, { b: .03 }).both(m.navy, [[-.06, .125], [.06, .13], [.0, .07], [.05, .015], [-.05, .015], [-.11, .075]], .014, .054, { b: .005, r: .012 }).both(m.navy, [[.2, .12], [.3, .115], [.26, .08], [.16, .08]], .012, .054, { b: .005, r: .01 }).side(m.navy, [[-.06, -.14], [-.085, -.255], [-.15, -.26], [-.145, -.14]], .12, { b: .02, r: .02 });
    k.turn(m.pearl, [[.48, .04], [.52, .046], [.56, .036], [.62, .03], [.8, .028], [.82, .034]], .075).ring(m.navy, .034, .008, .62, .075).turn(m.lime, [[.8, .02], [.805, .038], [.98, .034], [.995, .028], [.995, .016], [.95, .014]], .075); for (let i = 0; i < 6; i++) k.ring(m.green, .037 - i * .0005, .005, .83 + i * .025, .075);
    k.tube(m.pearl, .034, -.1, .24, .27).ring(m.pearl, .036, .009, .0, .27).ring(m.pearl, .036, .009, .15, .27).turn(m.orange, [[.22, .034], [.26, .038], [.34, .062], [.35, .06], [.35, .052], [.32, .046]], .27).turn(m.orange, [[-.09, .034], [-.12, .037], [-.18, .054], [-.19, .052], [-.19, .044], [-.17, .04]], .27).tube(m.lens, .045, .3, .32, .27).tube(m.lens, .04, -.17, -.15, .27); k.put(m.pearl, new THREE.CylinderGeometry(.022, .026, .05, 20).translate(0, .315, -.075)).put(m.orange, new THREE.CylinderGeometry(.018, .018, .018, 20).translate(0, .346, -.075)).knob(m.pearl, .02, .1, .075, .27);
    for (const u of [.0, .15]) k.side(m.pearl, [[u - .03, .15], [u - .018, .25], [u + .018, .25], [u + .03, .15]], .03, { b: .008, r: .008 }); k.side(m.grey, [[-.08, .158], [-.07, .178], [.24, .175], [.25, .15]], .045, { b: .006, r: .006 });
    k.moving = 1; k.side(m.orange, [[.3, .13], [.31, .172], [.4, .165], [.42, .12]], .05, { b: .014, r: .014 }); k.moving = 0; k.side(m.red, [[.045, -.028], [.03, -.055, .02], [.038, -.085], [.02, -.085], [.012, -.05, .02], [.02, -.028]], .026, { b: .008, r: .008 });
    k.ring(m.pearl, .1, .014, -.36, .1).ring(m.lime, .1, .008, -.385, .1).side(m.pearl, [[-.31, .14], [-.38, .135], [-.38, .04], [-.32, .02]], .12, { b: .03 });
    k.tank(m.azure, lying(lathe([[0, -.27], [.05, -.262], [.085, -.225], [.098, -.16], [.098, .1], [.098, .2], [.08, .245], [0, .25]])), 0x1f7bff, .098, .26, V(0, .1, .58), .92);
    return k.decal((x, w, h) => { x.translate(w, 0); x.scale(-1, 1); x.setTransform(1, 0, 0, 1, 0, 0); wave(x, h * .5, h * .5, h * .42, '#fff'); txt(x, 'ÍRIS', h * 1.12, h * .54, h * .8); }, .35, .0, .15, .042, .0625).end();
  },
];
// mira: tranco da retícula por tiro; cd: intervalo; n: jatos por disparo; rj: rajada; esp: dispersão (mira, quadril); ret: escala do desenho da retícula; rec: recuo
export const WEAPONS = [
  { nome: 'Droplet', mira: 430, tipo: 'Precision pistol', cd: .2, dmg: 24, vel: 110, r: .1, vida: 1.4, esp: [.001, .005], rec: 1.6, zoom: 48, c: [.35, .95, 1, 1.4] },
  { nome: 'Squirt', jato: 1, mira: 60, tipo: 'Water stream', cd: .05, dmg: 6, vel: 95, r: .075, vida: .36, grav: 1.5, esp: [.0015, .003], rec: .45, zoom: 54, c: [.72, .55, 1, 1.3] },
  { nome: 'Tide', mira: 340, tipo: 'Automatic', cd: .092, dmg: 11, vel: 95, r: .085, vida: 1.4, esp: [.003, .011], rec: 1, zoom: 48, c: [.35, .85, 1, 1.4] },
  { nome: 'Pulse', mira: 260, tipo: 'Three-round burst', cd: .4, rj: 3, dmg: 17, vel: 125, r: .1, vida: 1.4, esp: [.002, .007], rec: 1.1, zoom: 46, c: [.4, 1, 1, 1.9] },
  { nome: 'Hydro', mira: 300, ret: .36, tipo: '12 gauge', cd: .82, bomba: 1, kb: 1.5, cai: [7, 26, .25], n: 14, dmg: 11.5, eco: .7, vel: 72, r: .15, vida: .55, esp: [.07, .1], rec: 7, zoom: 54, c: [.3, .75, 1, 1.4] },
  { nome: 'Iris', mira: 1000, tipo: 'Long range', cd: .95, dmg: 95, vel: 210, r: .12, vida: 1.6, esp: [0, .022], rec: 6, zoom: 22, luneta: [{ fov: 20.6, x: 4 }, { fov: 10.4, x: 8 }], c: [.55, 1, .75, 2] },
];
for (const w of WEAPONS) w.custo = w.dmg * (w.n || 1) * .19 * (w.eco || 1); // mesma água para o mesmo dano: um tanque cheio vale cerca de 525; na Hidro rende mais, porque de longe boa parte se perde
export const makeGun = i => { const g = build[i](); if (WEAPONS[i].bomba) g.pump = 0; return g; };
const p = V(), q = new THREE.Quaternion(), f = V();
// nível e balanço do líquido; mola do ferrolho
export function updateGun(g, dt, level, slosh, kick) {
  if (g.pump > 0) g.pump = Math.max(0, g.pump - dt / .42); const pu = g.pump > 0 ? Math.sin(Math.min(1, Math.max(0, (1 - g.pump) * 1.25 - .25)) * Math.PI) : 0; if (g.foreZ === undefined) g.foreZ = g.fore?.z;
  g.slide.position.z = g.pump !== undefined ? pu * .15 : Math.min(1.4, kick) * .055; if (g.pump !== undefined) g.fore.z = g.foreZ + pu * .15; const s = g.scale.x * (g.parent?.scale.x || 1); if (g.led) g.led.emissiveIntensity = .5 + level / 100 * 2.2 + kick * 2;
  for (const t of g.tanks || []) { t.l.getWorldPosition(p); t.l.getWorldQuaternion(q); f.set(0, 0, -1).applyQuaternion(q); const h = (t.hv * Math.hypot(f.x, f.z) + t.hl * Math.abs(f.y)) * s, u = t.l.material.uniforms; u.level.value = p.y + (level / 50 - 1) * h; u.c0.value.set(p.x, p.z); u.slosh.value.set(-slosh.x * 1.3, -slosh.z * 1.3); }
}
// miniaturas para o painel, renderizadas dos próprios modelos
export function gunIcons(renderer, env, liveEnv) {
  const W = 220, H = 110, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, W / H, .1, 20), rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4 }), px = new Uint8Array(W * H * 16), old = renderer.getRenderTarget(), tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate; sc.environment = env; const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(2, 4, 1.5); sc.add(l); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; const ca = renderer.getClearAlpha(), cc = renderer.getClearColor(new THREE.Color());
  const out = WEAPONS.map((_, i) => { const g = makeGun(i); g.scale.setScalar(1); sc.add(g); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V()), z = b.getSize(V()); cam.position.set(c.x + 6, c.y + 1.1, c.z - 1.5); cam.lookAt(c); cam.fov = 2 * Math.atan(Math.max(z.z / 2 * H / W, z.y / 2) * 1.12 / 6) * 57.3; cam.updateProjectionMatrix(); updateGun(g, 0, 75, V(), 0);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, px); const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const x = k.getContext('2d'), d = x.createImageData(W * 2, H * 2); for (let y = 0; y < H * 2; y++) for (let a = 0; a < W * 2; a++) { const s = ((H * 2 - 1 - y) * W * 2 + a) * 4, t = (y * W * 2 + a) * 4; for (let e = 0; e < 3; e++) d.data[t + e] = 255 * Math.pow(px[s + e] / 255, 1 / 2.2); d.data[t + 3] = px[s + 3]; } x.putImageData(d, 0, 0); g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); return k.toDataURL(); });
  renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh; rt.dispose(); return out;
}
