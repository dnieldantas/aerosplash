import * as THREE from 'three';
import { Rings } from './rings.js';
import { Cup, GroundFluid, Jets, Queda, SeaRipples, cupMaterial } from './fluid.js';
import { NOISE, SKYCOL, SUN, TANKS, bubbleMaterial, colliders, glass, gloss, groundAt, heightAt, metal, weather, liveEnv, nt, uTime } from './world.js';

const R = () => Math.random(), RR = (a, b) => a + (b - a) * Math.random();
const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
export const MAXHITS = 10;

// Vidro com rachaduras. Cada tiro guarda (posição no corpo em repouso, raio da rachadura).
export function crackMaterial(color, freq = 5) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { hits: { value: [...Array(MAXHITS)].map(() => new THREE.Vector4(0, 0, 0, 0)) }, col: { value: new THREE.Color(color) }, sun: { value: SUN }, flash: { value: 0 }, freq: { value: freq }, liveEnv },
    vertexShader: `attribute vec3 aRest; varying vec3 vRest,vN,vW; void main(){ vRest=aRest; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vRest,vN,vW; uniform vec4 hits[${MAXHITS}]; uniform vec3 col,sun; uniform float flash,freq; uniform samplerCube liveEnv; ${SKYCOL}
    vec3 h3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
    float edge(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); float d=length(g+h3(i+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return b-a; }
    void main(){ vec3 V=normalize(cameraPosition-vW),n=normalize(vN); if(dot(n,V)<0.)n=-n; float f=pow(1.-max(dot(n,V),0.),2.6);
      vec3 r=reflect(-V,n); vec3 en=textureLod(liveEnv,r,.8).rgb; vec3 c=mix(col,en*1.15,.45+.5*f); float a=.15+.75*f; float s=pow(max(dot(r,sun),0.),140.)*4.; c+=s; a+=s;
      float win=smoothstep(.72,.78,r.y)*smoothstep(.98,.9,r.y)*step(abs(r.x),.55); c+=win*.35; a+=win*.25; // reflexo de janela
      float k=0.,spot=0.; for(int i=0;i<${MAXHITS};i++){ float w=hits[i].w; if(w<=0.)continue; float d=distance(vRest,hits[i].xyz); k=max(k,smoothstep(w,w*.35,d)); spot=max(spot,smoothstep(.09,.03,d)); }
      if(k>.01){ float e=edge(vRest*freq); float cr=smoothstep(.13*k,.02,e)*k; float e2=k>.6?smoothstep(.1,.02,edge(vRest*freq*2.3+3.))*smoothstep(.6,1.,k):0.; cr=max(max(cr,e2*.8),spot*.9); c=mix(c,vec3(1.15),cr); a=max(a,cr*.95); }
      c+=flash*.3; gl_FragColor=vec4(c,clamp(a+flash*.2,0.,1.)); }`,
  });
}
// Líquido interno: corta acima do nível, com balanço.
export function liquidMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms: { level: { value: 0 }, slosh: { value: new THREE.Vector2() }, c0: { value: new THREE.Vector2() }, col: { value: new THREE.Color(color) }, uTime, nt, liveEnv, sun: { value: SUN } },
    vertexShader: `varying vec3 vN,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vN,vW; uniform float level,uTime; uniform vec2 slosh,c0; uniform vec3 col,sun; uniform samplerCube liveEnv; ${NOISE} ${SKYCOL}
    void main(){ vec2 o=vW.xz-c0; float top=level+dot(o,slosh)+sin(uTime*4.+o.x*5.)*.012+sin(uTime*3.3+o.y*6.)*.012; float d=top-vW.y; if(d<0.)discard;
      vec3 V=normalize(cameraPosition-vW); vec3 c; float a=.82;
      if(gl_FrontFacing){ vec3 n=normalize(vN); float nv=max(dot(n,V),0.),F=.03+.97*pow(1.-nv,4.); vec3 bg=textureLod(liveEnv,refract(-V,n,.75),1.2).rgb; vec3 ab=pow(max(col,vec3(.02)),vec3(.25+nv*.75)); c=bg*ab*1.15+col*.28; c=mix(c,textureLod(liveEnv,reflect(-V,n),.8).rgb,F*.7); c+=smoothstep(.035,0.,d)*.4; }
      else { c=mix(col*.9+.08,textureLod(liveEnv,reflect(-V,vec3(0,1,0)),1.).rgb,.4); a=.88; }
      gl_FragColor=vec4(c,a); }`,
  });
}
export function setRest(g, off) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i) + off.x; a[i * 3 + 1] = p.getY(i) + off.y; a[i * 3 + 2] = p.getZ(i) + off.z; }
  g.setAttribute('aRest', new THREE.BufferAttribute(a, 3)); return g;
}
export function addCrack(mat, rest, rad) {
  const h = mat.uniforms.hits.value; let i = h.findIndex(x => x.w === 0);
  if (i < 0) i = (R() * MAXHITS) | 0;
  h[i].set(rest.x, rest.y, rest.z, rad); mat.uniforms.flash.value = 1;
}

// ---------- gotas ----------
class Drops {
  constructor(scene, fx, N = 3200) {
    this.fx = fx; this.N = N; this.i = 0; this.d = [...Array(N)].map(() => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, t: 0, floor: 0, g: 1 }));
    const g = new THREE.SphereGeometry(1, 9, 7); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('aTint', this.tint);
    this.mesh = new THREE.InstancedMesh(g, bubbleMaterial(), N); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
  }
  parte = 1; // quanto dos respingos se desenha, pelo nível gráfico
  add(p, v, s, life = 1.6, floor = null, grav = 1, r = 0.62, g = 0.9, b = 1, a = 0.75) {
    if (this.parte < 1 && Math.random() > this.parte) return;
    const d = this.d[this.i = (this.i + 1) % this.N];
    d.on = true; d.p.copy(p); d.v.copy(v); d.s = s; d.t = d.l = life; d.g = grav; d.floor = floor ?? groundAt(p.x, p.z, p.y).h; d.c = [r, g, b, a];
  }
  update(dt) {
    let n = 0;
    for (const d of this.d) {
      if (!d.on) continue;
      d.t -= dt; d.v.y -= 20 * d.g * dt; d.p.addScaledVector(d.v, dt);
      if (d.g > 0 && d.p.y < d.floor) { d.on = false; if (d.floor <= .01) this.fx.sea?.hit(d.p.x, d.p.z, -.12 * Math.min(1, d.s * 12), .3); else if (!this.fx.molha(d.p.x, d.p.z, d.s ** 3 * 14, .12, d.floor) && R() < 0.06) this.fx.puddles.add(d.p.x, d.floor, d.p.z, 0.25 + d.s * 3, 4); continue; }
      if (d.t <= 0) { d.on = false; continue; }
      const sp = d.v.length(), st = d.c[3] < .6 ? 1 : 1 + Math.min(sp * 0.09, 1.3), s = d.s * Math.min(1, d.t / d.l * 2.5);
      q.setFromUnitVectors(UP, sp > 0.01 ? v1.copy(d.v).divideScalar(sp) : UP);
      this.mesh.setMatrixAt(n, m4.compose(d.p, q, v2.set(s / Math.sqrt(st), s * st, s / Math.sqrt(st)))); this.tint.array.set(d.c, n * 4); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.tint.needsUpdate = true;
  }
}
// ---------- poças ----------
class Puddles {
  constructor(scene, N = 160) {
    this.N = N; this.i = 0; this.d = [];
    const g = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2); this.att = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('aL', this.att);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uTime, nt, sun: { value: SUN } },
      vertexShader: `attribute vec2 aL; varying vec2 vU,vL; varying vec3 vW; void main(){vU=position.xz;vL=aL;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec2 vU,vL; varying vec3 vW; uniform float uTime; uniform vec3 sun; ${NOISE} ${SKYCOL}
      void main(){ float d=length(vU)+(noise(vU*2.5+vL.y*30.)-.5)*.5; float m=smoothstep(.78,.68,d); if(m<.01)discard; vec3 V=normalize(cameraPosition-vW);
        float w=noise(vW.xz*5.+uTime); vec3 n=normalize(vec3((w-.5)*.12+smoothstep(.45,.78,d)*vU.x*.7,1.,(w-.5)*.12+smoothstep(.45,.78,d)*vU.y*.7));
        vec3 r=reflect(-V,n); float f=.12+.88*pow(1.-max(dot(n,V),0.),3.); vec3 c=mix(vec3(.25,.7,.85),skyCol(r),.4+f*.6)+pow(max(dot(r,sun),0.),200.)*4.; gl_FragColor=vec4(c,m*(.38+f*.5)*vL.x); }`,
    }), N);
    this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
  }
  add(x, y, z, r, life = 9) {
    const g = Math.abs(heightAt(x, z) - y) < 0.12, n = g ? new THREE.Vector3(heightAt(x - .3, z) - heightAt(x + .3, z), .6, heightAt(x, z - .3) - heightAt(x, z + .3)).normalize() : UP;
    if (y < 0.05) return;
    this.d.push({ p: new THREE.Vector3(x, y + 0.05, z), q: new THREE.Quaternion().setFromUnitVectors(UP, n), r, t: 0, l: life, s: R() }); if (this.d.length > this.N) this.d.shift();
  }
  update(dt) {
    this.d = this.d.filter(d => (d.t += dt) < d.l);
    this.d.forEach((d, i) => { const k = d.r * (1 - Math.exp(-d.t * 3)); this.mesh.setMatrixAt(i, m4.compose(d.p, d.q, v2.set(k, 1, k))); this.att.setXY(i, Math.min(1, (d.l - d.t) / 2), d.s); });
    this.mesh.count = this.d.length; this.mesh.instanceMatrix.needsUpdate = true; this.att.needsUpdate = true;
  }
}
// ---------- cacos ----------
class Shards {
  constructor(scene, fx, N = 1100) {
    this.fx = fx; this.N = N; this.i = 0; this.d = [];
    const g = new THREE.BufferGeometry(), o = [[-.5, -.35], [.55, -.2], [.1, .6], [-.35, .35]], P = [];
    const tri = (a, b, c) => P.push(...a, ...b, ...c), F = o.map(([x, y]) => [x, y, .05]), B = o.map(([x, y]) => [x * .92, y * .92, -.05]);
    tri(F[0], F[1], F[2]); tri(F[0], F[2], F[3]); tri(B[2], B[1], B[0]); tri(B[3], B[2], B[0]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(F[i], B[i], B[j]); tri(F[i], B[j], F[j]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, glass(0xd5f6ff, 0.5), N); this.mesh.material.envMapIntensity = 2.2; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = false; scene.add(this.mesh);
  }
  add(p, v, s) {
    this.d.push({ p: p.clone(), v: v.clone(), q: new THREE.Quaternion().random(), w: new THREE.Vector3(RR(-9, 9), RR(-9, 9), RR(-9, 9)), s: new THREE.Vector3(s * RR(.6, 1.3), s * RR(.6, 1.5), s * .5), t: 0, l: RR(5, 8), f: groundAt(p.x, p.z, p.y).h, rest: false });
    if (this.d.length > this.N) this.d.shift();
  }
  update(dt) {
    this.d = this.d.filter(d => (d.t += dt) < d.l);
    this.d.forEach((d, i) => {
      if (!d.rest) {
        d.v.y -= 24 * dt; d.p.addScaledVector(d.v, dt); const w = d.w.length();
        if (w > .01) d.q.premultiply(q.setFromAxisAngle(v1.copy(d.w).divideScalar(w), w * dt));
        if (d.p.y < d.f + .04) {
          d.f = groundAt(d.p.x, d.p.z, d.p.y + .8).h; d.p.y = d.f + .04;
          if (Math.abs(d.v.y) < 2) { d.rest = true; d.q.setFromAxisAngle(v1.set(1, 0, 0), -Math.PI / 2 + RR(-.15, .15)).premultiply(q.setFromAxisAngle(UP, R() * 6.28)); }
          else { d.v.y *= -.32; d.v.x *= .55; d.v.z *= .55; d.w.multiplyScalar(.6); }
        }
      } else if (d.f <= 0) d.p.y -= dt * .7;
      this.mesh.setMatrixAt(i, m4.compose(d.p, d.q, v2.copy(d.s).multiplyScalar(Math.min(1, (d.l - d.t) * 1.5))));
    });
    this.mesh.count = this.d.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- tanques ----------
const QUEDA = .62; // tempo que a coluna leva para cair (s), igual em todos
class Tank {
  constructor(scene, fx, [x, z, r, h, top]) {
    this.fx = fx; this.x = x; this.z = z; this.r = r; this.h = h; this.y = groundAt(x, z, top || 20).h; this.y0 = this.y + 0.35; this.maxHp = 26 * r; this.leaks = [];
    const white = weather(gloss(0xf1f4f4)), g = this.g = new THREE.Group(); g.position.set(x, this.y, z); scene.add(g);
    const add = (geo, m, y, o = g) => { const k = new THREE.Mesh(geo, m); k.position.y = y; o.add(k); return k; };
    const base = add(new THREE.CylinderGeometry(r * 1.12, r * 1.25, 0.6, 40), white, 0.05); base.castShadow = base.receiveShadow = true;
    add(new THREE.TorusGeometry(r * 1.1, 0.07, 10, 48).rotateX(Math.PI / 2), gloss(0x35c0ff, { emissive: 0x0a7fd0, emissiveIntensity: .8 }), 0.32);
    this.body = new THREE.Group(); g.add(this.body);
    this.gm = crackMaterial(0xc9f4ff, 2.4); this.cup = new Cup(r * .96); this.lm = cupMaterial(x, this.y0, z, r * .96, this.cup);
    const liq = this.liq = add(new THREE.CylinderGeometry(r * .96, r * .96, h, 48, 1, true), this.lm, .35 + h / 2, this.body), gls = this.gls = add(setRest(new THREE.CylinderGeometry(r, r, h, 48, 6, true), new THREE.Vector3(0, h / 2, 0)), this.gm, .35 + h / 2, this.body);
    liq.renderOrder = 1; gls.renderOrder = 2;
    this.cap = add(new THREE.SphereGeometry(r * 1.08, 32, 12, 0, 6.283, 0, 1.571).scale(1, .35, 1), metal(0xd8e6ec, .2), .35 + h, this.body); this.cap.castShadow = true; this.queda = new Queda(scene);
    this.col = { x, z, r: r * 1.03, y0: this.y - 1, y1: this.y0 + h + r * .3 }; colliders.push(this.col); this.reset();
  }
  // volta à vida: o vidro sobe da base, a tampa vai junto, a água enche girando e uma argola de luz fecha
  regrow(wait = 0, loud = false) {
    if (this.grow) return false; if (this.alive && this.hp >= this.maxHp && this.level > .88) return false;
    this.grow = { t: -wait, up: !this.alive, loud, l0: this.alive ? this.level : 0, w: this.gm.uniforms.hits.value.map(h => h.w) }; return true;
  }
  pose(k) { const H = this.h, q = Math.max(.001, k); this.gls.scale.y = q; this.gls.position.y = .35 + H * q / 2; this.cap.position.y = .35 + H * q; this.col.y1 = this.y0 + H * Math.min(1, q) + this.r * .3 * Math.min(1, q); }
  growing(dt) {
    const G = this.grow, { x, z, r, h, fx } = this, o = G.t; if (G.up && o <= 0 && Math.hypot(x - fx.fc.x, z - fx.fc.z) < r + 1.3) return; // espera o jogador sair de cima da base
    G.t += dt; const t = G.t; if (t < 0) return; const near = Math.hypot(x - fx.fc.x, z - fx.fc.z) < 45, T = G.up ? .85 : 0;
    if (o <= 0) { if (this.cai) this.enxuga(); this.leaks.length = 0; fx.rings.add(x, this.y0 + .1, z, 0, 1, 0, r * 1.9, .6, 1); if (G.up) { this.gm.uniforms.hits.value.forEach(q => q.set(0, 0, 0, 0)); this.body.visible = true; this.level = 0; } if (G.loud) fx.audio?.regrow(G.up); }
    if (G.up && o < T) { const k = Math.min(1, t / T), s = 1.9, e = 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2; this.pose(e); this.gm.uniforms.flash.value = Math.max(this.gm.uniforms.flash.value, 1.1 * (1 - k)); if (near) for (let i = 0; i < 3; i++) { const a = R() * 6.28, c = Math.cos(a), n = Math.sin(a); fx.drops.add(v1.set(x + c * r * 1.15, this.y0 + R() * h * k, z + n * r * 1.15), v2.set(-n * 2.6 - c * .8, RR(1.5, 4), c * 2.6 - n * .8), RR(.03, .09), RR(.4, .8), -999, -.05, .8, .97, 1, .6); } if (k >= 1) { this.pose(1); this.alive = true; this.hp = this.maxHp; } }
    if (!G.up) { const k = Math.max(0, 1 - t / .7); this.gm.uniforms.hits.value.forEach((q, i) => { q.w = G.w[i] * k; }); }
    const f = Math.min(1, Math.max(0, (t - T * .75) / (.5 + 1.3 * (1 - G.l0)))), e = f * f * (3 - 2 * f); this.level = G.l0 + (.92 - G.l0) * e; this.lm.uniforms.level.value = this.y0 + this.level * h;
    if (near && f > 0 && f < 1) { const a = t * 9; this.cup.hit(Math.cos(a) * r * .55, Math.sin(a) * r * .55, -.22, .3); if (R() < dt * 40) { const b = R() * 6.28, d = Math.sqrt(R()) * r * .8; fx.drops.add(v1.set(x + Math.cos(b) * d, this.y0 + .1, z + Math.sin(b) * d), v2.set(0, RR(1.5, 3), 0), RR(.04, .1), Math.max(.15, this.level * h / 2.6), -999, -.03, .85, .97, 1, .5); } }
    if (f >= 1) { this.reset(); this.gm.uniforms.flash.value = .8; if (near) { fx.rings.add(x, this.y0 + h + .1, z, 0, 1, 0, r * 2.1, .55, 1); fx.bubbles(v1.set(x, this.y0 + h + r * .3, z), 10, 1.6, .1); } if (G.loud) fx.audio?.ping(); }
  }
  reset() { if (this.cai) this.enxuga(); if (this.agua) this.fx.refresh(this.x, this.z, this.r * 1.4); this.grow = null; this.pose(1); this.hp = this.maxHp; this.level = .92; this.alive = true; this.body.visible = true; this.col.y1 = this.y0 + this.h + this.r * .3; this.leaks.length = 0; this.gm.uniforms.hits.value.forEach(h => h.set(0, 0, 0, 0)); }
  // A coluna solta desaba, alarga e entrega a água ao chão. Tempo, velocidade e quantidade são quase iguais em todos os tanques,
  // para quebrar qualquer um dar o mesmo resultado; o tamanho dele muda só a altura de onde a água cai
  desaba(dt) {
    const Q = this.cai, { x, z, r, fx } = this, u = this.queda.u, k0 = Q.t / QUEDA; Q.t += dt; const k = Math.min(1, Q.t / QUEDA), sai = k => k ** 1.25, H = Q.h0 * (1 - k * k), Rb = r * .96 + (1 + r * .35) * k ** 1.3;
    this.agua.jorra(x, z, Q.V * (sai(k) - sai(k0)), Math.max(Rb * .9, r * 1.1), 3.4 + 1.2 * k); u.c.value.set(x, this.y0 - .33 * Math.min(1, k * 5), z); u.R.value = Rb * 1.04; u.H.value = Math.max(.001, H); u.p.value = 2.1 + 9 * (1 - k) ** 3; u.k.value = k;
    for (let i = 0, n = (k < .15 ? 0 : 260 * dt); i < n; i++) { const b = R() * 6.28, c = Math.cos(b), s = Math.sin(b); fx.drops.add(v1.set(x + c * Rb, this.y + .15 + R() * H * .3, z + s * Rb), v2.set(c * RR(2, 5), RR(.8, 3.4), s * RR(2, 5)), RR(.02, .06), 1.6, this.y); }
    if (k >= 1) this.enxuga();
  }
  enxuga() { this.cai = null; this.queda.mostra(false); }
  contains(p) { return this.alive && p.y > this.y && p.y < this.y0 + this.h + .3 && Math.hypot(p.x - this.x, p.z - this.z) < this.r + .08; }
  hit(p, dmg) {
    this.hp -= dmg; const a = Math.atan2(p.z - this.z, p.x - this.x), y = THREE.MathUtils.clamp(p.y - this.y0, .15, this.h - .1);
    addCrack(this.gm, v1.set(Math.cos(a) * this.r, y, Math.sin(a) * this.r), .7 + (1 - this.hp / this.maxHp) * 1.6);
    if (this.leaks.length < 9) this.leaks.push({ a, y, w: RR(.7, 1.3) }); this.fx.audio?.crack(); this.cup.hit(Math.cos(a) * this.r * .7, Math.sin(a) * this.r * .7, -1.1, .35); this.cup.tilt(-Math.cos(a) * .35, -Math.sin(a) * .35);
    if (this.hp <= 0) this.smash();
  }
  smash() {
    if (!this.alive) return; this.alive = false; this.grow = null; this.pose(1); this.body.visible = false; this.col.y1 = this.y + .35; const { x, z, r, h, fx } = this, vol = this.level;
    for (let i = 0; i < 90; i++) { const a = R() * 6.28, y = R() * h; fx.shards.add(v1.set(x + Math.cos(a) * r, this.y0 + y, z + Math.sin(a) * r), v2.set(Math.cos(a) * RR(1, 5), RR(0, 4), Math.sin(a) * RR(1, 5)), RR(.2, .6)); }
    for (let i = 0; i < 150 * vol; i++) { const a = R() * 6.28, d = R() * r, y = R() * h * vol; fx.drops.add(v1.set(x + Math.cos(a) * d, this.y0 + y, z + Math.sin(a) * d), v2.set(Math.cos(a) * RR(2, 9), RR(-1, 5), Math.sin(a) * RR(2, 9)), RR(.025, .085), 2.5, this.y); }
    // a coluna de água desaba e escorre de verdade, na janela do próprio tanque
    fx.refresh(x, z, r * 1.4); const q = 2, c = (a, b) => groundAt(x + a, z + b, this.y + .6).h; this.cai = { t: 0, h0: h * vol, V: (5.2 + r) * (.35 + .65 * Math.min(1, vol / .85)) }; this.queda.u.inc.value.set(Math.max(-.4, Math.min(.4, (c(q, 0) - c(-q, 0)) / 4)), Math.max(-.4, Math.min(.4, (c(0, q) - c(0, -q)) / 4))); this.queda.mostra(true); this.desaba(.008);
    fx.audio?.smash(1); fx.onTank?.(this, vol);
  }
  update(dt) {
    this.gm.uniforms.flash.value *= Math.exp(-dt * 14); if (this.cai) this.desaba(dt); if (this.grow) { this.growing(dt); if (this.grow && this.grow.t > 0) { if (Math.hypot(this.x - this.fx.fc.x, this.z - this.fx.fc.z) < 40) this.cup.step(dt); return; } } if (!this.alive) return;
    const near = Math.hypot(this.x - this.fx.fc.x, this.z - this.fx.fc.z) < 40; let flow = 0; if (near) this.cup.step(dt);
    for (const l of this.leaks) { // só vaza o furo que está abaixo do nível
      const c = Math.cos(l.a), n = Math.sin(l.a), head = this.level * this.h + this.cup.h[((n * .45 + .5) * 22 | 0) * 22 + ((c * .45 + .5) * 22 | 0)] - l.y; if (head <= .02) continue; const s = Math.sqrt(28 * head) * .5; flow += .055 * Math.sqrt(head) * l.w;
      v1.set(this.x + c * this.r, this.y0 + l.y, this.z + n * this.r); v2.set(c * s, .05, n * s); const [ex, ez] = this.fx.jets.add(v1, v2, .085 * l.w * Math.min(1, head * 3 + .3), this.y);
      if (near) { this.agua.add(ex, ez, .055 * Math.sqrt(head) * l.w * dt * this.r * this.r * 3.14 / this.h * 2.2, .2); if (R() < dt * 26) this.fx.drops.add(v1.set(ex, this.y + .06, ez), v2.set(c * 1.2 + RR(-1, 1), RR(1, 2.4), n * 1.2 + RR(-1, 1)), RR(.012, .03), .8, this.y); if (R() < dt * 5) this.cup.hit(c * this.r * .6, n * this.r * .6, RR(-.12, .05), .25); }
    }
    this.level = Math.max(0, this.level - flow * dt / this.h); this.lm.uniforms.level.value = this.y0 + this.level * this.h;
  }
}

export class FX {
  constructor(scene, sea, lawn) { this.fc = new THREE.Vector3(); this.lawn = lawn; this.fluid = new GroundFluid(scene); this.jets = new Jets(scene); this.rings = new Rings(scene); this.sea = new SeaRipples(sea); this.drops = new Drops(scene, this); this.puddles = new Puddles(scene); this.shards = new Shards(scene, this); this.pocas = []; this.tanks = TANKS.map(t => new Tank(scene, this, t)); this.juntaTanques(scene); this.scene = scene; this.casa = this.mapa = { tanks: this.tanks, pocas: this.pocas }; }
  // as torres do mapa em uso. m: a arena, com as torres dela em m.torres, ou null para o jardim
  troca(m) {
    for (const t of this.tanks) { t.reset(); t.g.visible = false; } for (const p of [this.fluid, ...this.pocas]) p.seca(); m ||= this.casa;
    if (!m.tanks) { this.tanks = m.tanks = m.torres.map(t => new Tank(this.scene, this, t)); this.juntaTanques(this.scene); m.pocas = this.pocas; } this.tanks = m.tanks; this.pocas = m.pocas; for (const t of this.tanks) { t.g.visible = true; t.reset(); } this.puddles.d.length = 0;
  }
  // janela de água de cada tanque, sempre a mesma. Tanques próximos e no mesmo piso dividem uma maior, para as águas se encontrarem
  juntaTanques(scene) {
    const grupos = []; for (const t of this.tanks) { const g = grupos.find(g => g.every(o => Math.abs(o.y - t.y) < .6 && Math.hypot(o.x - t.x, o.z - t.z) < 25)); if (g) g.push(t); else grupos.push([t]); }
    this.pocas = grupos.map(g => { const m = k => [Math.min(...g.map(t => t[k])), Math.max(...g.map(t => t[k]))], X = m('x'), Z = m('z'), p = new GroundFluid(scene, 96 + 2 * Math.ceil(Math.max(X[1] - X[0], Z[1] - Z[0]) / .52)); p.prende((X[0] + X[1]) / 2, (Z[0] + Z[1]) / 2, g[0].y); for (const t of g) t.agua = p; return p; });
  }
  refresh(x, z, r) { this.fluid.refresh(x, z, r); for (const p of this.pocas) p.refresh(x, z, r); }
  // gota que cai no piso de altura y: entra na água do tanque que já está ali; senão, na janela do jogador
  molha(x, z, vol, r, y) { for (const p of this.pocas) if (p.box && Math.abs(p.fixa.y - y) < 3 && Math.max(Math.abs(x - p.fixa.x), Math.abs(z - p.fixa.z)) < p.N * p.C / 2 - 1.5 && p.add(x, z, vol, r)) return true; return this.fluid.add(x, z, vol, r); }
  // água em (x, z) para quem está na altura y; a de um piso acima não conta
  at(x, z, y) { let b = null; for (const F of [this.fluid, ...this.pocas]) { const w = F.at(x, z); if (w && y > w.s - w.d - 1 && (!b || w.d > b.d)) b = w; } return b; }
  splash(p, n, sp, s = .07, dir = null) { for (let i = 0; i < n * 2; i++) { v2.set(RR(-1, 1), RR(-.2, 1), RR(-1, 1)).multiplyScalar(sp); if (dir) v2.addScaledVector(dir, sp); this.drops.add(p, v2, s * RR(.25, .85), 1.4); } }
  bubbles(p, n, sp, s = .12) { for (let i = 0; i < n; i++) this.drops.add(p, v2.set(RR(-1, 1), RR(-.3, 1), RR(-1, 1)).multiplyScalar(sp), s * RR(.4, 1.6), RR(.5, 1.3), -999, -.12, .8, .95, 1, .5); }
  update(dt, c) { this.fc.copy(c); this.fluid.follow(c.x, c.z); this.sea.step(dt, c.x, c.z);
    this.drops.update(dt); this.puddles.update(dt); this.shards.update(dt); for (const t of this.tanks) t.update(dt); this.jets.flush(); this.rings.update(dt); this.fluid.step(dt, this.lawn); for (const p of this.pocas) p.step(dt, this.lawn); }
}
