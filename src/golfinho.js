/* A luta do golfinho. Ele vive na água: abre poças de mar no gramado, ou usa o próprio mar perto da praia, e nada de uma para
   outra por baixo da terra. De pé na poça ele ataca com o sonar e com a esfera; debaixo dela, vem aos saltos ou montado numa onda.
   O corpo aguenta bem os tiros. A abertura é a esfera: quem atira nela até acender a manda de volta, e ele cai encalhado no seco.
   Na segunda metade os filhotes saltam junto. Todo ataque avisa antes: faixa, círculo, estalidos ou o ronco da onda. */
import * as THREE from 'three';
import { Delfim, cristal } from './delfim.js';
import { limpo, spawnPoint } from './enemies.js';
import { danoDe, ritmoDe, vidaChefeDe, vidaDe } from './foes.js';
import { NOISE, castWorld, groundAt, heightAt, liveEnv, nt, resolve, solidAt, uTime } from './world.js';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = Math.random, RR = (a, b) => a + (b - a) * R();
const v1 = V(), v2 = V(), v3 = V(), MAR = 0x18b4ff, RAIO = 1.7;
const chao = (x, z) => x * x + z * z < 231 ? 5.26 : Math.max(.02, heightAt(x, z)); // a praça e o relevo; o que está em cima não conta
const PASSA = { transparent: true, depthWrite: false, side: THREE.DoubleSide };

/* ---------- avisos e ondas: malhas prontas desde o carregamento, moldadas ao chão ---------- */
export class Palco {
  constructor(scene) {
    this.faixas = Array.from({ length: 7 }, () => this.malha(scene, 40, 4, { k: 0, c: 0, f: 1, n: 1 }, 'uv', `uniform float k,c,f,n; void main(){ float x=abs(u.x*2.-1.),y=u.y; float b=smoothstep(.1/n,.02/n,abs(x-1.+.1/n)); x=abs(fract(u.x*n)*2.-1.); float s=fract(y*c-x*.55-k*2.2),q=smoothstep(.0,.08,s)*smoothstep(.42,.34,s)*smoothstep(.8,.74,x),e=step(y,k); gl_FragColor=vec4(mix(vec3(1.,.5,.08),vec3(1.,.95,.7),max(b,q)*.5),(b*.85+q*(.25+.4*e)+e*.14)*f*smoothstep(0.,.03,y)*smoothstep(1.,.97,y)); }`));
    this.aneis = Array.from({ length: 8 }, () => this.malha(scene, 112, 4, { f: 1 }, 'uv', `uniform float f; void main(){ float v=u.y,c=smoothstep(.5,.62,v)*smoothstep(.8,.66,v),h=.5+.5*sin(u.x*6.28318*28.); gl_FragColor=vec4(mix(vec3(.1,.62,1.),vec3(.92,1.,1.),c+h*.18*v),(smoothstep(0.,.55,v)*smoothstep(1.,.75,v)*.62+c*.38)*f); }`));
    this.onda = this.malha(scene, 56, 12, { f: 1, uTime, nt, liveEnv }, 'uv', `uniform float f,uTime; uniform samplerCube liveEnv; ${NOISE} void main(){ vec3 N=normalize(cross(dFdx(w),dFdy(w))); if(!gl_FrontFacing)N=-N; if(N.y<0.)N=-N; vec3 W=normalize(cameraPosition-w); float v=u.y,F=.05+.95*pow(1.-max(dot(N,W),0.),3.),L=u.x*44.;
        float n=noise(vec2(L*2.1,v*9.-uTime*3.2))*.5+noise(vec2(L*5.3+4.,v*21.-uTime*5.))*.3+noise(vec2(L*11.,v*38.-uTime*7.))*.2,esp=smoothstep(.44,.6,v)*smoothstep(.72,.58,v)*1.1+smoothstep(.86,1.,v)*.9+smoothstep(.14,.0,v)*.6; float e=smoothstep(.56,.74,n*.8+esp*.4);
        vec3 c=mix(vec3(.01,.3,.62),vec3(.1,.82,.9),smoothstep(.15,.6,v)); c=mix(c,textureLod(liveEnv,reflect(-W,N),1.5).rgb,F*.6)+vec3(0.,.12,.1)*smoothstep(.35,.6,v); c=mix(c,vec3(1.),e*.9); float b=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x); gl_FragColor=vec4(c,mix(.86,1.,e)*f*b); }`);
    this.arco = this.malha(scene, 64, 1, { f: 1 }, 'uv', `uniform float f; void main(){ float v=u.y; vec3 c=clamp(abs(fract(vec3(.0,.667,.333)+(1.-v)*.78)*6.-3.)-1.,0.,1.); gl_FragColor=vec4(mix(c,vec3(1.),.25),smoothstep(0.,.2,v)*smoothstep(1.,.8,v)*.62*f*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x)); }`);
    this.todas = [...this.faixas, ...this.aneis, this.onda, this.arco]; this.pronto = () => { this.limpa(); this.pronto = null; }; // desenhadas sem tamanho no carregamento, para compilar antes da luta
  }
  malha(scene, A, B, un, _, frag) {
    const g = new THREE.BufferGeometry(), n = (A + 1) * (B + 1), uv = new Float32Array(n * 2), ix = []; for (let i = 0, q = 0; i <= A; i++) for (let j = 0; j <= B; j++, q++) { uv[q * 2] = i / A; uv[q * 2 + 1] = j / B; if (i < A && j < B) ix.push(q, q + B + 1, q + 1, q + 1, q + B + 1, q + B + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); const u = {}; for (const k in un) u[k] = typeof un[k] === 'object' ? un[k] : { value: un[k] };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PASSA, uniforms: u, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying vec3 w; ' + frag })); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 4; scene.add(m); return { m, u, A, B, p: g.attributes.position, on: true };
  }
  livre(l) { return l.find(o => !o.on) || l[0]; }
  // faixa de a até b, com a largura L, que enche em d segundos: por onde um corpo vai passar
  faixa(a, b, L, d, alto = false) {
    const o = this.livre(this.faixas), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; for (let i = 0, q = 0; i <= o.A; i++) for (let j = 0; j <= o.B; j++, q++) { const s = (j / o.B - .5) * L, x = a.x + dx * i / o.A + nx * s, z = a.z + dz * i / o.A + nz * s; o.p.setXYZ(q, x, chao(x, z) + .16, z); const uv = o.m.geometry.attributes.uv; uv.setXY(q, j / o.B, i / o.A); }
    o.m.geometry.attributes.uv.needsUpdate = o.p.needsUpdate = true; o.u.k.value = 0; o.u.c.value = Math.max(2, Math.round(l / (alto ? 4.5 : 3.2))); o.u.n.value = alto ? 8 : 1; o.u.f.value = alto ? .9 : 1; o.f0 = o.u.f.value; o.t = 0; o.d = d; o.on = o.m.visible = true; return o;
  }
  // anel do sonar: corre pelo chão a partir de c; pula-se por cima
  anel(c, sp, dano, ate = 36) { const o = this.livre(this.aneis); Object.assign(o, { x: c.x, z: c.z, y: c.y, r: 1.2, sp, dano, ate, on: true, bateu: false }); o.m.visible = true; return o; }
  // onda: parede de água que varre de c na direção d; e: quanto já andou
  mare(c, dir, sp, dano, ate) { Object.assign(this.onda, { c: c.clone(), dir: dir.clone(), e: 0, k: 0, sp, dano, ate, on: true, bateu: false }); this.onda.m.visible = true; return this.onda; }
  update(dt, g) {
    const P = g.player; for (const o of this.faixas) if (o.on) { o.t += dt; o.u.k.value = Math.min(1, o.t / o.d); if (o.t > o.d) o.u.f.value = o.f0 * (1 - (o.t - o.d) / .3); if (o.t > o.d + .3) o.on = o.m.visible = false; }
    for (const o of this.aneis) if (o.on) {
      const r0 = o.r; o.r += o.sp * dt; if (o.r > o.ate) { o.on = o.m.visible = false; continue; } const f = Math.min(1, (o.ate - o.r) / 7), H = .75 * Math.min(1, o.r / 3); o.u.f.value = f;
      for (let i = 0, q = 0; i <= o.A; i++) { const a = i / o.A * 6.28318, c = Math.cos(a), s = Math.sin(a), h = chao(o.x + c * o.r, o.z + s * o.r); for (let j = 0; j <= o.B; j++, q++) { const v = j / o.B, r = o.r - 1 + v * 1.25; o.p.setXYZ(q, o.x + c * r, h + .06 + [0, .35, .8, 1, .04][j] * H, o.z + s * r); } } o.p.needsUpdate = true;
      const x = P.pos.x - o.x, z = P.pos.z - o.z, d = Math.hypot(x, z) || 1; if (!o.bateu && d > r0 - .45 && d < o.r + .45) { const h = P.pos.y - chao(P.pos.x, P.pos.z); if (h < .7 && h > -2) { o.bateu = true; g.hurt(o.dano, v2.set(x / d, .45, z / d), 9); } }
    }
    const o = this.onda; if (o.on) {
      o.e += o.sp * dt; if (o.e > o.ate) { o.on = o.m.visible = false; } else {
        const K = ss(o.e, 0, 9) * ss(o.ate - o.e, 0, 9), D = o.dir, nx = -D.z, nz = D.x, T = performance.now() / 700; o.k = K; o.u.f.value = Math.min(1, K * 1.6);
        for (let i = 0, q = 0; i <= o.A; i++) { const lt = (i / o.A - .5) * 44, end = 1 - (Math.abs(lt) / 22) ** 4, e = o.e + Math.sin(lt * .28 + T) * .5 - (lt * lt) * .006, cx = o.c.x + D.x * e + nx * lt, cz = o.c.z + D.z * e + nz * lt, h = chao(cx, cz), H = K * (.25 + .75 * end) * (1 + .07 * Math.sin(lt * .7 + T * 1.7)); for (let j = 0; j <= o.B; j++, q++) { const [a, b] = CRISTA[j]; o.p.setXYZ(q, cx + D.x * a * (.5 + .5 * H), (j < 2 || j > 11 ? Math.min(h, chao(cx + D.x * a, cz + D.z * a)) - .3 : h) + b * H, cz + D.z * a * (.5 + .5 * H)); } } o.p.needsUpdate = true;
        const x = P.pos.x - o.c.x, z = P.pos.z - o.c.z, a = x * D.x + z * D.z, l = x * nx + z * nz, e = o.e - l * l * .006; if (R() < dt * 50) { const q = RR(-20, 20), ex = o.e - q * q * .006 + 1, X = o.c.x + D.x * ex + nx * q, Z = o.c.z + D.z * ex + nz * q; g.fx.splash(v1.set(X, chao(X, Z) + 3.2 * K, Z), 2, 2.4, .07, v2.copy(D).multiplyScalar(1.6)); }
        if (!o.bateu && K > .4 && Math.abs(l) < 21 && a > e - 1.6 && a < e + 1.7 && P.pos.y - chao(P.pos.x, P.pos.z) < 2.3 * K) { o.bateu = true; P.water = Math.min(100, P.water + 35); g.fx.splash(v1.copy(P.pos).setY(P.pos.y + 1), 40, 6, .08); g.audio.foe.splash(1); g.hurt(o.dano, v2.set(D.x, .55, D.z), 16); }
      }
    }
    const A = this.arco; if (A.on) { A.t += dt; A.u.f.value = Math.min(1, A.t * 2.5) * clamp((A.d - A.t) / .8, 0, 1); if (A.t > A.d) A.on = A.m.visible = false; }
  }
  // arco-íris de pé sobre c, atravessado para quem olha de P
  iris(c, P, r, d) { const o = this.arco, a = Math.atan2(P.z - c.z, P.x - c.x) + Math.PI / 2, x = Math.cos(a), z = Math.sin(a); for (let i = 0, q = 0; i <= o.A; i++) { const t = i / o.A * Math.PI; for (let j = 0; j <= o.B; j++, q++) { const k = r * (.8 + .2 * j / o.B); o.p.setXYZ(q, c.x + x * Math.cos(t) * k, c.y - .5 + Math.sin(t) * k, c.z + z * Math.cos(t) * k); } } o.p.needsUpdate = true; o.t = 0; o.d = d; o.on = o.m.visible = true; }
  limpa() { for (const o of this.todas) o.on = o.m.visible = false; }
}
const CRISTA = [[-4.2, 0], [-3.2, .3], [-2.2, .9], [-1.2, 1.75], [-.3, 2.65], [.4, 3.2], [1, 3.35], [1.35, 3], [1.15, 2.45], [.75, 1.8], [.6, 1.05], [.85, .4], [1.5, 0]];

/* ---------- salto: um arco de a até b que passa por cima do que houver no caminho ---------- */
const arco = (a, b, H, T, livra = true) => { if (livra) for (let n = 0; n < 7; n++) { let bate = false; for (let i = 2; i <= 14 && !bate; i++) { const u = i / 16; bate = solidAt(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + 4 * H * u * (1 - u), lerp(a.z, b.z, u), .9); } if (!bate) break; H += 2.2; T += .06; } return { a: a.clone(), b: b.clone(), H, T }; };
const noArco = (o, u, p, q) => { p.lerpVectors(o.a, o.b, u); p.y += 4 * o.H * u * (1 - u); q.subVectors(o.b, o.a); q.y += 4 * o.H * (1 - 2 * u); return q; };
// põe um corpo no arco: o rumo segue a velocidade e a espinha curva junto com a trajetória
const voa = (m, o, u, L) => { noArco(o, u, m.position, v3); const h = Math.hypot(v3.x, v3.z), l = L / Math.max(6, v3.length()) / 2, pt = t => { noArco(o, clamp(t, -.1, 1.1), v1, v2); return Math.atan2(v2.y, Math.hypot(v2.x, v2.z)); }; m.rotation.set(Math.atan2(v3.y, h), Math.atan2(-v3.x, -v3.z), m.rotation.z, 'YXZ'); m.arco = clamp((pt(u - l) - pt(u + l)) * 1.1, -.4, 1.7); };

class Corpo { // o que o jogo espera de quem está em g.enemies
  constructor(g, type, T, s, wave) { Object.assign(this, { g, type, T, s, wave, dm: danoDe(wave) * (T.forca || 1), rt: ritmoDe(wave), pos: V(), vel: V(), stun: 0, dead: false, grounded: false, aberto: false, oculto: false, t: 0 }); }
  toca(raio) { const P = this.g.player; for (const h of [.4, 1.2]) if (this.m.toca(v1.copy(P.pos).setY(P.pos.y + h), raio)) return true; return false; }
  segue() { this.pos.copy(this.m.position); this.pos.y = this.oculto ? -60 : this.pos.y - this.s; this.vel.set(0, 0, 0); this.grounded = false; } // empurrões não movem quem está na água
}

/* ---------- filhote: um salto só; estourou, vira água ---------- */
class Filhote extends Corpo {
  constructor(g, o, dano, wave) { super(g, 'filhote', { nome: 'Calf', pts: 60, melee: 0 }, 1, wave); this.hp = this.max = 24 * vidaDe(wave); this.o = o; this.dano = dano; const m = this.m = new Delfim(4.2, 26, 18); m.nado = .45; m.asa = .6; g.scene.add(m); this.rig = { root: m, feet: [], dispose: () => { m.removeFromParent(); m.dispose(); } }; this.update(0); }
  hitTest(p, r) { return this.dead ? null : this.m.toca(p, r); }
  hit(d, p, dir) { if (this.dead) return; this.hp -= d; this.g.stats.hit = 1; this.g.audio.foe.crack(); this.g.fx.splash(p, 5, 2.6, .05, dir); if (this.hp <= 0) { const q = this.m.position; this.g.fx.splash(q, 34, 5, .08); this.g.fx.bubbles(q, 18, 4, .14); this.g.audio.foe.pop(); this.g.audio.foe.assobio(1.9, .3, .6); this.some(); this.g.onKill(this); } }
  die() { this.some(); }
  some() { this.dead = true; this.rig.dispose(); }
  update(dt) {
    this.t += dt; const u = this.t / this.o.T, m = this.m, g = this.g; m.fase += dt * 16; voa(m, this.o, u, 4.2); m.molda(); if (this.t === dt) g.fx.splash(v1.copy(m.position).setY(this.o.a.y + 1.6), 12, 4, .07); this.segue();
    if (!this.bateu && this.toca(.55)) { this.bateu = true; v2.subVectors(this.o.b, this.o.a).setY(0).normalize().setY(.4); g.hurt(this.dano, v2, 9); } if (u >= 1) { g.fx.splash(v1.copy(this.o.b).setY(this.o.b.y + 1.6), 16, 5, .07); g.audio.foe.splash(.5); this.some(); }
  }
}

/* ---------- esfera de cristal: persegue aos quiques; atire até acender e ela volta para quem a jogou ---------- */
class Esfera extends Corpo {
  constructor(g, dono, p, v) { super(g, 'esfera', { nome: 'Crystal', pts: 0, melee: 0 }, RAIO, dono.wave); this.dono = dono; this.hp = this.max = 58 * vidaDe(dono.wave); const m = this.m = cristal(RAIO); g.scene.add(m); m.position.copy(p); this.v = v; this.cd = 0; this.rig = { root: m, feet: [], dispose: () => { m.removeFromParent(); m.geometry.dispose(); } }; this.segue(); }
  hitTest(p, r) { return !this.dead && !this.volta && p.distanceTo(this.m.position) < RAIO + r ? 'torso' : null; }
  hit(d, p, dir) {
    if (this.dead || this.volta) return; const g = this.g; this.hp -= d; g.stats.hit = 1; const k = clamp(1 - this.hp / this.max, 0, 1); this.m.u.bate.value = .5; this.v.addScaledVector(dir, Math.min(2.4, d * .07)); g.audio.foe.cristal(.8 + k * .7, .8); g.fx.splash(p, 3, 2.4, .04, v2.copy(dir).negate());
    if (this.hp <= 0) { this.volta = true; this.t = 0; this.v.copy(dir).multiplyScalar(16).setY(9); g.audio.foe.chime([784, 1175, 1568]); g.audio.foe.assobio(.7, .5, .8); g.fx.rings.add(this.m.position.x, this.m.position.y, this.m.position.z, dir.x, dir.y, dir.z, 4, .5, 1); g.score += 100; }
  }
  die() { this.some(); }
  some(festa = true) { if (this.dead) return; this.dead = true; const g = this.g, p = this.m.position; this.rig.dispose(); if (festa) { for (let i = 0; i < 26; i++) { v3.set(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(); g.fx.shards.add(v2.copy(p).addScaledVector(v3, RAIO), v3.clone().multiplyScalar(RR(2, 7)).setY(RR(1, 7)), RR(.15, .5)); } g.fx.bubbles(p, 26, 5, .2); g.audio.foe.smash(.6); } }
  update(dt) {
    const g = this.g, P = g.player, p = this.m.position, v = this.v; this.t += dt; this.cd -= dt; const U = this.m.u; U.bate.value *= Math.exp(-9 * dt); U.carga.value += ((this.volta ? 1 : clamp(1 - this.hp / this.max, 0, 1) * .8) - U.carga.value) * (1 - Math.exp(-12 * dt));
    if (this.volta) { const a = this.dono.m.ponto(.35, v1); v2.subVectors(a, p); const d = v2.length(), sp = 20 + this.t * 46; v.lerp(v2.multiplyScalar(sp / d), 1 - Math.exp(-(3 + this.t * 16) * dt)); p.addScaledVector(v, dt); if (R() < dt * 60) g.fx.bubbles(p, 1, 1.4, .16); if (d < 4 || this.t > 3) { this.some(); this.dono.encalha(v3.copy(v).setY(0).normalize()); return; } }
    else {
      const dx = P.pos.x - p.x, dz = P.pos.z - p.z, d = Math.hypot(dx, dz) || 1, vm = 11.5 + this.dono.fase * 1.5; if (this.t > .5) { v.x += dx / d * 17 * dt; v.z += dz / d * 17 * dt; const h = Math.hypot(v.x, v.z); if (h > vm) { v.x *= vm / h; v.z *= vm / h; } } v.y -= 22 * dt; p.addScaledVector(v, dt);
      v1.copy(p).setY(p.y - RAIO); const ox = v1.x, oz = v1.z; resolve(v1, v, RAIO * .9, RAIO * 2); p.x = v1.x; p.z = v1.z; if (Math.hypot(v1.x - ox, v1.z - oz) > .02 && Math.hypot(v.x, v.z) < 5) v.y = Math.max(v.y, 11); /* presa numa parede: quica por cima */ const y = groundAt(p.x, p.z, p.y - RAIO + .6).h + RAIO; if (p.y < y) { const q = -v.y; p.y = y; v.y = q > 3 ? Math.max(6.5, q * .72) : 7; g.audio.foe.cristal(.5, .5); g.audio.foe.step?.('piso', .8); g.fx.rings.add(p.x, y - RAIO + .15, p.z, 0, 1, 0, 2.6, .4); g.world.lawn.stamp(p.x, p.z, 1.7, .7, 0, 0, 4); }
      if (this.cd < 0 && Math.hypot(dx, P.pos.y + .9 - p.y, dz) < RAIO + .75) { this.cd = 1; g.hurt(19 * this.dono.dm, v2.set(dx / d, .5, dz / d), 12); v.x = -dx / d * 9; v.z = -dz / d * 9; v.y = 8; }
      if (this.t > 9) { this.some(); this.dono.semEsfera(); return; }
    }
    const h = Math.hypot(v.x, v.z); if (h > .1) this.m.rotateOnWorldAxis(v3.set(v.z / h, 0, -v.x / h), h / RAIO * dt); this.pos.copy(p).setY(p.y - RAIO); this.vel.copy(v); this.oculto = !!this.volta;
  }
}

/* ---------- o chefe ---------- */
const L = 15, K = L / 10, DE_PE = 1.12; // comprimento em metros; as alturas abaixo foram acertadas para 10 e crescem com K; inclinação de quem está de pé na poça
export class Golfinho extends Corpo {
  constructor(g, x, z, wave, T) {
    super(g, 'boss', T, 3.3, wave); this.hp = this.max = vidaChefeDe(T, wave); const m = this.m = new Delfim(L); m.visible = false; g.scene.add(m); this.rig = { root: m, feet: [], dispose: () => { this.bola?.some(false); this.poca?.fecha(); this.guia?.removeFromParent(); g.palco.limpa(); m.removeFromParent(); m.dispose(); } };
    Object.assign(this, { fase: 1, yaw: 0, cd: 1, feitos: 0, semBola: 0, ult: '', agenda: [], oculto: true }); this.vai('nasce'); this.segue();
  }
  vai(est) { this.est = est; this.t = 0; this.n = 0; }
  // lugar para uma poça, de preferência à vista: mar aberto ou gramado limpo, de a a b metros do jogador
  lugar(a = 15, b = 21) {
    const P = this.g.player, c = Math.atan2(-Math.cos(P.yaw), -Math.sin(P.yaw)); for (let i = 0; i < 90; i++) { const k = c + RR(-1, 1) * (i < 45 ? .75 : 3.14), d = RR(a, b + i * .12), x = P.pos.x + Math.cos(k) * d, z = P.pos.z + Math.sin(k) * d, h = heightAt(x, z); if (h < -2.6) return V(x, 0, z); if (h < .6 || !limpo(x, z, 3.4)) continue; const y = groundAt(x, z, 60).h; if (i < 60) { v1.copy(P.pos).setY(P.pos.y + 1.4); v2.set(x, y + 5, z).sub(v1); const l = v2.length(); if (castWorld(v1, v2.divideScalar(l), l, 0, .6) < l - 2.5) continue; } return V(x, y, z); }
    const [x, z] = spawnPoint(P.pos, a, b + 12, 2.6); return V(x, groundAt(x, z, 60).h, z);
  }
  agua(p, r = 6, dura = 60) { if (p.y < .3 && heightAt(p.x, p.z) < 0) { this.g.fx.sea.hit(p.x, p.z, -.3, 2); return { fecha() {} }; } return this.g.entradas.abre({ x: p.x, y: p.y, z: p.z, R: r, cor: MAR, alt: 3.5, dura }); }
  jorro(p, k = 1) { const g = this.g; g.fx.splash(v1.copy(p).setY(p.y + .5), 50 * k | 0, 8 * Math.sqrt(k), .1); g.fx.bubbles(v1, 18 * k | 0, 5, .2); g.fx.rings.add(p.x, p.y + .15, p.z, 0, 1, 0, 7 * k, .7); if (p.y < .3) g.fx.sea.hit(p.x, p.z, -.5, 3); g.audio.foe.mergulho(clamp(1.25 - p.distanceTo(g.player.pos) / 60, .25, 1) * Math.min(1, k)); }
  treme(p, k) { const c = this.g.player.cam; c.shake = Math.max(c.shake, k * clamp(1.2 - p.distanceTo(this.g.player.pos) / 34, 0, 1)); }
  // pancada na água em p: fere quem está dentro do círculo
  baque(p, r, dano) { const g = this.g, P = g.player, x = P.pos.x - p.x, z = P.pos.z - p.z, d = Math.hypot(x, z) || 1; if (d < r && Math.abs(P.pos.y - p.y) < 2) g.hurt(dano * this.dm, v2.set(x / d, .55, z / d), 12); this.treme(p, .85); g.world.lawn.stamp(p.x, p.z, r, .7, 0, 0, 10); for (const t of g.fx.tanks) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < r + t.r) t.hit(V(t.x + (p.x - t.x) * .5, p.y + 1.5, t.z + (p.z - t.z) * .5), 60); }

  hitTest(p, r) { return this.dead || this.oculto || this.est === 'morre' ? null : this.m.toca(p, r); }
  hit(d, p, dir, part) {
    if (this.dead || this.oculto || this.est === 'morre') return; const g = this.g, critico = this.aberto && part === 'head'; d *= this.aberto ? 1.5 : .7; if (critico) d *= g.player.k.cabeca; this.hp -= d; g.stats.hit = this.aberto ? 2 : 1; this.m.pele.emissiveIntensity = this.aberto ? .4 : .16; g.audio.foe.crack(); g.fx.splash(p, this.aberto ? 8 : 4, 2.8, .05, v2.copy(dir).negate()); if (this.aberto) g.fx.bubbles(p, 2, 2.4, .12); if (this.hp <= 0) this.die(dir);
  }
  die(dir) { // um último salto, devagar; no alto ele vira água e bolhas
    if (this.est === 'morre' || this.dead) return; const g = this.g; this.hp = 0; this.aberto = false; this.bola?.some(); this.bola = null; this.guia?.removeFromParent(); this.guia = null; this.agenda = []; g.palco.limpa(); g.marks.clear(); for (const e of g.enemies) if (e.type === 'filhote') e.die(); this.m.visible = true; const p = this.m.position.clone(); if (this.oculto) p.y = chao(p.x, p.z); this.oculto = true; this.vai('morre'); this.a0 = p; this.y0 = this.m.rotation.x; g.audio.foe.assobio(.6, 1.5, 1.2); g.palco.iris(V(p.x, chao(p.x, p.z), p.z), g.player.pos, 17, 3.4);
  }
  estoura() {
    this.dead = true; const g = this.g, p = this.m.position.clone(); this.poca?.fecha(); for (let i = 0; i <= 12; i++) { this.m.ponto(.05 + i / 12 * .9, v1); g.fx.splash(v1, 16, 6, .1); g.fx.bubbles(v1, 7, 5, .24); } for (let i = 0; i < 30; i++) { v3.set(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(); g.fx.shards.add(v2.copy(p).addScaledVector(v3, 1.6), v3.clone().multiplyScalar(RR(2, 8)), RR(.12, .4)); }
    g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, 10, .8, 1); g.audio.foe.mergulho(1); g.audio.foe.smash(.9); g.audio.foe.chime([523, 784, 1047, 1568]); g.player.cam.shake = Math.max(g.player.cam.shake, .6); this.m.removeFromParent(); this.m.dispose(); this.g.onKill(this);
  }
  semEsfera() { this.bola = null; if (this.est === 'assiste') this.vai('ronda'); this.cd = .4; }
  // a esfera voltou: ele é jogado para fora da água
  encalha(dir) {
    this.bola = null; if (this.dead || this.est === 'morre') return; const g = this.g, m = this.m, p = m.position.clone(); let b = null; const P = g.player.pos, a0 = Math.atan2(P.z - p.z, P.x - p.x);
    for (let i = 0; i < 26 && !b; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .24, d = 8 + (i % 3) * 1.5, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (heightAt(x, z) > .5 && limpo(x, z, 3)) b = V(x, groundAt(x, z, 60).h, z); } if (!b) { const [x, z] = spawnPoint(P, 8, 26, 2.6); b = V(x, groundAt(x, z, 60).h, z); }
    this.poca?.fecha(); this.poca = null; this.oculto = false; m.visible = true; g.palco.limpa(); g.aviso?.('Dolphin stranded'); g.score += 150; this.jorro(v3.copy(p).setY(chao(p.x, p.z)), .8); g.audio.foe.assobio(1.5, .45, 1.1); g.audio.foe.boom(); this.treme(p, .7); this.o = arco(p, V(b.x, b.y + 1.02 * K, b.z), 5.5, .95, false); this.y0 = m.rotation.x; this.w0 = this.yaw; this.w1 = Math.atan2(P.x - b.x, P.z - b.z) + Math.PI / 2; this.vai('tomba');
  }
  mergulha(depois) { this.vai('mergulha'); this.depois = depois; this.p0 = this.m.position.clone(); }
  surge(p = this.lugar()) { this.base = p; this.vai('avisa'); this.poca?.fecha(); this.poca = this.agua(p); this.g.audio.foe.nasce(.55, p.distanceTo(this.g.player.pos)); this.marca = this.g.marks.add(p.x, p.y, p.z, 4.2, .8); }
  escolhe() {
    const l = this.fase === 1 ? { esfera: 2.6, sonar: 2, salta: 2.2, mare: 1.7 } : { esfera: 2.6, sonar: 1.7, salta: 1.8, mare: 1.7, cardume: 2.8 }; if (this.feitos >= 2) { delete l.sonar; } if (this.semBola >= 3) return 'esfera'; delete l[this.ult]; let r = R() * Object.values(l).reduce((a, b) => a + b, 0); for (const k in l) if ((r -= l[k]) < 0) return k; return 'salta';
  }
  ataca() {
    if (this.fase === 1 && this.hp < this.max * .5) return this.furia(); const k = this.escolhe(); this.ult = k; this.semBola = k === 'esfera' ? 0 : this.semBola + 1; const A = this.g.audio.foe;
    if (k === 'sonar') { this.feitos++; this.vai('sonar'); A.estalos(.75); } else if (k === 'esfera') { this.feitos++; this.vai('esfera'); this.guia = cristal(RAIO); this.guia.scale.setScalar(.01); this.g.scene.add(this.guia); A.assobio(1.2, .8); A.cristal(.75); }
    else { this.feitos = 0; A.assobio(k === 'mare' ? .75 : 1, .5); this.mergulha(k); }
  }
  furia() { this.fase = 2; this.vai('furia'); this.p0 = this.m.position.clone(); const g = this.g; g.audio.foe.assobio(1, .9, 1.3); g.audio.foe.assobio(1.5, .9, .7); g.palco.iris(this.base, g.player.pos, 17, 3.2); this.jorro(this.base, 1); }
  depoisDe(t, f) { this.agenda.push({ t, f }); }

  update(dt) {
    const g = this.g, P = g.player, m = this.m, A = g.audio.foe, F = this.fase; this.t += dt; m.pele.emissiveIntensity *= Math.exp(-11 * dt); m.fase += dt * 5; let boca = 0, asa = .5, nado = .22; for (const o of this.agenda) o.t -= dt; const ja = this.agenda.filter(o => o.t <= 0); if (ja.length) { this.agenda = this.agenda.filter(o => o.t > 0); for (const o of ja) o.f(); if (this.dead) return; }
    const dx = P.pos.x - m.position.x, dz = P.pos.z - m.position.z, olha = Math.atan2(-dx, -dz);
    // de pé na poça, voltado para você; h: quanto do corpo está para fora
    const pe = (h = 1, inc = DE_PE, arq = 1.25, vira = 3) => { const e = olha + .62 - this.yaw; this.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-vira * dt)); const b = this.base; m.position.set(b.x, b.y + (-6.5 + 8.4 * h) * K + Math.sin(m.fase * .5) * .3, b.z); m.rotation.set(inc, this.yaw, 0, 'YXZ'); m.arco += (arq - m.arco) * (1 - Math.exp(-7 * dt)); if (h > .6 && R() < dt * 16) { const a = R() * 6.283; g.fx.splash(v1.set(b.x + Math.cos(a) * 1.9, b.y + .2, b.z + Math.sin(a) * 1.9), 2, 2, .06); } };
    const E = this.est;
    if (E === 'nasce') { // vem do mar, por trás, passa por cima da sua cabeça e mergulha à sua frente
      if (!this.o) { const b = this.lugar(17, 23), x = P.pos.x - b.x, z = P.pos.z - b.z, l = Math.hypot(x, z) || 1; let r = 30; while (r < 170 && heightAt(P.pos.x + x / l * r, P.pos.z + z / l * r) > -3) r += 2; this.base = b; this.o = arco(V(P.pos.x + x / l * r, -3, P.pos.z + z / l * r), V(b.x, b.y - 4, b.z), 22 + r * .07, 2.3 + r / 75); A.assobio(.8, 1.1, 1.2); A.assobio(1.25, .7, .6); }
      if (this.t > .9) { const u = (this.t - .9) / this.o.T; if (!this.n) { this.n = 1; this.oculto = false; m.visible = true; this.jorro(v3.copy(this.o.a).setY(0), 1.4); A.assobio(1.1, 1.2, 1.2); } if (u > .82 && this.n < 2) { this.n = 2; this.poca = this.agua(this.base); } voa(m, this.o, Math.min(1, u), L); m.rotation.z = ss(u, .25, .7) * 6.28318; nado = .4; asa = 1; if (R() < dt * 70) g.fx.splash(m.ponto(.9, v3), 2, 1.5, .08); if (u >= 1) { m.rotation.z = 0; this.jorro(this.base, 1.5); this.baque(this.base, 0, 0); this.oculto = true; m.visible = false; this.vai('oculto'); this.t = -.55; this.prox = () => this.surge(this.base); } }
    }
    else if (E === 'oculto') { if (this.t > 0) { const f = this.prox; this.prox = null; f(); } }
    else if (E === 'avisa') { if (R() < dt * 26) g.fx.bubbles(v1.set(this.base.x + RR(-2, 2), this.base.y + .2, this.base.z + RR(-2, 2)), 2, 2, .2); if (this.t > .8) { this.vai('sobe'); this.oculto = false; m.visible = true; this.yaw = Math.atan2(this.base.x - P.pos.x, this.base.z - P.pos.z) + .62; this.jorro(this.base, 1); this.baque(this.base, 4.2, 17); m.arco = .2; } }
    else if (E === 'sobe') { const u = Math.min(1, this.t / .55), k = 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; pe(k, DE_PE, 1.25, 9); asa = 1; nado = .5; if (u >= 1) { this.vai('ronda'); this.cd = RR(.35, .65) / this.rt; } }
    else if (E === 'ronda') { pe(); boca = Math.max(0, Math.sin(this.t * 9)) * .35; this.cd -= dt; if (this.cd < 0) { if (P.pos.distanceTo(this.base) > 34) this.mergulha('surge'); else this.ataca(); } }
    // sonar: estalidos que aceleram e então os anéis, um depois do outro; na fúria o último vem mais rápido
    else if (E === 'sonar') { const N = F + 2, t = this.t - .75, B = F === 1 ? .72 : .58; pe(1, DE_PE - .12 * Math.sin(this.t * 14) * (t < 0 ? 1 : .4), 1.45); boca = t < 0 ? .25 : clamp(1 - (t % B) / .3, 0, 1); if (t > this.n * B) { const n = this.n++; g.palco.anel(this.base, (n === N - 1 && F > 1 ? 21 : 14.5), 14 * this.dm); A.sonar(1 + n * .12); this.treme(this.base, .25); g.fx.splash(v1.copy(this.base).setY(this.base.y + .4), 14, 6, .08); if (this.n >= N) { this.vai('ronda'); this.cd = .75 / this.rt; } } }
    // esfera: nasce no bico, gira e é arremessada; ele fica assistindo até ela estourar ou voltar
    else if (E === 'esfera') { const u = Math.min(1, this.t / .95); pe(1, DE_PE + .12, .35, 5); asa = 1; const q = m.ponto(0, v3); q.y += RAIO * u * .95; this.guia.position.copy(q); this.guia.scale.setScalar(Math.max(.01, 1 - (1 - u) ** 3)); this.guia.rotation.y += dt * 9; if (u >= 1) { const p = this.guia.position, d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z) || 1, T = clamp(d / 17, .7, 1.3); this.bola = new Esfera(g, this, p, V((P.pos.x - p.x) / T, (P.pos.y + 1 - p.y) / T + 11 * T, (P.pos.z - p.z) / T)); g.enemies.push(this.bola); this.guia.removeFromParent(); this.guia = null; A.cristal(1.2); A.dash(); m.arco = 1.7; this.vai('assiste'); this.cd = 1.8; } }
    else if (E === 'assiste') { pe(1, DE_PE, 1.2); boca = Math.max(0, Math.sin(this.t * 11)) * .5; asa = .6 + .4 * Math.sin(this.t * 11); this.cd -= dt; if (!this.bola) this.vai('ronda'); else if (this.cd < 0 && !this.bola.volta) { this.cd = F === 1 ? 2.5 : 1.8; g.palco.anel(this.base, 13, 12 * this.dm); A.sonar(.85); } }
    else if (E === 'mergulha') { const u = this.t / .5; pe(1 - u * u * 1.35 + .25 * Math.sin(Math.min(1, u) * 3.14), DE_PE - u * .5, 1.5); if (u >= 1) { this.jorro(this.base, .8); this.oculto = true; m.visible = false; this.poca?.fecha(); this.poca = null; const k = this.depois; if (k === 'salta') { this.pulos = F + 2; this.vai('oculto'); this.t = -.25; this.prox = () => this.mira(this.lugar(15, 20)); } else if (k === 'mare') this.preamar(); else if (k === 'cardume') this.cardume(); else { this.vai('oculto'); this.t = -.4; this.prox = () => this.surge(); } } }
    // salto: a faixa e o círculo mostram de onde vem e onde cai; ele sai da poça, cai em cima e já mira de novo dali
    else if (E === 'mira') { if (this.t > this.w) { this.vai('voa'); this.oculto = false; m.visible = true; this.jorro(this.ini, .7); A.assobio(RR(1, 1.4), .4, .7); this.bateu = false; } }
    else if (E === 'voa') { const u = Math.min(1, this.t / this.o.T); voa(m, this.o, u, L); nado = .4; asa = .9; if (u > .75 && !this.n) { this.n = 1; this.poca?.fecha(); this.poca = this.agua(this.base, 5.2); } if (!this.bateu && u > .12 && u < .9 && this.toca(.35)) { this.bateu = true; v2.subVectors(this.o.b, this.o.a).setY(0).normalize().setY(.4); g.hurt(20 * this.dm, v2, 12); } if (u >= 1) { this.jorro(this.base, 1.1); this.baque(this.base, 4.6, 25); this.oculto = true; m.visible = false; if (--this.pulos > 0) this.mira(this.base); else { this.poca?.fecha(); this.poca = null; this.vai('oculto'); this.t = -.4; this.prox = () => this.surge(); } } }
    // onda: o ronco cresce, a faixa larga mostra o rumo e ele vem montado nela, ao alcance dos tiros
    else if (E === 'mare') { const o = g.palco.onda; if (this.t > 1.45 && !this.n) { this.n = 1; g.palco.mare(this.o.c, this.o.d, 17, 25 * this.dm, 66); this.oculto = false; m.visible = true; } if (this.n) { const D = this.o.d, e = o.e, x = this.o.c.x + D.x * e + D.z * Math.sin(this.t * 1.6) * 5, z = this.o.c.z + D.z * e - D.x * Math.sin(this.t * 1.6) * 5, k = o.on ? o.k : 0; m.position.set(x, chao(x, z) - 4 + 6.6 * k + Math.sin(this.t * 5) * .4, z); m.rotation.set(.18 + Math.cos(this.t * 5) * .16, Math.atan2(-D.x, -D.z), Math.sin(this.t * 1.6 + 1.5) * .35, 'YXZ'); m.arco = .35 + .2 * Math.sin(this.t * 5); nado = .5; asa = 1; boca = .4; if (!o.on) { this.oculto = true; m.visible = false; this.jorro(v3.set(x, chao(x, z), z), .6); this.vai('oculto'); this.t = -.25; this.prox = () => this.surge(); } } }
    else if (E === 'cardume') { if (this.n && this.t > this.w) { this.vai('oculto'); this.t = -.35; this.prox = () => this.surge(); } this.n = 1; }
    else if (E === 'furia') { const u = this.t / 1.7, b = this.base, y = Math.sin(clamp(u, 0, 1) * 3.14159); m.position.set(b.x, b.y - 7.5 + (10.4 * (1 - u)) + y * 17, b.z); m.rotation.set(lerp(DE_PE, -1.35, ss(u, .3, .8)), this.yaw + this.t * 7, 0, 'YXZ'); m.arco = .9; asa = 1; boca = .8; if (R() < dt * 90) g.fx.splash(m.ponto(R(), v3), 2, 2, .09); if (u >= 1) { this.jorro(b, 1.5); this.treme(b, .6); this.oculto = true; m.visible = false; this.poca?.fecha(); this.poca = null; this.ult = 'cardume'; this.cardume(); } }
    // encalhado: rola no ar, bate de lado no chão e se debate no seco
    else if (E === 'tomba') { const u = Math.min(1, this.t / this.o.T); noArco(this.o, u, m.position, v3); this.yaw = lerp(this.w0, this.w0 + Math.atan2(Math.sin(this.w1 - this.w0), Math.cos(this.w1 - this.w0)), u); m.rotation.set(lerp(this.y0, 0, u), this.yaw, u * 6.9, 'YXZ'); m.arco = lerp(1, .3, u); boca = .7; asa = 1; if (u >= 1) { this.vai('encalhado'); this.aberto = true; A.boom(); A.splash(.8); this.treme(m.position, .7); g.world.lawn.stamp(m.position.x, m.position.z, 4.5, .9, 0, 0, 8); g.fx.splash(m.position, 40, 6, .09); this.y0 = m.position.y; } }
    else if (E === 'encalhado') { const D = F === 1 ? 4.8 : 4.2, b = Math.max(0, Math.sin(this.t * 6.2)) ** 3 * (this.t < D - .9 ? 1 : .3); m.position.y = this.y0 + b * .55; m.rotation.set(0, this.yaw, .62 + .22 * Math.sin(this.t * 6.2 + 1), 'YXZ'); m.arco = .3 - b * 1; nado = .75; m.fase += dt * 6; boca = .35 + b * .6; asa = 1; if ((this.t * 6.2 + 4.71) % 6.283 < 6.2 * dt) { A.splash(.45); g.fx.splash(m.ponto(.92, v3), 12, 4, .07); if (R() < .6) A.assobio(RR(1.4, 1.8), .22, .6); } if (this.t > D) { this.aberto = false; this.base = this.lugar(14, 21); this.o = arco(m.position, V(this.base.x, this.base.y - 4, this.base.z), 7, 1.1); this.vai('volta'); A.assobio(1, .5); this.jorro(v3.copy(m.position).setY(this.y0 - 1.5), .4); } }
    else if (E === 'volta') { const u = Math.min(1, this.t / this.o.T); voa(m, this.o, u, L); m.rotation.z = .6 * (1 - u); if (u > .6 && !this.n) { this.n = 1; this.poca = this.agua(this.base); } if (u >= 1) { this.jorro(this.base, 1); this.oculto = true; m.visible = false; this.vai('oculto'); this.t = -.45; this.semBola = 0; this.prox = () => this.surge(this.base); } }
    else if (E === 'morre') { const u = Math.min(1, this.t / 1.9), e = 1 - (1 - u) ** 2.4; m.position.set(this.a0.x, this.a0.y + e * 9, this.a0.z); m.rotation.set(lerp(this.y0, 1.2, ss(u, 0, .5)), this.yaw + e * 5, 0, 'YXZ'); m.arco = .9; asa = 1; boca = .5; m.pele.emissiveIntensity = u * u * 1.1; if (R() < dt * 60) g.fx.bubbles(m.ponto(R(), v3), 2, 2, .2); if (u >= 1) return this.estoura(); }
    const q = 1 - Math.exp(-10 * dt); m.boca += (boca - m.boca) * q; m.asa += (asa - m.asa) * q; m.nado += (nado - m.nado) * q; if (m.visible) m.molda(); this.segue();
  }
  mira(a) {
    const g = this.g, P = g.player, F = this.fase, w = (F === 1 ? .8 : .62) / this.rt, T = F === 1 ? 1.1 : .98, k = w + T * .5; let x = P.pos.x + P.vel.x * k * .55, z = P.pos.z + P.vel.z * k * .55; const d0 = Math.hypot(x - a.x, z - a.z); if (d0 < 7) { const c = d0 < .5 ? R() * 6.28 : Math.atan2(z - a.z, x - a.x); x = a.x + Math.cos(c) * 7; z = a.z + Math.sin(c) * 7; } else if (d0 > 30) { x = a.x + (x - a.x) * 30 / d0; z = a.z + (z - a.z) * 30 / d0; }
    const y = groundAt(x, z, P.pos.y + 1).h, b = V(x, y, z), d = Math.hypot(x - a.x, z - a.z); this.ini = a.clone(); this.o = arco(V(a.x, a.y - 4, a.z), V(x, y - 3.5, z), 7 + d * .16, T); this.poca ||= this.agua(a, 5.2); this.w = w; this.base = b; g.palco.faixa(a, b, 4.2, w + this.o.T * .8); g.marks.add(x, y, z, 4.6, w + this.o.T); g.audio.foe.beep(1.1); this.vai('mira');
  }
  preamar() {
    const g = this.g, P = g.player, a = R() * 6.283, d = V(Math.cos(a), 0, Math.sin(a)), c = V(P.pos.x - d.x * 33, 0, P.pos.z - d.z * 33); this.o = { c, d }; g.palco.faixa(c, V(P.pos.x + d.x * 24, 0, P.pos.z + d.z * 24), 40, 1.45 + 2, true); g.audio.foe.onda(3.6); g.audio.foe.assobio(.8, .9, 1); this.vai('mare');
  }
  // filhotes em fila, cada um numa faixa que passa por onde você está indo; o chefe fecha a série
  cardume() {
    const g = this.g, P = g.player, N = 5; let a = R() * 6.283; this.vai('cardume'); this.w = .5 + N * .5 + .5; g.audio.foe.assobio(1.6, .5); g.audio.foe.assobio(2, .4, .6);
    for (let i = 0; i < N; i++) this.depoisDe(.25 + i * .5, () => { a += 1.1 + R() * .9; const c = Math.cos(a), s = Math.sin(a), k = .55, px = P.pos.x + P.vel.x * k, pz = P.pos.z + P.vel.z * k, h = P.pos.y - chao(px, pz) > 3.5 ? P.pos.y - .5 : null, A = V(px - c * 17, 0, pz - s * 17), B = V(px + c * 17, 0, pz + s * 17); A.y = chao(A.x, A.z); B.y = chao(B.x, B.z); const w = .85; g.palco.faixa(A, B, 2.6, w + .9);
      for (const q of [A, B]) if (heightAt(q.x, q.z) > .3) this.agua(q, 2.4, w + 1.5); g.audio.foe.beep(1.3 + i * .08); this.depoisDe(w, () => { const y = (h ?? chao(px, pz) + 1.1), base = (A.y + B.y) / 2 - 1.6, o = { a: A.clone().setY(A.y - 1.6), b: B.clone().setY(B.y - 1.6), H: Math.max(2.4, y - base), T: 1.3 }; g.enemies.push(new Filhote(g, o, 13 * this.dm, this.wave)); g.audio.foe.assobio(RR(1.7, 2.2), .22, .5); g.audio.foe.splash(.4); }); });
  }
}
