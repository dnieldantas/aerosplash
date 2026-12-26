/* Corpo do golfinho e da esfera de cristal. O corpo é uma pele só, refeita a cada quadro em volta de uma espinha que curva
   e ondula; nadadeiras, cauda, olhos e mandíbula ficam presos a pontos dessa espinha. A frente é -z, como em todo o jogo. */
import * as THREE from 'three';
import { NOISE, SKYCOL, SUN, liveEnv, nt, uTime } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: ss } = THREE.MathUtils;
// ao longo do corpo, do bico (0) à cauda (1), em comprimentos de corpo: [s, meia largura, meia altura, desvio vertical]
const PERFIL = [[0, .004, .003, -.017], [.012, .015, .009, -.016], [.05, .021, .013, -.014], [.095, .027, .019, -.009], [.125, .042, .045, .003], [.16, .06, .069, .009], [.22, .079, .088, .006], [.32, .095, .106, 0], [.42, .098, .11, -.002], [.52, .088, .1, 0], [.64, .065, .079, .004], [.76, .041, .056, .006], [.86, .021, .037, .006], [.93, .012, .023, .005], [.975, .008, .011, .004], [1, .001, .002, .004]];
const MEIO = .42; // o centro do modelo fica aqui
const em = (s, k) => { let i = 1; while (i < PERFIL.length - 1 && PERFIL[i][0] < s) i++; const a = PERFIL[i - 1], b = PERFIL[i], p = PERFIL[Math.max(0, i - 2)], n = PERFIL[Math.min(PERFIL.length - 1, i + 1)], h = b[0] - a[0], t = clamp((s - a[0]) / h, 0, 1), d0 = (b[k] - p[k]) / (b[0] - p[0] || 1) * h, d1 = (n[k] - a[k]) / (n[0] - a[0] || 1) * h, u = t * t, w = u * t; const y = (2 * w - 3 * u + 1) * a[k] + (w - 2 * u + t) * d0 + (3 * u - 2 * w) * b[k] + (w - u) * d1; return clamp(y, Math.min(a[k], b[k]), Math.max(a[k], b[k])); };
export const grossura = s => em(s, 2);

const DORSO = new THREE.Color(0x0b46a8), FLANCO = new THREE.Color(0x2e9ff0), VENTRE = new THREE.Color(0xf2fbff), tmp = new THREE.Color();
// dorso azul fundo, uma faixa clara que varre o flanco e ventre quase branco; a linha sobe na cabeça e desce atrás da nadadeira
const pinta = (s, y) => { const l = -.18 + .16 * Math.sin(s * 7.2 + .6) + .1 * ss(s, .55, .9); return tmp.copy(VENTRE).lerp(FLANCO, ss(y, l - .16, l + .1)).lerp(DORSO, ss(y, l + .12, l + .72)); };

// nadadeira: folha de seção em gota. ponta, corda e recuo ao longo da envergadura u; cresce em +y, com o corte da frente em -z
const folha = (alt, corda, recuo, esp, cor, NU = 12, NV = 9) => {
  const p = [], c = [], ix = []; for (const f of [1, -1]) { const b = p.length / 3; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, v = j / NV, C = corda(u), t = esp * (1 - u * .75) * Math.sqrt(v) * (1 - v) * 2.6 * Math.min(1, C * 9); p.push(f * t, u * alt, recuo(u) + v * C); cor(u, v); c.push(tmp.r, tmp.g, tmp.b); if (i < NU && j < NV) { const a = b + i * (NV + 1) + j, d = a + NV + 1; f > 0 ? ix.push(a, d, a + 1, a + 1, d, d + 1) : ix.push(a, a + 1, d, a + 1, d + 1, d); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
const azul = (k = 0) => (u, v) => tmp.copy(DORSO).lerp(FLANCO, k + .35 * u + .15 * v);

let GEO = null;
const geos = () => GEO ||= {
  dorsal: folha(.118, u => .125 * (1 - u) ** .8 + .006, u => .098 * u ** 1.25, .011, azul(.05)),
  peito: folha(.16, u => .07 * (1 - u * .82) * Math.sqrt(1 - u ** 6) + .003, u => .085 * u ** 1.3, .009, azul(.12)),
  cauda: folha(.145, u => .085 * (1 - u) ** .7 + .016 * u * (1 - u) + .003, u => .072 * u ** 1.5 - .012, .008, azul(.02)),
  olho: new THREE.SphereGeometry(.0125, 18, 14), brilho: new THREE.SphereGeometry(.0042, 10, 8),
  boca: (() => { // mandíbula: metade de baixo do bico, com a dobra em z = 0
    const p = [], c = [], ix = [], N = 14, M = 14; for (let i = 0; i <= N; i++) { const s = i / N, w = .0245 * Math.sqrt(1 - (1 - s) ** 3 * .999) * (.62 + .38 * s) + .0005, h = w * .62; for (let j = 0; j <= M; j++) { const a = Math.PI + j / M * Math.PI; p.push(Math.cos(a) * w, Math.sin(a) * h, -.118 + s * .125); tmp.copy(VENTRE).lerp(FLANCO, .3 * ss(-Math.sin(a), .5, 0)); c.push(tmp.r, tmp.g, tmp.b); if (i < N && j < M) { const q = i * (M + 1) + j; ix.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })(),
};

/* pose: arco (curva vertical em radianos, positivo encolhe a barriga), lado (curva para o lado), nado (força da cauda), fase, boca (0 a 1), asa (peitorais abertas) */
export class Delfim extends THREE.Group {
  constructor(L = 10, AN = 46, GO = 30) {
    super(); this.L = L; this.AN = AN; this.GO = GO; this.arco = this.lado = this.nado = this.fase = this.boca = this.asa = 0; const G = geos();
    this.pele = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .2, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.25, iridescence: .25, iridescenceIOR: 1.25, emissive: 0x4fc4ff, emissiveIntensity: 0, side: THREE.DoubleSide });
    this.escuro = new THREE.MeshPhysicalMaterial({ color: 0x05070d, roughness: .05, clearcoat: 1 }); this.claro = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.garganta = new THREE.MeshStandardMaterial({ color: 0xff8fa8, roughness: .35 });
    const g = this.geo = new THREE.BufferGeometry(), n = (AN + 1) * (GO + 1), c = new Float32Array(n * 3), ix = []; this.raios = [];
    for (let i = 0; i <= AN; i++) { const s = (i / AN) ** 1.18; this.raios.push({ s, w: em(s, 1), h: em(s, 2), y: em(s, 3), dw: (em(Math.min(1, s + .01), 2) - em(Math.max(0, s - .01), 2)) / .02 }); for (let j = 0; j <= GO; j++) { pinta(s, Math.sin(j / GO * 6.28318)).toArray(c, (i * (GO + 1) + j) * 3); if (i < AN && j < GO) { const q = i * (GO + 1) + j; ix.push(q, q + 1, q + GO + 1, q + 1, q + GO + 2, q + GO + 1); } } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V(), .75);
    const e = this.corpo = new THREE.Group(); e.scale.setScalar(L); this.add(e); const M = (geo, m = this.pele, pai = e) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = m === this.pele; pai.add(o); return o; };
    M(g); const nos = this.nos = {}; for (const [k, s] of [['dorsal', .46], ['peito', .285], ['cauda', .955], ['cabeca', .145], ['boca', .118]]) { nos[k] = new THREE.Group(); nos[k].s = s; e.add(nos[k]); }
    M(G.dorsal, this.pele, nos.dorsal).position.y = grossura(.46) - .016;
    this.asas = [-1, 1].map(x => { const p = new THREE.Group(), o = M(G.peito, this.pele, p); p.position.set(x * .072, -.058, 0); nos.peito.add(p); p.x = x; return p; });
    for (const x of [-1, 1]) { const o = M(G.cauda, this.pele, nos.cauda); o.rotation.z = -x * Math.PI / 2; o.position.set(-x * .004, .004, 0); }
    for (const x of [-1, 1]) { const o = M(G.olho, this.escuro, nos.cabeca); o.position.set(x * (em(.145, 1) - .002), -.007, 0); o.scale.set(.6, 1, 1.15); M(G.brilho, this.claro, nos.cabeca).position.set(x * (em(.145, 1) + .0045), -.0025, -.0035); }
    this.mand = M(G.boca, this.pele, nos.boca); this.mand.position.set(0, -.018, .004); const go = M(new THREE.PlaneGeometry(.02, .085).rotateX(-Math.PI / 2).translate(0, -.002, -.045), this.garganta, this.mand); go.castShadow = false; this.garganta.side = THREE.DoubleSide;
    this.esp = Array.from({ length: AN + 1 }, () => ({ p: V(), t: 0, f: 0 })); this.molda();
  }
  // refaz a espinha a partir do meio e depois a pele em volta dela
  molda() {
    const { AN, GO, esp, raios, arco, lado, nado, fase } = this, P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array;
    const ang = s => { const w = Math.max(0, (s - .3) / .7); return arco * (s - MEIO) * (s < MEIO ? 1.15 : 1) + nado * w ** 1.6 * Math.sin(fase - s * 3.6) - nado * .1 * Math.sin(fase) * Math.max(0, 1 - s * 4); }, curva = s => lado * (s - MEIO);
    let m = 0; while (raios[m].s < MEIO) m++; const passo = (a, b, ds, sinal) => { const t = (a.t + b.t) / 2, f = (a.f + b.f) / 2, c = Math.cos(t) * ds * sinal; b.p.set(a.p.x + Math.sin(f) * c, a.p.y - Math.sin(t) * ds * sinal, a.p.z + Math.cos(f) * c); };
    for (let i = 0; i <= AN; i++) { esp[i].t = ang(raios[i].s); esp[i].f = curva(raios[i].s); } esp[m].p.set(0, 0, 0); for (let i = m + 1; i <= AN; i++) passo(esp[i - 1], esp[i], raios[i].s - raios[i - 1].s, 1); for (let i = m - 1; i >= 0; i--) passo(esp[i + 1], esp[i], raios[i + 1].s - raios[i].s, -1);
    for (let i = 0, q = 0; i <= AN; i++) { const { w, h, y, dw } = raios[i], { p, t, f } = esp[i], st = Math.sin(t), ct = Math.cos(t), sf = Math.sin(f), cf = Math.cos(f), ux = sf * st, uz = cf * st; for (let j = 0; j <= GO; j++, q += 3) { const a = j / GO * 6.28318, c = Math.cos(a), s = Math.sin(a), X = w * c, Y = h * s + y; P[q] = p.x + cf * X + ux * Y; P[q + 1] = p.y + ct * Y; P[q + 2] = p.z - sf * X + uz * Y; const nx = c / w, ny = s / h, l = 1 / Math.hypot(nx, ny), a1 = nx * l, b1 = ny * l; let e = -dw * .9; if (i === 0) e = -6; const k = 1 / Math.hypot(1, e); N[q] = (cf * a1 + ux * b1 + sf * ct * e) * k; N[q + 1] = (ct * b1 - st * e) * k; N[q + 2] = (-sf * a1 + uz * b1 + cf * ct * e) * k; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    for (const k in this.nos) { const o = this.nos[k]; this.em(o.s, o.position); let i = 1; while (i < AN && raios[i].s < o.s) i++; o.rotation.set(-esp[i].t, esp[i].f, 0, 'YXZ'); o.rotation.x = esp[i].t; }
    this.nos.cauda.rotation.x += nado * .8 * Math.cos(fase - 3.9); for (const p of this.asas) p.rotation.set(.35 - this.asa * .25, 0, p.x * -(2.35 - this.asa * .75 + Math.sin(fase * .5) * .06)); this.mand.rotation.x = -this.boca * .42;
  }
  em(s, o) { const r = this.raios; let i = 1; while (i < this.AN && r[i].s < s) i++; return o.copy(this.esp[i - 1].p).lerp(this.esp[i].p, clamp((s - r[i - 1].s) / (r[i].s - r[i - 1].s), 0, 1)); }
  // ponto da espinha no mundo
  ponto(s, o = V()) { this.updateMatrixWorld(); return this.em(s, o).applyMatrix4(this.corpo.matrixWorld); }
  // acerto: a esfera (p, r) toca o corpo? 'head' na cabeça, 'torso' no resto
  toca(p, r) { const q = this.corpo.worldToLocal(tv.copy(p)), e = r / this.L; if (q.lengthSq() > (.75 + e) ** 2) return null; for (let i = 0; i <= 14; i++) { const s = .03 + i / 14 * .92; this.em(s, tw); if (q.distanceTo(tw) < grossura(s) * .96 + e + .008) return s < .2 ? 'head' : 'torso'; } return null; }
  dispose() { this.geo.dispose(); }
}
const tv = V(), tw = V();

/* Esfera de cristal: vidro violeta e verde-água, com linhas de globo e um véu que gira por dentro. carga (0 a 1) a acende em dourado */
export const cristal = (r = 1.7) => {
  const u = { carga: { value: 0 }, bate: { value: 0 }, sun: { value: SUN }, liveEnv, uTime, nt }, m = new THREE.Mesh(new THREE.SphereGeometry(r, 56, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 n,v,p; void main(){ p=normalize(position); vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 n,v,p; uniform float carga,bate,uTime; uniform vec3 sun; uniform samplerCube liveEnv; ${NOISE} ${SKYCOL}
      void main(){ vec3 N=normalize(n),W=normalize(v); float nv=max(dot(N,W),0.),F=.04+.96*pow(1.-nv,3.2);
        vec3 re=textureLod(liveEnv,reflect(-W,N),0.).rgb,ra=textureLod(liveEnv,refract(-W,N,.72),1.5).rgb; float a=atan(p.z,p.x),b=asin(clamp(p.y,-1.,1.));
        float nuv=noise(vec2(a*1.6+uTime*.25,b*2.4-uTime*.12))*.6+noise(vec2(p.x*4.+uTime*.3,p.y*5.+p.z*3.))*.4; vec3 cor=mix(vec3(.4,.2,.98),vec3(.06,.8,.95),smoothstep(.42,.78,nuv+p.y*.22)); cor=mix(cor,vec3(.95,.55,.95),smoothstep(.62,.9,nuv)*.6);
        vec2 g=abs(fract(vec2(a/6.28318*12.,b/3.14159*8.)+.5)-.5)/fwidth(vec2(a/6.28318*12.,b/3.14159*8.)); float lin=(1.-smoothstep(0.,1.6,min(abs(a)>3.1?9.:g.x,g.y)))*smoothstep(1.5,1.2,abs(b));
        cor=mix(cor,vec3(1.,.55,.06),carga*.75); vec3 c=mix(ra*(.55+cor*.7)+cor*.22,re*1.15,F); c+=cor*pow(1.-nv,2.)*.55+vec3(.9,1.,1.)*lin*(.28+carga*.7); c+=vec3(1.,.95,.85)*pow(max(dot(reflect(-W,N),sun),0.),260.)*5.; c+=vec3(1.,.55,.12)*carga*carga*(.12+.12*sin(uTime*22.)); c+=bate*vec3(.8,.95,1.);
        c=mix(c,vec3(1.,.62,.1)*(.55+.6*nuv)+re*F+vec3(1.,.95,.7)*lin*.5,carga*.72); gl_FragColor=vec4(c,mix(.8,.98,max(F,carga))); }` })); m.u = u; m.renderOrder = 3; return m;
};
