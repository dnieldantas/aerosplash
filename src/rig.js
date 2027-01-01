import * as THREE from 'three';
import { crackMaterial, liquidMaterial, setRest } from './glass.js';
import { SUN, gloss, liveEnv } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const a = V(), b = V(), c = V(), d = V(), e = V(), f = V(), q = new THREE.Quaternion(), qy = new THREE.Quaternion();
const damp = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
export const angDiff = (x, y) => Math.atan2(Math.sin(y - x), Math.cos(y - x));

// Seis peças inteiriças e flutuantes, sem articulações. Origem: base do tronco e das pernas, centro da cabeça e dos braços.
const lathe = (pts, n = 32) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(26).map(p => (p.x = Math.max(0, p.x), p)), n);
const ARM = .56;
const torsoG = lathe([[0, 0], [.27, .005], [.355, .045], [.38, .13], [.36, .28], [.315, .43], [.25, .56], [.14, .65], [0, .68]], 40).scale(1, 1, .82);
const headG = new THREE.SphereGeometry(.275, 36, 26);
const legG = () => lathe([[0, 0], [.13, .003], [.168, .03], [.176, .1], [.168, .24], [.14, .4], [.085, .52], [0, .56]]);
const armG = () => lathe([[0, -ARM / 2], [.09, -.262], [.138, -.19], [.145, -.09], [.13, .06], [.1, .19], [.055, .26], [0, ARM / 2]]);
export const CORPO = { torso: torsoG, cabeca: headG, perna: legG, braco: armG }; // as mesmas formas vestem os bonecos de gente.js
const G = { torso: [torsoG, V(0, .64, 0)], head: [headG, V(0, 1.63, 0)], legL: [legG(), V(-.19, 0, 0)], legR: [legG(), V(.19, 0, 0)], armL: [armG(), V(-.5, .95, 0)], armR: [armG(), V(.5, .95, 0)] };
for (const k in G) setRest(G[k][0], G[k][1]);
// Gel com luz dinâmica: brilho oval na direção do sol, ciano onde a luz atravessa e sai do outro lado,
// reflexo ao vivo do cenário (cubo renderizado em volta do jogador), sombras e clarão dos tiros.
// tom: de que cor ficam o corpo, a luz que o atravessa e o brilho, o tingimento do reflexo e, se preciso, a cor de base. Sem tom, o azul do jogador.
// O céu é azul e pinta tudo o que reflete: com tom, a luz ambiente e o reflexo perdem quase toda a cor antes de receber a do boneco
export function gelMaterial(tom = null) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x0a4cff, roughness: .5, specularIntensity: 0 }), uT = { value: new THREE.Matrix3() }, uR = { value: V() };
  m.tinge = t => { m.color.copy(t[4] !== undefined ? new THREE.Color(t[4]) : new THREE.Color().setRGB(...[0, 1, 2].map(i => Math.min(1, .75 * t[0][i] + .35 * t[1][i])))); uT.value.set(...[0, 1, 2].flatMap(i => [t[2][i], t[1][i], t[0][i]])); uR.value.set(...t[3]); return m; }; if (tom) m.tinge(tom); // tinge: troca a cor sem refazer o material
  m.customProgramCacheKey = () => tom ? 'gel-tom' : 'gel'; // sem isto os dois dividiriam o mesmo programa
  m.onBeforeCompile = s => {
    s.uniforms.liveEnv = liveEnv; s.uniforms.sunDir = { value: SUN }; if (tom) { s.uniforms.tom = uT; s.uniforms.tomR = uR; }
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vWP; uniform samplerCube liveEnv; uniform vec3 sunDir;\n' + (tom ? 'uniform mat3 tom; uniform vec3 tomR;\n' : '') + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 N=inverseTransformDirection(normal,viewMatrix),Vw=normalize(cameraPosition-vWP),H=normalize(sunDir+Vw); float NV=max(dot(N,Vw),0.),NL=dot(N,sunDir),sh=1.;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        sh=receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,.0,3.,vDirectionalShadowCoord[0]):1.;
        sh=mix(1.,sh,smoothstep(-.05,.25,NL)); // o próprio volume não conta como sombra
      #endif
      vec3 inn=refract(-Vw,N,.72); float through=.75*smoothstep(-.25,.95,-NL)+.7*smoothstep(.35,-.85,N.y)+.6*pow(max(dot(inn,sunDir),0.),4.);
      vec3 amb=textureLod(liveEnv,N,5.).rgb; ${tom ? 'amb=vec3(dot(amb,vec3(.3,.5,.2)));' : ''}
      vec3 c=mix(vec3(.02,.27,.95),vec3(.03,.11,.72),smoothstep(-.1,.9,NL)*.7); c=mix(c,vec3(0.,.88,1.),clamp(through,0.,1.)*mix(.55,1.,sh)); c=mix(c,vec3(.62,.97,1.),smoothstep(.95,1.7,through)*.6*mix(.5,1.,sh)); c*=.74+.4*amb; ${tom ? 'c=tom*c;' : ''}
      c+=outgoingLight*.35;
      vec3 rf=reflect(-Vw,N); float F=.05+.95*pow(1.-NV,4.); vec3 rl=textureLod(liveEnv,rf,.6).rgb; ${tom ? 'rl=mix(vec3(dot(rl,vec3(.3,.5,.2))),rl,.18)*tomR;' : ''} c=mix(c,rl,clamp(F*.8+.15,0.,.88));
      c=mix(c,${tom ? 'tom*' : ''}vec3(0.,.05,.55),smoothstep(.42,.2,NV)*smoothstep(.05,.2,NV)*.3); c+=${tom ? 'tomR*.8' : 'vec3(.45,.8,1.)'}*smoothstep(.2,.04,NV)*.35;
      float h=dot(N,H); float oval=smoothstep(.93,.965,h)*mix(.35,.9,smoothstep(.93,1.,h)); c=mix(c,vec3(.95,.98,1.),oval*sh); c+=pow(max(h,0.),900.)*5.*sh;
      outgoingLight=c;
      #include <opaque_fragment>`);
  };
  return m;
}

// contorno: uma casca um pouco maior, vista por dentro, que só aparece em volta da silhueta. O cenário continua podendo escondê-la
export function contorno(rig, cor) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { cor: { value: new THREE.Color(cor) }, larg: { value: .015 }, alfa: { value: 0 } },
    vertexShader: 'uniform float larg; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); p.xyz+=normalize(normalMatrix*normal)*larg; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform vec3 cor; uniform float alfa; void main(){ gl_FragColor=vec4(cor,alfa);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const L = Object.values(rig.parts).map(p => { const c = new THREE.Mesh(p.geometry, m); c.frustumCulled = false; c.visible = false; p.add(c); return c; });
  return { m, mostra(alfa, larg) { m.uniforms.alfa.value = alfa; m.uniforms.larg.value = larg; for (const c of L) c.visible = alfa > .01; } };
}

export function makeBlaster(main = 0xffffff, accent = 0x1ba1e8) {
  const g = new THREE.Group(), w = gloss(main), bl = gloss(accent), o = gloss(0xff9a1f), add = (geo, m, x, y, z) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = true; g.add(k); return k; };
  add(new THREE.CapsuleGeometry(.075, .34, 8, 20).rotateX(Math.PI / 2), w, 0, .04, -.08); add(new THREE.CylinderGeometry(.036, .046, .3, 18).rotateX(Math.PI / 2), bl, 0, .045, -.42);
  add(new THREE.TorusGeometry(.05, .017, 10, 24), o, 0, .045, -.57); add(new THREE.CapsuleGeometry(.035, .1, 6, 12).rotateX(.3), bl, 0, -.08, .05);
  g.orb = add(new THREE.SphereGeometry(.088, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0x2fc8ff, emissive: 0x0a8ad0, emissiveIntensity: .7, roughness: .03, clearcoat: 1, transparent: true, opacity: .8 }), 0, .15, -.03);
  g.traverse(x => x.layers.enable(0)); return g;
}

const q2 = new THREE.Quaternion();
// rastro de água da faca: uma faixa em arco que acende atrás da lâmina e se apaga
let arcoG; function arco(pai) {
  if (!arcoG) { const n = 40, P = [], U = [], I = []; for (let i = 0; i <= n; i++) for (const r of [0, 1]) { const s = i / n, t = 1.25 - 2.5 * s, R = .72 + r * 1.05; P.push(Math.sin(t) * R, t * .4 + r * .16 - .02, -Math.cos(t) * R); U.push(s, r); } for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); arcoG = new THREE.BufferGeometry(); arcoG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); arcoG.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); arcoG.setIndex(I); }
  const m = new THREE.Mesh(arcoG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform float a,k; void main(){ float d=a-u.x; if(d<0.)discard; float c=exp(-d*3.4),b=smoothstep(0.,.55,u.y)*(1.-smoothstep(.9,1.,u.y)),f=.65+.35*sin(u.y*34.+u.x*5.); vec3 o=mix(vec3(.12,.72,1.),vec3(.92,1.,1.),smoothstep(.55,.95,u.y)*.8+c*.25); gl_FragColor=vec4(o,c*b*f*k*.95);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; pai.add(m); return m;
}
/* Corpo sem animação pronta. Cada pé fica plantado num ponto do mundo e decide quando e para onde dar o próximo
   passo; cada peça flutuante é uma mola com inércia própria; o corpo se alinha à superfície e à aceleração. */
class Spring { // deslocamento de uma peça em relação à pose, empurrado pela mudança de velocidade do corpo
  constructor(k, c, gain) { this.k = k; this.c = c; this.g = gain; this.o = V(); this.v = V(); this.w = 0; this.wv = 0; }
  kick(x, y, z) { this.v.x -= x * this.g; this.v.y -= y * this.g * .7; this.v.z -= z * this.g; this.wv += y * this.g * 2.2 - Math.hypot(x, z) * this.g * .5; }
  step(dt) { const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let i = 0; i < n; i++) { this.v.addScaledVector(this.o, -this.k * h).multiplyScalar(1 - this.c * h); this.o.addScaledVector(this.v, h); this.wv += (-this.w * this.k * 1.4 - this.wv * this.c * .7) * h; this.w += this.wv * h; } this.o.clampLength(0, .2); this.w = THREE.MathUtils.clamp(this.w, -.22, .22); }
  squash(m, base = 1) { const s = base * (1 + this.w); m.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); }
}
export class Rig {
  constructor(scene, o) {
    this.root = new THREE.Group(); this.root.scale.setScalar(o.scale || 1); this.scale = o.scale || 1; scene.add(this.root); this.parts = {}; this.glass = !!o.glass;
    if (o.glass) { this.gm = crackMaterial(o.glass, 7); this.lm = liquidMaterial(o.liquid); this.liq = []; }
    for (const k in G) {
      const m = new THREE.Mesh(G[k][0], o.glass ? this.gm : o.mat(k, G[k][0])); m.userData.rest = G[k][1]; m.castShadow = true; m.receiveShadow = !o.glass; m.frustumCulled = false; this.parts[k] = m; this.root.add(m);
      if (o.glass) { m.renderOrder = 2; { const l = new THREE.Mesh(G[k][0], this.lm); l.scale.set(.87, .94, .87); if (/torso|leg/.test(k)) l.position.y = .02; l.renderOrder = 1; l.frustumCulled = false; m.add(l); } }
    }
    this.gun = o.gun; if (o.gun) this.root.add(o.gun); this.swap = 0; this.hold = 0;
    this.phase = Math.random() * 6; this.hip = this.tor = o.yaw || 0; this.lean = V(); this.pv = V(); this.air = 0; this.slide = 0; this.surf = 0; this.crouch = 0; this.hs = 1; this.kick = 0; this.squash = 0; this.sv = 0; this.fL = V(-.12, 0, 0); this.fR = V(.12, 0, 0); this.step = 0; this.aim = V(0, 0, -1); this.muzzle = V(); this.walk = 0; this.wall = 0; this.wn = V(); this.punch = 0; this.sway = V();
    this.sp = { torso: new Spring(210, 15, .018), head: new Spring(120, 9, .03), armL: new Spring(85, 7, .042), armR: new Spring(150, 12, .02), legL: new Spring(260, 20, .012), legR: new Spring(260, 20, .012) };
    this.nrm = V(0, 1, 0); this.feet = [-1, 1].map(side => ({ side, x: 0, z: 0, fx: 0, fz: 0, t: 1, dur: .2, h: 0, init: false })); this.pvy = 0; this.pyaw = o.yaw || 0; this.turn = 0;
  }
  // na prancha o corpo fica de lado, pés no eixo dela. À frente vai o pé da mão da arma; se a mira ficar às costas, ele troca de base
  stance(dt, s) {
    const B = s.board, k = B ? B.k : 0; this.bd = k; if (k < .01) { this.st = 0; return; } const quer = Math.sign(s.hand || 1), face = L => Math.cos(angDiff(B.yaw + L * Math.PI / 2, s.yaw)); if (!this.st) this.lado = this.st = quer;
    if (face(this.lado) < -.3) this.lado = -this.lado; else if (this.lado !== quer && face(quer) > -.05) this.lado = quer; this.st = damp(this.st, this.lado, 9, dt) || 1e-3; this.bh = B.yaw + this.st * Math.PI / 2;
  }
  // golpe de perto (faca e escudo), de d segundos; a faca alterna o lado
  golpeia(d) { this.corte = { t: 0, d, lado: this.vira = -(this.vira || -1) }; }
  setGun(g) { this.gun?.removeFromParent(); this.corte = null; if (this.arco) this.arco.visible = false; this.gun = g; this.root.add(g); this.swap = 1; }
  land(k) { this.sv -= k; this.fv = (this.fv || 0) + (k > 0 ? k * 2.6 : k * .9); }
  update(dt, s) { // s: pos, vel, yaw, pitch, grounded, slide, surf, hand (1 direita, -1 esquerda), board (prancha: k, yaw, roll, pitch, y), groundY(x,z)
    const P = this.parts, sc = this.scale, vx = s.vel.x / sc, vz = s.vel.z / sc, sp = Math.hypot(vx, vz);
    this.root.position.copy(s.pos); this.air = damp(this.air, s.grounded ? 0 : 1, 12, dt); this.slide = damp(this.slide, s.slide ? 1 : 0, 11, dt); this.surf = damp(this.surf, s.surf ? 1 : 0, 8, dt); this.hs = damp(this.hs, s.hand || 1, 11, dt); this.walk = damp(this.walk, Math.min(sp / 3, 1), 12, dt);
    this.wall = damp(this.wall, s.wall ? 1 : 0, 12, dt); if (s.wall) this.wn.set(s.wall.nx, 0, s.wall.nz);
    // inércia: toda mudança de velocidade (arrancar, frear, virar, pousar) sacode as peças
    const vy = s.vel.y / sc, K = V(vx - this.pv.x, THREE.MathUtils.clamp(vy - this.pvy, -14, 14), vz - this.pv.z).clampLength(0, 16); this.pvy = vy; for (const k in this.sp) { this.sp[k].kick(K.x, K.y, K.z); this.sp[k].step(dt); }
    this.stance(dt, s); const bd = this.bd, bank = bd * (s.board?.roll || 0);
    const dyaw = angDiff(this.pyaw, s.yaw); this.pyaw = s.yaw; this.turn = damp(this.turn, THREE.MathUtils.clamp(dyaw / Math.max(dt, .004), -8, 8), 10, dt);
    this.nrm.lerp(s.normal && s.grounded ? s.normal : UP, 1 - Math.exp(-10 * dt)).normalize(); const nr = this.nrm;
    // aceleração -> inclinação do corpo
    c.set((vx - this.pv.x) / Math.max(dt, .004), 0, (vz - this.pv.z) / Math.max(dt, .004)).clampLength(0, 60).multiplyScalar(1 - this.wall); this.pv.set(vx, 0, vz);
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), rx = cy, rz = -sy, fx = -sy, fz = -cy;
    this.lean.x = damp(this.lean.x, c.x * .015 + vx * .042, 8, dt); this.lean.z = damp(this.lean.z, c.z * .015 + vz * .042, 8, dt);
    // mola vertical (pouso, passo)
    this.sv += (-this.squash * 260 - this.sv * 20) * dt; this.squash = THREE.MathUtils.clamp(this.squash + this.sv * dt, -.4, .2);
    // dobra do tronco: pousar joga o corpo para a frente e ele se recompõe; saltar estica
    this.fv = (this.fv || 0) + (-(this.fold || 0) * 120 - (this.fv || 0) * 13) * dt; this.fold = THREE.MathUtils.clamp((this.fold || 0) + this.fv * dt, -.3, .85); this.dsh = damp(this.dsh || 0, s.dash ? 1 : 0, s.dash ? 32 : 7, dt);
    // quadril acompanha a direção real; andando para trás ele vira pelo outro lado
    let want = s.yaw; if (sp > .6) { let r = angDiff(s.yaw, Math.atan2(-vx, -vz)); if (Math.abs(r) > 1.85) r = angDiff(0, r + Math.PI); want = s.yaw + r * .72; } if (bd > .3) want = this.bh;
    this.hip += angDiff(this.hip, want) * (1 - Math.exp(-11 * dt)); this.tor += angDiff(this.tor, bd > .3 ? this.bh + THREE.MathUtils.clamp(angDiff(this.bh, s.yaw), -1.6, 1.6) * .5 : s.yaw + angDiff(s.yaw, this.hip) * .18) * (1 - Math.exp(-20 * dt));
    const giro = this.golpe(dt); this.tor += giro; /* o tronco acompanha a faca; desfeito no fim */
    const dx = sp > .1 ? vx / sp : 0, dz = sp > .1 ? vz / sp : 0, hc = Math.cos(this.hip), hs = Math.sin(this.hip), t = this.time = (this.time || 0) + dt, free0 = Math.max(this.air, this.slide, this.surf, bd), ground = 1 - this.air;
    // passos: o pé fica preso ao mundo e pisa à frente do movimento, em qualquer direção. Andando, um relógio só dita a vez de cada pé, com meio ciclo entre eles; sem ele as pernas se juntam e o corpo galopa
    const reach = Math.min(.1 + sp * .062, .68), dur = THREE.MathUtils.clamp(.3 - sp * .015, .145, .3); let up2 = 0, shift = 0;
    const anda = sp > .5 && free0 <= .6, meio = (1.9 * reach / Math.max(sp, .5) + dur) / 2; let pisa = -1; // meio: segundos entre um pé e o outro
    if (anda) {
      if (!this.anda) { const i = this.feet.findIndex(F => F.t < 1); this.vez = 1 - (i < 0 ? this.ult || 0 : i); this.falta = i < 0 ? 0 : Math.max(0, 1 - this.feet[i].t * this.feet[i].dur / meio); }
      const F = this.feet[this.vez], o = this.feet[1 - this.vez]; this.falta -= dt / meio * (1 + THREE.MathUtils.clamp((F.d || 0) / reach - 1.15, 0, 1.6)); // pé esticado, como ao inverter a direção, apressa o ritmo dos dois
      if (this.falta <= 0 && F.t >= 1 && o.t > .5) { pisa = this.vez; this.vez = 1 - this.vez; this.falta = Math.max(.6, 1 + this.falta); }
    } else if (free0 <= .6 && this.feet.every(F => F.t >= 1)) { const [E, D] = this.feet, i = (D.d || 0) > (E.d || 0) ? 1 : 0; if (this.feet[i].d > .11) pisa = i; } // parado: ajeita um pé de cada vez
    this.anda = anda;
    for (const F of this.feet) {
      const hx = s.pos.x + (hc * .19 * F.side - this.wn.x * this.wall * .2) * sc, hz = s.pos.z + (-hs * .19 * F.side - this.wn.z * this.wall * .2) * sc;
      if (!F.init || free0 > .6 || Math.hypot(F.x - hx, F.z - hz) > 2.4 * sc) { F.x = F.fx = hx; F.z = F.fz = hz; F.t = 1; F.d = 0; F.init = true; }
      if (F.t >= 1) { const ex = (F.x - hx) / sc, ez = (F.z - hz) / sc, d = Math.hypot(ex, ez); if (F === this.feet[pisa]) { this.ult = pisa; F.fx = F.x; F.fz = F.z; F.t = 0; F.dur = dur; } F.d = d; }
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / F.dur); const lead = sp > .3 ? reach + sp * (1 - F.t) * F.dur : 0, gx = hx + dx * lead * sc, gz = hz + dz * lead * sc, e = F.t * F.t * (3 - 2 * F.t); F.x = F.fx + (gx - F.fx) * e; F.z = F.fz + (gz - F.fz) * e; F.d = 0; if (F.t >= 1 && free0 < .4) { if (sp > 1.5) s.onStep?.(); this.sv -= .12 + sp * .03; } }
      F.h = Math.sin(F.t * Math.PI) * (F.t < 1 ? .09 + Math.min(sp, 12) * .033 : 0); up2 += F.h; shift -= F.side * (F.h > 0 ? 1 : 0);
    }
    this.shift = damp(this.shift || 0, shift, 14, dt); const gait = this.walk * (1 - free0), climb = -(nr.x * dx + nr.z * dz);
    const bob = up2 * .32 * (1 - free0);
    const hipY = .64 + bob + this.squash - this.slide * .34 - this.surf * .08 - bd * .07 - Math.abs(bank) * .22 + bd * ((s.board?.y || 0) - (s.board?.ar || 0) * .2) - Math.min(sp, 14) * .007 * ground * (1 - bd * .75) - Math.abs(climb) * .12 + Math.sin(t * 2.1) * .012;
    const T = c.set(this.lean.x, 0, this.lean.z).multiplyScalar(1 - .5 * this.slide); if (sp > .1) { T.x -= vx / sp * .55 * this.slide; T.z -= vz / sp * .55 * this.slide; } T.x += this.wn.x * this.wall * .85 + dx * this.dsh * .7 + fx * this.fold; T.z += this.wn.z * this.wall * .85 + dz * this.dsh * .7 + fz * this.fold;
    T.x += nr.x * .55 + dx * climb * .5 + rx * this.shift * .035 * ground; T.z += nr.z * .55 + dz * climb * .5 + rz * this.shift * .035 * ground; T.x += rx * this.turn * sp * -.004 * (1 - bd); T.z += rz * this.turn * sp * -.004 * (1 - bd);
    if (bd > .01) { const by = s.board.yaw, m = 1 - bd * .82; T.x = T.x * m - Math.cos(by) * bank * .95 - hs * .16 * bd; T.z = T.z * m + Math.sin(by) * bank * .95 - hc * .16 * bd; } // tronco ereto, peito um pouco à frente; na curva o corpo todo deita para dentro
    const tl = Math.min(T.length(), 1.2); if (tl > 1e-4) q.setFromAxisAngle(a.set(T.z, 0, -T.x).normalize(), tl); else q.identity();
    const pel = this.pel ||= V(), ch = this.ch ||= V(); pel.set(-T.x * .22 + hc * this.shift * .03 * ground, hipY, -T.z * .22 - hs * this.shift * .03 * ground).addScaledVector(this.wn, this.wall * .14).add(this.sp.torso.o);
    P.torso.position.copy(pel); P.torso.quaternion.copy(q).multiply(qy.setFromAxisAngle(UP, this.tor + (this.feet[1].x - this.feet[0].x) * 0 + this.shift * .09 * gait)); this.sp.torso.squash(P.torso, 1 + this.squash * .4 + THREE.MathUtils.clamp(vy * .006, -.08, .08));
    ch.set(0, .48, 0).applyQuaternion(q).add(pel);
    // cabeça estabilizada olhando para a mira
    P.head.position.set(-this.lean.x * .12, .985 - this.squash * .3 + Math.sin(t * 2.1 - .8) * .012, -this.lean.z * .12).applyQuaternion(q).add(pel).add(this.sp.head.o); this.sp.head.squash(P.head); P.head.quaternion.identity().slerp(q, .35).multiply(qy.setFromAxisAngle(UP, s.yaw)).multiply(qy.setFromAxisAngle(a.set(1, 0, 0), s.pitch * .6));
    // pernas: peças rígidas que flutuam entre o pé (na passada) e o quadril
    for (const side of [-1, 1]) {
      const F = this.feet[side < 0 ? 0 : 1], tgt = side < 0 ? this.fL : this.fR, name = side < 0 ? 'legL' : 'legR', leg = P[name], sw = 1 - free0, w = .19 + .12 * this.surf * (1 - bd) + .19 * bd;
      let tx = (F.x - s.pos.x) / sc * sw + hc * w * side * free0, tz = (F.z - s.pos.z) / sc * sw - hs * w * side * free0, ty = F.h * sw;
      if (ground > .3) ty += (s.groundY ? THREE.MathUtils.clamp((s.groundY(s.pos.x + tx * sc, s.pos.z + tz * sc) - s.pos.y) / sc, -.45, .5) : 0) * ground * (1 - Math.max(this.surf, bd)); if (bd > .01) ty += bd * (.1 + s.board.y + Math.sin(s.board.pitch) * side * this.st * w);
      const up = THREE.MathUtils.clamp(s.vel.y / sc * .018, -.2, .2);
      const solto = this.air * (1 - bd); tx += solto * (-vx * .02 + fx * side * .13); tz += solto * (-vz * .02 + fz * side * .13); ty += solto * (.02 + side * .09 - up * .4 + Math.max(0, up) * .9 * (side > 0 ? 1.5 : .5)); // sobe encolhendo um joelho, desce esticando; na prancha, os pés não saem dela
      tx -= dx * this.dsh * .6; tz -= dz * this.dsh * .6; ty += this.dsh * (.34 + side * .08);
      tx += this.slide * dx * (.55 + side * .1); tz += this.slide * dz * (.55 + side * .1); ty += this.slide * (.08 + (side > 0 ? .08 : 0));
      tx += this.surf * (1 - bd) * (hs * -side * .16); tz += this.surf * (1 - bd) * (hc * -side * .16);
      // na parede os pés pisam na superfície e o corpo pende para fora
      tx += this.wn.x * this.wall * F.h * .8; tz += this.wn.z * this.wall * F.h * .8; ty += this.wall * (.26 + side * .05);
      const k = 1 - Math.exp(-(free0 < .5 ? 60 : 15) * dt); tgt.x += (tx - tgt.x) * k; tgt.y += (ty - tgt.y) * k; tgt.z += (tz - tgt.z) * k;
      b.set(hc * .17 * side, .1, -hs * .17 * side).add(pel).sub(tgt); const far = Math.max(0, b.length() - .62); b.normalize();
      // perna solta o chão aos poucos quando fica para trás, e a sola acompanha o terreno
      leg.position.copy(tgt).addScaledVector(b, far * .45).addScaledVector(this.sp[name].o, F.t < 1 || free0 > .4 ? 1 : 0); this.sp[name].squash(leg, 1 + Math.min(far * .25, .14) + F.h * .25);
      b.lerp(nr, F.t >= 1 ? .3 : 0).addScaledVector(a.set(dx, 0, dz), F.h * (F.t < .5 ? 1.7 : -.9)).normalize(); leg.quaternion.setFromUnitVectors(UP, b).multiply(qy.setFromAxisAngle(UP, this.hip));
    }
    // braços
    this.kick = damp(this.kick, 0, 16, dt); this.punch = damp(this.punch, 0, 7, dt); const tc = Math.cos(this.tor), ts = Math.sin(this.tor), cp = Math.cos(s.pitch); this.aim.set(-sy * cp, Math.sin(s.pitch), -cy * cp);
    const sh = side => V(tc * .4 * side, .02, -ts * .4 * side).applyQuaternion(q).add(ch);
    // braço solto: aberto para fora, balança no sentido do movimento e abre no ar
    const free = side => { const S = sh(side), of = this.feet[side < 0 ? 1 : 0], sg = THREE.MathUtils.clamp(((of.x - s.pos.x) * dx + (of.z - s.pos.z) * dz) / sc, -.6, .6) * .72 * gait, O = this.sp[side < 0 ? 'armL' : 'armR'].o, out = .24 + (this.folga || 0) + this.air * .24 + this.surf * .2 + bd * .1 + Math.sin(t * 1.9 + side) * .015, pu = side > 0 ? this.punch : this.punch * .3;
      const H = V(S.x + tc * out * side + dx * sg + fx * pu * .6 - vx * .03, S.y - .5 + bd * (.3 + Math.abs(bank) * .5 + Math.sin(t * 2.3 + side) * .03) + Math.abs(sg) * .25 + this.air * .3 + pu * .5 + Math.min(sp, 14) * .012, S.z - ts * out * side + dz * sg + fz * pu * .6 - vz * .03); this.sA = (this.sA || {}); const f1 = this.sA[side] ||= H.clone().sub(S); f1.lerp(e.subVectors(H, S), 1 - Math.exp(-15 * dt)); H.copy(S).add(f1).addScaledVector(O, 2.4); S.addScaledVector(O, .7); this.arm(side, S, H, pu * .35); this.sp[side < 0 ? 'armL' : 'armR'].squash(this.parts[side < 0 ? 'armL' : 'armR']); };
    if (this.gun) {
      this.sway.x = damp(this.sway.x, vx * -.006, 8, dt); this.sway.y = damp(this.sway.y, -s.vel.y * .004, 8, dt); this.sway.z = damp(this.sway.z, vz * -.006, 8, dt);
      const g = this.gun; g.position.copy(ch).addScaledVector(this.aim, .64 - this.kick * .14); const H = this.hs, mid = 1 - H * H; g.position.x += rx * .4 * H + this.sway.x; g.position.y += .02 + this.sway.y + up2 * .1 * gait; g.position.z += rz * .4 * H + this.sway.z; g.position.addScaledVector(this.aim, mid * .1).addScaledVector(this.sp.armR.o, (1 + H) / 2).addScaledVector(this.sp.armL.o, (1 - H) / 2); this.swap = damp(this.swap, 0, 9, dt); const desce = this.swap * .42 + (s.baixa || 0) * .4; g.position.y -= desce; /* baixa: a arma desce para recarregar */
      g.quaternion.setFromEuler(new THREE.Euler(s.pitch * (1 - (s.baixa || 0) * .7) + this.kick * .12 - this.swap * 1.1 - (s.baixa || 0) * .75, s.yaw, mid * -.35 * Math.sign(s.hand || 1) - (vx * rx + vz * rz) * .012, 'YXZ')); if (!g.muzzle) g.scale.setScalar(1.2);
      if (g.modo) this.postura(g, s, ch, rx, rz, H, desce);
      const hr = V(g.modo === 'escudo' ? .16 * Math.sign(s.hand || 1) : 0, -.05, g.modo === 'escudo' ? .08 : .1).applyQuaternion(g.quaternion).add(g.position); if (g.modo === 'escudo') g.fore.set(-.16 * Math.sign(s.hand || 1), 0, .08); (g.muzzle ? this.muzzle.copy(g.muzzle).multiply(g.scale) : this.muzzle.set(0, .05, -.72)).applyQuaternion(g.quaternion).add(g.position).multiplyScalar(sc).add(s.pos);
      // a mão da arma segura o punho; na troca, as duas ficam nele por um instante. A outra vai à frente da arma ao mirar, atirar ou andar devagar; correndo, ela se solta
      this.hold = g.fore ? damp(this.hold, g.modo || (s.ready || sp < 3) && bd < .3 && this.slide < .5 && !s.dash && !s.wall ? 1 : 0, 10, dt) : 0; const fore = this.hold > .01 && V(0, 0, 0).copy(g.fore).multiply(g.scale).add(a.set(0, -.05, 0)).applyQuaternion(g.quaternion).add(g.position);
      const grab = (side, to, k) => { const m = side < 0 ? P.armL : P.armR, p0 = m.position.clone(), q0 = m.quaternion.clone(); this.arm(side, sh(side), to, 1); if (k < 1) { m.position.lerpVectors(p0, m.position.clone(), k); m.quaternion.copy(q0.slerp(m.quaternion.clone(), k)); } };
      for (const side of [1, -1]) { const w = THREE.MathUtils.smoothstep(H * side, -.7, .1); free(side); if (fore && w < 1) grab(side, fore, this.hold); if (w > 0) grab(side, hr, w); }
    } else { free(1); free(-1); this.muzzle.copy(ch).multiplyScalar(sc).add(s.pos); }
    if (this.gun && this.gun2) { // segunda arma: espelha a primeira na outra mão
      const g = this.gun2, H = -(this.hs ?? 1), side = H < 0 ? -1 : 1, O = this.sp[side < 0 ? 'armL' : 'armR']; g.position.copy(ch).addScaledVector(this.aim, .64 - this.kick * .14).add(this.sway).add(O.o); g.position.x += rx * .4 * H; g.position.z += rz * .4 * H; g.position.y += .02 + up2 * .1 * gait - this.swap * .42 - (s.baixa || 0) * .4; g.quaternion.copy(this.gun.quaternion); if (!g.muzzle) g.scale.setScalar(1.2);
      const m = this.muzzle2 ||= V(); (g.muzzle ? m.copy(g.muzzle).multiply(g.scale) : m.set(0, .05, -.72)).applyQuaternion(g.quaternion).add(g.position).multiplyScalar(sc).add(s.pos); this.arm(side, sh(side), V(0, -.05, .1).applyQuaternion(g.quaternion).add(g.position), 1); O.squash(P[side < 0 ? 'armL' : 'armR']);
    }
    this.tor -= giro; if (this.visual) this.mexe?.(this, dt, { t, sp, ar: this.air, dx: this.lean.x * rx + this.lean.z * rz, dz: this.lean.x * fx + this.lean.z * fz }); // acessórios que se movem sozinhos
    if (this.glass) { this.gm.uniforms.flash.value *= Math.exp(-dt * 13); this.lm.uniforms.c0.value.set(s.pos.x, s.pos.z); this.lm.uniforms.slosh.value.set(-this.lean.x * 1.1, -this.lean.z * 1.1); }
  }
  // anda o golpe e devolve quanto o tronco gira. th: ângulo da mão em volta do corpo, de fora (+) para dentro (-); k: quanto a pose de golpe vale
  golpe(dt) {
    const C = this.corte; this.recuo = damp(this.recuo || 0, 0, 10, dt); if (!C) return 0; C.t += dt; const p = C.t / C.d; if (p >= 1) { this.corte = null; if (this.arco) this.arco.visible = false; return 0; }
    const e = x => x * x * (3 - 2 * x); C.p = p; C.k = Math.min(1, p / .1, (1 - p) / .3); C.th = (p < .16 ? 1.25 * e(p / .16) : p < .5 ? 1.25 - 2.5 * e((p - .16) / .34) : -1.25) * C.lado; C.bate = p < .26 ? e(p / .26) : 1 - e((p - .26) / .74); return this.gun?.modo === 'faca' ? -C.th * (this.hs < 0 ? -1 : 1) * .5 * C.k : 0;
  }
  // jeitos próprios de segurar: lançador no ombro, faca na mão e escudo diante do corpo
  postura(g, s, ch, rx, rz, H, desce) {
    const C = this.corte, lado = H < 0 ? -1 : 1, E = (x, y, z) => new THREE.Euler(x, y, z, 'YXZ');
    if (g.modo === 'ombro') { g.position.y += .13; g.position.addScaledVector(this.aim, -.16); }
    else if (g.modo === 'escudo') {
      const f = .5 + (C ? C.bate * .5 : 0) - (this.recuo || 0) * .16; g.position.copy(ch).add(this.sway); g.position.x += -Math.sin(s.yaw) * f + rx * .05 * H; g.position.z += -Math.cos(s.yaw) * f + rz * .05 * H; g.position.y += .06 - desce * .7; g.quaternion.setFromEuler(E(s.pitch * .3 - (C ? C.bate * .22 : 0) + (this.recuo || 0) * .12, s.yaw, 0));
    } else {
      g.position.addScaledVector(this.aim, -.16); g.position.y -= .14; g.quaternion.multiply(q2.setFromEuler(E(.55, lado * .25, lado * -.2))); const A = this.arco ||= arco(this.root); A.visible = !!C && C.p > .16 && C.p < .8; if (!C) return;
      const f = -C.th * lado, y = s.yaw + f, cp = Math.cos(s.pitch), alt = C.th * C.lado * .4; b.set(-Math.sin(y) * cp, Math.sin(s.pitch), -Math.cos(y) * cp).multiplyScalar(.74).add(ch); b.y += alt - .02; g.position.lerp(b, C.k); g.quaternion.slerp(q2.setFromEuler(E(s.pitch, s.yaw + f * 1.2, -1.35 * C.lado * lado)), C.k);
      A.position.copy(ch); A.quaternion.setFromEuler(E(s.pitch, s.yaw, 0)); A.scale.set(C.lado * lado, 1, 1); const u = A.material.uniforms; u.a.value = THREE.MathUtils.clamp((1.25 - C.th * C.lado) / 2.5, 0, 1); u.k.value = 1 - THREE.MathUtils.smoothstep(C.p, .5, .8);
    }
  }
  arm(side, S, H, stick) { // stick=1: a ponta gruda em H; 0: o topo flutua junto do ombro
    const m = this.parts[side < 0 ? 'armL' : 'armR']; a.subVectors(S, H).normalize(); m.quaternion.setFromUnitVectors(UP, a);
    d.copy(S).addScaledVector(a, -ARM / 2 - .03); e.copy(H).addScaledVector(a, ARM / 2); m.position.lerpVectors(d, e, stick);
  }
  setLevel(k) { this.lm.uniforms.level.value = this.root.position.y + (.02 + k * 1.86) * this.scale; }
  dispose() { this.arco?.material.dispose(); this.root.removeFromParent(); this.gm?.dispose(); this.lm?.dispose(); }
}
