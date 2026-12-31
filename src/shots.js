// Desenho dos tiros: cada arma tem um projétil próprio. A física fica em main.js; aqui só entra a aparência.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SUN, bubbleMaterial, liveEnv } from './world.js'; import { WEAPONS } from './weapons.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = V(), D = V(), A = V(), B = V(), C = V(), RR = (a, b) => a + Math.random() * (b - a);
const lathe = (f, n = 22, s = 14) => new THREE.LatheGeometry([...Array(n + 1)].map((_, i) => new THREE.Vector2(Math.max(0, f(i / n)), i / n * 2 - 1)), s); // f: raio de trás (0) para a frente (1)
const blob = () => { const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { D.fromBufferAttribute(p, i); D.multiplyScalar(1 + .16 * Math.sin(D.x * 2.4 + 1) * Math.cos(D.y * 2.1) + .08 * Math.sin(D.z * 3 + D.y * 1.6)); p.setXYZ(i, D.x, D.y, D.z); } g.computeVertexNormals(); return g; };
const plain = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; };
const forma = b => WEAPONS[b.k]?.forma; // o desenho é da arma que atirou; bombas e tiros de inimigos não têm
const pontas = (g, n, f) => mergeGeometries([plain(g), ...Array.from({ length: n }, (_, i) => plain(f(i)).rotateY(i * 6.2832 / n))]);
// a chave é o `tiro` da arma ou, sem ele, a `forma`. gira: voltas por segundo; r = raio, l = meio comprimento, em metros
const KIND = {
  0: { geo: () => lathe(t => t < .72 ? (t / .72) ** 1.5 : Math.sqrt(Math.max(0, 1 - ((t - .72) / .28) ** 2))), r: .1, l: .55 }, // gota com cauda: pistolas e rifles de caça
  2: { geo: () => lathe(t => Math.sin(Math.PI * t) ** .55 * (.72 + .34 * Math.cos(t * 18.8)), 34), r: .1, l: .62 }, // dardo ondulado: as automáticas
  3: { geo: () => mergeGeometries([plain(new THREE.TorusGeometry(1, .2, 10, 26).rotateX(Math.PI / 2)), plain(new THREE.SphereGeometry(.4, 12, 9).scale(1, 2.6, 1))]), r: .24, l: .24 }, // Pulse: anel com núcleo
  4: { geo: blob, r: .13, l: .19 }, // bolas de água irregulares: calibre 12
  5: { geo: () => lathe(t => t < .9 ? t / .9 : Math.sqrt(Math.max(0, 1 - ((t - .9) / .1) ** 2))), r: .085, l: 1.9 }, // agulha: os snipers
  6: { geo: () => new THREE.SphereGeometry(1, 16, 12), r: .13, l: .13, bolha: 1 }, // bolha de sabão: Fizz
  7: { geo: () => mergeGeometries([plain(lathe(t => t < .2 ? .5 + t * 2 : t < .6 ? .9 + .1 * Math.sin((t - .2) / .4 * Math.PI) : .9 * Math.sqrt(Math.max(0, 1 - ((t - .6) / .4) ** 2)), 30, 24)), plain(new THREE.TorusGeometry(1.12, .17, 10, 30).rotateX(Math.PI / 2).translate(0, -.25, 0)), plain(new THREE.TorusGeometry(.9, .13, 10, 30).rotateX(Math.PI / 2).translate(0, -.75, 0))]), r: .13, l: .34 }, // foguete de água: ogiva com dois anéis
  // desenhos próprios
  8: { geo: () => mergeGeometries([-1, 1].map(s => plain(lathe(t => .62 * (t < .6 ? (t / .6) ** 1.2 : Math.sqrt(Math.max(0, 1 - ((t - .6) / .4) ** 2)))).translate(s * .55, s * .12, 0)))), r: .13, l: .42, gira: 5 }, // Geyser: duas gotas gordas rodando juntas
  9: { geo: () => pontas(lathe(t => t < .86 ? .34 : .62 * (1 - t) / .14), 3, () => new THREE.BoxGeometry(.09, .42, .85).translate(0, -.72, .55)), r: .1, l: .95, gira: 2.5 }, // Heron: flecha com três penas
  10: { geo: () => { const g = new THREE.CylinderGeometry(.75, .18, 1.5, 6, 1).translate(0, -.25, 0), p = new THREE.ConeGeometry(.75, .5, 6, 1).translate(0, .75, 0), q = mergeGeometries([plain(g), plain(p)]); q.computeVertexNormals(); return q; }, r: .12, l: .5, gira: 1.5 }, // Crystal: lasca facetada
  11: { geo: () => mergeGeometries([plain(lathe(t => t < .55 ? .5 + .2 * t : .61 * Math.sqrt(Math.max(0, 1 - ((t - .55) / .45) ** 2)))), plain(new THREE.TorusGeometry(.82, .2, 10, 26).rotateX(Math.PI / 2).scale(1, .5, 1).translate(0, -.45, 0))]), r: .12, l: .42 }, // Current: bala redonda com um anel na base
  12: { geo: () => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => V(Math.cos(i * .75) * .6 * Math.sin((i + 1) / 23 * Math.PI), i / 21 * 2 - 1, Math.sin(i * .75) * .6 * Math.sin((i + 1) / 23 * Math.PI)))); return new THREE.TubeGeometry(c, 64, .3, 8).scale(1, 1, 1); }, r: .11, l: .55, gira: 9 }, // Rapids: saca-rolhas
  13: { geo: () => lathe(t => .62 * Math.sin(Math.PI * t) ** 1.1, 26), r: .095, l: .72 }, // Brook: fuso liso e fino
  14: { geo: () => mergeGeometries([[.5, .5], [-.35, .36], [-.9, .2]].map(([y, r]) => plain(new THREE.SphereGeometry(1, 12, 9).scale(r * 1.4, r * .55, r * 1.4).translate(0, y, 0)))), r: .075, l: .36 }, // Drizzle: três pingos em fila
  15: { geo: () => lathe(t => t < .62 ? .66 + .1 * Math.sign(Math.sin(t * 30)) : t < .68 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - .68) / .32) ** 2)), 40), r: .135, l: .4 }, // Torrent: projétil grosso, de cabeça larga e corpo com frisos
  16: { geo: () => pontas(new THREE.SphereGeometry(.62, 14, 10).scale(1, .5, 1), 3, () => new THREE.SphereGeometry(.42, 12, 9).scale(1, .55, 1).translate(.72, -.25, 0)), r: .15, l: .3, gira: 6 }, // Monsoon: bola grande com três menores em volta
  17: { geo: () => pontas(new THREE.SphereGeometry(.72, 14, 10), 5, i => new THREE.ConeGeometry(.3, .8, 8).rotateZ(-1.57 + (i % 2 ? .5 : -.5)).translate(.8, i % 2 ? .3 : -.3, 0)), r: .15, l: .15 }, // Surge: respingos com pontas
  18: { geo: () => mergeGeometries([plain(lathe(t => t < .88 ? .5 * t / .88 : .5 * Math.sqrt(Math.max(0, 1 - ((t - .88) / .12) ** 2)))), ...[.55, .25, -.05].map((y, i) => plain(new THREE.TorusGeometry(1.15 - i * .28, .15, 8, 26).rotateX(Math.PI / 2).scale(1, .18, 1).translate(0, y, 0)))]), r: .14, l: 2.2 }, // Abyss: lança com três anéis de pressão
  orb: { geo: () => new THREE.SphereGeometry(1, 14, 10) }, // inimigos
};
// água com corpo: refrata o cenário, mas mantém a cor da arma e um miolo claro, para se ler contra céu, mar e grama
const waterMaterial = () => new THREE.ShaderMaterial({ transparent: true, uniforms: { sun: { value: SUN }, liveEnv },
  vertexShader: 'attribute vec4 aTint; varying vec3 n,v; varying vec4 t; void main(){ vec4 w=instanceMatrix*vec4(position,1.); n=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)))); v=normalize(cameraPosition-w.xyz); t=aTint; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 n,v; varying vec4 t; uniform vec3 sun; uniform samplerCube liveEnv; void main(){ vec3 N=normalize(n),V=normalize(v); float nv=max(dot(N,V),0.),F=.05+.95*pow(1.-nv,3.); vec3 b=mix(vec3(.0,.24,.85),t.rgb*vec3(.55,1.,1.),smoothstep(.1,.95,nv)); vec3 c=mix(textureLod(liveEnv,refract(-V,N,.75),1.).rgb*vec3(.5,.95,1.1),b,.72); c=mix(c,textureLod(liveEnv,reflect(-V,N),.8).rgb*1.2,F*.45); c+=vec3(.75,1.,1.)*pow(nv,4.)*.6+pow(max(dot(reflect(-V,N),sun),0.),50.)*3.; gl_FragColor=vec4(c,.94); }` });
const RINGS = 110, SIDES = 7, MAXB = 10, CS = [...Array(SIDES * 2)].map((_, i) => (i & 1 ? Math.sin : Math.cos)((i >> 1) / (SIDES - 1) * 6.2832));
export class Shots {
  constructor(scene, fx, N = 260) {
    this.fx = fx; this.N = N; this.t = 0; this.k = {}; this.beams = []; this.water = []; this.fd = V(); this.flowing = false;
    for (const k in KIND) { const g = KIND[k].geo(), a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), m = new THREE.InstancedMesh(g, k === 'orb' || KIND[k].bolha ? bubbleMaterial() : this.mat ||= waterMaterial(), N); g.setAttribute('aTint', a); m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); this.k[k] = { ...KIND[k], m, a, n: 0 }; }
    // jato da Squirt: um tubo só, que passa por todos os tiros em voo
    const g = new THREE.BufferGeometry(), ix = []; this.jp = new Float32Array(RINGS * SIDES * 3); this.jn = new Float32Array(RINGS * SIDES * 3); this.ja = new Float32Array(RINGS * SIDES); this.jl = new Float32Array(RINGS * SIDES); this.jd = new Float32Array(RINGS * SIDES * 3); for (const [n, a, s] of [['position', this.jp, 3], ['normal', this.jn, 3], ['aA', this.ja, 1], ['aL', this.jl, 1], ['aD', this.jd, 3]]) g.setAttribute(n, new THREE.BufferAttribute(a, s)); for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES - 1; j++) { const a = i * SIDES + j; ix.push(a, a + SIDES, a + 1, a + 1, a + SIDES, a + SIDES + 1); } g.setIndex(ix);
    this.jet = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { sun: { value: SUN }, liveEnv, T: this.jT = { value: 0 } }, vertexShader: 'attribute float aA,aL; attribute vec3 aD; varying vec3 n,w,x; varying float a,l; void main(){ n=normal; w=position; a=aA; l=aL; x=aD; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 n,w,x; varying float a,l; uniform vec3 sun; uniform float T; uniform samplerCube liveEnv; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); } void main(){ vec3 V=normalize(cameraPosition-w),N=normalize(n+vec3(1e-5)); if(dot(N,V)<0.)N=-N; vec3 X=normalize(x),W=V-X*dot(V,X); float nv=abs(dot(N,W/max(length(W),1e-3))),F=.05+.95*pow(1.-nv,3.); vec3 u=refract(-V,N,.75); u.y=abs(u.y)*.7+.2; vec3 c=mix(textureLod(liveEnv,normalize(u),1.).rgb,vec3(.28,.82,1.),.62); c=mix(c,textureLod(liveEnv,reflect(-V,N),.5).rgb*1.25,F); float fo=ns(vec2(l*1.6-T*70.,N.y*3.+N.x*2.)),f2=ns(vec2(l*.45-T*38.,3.)); c=mix(c,vec3(.02,.42,.92),smoothstep(.75,.15,nv)*.8); c=mix(c,vec3(.93,1.,1.),smoothstep(.45,.95,nv)*(.25+.65*smoothstep(.3,.7,fo*.6+f2*.4))); c+=pow(max(dot(reflect(-V,N),sun),0.),60.)*3.; gl_FragColor=vec4(c,(.82+.18*F)*a); }` })); this.jet.frustumCulled = false; this.jet.visible = false; this.jet.renderOrder = 3; scene.add(this.jet);
    // rastro dos snipers: risco de luz que fica no ar e afina
    const c = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, .5, 0); this.ba = new THREE.InstancedBufferAttribute(new Float32Array(MAXB), 1); c.setAttribute('aT', this.ba); this.beam = new THREE.InstancedMesh(c, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute float aT; varying float t,y; varying vec3 n,v; void main(){ vec4 w=instanceMatrix*vec4(position,1.); t=aT; y=position.y; n=normalize(mat3(instanceMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float t,y; varying vec3 n,v; void main(){ float c=pow(max(dot(normalize(n),v),0.),1.6),f=(1.-t)*(1.-t); gl_FragColor=vec4(mix(vec3(.03,.42,.95),vec3(1.),smoothstep(.35,.8,c)),f*(.35+.65*y)*smoothstep(0.,.25,c)); }' }), MAXB); this.beam.frustumCulled = false; this.beam.count = 0; this.beam.renderOrder = 4; this.beam.layers.set(1); scene.add(this.beam);
  }
  clear() { for (const k in this.k) { this.k[k].m.count = 0; this.k[k].m.visible = false; } this.jet.visible = false; this.beam.count = 0; this.beams.length = 0; this.water.length = 0; this.flowing = false; }
  fired(b) { if (forma(b) === 5) { if (this.beams.length >= MAXB) this.beams.shift(); this.beams.push({ a: b.o, b: b.p.clone(), s: b, t: 0, ring: 0 }); } }
  // impacto em cenário ou tanque
  land(b, d) { const r = this.fx.rings, p = b.p, f = forma(b); if (f === 5) { r.add(p.x, p.y, p.z, d.x, d.y, d.z, 1.5, .45, 1); this.fx.splash(p, 16, 4.5, .06, S.copy(d).multiplyScalar(-.5)); } else if (f === 3) r.add(p.x, p.y, p.z, d.x, d.y, d.z, .7, .3, 1); else if (f === 6) this.fx.bubbles(p, 1, .8, .06); else if (f === 0) this.fx.splash(p, 4, 3, .035, S.copy(d).multiplyScalar(-.4)); }
  drip(p, v, spread, s, life) { this.fx.drops.add(p, B.set(v.x + RR(-spread, spread), v.y + RR(-spread, spread), v.z + RR(-spread, spread)), s, life, -999, .7); }
  draw(shots, dt, muzzle, aim, hits) {
    this.t += dt; const K = this.k; for (const k in K) K[k].n = 0;
    for (const b of shots) {
      const f = forma(b); if (f === 1) continue; // a Squirt é desenhada como corrente, em stream()
      const td = WEAPONS[b.k]?.tiro ?? f, kd = K[td] ? td : 'orb', o = K[kd]; if (o.n >= this.N) continue; const sp = b.v.length(); D.copy(b.v).divideScalar(sp || 1); Q.setFromUnitVectors(UP, D); A.copy(b.p); b.a = (b.a || 0) + dt;
      if (kd === 'orb') S.set(b.r, b.r * (b.foe ? (sp * sp > 3000 ? 9 : 1.1) : 5), b.r);
      else if (f === 6) { const z = b.z ||= RR(.55, 1.25), q = 1 + .1 * Math.sin(b.a * 22 + z * 30); S.set(o.r * z * q, o.r * z / q, o.r * z * q); }
      else {
        const w = o.r * (1 + .1 * Math.sin(b.a * 50)), l = f === 3 || f === 4 ? o.l : Math.max(.08, Math.min(o.l, b.p.distanceTo(b.o) / 2)); if (f !== 3 && f !== 4) A.addScaledVector(D, -l); // cresce saindo do cano, em vez de aparecer atrás dele
        if (f === 4) { const z = b.z ||= RR(.65, 1.35), q = 1 + .22 * Math.sin(b.a * 38 + z * 20); S.set(o.r * z / q, o.l * z * q, o.r * z / q); Q.multiply(Q2.setFromAxisAngle(UP, z * 9)); if (Math.random() < dt * 14) this.drip(b.p, C.copy(b.v).multiplyScalar(.45), 1.6, RR(.018, .045), .5); }
        else if (f === 3) { const z = 1 + .22 * Math.sin(b.a * 42); S.set(o.r * z, o.l, o.r * z); if (Math.random() < dt * 20) this.drip(b.p, C.copy(b.v).multiplyScalar(.05), .8, .022, .35); }
        else { S.set(w, l, w); if (f !== 5 && Math.random() < dt * 24) this.drip(A, C.copy(b.v).multiplyScalar(.2), .8, RR(.014, .03), .4); }
      }
      if (o.gira) Q.multiply(Q2.setFromAxisAngle(UP, b.a * o.gira * 6.2832));
      o.m.setMatrixAt(o.n, M.compose(A, Q, S)); o.a.array.set(b.c, o.n * 4); o.n++;
    }
    for (const k in K) { const o = K[k]; o.m.count = o.n; o.m.visible = o.n > 0; if (o.n) { o.m.instanceMatrix.needsUpdate = true; o.a.needsUpdate = true; } }
    this.stream(aim, dt, muzzle, hits); this.trails(dt);
  }
  // Squirt: fio de água pressurizada. É uma corrente própria, separada dos tiros que causam dano: em todo quadro sai um pedaço de água do bico,
  // e cada pedaço voa em linha quase reta até bater ou se desfazer. aim: direção enquanto o gatilho está apertado; hits(p): bateu em algo?
  stream(aim, dt, muzzle, hits) {
    const W = this.water, LIFE = .36, SPD = 95; let newer = false; // W: do mais novo ao mais velho
    for (const o of W) { if (o.hit) continue; o.a += dt; o.v.y -= 1.5 * dt; const n = Math.max(1, Math.ceil(SPD * dt / .25)), h = dt / n; for (let i = 0; i < n; i++) { o.p.addScaledVector(o.v, h); if (hits(o.p)) { for (let q = 0, b = h / 2; q < 5; q++, b /= 2) o.p.addScaledVector(o.v, hits(o.p) ? -b : b); o.hit = true; break; } } }
    for (let i = 0; i < W.length; i++) { const o = W[i]; if (o.hit && (newer || i === 0 && !aim || i > 0 && D.subVectors(W[i - 1].p, o.p).dot(o.v) > 0)) { if (i) W[i - 1].cut = true; W.splice(i--, 1); } else if (o.hit) newer = true; }
    while (W.length > 1 && W[W.length - 2].a > LIFE) W.pop(); if (W.length === 1 && W[0].a > LIFE) W.pop();
    if (aim) { if (this.flowing) this.fd.lerp(aim, 1 - Math.exp(-dt / .012)).normalize(); else this.fd.copy(aim); W.unshift({ p: muzzle.clone(), v: this.fd.clone().multiplyScalar(SPD), a: 0, cut: !this.flowing }); } this.flowing = !!aim;
    this.jet.visible = W.length > 1; if (W.length < 2) return; const runs = []; let run = null;
    for (let i = 0; i < W.length; i++) { const o = W[i]; if (!run) runs.push(run = { p: [], v: [], src: !i && !!aim }); const b = W[i - 1]; run.p.push(o.a > LIFE && b && run.p.length ? b.p.clone().lerp(o.p, (LIFE - b.a) / (o.a - b.a)) : o.p); run.v.push(o.v); if (o.hit) run.hit = true; if (o.hit || o.cut) run = null; }
    let r = 0; const T = this.t; this.jT.value = T % 100;
    for (const { p, v, src, hit } of runs) {
      const n = p.length, seg = Math.min(RINGS - r - 1, (n - 1) * 3); if (n < 2) continue; if (seg < 3) break; const pt = new THREE.CatmullRomCurve3(p, false, 'centripetal').getPoints(seg);
      for (let i = 0; i <= seg; i++, r++) {
        A.copy(pt[i]); D.subVectors(pt[Math.min(seg, i + 1)], pt[Math.max(0, i - 1)]).normalize(); S.set(D.z, 0, -D.x).normalize(); C.crossVectors(D, S);
        const far = A.distanceTo(muzzle), br = THREE.MathUtils.smoothstep(far, 17, 33), tip = hit ? 1 : Math.min(1, (seg - i) / 6), w = (.024 + .0024 * far) * (1 + .05 * Math.sin(far * 4 - T * 50) + br * .35 * Math.sin(far * 2.6 - T * 60)) * (src ? 1 : Math.min(1, i / 3)) * Math.sqrt(tip), al = 1 - .75 * br;
        for (let j = 0; j < SIDES; j++) { const c = CS[j * 2], s = CS[j * 2 + 1], q = r * SIDES + j, o = q * 3, x = S.x * c + C.x * s, y = S.y * c + C.y * s, z = S.z * c + C.z * s; this.jn[o] = x; this.jn[o + 1] = y; this.jn[o + 2] = z; this.jp[o] = A.x + x * w; this.jp[o + 1] = A.y + y * w; this.jp[o + 2] = A.z + z * w; this.jd[o] = D.x; this.jd[o + 1] = D.y; this.jd[o + 2] = D.z; this.ja[q] = al; this.jl[q] = far; }
        if (br > .1 && Math.random() < dt * br * 5) this.drip(A, C.copy(v[Math.min(n - 1, i / seg * n | 0)]).multiplyScalar(.55), 1.1, RR(.01, .022), .35);
      }
    }
    const g = this.jet.geometry; g.setDrawRange(0, Math.max(0, r - 1) * (SIDES - 1) * 6); for (const k of ['position', 'normal', 'aA', 'aL', 'aD']) g.attributes[k].needsUpdate = true;
  }
  // desenha tudo uma vez, invisível, ao abrir o jogo: a placa prepara os materiais ali, e não no primeiro tiro
  warm() { M.makeScale(0, 0, 0); for (const k in this.k) { const m = this.k[k].m; m.setMatrixAt(0, M); m.count = 1; m.visible = true; } this.beam.setMatrixAt(0, M); this.beam.count = 1; this.jet.geometry.setDrawRange(0, 6); this.jet.visible = true; }
  trails(dt) {
    this.beams = this.beams.filter(o => { const live = o.s.t > 0 && !o.s.gone; if (live) { o.b.copy(o.s.p); const d = o.a.distanceTo(o.b); while (o.ring < 4 && d > 2.5 + o.ring * 7) { D.copy(o.s.v).normalize(); A.copy(o.a).addScaledVector(D, 2.5 + o.ring * 7); this.fx.rings.add(A.x, A.y, A.z, D.x, D.y, D.z, .75 - o.ring * .1, .4 + o.ring * .05, 1); o.ring++; } } else o.b.copy(o.s.p); o.t += dt / .5; return o.t < 1; });
    this.beams.forEach((o, i) => { D.subVectors(o.b, o.a); const L = D.length() || .01, w = .1 * (1 - o.t * .6); this.beam.setMatrixAt(i, M.compose(o.a, Q.setFromUnitVectors(UP, D.divideScalar(L)), S.set(w, L, w))); this.ba.setX(i, o.t); }); this.beam.count = this.beams.length; if (this.beams.length) { this.beam.instanceMatrix.needsUpdate = true; this.ba.needsUpdate = true; }
  }
}
