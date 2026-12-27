/* O boneco do John Frutiger e o que ele carrega. A base é o próprio boneco do jogador: cabeça, tronco, braços e pernas em peças inteiriças e flutuantes, sem juntas.
   Por cima vão a roupa, o cabelo e o rosto. Cada braço vai do ombro à mão e cada perna, do pé ao quadril; cabelo, gravata e abas do paletó balançam por molas.
   Medidas para um boneco de 1,9 m, de frente para -z e com os pés em y = 0. Quem luta está em john.js */
import * as THREE from 'three';
import { Molas } from './fauna.js'; import { CORPO } from './rig.js';
import { NOISE, SUN, liveEnv, nt, uTime } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: ss } = THREE.MathUtils, TAU = Math.PI * 2, gau = (x, l) => Math.exp(-x * x / (l * l)), fr = x => x - Math.floor(x);

/* ---------- esqueleto: nome, pai e posição de repouso ---------- */
const OSSOS = [['quadril', null, 0, .66, 0], ['coluna', 'quadril', 0, .76, 0], ['peito', 'coluna', 0, .96, 0], ['pescoco', 'peito', 0, 1.3, 0], ['cabeca', 'pescoco', 0, 1.36, 0], ['mecha2', 'cabeca', 0, 1.74, .16], ['grav0', 'peito', 0, 1.235, -.2], ['grav1', 'grav0', 0, 1.1, -.275], ['grav2', 'grav1', 0, .96, -.32]];
for (const i of [0, 1]) for (const n of ['braco', 'mao', 'perna']) OSSOS.push([n + i, null, 0, 0, 0]);
const POS = Object.fromEntries(OSSOS.map(([n, , x, y, z]) => [n, V(x, y, z)])), BRACO = .56; // comprimento da peça do braço

/* ---------- gel: a mesma luz do jogador, em qualquer cor. a: cor do lado do sol; b: cor de onde a luz atravessa; re: quanto espelha; bolhas: gel com bolhas dentro ---------- */
const gel3 = (un, a, b, { re = .16, fundo = .35, bolhas = 0, oval = 1, barra = null } = {}) => {
  const m = new THREE.MeshPhysicalMaterial({ color: a, roughness: .5, specularIntensity: 0, side: THREE.DoubleSide });
  const C = c => ({ value: new THREE.Color(c) }), [y0, y1, ca, cb, cp] = barra || [-9, -9, 0, 0, 0]; m.U = { A: C(a), B: C(b), Y: { value: new THREE.Vector2(y0, y1) }, Ca: C(ca), Cb: C(cb), Cp: C(cp) }; // barra: a mesma peça muda de cor abaixo de y0 (mão, sapato) e entre y0 e y1 (punho)
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.U, { liveEnv, uTime, nt, sunDir: { value: SUN }, G: { value: new THREE.Vector3(re, fundo, bolhas) }, ov: { value: oval } }, un);
    s.vertexShader = 'varying vec3 vWP,vO;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz; vO=position;');
    s.fragmentShader = `varying vec3 vWP,vO; uniform samplerCube liveEnv; uniform vec3 sunDir,A,B,Ca,Cb,Cp; uniform vec2 Y; uniform vec3 G; uniform float brasa,neon,ov,uTime; ${NOISE}\n` + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 N=inverseTransformDirection(normal,viewMatrix),Vw=normalize(cameraPosition-vWP),H=normalize(sunDir+Vw); float NV=max(dot(N,Vw),0.),NL=dot(N,sunDir),sh=1.;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        sh=receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,.0,3.,vDirectionalShadowCoord[0]):1.; sh=mix(1.,sh,smoothstep(-.05,.25,NL));
      #endif
      vec3 inn=refract(-Vw,N,.72); float through=.75*smoothstep(-.25,.95,-NL)+.7*smoothstep(.35,-.85,N.y)+.6*pow(max(dot(inn,sunDir),0.),4.); vec3 amb=textureLod(liveEnv,N,5.).rgb;
      float fy=fwidth(vO.y)+1e-5,b0=smoothstep(Y.x+fy,Y.x-fy,vO.y),b1=smoothstep(Y.y+fy,Y.y-fy,vO.y); vec3 A1=mix(mix(A,Cp*.8,b1),Ca,b0),B1=mix(mix(B,Cp,b1),Cb,b0);
      vec3 c=mix(A1,A1*.62,smoothstep(-.1,.9,NL)*.5); c=mix(c,B1,clamp(through,0.,1.)*mix(.55,1.,sh)); c=mix(c,mix(B1,vec3(1.),.6),smoothstep(.95,1.7,through)*.6*mix(.5,1.,sh)); c*=.74+.4*amb; c+=outgoingLight*G.y;
      if(G.z>.01){ vec2 q=vec2(vO.x*26.,vO.y*26.-uTime*.55),i=floor(q),h=fract(q)-.5; float r=.16+.22*hash(i+9.),d=length(h-(vec2(hash(i),hash(i+4.))-.5)*.35),b=smoothstep(r,r-.06,d)*step(.35,hash(i+2.)); c=mix(c,vec3(.8,.98,1.),b*(.25+.75*smoothstep(r*.4,r*.95,d))*G.z); c+=B1*.18; }
      vec3 rf=reflect(-Vw,N); float F=.05+.95*pow(1.-NV,4.); c=mix(c,textureLod(liveEnv,rf,.6).rgb,clamp(F*.8+G.x,0.,.88)); c=mix(c,A1*.4,smoothstep(.42,.2,NV)*smoothstep(.05,.2,NV)*.3); c+=mix(B1,vec3(1.),.4)*smoothstep(.2,.04,NV)*.3;
      float h=dot(N,H),o=smoothstep(.93,.965,h)*mix(.35,.9,smoothstep(.93,1.,h)); c=mix(c,vec3(.95,.98,1.),o*sh*ov); c+=pow(max(h,0.),900.)*5.*sh*ov;
      c+=mix(vec3(.05,.55,1.),vec3(1.,.1,.65),smoothstep(-.4,.4,N.x))*pow(1.-NV,2.)*neon; c+=vec3(1.,.5,.25)*brasa*(.2+pow(1.-NV,2.)); outgoingLight=c;
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'gel3'; return m;
};

/* ---------- formas ---------- */
const lathe = (pts, n = 40) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(30).map(p => (p.x = Math.max(0, p.x), p)), n);
// grade de N x M pontos; f(u, v, o) escreve em o. refaz(geo) recalcula a mesma malha
const grade = (N, M, f) => { const g = new THREE.BufferGeometry(), ix = [], o = V(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * (M + 1) * 3), 3)); for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * (M + 1) + j; ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } g.setIndex(ix); g.refaz = (h = f) => { const p = g.attributes.position; for (let i = 0, q = 0; i <= N; i++) for (let j = 0; j <= M; j++, q++) { h(i / N, j / M, o); p.setXYZ(q, o.x, o.y, o.z); } p.needsUpdate = true; g.computeVertexNormals(); return g; }; return g.refaz(); };
const RC = .275, TY = .27; // raio da cabeça e altura do centro dela sobre o osso
// ponto sobre a cabeça: a em volta (0 é a frente), e a altura em radianos; h: quanto fica acima da pele
const bola = (a, e, h, o) => o.set(Math.sin(a) * Math.cos(e) * (RC + h), TY + Math.sin(e) * (RC + h), -Math.cos(a) * Math.cos(e) * (RC + h));
// mecha de cabelo grossa, de boneco de vinil: segue os pontos P com a largura w e termina em ponta
const mecha = (P, w, h = .5, fim = 1.6) => { const c = new THREE.CatmullRomCurve3(P.map(p => V(...p))), t = V(), n = V(), b = V(), p = V(); return grade(22, 14, (u, v, o) => { const g = v * TAU; c.getPoint(u, p); c.getTangent(u, t); n.set(p.x, 0, p.z).normalize(); b.crossVectors(t, n).normalize(); n.crossVectors(b, t); const r = w * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u * 4 + .02)) ** 2)) * (1 - u ** fim * .999) ** .75; o.copy(p).addScaledVector(b, Math.cos(g) * r).addScaledVector(n, Math.sin(g) * r * h); }); };
const TORSO = [[0, 0], [.27, .005], [.355, .045], [.38, .13], [.36, .28], [.315, .43], [.25, .56], [.14, .65], [0, .68]], perfil = new THREE.SplineCurve(TORSO.slice(1, 8).map(p => new THREE.Vector2(p[1], p[0]))), raioT = y => { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (perfil.getPoint(m).x < y) a = m; else b = m; } return perfil.getPoint(a).y; };
const RT = Array.from({ length: 81 }, (_, i) => raioT(.005 + i / 80 * .645)), rT = y => { const q = clamp((y - .005) / .645 * 80, 0, 79.99), i = q | 0; return lerp(RT[i], RT[i + 1], q - i); };
/* paletó: casca aberta na frente. vao: meio ângulo da abertura na altura y; k abre as abas. A borda é grossa e a lapela, dobrada para fora, vai do ombro ao botão */
const vao = (y, k) => (y > .24 ? lerp(.035, 1.02, ss(y, .24, .66) ** .85) : lerp(.035, .34, ss(.24 - y, .02, .24))) + k * lerp(.95, .45, ss(y, .3, .66)), noTorso = (a, y, h, o) => { const r = rT(y) + h; return o.set(Math.sin(a) * r, y, -Math.cos(a) * r * .82); };
const casca = k => (u, v, o) => { const y = lerp(-.02, .655, u), g = vao(y, k), t = v * 2 - 1, a = Math.sign(t || 1) * lerp(Math.PI, g, Math.abs(t)), dob = Math.abs(t) > .985 ? 0 : 1; noTorso(a, y, .004 + .021 * dob * (u < .01 || u > .99 ? .2 : 1), o); };
const lapela = (x, k) => (u, v, o) => { const y = lerp(.235, .635, u), g = vao(y, k), w = (.5 * Math.sin(Math.min(1, u * 1.25) * 1.5708) * (1 - .35 * ss(u, .8, 1))) * .2 / Math.max(.16, rT(y)) * (u > .7 && u < .75 ? .86 : 1), c = v * TAU, q = .5 + .5 * Math.cos(c); noTorso(x * (g - .02 + q * w), y, .03 + Math.sin(c) * .012, o); };
const caixaG = (w, h, d, r) => { const f = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; f.absarc(a, b, r, 0, Math.PI / 2); f.absarc(-a, b, r, Math.PI / 2, Math.PI); f.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); f.absarc(a, -b, r, Math.PI * 1.5, TAU); return new THREE.ExtrudeGeometry(f, { depth: d, bevelSize: r * .4, bevelThickness: d * .5, bevelSegments: 5, curveSegments: 8 }).translate(0, 0, -d / 2); };

/* ---------- cores: [lado do sol, luz atravessando] ---------- */
const COR = { pele: [0x3aa6e8, 0x9cf4ff], roupa: [0x04060b, 0x0b2038], camisa: [0x35b8dc, 0xbdf8ff], gravata: [0x0a5cff, 0x38e0ff], cabelo: [0x0a0605, 0x2a160c], sapato: [0x030304, 0x101c2c] };
const geos = {}, G = (k, f) => geos[k] ||= f();


/* ---------- contas de braço e perna ---------- */
const v1 = V(), v3 = V(), v4 = V(), S = V(), Tq = V(), ex = V(), ey = V(), ez = V(), mb = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qa = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
// orientação que leva -y para dir, com z o mais perto possível de frente
const rumo = (dir, frente, q) => { ey.copy(dir).negate().normalize(); ez.copy(frente).addScaledVector(ey, -frente.dot(ey)); if (ez.lengthSq() < 1e-6) ez.set(ey.y, -ey.x, 0); ez.normalize(); ex.crossVectors(ey, ez); return q.setFromRotationMatrix(mb.makeBasis(ex, ey, ez)); };


/* ---------- cabelo e barba ---------- */
const touca = (borda, h) => grade(26, 64, (u, v, o) => { const a = (v * 2 - 1) * Math.PI, b = borda(a), e = lerp(Math.PI / 2, b, u); bola(a, e, (h(a, e, u)) * Math.sin(Math.min(1, (1 - u) * 7) * 1.5708) - .012 * ss(u, .93, 1), o); });
// penteado para trás e preso atrás das orelhas, com as pontas na altura do queixo; barba curta e fechada
const cabelo = (pe, M) => {
  const pente = (a, e) => .0045 * Math.cos(Math.sin(a) * Math.cos(e) * 34) * ss(Math.cos(a) * Math.cos(e), -.9, .2); // sulcos do pente, da testa para trás
  pe('cabeca', G('jTouca', () => touca(a => { const c = Math.cos(a); return lerp(-.36, .7 - .13 * gau(a, .2), ss(c, .12, .55)) + .2 * gau(Math.abs(a) - 1.28, .2); }, (a, e) => .02 + .024 * ss(e, .55, 1.15) * ss(Math.cos(a), -.5, .6) - .012 * gau(Math.sin(a) * Math.cos(e) - .1, .035) * ss(e, .5, .9) + pente(a, e))), M.cabelo);
  pe('mecha2', G('jNuca', () => grade(34, 90, (u, v, o) => { const a = lerp(1.36, TAU - 1.36, v), borda = Math.sin(v * Math.PI) ** .3, sulco = .5 + .5 * Math.cos(a * 13 + Math.sin(a * 3) * .8), t = u < .5 ? u * 2 : 2 - u * 2, fora = u < .5 ? 1 : 0, y = lerp(.12, -(.25 + .014 * sulco), t), r = Math.sqrt(Math.max(.03, RC * RC - Math.max(0, y) ** 2)) + .008 + fora * borda * (.018 + .016 * sulco * ss(t, .1, .8)) - .045 * ss(t, .25, .8) + .03 * ss(t, .8, 1); o.set(Math.sin(a) * r, y, -Math.cos(a) * r); })), M.cabelo, 0, TY + 1.36 - 1.74, -.16);
  pe('cabeca', G('jBarba', () => grade(26, 70, (u, v, o) => { const t = v * 2 - 1, a = t * 1.68, topo = lerp(-.4, .12, ss(Math.abs(t), .42, .84)), e = lerp(topo, -1.3, u), x = Math.sin(a) * RC, y = Math.sin(e) * RC, boca = 1 - ss(Math.hypot(x / .062, (y + .118) / .026), .85, 1.2); bola(a, e, lerp(-.012, .013 + .008 * gau(a, .5) * ss(-e, .5, 1), Math.sin(Math.min(1, u * 7) * 1.57) * Math.sin(Math.min(1, (1 - Math.abs(t)) * 8) * 1.57) * (1 - boca)), o); })), M.cabelo);
  for (const x of [-1, 1]) pe('cabeca', G('jBig' + x, () => { const o = V(), q = (a, e, h) => bola(a * x, e, h, o).toArray(); return mecha([q(-.01, -.3, .004), q(.12, -.3, .009), q(.24, -.36, .008), q(.3, -.5, .004)], .019, .55, 5); }), M.cabelo);
};

/* Pose. Números de 0 a 1 ou radianos, relidos a cada quadro; o que não for dito volta ao natural.
   agacha, inc (tronco à frente), torce (tronco para a esquerda), lad, olhaY e olhaX (cabeça); q: { x, y, z, rx, ry, rz } desloca o quadril;
   maoD, maoE: { x, y, z, w, dir, cima, polo, fecha } no espaço do peito em repouso, dir e cima no espaço do modelo; peD, peE: { x, y, z, rx, polo, w } no espaço do modelo;
   rosto: bravo, dor, boca, pisca, medo, olharX, olharY; abre (paletó); treme; solto (o corpo balança mole) */
// todo campo de pose precisa estar aqui: o que faltar não volta ao normal no quadro seguinte
const ZERO = { agacha: 0, inc: 0, torce: 0, lad: 0, olhaY: 0, olhaX: 0, q: null, maoD: null, maoE: null, peD: null, peE: null, bravo: .4, dor: 0, boca: 0, pisca: 0, medo: 0, olharX: 0, olharY: 0, abre: 0, treme: 0, solto: 0, guarda: 0, ar: 0, noAr: 0, semPasso: 0, feliz: 0, giro: null, base: .17, rapido: 1, tonto: 0 };
export class Pessoa extends THREE.Group {
  constructor(s = 1) {
    super(); this.s = s; const T = COR; this.rotation.order = 'YXZ'; const c = this.corpo = new THREE.Group(); c.scale.setScalar(s); this.add(c); this.o = {}; this.un = { brasa: { value: 0 }, neon: { value: 0 } };
    for (const [n, pai, x, y, z] of OSSOS) { const b = this.o[n] = new THREE.Group(); b.name = n; b.position.set(x, y, z); if (pai) { b.position.sub(POS[pai]); this.o[pai].add(b); } else c.add(b); b.p0 = b.position.clone(); }
    const o = this.o, M = this.M = {}; for (const k of ['pele', 'roupa', 'camisa', 'gravata', 'cabelo', 'sapato']) M[k] = gel3(this.un, ...T[k], k === 'roupa' ? { re: .07, fundo: .1 } : k === 'cabelo' ? { re: .03, fundo: .2, oval: .5 } : k === 'sapato' ? { re: .22, fundo: .1 } : k === 'gravata' ? { re: .12, bolhas: 1 } : k === 'camisa' ? { re: .1 } : {}); M.cetim = gel3(this.un, new THREE.Color(T.roupa[0]).multiplyScalar(1.6), T.roupa[1], { re: .24, fundo: .1 });
    this.proprias = []; const pe = (pai, g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; o[pai].add(q); return q; }, minha = g => { this.proprias.push(g); return g; };
    // tronco: a camisa é o corpo do boneco e o paletó, uma casca por cima dela
    const tr = this.tronco = new THREE.Group(); tr.position.y = .62 - POS.peito.y; o.peito.add(tr); const solto = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; tr.add(q); return q; };
    solto(CORPO.torso, M.camisa); this.cinto = solto(G('cinto', () => lathe([[.32, .03], [.372, .055], [.392, .09], [.388, .125], [.35, .14]], 48).scale(1, 1, .82)), M.sapato); this.fivela = solto(G('fivela', () => caixaG(.1, .07, .012, .02)), cromo()); this.fivela.position.set(0, .09, -.325);
    this.paleto = [solto(minha(grade(26, 60, casca(0))), M.roupa), ...[-1, 1].map(x => solto(minha(grade(24, 12, lapela(x, 0))), M.cetim))]; this.botoes = [.215, .1].map(y => { const b = solto(G('botao', () => new THREE.SphereGeometry(.018, 14, 10).scale(1, 1, .6)), cromo()); noTorso(.1, y, .034, b.position); return b; }); this.lenco = solto(G('lenco', () => mecha([[-.02, 0, 0], [0, .04, -.004], [.005, .085, 0]], .035, .4, 3)), M.gravata); noTorso(.86, .44, .02, this.lenco.position); this.lenco.rotation.y = -.8; this.vaoAntes = 0;
    // braços e pernas: uma peça só cada, com o punho e a mão, ou o sapato, pintados nela
    const re = .07; M.braco = gel3(this.un, ...T.roupa, { re, fundo: .1, barra: [-.175, -.128, ...T.pele, T.camisa[1]] }); M.perna = gel3(this.un, ...T.roupa, { re, fundo: .1, barra: [.085, .085, ...T.sapato, 0] }); for (const i of [0, 1]) { pe('braco' + i, G('braco', CORPO.braco), M.braco); pe('perna' + i, G('perna', CORPO.perna), M.perna); }
    // cabeça e rosto: olhos escuros e brilhantes; sobrancelhas, pálpebras e boca fazem as expressões
    pe('cabeca', CORPO.cabeca, M.pele, 0, TY); const preto = this.preto = new THREE.MeshPhysicalMaterial({ color: 0x05070c, roughness: .05, clearcoat: 1, side: THREE.DoubleSide }), brilho = new THREE.MeshBasicMaterial({ color: 0xffffff }), rosto = (a, e, h) => { const q = new THREE.Group(); bola(a, e, h, q.position); q.rotation.set(e, -a, 0, 'YXZ'); o.cabeca.add(q); return q; };
    this.olhos = [-1, 1].map(x => { const q = rosto(x * .36, .06, -.004), b = new THREE.Mesh(G('olho', () => new THREE.SphereGeometry(.042, 24, 18).scale(1, 1.55, .55)), preto), l = new THREE.Mesh(G('luz', () => new THREE.SphereGeometry(.0125, 10, 8)), brilho), l2 = new THREE.Mesh(G('luz', 0), brilho); l.position.set(.012, .03, -.019); l2.position.set(-.012, -.026, -.019); l2.scale.setScalar(.55); b.add(l, l2); q.add(b); return { q, b, x }; });
    this.sobr = [-1, 1].map(x => { const q = rosto(x * .37, .37, .012), b = new THREE.Mesh(G('sobr', () => new THREE.CapsuleGeometry(.0165, .085, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, .8)), M.cabelo); b.scale.setScalar(1.15); q.add(b); return { b, x }; });
    this.boca = rosto(0, -.44, -.002); const bo = new THREE.Mesh(G('boca', () => new THREE.SphereGeometry(.05, 22, 14).scale(1, .5, .3)), preto); this.boca.add(bo); this.boca.m = bo;
    cabelo(pe, M);
    pe('grav0', G('no', () => caixaG(.1, .075, .03, .028)), M.gravata, 0, .0, -.032); [['grav0', .058, .078, .15], ['grav1', .078, .094, .15], ['grav2', .094, .1, .13]].forEach(([n, a, b, l], i) => { const q = pe(n, G('grav' + i, () => { const f = new THREE.Shape(); f.moveTo(-a / 2, .015); f.lineTo(a / 2, .015); f.lineTo(b / 2, -l); if (i === 2) f.lineTo(0, -l - .065); f.lineTo(-b / 2, -l); return new THREE.ExtrudeGeometry(f, { depth: .012, bevelSize: .008, bevelThickness: .01, bevelSegments: 4 }).translate(0, 0, -.012); }), M.gravata, 0, i ? 0 : -.03, -.022); q.rotation.x = [.52, .32, .1][i]; });
    for (const x of [-1, 1]) { const q = pe('peito', G('gola', () => { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(.12, .02); f.lineTo(.1, -.045); f.lineTo(.02, -.085); return new THREE.ExtrudeGeometry(f, { depth: .012, bevelSize: .008, bevelThickness: .008, bevelSegments: 3 }); }), M.camisa, x * .012, .325, -.185); q.scale.x = x; q.rotation.set(-.75, x * -.45, 0); }
    this.mo = new Molas(); this.tt = Math.random() * 9; this.p = { ...ZERO }; this.feet = [0, 1].map(() => ({ x: 0, z: 0, fx: 0, fz: 0, t: 1, dur: .2, h: 0, d: 0, init: false })); this.pes = [V(), V()]; this.maos = [V(), V()]; this.yaw0 = null; this.w = 0;
  }
  get neon() { return this.un.neon.value; } set neon(k) { this.un.neon.value = k; }
  get brasa() { return this.un.brasa.value; } set brasa(k) { this.un.brasa.value = k; }
  pose(o) { Object.assign(this.p, ZERO, o); return this.p; }
  // sem o paletó: as mangas passam a ser da camisa
  tiraPaleto() { for (const q of [...this.paleto, ...this.botoes, this.lenco]) q.visible = false; const U = this.M.braco.U, C = this.M.camisa.U; U.A.value.copy(C.A.value); U.B.value.copy(C.B.value); }
  // prende um objeto à mão (0 esquerda, 1 direita): o cano dele aponta para -z e a parte de cima para y
  segura(i, obj) { const h = this.o['mao' + i]; obj.position.set(0, 0, 0); obj.rotation.set(-Math.PI / 2, 0, 0); h.add(obj); return obj; }
  // tranco: x e z no espaço do modelo; alto: acertou a cabeça
  leva(x, z, f, alto = false) { const m = this.mo; m.bate('ix', -z * f * -5); m.bate('iz', -x * f * 5); m.bate('tw', x * f * 7); m.bate('qy', -f * .35); if (alto) { m.bate('hx', z * f * 9); m.bate('hz', -x * f * 9); } this.ai = Math.min(1, (this.ai || 0) + f * .8); }
  coice(i, f = 1) { this.mo.bate('rec' + i, f * 9); this.mo.bate('ix', f * .9); }
  ponto(nome, o, y = 0) { const b = this.o[nome]; b.updateWorldMatrix(true, false); return o.set(0, y, 0).applyMatrix4(b.matrixWorld); }
  molda(dt, vx = 0, vz = 0, alt = null, vy = 0) {
    const { p, s, mo, o } = this, t = this.tt += dt, U = (k, a, w = 11, z = .72) => mo.puxa(k, a, w * p.rapido, dt, z), yaw = this.rotation.y, cy = Math.cos(yaw), sy = Math.sin(yaw), lx = (vx * cy - vz * sy) / s, lz = (vx * sy + vz * cy) / s, sp = Math.hypot(lx, lz); this.ai = (this.ai || 0) * Math.exp(-5 * dt);
    // inércia: arrancar, frear e virar jogam o tronco para o lado do movimento e deixam cabeça e braços para trás; pousar amassa o corpo, que volta como gel
    const a0 = this.v0 ||= V(vx, vy, vz), dvx = (vx - a0.x) / s, dvz = (vz - a0.z) / s, dvy = clamp((vy - a0.y) / s, -12, 12), alx = clamp(dvx * cy - dvz * sy, -8, 8), alz = clamp(dvx * sy + dvz * cy, -8, 8), firme = p.semPasso ? .3 : 1; a0.set(vx, vy, vz); if (dt) { const k = 1 - Math.exp(-9 * dt); this.acx = (this.acx || 0) + (clamp(alx / dt, -60, 60) - (this.acx || 0)) * k; this.acz = (this.acz || 0) + (clamp(alz / dt, -60, 60) - (this.acz || 0)) * k; mo.bate('hz', alx * .5); mo.bate('hx', alz * .4); if (Math.abs(dvy) > 2) { mo.bate('sq', -Math.abs(dvy) * .3); mo.bate('qy', -dvy * .13); } } const acx = this.acx || 0, acz = this.acz || 0;
    if (this.yaw0 === null) this.yaw0 = yaw; const gw = dt ? Math.atan2(Math.sin(yaw - this.yaw0), Math.cos(yaw - this.yaw0)) / dt : 0; this.yaw0 = yaw; this.w += (clamp(gw, -8, 8) - this.w) * (1 - Math.exp(-10 * dt)); const gira = Math.min(2, Math.abs(this.w) * .3);
    const livre = Math.max(p.ar, p.semPasso ? 1 : 0), anda = U('anda', ss(sp + gira, .15, .9) * (1 - livre), 14, 1), corre = U('corre', ss(sp, 2.6, 5), 9, 1), solto = p.solto, dlx = sp > .1 ? lx / sp : 0, dlz = sp > .1 ? lz / sp : 0, bal0 = this.bal || 0, ergue = this.ergue || 0; // bal0: 1 com o pé esquerdo à frente, -1 com o direito
    // o quadril gira para onde ele vai e o peito continua na mira; andando para trás, vira pelo outro lado
    let r = sp > .6 ? Math.atan2(-lx, -lz) : 0; if (Math.abs(r) > 1.85) r -= Math.sign(r) * Math.PI; const hip = U('hip', r * .72 * anda, 11, .8), hc = Math.cos(hip), hs = Math.sin(hip);
    // quadril
    const Q = p.q || {}, bob = anda * (this.sobe || 0) * .3, resp = Math.sin(t * lerp(1.7, 5, Math.max(solto, this.cansaco || 0))) * lerp(.4, 1.3, Math.max(solto, this.cansaco || 0)), tr = p.treme * .006, H = o.quadril; const qy = U('qy', -p.agacha * .2 - corre * .03 - Math.min(sp, 12) * .006 * anda + (Q.y || 0), 11, .62), qx = U('qx', Q.x || 0), qz = U('qz', (Q.z || 0) + p.agacha * .03);
    H.position.set(qx + anda * .035 * ergue + Math.sin(t * 47) * tr + (1 - anda) * Math.sin(t * .6) * .008, .66 + qy + bob, qz + Math.sin(t * 41) * tr);
    const tr0 = clamp(lz * .042 + acz * .012, -.5, .4) * firme, ix = U('ix', -p.inc + tr0 + solto * Math.sin(t * 1.3) * .05, 9, .5), iz = U('iz', p.lad - clamp(lx * .042 + acx * .012 - this.w * sp * .004, -.5, .5) * firme + solto * Math.sin(t * .9) * .09, 9, .5), tw = U('tw', p.torce, 10, .6), prx = U('prx', Q.rx || 0, 11, .7), pry = U('pry', Q.ry || 0, 11, .7), prz = U('prz', Q.rz || 0, 11, .7), balT = -anda * lerp(.06, .13, corre) * bal0;
    H.position.x += iz * .22 * anda; H.position.z -= ix * .22 * anda; H.quaternion.setFromEuler(eu.set(prx + ix * .2, pry + hip + balT * .6 * (lz > 0 ? -1 : 1), prz + iz * .25 + -anda * .05 * ergue)); o.coluna.quaternion.setFromEuler(eu.set(ix * .38, tw * .35 - hip * .45 - balT * .7, iz * .35)); o.peito.quaternion.setFromEuler(eu.set(ix * .42 + resp * .012, tw * .65 - hip * .45 - balT * .9, iz * .4)); o.peito.scale.setScalar(1 + resp * .006); const sq = clamp(U('sq', 1 + clamp(vy * .008, -.06, .08), 17, .32), .74, 1.22); this.tronco.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    // cabeça: procura o alvo e desfaz a inclinação do corpo
    const hx = U('hx', p.olhaX - ix * .72 - prx * .8 * (1 - solto) - solto * .42 + this.ai * .1, 10, .55), hy = U('hy', p.olhaY - tw * .9 - hip * .1, 9, .65), hz2 = U('hz', -iz * .7 + solto * .16 * Math.sin(t * .8), 9, .5); o.pescoco.quaternion.setFromEuler(eu.set(hx * .4, hy * .4, hz2 * .4)); o.cabeca.quaternion.setFromEuler(eu.set(hx * .6 + resp * -.008, hy * .6, hz2 * .6));
    H.updateMatrix(); for (const n of ['coluna', 'peito', 'pescoco', 'cabeca']) o[n].updateMatrix(); // tudo abaixo no espaço do modelo
    const Mq = this.Mq ||= new THREE.Matrix4(), Mp = this.Mp ||= new THREE.Matrix4(), Qq = this.Qq ||= new THREE.Quaternion(), Qp = this.Qp ||= new THREE.Quaternion(); Mq.copy(H.matrix); Qq.copy(H.quaternion); Mp.copy(Mq).multiply(o.coluna.matrix).multiply(o.peito.matrix); Qp.copy(Qq).multiply(o.coluna.quaternion).multiply(o.peito.quaternion);
    // pernas: o pé fica preso ao mundo e pisa à frente do movimento, em qualquer direção, como no boneco do jogador (rig.js). Um relógio só dita a vez de cada pé
    const W = this.feet, passo = this.passo ||= { vez: 0, falta: 0, ult: 0, anda: false }, alcance = Math.min(.1 + sp * .062, .68), dura = clamp(.3 - sp * .015, .145, .3), meio = (1.9 * alcance / Math.max(sp, .5) + dura) / 2, andando = sp > .5 && livre <= .6, px = this.position.x, pz = this.position.z, wx = sp > .1 ? vx / (sp * s) : 0, wz = sp > .1 ? vz / (sp * s) : 0; let pisa = -1;
    if (andando) {
      if (!passo.anda) { const i = W.findIndex(f => f.t < 1); passo.vez = 1 - (i < 0 ? passo.ult : i); passo.falta = i < 0 ? 0 : Math.max(0, 1 - W[i].t * W[i].dur / meio); }
      const f = W[passo.vez], o2 = W[1 - passo.vez]; passo.falta -= dt / meio * (1 + clamp(f.d / alcance - 1.15, 0, 1.6)); if (passo.falta <= 0 && f.t >= 1 && o2.t > .5) { pisa = passo.vez; passo.vez = 1 - passo.vez; passo.falta = Math.max(.6, 1 + passo.falta); }
    } else if (livre <= .6 && W[0].t >= 1 && W[1].t >= 1) { const i = W[1].d > W[0].d ? 1 : 0; if (W[i].d > .11) pisa = i; } // parado, ajeita um pé de cada vez
    passo.anda = andando; this.sobe = 0; let ladoAlto = 0;
    for (const i of [0, 1]) {
      const x = i ? 1 : -1, P = i ? p.peD : p.peE, f = W[i], lado = x * (lerp(p.base, .15, corre) + (1 - anda) * p.guarda * .05), cx = lado * hc, cz = -lado * hs + (1 - anda) * p.guarda * x * .12, casaX = px + (cx * cy + cz * sy) * s, casaZ = pz + (-cx * sy + cz * cy) * s;
      if (!f.init || livre > .6 || Math.hypot(f.x - casaX, f.z - casaZ) > 2.4 * s) { f.x = f.fx = casaX; f.z = f.fz = casaZ; f.t = 1; f.d = 0; f.init = true; }
      if (f.t >= 1) { f.d = Math.hypot(f.x - casaX, f.z - casaZ) / s; if (i === pisa) { passo.ult = i; f.fx = f.x; f.fz = f.z; f.t = 0; f.dur = dura; } }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.dur); const frente = (sp > .3 ? alcance + sp * (1 - f.t) * f.dur : 0) * s, e = f.t * f.t * (3 - 2 * f.t); f.x = f.fx + (casaX + wx * frente - f.fx) * e; f.z = f.fz + (casaZ + wz * frente - f.fz) * e; f.d = 0; if (f.t >= 1) { if (sp > 1) this.pisou?.(i, corre); mo.bate('sq', -.3 - corre * .7); } }
      f.h = f.t < 1 ? Math.sin(f.t * Math.PI) * (.09 + Math.min(sp, 12) * .033) : 0; this.sobe += f.h; ladoAlto -= x * (f.h > 0 ? 1 : 0);
      const ch = alt && !p.noAr ? clamp((alt(f.x, f.z) - this.position.y) / s, -.4, .4) : 0, h = U('ch' + i, ch, 24, .9), ex = (f.x - px) / s, ez = (f.z - pz) / s; let X = ex * cy - ez * sy, Z = ex * sy + ez * cy, Y = f.h + h, rx = 0; const w = P ? P.w ?? 1 : 0;
      if (P) { X = lerp(X, P.x ?? X, w); Y = lerp(Y, (P.y ?? 0) + h * (P.solto ? 0 : 1), w); Z = lerp(Z, P.z ?? Z, w); rx = (P.rx || 0) * w; }
      if (p.ar && !P) { X = lerp(X, x * .19 - lx * .012, p.ar); Y = lerp(Y, i ? .3 : .08, p.ar); Z = lerp(Z, (i ? -.2 : .16) - lz * .012, p.ar); rx = lerp(0, i ? .2 : -.6, p.ar); } // no ar, um joelho sobe e a outra perna fica
      const mola = U('ml' + i, P || p.ar ? 1 : 0, 26, 1), k = mola > .02 ? Math.min(1, mola) : 0; Tq.set(lerp(X, U('fx' + i, X, 18, .9), k), lerp(Y, U('fy' + i, Y, 18, .9), k), lerp(Z, U('fz' + i, Z, 18, .9), k)); /* a mola só serve às poses: na passada ela atrasaria o pé e ele patinaria */ const fx = U('fr' + i, rx, 16, .85); this.pes[i].copy(Tq);
      // a perna nasce no pé e aponta para o quadril; ao sair do chão ela tomba para a frente e, ao chegar, para trás
      S.copy(v3.set(x * .17, -.02, 0)).applyMatrix4(Mq); const A = o['perna' + i].position.copy(Tq); v3.subVectors(S, A); const falta = Math.max(0, v3.length() - .6); v3.normalize(); A.addScaledVector(v3, falta * lerp(f.h > 0 ? Math.sin(f.t * Math.PI) * .5 : 0, .5, k)); /* pé no chão não é puxado pelo quadril */ v4.set(0, 0, -1).applyQuaternion(Qq); v3.addScaledVector(v4, -fx * .45); const tomba = f.h * (f.t < .5 ? 1.7 : -.9) * (1 - w); v3.x += dlx * tomba; v3.z += dlz * tomba; v3.normalize(); rumo(v3.negate(), v4.negate(), o['perna' + i].quaternion);
    }
    this.ergue = ergue + (ladoAlto - ergue) * (1 - Math.exp(-14 * dt)); this.bal = bal0 + (clamp(((W[0].x - W[1].x) * wx + (W[0].z - W[1].z) * wz) / s, -1, 1) * (andando ? 1 : 0) - bal0) * (1 - Math.exp(-22 * dt));
    // braços
    for (const i of [0, 1]) {
      const x = i ? 1 : -1, P = i ? p.maoD : p.maoE, w = U('mw' + i, P ? P.w ?? 1 : 0, 13, 1), bal = (i ? 1 : -1) * bal0, rec = U('rec' + i, 0, 22, .55); const sg = bal * anda * lerp(.24, .42, corre); /* braço solto igual ao do jogador: aberto, balança no sentido do movimento e fica um pouco para trás */ let X = .62 * x + sg * dlx - lx * .02, Y = .66 + Math.abs(sg) * .25 + Math.min(sp, 14) * .012, Z = -.05 + sg * dlz - lz * .02;
      if (solto && !P) { X += x * .03; Z -= .1; } if (!P) { X += x * p.ar * .16; Y += p.ar * .34; } if (P) { X = lerp(X, P.x, w); Y = lerp(Y, P.y + (this.sobe || 0) * .1 * anda, w); Z = lerp(Z, P.z, w); } const v = P?.v || 17; Tq.set(U('mx' + i, X - clamp(acx * .0032, -.13, .13), v, .6), U('my' + i, Y - clamp(vy * .008, -.07, .07), v, .6), U('mz' + i, Z - clamp(acz * .0032, -.13, .13), v, .6)); Tq.z += rec * .05; Tq.y += rec * .02;
      S.set(x * lerp(.4, .36, clamp(-Tq.z * 2, 0, 1)), 1.13 + clamp((Tq.y - 1.15) * .35, -.05, .16), 0).sub(POS.peito).applyMatrix4(Mp); // ombro
      if (!P?.livre) Tq.sub(POS.peito).applyMatrix4(Mp); v1.subVectors(Tq, S); const al = v1.length() || 1; if (al > BRACO + .1) Tq.copy(S).addScaledVector(v1.divideScalar(al), BRACO + .1); v3.subVectors(Tq, S).normalize(); v4.set(0, 0, 1).applyQuaternion(Qp); const B = o['braco' + i]; B.position.copy(Tq).addScaledVector(v3, -BRACO / 2 + .06); rumo(v3, v4, q1); B.quaternion.copy(q1);
      // mão: segue o antebraço ou aponta para onde a pose pede
      qa.copy(q1); if (P?.dir) { rumo(v3.copy(P.dir), v1.copy(P.cima || V(0, 1, 0)).negate(), q2); qa.slerp(q2, w); } else q2.setFromEuler(eu.set(.12, 0, x * .06)), qa.multiply(q2); if (rec) qa.multiply(q2.setFromEuler(eu.set(rec * .5, 0, 0))); const mh = this['qm' + i] ||= qa.clone(); if (dt) mh.slerp(qa, 1 - Math.exp(-26 * p.rapido * dt)); else mh.copy(qa); o['mao' + i].quaternion.copy(mh); o['mao' + i].position.copy(Tq); this.maos[i].copy(Tq);
    }
    // o que balança: cabelo, gravata, abas e cauda do paletó
    const ven = clamp(lz * .055, -.55, .4), vl = clamp(lx * .04, -.4, .4), cai = -(ix + prx + hx), on = Math.sin(t * 9) * sp * .006; for (const [k, a] of [['mecha2', 1]]) o[k].rotation.set(clamp(U(k, (cai * .8 + ven * a + on) * .55, 9, .28), -.4, .08), 0, clamp(U(k + 'z', -vl - iz - hz2 - this.w * .05, 9 * a, .28), -.5, .5));
    const gr = Math.max(0, -(ix + prx) * .85) + Math.abs(ven) * .35; for (const [k, a] of [['grav0', .8], ['grav1', .5], ['grav2', .5]]) o[k].rotation.set(clamp(U(k, gr * a + Math.abs(on) * a * 2, 11, .3), 0, 1), 0, U(k + 'z', (-vl - iz) * a * .7, 10, .3));
    // paletó: as abas se abrem com o vento, com o salto e quando ele se entrega; a malha só é refeita quando a abertura muda
    const ab = clamp(U('abre', p.abre, 9, .5) + Math.abs(ven) * .22 + Math.abs(on) * .5, 0, 1.15); if (this.paleto[0].visible && Math.abs(ab - this.vaoAntes) > .006) { this.vaoAntes = ab; this.paleto[0].geometry.refaz(casca(ab)); this.paleto[1].geometry.refaz(lapela(-1, ab)); this.paleto[2].geometry.refaz(lapela(1, ab)); this.botoes.forEach((b, i) => noTorso(vao([.215, .1][i], ab) + .07, [.215, .1][i], .034, b.position)); }
    // pirueta: o boneco inteiro roda em volta da barriga, na direção (x, z) do modelo
    if (p.giro) { const G = p.giro, l = Math.hypot(G.x, G.z) || 1; this.corpo.quaternion.setFromAxisAngle(v1.set(G.z / l, 0, -G.x / l), G.a); this.corpo.position.set(0, .95 * s, 0).sub(v3.set(0, .95 * s, 0).applyQuaternion(this.corpo.quaternion)); } else { this.corpo.quaternion.identity(); this.corpo.position.set(0, 0, 0); }
    // rosto
    const bravo = U('bravo', p.bravo * (1 - p.dor), 12, .8), medo = U('medo', Math.max(p.medo, p.dor * .8, this.ai * .7), 14, .8), boca = U('boca', Math.max(p.boca, this.ai * .8, p.dor * .3), 18, .7), fe = clamp(U('pisca', Math.max(p.pisca, p.dor * .72, this.ai * .85, fr(t * .23) < .03 ? 1 : 0), 38, 1), 0, 1), feliz = U('feliz', p.feliz || 0, 10, .8);
    for (const { q, b, x } of this.olhos) { const ty = p.tonto ? .025 * Math.sin(t * 7 + x) : 0; b.position.set(clamp(p.olharY, -.5, .5) * -.05 + ty, clamp(p.olharX, -.5, .5) * .05 + ty * x, 0); b.scale.set(1 + fe * .25 + medo * .08, lerp(1 - bravo * .28 + medo * .16, .13, fe), 1); b.rotation.z = x * (bravo * .3 * (1 - fe) - p.dor * .35 * fe); }
    for (const { b, x } of this.sobr) { b.rotation.z = x * (bravo * .5 - medo * .55); b.position.set(-x * bravo * .018, medo * .04 - bravo * .04 + feliz * .02, 0); }
    this.boca.m.scale.set(1 - boca * .3 - p.dor * .1, .16 + boca * 1.5, 1); this.boca.m.rotation.z = (1 - boca) * bravo * .06;
  }
  dispose() { for (const k in this.M) this.M[k].dispose(); this.preto.dispose(); for (const g of this.proprias) g.dispose(); }
}

/* ---------- objetos de mão ---------- */
const cacheG = {}, vidro = (cor, op = .5) => new THREE.MeshPhysicalMaterial({ color: cor, transparent: true, opacity: op, roughness: .04, clearcoat: 1, envMapIntensity: 1.2, emissive: cor, emissiveIntensity: .12 }), gel = (cor, em = .25) => new THREE.MeshPhysicalMaterial({ color: cor, roughness: .08, clearcoat: 1, emissive: cor, emissiveIntensity: em }), cromo = (cor = 0xe8eef5, r = .12) => new THREE.MeshPhysicalMaterial({ color: cor, metalness: 1, roughness: r, clearcoat: 1 });
const peca = (pai, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = !m.transparent; pai.add(o); return o; };
const caixa = (w, h, d, r = .01) => { const f = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; f.absarc(a, b, r, 0, Math.PI / 2); f.absarc(-a, b, r, Math.PI / 2, Math.PI); f.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); f.absarc(a, -b, r, Math.PI * 1.5, TAU); return new THREE.ExtrudeGeometry(f, { depth: d - r, bevelSize: r * .5, bevelThickness: r * .5, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(d - r) / 2); };
// pistola de água: ferrolho cromado escuro, corpo de vidro com a água à vista e pente que sai
export function pistola(cor = 0x25c4ff, silenciador = false) {
  const g = new THREE.Group(), M = cacheG.pi ||= { escuro: cromo(0x1b2230, .16), claro: cromo(), corpo: vidro(0xcaf4ff, .34) }, agua = gel(cor, .35); peca(g, caixa(.034, .034, .235, .008), M.escuro, 0, .052, -.1); peca(g, new THREE.CylinderGeometry(.0085, .0085, .06, 16).rotateX(Math.PI / 2), M.claro, 0, .05, -.235); peca(g, new THREE.TorusGeometry(.0125, .004, 8, 20), M.claro, 0, .05, -.262);
  peca(g, caixa(.03, .026, .19, .008), M.corpo, 0, .022, -.095).renderOrder = 2; peca(g, new THREE.CapsuleGeometry(.0085, .14, 6, 12).rotateX(Math.PI / 2), agua, 0, .022, -.095); peca(g, caixa(.028, .11, .046, .01), M.escuro, 0, -.035, .004, -.2); g.pente = peca(g, caixa(.022, .1, .03, .006), agua, 0, -.045, .006, -.2); peca(g, new THREE.TorusGeometry(.021, .0035, 8, 20, 3.6), M.claro, 0, .0, -.045, 0, Math.PI / 2, 0); peca(g, new THREE.BoxGeometry(.005, .009, .01), M.claro, 0, .074, -.2); g.boca = new THREE.Object3D(); g.boca.position.set(0, .05, -.275); g.add(g.boca);
  if (silenciador) { const tubo = (r, l, m, z) => peca(g, new THREE.CylinderGeometry(r, r, l, 28).rotateX(Math.PI / 2), m, 0, .05, z); tubo(.0165, .082, M.escuro, -.262); peca(g, new THREE.TorusGeometry(.0166, .0026, 10, 28), agua, 0, .05, -.235); peca(g, new THREE.TorusGeometry(.0115, .005, 12, 28), M.claro, 0, .05, -.303); tubo(.0075, .004, M.fundo ||= new THREE.MeshBasicMaterial({ color: 0x05070c }), -.3035); g.boca.position.z = -.315; } /* curto e fino, um terço da pistola */
  g.agua = agua; g.scale.setScalar(1.75); return g;
}
export function lapis() {
  const g = new THREE.Group(), M = cacheG.la ||= { corpo: vidro(0x6fe0ff, .5), miolo: gel(0xff9a1a, .5), ponta: cromo(0xcfeaff, .05), metal: cromo(0xffd36a, .15), bor: gel(0xff5a9a, .3) }; peca(g, new THREE.CylinderGeometry(.03, .03, .62, 6).rotateX(Math.PI / 2), M.corpo, 0, 0, .02).renderOrder = 2; peca(g, new THREE.CylinderGeometry(.011, .011, .62, 10).rotateX(Math.PI / 2), M.miolo, 0, 0, .02); peca(g, new THREE.ConeGeometry(.03, .13, 6).rotateX(-Math.PI / 2), M.ponta, 0, 0, -.355); peca(g, new THREE.CylinderGeometry(.032, .032, .05, 20).rotateX(Math.PI / 2), M.metal, 0, 0, .35); peca(g, new THREE.SphereGeometry(.03, 16, 12), M.bor, 0, 0, .385); return g;
}
// moeda: aro, friso e uma folha em relevo dos dois lados
export function moeda(r = .5) {
  const g = new THREE.Group(), M = cacheG.mo ||= { ouro: new THREE.MeshPhysicalMaterial({ color: 0xffc233, metalness: .95, roughness: .13, clearcoat: 1, emissive: 0xff9a10, emissiveIntensity: .16 }), gota: gel(0x35d0ff, .5) }; peca(g, new THREE.CylinderGeometry(1, 1, .11, 56).rotateX(Math.PI / 2), M.ouro); peca(g, new THREE.TorusGeometry(.95, .075, 10, 56), M.ouro); for (const z of [-1, 1]) { peca(g, new THREE.TorusGeometry(.76, .02, 8, 48), M.ouro, 0, 0, z * .06); const f = new THREE.Shape(); f.moveTo(0, .55); f.bezierCurveTo(.16, .22, .4, .05, .4, -.18); f.absarc(0, -.18, .4, 0, Math.PI, true); f.bezierCurveTo(-.4, .05, -.16, .22, 0, .55); peca(g, new THREE.ExtrudeGeometry(f, { depth: .02, bevelSize: .05, bevelThickness: .045, bevelSegments: 4, curveSegments: 14 }), M.gota, 0, -.02, z > 0 ? .05 : -.07); } g.scale.setScalar(r); return g;
}
