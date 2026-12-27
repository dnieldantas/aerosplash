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

const DORSO = new THREE.Color(0x0d3f8e), FLANCO = new THREE.Color(0x4b9fe0), VENTRE = new THREE.Color(0xf4faff), tmp = new THREE.Color();
const gau = (x, l) => Math.exp(-x * x / (l * l));
// secção em repouso: ventre mais chato, quilha no dorso perto da cauda, pálpebra saltada e um vinco entre o melão e o bico
const seccao = (s, a) => {
  const c = Math.cos(a), n = Math.sin(a), w = em(s, 1), h = em(s, 2), q = ss(s, .55, .8) * (1 - ss(s, .88, .97)), m = ss(s, .14, .24) * (1 - ss(s, .6, .8)); let X = w * c * (1 + m * .05 * n), Y = h * n * (n < 0 ? 1 - m * .1 : 1 + q * .16 * n ** 6) + em(s, 3);
  X *= 1 - q * .22 * Math.abs(n) ** 1.5; const o = gau(s - .148, .02) * gau(n + .1, .3) * .0062 - gau(s - .121, .008) * ss(n, -.1, .7) * .004; X += Math.sign(c) * o * Math.abs(c); Y += o * n; return [X, Y];
};

// nadadeira: folha de seção em gota. ponta, corda e recuo ao longo da envergadura u; cresce em +y, com o corte da frente em -z; a base alarga e se funde no corpo
export const folha = (alt, corda, recuo, esp, cor, NU = 24, NV = 14) => {
  const p = [], c = [], fl = [], ix = []; for (const f of [1, -1]) { const b = p.length / 3; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, v = (1 - Math.cos(j / NV * Math.PI)) / 2, r = Math.exp(-u * 13), C = corda(u) * (1 + r * .22), t = (esp * (1 - u * .72) + r * esp * 1.3) * Math.sqrt(v) * (1 - v) * 2.6 * Math.min(1, C * 9); p.push(f * t, u * alt, recuo(u) + v * C - r * corda(0) * .1); cor(u, v); c.push(tmp.r, tmp.g, tmp.b); fl.push(-1, u, v); if (i < NU && j < NV) { const a = b + i * (NV + 1) + j, d = a + NV + 1; f > 0 ? ix.push(a, d, a + 1, a + 1, d, d + 1) : ix.push(a, a + 1, d, a + 1, d + 1, d); } } }
  return monta(p, c, fl, ix);
};
const monta = (p, c, q, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('pc', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const azul = (k = 0) => (u, v) => tmp.copy(DORSO).lerp(FLANCO, k + .22 * u + .25 * v * v);

let GEO = null;
const geos = () => GEO ||= {
  dorsal: folha(.122, u => .135 * (1 - u) ** .72 * (1 - .18 * Math.sin(u * 3.14)) + .005, u => .112 * u ** 1.35, .0115, azul(0)),
  peito: folha(.168, u => .072 * (1 - u * .8) * Math.sqrt(1 - u ** 6) + .003, u => .1 * u ** 1.45, .0095, azul(.05)),
  cauda: folha(.158, u => .09 * (1 - u) ** .62 + .018 * u * (1 - u) + .003, u => .092 * u ** 1.6 - .014 + .012 * Math.exp(-u * 9), .0085, azul(0)),
  olho: (() => { // olho todo escuro, como o de um golfinho: pupila para +x e uma íris só um pouco mais clara
    const g = new THREE.SphereGeometry(.0105, 40, 30), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = p.getX(i) / .0105; tmp.set(0x070405).lerp(new THREE.Color(0x3a1f0c), ss(k, .6, .8) * (1 - ss(k, .86, .93))); c.push(tmp.r, tmp.g, tmp.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; })(),
  palpebra: new THREE.SphereGeometry(.0119, 24, 12, 0, 6.28319, 0, 1.75), brilho: new THREE.SphereGeometry(.0024, 10, 8),
  dentes: (() => { const p = []; for (const x of [-1, 1]) for (let i = 0; i < 13; i++) { const s = .16 + i / 13 * .72, w = .0245 * Math.sqrt(1 - (1 - s) ** 3) * (.62 + .38 * s) * .84, z = -.118 + s * .125, r = .0013, h = .0052; for (let k = 0; k < 5; k++) { const a = k * 1.2566, b = a + 1.2566; p.push(x * w + Math.cos(b) * r, -.001, z + Math.sin(b) * r, x * w + Math.cos(a) * r, -.001, z + Math.sin(a) * r, x * w, h, z); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; })(),
  boca: (() => { // mandíbula: metade de baixo do bico, com a dobra em z = 0
    const p = [], c = [], q = [], ix = [], N = 20, M = 18; for (let i = 0; i <= N; i++) { const s = i / N, w = .0245 * Math.sqrt(1 - (1 - s) ** 3 * .999) * (.62 + .38 * s) + .0005, h = w * .62; for (let j = 0; j <= M; j++) { const a = Math.PI + j / M * Math.PI; p.push(Math.cos(a) * w, Math.sin(a) * h, -.118 + s * .125); tmp.copy(VENTRE).lerp(FLANCO, .45 * (1 - ss(-Math.sin(a), 0, .55))); c.push(tmp.r, tmp.g, tmp.b); q.push(-1, 0, 0); if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } } }
    return monta(p, c, q, ix); })(),
};

/* Pele molhada. O desenho do corpo é pintado por pixel sobre a pose de repouso (pc = s, altura, lado), por isso não borra nem escorrega quando ele
   se curva; por cima vêm o reflexo do cenário ao vivo, um filme de água que corre para a cauda e a rede de luz do mar. dobra verga as nadadeiras */
const pele = () => {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .24, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .8, emissive: 0x4fc4ff, emissiveIntensity: 0, side: THREE.DoubleSide }), d = m.dobra = { value: 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { dobra: d, liveEnv, uTime, nt });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pc; varying vec3 vPc,vMu,vNu; uniform float dobra;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPc=pc; if(pc.x<0.) transformed.x+=dobra*pc.y*pc.y;').replace('#include <project_vertex>', '#include <project_vertex>\nvMu=(modelMatrix*vec4(transformed,1.)).xyz; vNu=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPc,vMu,vNu; uniform float uTime; uniform samplerCube liveEnv; ${NOISE}\nfloat filme;
      vec3 couro(vec3 q){ float s=q.x,y=q.y,n=noise(vec2(s*9.,y*2.+q.z))-.5,f=noise(vec2(s*46.,y*7.+q.z*3.))-.5;
        float l=-.3+.17*sin(s*7.2+.6)+.16*smoothstep(.55,.9,s)+n*.12, varre=exp(-pow((s-.44-(y-.1)*.2)/.075,2.))*smoothstep(-.3,.1,y)*smoothstep(.85,.35,y);
        vec3 D=vec3(.006,.045,.24),F=vec3(.05,.33,.8),B=vec3(.84,.8,.86); vec3 c=mix(B,F,smoothstep(l-.1,l+.1,y)); c=mix(c,D,smoothstep(l+.22,l+.8,y+n*.2-varre*.42)); c*=1.+f*.1+n*.1;
        float ol=length(vec2((s-.148)*30.,(y+.1)*2.3)); c=mix(c,D*.6,smoothstep(1.,.35,ol)*.85); /* mancha do olho */
        float ri=abs(y+.42-(s-.115)*4.2); c=mix(c,D*.45,smoothstep(.09,.02,ri)*smoothstep(.1,.115,s)*smoothstep(.166,.15,s)); /* canto da boca */
        float li=abs(y+.24+(s-.16)*3.); c=mix(c,F*.55,smoothstep(.13,.0,li)*smoothstep(.16,.18,s)*smoothstep(.29,.24,s)*.6); /* faixa do olho à peitoral */
        c=mix(c,vec3(0.,.008,.03),smoothstep(1.,.55,length(vec2((s-.176)*110.,abs(q.z)*7.+max(0.,.9-y)*9.)))); /* respiro */
        c=mix(c,vec3(.85,.3,.38),smoothstep(-.25,-.45,y)*smoothstep(.113,.105,s)); return c; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nif(vPc.x>=0.) diffuseColor.rgb=couro(vPc); else diffuseColor.rgb*=1.-.25*smoothstep(.75,1.,vPc.z);
        vec2 fq=vPc.x>=0.?vec2(vPc.x*26.-uTime*1.1,vPc.y*4.+vPc.z*2.):vec2(vPc.z*4.-uTime,vPc.y*7.); filme=noise(fq)*.65+noise(fq*2.7+3.)*.35;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.36,.1,smoothstep(.35,.62,filme));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float de=dot(sx,r1),am=(vPc.x<0.?.018:.032)*smoothstep(45.,8.,length(vViewPosition)); vec3 gr=sign(de)*(dFdx(filme)*r1+dFdy(filme)*r2); normal=normalize(abs(de)*normal-gr*am); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <opaque_fragment>', `{ vec3 W=normalize(cameraPosition-vMu),Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float nv=max(dot(Nw,W),0.),F=.035+.965*pow(1.-nv,4.5); vec3 R=reflect(-W,Nw),re=textureLod(liveEnv,R,.6).rgb; outgoingLight=mix(outgoingLight,re*1.1,min(.8,F*.85+.05));
        vec2 cp=vMu.xz*.55+vMu.y*.2; float ca=pow(1.-abs(noise(cp+uTime*.35)-noise(cp*1.3-uTime*.28+7.)),9.); outgoingLight+=vec3(.35,.75,.95)*ca*max(Nw.y,0.)*.22; outgoingLight+=vec3(.1,.45,.85)*pow(1.-nv,2.5)*.22; outgoingLight+=diffuseColor.rgb*vec3(.11,.12,.17); /* luz do céu que atravessa a sombra */ }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'delfim'; return m;
};

// língua: tubo achatado refeito a cada quadro. fora (0 a 1) a faz seguir o leito da mandíbula, passar por cima da borda da frente e pender
const LN = 22, LM = 12, larguraMand = z => { const s = clamp((z + .118) / .125, 0, 1); return .0245 * Math.sqrt(1 - (1 - s) ** 3 * .999) * (.62 + .38 * s); };
const lingua = () => { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LN + 1) * (LM + 1) * 3), 3)); for (let i = 0; i < LN; i++) for (let j = 0; j < LM; j++) { const q = i * (LM + 1) + j; ix.push(q, q + 1, q + LM + 1, q + 1, q + LM + 2, q + LM + 1); } g.setIndex(ix); return g; };
const estica = (g, fora, bal, ang) => { let ini = 0; // ang: abertura da mandíbula; a língua se achata no vão que sobra entre o leito e o bico, e some onde não cabe
  const sn = Math.sin(ang), cs = Math.cos(ang);
  const p = g.attributes.position.array, C = lerp(.062, .137, fora), f = .108; for (let i = 0, k = 0; i <= LN; i++) { const d = i / LN * C, ponta = Math.sqrt(Math.max(0, 1 - Math.max(0, (d - C + .014) / .014) ** 2)); let z = -.012 - d, y = lerp(-.0098, .0046, ss(d, .008, .092)), a = 0, x = 0, w = Math.min(.0095, larguraMand(z) * .84 - .0032); if (d > f) { a = Math.min(1.45, (d - f) / .013); z = -.012 - f - .013 * Math.sin(a) ; y = .0046 - .013 * (1 - Math.cos(a)) - Math.max(0, d - f - .0189); x = bal * (d - f); w = .0058; }
    else if (z < -.098) w = lerp(w, .0058, ss(-z, .098, .12)); w = Math.max(.0002, w * ponta); let h = .0029 * ponta; if (d <= f) { const sb = clamp(.122 + z * cs, .004, 1), teto = (em(sb, 3) - em(sb, 2) * 1.02 + .018 - z * sn) / cs - .0042, leito = -(larguraMand(z) + .0005) * .56, alto = Math.min(y + h, teto), baixo = Math.max(alto - 2 * h, leito), vao = alto - baixo; if (teto - leito < .0014) { ini = i + 1; k += (LM + 1) * 3; continue; } w = Math.min(w, larguraMand(z) * .92 * Math.sqrt(Math.max(0, 1 - (baixo / (larguraMand(z) * .62 + .0003)) ** 2))) * Math.min(1, (teto - leito) / .003); h = vao / 2; y = (alto + baixo) / 2; }
    const c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= LM; j++, k += 3) { const b = j / LM * 6.28318, X = Math.cos(b) * w, Y = Math.sin(b) * h - .0006 * ponta * Math.max(0, Math.sin(b)) * gau(X, w * .25 + 1e-5); p[k] = x + X; p[k + 1] = y + Y * c; p[k + 2] = z - Y * s; } }
  const q = Math.min(ini, LN) * (LM + 1) * 3; for (let k = 0; k < q; k++) p[k] = ini > LN ? 0 : p[q + k % 3]; // o que não cabe recolhe para o primeiro ponto livre
  g.attributes.position.needsUpdate = true; g.computeVertexNormals(); return ini < LN - 2;
};

/* pose pedida: arco (curva vertical em radianos, positivo encolhe a barriga), lado (curva para o lado), olhar (só o pescoço), giro (rolagem em torno da
   espinha), nado (força da cauda), fase, boca (0 a 1), asa (peitorais abertas), apoia (0 a 1: deitado sobre o chão medido por assenta).
   molda() assume a pose na hora; molda(dt) chega nela por molas: a cabeça vai na frente, a cauda vem depois, e girar o corpo o verga */
export class Delfim extends THREE.Group {
  constructor(L = 10, AN = 64, GO = 36) {
    super(); this.L = L; this.AN = AN; this.GO = GO; this.arco = this.lado = this.olhar = this.giro = this.nado = this.fase = this.boca = this.asa = this.apoia = 0; this.solta(); this.tt = 0; const G = geos();
    this.pele = pele(); this.barbP = pele(); this.barbC = pele(); this.escuro = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .04, clearcoat: 1, envMapIntensity: 1.2 }); this.capa = new THREE.MeshPhysicalMaterial({ color: 0x0c2f6b, roughness: .25, clearcoat: 1 }); this.claro = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.rosa = new THREE.MeshPhysicalMaterial({ color: 0xe8788c, roughness: .3, clearcoat: 1 }); this.dente = new THREE.MeshStandardMaterial({ color: 0xfffbf0, roughness: .3 });
    const g = this.geo = new THREE.BufferGeometry(), n = (AN + 1) * (GO + 1), p = new Float32Array(n * 3), q = new Float32Array(n * 3), ix = []; this.raios = [];
    for (let i = 0; i <= AN; i++) { const s = (i / AN) ** 1.4; this.raios.push({ s, w: em(s, 1), h: em(s, 2) }); for (let j = 0, k = i * (GO + 1) * 3; j <= GO; j++, k += 3) { const a = j / GO * 6.28318 - Math.PI / 2, [X, Y] = seccao(s, a); p[k] = X; p[k + 1] = Y; p[k + 2] = s; q[k] = s; q[k + 1] = Math.sin(a); q[k + 2] = Math.cos(a); if (i < AN && j < GO) { const o = i * (GO + 1) + j; ix.push(o, o + 1, o + GO + 1, o + 1, o + GO + 2, o + GO + 1); } } }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('pc', new THREE.BufferAttribute(q, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal.array;
    for (let i = 0; i <= AN; i++) { const a = i * (GO + 1) * 3, b = a + GO * 3, x = N[a] + N[b], y = N[a + 1] + N[b + 1], z = N[a + 2] + N[b + 2], l = Math.hypot(x, y, z) || 1; N[a] = N[b] = x / l; N[a + 1] = N[b + 1] = y / l; N[a + 2] = N[b + 2] = z / l; } this.rp = p.slice(); this.rn = N.slice(); g.boundingSphere = new THREE.Sphere(V(), .75);
    const e = this.corpo = new THREE.Group(); e.scale.setScalar(L); this.add(e); const M = (geo, m = this.pele, pai = e) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = !!m.dobra; pai.add(o); return o; };
    M(g); const nos = this.nos = {}; for (const [k, s] of [['dorsal', .45], ['peito', .285], ['cauda', .955], ['cabeca', .148], ['boca', .118]]) { nos[k] = new THREE.Group(); nos[k].s = s; e.add(nos[k]); }
    M(G.dorsal, this.pele, nos.dorsal).position.y = grossura(.45) - .014;
    this.asas = [-1, 1].map(x => { const p = new THREE.Group(); M(G.peito, this.barbP, p); p.position.set(x * .07, -.056, 0); nos.peito.add(p); p.x = x; return p; });
    for (const x of [-1, 1]) { const o = M(G.cauda, this.barbC, nos.cauda); o.rotation.z = -x * Math.PI / 2; o.scale.x = -x; o.position.y = .004; }
    this.olhos = []; this.capas = []; for (const x of [-1, 1]) { const w = em(.148, 1), o = M(G.olho, this.escuro, nos.cabeca), c = M(G.palpebra, this.capa, nos.cabeca); o.position.set(x * (w - .0025), -.001, 0); c.position.copy(o.position); o.x = c.x = x; c.pisca = 0; c.rotation.order = 'YXZ'; o.scale.setScalar(1.32); c.scale.setScalar(1.32); this.olhos.push(o); this.capas.push(c); M(G.brilho, this.claro, nos.cabeca).position.set(x * (w + .0092), .0048, -.0055); }
    this.mand = M(G.boca, this.pele, nos.boca); this.mand.position.set(0, -.018, .004); this.lingua = M(lingua(), this.rosa, this.mand); this.lingua.frustumCulled = false; estica(this.lingua.geometry, 0, 0, 0); M(G.dentes, this.dente, this.mand);
    this.esp = Array.from({ length: AN + 1 }, () => ({ p: V(), t: 0, f: 0, g: 0 })); this.solo = new Float32Array(AN + 1); this.mola = {}; this.q0 = new THREE.Quaternion(); this.molda();
  }
  // expressão e corpo largado, tudo de 0 a 1: ergue (cabeça tenta subir), rabo (cauda sobe), esse (corpo em S), sopro (peito cheio), treme, tonto (olhos perdidos, língua de fora),
  // palpebra (fechada; negativa arregala), bravo (sobrancelha), susto (olho saltado, íris pequena), foco (olha para a frente), bate (peitoral de cima), amassa (achatado contra o chão)
  solta() { this.ergue = this.rabo = this.esse = this.sopro = this.treme = this.tonto = this.palpebra = this.bate = this.amassa = this.bravo = this.susto = this.foco = 0; }
  // leva um tiro: empurra as molas para longe de onde ele veio e fecha o olho daquele lado. x, y: lado do acerto (-1 a 1); s: onde no corpo; f: força
  leva(x, y, s, f) { const k = this.mola, c = s < .35 ? 1 : .45; if (!k.ol) return; const l = (o, v, m) => { o.v = clamp(o.v + v, -m, m); }; l(k.ol, x * f * 3.4 * c, 4); l(k.g0, -x * f * 3, 4); l(k.g1, -x * f * 2 * (1.4 - c), 3); l(k.l0, x * f * 3, 4); l(k.a0, (y < 0 ? 1 : -1) * f * 3.6, 5); l(k.bo, f * 7, 9); for (const p of this.capas) if (s < .4) p.pisca = Math.max(p.pisca, p.x * x > -.2 ? 1 : .45); }
  // persegue o alvo com uma mola que passa um pouco do ponto; w é a rapidez
  puxa(k, alvo, w, dt, z = .62) { const m = this.mola[k] ||= { x: alvo, v: 0 }; if (!dt) { m.x = alvo; m.v = 0; } else for (let i = 0; i < 2; i++) { const h = dt / 2; m.v += (w * w * (alvo - m.x) - 2 * z * w * m.v) * h; m.x += m.v * h; } return m.x; }
  // mede o chão sob um corpo deitado em (x, z) e devolve a altura do centro: ele cobre os buracos e se dobra sobre as lombadas
  assenta(x, z, yaw, giro, alt) {
    const { AN, L, raios, solo } = this, c = Math.cos(giro), n = Math.sin(giro), base = raios.map(r => { const d = (r.s - MEIO) * L; return alt(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d) + Math.hypot(r.w * n, r.h * c) * L * .7; }), y = base.slice();
    for (let k = 0; k < 16; k++) for (let i = 1; i < AN; i++) { const a = (raios[i].s - raios[i - 1].s) / (raios[i + 1].s - raios[i - 1].s); y[i] = Math.max(base[i], lerp(y[i - 1], y[i + 1], a)); } let m = 0; while (raios[m].s < MEIO) m++;
    for (let i = 0; i <= AN; i++) { const a = Math.max(0, i - 1), b = Math.min(AN, i + 1); solo[i] = -Math.asin(clamp((y[b] - y[a]) / ((raios[b].s - raios[a].s) * L), -.8, .8)); } return y[m];
  }
  desenrola() { for (const k of ['g0', 'g1']) this.mola[k].x -= 6.28318 * Math.round(this.mola[k].x / 6.28318); } // depois de um giro completo
  // refaz a espinha a partir do meio e depois a pele em volta dela
  molda(dt = 0) {
    const { AN, GO, esp, raios, fase, rp, rn, solo } = this, P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array; dt = Math.min(dt, .05);
    let wx = 0, wy = 0; if (dt) { tq.copy(this.q0).invert().multiply(this.quaternion); if (tq.w < 0) tq.set(-tq.x, -tq.y, -tq.z, -tq.w); if (tq.w > .96) { wx = clamp(2 * tq.x / dt, -7, 7); wy = clamp(2 * tq.y / dt, -7, 7); } } this.q0.copy(this.quaternion);
    const U = (k, a, w, z) => this.puxa(k, a, w, dt, z), ap = this.apoia, vx = -U('wx', wx, 9, 1) * .16 * (1 - ap), vy = -U('wy', wy, 9, 1) * .2, a0 = U('a0', this.arco, 12) + vx * .5, a1 = U('a1', this.arco, 6.5) + vx, l0 = U('l0', this.lado, 9) + vy * .6, l1 = U('l1', this.lado, 5) + vy, g0 = U('g0', this.giro, 16, .9), g1 = U('g1', this.giro, 8, .8), ol = U('ol', this.olhar, 6, .8), er = U('er', this.ergue, 9, .7), ra = U('ra', this.rabo, 10, .5), es = U('es', this.esse, 5, .8), sp = U('sp', this.sopro, 14, 1), am = U('am', this.amassa, 15, .28), to = U('to', this.tonto, 7, 1), br = U('br', this.bravo, 9, 1), su = U('su', this.susto, 18, .5), fo = U('fo', this.foco, 8, 1), pa = U('pa', this.palpebra, 15, .9), ba = U('ba', this.bate, 12, .5), tre = this.treme, tt = this.tt += dt, nado = U('na', this.nado, 6, 1), asa = U('as', this.asa, 8), boca = U('bo', this.boca, 16, .8);
    for (let i = 0; i <= AN; i++) {
      const s = raios[i].s, e = esp[i], d = s - MEIO, w = Math.max(0, (s - .3) / .7) ** 1.6, k = ss(s, .2, .9), nd = Math.sin(fase - s * 3.6), pes = Math.max(0, 1 - s / .3); let t = lerp(a0, a1, k) * d * (d < 0 ? 1.15 : 1) + nado * w * nd - nado * .12 * Math.sin(fase + .6) * Math.max(0, 1 - s * 3.5);
      if (ap > 0) t = lerp(t, solo[i] + Math.min(0, lerp(a0, a1, k)) * d * Math.abs(d) * 2.6 + (d < 0 ? er : -ra) * d * d * 3.4 + Math.min(0, nado * w * (nd - 1) * .5), ap); e.t = t; e.f = lerp(l0, l1, k) * d + nado * .1 * w * Math.sin(fase * .5 - s * 3) + ol * pes + es * Math.sin(s * 6.5 - 1.9) * .5; e.g = lerp(g0, g1, k) + tre * .05 * Math.sin(tt * 46 - s * 17) + am * .1 * Math.sin(tt * 21 - s * 9);
    }
    let m = 0; while (raios[m].s < MEIO) m++; const passo = (a, b, ds) => { const t = (a.t + b.t) / 2, f = (a.f + b.f) / 2, c = Math.cos(t) * ds; b.p.set(a.p.x + Math.sin(f) * c, a.p.y - Math.sin(t) * ds, a.p.z + Math.cos(f) * c); }; esp[m].p.set(0, 0, 0); for (let i = m + 1; i <= AN; i++) passo(esp[i - 1], esp[i], raios[i].s - raios[i - 1].s); for (let i = m - 1; i >= 0; i--) passo(esp[i + 1], esp[i], raios[i].s - raios[i + 1].s);
    for (let i = 0, q = 0; i <= AN; i++) { const { p, t, f, g } = esp[i], st = Math.sin(t), ct = Math.cos(t), sf = Math.sin(f), cf = Math.cos(f), cg = Math.cos(g), sg = Math.sin(g), inc = 1 + sp * .06 * gau(raios[i].s - .36, .17), lar = inc * (1 + am * .22), alt = inc * (1 - am * .3), des = -am * .22 * raios[i].h, ux = sf * st, uz = cf * st, zx = sf * ct, zz = cf * ct; for (let j = 0; j <= GO; j++, q += 3) { const x = rp[q], y = rp[q + 1], X = (x * cg - y * sg) * lar, Y = (x * sg + y * cg) * alt + des, a = rn[q], b = rn[q + 1], e = rn[q + 2], A = a * cg - b * sg, B = a * sg + b * cg; P[q] = p.x + cf * X + ux * Y; P[q + 1] = p.y + ct * Y; P[q + 2] = p.z - sf * X + uz * Y; N[q] = cf * A + ux * B + zx * e; N[q + 1] = ct * B - st * e; N[q + 2] = -sf * A + uz * B + zz * e; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    for (const k in this.nos) { const o = this.nos[k]; this.em(o.s, o.position); let i = 1; while (i < AN && raios[i].s < o.s) i++; o.rotation.set(esp[i].t, esp[i].f, esp[i].g, 'YXZ'); }
    this.nos.cauda.rotation.x += nado * .85 * Math.cos(fase - 3.9) * (1 - ap * .7); this.barbC.dobra.value = -nado * .05 * Math.cos(fase - 4.7); const re = Math.sin(fase * .5); this.barbP.dobra.value = 0;
    for (const p of this.asas) { const c = ap * ss(g0 * p.x, -.1, .4); /* a de baixo dobra contra o corpo */ p.rotation.set(.3 - asa * .3 + c * .5 + re * .05, 0, p.x * -(2.3 - asa * .8 + re * .1 - c * .7) + p.x * (c > .5 ? er * .35 : ba * .8)); }
    for (const o of this.olhos) { const a = tt * 4.6 * o.x + (o.x > 0 ? 0 : 1.9), y = Math.sin(a) * .62 * to, z = (Math.cos(a) * .5 + .15) * to; o.rotation.set(0, (o.x > 0 ? 0 : Math.PI) + y + o.x * fo * .42 * (1 - to), z); o.scale.setScalar(1.32 * (1 + su * .22)); } // cada olho vagueia para um lado
    for (const c of this.capas) { c.pisca *= Math.exp(-7 * dt); c.rotation.z = c.x * (1.12 + su * .35 - Math.min(1, pa + c.pisca) * 1.95 - to * (.5 + .1 * Math.sin(tt * 2.1 + c.x)) - br * .72); c.rotation.x = -br * .85; } const li = to * ss(boca, .3, .42); this.lingua.visible = boca > .08; if (this.lingua.visible) this.lingua.visible = estica(this.lingua.geometry, li, Math.sin(tt * 3.1) * .16, boca * .42); /* só sai com a boca aberta o bastante */ this.mand.rotation.x = -boca * .42;
    this.barbP.emissiveIntensity = this.barbC.emissiveIntensity = this.pele.emissiveIntensity;
  }
  em(s, o) { const r = this.raios; let i = 1; while (i < this.AN && r[i].s < s) i++; return o.copy(this.esp[i - 1].p).lerp(this.esp[i].p, clamp((s - r[i - 1].s) / (r[i].s - r[i - 1].s), 0, 1)); }
  // ponto da espinha no mundo
  ponto(s, o = V()) { this.updateMatrixWorld(); return this.em(s, o).applyMatrix4(this.corpo.matrixWorld); }
  // acerto: a esfera (p, r) toca o corpo? 'head' na cabeça, 'torso' no resto
  toca(p, r) { const q = this.corpo.worldToLocal(tv.copy(p)), e = r / this.L; if (q.lengthSq() > (.75 + e) ** 2) return null; for (let i = 0; i <= 14; i++) { const s = .03 + i / 14 * .92; this.em(s, tw); if (q.distanceTo(tw) < grossura(s) * .96 + e + .008) return s < .2 ? 'head' : 'torso'; } return null; }
  dispose() { this.geo.dispose(); this.lingua.geometry.dispose(); for (const k of ['pele', 'barbP', 'barbC', 'escuro', 'capa', 'claro', 'rosa', 'dente']) this[k].dispose(); }
}
const tq = new THREE.Quaternion();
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
