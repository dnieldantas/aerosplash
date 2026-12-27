/* Os bichos do mar que acompanham o golfinho: água-viva, baiacu e caranguejo. Aqui estão só os corpos, as poses e as expressões; o que cada um faz
   na luta está em mar.js. As medidas são em metros e a frente é -z. Toda pose chega por molas, para nada parar seco. */
import * as THREE from 'three';
import { folha } from './delfim.js';
import { NOISE, SUN, chao, liveEnv, nt, uTime } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: ss } = THREE.MathUtils, TAU = Math.PI * 2;
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), up = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), um = V(1, 1, 1);
const gau = (x, l) => Math.exp(-x * x / (l * l));

// molas com nome: puxa(nome, alvo, rapidez, dt, amortecimento) persegue o alvo; bate(nome, força) dá um tranco
export class Molas {
  constructor() { this.m = {}; }
  puxa(k, alvo, w, dt, z = .6) { const m = this.m[k] ||= { x: alvo, v: 0 }; if (!dt) { m.x = alvo; m.v = 0; } else for (let i = 0; i < 2; i++) { const h = dt / 2; m.v += (w * w * (alvo - m.x) - 2 * z * w * m.v) * h; m.x += m.v * h; } return m.x; }
  bate(k, f) { const m = this.m[k]; if (m) m.v = clamp(m.v + f, -14, 14); }
}

/* Pele molhada, da mesma família da do golfinho: o desenho é pintado por pixel sobre a pose de repouso (pc), com reflexo do cenário ao vivo, um filme
   de água por cima e a rede de luz do mar. desenho: corpo de vec3 couro(vec3 q, inout float rug), que devolve a cor e pode mexer na aspereza */
const pele = (chave, desenho, o = {}) => {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .26, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .3, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide, ...o }), brasa = m.brasa = { value: 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { liveEnv, uTime, nt, brasa });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pc; varying vec3 vPc,vMu,vNu;').replace('#include <project_vertex>', `#include <project_vertex>\nvPc=pc; { vec4 q=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
      q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
      #endif
      vMu=(modelMatrix*q).xyz; vNu=normalize(mat3(modelMatrix)*n); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPc,vMu,vNu; uniform float uTime,brasa; uniform samplerCube liveEnv; ${NOISE}\nfloat filme,rug; vec3 couro(vec3 q,inout float rug){ ${desenho} }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nrug=0.; { vec3 k=couro(vPc,rug); diffuseColor.rgb=clamp(mix(vec3(dot(k,vec3(.3,.55,.15))),k,1.28),0.,1.); } filme=noise(vMu.xz*5.+vMu.y*4.-uTime*.5)*.6+noise(vec2(vMu.x+vMu.z,vMu.y)*13.+3.)*.4;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.38,.12,smoothstep(.35,.62,filme))+rug;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float de=dot(sx,r1),am=.014*smoothstep(26.,5.,length(vViewPosition)); vec3 gr=sign(de)*(dFdx(filme)*r1+dFdy(filme)*r2); normal=normalize(abs(de)*normal-gr*am); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <opaque_fragment>', `{ vec3 W=normalize(cameraPosition-vMu),Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float nv=max(dot(Nw,W),0.),F=.035+.965*pow(1.-nv,4.5); vec3 R=reflect(-W,Nw),re=textureLod(liveEnv,R,.8).rgb; outgoingLight=mix(outgoingLight,re*1.1,min(.72,F*.75+.015));
        vec2 cp=vMu.xz*.8+vMu.y*.3; float ca=pow(1.-abs(noise(cp+uTime*.35)-noise(cp*1.3-uTime*.28+7.)),9.); outgoingLight+=vec3(.4,.7,.8)*ca*max(Nw.y,0.)*.14; outgoingLight+=diffuseColor.rgb*(vec3(.2,.19,.21)+pow(1.-nv,2.5)*.25); /* luz que atravessa a sombra e contorna a borda */ outgoingLight+=vec3(1.,.32,.08)*brasa*(.25+pow(1.-nv,2.)); }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'fauna-' + chave; return m;
};
const olhoGeo = new THREE.SphereGeometry(1, 32, 24), capaGeo = new THREE.SphereGeometry(1.1, 28, 14, 0, TAU, 0, 1.62), brilhoGeo = new THREE.SphereGeometry(.17, 10, 8);
/* olho escuro e vivo, sem branco: a pupila enche quase tudo e um anel de cor aparece em volta. A íris olha para -z */
const olhoMat = (cor, anel = .62) => { const m = new THREE.MeshPhysicalMaterial({ roughness: .05, clearcoat: 1, envMapIntensity: 1.1 }); m.onBeforeCompile = s => { s.uniforms.iris = { value: new THREE.Color(cor) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 iris;').replace('#include <color_fragment>', `#include <color_fragment>\n{ float k=-normalize(vO).z,a=atan(vO.y,vO.x); float r=smoothstep(${(anel - .08).toFixed(2)},${anel.toFixed(2)},k)*smoothstep(${(anel + .26).toFixed(2)},${(anel + .17).toFixed(2)},k); diffuseColor.rgb=mix(vec3(.012,.008,.012),iris*(.55+.45*sin(a*34.)*.4+.2),r); }`); }; m.customProgramCacheKey = () => 'olho' + anel; return m; };
const claro = new THREE.MeshBasicMaterial({ color: 0xffffff });
// olho, pálpebra e brilho num grupo; pisca(k): 0 aberto, 1 fechado, negativo arregala
class Olho extends THREE.Group {
  constructor(r, mat, capa, x) { super(); this.x = x; this.r = r; this.bola = new THREE.Mesh(olhoGeo, mat); this.capa = new THREE.Mesh(capaGeo, capa); const b = new THREE.Mesh(brilhoGeo, claro); b.position.set(-.3, .42, -.84); this.capa.rotation.order = 'ZXY'; this.add(this.bola, this.capa, b); this.scale.setScalar(r); }
  // bravo: a borda da pálpebra desce para dentro
  pose(fecha, bravo = 0) { this.capa.rotation.x = lerp(1.22, -.42, clamp(fecha, -.4, 1)); this.capa.rotation.z = this.x * bravo * .5; }
}

const costura = (g, N, M) => { g.computeVertexNormals(); const n = g.attributes.normal.array; for (let i = 0; i <= N; i++) { const a = i * (M + 1) * 3, b = a + M * 3, x = n[a] + n[b], y = n[a + 1] + n[b + 1], z = n[a + 2] + n[b + 2], l = Math.hypot(x, y, z) || 1; n[a] = n[b] = x / l; n[a + 1] = n[b + 1] = y / l; n[a + 2] = n[b + 2] = z / l; } return g; };
const casca = (N, M, f) => { // malha (N x M) fechada em volta; f(i / N, ângulo) devolve [x, y, z, pc...]
  const p = [], c = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const q = f(i / N, j / M * TAU); p.push(q[0], q[1], q[2]); c.push(q[3], q[4], q[5]); if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('pc', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return costura(g, N, M);
};
// tubo ao longo de uma curva no plano yz, que sai para -z. f(u): { y, z, w, h } com a meia largura e a meia altura; id separa as peças na pintura
const tubo = (id, f, N = 22, M = 16) => casca(N, M, (u, a) => { const c = f(u), p = f(Math.max(0, u - .01)), n = f(Math.min(1, u + .01)), ty = n.y - p.y, tz = n.z - p.z, l = Math.hypot(ty, tz) || 1, s = Math.sin(a) * c.h; return [Math.cos(a) * c.w, c.y - tz / l * s, c.z + ty / l * s, id + u, Math.sin(a), Math.cos(a)]; });

/* ================= caranguejo ================= */
const SIRI = `
  float n=noise(q.xz*vec2(5.,6.)+q.y*3.)-.5,f=noise(q.xz*21.+q.y*9.)-.5; vec3 A=vec3(.86,.13,.035),B=vec3(1.,.4,.09),C=vec3(1.,.83,.62),D=vec3(.3,.02,.09),Z=vec3(.05,.2,.62);
  if(q.x>5.){ float id=floor(q.x*.1+.001),u=q.x-id*10.; vec3 c=mix(A,B,smoothstep(.1,.75,u)+q.y*.18); c=mix(c,C,smoothstep(-.15,-.8,q.y)*.85); float p=noise(vec2(u*26.,q.y*3.+q.z*2.)); c=mix(c,C,smoothstep(.74,.84,p)*.5*smoothstep(-.3,.3,q.y)); c*=.92+.3*(noise(vec2(u*60.,q.z*6.))-.4)*.5;
    float t=id>2.5?smoothstep(.55,.95,u):id>1.5?smoothstep(.72,.95,u):0.; c=mix(c,Z,t*.9); c=mix(c,D*.5,smoothstep(.94,1.,u)*.7); if(id<1.5) c=mix(c,D,smoothstep(.93,1.,u)*.5+smoothstep(.07,0.,u)*.5); rug=.06; return c; }
  float r=length(q.xz*vec2(1.2,1.9)); vec3 c=mix(D*1.5+A*.45,A,smoothstep(.1,.55,r+n*.3)); c=mix(c,B,smoothstep(.55,1.,r+n*.25)*.8);
  float sul=abs(abs(q.x)-.2-.1*sin(q.z*9.))+max(0.,abs(q.z+.02)-.24)*2.; c*=1.-.45*smoothstep(.05,.0,sul); sul=abs(q.z-.1-q.x*q.x*.7)+max(0.,abs(q.x)-.45)*2.; c*=1.-.35*smoothstep(.04,.0,sul);
  { vec2 g=q.xz*15.,i=floor(g),h=fract(g); float d=9.; for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){ vec2 o=vec2(a,b),k=vec2(hash(i+o),hash(i+o+7.7)); d=min(d,length(o+k*.8+.1-h)/(.1+.42*hash(i+o+3.1))); } c=mix(c,C,smoothstep(1.,.7,d)*.8*smoothstep(.02,.1,q.y)); } c*=1.+f*.22; c=mix(c,C*vec3(1.,.97,.9),smoothstep(.0,-.07,q.y)*.9); rug=.05+f*.08; return c;`;
const ponta = (u, a, b) => Math.sqrt(Math.max(0, 1 - Math.max(0, (a - u) / a) ** 2 - Math.max(0, (u - 1 + b) / b) ** 2)); // arredonda as duas pontas de um tubo
const PERNAS = 8, QUADRIL = i => { const x = i % 2 ? 1 : -1, k = i >> 1; return { x, k, hx: x * (.52 - Math.abs(k - 1.4) * .05), hz: -.2 + k * .19, px: x * (1.12 - Math.abs(k - 1.3) * .08), pz: -.52 + k * .42 }; }, FEMUR = .6, TIBIA = .82;
let GS = null;
const geoSiri = () => GS ||= {
  casco: casca(34, 72, (u, a) => { // de cima para baixo, passando pela borda: os dentes da carapaça ficam só nela
    const cima = u < .56, r = cima ? Math.sin(u / .56 * Math.PI / 2) : Math.cos((u - .56) / .44 * Math.PI / 2), c = Math.cos(a), n = Math.sin(a), fr = Math.max(0, n), tr = Math.max(0, -n), b = ss(r, .86, 1), dente = fr > .12 && Math.abs(c) > .36 ? Math.abs(((Math.abs(a - Math.PI / 2) * 5.1) % 1) - .5) * 2 : .35, R = 1 + b * (.075 * (1 - dente) - .02) - b * .07 * gau(Math.abs(c) - .27, .07) * ss(n, .5, .9);
    const x = .76 * Math.sign(c) * Math.abs(c) ** .86 * (1 - .26 * tr ** 1.6) * r * R, z = -(n > 0 ? .5 : .46) * Math.sign(n) * Math.abs(n) ** .92 * r * R, d = Math.sqrt(Math.max(0, 1 - r * r)); let y = cima ? .235 * d ** .8 + .022 * gau(Math.abs(x) - .33, .15) * gau(z + .06, .22) * d + .02 * gau(x, .13) * gau(z - .16, .14) * d : -.19 * d ** .85; y += .03 * r * r * (n > 0 ? 1 : .2); return [x, y, z, x, y, z]; }),
  femur: tubo(10, u => ({ y: .035 * Math.sin(u * 3.1), z: -u * FEMUR, w: .058 * (1 - .3 * u) * (1 + .3 * gau(u - .93, .07)) * ponta(u, .03, .07) + .001, h: .1 * (1 - .32 * u) * ponta(u, .03, .07) + .001 }), 18, 12),
  tibia: tubo(20, u => ({ y: .055 * Math.sin(u * 3.1), z: -u * TIBIA, w: .052 * (1 - u) ** .62 * (1 - .28 * gau(u - .36, .05)) * ponta(u, .05, .001) + .002, h: .074 * (1 - u) ** .6 * (1 - .3 * gau(u - .36, .05)) * ponta(u, .05, .001) + .002 }), 24, 12),
  braco: tubo(10, u => ({ y: .03 * Math.sin(u * 3.1), z: -u * .46, w: .085 * (1 + .35 * u) * ponta(u, .05, .16) + .002, h: .095 * (1 + .3 * u) * ponta(u, .05, .16) + .002 }), 16, 14),
  // palma gorda que afina no dedo fixo, curvado para cima
  palma: tubo(30, u => { const g = Math.sin(clamp(u / .62, 0, 1) * Math.PI) ** .62, d = ss(u, .5, .62), e = (1 - u) / .4; return { y: -.02 - .11 * d + .13 * Math.max(0, u - .6) ** 1.6 * 2.6, z: -u * .82, w: lerp(.118 * g + .012, .048 * Math.max(.04, e) ** .55, d), h: lerp(.168 * g + .012, .062 * Math.max(.04, e) ** .55, d) }; }, 34, 18),
  dedo: tubo(30, u => ({ y: .075 * Math.sin(u * 2.7) - .06 * u * u, z: -u * .44, w: .05 * (1 - u) ** .5 + .003, h: .066 * (1 - u) ** .5 + .003 }), 20, 14),
  dente: (() => { const g = new THREE.ConeGeometry(.017, .034, 8), n = g.attributes.position.count; g.setAttribute('pc', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => i % 3 ? -1 : 10.4), 3)); return g; })(),
  haste: tubo(10, u => ({ y: 0, z: -u * .21, w: .046 - .012 * u, h: .046 - .012 * u }), 8, 12),
  boca: tubo(10, u => ({ y: 0, z: -u * .2, w: .062 * ponta(u, .3, .6), h: .03 * ponta(u, .3, .6) }), 14, 12),
};
/* pose: ergue (garras abertas para o alto), guarda (garras à frente do rosto), pinca (abertura), agacha, tonto, palpebra, bravo, olhar (rad), espuma.
   virado (0 a 1): de barriga para cima, com as pernas a remar. As pernas pisam no chão de verdade: cada pé fica plantado até o corpo se afastar dele */
export class Siri extends THREE.Group {
  constructor(s = 1) {
    super(); this.s = s; const G = geoSiri(), m = this.pele = pele('siri', SIRI); this.mo = new Molas(); this.tt = Math.random() * 9; Object.assign(this, { ergue: 0, guarda: .3, pinca: .2, agacha: 0, tonto: 0, palpebra: 0, bravo: .3, olhar: 0, virado: 0, treme: 0 });
    const M = (g, pai, mat = m) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; pai.add(o); return o; }, c = this.corpo = new THREE.Group(); c.scale.setScalar(s); this.add(c); this.casco = M(G.casco, c);
    this.f = new THREE.InstancedMesh(G.femur, m, PERNAS); this.b = new THREE.InstancedMesh(G.tibia, m, PERNAS); for (const o of [this.f, this.b]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.add(o); }
    this.garras = [-1, 1].map(x => { const o = new THREE.Group(), k = x > 0 ? 1.28 : 1; o.position.set(x * .45, -.02, -.34); c.add(o); M(G.braco, o); const e = new THREE.Group(); e.position.z = -.45; e.scale.setScalar(k); o.add(e); M(G.palma, e); const d = new THREE.Group(); d.position.set(0, .055, -.43); e.add(d); M(G.dedo, d); for (let i = 0; i < 4; i++) { const t = M(G.dente, e); t.position.set(0, -.062 + i * .011, -.53 - i * .06); const q = M(G.dente, d); q.position.set(0, .0 + .012 * i, -.1 - i * .075); q.rotation.x = Math.PI; } o.rotation.order = e.rotation.order = 'YXZ'; return { o, e, d, x }; });
    this.mOlho = olhoMat(0xffa21a, .58); this.mCapa = pele('siri', SIRI); this.olhos = [-1, 1].map(x => { const h = new THREE.Group(); h.position.set(x * .19, .07, -.42); c.add(h); M(G.haste, h).rotation.x = Math.PI / 2 - .25; const o = new Olho(.078, this.mOlho, this.capaMat ||= new THREE.MeshPhysicalMaterial({ color: 0xc02c12, roughness: .3, clearcoat: 1 }), x); o.position.set(0, .2, -.045); h.add(o); return { h, o, x }; });
    this.bocas = [-1, 1].map(x => { const b = M(G.boca, c); b.position.set(x * .062, .045, -.455); b.rotation.x = -1.35; b.x = x; return b; });
    this.pes = Array.from({ length: PERNAS }, (_, i) => ({ ...QUADRIL(i), p: V(), a: V(), t: 1, h: 0, x: 0, z: 0, i })); this.novo = true;
  }
  // pés na lista que o jogo usa para pisar na grama
  get feet() { return this.pes; }
  leva(x, z, f) { this.mo.bate('ix', z * f * 5); this.mo.bate('iz', -x * f * 5); this.mo.bate('y', -f * 3); this.pisca = 1; }
  solto(i, t) { const q = this.pes[i], a = t * (7 + i % 3) + i * 1.9; return a4.set(q.hx * 1.5 + q.x * 0 + Math.sign(q.hx) * (.28 + .16 * Math.sin(a)), .5 + .22 * Math.cos(a * 1.1), q.pz * .8 + .16 * Math.sin(a * .9 + 1)); } // no ar: as pernas remam (no sistema do corpo, com y para a barriga)
  molda(dt, vx = 0, vz = 0, alt = null) {
    const { mo, s, corpo: c } = this, t = this.tt += dt, U = (k, a, w, z) => mo.puxa(k, a, w, dt, z), vir = clamp(this.virado, 0, 1), sp = Math.hypot(vx, vz), cy = Math.cos(this.rotation.y), sy = Math.sin(this.rotation.y); this.pisca = (this.pisca || 0) * Math.exp(-6 * dt);
    // o corpo assenta na média dos pés e se inclina com eles
    let my = 0, ix = 0, iz = 0; for (const q of this.pes) { const h = q.p.y - this.position.y; my += h / PERNAS; ix += h * q.pz * .22; iz += h * q.px * .16; } if (this.novo) my = ix = iz = 0;
    const alto = U('y', lerp(.5 - this.agacha * .24, .27, vir) + clamp(my / s, -.35, .35) * (1 - vir) + Math.sin(t * 2.3) * .012, 13, .55), tr = this.treme * .03;
    c.position.set(Math.sin(t * 51) * tr, alto * s, Math.sin(t * 43) * tr); c.rotation.set(U('ix', clamp(-ix, -.4, .4) * (1 - vir) + this.ergue * .22, 10, .45), 0, U('iz', clamp(iz, -.4, .4) * (1 - vir) + clamp((vx * cy - vz * sy) * -.012, -.16, .16), 10, .45) + vir * Math.PI + vir * Math.sin(t * 7) * .09, 'YXZ');
    c.updateMatrix(); this.updateMatrixWorld(true);
    const passo = clamp(.2 - sp * .006, .085, .2), larga = clamp(.24 + sp * .03, .24, .6) * s; let andando = [0, 0]; for (const q of this.pes) if (q.t < 1) andando[(q.i + (q.i >> 1)) % 2]++;
    for (const q of this.pes) {
      const lx = q.px * s, lz = q.pz * s, X = this.position.x + lx * cy + lz * sy + vx * passo * .9, Z = this.position.z - lx * sy + lz * cy + vz * passo * .9, H = alt ? alt(X, Z) : this.position.y;
      if (this.novo) { q.p.set(X, H, Z); q.a.copy(q.p); q.t = 1; } else if (q.t >= 1) { const d = Math.hypot(X - q.p.x, Z - q.p.z), g = (q.i + (q.i >> 1)) % 2; if (d > larga * 3 || (d > larga && !andando[1 - g])) { q.a.copy(q.p); q.t = 0; andando[g]++; } }
      if (q.t < 1) { q.t = Math.min(1, q.t + dt / passo); const e = q.t * q.t * (3 - 2 * q.t); q.p.set(lerp(q.a.x, X, e), lerp(q.a.y, H, e) + Math.sin(q.t * Math.PI) * (.16 + sp * .008) * s, lerp(q.a.z, Z, e)); if (q.t === 1) this.pisou?.(q); } q.h = q.t < 1 ? .3 : 0; q.x0 = q.x;
      const quad = a1.set(q.hx, -.06, q.hz).applyMatrix4(c.matrix), pe = this.worldToLocal(a2.copy(q.p)); if (vir > 0) { const l = this.solto(q.i, t); l.y = -l.y; l.applyMatrix4(c.matrix); pe.lerp(l, vir); }
      const F = FEMUR * s, T = TIBIA * s, d = clamp(a3.subVectors(pe, quad).length(), Math.abs(F - T) + .02, (F + T) * .995), dir = a3.normalize(); pe.copy(quad).addScaledVector(dir, d); const k = (F * F - T * T + d * d) / (2 * d), alt2 = Math.sqrt(Math.max(0, F * F - k * k)); up.set(q.hx * .5, vir > .5 ? -1 : 1, 0); if (vir > .5) up.set(-q.hx * .2, 1, 0); up.addScaledVector(dir, -up.dot(dir)).normalize();
      const joelho = a4.copy(quad).addScaledVector(dir, k).addScaledVector(up, alt2); um.setScalar(s); m1.lookAt(quad, joelho, up); this.f.setMatrixAt(q.i, m2.compose(quad, q1.setFromRotationMatrix(m1), um)); m1.lookAt(joelho, pe, up); this.b.setMatrixAt(q.i, m2.compose(joelho, q1.setFromRotationMatrix(m1), um)); um.setScalar(1);
    } this.novo = !dt && this.novo; this.f.instanceMatrix.needsUpdate = this.b.instanceMatrix.needsUpdate = true;
    const er = U('er', this.ergue, 11, .5), gu = U('gu', this.guarda, 11, .6), pi = U('pi', this.pinca, 24, .5), to = this.tonto, ol = U('ol', this.olhar, 9, .7), ha = U('ha', to * .7 + this.agacha * .5, 8, .4);
    for (const { o, e, d, x } of this.garras) { const w = Math.sin(t * 2.1 + x) * .05 + vir * Math.sin(t * 8 + x * 1.3) * .35; o.rotation.set(-.08 + er * 1.0 + gu * .28 + w, x * -(.85 - gu * .42 + er * .12), 0); e.rotation.set(-.1 + er * .5 + gu * .3 - vir * .4 + w, x * (1.25 + gu * .18 - er * .85), x * (.35 + er * .3)); d.rotation.x = .1 + pi * .75; }
    const cego = Math.sin(t * .47) > .985 ? 1 : 0; for (const { h, o, x } of this.olhos) { h.rotation.set(-ha * .5 + Math.sin(t * 3.7 + x) * to * .45, ol * .5, x * (-.16 - ha * .5) + Math.cos(t * 3.1 + x * 2) * to * .4); o.rotation.set(to * Math.sin(t * 5 + x) * .7, ol * .6 + to * x * Math.cos(t * 5) * .7, 0); o.pose(Math.max(cego, this.pisca, this.palpebra), this.bravo * (1 - to)); }
    for (const b of this.bocas) b.rotation.z = b.x * (.04 + .1 * Math.sin(t * 9 + b.x) * (.4 + to));
  }
  dispose() { this.f.dispose(); this.b.dispose(); for (const m of [this.pele, this.mOlho, this.capaMat, this.mCapa]) m.dispose(); }
}

/* ================= baiacu ================= */
const PEIXE = `
  if(q.x<-.5){ float r=sin(q.z*34.+q.y*4.)*.5+.5; vec3 c=mix(vec3(1.,.62,.06),vec3(1.,.86,.3),r*.7); c=mix(c,vec3(.5,.2,.02),smoothstep(.75,1.,q.y)*.5); rug=.05; return c; }
  if(q.x>5.){ rug=.1; return mix(vec3(1.,.8,.42),vec3(1.,.97,.86),fract(q.x)); }
  float s=q.x,y=q.y,n=noise(vec2(s*7.,y*2.4+q.z))-.5; vec3 T=vec3(.98,.56,.04),L=vec3(1.,.8,.16),B=vec3(1.,.97,.9),P=vec3(.34,.13,.02);
  vec3 c=mix(B,L,smoothstep(-.42,-.12,y+n*.2)); c=mix(c,T,smoothstep(.0,.75,y+n*.3)); vec2 g=vec2(s*15.,atan(y,q.z)*4.6); vec2 i=floor(g),f=fract(g); float d=9.; for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){ vec2 o=vec2(a,b),h=vec2(hash(i+o),hash(i+o+7.7)); d=min(d,length(o+h*.8+.1-f)/(.55+.5*hash(i+o+3.1))); }
  c=mix(c,P,smoothstep(.52,.36,d)*smoothstep(-.1,.3,y+n*.2)*.88); float e=length(vec2((s-.17)*7.,(y-.34)*1.2)); c=mix(c,P*1.6,smoothstep(1.,.75,e)*smoothstep(.45,.62,e)*.5);
  c=mix(c,vec3(1.,.6,.5),smoothstep(.05,.0,s)*.7); c=mix(c,vec3(1.,.45,.35),smoothstep(.5,.0,length(vec2((s-.2)*8.,(y+.12)*2.)))*.38); rug=.04+n*.06; return c;`;
const CORPO = [[0, .03, .032, 0], [.03, .075, .07, 0], [.1, .15, .145, .008], [.22, .215, .21, .012], [.38, .235, .235, 0], [.54, .205, .205, -.006], [.7, .13, .14, .002], [.82, .07, .085, .01], [.92, .042, .062, .012], [1, .012, .05, .012]];
const perfil = (s, k) => { let i = 1; while (i < CORPO.length - 1 && CORPO[i][0] < s) i++; const a = CORPO[i - 1], b = CORPO[i], p = CORPO[Math.max(0, i - 2)], n = CORPO[Math.min(CORPO.length - 1, i + 1)], h = b[0] - a[0], t = clamp((s - a[0]) / h, 0, 1), d0 = (b[k] - p[k]) / (b[0] - p[0] || 1) * h, d1 = (n[k] - a[k]) / (n[0] - a[0] || 1) * h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a[k] + (w - 2 * u + t) * d0 + (3 * u - 2 * w) * b[k] + (w - u) * d1; };
const BN = 44, BM = 36, ESPINHOS = 190, bs = i => { const u = i / BN; return u ** 1.25; };
let GB = null; const nada = () => {};
const geoBaiacu = () => GB ||= {
  peito: folha(.25, u => .19 * Math.sqrt(1 - u ** 4 * .98) * (.72 + .28 * u) + .002, u => .035 * u + .07 * u ** 5, .012, nada, 30, 14), dorso: folha(.21, u => .15 * Math.sqrt(1 - u ** 4 * .98) + .002, u => .13 * u + .05 * u ** 5, .012, nada, 26, 12), cauda: folha(.2, u => .25 * Math.sqrt(1 - u ** 3 * .98) + .002, u => .05 * u, .011, nada, 30, 14),
  espinho: casca(5, 6, (u, a) => { const r = .017 * (1 - u) ** .8 + .0005; return [Math.cos(a) * r, Math.sin(a) * r, -u, 10 + u * .99, 0, 0]; }), labio: (() => { const g = new THREE.TorusGeometry(.05, .021, 12, 26), n = g.attributes.position.count; g.setAttribute('pc', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [.0, .1, 1][i % 3]), 3)); return g; })(),
  dente: new THREE.CapsuleGeometry(.017, .02, 4, 8), fundo: new THREE.CircleGeometry(.05, 20).rotateY(Math.PI), dirs: Array.from({ length: ESPINHOS }, (_, i) => { const s = .1 + .68 * ((i + .5) / ESPINHOS), a = i * 2.39996; return [s, a]; }),
};
/* pose: cheio (0 a 1: de peixe a bola de espinhos; passa um pouco de 1), nado, vira (curva do corpo), boca, asa, palpebra, bravo, susto, vesgo, treme */
export class Baiacu extends THREE.Group {
  constructor(L = 1.6) {
    super(); this.L = L; const G = geoBaiacu(); this.mo = new Molas(); this.tt = Math.random() * 9; this.fase = Math.random() * 6; Object.assign(this, { cheio: 0, nado: .5, vira: 0, boca: .1, asa: .5, palpebra: 0, bravo: 0, susto: 0, vesgo: 0, treme: 0, pisca: 0 });
    const c = this.corpo = new THREE.Group(); c.scale.setScalar(L); this.add(c); this.pele = pele('baiacu', PEIXE); const M = (g, pai = c, mat = this.pele) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; pai.add(o); return o; };
    this.geo = casca(BN, BM, (u, a) => [Math.cos(a) * u, Math.sin(a) * u, u, bs(u * BN), Math.sin(a), Math.cos(a)]); this.geo.boundingSphere = new THREE.Sphere(V(), 1.2); M(this.geo);
    this.esp = new THREE.InstancedMesh(G.espinho, this.pele, ESPINHOS); this.esp.castShadow = true; this.esp.frustumCulled = false; c.add(this.esp);
    this.asas = [-1, 1].map(x => { const o = new THREE.Group(); M(G.peito, o); c.add(o); o.x = x; return o; }); this.dorso = [1, -1].map(x => { const o = new THREE.Group(); M(G.dorso, o); c.add(o); o.x = x; return o; }); this.rabo = new THREE.Group(); c.add(this.rabo); for (const x of [0, Math.PI]) { const o = M(G.cauda, this.rabo); o.rotation.z = x; o.position.y = x ? .012 : -.012; }
    this.mOlho = olhoMat(0x2fd8c0, .55); this.mCapa = new THREE.MeshPhysicalMaterial({ color: 0xf08c0c, roughness: .3, clearcoat: 1 }); this.olhos = [-1, 1].map(x => { const o = new Olho(.068, this.mOlho, this.mCapa, x); c.add(o); return o; });
    this.labio = M(G.labio); this.dentes = [1, -1].map(y => { const o = M(G.dente, c, Baiacu.dente ||= new THREE.MeshPhysicalMaterial({ color: 0xfffdf4, roughness: .2, clearcoat: 1 })); o.scale.set(1.5, .8, .6); o.y = y; return o; }); this.fundo = M(G.fundo, c, Baiacu.fundo ||= new THREE.MeshStandardMaterial({ color: 0x4a0a12, roughness: .6 })); this.molda(0);
  }
  // ponto da pele em s (0 bico, 1 cauda) e ângulo a, no sistema do corpo em comprimentos
  em(s, a, o, f = 1) {
    const k = this.k, b = k * (1 - ss(s, .74, .93)) * ss(s, -.03, .1), bola = .43 * Math.sqrt(Math.max(0, 1 - ((s - .41) / .43) ** 2)), w = lerp(perfil(s, 1), bola, b), h = lerp(perfil(s, 2), bola, b), n = Math.sin(a), d = s - .41, cur = this.cur * d * Math.abs(d) * 2.2 + this.on * Math.sin(this.fase - s * 4.2) * Math.max(0, s - .3) ** 1.5 * .55; let y = perfil(s, 3) + n * h; if (n < 0) y *= 1 + .06 * b; return o.set(Math.cos(a) * w * f + cur, y * f - .03 * b, d);
  }
  leva(x, y, z, f) { const m = this.mo; m.bate('ch', f * 2.4); m.bate('rx', y * f * 4 + f); m.bate('rz', -x * f * 7); this.pisca = 1; }
  molda(dt, bate = 0) {
    const { mo, L } = this, t = this.tt += dt, U = (k, a, w, z) => mo.puxa(k, a, w, dt, z), P = this.geo.attributes.position.array, G = geoBaiacu(); this.pisca *= Math.exp(-6 * dt); this.fase += dt * (5 + this.nado * 16);
    this.k = Math.max(0, U('ch', this.cheio, 15, .32)); this.on = U('na', this.nado, 6, 1) * (1 - this.k * .6); this.cur = U('vi', this.vira, 7, .7); const k = this.k, tr = this.treme * .02, su = U('su', this.susto, 16, .5), bo = clamp(U('bo', this.boca, 18, .6), 0, 1.2), as = U('as', this.asa, 9, .7);
    this.corpo.rotation.set(U('rx', 0, 9, .3), 0, U('rz', 0, 9, .3) + Math.sin(this.fase * .5) * .05); this.corpo.position.set(Math.sin(t * 61) * tr, Math.sin(t * 47) * tr, 0);
    for (let i = 0, q = 0; i <= BN; i++) { const s = bs(i); for (let j = 0; j <= BM; j++, q += 3) { const a = j / BM * TAU; this.em(s, a, a1); P[q] = a1.x; P[q + 1] = a1.y; P[q + 2] = a1.z; } } this.geo.attributes.position.needsUpdate = true; costura(this.geo, BN, BM);
    const solto = .012 + .15 * ss(k, .25, 1); G.dirs.forEach(([s, a], i) => { this.em(s, a, a1); this.em(s + .02, a, a2); this.em(s, a + .06, a3); a2.sub(a1); a3.sub(a1); a4.crossVectors(a2, a3).normalize(); if (a4.dot(a2.set(Math.cos(a), Math.sin(a), 0)) < 0) a4.negate(); /* deitados para trás quando murcho */ a4.z += (1 - Math.min(1, k)) * 1.6; a4.normalize(); q1.setFromUnitVectors(a2.set(0, 0, -1), a4); this.esp.setMatrixAt(i, m1.compose(a1.addScaledVector(a4, -.006), q1, a2.set(1, 1, solto * (1 + .12 * Math.sin(i * 7.1))))); }); this.esp.instanceMatrix.needsUpdate = true;
    const re = Math.sin(this.fase * 1.7); for (const o of this.asas) { this.em(.42, o.x > 0 ? -.12 : Math.PI + .12, o.position, .95); o.rotation.set(-.15, o.x * (.5 + re * .35 * as), -o.x * (1.45 - as * .5 + re * .4 * as), 'ZYX'); }
    for (const o of this.dorso) { this.em(.76, o.x * Math.PI / 2, o.position, .84); o.rotation.set(o.x > 0 ? -.1 : .1, 0, (o.x > 0 ? 0 : Math.PI) + Math.sin(this.fase * 1.3 + o.x) * .3 * this.on); } this.em(.97, 0, a1, 0); this.em(.8, 0, a2, 0); this.rabo.position.copy(a1); this.rabo.rotation.y = Math.atan2(a1.x - a2.x, a1.z - a2.z) + Math.sin(this.fase - 5) * .5 * this.on;
    const cego = Math.sin(t * .61) > .985 ? 1 : 0; for (const o of this.olhos) { this.em(.155 + k * .02, o.x > 0 ? .5 : Math.PI - .5, o.position, .93); o.scale.setScalar(.068 * (1 + su * .3 + k * .12)); o.rotation.set(.05, -o.x * (.72 - this.vesgo * .75 + (1 - k) * .12), 0, 'YXZ'); o.pose(Math.max(cego, this.pisca, this.palpebra) - su * .3, this.bravo); }
    this.em(0, 0, a1, 0); const lz = a1.z - .012; this.labio.position.set(a1.x, a1.y, lz); this.labio.scale.set(1.05 - bo * .1, .5 + bo * .75, 1); this.fundo.position.set(a1.x, a1.y, lz + .004); this.fundo.scale.set(1, .5 + bo * .7, 1); for (const d of this.dentes) d.position.set(a1.x, a1.y + d.y * (.013 + bo * .03), lz - .003);
  }
  get raio() { return this.L * lerp(.25, .45, Math.min(1, this.k)); }
  dispose() { this.geo.dispose(); this.esp.dispose(); this.pele.dispose(); this.mOlho.dispose(); this.mCapa.dispose(); }
}

/* ================= água-viva ================= */
// o sino, na placa de vídeo e aqui (para prender olhos e tentáculos): v vai do topo (0) à borda (1); c: contração; b: a mesma, atrasada; w: gelatina
const SINO = `vec3 sino(float a,float v,float c,float b,float w,float d){ float t=v*1.58,k=v*v,r=sin(t)*(1.-c*.36*k-b*.1*pow(v,6.))+b*.1*smoothstep(.75,1.,v)*(1.-c),y=cos(t)*(.68+c*.3)-c*.22*k; r*=1.+w*.09*sin(a*2.+v*3.)*v; y-=(.1+.06*b)*pow(v,9.)*(.45+.55*abs(cos(a*8.))); y+=w*.06*cos(a*3.)*v; r-=d*(.05+.1*(1.-v)); y-=d*.07*(1.-v*.6); return vec3(cos(a)*r,y,sin(a)*r); }`;
const sino = (a, v, c, b, w, o) => { const t = v * 1.58, k = v * v; let r = Math.sin(t) * (1 - c * .36 * k - b * .1 * v ** 6) + b * .1 * ss(v, .75, 1) * (1 - c), y = Math.cos(t) * (.68 + c * .3) - c * .22 * k; r *= 1 + w * .09 * Math.sin(a * 2 + v * 3) * v; y -= (.1 + .06 * b) * v ** 9 * (.45 + .55 * Math.abs(Math.cos(a * 8))); y += w * .06 * Math.cos(a * 3) * v; return o.set(Math.cos(a) * r, y, Math.sin(a) * r); };
let GM = null; const geoSino = () => GM ||= (() => { const N = 30, M = 96, p = [], c = [], ix = []; for (let d = 0; d < 2; d++) { const b = p.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const v = Math.max(.004, i / N), a = j / M * TAU; sino(a, v, .1, .1, 0, a1); p.push(a1.x, a1.y, a1.z); c.push(a, v, d); if (i < N && j < M) { const k = b + i * (M + 1) + j; d ? ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2) : ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('pc', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V(), 1.5); return g; })();
const VIVA = `uniform float carga,dor,uTime,vida; uniform vec3 sun,corA,corB; uniform samplerCube liveEnv; ${NOISE}`;
const FIOS = 12, NOS = 11, SUB = 3, FILAS = (NOS - 1) * SUB + 1, BRACOS = 4, LADOS = 6;
/* pose: ritmo (batidas por segundo), forca (de cada batida), carga (0 a 1: acende antes do choque), murcha (0 a 1: largada, apagada), palpebra, bravo, susto.
   Os tentáculos são cordas de verdade: arrastam, balançam e se deitam no chão */
export class Medusa extends THREE.Group {
  constructor(R = 1, corA = 0xff5fc8, corB = 0x7a5cff) {
    super(); this.R = R; this.mo = new Molas(); this.tt = Math.random() * 9; this.fase = Math.random(); Object.assign(this, { ritmo: .8, forca: 1, carga: 0, murcha: 0, palpebra: 0, bravo: 0, susto: 0, pisca: 0, novo: true });
    const u = this.u = { c: { value: 0 }, b: { value: 0 }, w: { value: 0 }, carga: { value: 0 }, dor: { value: 0 }, vida: { value: 1 }, corA: { value: new THREE.Color(corA) }, corB: { value: new THREE.Color(corB) }, sun: { value: SUN }, liveEnv, uTime, nt };
    const c = this.corpo = new THREE.Group(); c.scale.setScalar(R); this.add(c);
    this.mSino = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: u, vertexShader: `attribute vec3 pc; uniform float c,b,w; varying vec3 n,vw,q; ${SINO} void main(){ q=pc; float d=pc.z; vec3 p=sino(pc.x,pc.y,c,b,w,d),x=sino(pc.x+.02,pc.y,c,b,w,d)-p,y=sino(pc.x,pc.y+.012,c,b,w,d)-p; vec3 k=cross(y,x); k=pc.y<.02?vec3(0.,1.,0.):normalize(k); if(d>.5)k=-k; n=normalize(mat3(modelMatrix)*k); vec4 W=modelMatrix*vec4(p,1.); vw=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }`,
      fragmentShader: `varying vec3 n,vw,q; ${VIVA}
        void main(){ vec3 N=normalize(n),W=normalize(cameraPosition-vw); float dentro=q.z,v=q.y,a=q.x; if(dot(N,W)<0.)N=-N; float nv=max(dot(N,W),0.),F=.03+.97*pow(1.-nv,3.4);
          vec3 re=textureLod(liveEnv,reflect(-W,N),.5).rgb,ra=textureLod(liveEnv,refract(-W,N,.86),2.).rgb; vec2 p=v*vec2(cos(a),sin(a));
          float g=0.; for(int i=0;i<4;i++){ float t=.785+1.5708*float(i); vec2 c=vec2(cos(t),sin(t)),o=p-c*.29; float l=length(o*vec2(1.)),ab=dot(normalize(o+1e-4),c); g=max(g,smoothstep(.05,.02,abs(l-.125))*smoothstep(-.95,-.55,-ab*-1.)); g=max(g,smoothstep(.13,.0,l)*.35); } /* as quatro ferraduras da água-viva-da-lua */
          float ca=pow(abs(cos(a*8.)),26.)*smoothstep(.4,.6,v)*smoothstep(1.,.9,v),fi=pow(abs(cos(a*24.+sin(v*20.)*.25)),10.)*smoothstep(.55,.9,v),bo=smoothstep(.86,.97,v),nu=noise(p*5.+uTime*.12)*.6+noise(p*13.)*.4;
          vec3 cor=mix(corA,corB,smoothstep(.1,.9,v+nu*.25-.1)); vec3 c=mix(ra*(.35+cor*.75),cor*(.5+.6*nu),.55); c+=corA*g*(.75+.25*sin(uTime*2.+v*9.))*vida; c+=mix(corB,vec3(1.),.45)*(ca*.35+fi*.14); c=mix(c,mix(corA,vec3(1.,.9,.97),.35),bo*.55);
          float film=nv*3.2+nu*1.4+v*1.5; vec3 iri=.5+.5*cos(6.28318*(film+vec3(0.,.33,.67))); c+=iri*pow(1.-nv,1.8)*.3; c=mix(c,re*1.12,min(.85,F)); float mi=max(0.,dot(-W,sun)); c+=cor*pow(mi,3.)*.5; c+=vec3(1.,.97,.92)*pow(max(dot(reflect(-W,N),sun),0.),300.)*4.*(1.-dentro);
          float ra2=noise(vec2(a*5.,v*6.-uTime*9.)),rs=smoothstep(.1,.0,abs(ra2-.5))*carga; c=mix(c,vec3(1.,.74,.1)*(.5+.6*nu),carga*.6); c+=vec3(1.,.95,.6)*(rs*1.4+carga*carga*(.18+.18*sin(uTime*30.))); c*=.45+.55*vida; c+=dor*vec3(1.,.85,.95)*.8;
          float al=.56+.38*F+g*.36+bo*.3+ca*.12+carga*.22+dor*.3; al*=mix(1.,.55,dentro); gl_FragColor=vec4(c,clamp(al,0.,.96)); }` });
    const s = this.sino = new THREE.Mesh(geoSino(), this.mSino); s.renderOrder = 3; s.castShadow = true; c.add(s);
    this.mOlho = olhoMat(0x9a7bff, .6); this.mCapa = new THREE.MeshPhysicalMaterial({ color: corA, roughness: .15, clearcoat: 1 }); this.olhos = [-1, 1].map(x => { const o = new Olho(.105, this.mOlho, this.mCapa, x); c.add(o); return o; });
    // cordas: pontos no mundo; a malha acompanha a posição deste grupo
    this.cordas = Array.from({ length: FIOS + BRACOS }, (_, i) => { const br = i >= FIOS, a = br ? (i - FIOS) * 1.5708 + .785 : (i + .5) / FIOS * TAU, l = br ? 1.35 : 2.1 + Math.sin(i * 5.3) * .5; return { br, a, l: l * R, p: Array.from({ length: NOS }, () => V()), o: Array.from({ length: NOS }, () => V()) }; });
    const n = this.cordas.length * FILAS * (LADOS + 1), g = this.gf = new THREE.BufferGeometry(), pc = new Float32Array(n * 3), ix = []; let q = 0; this.cordas.forEach((r, i) => { for (let k = 0; k < FILAS; k++) for (let j = 0; j <= LADOS; j++, q++) { pc[q * 3] = k / (FILAS - 1); pc[q * 3 + 1] = r.br ? 1 : 0; pc[q * 3 + 2] = i * 1.7 + j / LADOS; if (k < FILAS - 1 && j < LADOS) ix.push(q, q + 1, q + LADOS + 1, q + 1, q + LADOS + 2, q + LADOS + 1); } });
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('pc', new THREE.BufferAttribute(pc, 3)); g.setIndex(ix);
    this.mFio = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute vec3 pc; varying vec3 n,vw,q; void main(){ q=pc; n=normal; vec4 W=modelMatrix*vec4(position,1.); vw=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }',
      fragmentShader: `varying vec3 n,vw,q; ${VIVA} void main(){ vec3 N=normalize(n),W=normalize(cameraPosition-vw); float nv=abs(dot(N,W)),F=.04+.96*pow(1.-nv,3.),s=q.x; vec3 cor=mix(corA,corB,s*.8),c=cor*(.55+.35*max(N.y,0.))+cor*pow(1.-nv,2.)*.5; c=mix(c,textureLod(liveEnv,reflect(-W,N),1.5).rgb,F*.6); float co=q.y<.5?smoothstep(.7,.95,sin(s*60.)*.5+.5):noise(vec2(s*22.,q.z*6.)); c+=mix(corA,vec3(1.),.5)*co*.28; float pu=exp(-pow((fract(s*.8-uTime*1.3+q.z)-.5)*9.,2.)); c+=corA*pu*.4*vida; c=mix(c,vec3(1.,.78,.15),carga*.6); c+=vec3(1.,.95,.6)*carga*step(.62,noise(vec2(s*14.-uTime*22.,q.z*9.)))*1.3; c*=.45+.55*vida; c+=dor*.5; gl_FragColor=vec4(c,(q.y<.5?.78:.66)*smoothstep(1.02,.86,s)); }` });
    const f = this.fios = new THREE.Mesh(g, this.mFio); f.frustumCulled = false; f.renderOrder = 2; this.add(f);
  }
  leva(x, y, z, f) { this.mo.bate('w', f * 9); this.mo.bate('rx', z * f * 5); this.mo.bate('rz', -x * f * 5); this.u.dor.value = Math.min(1, this.u.dor.value + f * .6); this.pisca = 1; }
  // devolve o impulso desta batida (0 a 1), para o corpo subir com ela
  molda(dt, vx = 0, vz = 0) {
    const { mo, u, R, corpo: c } = this, U = (k, a, w, z) => mo.puxa(k, a, w, dt, z), t = this.tt += dt, mu = U('mu', this.murcha, 6, .8); this.fase = (this.fase + dt * this.ritmo) % 1; this.pisca *= Math.exp(-6 * dt); u.dor.value *= Math.exp(-8 * dt);
    const f = this.fase, bate = (f < .28 ? ss(f, 0, .28) : 1 - ss(f, .28, .95)) * this.forca * (1 - mu * .8), cc = clamp(U('c', bate + mu * .35 + this.carga * (.25 + .08 * Math.sin(t * 40)), 30, .8), -.2, 1.1); u.c.value = cc; u.b.value = clamp(U('b', bate, 9, .5), -.3, 1.3); u.w.value = clamp(U('w', mu * .5 * Math.sin(t * 2.4), 13, .16), -1.6, 1.6); u.carga.value = U('cg', this.carga, 14, 1); u.vida.value = 1 - mu * .75;
    c.rotation.set(U('rx', clamp(vz * .07, -.5, .5), 5, .45), this.giroY || 0, U('rz', clamp(-vx * .07, -.5, .5) + mu * .35 * Math.sin(t * 1.3), 5, .45), 'XZY'); c.updateMatrix();
    const w = u.w.value, su = U('su', this.susto, 16, .5), cego = Math.sin(t * .53) > .985 ? 1 : 0; for (const o of this.olhos) { const a = -Math.PI / 2 + o.x * .4; sino(a, .66, cc, u.b.value, w, o.position); o.position.multiplyScalar(.975); o.scale.setScalar(.105 * (1 + su * .3)); o.rotation.set(.12 + mu * Math.sin(t * 2 + o.x) * .5, -o.x * .22, 0); o.pose(Math.max(cego, this.pisca, this.palpebra, mu * .55) - .3 - su * .1, this.bravo * (1 - mu)); }
    // cordas: inércia, peso leve, ondulação; a raiz segue o sino e cada nó guarda distância do anterior
    const P = this.gf.attributes.position.array, N = this.gf.attributes.normal.array, h = Math.min(dt, .033), am = Math.exp(-3.6 * h), O = this.position; let q = 0;
    this.cordas.forEach((r, i) => {
      if (r.br) a1.set(Math.cos(r.a) * .16, .38, Math.sin(r.a) * .16); else { sino(r.a, .985, cc, u.b.value, w, a1); a1.multiplyScalar(.97); } a1.applyMatrix4(c.matrix).add(O); const L = r.l / (NOS - 1), chaoY = chao(a1.x, a1.z) + .04;
      for (let k = 0; k < NOS; k++) { const p = r.p[k], o = r.o[k]; if (this.novo) { p.copy(a1); p.y -= k * L; o.copy(p); continue; } if (!k) { p.copy(a1); continue; } const x = p.x, y = p.y, z = p.z, s = k / NOS, fo = Math.sin(t * 2.2 - k * .55 + i * 2.1) * s * 1.1; p.x += (p.x - o.x) * am + fo * Math.cos(r.a) * h * h; p.z += (p.z - o.z) * am + fo * Math.sin(r.a) * h * h; p.y += (p.y - o.y) * am - (7 + mu * 5) * h * h; o.set(x, y, z); if (p.y < chaoY) p.y = chaoY; }
      if (!this.novo) for (let v = 0; v < 2; v++) for (let k = 1; k < NOS; k++) { a2.subVectors(r.p[k], r.p[k - 1]); const d = a2.length() || 1e-4; if (d > L) r.p[k].copy(r.p[k - 1]).addScaledVector(a2, L / d); }
      for (let k = 0; k < FILAS; k++) { const i1 = Math.min(NOS - 2, k / SUB | 0), v = k / SUB - i1, s = k / (FILAS - 1), A = r.p[Math.max(0, i1 - 1)], B = r.p[i1], C2 = r.p[i1 + 1], D = r.p[Math.min(NOS - 1, i1 + 2)], v2 = v * v, v3 = v2 * v, p = a1, w0 = (-v3 + 2 * v2 - v) / 2, w1 = (3 * v3 - 5 * v2 + 2) / 2, w2 = (-3 * v3 + 4 * v2 + v) / 2, w3 = (v3 - v2) / 2, d0 = (-3 * v2 + 4 * v - 1) / 2, d1 = (9 * v2 - 10 * v) / 2, d2 = (-9 * v2 + 8 * v + 1) / 2, d3 = (3 * v2 - 2 * v) / 2; // curva lisa entre os nós
        p.set(A.x * w0 + B.x * w1 + C2.x * w2 + D.x * w3, A.y * w0 + B.y * w1 + C2.y * w2 + D.y * w3, A.z * w0 + B.z * w1 + C2.z * w2 + D.z * w3); a2.set(A.x * d0 + B.x * d1 + C2.x * d2 + D.x * d3, A.y * d0 + B.y * d1 + C2.y * d2 + D.y * d3, A.z * d0 + B.z * d1 + C2.z * d2 + D.z * d3).normalize(); a3.set(Math.cos(r.a), 0, Math.sin(r.a)); a3.addScaledVector(a2, -a3.dot(a2)).normalize(); a4.crossVectors(a2, a3); const fr = r.br ? 1 + .3 * Math.sin(k * 1.15 + t * 2) : 1, la = (r.br ? .17 * (1 - s * .8) * fr : .021 * (1 - s * .7)) * R, es = (r.br ? .02 : .021 * (1 - s * .7)) * R, tw = r.br ? Math.sin(k * .9 + t * 1.5) * .07 * R * (1 - s * .5) : 0;
        for (let j = 0; j <= LADOS; j++, q += 3) { const a = j / LADOS * TAU, C = Math.cos(a), Z = Math.sin(a); P[q] = p.x - O.x + a4.x * C * la + a3.x * (Z * es + tw * C); P[q + 1] = p.y - O.y + a4.y * C * la + a3.y * (Z * es + tw * C); P[q + 2] = p.z - O.z + a4.z * C * la + a3.z * (Z * es + tw * C); const nx = a4.x * C * es + a3.x * Z * la, ny = a4.y * C * es + a3.y * Z * la, nz = a4.z * C * es + a3.z * Z * la, l = Math.hypot(nx, ny, nz) || 1; N[q] = nx / l; N[q + 1] = ny / l; N[q + 2] = nz / l; } }
    }); if (dt) this.novo = false; this.gf.attributes.position.needsUpdate = this.gf.attributes.normal.needsUpdate = true; return f < .3 ? this.forca * (1 - mu) : 0;
  }
  dispose() { this.gf.dispose(); this.mSino.dispose(); this.mFio.dispose(); this.mOlho.dispose(); this.mCapa.dispose(); }
}
