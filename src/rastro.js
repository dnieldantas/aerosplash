/* Rastro de arco-íris: uma fita de luz que nasce no corpo de quem salta e se desfaz atrás. As cores passam uma para a outra em gradiente, sem faixas duras;
   nada nela é opaco: some nas bordas, na ponta mais velha e perto da câmera. A fita inteira se inclina para a câmera, num ângulo só, e por isso aparece de qualquer lado sem se torcer. */
import * as THREE from 'three';
import { NOISE, nt, uTime } from './world.js';

const N = 140, LARG = 6, PASSO = .5, MAX = 160, a = new THREE.Vector3(), b = new THREE.Vector3(), { clamp, smoothstep: ss } = THREE.MathUtils; // linhas da fita; distância entre os pontos guardados e quantos
const lista = () => Array.from({ length: N }, () => new THREE.Vector3()), C = lista(), T = lista(), L = lista(), M = lista(), idade = new Float32Array(N), arco = new Float32Array(N), larg = new Float32Array(N), lisa = new Float32Array(N);
const tang = (q, i, o) => { const e = q[Math.max(0, i - 1)], f = q[Math.min(q.length - 1, i + 1)]; return o.subVectors(f.v, e.v).divideScalar(f.s - e.s || -1e-4); };
// média de cada linha com as vizinhas, até r para cada lado; as pontas não saem do lugar
const alisa = (l, tmp, r) => { for (let i = 0; i < N; i++) { const q = Math.min(r, i, N - 1 - i); a.set(0, 0, 0); for (let k = -q; k <= q; k++) a.add(l[i + k]); tmp[i].copy(a).divideScalar(2 * q + 1); } for (let i = 0; i < N; i++) l[i].copy(tmp[i]); };
const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime, nt },
  vertexShader: 'attribute vec3 dado; varying vec3 d; varying float z; void main(){ d=dado; vec4 q=viewMatrix*vec4(position,1.); z=-q.z; gl_Position=projectionMatrix*q; }',
  fragmentShader: `varying vec3 d; varying float z; uniform float uTime; ${NOISE}
    void main(){ float v=d.x,id=d.y,s=d.z; float n=noise(vec2(s*.12-uTime*.15,v*1.5)), h=clamp(v+(n-.5)*.04,0.,1.);
      vec3 c=smoothstep(0.,1.,abs(fract(vec3(0.,.667,.333)+h*.8)*6.-3.)-.85); c=max(mix(c,vec3(1.),.05+.18*pow(1.-id,3.)),0.);
      float borda=pow(max(0.,sin(3.14159*v)),1.25),vida=pow(1.-id,1.35)*smoothstep(0.,.07,id),al=borda*vida*(.68+.36*n);
      float fio=noise(vec2(s*.1,v*14.))*.12, br; vec2 g=vec2(s*3.4,v*13.),i=floor(g); br=step(.95,hash(i))*smoothstep(.3,.0,length(fract(g)-.5))*(.5+.5*sin(uTime*9.+hash(i+3.)*40.))*smoothstep(1.,.2,id); /* brilhos redondos */ al*=smoothstep(1.5,6.,z);
      gl_FragColor=vec4(c*al*(1.05+fio)+vec3(1.)*br*al*1.1,al*.72); }` });
export class Rastro {
  constructor(scene, q = 7) {
    this.l = Array.from({ length: q }, () => { const g = new THREE.BufferGeometry(), n = N * (LARG + 1), ix = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < LARG; j++) { const k = i * (LARG + 1) + j; ix.push(k, k + 1, k + LARG + 1, k + 1, k + LARG + 2, k + LARG + 1); } for (const k of ['position', 'dado']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.layers.set(1); scene.add(m); return { m, p: [], dono: null, solto: 9, s: 0, larg: 1, dura: 1 }; });
  }
  // chamado a cada quadro por quem está no ar; quando para de chamar, a fita se solta e se desfaz sozinha
  risca(dono, p, larg = 2.6, dura = 1.7) {
    let o = this.l.find(o => o.dono === dono && o.solto < .1 && o.p[0]?.v.distanceTo(p) < 6); if (!o) { o = this.l.find(o => !o.p.length) || this.l.reduce((x, y) => x.solto > y.solto ? x : y); Object.assign(o, { dono, p: [], s: 0, lado: null, ang: null }); } o.solto = 0; o.larg = larg; o.dura = dura;
    const q = o.p; if (q.length > 1 && p.distanceTo(q[1].v) < PASSO) { q[0].v.copy(p); q[0].t = 0; } else { q.unshift({ v: p.clone(), t: 0, s: 0 }); if (q.length > MAX) q.pop(); } if (q.length > 1) q[0].s = q[1].s + p.distanceTo(q[1].v); // o primeiro ponto anda com o corpo até se afastar um passo do segundo
  }
  // a fita é refeita a cada quadro: uma curva lisa que passa pelos pontos guardados, linhas a distâncias iguais sobre ela e um lado que acompanha a curva sem torcer
  update(dt, camera) {
    for (const o of this.l) {
      const q = o.p; if (!q.length) continue; o.solto += dt; if (o.solto > .1) o.dono = null; for (const e of q) e.t += dt; while (q.length > 1 && q.at(-2).t > o.dura) q.pop(); if (q.length < 3 || q[0].t > o.dura) { if (o.solto > .1) q.length = 0; o.m.visible = false; continue; }
      const n = q.length, fim = q[n - 1].s, tam = q[0].s - fim; if (tam < .3) { o.m.visible = false; continue; } o.m.visible = true; let k = 0;
      for (let i = 0; i < N; i++) {
        const s = q[0].s - tam * i / (N - 1); while (k < n - 2 && q[k + 1].s > s) k++; const e = q[k], f = q[k + 1], h = f.s - e.s || -1e-4, u = clamp((s - e.s) / h, 0, 1), u2 = u * u, u3 = u2 * u; // Hermite com as tangentes medidas em comprimento de arco
        tang(q, k, a); tang(q, k + 1, b); const c0 = 2 * u3 - 3 * u2 + 1, c1 = (u3 - 2 * u2 + u) * h, c2 = 3 * u2 - 2 * u3, c3 = (u3 - u2) * h; const P = C[i]; P.set(e.v.x * c0 + a.x * c1 + f.v.x * c2 + b.x * c3, e.v.y * c0 + a.y * c1 + f.v.y * c2 + b.y * c3, e.v.z * c0 + a.z * c1 + f.v.z * c2 + b.z * c3); idade[i] = Math.min(1, (e.t + (f.t - e.t) * u) / o.dura); arco[i] = s;
      }
      for (let r = 0; r < 2; r++) alisa(C, M, 5);
      // tangente e um par de lados levados ao longo da curva sem torcer; o ângulo entre eles é um só para a fita inteira, o que melhor a mostra para a câmera
      let sx = 0, sy = 0; for (let i = 0; i < N; i++) { const t = T[i].subVectors(C[Math.max(0, i - 1)], C[Math.min(N - 1, i + 1)]).normalize(), l = L[i]; if (i) l.copy(L[i - 1]); else { l.set(0, 1, 0); if (Math.abs(t.y) > .95) l.set(1, 0, 0); if (o.lado) l.copy(o.lado); } l.addScaledVector(t, -l.dot(t)).normalize(); if (!i) (o.lado ||= new THREE.Vector3()).copy(l); b.crossVectors(t, l); a.subVectors(camera, C[i]).normalize().cross(t); const x = a.dot(l), y = a.dot(b); sx += x * x - y * y; sy += 2 * x * y; }
      let g = Math.atan2(sy, sx) / 2; if (o.ang === null) o.ang = g; else { g -= o.ang; g -= Math.PI * Math.round(g / Math.PI); o.ang += g * (1 - Math.exp(-4 * dt)); } const cs = Math.cos(o.ang), sn = Math.sin(o.ang);
      // numa curva fechada a fita estreita, para a borda de dentro não dobrar sobre si
      for (let i = 0; i < N; i++) { const id = idade[i], k = T[Math.max(0, i - 2)].angleTo(T[Math.min(N - 1, i + 2)]) / (4 * tam / (N - 1)); larg[i] = Math.min(o.larg * (.6 + .4 * ss(id, 0, .22) + id * .4), 1.1 / (k + 1e-3)); } for (let i = 0; i < N; i++) { let m = 9; for (let r = -10; r <= 10; r++) m = Math.min(m, larg[clamp(i + r, 0, N - 1)]); lisa[i] = m; } for (let i = 0; i < N; i++) { let m = 0; for (let r = -10; r <= 10; r++) m += lisa[clamp(i + r, 0, N - 1)]; larg[i] = m / 21; }
      const D = o.m.geometry.attributes.dado, G = o.m.geometry.attributes.position; let j = 0; for (let i = 0; i < N; i++) { const v = a.crossVectors(T[i], L[i]).multiplyScalar(sn).addScaledVector(L[i], cs), id = idade[i], w = larg[i], P = C[i]; for (let x = 0; x <= LARG; x++, j++) { const y = x / LARG, z = (.5 - y) * w; G.setXYZ(j, P.x + v.x * z, P.y + v.y * z, P.z + v.z * z); D.setXYZ(j, y, Math.max(id, 1 - (arco[i] - fim) / Math.min(3, tam * .5)), arco[i]); /* a ponta onde a fita começou também some aos poucos */ } }
      G.needsUpdate = D.needsUpdate = true;
    }
  }
  limpa() { for (const o of this.l) { o.p.length = 0; o.dono = null; o.m.visible = false; } }
}
