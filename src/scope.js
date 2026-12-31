/* Luneta física: a ocular é um objeto 3D diante da câmera, presa ao modelo da própria arma, que aparece embaixo dela. O cenário é desenhado já ampliado; fora da lente, o
   pós-processamento desfoca como um olho focado no vidro. A escala em xy compensa o zoom, e a peça mantém o tamanho. */
import * as THREE from 'three';
import { gloss, liveEnv } from './world.js'; import { updateGun } from './weapons.js'; import { GRAVADA } from './otica.js';
export const T0 = Math.tan(25 * Math.PI / 180); const R = .15, D = .5, OCULAR = [.44, .1765], Q = .4; // ocular: distância e raio de fora; Q: a arma inteira fica menor e mais perto do olho, o que dá a mesma imagem sem ela entrar nas paredes
export class Scope {
  constructor(scene) {
    const g = this.g = new THREE.Group(), two = m => { m.side = THREE.DoubleSide; m.transparent = true; return m; }, white = two(gloss(0xe9edf4, { roughness: .2 })), orange = two(gloss(0xff7a18, { roughness: .22 })), dark = two(new THREE.MeshStandardMaterial({ color: 0x0b0e11, roughness: .88, envMapIntensity: .45 })), chrome = two(new THREE.MeshStandardMaterial({ color: 0x4a545c, metalness: 1, roughness: .34 })), aqua = two(gloss(0x18bfe4, { roughness: .18 }));
    let n = 0; const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.renderOrder = 1000 + n++; o.frustumCulled = false; o.layers.set(1); g.add(o); return o; };
    const lathe = (m, p) => add(new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), 96).rotateX(Math.PI / 2), m); // z negativo = longe do olho
    // de trás para a frente: corpo, regulagens, tubo interno, vidro, aro e campana
    lathe(white, [[.33, -.95], [.3, -.82], [.25, -.64], [.2, -.52]]).onBeforeRender = r => r.clearDepth();
    const knob = (x, y, rot) => { const at = (geo, m, d) => add(geo.translate(0, d, 0).rotateZ(rot).translate(x, y, -.68), m); at(new THREE.CylinderGeometry(.075, .085, .07, 40), white, .295); at(new THREE.TorusGeometry(.078, .008, 10, 40).rotateX(Math.PI / 2), aqua, .3); at(new THREE.CylinderGeometry(.066, .07, .07, 40), orange, .36); for (let i = 0; i < 20; i++) { const a = i * .31416; at(new THREE.CapsuleGeometry(.005, .045, 3, 6).translate(Math.cos(a) * .069, 0, Math.sin(a) * .069), orange, .36); } };
    knob(0, 0, -Math.PI / 2); knob(0, 0, 0);
    lathe(two(new THREE.MeshBasicMaterial({ color: 0x05090c })), [[.249, -.92], [.158, -.53], [R, -.5]]);
    this.lens = add(new THREE.CircleGeometry(R * 1.005, 64).translate(0, 0, -D - .002), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { off: { value: new THREE.Vector2() }, liveEnv, eixo: { value: new THREE.Vector2() }, tipo: { value: 0 } },
      vertexShader: 'varying vec2 u; varying vec3 vW; void main(){ u=position.xy/.15; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec2 u; varying vec3 vW; uniform vec2 off; uniform vec2 eixo; uniform float tipo; uniform samplerCube liveEnv;${GRAVADA}
      void main(){ float r=length(u),e=length(u-off*9.); float sh=smoothstep(.84,1.04,e)*.96, rim=smoothstep(.72,.98,r); // sombra que corre para o lado quando o olho sai do eixo
       vec3 v=normalize(vW-cameraPosition),n=normalize(vec3(u*.9,1.)); vec3 rf=textureLod(liveEnv,reflect(v,normalize(-v+vec3(u.x,u.y,0.)*.7)),3.).rgb; float gl=smoothstep(.55,.95,r)*smoothstep(-.1,.8,u.y-u.x*.5)*(1.-sh)*.09;
       vec3 c=mix(vec3(.25,.7,1.)*.5+rf*.5,vec3(.3,.55,.75),rim*.4); float a=max(gl,rim*.05*(1.-sh)); vec4 o=vec4(mix(c,vec3(.004,.006,.008),sh),max(a,sh)); vec4 g=gravada(u-eixo,tipo); g*=(1.-sh)*(1.-smoothstep(.87,.9,r)); float k=max(o.a,g.a); vec3 cor=mix(o.rgb*o.a,vec3(.003),g.a)+g.rgb; k=max(k,min(.97,g.r*1.2)); gl_FragColor=vec4(cor/max(k,.001),k); }` }));
    lathe(chrome, [[R - .002, -.5], [R + .002, -.492], [R + .007, -.49], [R + .01, -.494]]);
    lathe(dark, [[R + .008, -.495], [R + .011, -.478], [R + .0145, -.455], [R + .0145, -.44]]); // borracha da ocular: fosca, com frisos, e um filete da cor da peça
    { const p = []; for (let i = 0; i < 5; i++) p.push([R + .0145 + i * .0007, -.44 + i * .003], [R + .0152 + i * .0007, -.4387 + i * .003]); lathe(dark, [...p, [R + .0185, -.4235], [R + .019, -.43], [R + .018, -.45], [R + .016, -.5]]); } lathe(orange, [[R + .019, -.434], [R + .023, -.431], [R + .0265, -.436], [R + .0265, -.455], [R + .022, -.49]]);
    // a arma: um disco invisível guarda o lugar da ocular, para que nada dela apareça dentro da lente
    this.cores = [white, orange]; const a = this.a = new THREE.Group(), tapa = new THREE.Mesh(new THREE.CircleGeometry(OCULAR[1] * .97, 64).translate(0, 0, -OCULAR[0] * .8).scale(.8, .8, 1), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })); tapa.renderOrder = 989; tapa.frustumCulled = false; tapa.layers.set(1); tapa.onBeforeRender = r => r.clearDepth(); a.add(tapa); a.visible = false; scene.add(a);
    g.visible = false; scene.add(g); this.k = 0; this.x = this.y = this.vx = this.vy = 0; this.t = 0;
  }
  // troca a arma que segura a luneta. Tudo nela é desenhado depois do cenário e antes da ocular
  segura(G) {
    if (this.arma === G) return; this.arma?.removeFromParent(); this.arma = G; if (!G) return; this.a.add(G); const o = G.otica, k = OCULAR[1] / o.r; if (!G.presa) {
      G.presa = true; for (const p of [G.partes, o.peca?.partes]) if (p?.luneta) p.luneta.visible = false; const copia = new Map(); G.scale.setScalar(k); G.position.set(0, -o.v * k, o.u * k - OCULAR[0]); G.rotation.set(0, 0, 0);
      G.traverse(m => { m.layers.set(1); m.frustumCulled = false; m.castShadow = false; const t = m.material; if (!t) return; m.renderOrder = 990 + (t.transparent ? 1 + m.renderOrder : 0); if (t.transparent) return; if (!copia.has(t)) { const c = t.clone(); c.onBeforeCompile = t.onBeforeCompile; c.customProgramCacheKey = t.customProgramCacheKey; c.transparent = true; copia.set(t, c); } m.material = copia.get(t); });
    }
    [o.corpo, o.aro].forEach((c, i) => c.color && this.cores[i].color.copy(c.color)); // corpo e aro da ocular na cor da luneta
  }
  // k: 0 a 1 (erguendo até o olho); dx, dy: giro da câmera; kick: coice; u: uniforms do pós
  update(dt, cam, k, dx, dy, kick, mo, bob, u, P) {
    this.t += dt; this.k = k; const g = this.g, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.vx += (-this.x * 160 - this.vx * 15) * h; this.vy += (-this.y * 160 - this.vy * 15) * h; this.x += this.vx * h; this.y += this.vy * h; } this.vx += THREE.MathUtils.clamp(dx, -.05, .05) * 6 * mo; this.vy -= THREE.MathUtils.clamp(dy, -.05, .05) * 6 * mo;
    const e = 1 - (1 - k) ** 3, lim = v => THREE.MathUtils.clamp(v, -.014, .014), ox = lim(this.x) + Math.sin(this.t * .9) * .0012 + Math.sin(bob) * .003 * mo, oy = lim(this.y) + Math.sin(this.t * 1.7) * .0015 - Math.abs(Math.cos(bob)) * .003 * mo - kick * .006 * mo, oz = Math.min(1.8, kick) * .035 * mo - (P.w.divisa ? .15 : .075); /* a de pouco aumento fica mais longe do olho, com mais da arma à vista */ g.visible = k > .04; this.a.visible = g.visible && !P.rig.root.visible; u.sa.value = 0; if (!g.visible) return;
    const s = Math.tan(cam.fov * Math.PI / 360) / T0, px = ox + (1 - e) * .16, py = oy - (1 - e) * .5, pz = oz + (1 - e) * .1; this.falta = [(1 - e) * .16 / (D - pz), (1 - e) * .5 / (D - pz)]; /* quanto falta para a lente chegar ao centro: a retícula sobe junto com ela */ g.position.set(px * s, py * s, pz).applyQuaternion(cam.quaternion).add(cam.position); g.quaternion.copy(cam.quaternion); g.scale.set(s, s, 1); { const q = this.lens.material.uniforms; q.off.value.set(ox, oy); q.eixo.value.set(-ox, -oy).divideScalar(R).multiplyScalar(e); } /* a gravura fica no eixo do tiro enquanto o tubo balança em volta */
    const d = D - pz, H = 1 / d / T0 / 2; u.sc.value.set(.5 + px * H / cam.aspect, .5 + py * H); u.sr.value = R * H; u.sa.value = THREE.MathUtils.smoothstep(e, .7, 1);
    if (!this.a.visible) return; const G = P.modelo(P.visores); this.segura(G); this.a.quaternion.copy(cam.quaternion); this.a.scale.set(s * Q, s * Q, Q); this.a.position.set(px * s, py * s, pz).multiplyScalar(Q).applyQuaternion(cam.quaternion).add(cam.position); this.a.updateMatrixWorld(true); updateGun(G, dt, P.cheio, P.rig.lean, kick);
    if (k > .6) P.rig.muzzle.set(0, -.4 * s, -1).applyQuaternion(cam.quaternion).add(cam.position); // o tiro sai do cano, logo abaixo da lente e bem no meio
  }
}
