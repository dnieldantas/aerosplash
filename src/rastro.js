/* Rastro de arco-íris: uma fita de luz que nasce no corpo de quem salta e se desfaz atrás. As cores passam uma para a outra em gradiente, sem faixas duras;
   nada nela é opaco: some nas bordas, na ponta mais velha e perto da câmera. A fita se vira para a câmera, então é bonita de qualquer lado. */
import * as THREE from 'three';
import { NOISE, nt, uTime } from './world.js';

const N = 64, LARG = 6, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime, nt },
  vertexShader: 'attribute vec3 dado; varying vec3 d; varying float z; void main(){ d=dado; vec4 q=viewMatrix*vec4(position,1.); z=-q.z; gl_Position=projectionMatrix*q; }',
  fragmentShader: `varying vec3 d; varying float z; uniform float uTime; ${NOISE}
    void main(){ float v=d.x,id=d.y,s=d.z; float n=noise(vec2(s*.22-uTime*.25,v*2.5))*.6+noise(vec2(s*.6+uTime*.2,v*6.+3.))*.4, h=clamp(v+(n-.5)*.16*(.3+id),0.,1.);
      vec3 c=smoothstep(0.,1.,abs(fract(vec3(0.,.667,.333)+h*.8)*6.-3.)-.85); c=max(mix(c,vec3(1.),.05+.18*pow(1.-id,3.)),0.);
      float borda=pow(max(0.,sin(3.14159*v)),1.25),vida=pow(1.-id,1.35)*smoothstep(0.,.07,id),al=borda*vida*(.68+.36*n);
      float fio=smoothstep(.72,.9,noise(vec2(s*.35,v*22.)))*.35, br; vec2 g=vec2(s*3.4,v*13.),i=floor(g); br=step(.95,hash(i))*smoothstep(.3,.0,length(fract(g)-.5))*(.5+.5*sin(uTime*9.+hash(i+3.)*40.))*smoothstep(1.,.2,id); /* brilhos redondos */ al*=smoothstep(1.5,6.,z);
      gl_FragColor=vec4(c*al*(1.05+fio)+vec3(1.)*br*al*1.1,al*.72); }` });
export class Rastro {
  constructor(scene, q = 7) {
    this.l = Array.from({ length: q }, () => { const g = new THREE.BufferGeometry(), n = N * (LARG + 1), ix = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < LARG; j++) { const k = i * (LARG + 1) + j; ix.push(k, k + 1, k + LARG + 1, k + 1, k + LARG + 2, k + LARG + 1); } for (const k of ['position', 'dado']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.layers.set(1); scene.add(m); return { m, p: [], dono: null, solto: 9, s: 0, larg: 1, dura: 1 }; });
  }
  // chamado a cada quadro por quem está no ar; quando para de chamar, a fita se solta e se desfaz sozinha
  risca(dono, p, larg = 2.6, dura = 1.7) {
    let o = this.l.find(o => o.dono === dono && o.solto < .1); if (!o) { o = this.l.find(o => !o.p.length) || this.l.reduce((x, y) => x.solto > y.solto ? x : y); Object.assign(o, { dono, p: [], s: 0 }); } o.solto = 0; o.larg = larg; o.dura = dura;
    const u = o.p[0], d = u ? p.distanceTo(u.v) : 9; if (!u || d > .55) { o.s += u ? d : 0; o.p.unshift({ v: p.clone(), t: 0, s: o.s, x: Math.random() - .5 }); if (o.p.length > N) o.p.pop(); } else if (o.p.length > 1) { u.v.copy(p); u.t = 0; u.s = o.p[1].s + p.distanceTo(o.p[1].v); o.s = u.s; }
    o.m.visible = true;
  }
  update(dt, camera) {
    for (const o of this.l) {
      if (!o.p.length) continue; o.solto += dt; if (o.solto > .1) o.dono = null; for (const q of o.p) { q.t += dt; q.v.y += dt * .25 * q.t; } while (o.p.length && o.p.at(-1).t > o.dura) o.p.pop(); if (o.p.length < 2) { if (o.solto > .1) o.p.length = 0; o.m.visible = false; continue; }
      const P = o.m.geometry.attributes.position, D = o.m.geometry.attributes.dado, n = o.p.length; let q = 0, tem = false; for (let i = 0; i < N; i++) {
        const e = o.p[Math.min(i, n - 1)], f = o.p[Math.max(0, Math.min(i, n - 1) - 1)], h = o.p[Math.min(n - 1, i + 1)], id = Math.min(1, e.t / o.dura);
        if (i < n) { a.subVectors(f.v, h.v).normalize(); b.subVectors(camera, e.v).normalize(); a.cross(b); const l = a.length(); a.divideScalar(l || 1); if (tem ? a.dot(c) < 0 : a.y < 0) a.negate(); if (tem) a.lerp(c, .6).normalize(); c.copy(a); tem = true; } // o lado segue o do ponto anterior, para a fita não torcer
        const w = o.larg * (.55 + .45 * Math.min(1, id * 5) + id * .5); for (let j = 0; j <= LARG; j++, q++) { const v = j / LARG; P.setXYZ(q, e.v.x + c.x * (.5 - v) * w, e.v.y + c.y * (.5 - v) * w, e.v.z + c.z * (.5 - v) * w); D.setXYZ(q, v, i < n ? Math.max(id, i / (N - 1) > .85 ? (i / (N - 1) - .85) / .15 : 0) : 1, e.s); } }
      P.needsUpdate = D.needsUpdate = true;
    }
  }
  limpa() { for (const o of this.l) { o.p.length = 0; o.dono = null; o.m.visible = false; } }
}
