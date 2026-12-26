// Anéis de energia: a superfície acende em pontinhos sob o contato e solta ondas; no ar, um anel limpo marca o impulso.
import * as THREE from 'three';
import { colliders, groundAt } from './world.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), S = new THREE.Vector3(), P = new THREE.Vector3();
// malha em leque, do centro à borda, que se molda ao chão; em x e y vai de -1 a 1, como a chapa dos outros anéis
const VOLTAS = 12, RAIOS = 56, H = new Float32Array(RAIOS);
const disco = () => {
  const g = new THREE.BufferGeometry(), p = new Float32Array((VOLTAS + 1) * RAIOS * 3), ix = [];
  for (let v = 0; v <= VOLTAS; v++) for (let j = 0; j < RAIOS; j++) { const a = j / RAIOS * Math.PI * 2, i = v * RAIOS + j, k = (j + 1) % RAIOS; p[i * 3] = Math.cos(a) * v / VOLTAS; p[i * 3 + 1] = Math.sin(a) * v / VOLTAS; if (v < VOLTAS) ix.push(i, i + RAIOS, v * RAIOS + k, v * RAIOS + k, i + RAIOS, (v + 1) * RAIOS + k); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(3), 3)); return g;
};
export class Rings {
  constructor(scene, N = 36) {
    this.N = N; this.i = 0; this.l = Array.from({ length: N }, () => ({ t: 1, d: 1 })); this.live = false; const g = new THREE.PlaneGeometry(2, 2); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aT', this.a);
    this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 aT; varying vec2 u; varying vec3 vT; void main(){ u=position.xy; vT=aT; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; varying vec3 vT; void main(){ float d=length(u),t=vT.x; if(d>1.||t>=1.)discard; float k=1.-(1.-t)*(1.-t),f=1.-t; vec3 c;
        float w1=smoothstep(.09,.0,abs(d-k*.92)),w2=smoothstep(.06,.0,abs(d-k*.62));
        if(vT.y<.5){ vec2 q=fract(u*vT.z*7.)-.5; float e=exp(-d*d*5.)*f+w1*.8*f+w2*.5*f, dot_=smoothstep(.06,-.02,length(q)-.46*sqrt(clamp(e,0.,1.))); c=vec3(.12,.85,1.)*dot_*(.2+e*.85)+vec3(.7,1.,1.)*exp(-d*d*46.)*f*f*1.4; }
        else c=vec3(.55,.95,1.)*(w1*1.2+w2*.55)*f+vec3(.2,.7,1.)*smoothstep(1.,.2,d)*.1*f;
        gl_FragColor=vec4(c*smoothstep(1.,.9,d),1.); }` }), N);
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 4; this.m.layers.set(1); scene.add(this.m);
    this.n = 0; this.chao = Array.from({ length: 12 }, () => { const m = new THREE.InstancedMesh(disco(), this.m.material, 1); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; m.layers.set(1); scene.add(m); return { m, t: 1, d: 1 }; });
  }
  // anel deitado: mede o chão raio a raio, do centro para fora. Onde o piso acaba num degrau alto, segue reto no ar
  deita(x, y, z, h, r, dur, kind) {
    const o = this.chao[this.n = (this.n + 1) % this.chao.length], g = o.m.geometry, A = g.attributes.position, passo = r / VOLTAS, perto = colliders.filter(c => !c.off && !c.s && Math.hypot(c.x - x, c.z - z) < r + c.r * 1.5 + 1); H.fill(h);
    for (let v = 1; v <= VOLTAS; v++) for (let j = 0; j < RAIOS; j++) { const i = v * RAIOS + j, q = groundAt(x + A.getX(i) * r, z - A.getY(i) * r, H[j], .6, perto).h; if (Math.abs(q - H[j]) < passo * 1.3 + .3) H[j] = q; A.setZ(i, (H[j] - h) / r); }
    A.needsUpdate = true; o.t = 0; o.d = dur; g.attributes.aT.setXYZ(0, 0, kind, r); g.attributes.aT.needsUpdate = true; o.m.setMatrixAt(0, M.compose(P.set(x, y, z), Q.setFromUnitVectors(Z, S.set(0, 1, 0)), S.set(r, r, r))); o.m.instanceMatrix.needsUpdate = true; o.m.visible = true;
  }
  // kind 0: na superfície; 1: no ar
  add(x, y, z, nx, ny, nz, r, dur, kind = 0) {
    if (!nx && !nz && r > 1.5) { const h = groundAt(x, z, y).h; if (Math.abs(y - h) < .5) return this.deita(x, y, z, h, r, dur, kind); }
    const i = this.i = (this.i + 1) % this.N; this.l[i] = { t: 0, d: dur, kind, r }; Q.setFromUnitVectors(Z, S.set(nx, ny, nz).normalize()); this.m.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(r, r, r))); this.m.instanceMatrix.needsUpdate = true; this.live = true; }
  update(dt) {
    for (const o of this.chao) if (o.m.visible) { o.t += dt / o.d; o.m.visible = o.t < 1; const a = o.m.geometry.attributes.aT; a.setX(0, Math.min(1, o.t)); a.needsUpdate = true; }
    if (!this.live) return; let on = false; this.l.forEach((o, i) => { o.t = Math.min(1, o.t + dt / o.d); if (o.t < 1) on = true; this.a.setXYZ(i, o.t, o.kind || 0, o.r || 1); }); this.a.needsUpdate = true; this.m.visible = this.live = on; }
}
