/* A luta do golfinho. Ele vive na água: abre poças de mar no gramado, ou usa o próprio mar perto da praia, e nada de uma para
   outra por baixo da terra. De pé na poça ele ataca com o sonar e com a esfera; debaixo dela, vem aos saltos ou montado numa onda.
   O corpo aguenta bem os tiros. A abertura é a esfera: quem atira nela até acender a manda de volta, e ele cai encalhado no seco.
   Na segunda metade os filhotes saltam junto. Todo ataque avisa antes, mas uma vez só: o que o corpo já mostra não se repete no chão. */
import * as THREE from 'three';
import { Delfim, cristal } from './delfim.js';
import { Onda } from './onda.js'; import { Rastro } from './rastro.js'; import { limpo, spawnPoint } from './enemies.js';
import { danoDe, ritmoDe, vidaChefeDe, vidaDe } from './foes.js';
import { castWorld, chao, groundAt, heightAt, resolve, solidAt } from './world.js';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, RR = (a, b) => a + (b - a) * R();
const v1 = V(), v2 = V(), v3 = V(), MAR = 0x18b4ff, RAIO = 1.7;
export const PERIGO = 0xff9f45, TROPA = 0xb79bff; // cor dos avisos: laranja só para o golfinho, lilás suave para as tropas
const PASSA = { transparent: true, depthWrite: false, side: THREE.DoubleSide };

/* ---------- avisos e ondas: malhas prontas desde o carregamento, moldadas ao chão ---------- */
export class Palco {
  constructor(scene) {
    this.faixas = Array.from({ length: 7 }, () => this.malha(scene, 40, 4, { k: 0, c: 0, f: 1, n: 1, seta: 0, cor: { value: new THREE.Color() } }, `uniform float k,c,f,n,seta; uniform vec3 cor;
      float bicho(vec2 p){ float t=p.y,w=.3*sqrt(max(0.,1.-t*t))*mix(.35,1.,smoothstep(-1.,.25,t))*mix(1.,.45,smoothstep(.62,.8,t)); float d=abs(p.x)-w; d=min(d,max(abs(p.x)-.42*smoothstep(-1.02,-.9,t),abs(t+.93+abs(p.x)*.25)-.07)); return min(d,max(abs(p.x)-.52,abs(t-.3+abs(p.x)*.55)-.075)); }
      void main(){ float x=abs(u.x*2.-1.),y=u.y,b=smoothstep(.1/n,.02/n,abs(x-1.+.1/n)),e=step(y,k),q; if(n<2.){ vec2 p=vec2(u.x*2.-1.,(fract(y*c-k*1.6)*2.-1.)*1.12); q=mix(smoothstep(.04,-.02,bicho(p*vec2(1.15,1.))),smoothstep(.2,.14,abs(p.y+abs(p.x)*.7-.2))*step(abs(p.x),.62),seta); }
        else { float s=fract(y*c+.1*sin(u.x*44.)-k*2.4); q=smoothstep(0.,.1,s)*smoothstep(.34,.2,s)*(.6+.4*sin(u.x*44.+1.57)); }
        gl_FragColor=vec4(mix(cor,vec3(1.,.96,.8),max(b,q)*.62),(b*.85+q*(.55+.35*e)+e*.16+.06)*f*smoothstep(0.,.03,y)*smoothstep(1.,.97,y)); }`));
    this.aneis = Array.from({ length: 8 }, () => this.malha(scene, 112, 4, { f: 1 }, `uniform float f; void main(){ float v=u.y,c=smoothstep(.5,.62,v)*smoothstep(.8,.66,v),h=.5+.5*sin(u.x*6.28318*28.); gl_FragColor=vec4(mix(vec3(.1,.62,1.),vec3(.92,1.,1.),c+h*.18*v),(smoothstep(0.,.55,v)*smoothstep(1.,.75,v)*.62+c*.38)*f); }`));
    this.onda = new Onda(scene); this.rastro = new Rastro(scene);
    this.arco = this.malha(scene, 64, 1, { f: 1 }, `uniform float f; void main(){ float v=u.y; vec3 c=clamp(abs(fract(vec3(.0,.667,.333)+(1.-v)*.78)*6.-3.)-1.,0.,1.); gl_FragColor=vec4(mix(c,vec3(1.),.25),smoothstep(0.,.2,v)*smoothstep(1.,.8,v)*.62*f*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x)); }`);
    this.halo = { m: new THREE.Group(), on: true }; const f = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * .62832 + 1.5708, r = i % 2 ? .19 : .4; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const eg = new THREE.ExtrudeGeometry(f, { depth: .1, bevelSize: .06, bevelThickness: .07, bevelSegments: 5 }).center(), mt = new THREE.MeshPhysicalMaterial({ color: 0xffc21e, emissive: 0xff8a00, emissiveIntensity: .16, roughness: .12, clearcoat: 1, metalness: .25 }); for (let i = 0; i < 5; i++) this.halo.m.add(new THREE.Mesh(eg, mt)); scene.add(this.halo.m);
    const jeito = new THREE.Group(); jeito.add(new Delfim(1, 12, 8), cristal(1)); jeito.scale.setScalar(1e-4); jeito.traverse(o => o.frustumCulled = false); this.halo.m.traverse(o => o.frustumCulled = false); scene.add(jeito); // o golfinho e a esfera também compilam no carregamento
    this.todas = [...this.faixas, ...this.aneis, this.onda, this.arco, this.halo, { m: jeito }]; this.pronto = () => { this.limpa(true); this.pronto = null; }; // desenhadas sem tamanho no carregamento, para compilar antes da luta
  }
  malha(scene, A, B, un, frag) {
    const g = new THREE.BufferGeometry(), n = (A + 1) * (B + 1), uv = new Float32Array(n * 2), ix = []; for (let i = 0, q = 0; i <= A; i++) for (let j = 0; j <= B; j++, q++) { uv[q * 2] = i / A; uv[q * 2 + 1] = j / B; if (i < A && j < B) ix.push(q, q + B + 1, q + 1, q + 1, q + B + 1, q + B + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); const u = {}; for (const k in un) u[k] = typeof un[k] === 'object' ? un[k] : { value: un[k] };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PASSA, uniforms: u, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying vec3 w; ' + frag })); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 4; scene.add(m); return { m, u, A, B, p: g.attributes.position, on: true };
  }
  livre(l) { return l.find(o => !o.on) || l[0]; }
  // faixa de a até b, com a largura L, que enche em d segundos: por onde um corpo vai passar. seta: setas em vez de golfinhos; tropa: a versão discreta, em lilás
  faixa(a, b, L, d, alto = false, seta = 0, tropa = false) {
    const o = this.livre(this.faixas), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; for (let i = 0, q = 0; i <= o.A; i++) for (let j = 0; j <= o.B; j++, q++) { const s = (j / o.B - .5) * L, x = a.x + dx * i / o.A + nx * s, z = a.z + dz * i / o.A + nz * s; o.p.setXYZ(q, x, chao(x, z) + .16, z); const uv = o.m.geometry.attributes.uv; uv.setXY(q, j / o.B, i / o.A); }
    o.m.geometry.attributes.uv.needsUpdate = o.p.needsUpdate = true; o.u.k.value = 0; o.u.c.value = Math.max(2, Math.round(l / (alto ? 6 : 5.4))); o.u.n.value = alto ? 8 : 1; o.u.seta.value = seta; o.u.f.value = alto ? .38 : tropa ? .62 : 1; o.u.cor.value.set(tropa ? TROPA : PERIGO); o.f0 = o.u.f.value; o.t = 0; o.d = d; o.on = o.m.visible = true; return o;
  }
  // anel do sonar: corre pelo chão a partir de c; pula-se por cima
  anel(c, sp, dano, ate = 36) { const o = this.livre(this.aneis); Object.assign(o, { x: c.x, z: c.z, y: c.y, r: 1.2, sp, dano, ate, on: true, bateu: false }); o.m.visible = true; return o; }
  update(dt, g) {
    const P = g.player; for (const o of this.faixas) if (o.on) { o.t += dt; o.u.k.value = Math.min(1, o.t / o.d); if (o.t > o.d) o.u.f.value = o.f0 * (1 - (o.t - o.d) / .3); if (o.t > o.d + .3) o.on = o.m.visible = false; }
    for (const o of this.aneis) if (o.on) {
      const r0 = o.r; o.r += o.sp * dt; if (o.r > o.ate) { o.on = o.m.visible = false; continue; } const f = Math.min(1, (o.ate - o.r) / 7), H = .75 * Math.min(1, o.r / 3); o.u.f.value = f;
      for (let i = 0, q = 0; i <= o.A; i++) { const a = i / o.A * 6.28318, c = Math.cos(a), s = Math.sin(a), h = chao(o.x + c * o.r, o.z + s * o.r); for (let j = 0; j <= o.B; j++, q++) { const v = j / o.B, r = o.r - 1 + v * 1.25; o.p.setXYZ(q, o.x + c * r, h + .06 + [0, .35, .8, 1, .04][j] * H, o.z + s * r); } } o.p.needsUpdate = true;
      const x = P.pos.x - o.x, z = P.pos.z - o.z, d = Math.hypot(x, z) || 1; if (!o.bateu && d > r0 - .45 && d < o.r + .45) { const h = P.pos.y - chao(P.pos.x, P.pos.z); if (h < .7 && h > -2) { o.bateu = true; g.hurt(o.dano, v2.set(x / d, .45, z / d), 9); } }
    }
    if (this.onda.on) this.onda.update(dt, g); this.rastro.update(dt, g.olho);
    const A = this.arco; if (A.on) { A.t += dt; A.u.f.value = Math.min(1, A.t * 2.5) * clamp((A.d - A.t) / .8, 0, 1); if (A.t > A.d) A.on = A.m.visible = false; }
  }
  // estrelas que rodam sobre a cabeça de quem está tonto; k: quanto se veem
  estrelas(c, t, k) { const h = this.halo; h.on = h.m.visible = k > .01; h.m.position.copy(c); h.m.children.forEach((o, i) => { const a = t * 3.4 + i * 1.25664; o.position.set(Math.cos(a) * 1.75, Math.sin(a * 2 + t) * .22, Math.sin(a) * 1.75); o.rotation.set(.2 * Math.sin(t * 3 + i), t * 4 + i, 0); o.scale.setScalar(k * .8 * (.85 + .15 * Math.sin(t * 7 + i * 2))); }); }
  // arco-íris de pé sobre c, atravessado para quem olha de P
  iris(c, P, r, d) { const o = this.arco, a = Math.atan2(P.z - c.z, P.x - c.x) + Math.PI / 2, x = Math.cos(a), z = Math.sin(a); for (let i = 0, q = 0; i <= o.A; i++) { const t = i / o.A * Math.PI; for (let j = 0; j <= o.B; j++, q++) { const k = r * (.8 + .2 * j / o.B); o.p.setXYZ(q, c.x + x * Math.cos(t) * k, c.y - .5 + Math.sin(t) * k, c.z + z * Math.cos(t) * k); } } o.p.needsUpdate = true; o.t = 0; o.d = d; o.on = o.m.visible = true; }
  limpa(tudo) { for (const o of this.todas) o.on = o.m.visible = false; if (tudo) this.rastro.limpa(); }
}

/* ---------- salto: um arco de a até b que passa por cima do que houver no caminho ---------- */
const arco = (a, b, H, T, livra = true) => { if (livra) for (let n = 0; n < 7; n++) { let bate = false; for (let i = 2; i <= 14 && !bate; i++) { const u = i / 16; bate = solidAt(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + 4 * H * u * (1 - u), lerp(a.z, b.z, u), .9); } if (!bate) break; H += 2.2; T += .06; } return { a: a.clone(), b: b.clone(), H, T }; };
const noArco = (o, u, p, q) => { p.lerpVectors(o.a, o.b, u); p.y += 4 * o.H * u * (1 - u); q.subVectors(o.b, o.a); q.y += 4 * o.H * (1 - 2 * u); return q; };
// põe um corpo no arco: o rumo segue a velocidade e a espinha curva junto com a trajetória
const voa = (m, o, u, L) => { noArco(o, u, m.position, v3); const h = Math.hypot(v3.x, v3.z), l = L / Math.max(6, v3.length()) / 2, pt = t => { noArco(o, clamp(t, -.1, 1.1), v1, v2); return Math.atan2(v2.y, Math.hypot(v2.x, v2.z)); }; m.rotation.set(Math.atan2(v3.y, h), Math.atan2(-v3.x, -v3.z), 0, 'YXZ'); m.arco = clamp((pt(u - l) - pt(u + l)) * 1.1, -.4, 1.7); };

export class Corpo { // o que o jogo espera de quem está em g.enemies
  constructor(g, type, T, s, wave) { Object.assign(this, { g, type, T, s, wave, dm: danoDe(wave) * (T.forca || 1), rt: ritmoDe(wave), pos: V(), vel: V(), stun: 0, dead: false, grounded: false, aberto: false, oculto: false, t: 0 }); }
  toca(raio) { const P = this.g.player; for (const h of [.4, 1.2]) if (this.m.toca(v1.copy(P.pos).setY(P.pos.y + h), raio)) return true; return false; }
  segue() { this.pos.copy(this.m.position); this.pos.y = this.oculto ? -60 : this.pos.y - this.s; this.vel.set(0, 0, 0); this.grounded = false; } // empurrões não movem quem está na água
}

/* ---------- filhote: um salto só; estourou, vira água ---------- */
class Filhote extends Corpo {
  constructor(g, o, dano, wave) { super(g, 'filhote', { nome: 'Calf', pts: 60, melee: 0 }, 1, wave); this.hp = this.max = 24 * vidaDe(wave); this.o = o; this.dano = dano; this.lad = RR(-.7, .7); const m = this.m = new Delfim(4.2, 26, 18); m.nado = .45; m.asa = .6; g.scene.add(m); this.rig = { root: m, feet: [], dispose: () => { m.removeFromParent(); m.dispose(); } }; this.update(0); }
  hitTest(p, r) { return this.dead ? null : this.m.toca(p, r); }
  hit(d, p, dir) { if (this.dead) return; this.hp -= d; this.g.stats.hit = 1; this.g.audio.foe.crack(); this.g.fx.splash(p, 5, 2.6, .05, dir); if (this.hp <= 0) { const q = this.m.position; this.g.fx.splash(q, 34, 5, .08); this.g.fx.bubbles(q, 18, 4, .14); this.g.audio.foe.pop(); this.g.audio.foe.assobio(1.9, .3, .6); this.some(); this.g.onKill(this); } }
  die() { this.some(); }
  some() { this.dead = true; this.rig.dispose(); }
  update(dt) {
    this.t += dt; const u = this.t / this.o.T, m = this.m, g = this.g; m.fase += dt * 16; voa(m, this.o, u, 4.2); m.giro = Math.sin(u * 3.14) * this.lad; m.molda(this.t > dt ? dt : 0); g.palco.rastro.risca(this, m.position, 1.3, 1.3); if (this.t === dt) g.fx.splash(v1.copy(m.position).setY(this.o.a.y + 1.6), 12, 4, .07); this.segue();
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
const L = 15, K = L / 10, DE_PE = 1.12, LADO = .85; // comprimento em metros; as alturas abaixo foram acertadas para 10 e crescem com K; inclinação de quem está de pé na poça; rolagem de quem está encalhado
const NO_AR = new Set(['nasce', 'voa', 'volta', 'tomba', 'mare', 'furia', 'morre']); // quando deixa o rastro de arco-íris
export class Golfinho extends Corpo {
  constructor(g, x, z, wave, T) {
    super(g, 'boss', T, 3.3, wave); this.hp = this.max = vidaChefeDe(T, wave); const m = this.m = new Delfim(L); m.visible = false; g.scene.add(m); this.rig = { root: m, feet: [], dispose: () => { this.bola?.some(false); this.poca?.fecha(); this.guia?.removeFromParent(); g.palco.limpa(); m.removeFromParent(); m.dispose(); } };
    Object.assign(this, { t0: R() * 9, fase: 1, yaw: 0, cd: 1, feitos: 0, semBola: 0, ult: '', agenda: [], ja: {}, oculto: true }); this.vai('nasce'); this.segue();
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
    if (this.dead || this.oculto || this.est === 'morre') return; const g = this.g, critico = this.aberto && part === 'head'; d *= this.aberto ? 1.5 : .7; if (critico) d *= g.player.k.cabeca; this.hp -= d; g.stats.hit = this.aberto ? 2 : 1; this.m.pele.emissiveIntensity = this.aberto ? .4 : .16; g.audio.foe.crack(); this.sente(d, p); g.fx.splash(p, this.aberto ? 8 : 4, 2.8, .05, v2.copy(dir).negate()); if (this.aberto) { g.fx.bubbles(p, 2, 2.4, .12); this.dor = Math.min(1, (this.dor || 0) + .35); } if (this.hp <= 0) this.die(dir);
  }
  // reação a um tiro: o corpo cede para longe dele; muito dano em pouco tempo arranca um grito e um recuo (só aparência: não interrompe o ataque)
  sente(d, p) {
    const m = this.m, q = m.corpo.worldToLocal(v3.copy(p)); let s = 0, md = 9; for (let i = 0; i <= 12; i++) { const k = i / 12, e = m.em(k, v1).distanceToSquared(q); if (e < md) { md = e; s = k; } } m.em(s, v1); q.sub(v1); const l = Math.hypot(q.x, q.y) || 1; m.leva(q.x / l, q.y / l, s, clamp(d / 26, .12, 1)); this.soma = (this.soma || 0) + d;
    if (this.soma > this.max * .045 && !(this.grito > 0)) { this.soma = 0; this.grito = 1.5; this.ai = 1; this.g.audio.foe.assobio(RR(1.5, 1.9), .26, .8); }
  }
  die(dir) { // um último salto, devagar; no alto ele vira água e bolhas
    if (this.est === 'morre' || this.dead) return; const g = this.g; this.hp = 0; this.aberto = false; this.bola?.some(); this.bola = null; this.guia?.removeFromParent(); this.guia = null; this.agenda = []; g.palco.limpa(); g.marks.clear(); for (const e of g.enemies) if (e.type === 'filhote') e.die(); else if (e.T.mar) e.parte(); g.queue = g.queue.filter(k => k === 'boss'); /* as tropas vão embora com ele */ this.m.visible = true; const p = this.m.position.clone(); if (this.oculto) p.y = chao(p.x, p.z); this.oculto = true; this.vai('morre'); this.a0 = p; this.y0 = this.m.rotation.x; g.audio.foe.assobio(.6, 1.5, 1.2); g.palco.iris(V(p.x, chao(p.x, p.z), p.z), g.player.pos, 17, 3.4);
  }
  estoura() {
    this.dead = true; const g = this.g, p = this.m.position.clone(); this.poca?.fecha(); for (let i = 0; i <= 12; i++) { this.m.ponto(.05 + i / 12 * .9, v1); g.fx.splash(v1, 16, 6, .1); g.fx.bubbles(v1, 7, 5, .24); } for (let i = 0; i < 30; i++) { v3.set(RR(-1, 1), RR(-1, 1), RR(-1, 1)).normalize(); g.fx.shards.add(v2.copy(p).addScaledVector(v3, 1.6), v3.clone().multiplyScalar(RR(2, 8)), RR(.12, .4)); }
    g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, 10, .8, 1); g.audio.foe.mergulho(1); g.audio.foe.smash(.9); g.audio.foe.chime([523, 784, 1047, 1568]); g.player.cam.shake = Math.max(g.player.cam.shake, .6); this.m.removeFromParent(); this.m.dispose(); this.g.onKill(this);
  }
  semEsfera() { this.bola = null; if (this.est === 'assiste') this.vai('ronda'); this.cd = .4; }
  // a esfera voltou: ele é jogado para fora da água
  encalha(dir) {
    this.bola = null; if (this.dead || this.est === 'morre') return; const g = this.g, m = this.m, p = m.position.clone(); let b = null; const P = g.player.pos, a0 = Math.atan2(P.z - p.z, P.x - p.x);
    let rumo = 0, melhor = 1e9; const cabe = (x, z, y) => { for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4 + a0, c = Math.sin(w), n = Math.cos(w); let q = 0; for (const e of [-6, -4, -2, 2, 4, 6, 8]) { const X = x + c * e, Z = z + n * e, h = groundAt(X, Z, y + 2).h; q += Math.max(0, Math.abs(h - y) - .5) + (h > chao(X, Z) + .4 || h < .3 || solidAt(X, h + 2, Z, 1.7) ? 9 : 0); } if (q < melhor) { melhor = q; rumo = w; b = V(x, y, z); } } }; // o corpo tem 15 m: procura lugar e rumo onde ele caiba inteiro
    for (let i = 0; i < 40 && melhor > 1.5; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .24, d = 8 + (i % 4) * 2, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (heightAt(x, z) > .5 && limpo(x, z, 2)) cabe(x, z, groundAt(x, z, 60).h); } if (!b) { const [x, z] = spawnPoint(P, 8, 26, 2.6); cabe(x, z, groundAt(x, z, 60).h); }
    const alto = m.assenta(b.x, b.z, rumo, LADO, (x, z) => groundAt(x, z, b.y + 2).h);
    this.poca?.fecha(); this.poca = null; this.oculto = false; m.visible = true; g.palco.limpa(); g.aviso?.('Dolphin stranded'); g.score += 150; this.jorro(v3.copy(p).setY(chao(p.x, p.z)), .8); g.audio.foe.assobio(1.5, .45, 1.1); g.audio.foe.boom(); this.treme(p, .7); this.o = arco(p, V(b.x, alto, b.z), 5.5, .95, false); this.y0 = m.rotation.x; this.w0 = this.yaw; this.w1 = rumo; this.vai('tomba');
  }
  mergulha(depois) { this.vai('mergulha'); this.depois = depois; this.p0 = this.m.position.clone(); }
  diz(k, txt) { if (!this.ja[k]) { this.ja[k] = 1; this.g.aviso?.(txt); } } // só na primeira vez
  surge(p = this.lugar()) { this.base = p; this.vai('avisa'); this.poca?.fecha(); this.poca = this.agua(p); this.g.audio.foe.nasce(.55, p.distanceTo(this.g.player.pos)); this.marca = this.g.marks.add(p.x, p.y, p.z, 4.2, .8); }
  escolhe() {
    const l = this.fase === 1 ? { esfera: 2.6, sonar: 2, salta: 2.2, mare: 1.7 } : { esfera: 2.6, sonar: 1.7, salta: 1.8, mare: 1.7, cardume: 2.8 }; if (this.feitos >= 2) { delete l.sonar; } if (this.semBola >= 3) return 'esfera'; delete l[this.ult]; let r = R() * Object.values(l).reduce((a, b) => a + b, 0); for (const k in l) if ((r -= l[k]) < 0) return k; return 'salta';
  }
  ataca() {
    if (this.fase === 1 && this.hp < this.max * .5) return this.furia(); const k = this.escolhe(); this.ult = k; this.semBola = k === 'esfera' ? 0 : this.semBola + 1; const A = this.g.audio.foe;
    if (k === 'sonar') { this.feitos++; this.vai('sonar'); A.estalos(.75); this.diz(k, 'Sonar: jump over the rings'); } else if (k === 'esfera') { this.feitos++; this.vai('esfera'); this.diz(k, 'Shoot the crystal ball until it turns gold'); this.guia = cristal(RAIO); this.guia.scale.setScalar(.01); this.g.scene.add(this.guia); A.assobio(1.2, .8); A.cristal(.75); }
    else { this.feitos = 0; A.assobio(k === 'mare' ? .75 : 1, .5); this.mergulha(k); }
  }
  furia() { this.fase = 2; this.vai('furia'); this.p0 = this.m.position.clone(); const g = this.g; g.audio.foe.assobio(1, .9, 1.3); g.audio.foe.assobio(1.5, .9, .7); g.palco.iris(this.base, g.player.pos, 17, 3.2); this.jorro(this.base, 1); if (this.T.tropas) g.queue.push(...this.T.tropas, 'baiacu', 'medusa'); /* chama reforço */ }
  depoisDe(t, f) { this.agenda.push({ t, f }); }

  update(dt) {
    const g = this.g, P = g.player, m = this.m, A = g.audio.foe, F = this.fase; this.t += dt; m.pele.emissiveIntensity *= Math.exp(-11 * dt); m.fase += dt * (4 + m.nado * 7); m.lado = m.olhar = m.giro = m.apoia = 0; m.solta(); let boca = 0, asa = .5, nado = .22; for (const o of this.agenda) o.t -= dt; const ja = this.agenda.filter(o => o.t <= 0); if (ja.length) { this.agenda = this.agenda.filter(o => o.t > 0); for (const o of ja) o.f(); if (this.dead) return; }
    const dx = P.pos.x - m.position.x, dz = P.pos.z - m.position.z, olha = Math.atan2(-dx, -dz);
    // de pé na poça, voltado para você; h: quanto do corpo está para fora
    const pe = (h = 1, inc = DE_PE, arq = 1.25, vira = 3) => { const e = olha + .62 - this.yaw; this.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-vira * dt)); const b = this.base; const T = this.t0 += dt, a = Math.sin(T * 1.7), c = Math.sin(T * 1.13 + 1); m.position.set(b.x + c * .45, b.y + (-6.5 + 8.4 * h) * K + Math.sin(T * 2.3) * .42, b.z + a * .45); m.rotation.set(inc + a * .06, this.yaw + c * .07, 0, 'YXZ'); m.arco = arq + Math.sin(T * 2.3 + .9) * .16; m.lado = a * .3; m.giro = c * .16; m.olhar = -.5 * Math.min(1, h); if (h > .6 && R() < dt * 16) { const a = R() * 6.283; g.fx.splash(v1.set(b.x + Math.cos(a) * 1.9, b.y + .2, b.z + Math.sin(a) * 1.9), 2, 2, .06); } };
    const E = this.est;
    if (E === 'nasce') { // vem do mar, por trás, passa por cima da sua cabeça e mergulha à sua frente
      if (!this.o) { const b = this.lugar(17, 23), x = P.pos.x - b.x, z = P.pos.z - b.z, l = Math.hypot(x, z) || 1; let r = 30; while (r < 170 && heightAt(P.pos.x + x / l * r, P.pos.z + z / l * r) > -3) r += 2; this.base = b; this.o = arco(V(P.pos.x + x / l * r, -3, P.pos.z + z / l * r), V(b.x, b.y - 4, b.z), 22 + r * .07, 2.3 + r / 75); A.assobio(.8, 1.1, 1.2); A.assobio(1.25, .7, .6); }
      if (this.t > .9) { const u = (this.t - .9) / this.o.T; if (!this.n) { this.n = 1; this.oculto = false; m.visible = true; this.jorro(v3.copy(this.o.a).setY(0), 1.4); A.assobio(1.1, 1.2, 1.2); } if (u > .82 && this.n < 2) { this.n = 2; this.poca = this.agua(this.base); } voa(m, this.o, Math.min(1, u), L); m.giro = ss(u, .22, .72) * 6.28318; nado = .4; asa = 1; if (R() < dt * 70) g.fx.splash(m.ponto(.9, v3), 2, 1.5, .08); if (u >= 1) { this.jorro(this.base, 1.5); this.baque(this.base, 0, 0); this.oculto = true; m.visible = false; this.vai('oculto'); this.t = -.55; this.prox = () => this.surge(this.base); } }
    }
    else if (E === 'oculto') { if (this.t > 0) { const f = this.prox; this.prox = null; f(); } }
    else if (E === 'avisa') { if (R() < dt * 26) g.fx.bubbles(v1.set(this.base.x + RR(-2, 2), this.base.y + .2, this.base.z + RR(-2, 2)), 2, 2, .2); if (this.t > .8) { this.vai('sobe'); this.oculto = false; m.visible = true; this.yaw = Math.atan2(this.base.x - P.pos.x, this.base.z - P.pos.z) + .62; this.jorro(this.base, 1); this.baque(this.base, 4.2, 17); } }
    else if (E === 'sobe') { const u = Math.min(1, this.t / .55), k = 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; pe(k, DE_PE, 1.25, 9); asa = 1; nado = .5; if (u >= 1) { this.vai('ronda'); this.cd = RR(.35, .65) / this.rt; } }
    else if (E === 'ronda') { pe(); boca = Math.max(0, Math.sin(this.t * 9)) * .35; this.cd -= dt; if (this.cd < 0) { if (P.pos.distanceTo(this.base) > 34) this.mergulha('surge'); else this.ataca(); } }
    // sonar: estalidos que aceleram e então os anéis, um depois do outro; na fúria o último vem mais rápido
    else if (E === 'sonar') { const N = F + 2, t = this.t - .75, B = F === 1 ? .72 : .58; pe(1, DE_PE - .12 * Math.sin(this.t * 14) * (t < 0 ? 1 : .4), 1.45); boca = t < 0 ? .25 : clamp(1 - (t % B) / .3, 0, 1); if (t > this.n * B) { const n = this.n++; g.palco.anel(this.base, (n === N - 1 && F > 1 ? 21 : 14.5), 14 * this.dm); A.sonar(1 + n * .12); this.treme(this.base, .25); g.fx.splash(v1.copy(this.base).setY(this.base.y + .4), 14, 6, .08); if (this.n >= N) { this.vai('ronda'); this.cd = .75 / this.rt; } } }
    // esfera: nasce no bico, gira e é arremessada; ele fica assistindo até ela estourar ou voltar
    else if (E === 'esfera') { const u = Math.min(1, this.t / .95); pe(1, DE_PE + .12, .35, 5); asa = 1; const q = m.ponto(0, v3); q.y += RAIO * u * .95; this.guia.position.copy(q); this.guia.scale.setScalar(Math.max(.01, 1 - (1 - u) ** 3)); this.guia.rotation.y += dt * 9; if (u >= 1) { const p = this.guia.position, d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z) || 1, T = clamp(d / 17, .7, 1.3); this.bola = new Esfera(g, this, p, V((P.pos.x - p.x) / T, (P.pos.y + 1 - p.y) / T + 11 * T, (P.pos.z - p.z) / T)); g.enemies.push(this.bola); this.guia.removeFromParent(); this.guia = null; A.cristal(1.2); A.dash(); m.puxa('a0', 1.7, 12, 0); this.vai('assiste'); this.cd = 1.8; } }
    else if (E === 'assiste') { pe(1, DE_PE, 1.2); boca = Math.max(0, Math.sin(this.t * 11)) * .5; asa = .6 + .4 * Math.sin(this.t * 11); this.cd -= dt; if (!this.bola) this.vai('ronda'); else if (this.cd < 0 && !this.bola.volta) { this.cd = F === 1 ? 2.5 : 1.8; g.palco.anel(this.base, 13, 12 * this.dm); A.sonar(.85); } }
    else if (E === 'mergulha') { const u = this.t / .5; pe(1 - u * u * 1.35 + .25 * Math.sin(Math.min(1, u) * 3.14), DE_PE - u * .5, 1.5); if (u >= 1) { this.jorro(this.base, .8); this.oculto = true; m.visible = false; this.poca?.fecha(); this.poca = null; const k = this.depois; if (k === 'salta') { this.pulos = F + 2; this.diz(k, 'Leap: get out of the circle'); this.vai('oculto'); this.t = -.25; this.prox = () => this.mira(this.lugar(15, 20)); } else if (k === 'mare') this.preamar(); else if (k === 'cardume') this.cardume(); else { this.vai('oculto'); this.t = -.4; this.prox = () => this.surge(); } } }
    // salto: a faixa e o círculo mostram de onde vem e onde cai; ele sai da poça, cai em cima e já mira de novo dali
    else if (E === 'mira') { if (this.t > this.w) { this.vai('voa'); this.oculto = false; m.visible = true; this.jorro(this.ini, .7); A.assobio(RR(1, 1.4), .4, .7); this.bateu = false; } }
    else if (E === 'voa') { const u = Math.min(1, this.t / this.o.T); voa(m, this.o, u, L); m.giro = Math.sin(u * 3.14) * this.lad; nado = .4; asa = .9; if (u > .75 && !this.n) { this.n = 1; this.poca?.fecha(); this.poca = this.agua(this.base, 5.2); } if (!this.bateu && u > .12 && u < .9 && this.toca(.35)) { this.bateu = true; v2.subVectors(this.o.b, this.o.a).setY(0).normalize().setY(.4); g.hurt(20 * this.dm, v2, 12); } if (u >= 1) { this.jorro(this.base, 1.1); this.baque(this.base, 4.6, 25); this.oculto = true; m.visible = false; if (--this.pulos > 0) this.mira(this.base); else { this.poca?.fecha(); this.poca = null; this.vai('oculto'); this.t = -.4; this.prox = () => this.surge(); } } }
    // onda: o ronco cresce, a faixa larga mostra o rumo e ele vem montado nela, ao alcance dos tiros
    else if (E === 'mare') { const o = g.palco.onda; if (this.t > 1.45 && !this.n) { this.n = 1; o.solta(this.o.c, this.o.d, 17, 25 * this.dm, 66); this.oculto = false; m.visible = true; } if (this.n) { const D = this.o.d, w = Math.sin(this.t * 1.3), q = o.crista(w * 7, v3), k = o.on ? o.k * o.alt(w * 7) : 0, x = q.x, z = q.z; m.position.set(x, q.y - 3.4 + 5.6 * k + Math.sin(this.t * 4) * .35, z); const vi = Math.cos(this.t * 1.3); m.rotation.set(.12 + Math.cos(this.t * 4) * .14, Math.atan2(-D.x, -D.z) + vi * .5, 0, 'YXZ'); m.giro = vi * .6; m.lado = vi * -.5; m.arco = .3 + .3 * Math.sin(this.t * 4); nado = .5; asa = 1; boca = .4; if (!o.on) { this.oculto = true; m.visible = false; this.jorro(v3.set(x, chao(x, z), z), .6); this.vai('oculto'); this.t = -.25; this.prox = () => this.surge(); } } }
    else if (E === 'cardume') { if (this.n && this.t > this.w) { this.vai('oculto'); this.t = -.35; this.prox = () => this.surge(); } this.n = 1; }
    else if (E === 'furia') { const u = this.t / 1.7, b = this.base, y = Math.sin(clamp(u, 0, 1) * 3.14159); m.position.set(b.x, b.y - 7.5 + (10.4 * (1 - u)) + y * 17, b.z); m.rotation.set(lerp(DE_PE, -1.35, ss(u, .3, .8)), this.yaw + this.t * 7, 0, 'YXZ'); m.arco = .9; asa = 1; boca = .8; if (R() < dt * 90) g.fx.splash(m.ponto(R(), v3), 2, 2, .09); if (u >= 1) { this.jorro(b, 1.5); this.treme(b, .6); this.oculto = true; m.visible = false; this.poca?.fecha(); this.poca = null; this.ult = 'cardume'; this.cardume(); } }
    // encalhado: rola no ar, bate de lado no chão e se debate no seco
    else if (E === 'tomba') { const u = Math.min(1, this.t / this.o.T); noArco(this.o, u, m.position, v3); this.yaw = lerp(this.w0, this.w0 + Math.atan2(Math.sin(this.w1 - this.w0), Math.cos(this.w1 - this.w0)), u); m.rotation.set(lerp(this.y0, 0, ss(u, 0, .9)), this.yaw, 0, 'YXZ'); m.giro = ss(u, 0, .95) * (6.28318 + LADO); m.apoia = ss(u, .72, 1); m.arco = lerp(1.2, -.3, u); m.palpebra = -.15; boca = 1; asa = 1; if (u >= 1) { this.vai('encalhado'); m.desenrola(); m.puxa('am', 1, 15, 0); this.dor = 0; this.solavanco = 0; this.ar = 0; this.aberto = true; A.boom(); A.splash(.8); this.treme(m.position, .7); g.world.lawn.stamp(m.position.x, m.position.z, 4.5, .9, 0, 0, 8); g.fx.splash(m.position, 40, 6, .09); this.y0 = m.position.y; } }
    /* encalhado, em quatro tempos: o impacto o achata; fica tonto, largado em S, ofegante, com os olhos perdidos e a língua de fora; tenta se erguer na peitoral, treme e
       desaba; no fim acorda, sacode a cabeça e fixa os olhos em você, que é o aviso de que a chance acabou */
    else if (E === 'encalhado') {
      const D = F === 1 ? 4.8 : 4.2, t = this.t, T = this.t0 += dt, fim = ss(t, D - .95, D - .7), mole = ss(t, .25, .7) * (1 - fim); this.dor = (this.dor || 0) * Math.exp(-5 * dt); let tent = 0, quer = 0; for (const c of [1.15, 2.55]) { const u = (t - c) / .85; if (u > 0 && u < 1) { tent = ss(u, 0, .7) * (u < .82 ? 1 : 0); quer = 1; if (u > .82 && this.solavanco < c) { this.solavanco = c; m.puxa('am', .55, 15, 0); A.splash(.35); A.boom(); g.fx.splash(m.ponto(.2, v3), 14, 3.5, .07); this.treme(m.position, .3); g.world.lawn.stamp(m.position.x, m.position.z, 4.5, .9, 0, 0, 8); } } }
      const ritmo = 1.9 + .5 * Math.sin(T * 1.3) + quer, a = this.ar; this.ar = (a + dt * ritmo) % 1; if (this.ar < a && t < D - .5) { m.ponto(.176, v3); v3.y += 1.1; g.fx.splash(v3, 5, 2.6, .045, v2.set(0, 1.6, 0)); A.noise(1500, .7, .22, .07, 'bandpass', 700); if (R() < .3) A.assobio(RR(.62, .8), .4, .35); } // sopro curto e irregular pelo respiro
      m.position.y = this.y0; m.rotation.set(0, this.yaw, 0, 'YXZ'); m.apoia = 1; m.sopro = Math.sin(this.ar * 6.283) * (.5 + .5 * mole); m.giro = LADO + .07 * Math.sin(T * 1.7) - tent * .42 - fim * .5 + this.dor * .25 * Math.sin(T * 40); m.esse = mole * (1 - tent * .5) * (.75 + .12 * Math.sin(T * 1.1)); m.lado = .18 * Math.sin(T * .9) * mole;
      m.ergue = tent * 1.25 + mole * (1 - quer) * (.16 + .16 * Math.sin(T * 2.4)) + fim * .9; m.olhar = mole * (.34 + .2 * Math.sin(T * 1.9)) + fim * Math.sin((t - D) * 27) * .38 * (1 - ss(t, D - .5, D - .15)); m.rabo = mole * Math.max(0, Math.sin(T * 5.3) * Math.sin(T * 1.27)) ** 2 * 1.5 + tent * .5 + fim * 1.3; m.treme = tent * 1.1 + .22 * mole * Math.max(0, Math.sin(T * 2.2)) + this.dor;
      m.tonto = mole; m.palpebra = t < .4 ? 1 : fim ? -.1 : mole * .12 + (Math.sin(T * 2.7) > .93 ? .8 : 0) + this.dor * .6; m.bate = mole * (.5 + .5 * Math.sin(T * 6.1)) * (.3 + .3 * Math.sin(T * .8)); nado = .06 + fim * .2; boca = t < .4 ? .25 : .5 * mole + .15 * Math.max(0, -m.sopro) + tent * .25; asa = .55 + tent * .4; if (R() < dt * 5 * mole) g.fx.bubbles(m.ponto(0, v3), 1, .7, .12);
      m.ponto(.13, v3); v3.y += 2.7; g.palco.estrelas(v3, T, ss(t, .3, .6) * (1 - fim)); if (fim > 0 && !this.n) { this.n = 1; A.assobio(1.25, .35, .8); }
      if (this.t > D) { this.aberto = false; g.palco.estrelas(v3, 0, 0); this.base = this.lugar(14, 21); this.o = arco(m.position, V(this.base.x, this.base.y - 4, this.base.z), 7, 1.1); this.vai('volta'); A.assobio(1, .5); this.jorro(v3.copy(m.position).setY(this.y0 - 1.5), .4); } }
    else if (E === 'volta') { const u = Math.min(1, this.t / this.o.T); voa(m, this.o, u, L); m.apoia = 1 - ss(u, 0, .22); m.giro = LADO * (1 - ss(u, 0, .4)); if (u > .6 && !this.n) { this.n = 1; this.poca = this.agua(this.base); } if (u >= 1) { this.jorro(this.base, 1); this.oculto = true; m.visible = false; this.vai('oculto'); this.t = -.45; this.semBola = 0; this.prox = () => this.surge(this.base); } }
    else if (E === 'morre') { const u = Math.min(1, this.t / 1.9), e = 1 - (1 - u) ** 2.4; m.position.set(this.a0.x, this.a0.y + e * 9, this.a0.z); m.rotation.set(lerp(this.y0, 1.2, ss(u, 0, .5)), this.yaw + e * 5, 0, 'YXZ'); m.arco = .9; asa = 1; boca = .5; m.pele.emissiveIntensity = u * u * 1.1; if (R() < dt * 60) g.fx.bubbles(m.ponto(R(), v3), 2, 2, .2); if (u >= 1) return this.estoura(); }
    // rosto: segue você com os olhos e pisca; ri quando acerta; fica bravo na segunda metade; arregala os olhos quando a esfera volta
    this.grito -= dt; this.soma = (this.soma || 0) * Math.exp(-.9 * dt); this.ai = (this.ai || 0) * Math.exp(-3.2 * dt); if (P.hp < this.vida0 - 3 && !this.aberto) { if (!(this.riso > 0)) A.assobio(1.7, .3, .6); this.riso = 1.3; } this.vida0 = P.hp; this.riso -= dt;
    if (E !== 'encalhado' && E !== 'tomba' && E !== 'morre') {
      const T = this.t0, volta = this.bola?.volta, ri = this.riso > 0 ? Math.min(1, this.riso * 3) : 0; m.foco = 1; m.palpebra = (T * .31 % 1 < .035 ? 1 : 0) + this.ai * .5; m.bravo = Math.max(F > 1 ? .85 : 0, E === 'furia' ? 1 : 0, E === 'sonar' || E === 'mira' || E === 'voa' ? .55 : 0) * (1 - ri); m.susto = volta ? 1 : this.ai * .5; m.treme = this.ai * .8;
      if (volta) { boca = 1; asa = .5 + .5 * Math.sin(T * 24); m.arco -= .8; m.treme = .5; m.bravo = 0; } else if (ri && E !== 'esfera' && E !== 'sonar') { boca = .35 + .4 * Math.sin(T * 26); m.palpebra += .32; m.olhar += Math.sin(T * 13) * .16; m.ergue = 0; if (E === 'ronda' || E === 'assiste') { m.position.y += Math.abs(Math.sin(T * 10)) * .5 * ri; asa = .6 + .4 * Math.sin(T * 13); } }
      if (this.ai > .1) { boca = Math.max(boca, this.ai * .9); if (E === 'ronda' || E === 'assiste' || E === 'sonar') m.arco -= this.ai * .7; }
      if (E === 'assiste' && this.bola && !volta) { const p = this.bola.m.position, a = Math.atan2(m.position.x - p.x, m.position.z - p.z) - this.yaw; m.olhar = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.8, .8); } // acompanha a esfera com a cabeça
    } else if (E === 'morre') { m.palpebra = .85; m.tonto = .5; } else if (E === 'tomba') m.susto = 1;
    m.boca = boca; m.asa = asa; m.nado = nado; if (m.visible) m.molda(this.viu ? dt : 0); this.viu = m.visible; // ao reaparecer, a pose começa pronta
    if (m.visible && NO_AR.has(E) && this.est === E) g.palco.rastro.risca(this, m.position, E === 'mare' ? 2.6 : 3.8, E === 'nasce' ? 3 : 2.4);
    this.segue();
  }
  mira(a) {
    const g = this.g, P = g.player, F = this.fase, w = (F === 1 ? .8 : .62) / this.rt, T = F === 1 ? 1.1 : .98, k = w + T * .5; let x = P.pos.x + P.vel.x * k * .55, z = P.pos.z + P.vel.z * k * .55; const d0 = Math.hypot(x - a.x, z - a.z); if (d0 < 7) { const c = d0 < .5 ? R() * 6.28 : Math.atan2(z - a.z, x - a.x); x = a.x + Math.cos(c) * 7; z = a.z + Math.sin(c) * 7; } else if (d0 > 30) { x = a.x + (x - a.x) * 30 / d0; z = a.z + (z - a.z) * 30 / d0; }
    const y = groundAt(x, z, P.pos.y + 1).h, b = V(x, y, z), d = Math.hypot(x - a.x, z - a.z); this.ini = a.clone(); this.o = arco(V(a.x, a.y - 4, a.z), V(x, y - 3.5, z), 7 + d * .16, T); this.poca ||= this.agua(a, 5.2); this.w = w; this.base = b; g.marks.add(x, y, z, 4.6, w + this.o.T); g.audio.foe.beep(1.1); this.lad = RR(-.9, .9); this.vai('mira');
  }
  preamar() {
    const g = this.g, P = g.player, a = R() * 6.283, d = V(Math.cos(a), 0, Math.sin(a)), c = V(P.pos.x - d.x * 33, 0, P.pos.z - d.z * 33); this.o = { c, d }; g.palco.faixa(c, V(P.pos.x + d.x * 24, 0, P.pos.z + d.z * 24), 40, 1.45 + 2, true); this.diz('mare', 'Big wave: jump over it'); g.audio.foe.onda(3.6); g.audio.foe.assobio(.8, .9, 1); this.vai('mare');
  }
  // filhotes em fila, cada um numa faixa que passa por onde você está indo; o chefe fecha a série
  cardume() {
    const g = this.g, P = g.player, N = 5; let a = R() * 6.283; this.vai('cardume'); this.diz('cardume', 'Young dolphins: stay off the lanes'); this.w = .5 + N * .5 + .5; g.audio.foe.assobio(1.6, .5); g.audio.foe.assobio(2, .4, .6);
    for (let i = 0; i < N; i++) this.depoisDe(.25 + i * .5, () => { a += 1.1 + R() * .9; const c = Math.cos(a), s = Math.sin(a), k = .55, px = P.pos.x + P.vel.x * k, pz = P.pos.z + P.vel.z * k, h = P.pos.y - chao(px, pz) > 3.5 ? P.pos.y - .5 : null, A = V(px - c * 17, 0, pz - s * 17), B = V(px + c * 17, 0, pz + s * 17); A.y = chao(A.x, A.z); B.y = chao(B.x, B.z); const w = .85; g.palco.faixa(A, B, 1.5, w, false, 0, true); /* some quando ele pula */
      for (const q of [A, B]) if (heightAt(q.x, q.z) > .3) this.agua(q, 2.4, w + 1.5); g.audio.foe.beep(1.3 + i * .08); this.depoisDe(w, () => { const y = (h ?? chao(px, pz) + 1.1), base = (A.y + B.y) / 2 - 1.6, o = { a: A.clone().setY(A.y - 1.6), b: B.clone().setY(B.y - 1.6), H: Math.max(2.4, y - base), T: 1.3 }; g.enemies.push(new Filhote(g, o, 13 * this.dm, this.wave)); g.audio.foe.assobio(RR(1.7, 2.2), .22, .5); g.audio.foe.splash(.4); }); });
  }
}
