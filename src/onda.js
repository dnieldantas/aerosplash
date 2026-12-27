/* A onda do golfinho. A crista é uma fila de trechos, e cada um tem velocidade e altura próprias: freia e cresce na subida, corre na descida, perde
   força ao bater em parede, tanque ou árvore e volta a crescer puxado pelos vizinhos. O perfil vai de ondulação a tubo conforme o trecho quebra,
   e a água é vista como água: refrata e reflete o cenário ao vivo, acende contra o sol onde é fina e carrega espuma. */
import * as THREE from 'three';
import { NOISE, SUN, chao, liveEnv, nt, solidAt, uTime } from './world.js';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), R = Math.random;
const N = 45, W = 44, A = 144, B = 44, PASSO = W / (N - 1); // trechos simulados; largura em metros; malha ao longo da crista e ao longo do perfil
// perfil de trás para a frente [avanço, altura]: a ondulação e o tubo
const CHEIA = [[-10, 0], [-7.6, .12], [-5.4, .42], [-3.6, 1], [-2.1, 1.85], [-.9, 2.65], [0, 3], [.62, 2.82], [1.05, 2.3], [1.4, 1.7], [1.75, 1.1], [2.2, .55], [2.9, .2], [3.9, 0]];
const TUBO = [[-10, 0], [-7.6, .14], [-5.4, .5], [-3.6, 1.2], [-2, 2.15], [-.6, 3.05], [.8, 3.5], [2, 3.3], [2.75, 2.55], [2.15, 2.85], [1.15, 2.7], [.55, 1.8], [1, .7], [3, 0]];
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const curva = P => Array.from({ length: B + 1 }, (_, j) => { const x = j / B * (P.length - 1), i = Math.min(P.length - 2, x | 0), t = x - i, p = k => P[clamp(k, 0, P.length - 1)]; return [0, 1].map(k => cr(p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k], t)); }), C0 = curva(CHEIA), C1 = curva(TUBO);
const ru = (x, y) => Math.sin(x * 1.7 + y * 1.1) * .5 + Math.sin(x * 3.1 - y * 1.9 + 2) * .3 + Math.sin(x * 6.7 + y * 3.3) * .2;

export class Onda {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), n = (A + 1) * (B + 1), uv = new Float32Array(n * 2), ix = []; for (let i = 0, q = 0; i <= A; i++) for (let j = 0; j <= B; j++, q++) { uv[q * 2] = i / A; uv[q * 2 + 1] = j / B; if (i < A && j < B) ix.push(q, q + 1, q + B + 1, q + 1, q + B + 2, q + B + 1); }
    for (const [k, t] of [['position', 3], ['normal', 3], ['dado', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * t), t)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.u = { f: { value: 1 }, uTime, nt, liveEnv, sun: { value: SUN } };
    const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: 'attribute vec3 dado; varying vec2 u; varying vec3 w,n,d; void main(){ u=uv; w=position; n=normal; d=dado; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      // dado: altura sobre o chão, quanto o trecho quebra, espuma de batida
      fragmentShader: `varying vec2 u; varying vec3 w,n,d; uniform float f,uTime; uniform vec3 sun; uniform samplerCube liveEnv; ${NOISE}
        float renda(vec2 p){ float a=noise(p),b=noise(p*1.9+11.); return pow(1.-abs(a-b),7.); }
        void main(){ float v=u.y,L=u.x*${W.toFixed(1)},T=uTime; vec3 N=normalize(n); vec3 Wv=normalize(cameraPosition-w); if(dot(N,Wv)<0.) N=-N;
          /* a água sobe pela face: as marcas esticam na vertical e correm para a crista */
          vec2 q=vec2(L*.9,v*7.+T*1.5); float r1=noise(q*vec2(1.6,1.)),r2=noise(q*vec2(4.3,1.7)+5.),r3=noise(vec2(L*5.,v*30.+T*3.)); float rel=r1*.55+r2*.3+r3*.15;
          vec3 X=dFdx(w),Y=dFdy(w),a1=cross(Y,N),a2=cross(N,X); float de=dot(X,a1); vec3 gr=sign(de)*(dFdx(rel)*a1+dFdy(rel)*a2); N=normalize(abs(de)*N-gr*.22);
          float nv=max(dot(N,Wv),0.),F=.02+.98*pow(1.-nv,5.);
          vec3 re=textureLod(liveEnv,reflect(-Wv,N),.4).rgb,ra=textureLod(liveEnv,refract(-Wv,N,.75),2.2).rgb; float fina=smoothstep(.4,3.3,d.x);
          vec3 cor=mix(vec3(.004,.12,.26),vec3(.01,.46,.56),fina); cor=mix(cor,ra*vec3(.16,.74,.8),.3+.35*fina); float contra=pow(max(dot(-Wv,normalize(sun*vec3(1.,.35,1.))),0.),2.); cor+=vec3(.05,.62,.5)*fina*(.22+.75*contra)*(.7+.6*r1);
          vec3 c=mix(cor,re*1.1,min(.9,F+.03)); c+=vec3(1.,.96,.86)*(pow(max(dot(reflect(-Wv,N),sun),0.),420.)*7.+pow(max(dot(reflect(-Wv,N),sun),0.),40.)*.12);
          float crista=smoothstep(.45,.54,v)*smoothstep(.72,.6,v),pe=smoothstep(.84,.96,v),cauda=smoothstep(.4,.05,v);
          float la=renda(vec2(L*.75+r1*.8,v*5.+T*.9)),lb=renda(vec2(L*2.1,v*13.+T*1.6+r1)); float e=la*.62+lb*.38; float zona=.08+crista*(.32+.6*d.y)+pe*.95+cauda*.42+d.z*.8;
          float esp=smoothstep(1.02-zona,1.3-zona,e+.12*r3+.08*r2); float luz=.62+.42*max(dot(normalize(n)*sign(dot(n,Wv)),sun),0.)+.12*r3; vec3 ec=mix(vec3(.55,.78,.88),vec3(1.),clamp(luz,0.,1.))*(.86+.18*lb);
          c=mix(c,ec,esp); float bo=smoothstep(0.,.07,u.x)*smoothstep(1.,.93,u.x); float al=mix(mix(.95,.5,cauda),1.,esp)*smoothstep(0.,.16,v+esp*.05)*smoothstep(1.,.95,v-esp*.02)*bo*f; gl_FragColor=vec4(c,al); }` }));
    m.frustumCulled = false; m.layers.set(1); m.renderOrder = 4; scene.add(m); this.on = true; this.c = V(); this.dir = new THREE.Vector3(0, 0, 1);
    this.l = Array.from({ length: N }, () => ({ e: 0, h: 0, q: 0, b: 0, s: 0 })); this.k = this.e = this.t = this.sp = this.ate = 0;
  }
  // sai de c na direção d e anda ate metros
  solta(c, d, sp, dano, ate) { Object.assign(this, { sp, dano, ate, e: 0, k: 0, t: 0, on: true, bateu: false, a0: R() * 9 }); this.c.copy(c); this.dir.copy(d); for (const o of this.l) Object.assign(o, { e: 0, h: .8, q: 0, b: 0, s: 0 }); this.m.visible = true; }
  trecho(l) { const x = clamp((l + W / 2) / PASSO, 0, N - 1.001), i = x | 0; return [this.l[i], this.l[i + 1], x - i]; }
  alt(l) { const [a, b, t] = this.trecho(l); return lerp(a.h, b.h, t); }
  // ponto da crista a l metros do meio, no nível do chão
  crista(l, o) { const [a, b, t] = this.trecho(l), e = lerp(a.e, b.e, t), D = this.dir, x = this.c.x + D.x * e - D.z * l, z = this.c.z + D.z * e + D.x * l; return o.set(x, chao(x, z), z); }
  update(dt, g) {
    const { l, c, dir: D, sp } = this, nx = -D.z, nz = D.x; this.t += dt; this.e += sp * dt; if (this.e > this.ate) { this.on = this.m.visible = false; return; }
    const K = this.k = ss(this.e, 0, 10) * ss(this.ate - this.e, 0, 12); this.u.f.value = Math.min(1, K * 1.8);
    for (let i = 0; i < N; i++) {
      const o = l[i], q = i * PASSO - W / 2, x = c.x + D.x * o.e + nx * q, z = c.z + D.z * o.e + nz * q, h = chao(x, z), inc = clamp((chao(x + D.x * 2.5, z + D.z * 2.5) - h) / 2.5, -.5, .6); let alvo = 1 + inc * .55, vm = sp * (1 - inc * .55);
      const bate = K > .3 && solidAt(x + D.x * 1.2, h + 1.3, z + D.z * 1.2, .5); if (bate) { alvo = .45; vm *= .72; if (o.s <= 0) { o.s = .35; o.b = 1; g.fx.splash(v1.set(x + D.x, h + 1.8, z + D.z), 14, 6.5, .09, v2.set(-D.x * .4, 1.3, -D.z * .4)); } } o.s -= dt; o.b *= Math.exp(-1.3 * dt);
      o.v = vm; o.a = alvo; const f = Math.sin(q * .16 - this.t * 1.5 + this.a0) * .5 + .5; o.q += (clamp(.2 + f * .95 + inc * .8 - o.b, 0, 1) - o.q) * (1 - Math.exp(-2.6 * dt)); // a quebra corre de um lado para o outro da crista
    }
    for (let i = 0; i < N; i++) { const o = l[i], a = l[Math.max(0, i - 1)], b = l[Math.min(N - 1, i + 1)]; o.h += ((o.a - o.h) * 3.2 + (a.h + b.h - 2 * o.h) * 5) * dt; o.e += (o.v + (this.e - o.e) * .9 + (a.e + b.e - 2 * o.e) * 6) * dt; }
    const p = this.m.geometry.attributes.position.array, dd = this.m.geometry.attributes.dado.array, T = this.t;
    for (let i = 0, k = 0; i <= A; i++) {
      const q = (i / A - .5) * W, [a, b, t] = this.trecho(q), e = lerp(a.e, b.e, t) - q * q * .006, qb = lerp(a.q, b.q, t), bb = lerp(a.b, b.b, t), pt = 1 - (Math.abs(q) / (W / 2)) ** 4, H = K * lerp(a.h, b.h, t) * (.2 + .8 * pt) * (1 + .06 * ru(q * .5, T)), lg = .45 + .55 * H, cx = c.x + D.x * e + nx * q, cz = c.z + D.z * e + nz * q;
      const ht = chao(cx - D.x * 10 * lg, cz - D.z * 10 * lg), h0 = chao(cx - D.x * 4 * lg, cz - D.z * 4 * lg), h1 = chao(cx, cz), h2 = chao(cx + D.x * 3.5 * lg, cz + D.z * 3.5 * lg);
      for (let j = 0; j <= B; j++, k += 3) { const x0 = C0[j], x1 = C1[j], v = j / B, lum = ru(q * 1.6, v * 9 - T * 5), rolo = ss(v, .8, .95) * (1 - ss(v, .97, 1)), av = (lerp(x0[0], x1[0], qb) + rolo * lum * .5) * lg, al = Math.max(0, lerp(x0[1], x1[1], qb)) * H + (rolo * (.42 + .3 * lum) + .05 * ru(q * 2.3, v * 14 - T * 3) * Math.min(1, v * 4) * (1 - ss(v, .9, 1))) * Math.min(1, H * 1.5), s = av / lg, ch = s < -4 ? lerp(h0, ht, (-4 - s) / 6) : s < 0 ? lerp(h1, h0, -s / 4) : lerp(h1, h2, s / 3.5); p[k] = cx + D.x * av; p[k + 1] = ch + .05 + al - (j ? 0 : .1); p[k + 2] = cz + D.z * av; dd[k] = al; dd[k + 1] = qb; dd[k + 2] = bb; }
    }
    const G = this.m.geometry; G.attributes.position.needsUpdate = G.attributes.dado.needsUpdate = true; G.computeVertexNormals();
    // borrifo que se solta do lábio e a grama que deita na passagem
    for (let n = dt * 90 * K; n > R(); n--) { const q = (R() - .5) * 40, [a] = this.trecho(q); if (a.q < .3) continue; this.crista(q, v1); v1.addScaledVector(D, 1.9 - q * q * .006); v1.y += 3.1 * K * a.h; g.fx.splash(v1, 2, 1.8, .05 + R() * .05, v2.copy(D).multiplyScalar(1.5).setY(.5)); }
    if ((this.gr = (this.gr || 0) - dt) < 0) { this.gr = .12; for (let q = -18; q <= 18; q += 6) { this.crista(q, v1); g.world.lawn?.stamp(v1.x, v1.z, 3.6, .85, D.x, D.z, 5); } }
    const P = g.player, x = P.pos.x - c.x, z = P.pos.z - c.z, av = x * D.x + z * D.z, q = x * nx + z * nz; if (this.bateu || K < .4 || Math.abs(q) > 21) return; const [a, b, t] = this.trecho(q), e = lerp(a.e, b.e, t) - q * q * .006, h = lerp(a.h, b.h, t) * K;
    if (h > .4 && av > e - 1.6 && av < e + 2 && P.pos.y - chao(P.pos.x, P.pos.z) < 2.25 * h) { this.bateu = true; P.water = Math.min(100, P.water + 35); g.fx.splash(v3.copy(P.pos).setY(P.pos.y + 1), 40, 6, .08); g.audio.foe.splash(1); g.hurt(this.dano, v2.set(D.x, .55, D.z), 16); }
  }
}
