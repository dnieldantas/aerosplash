// Equipamentos presos ao personagem: prancha (recompensa de boss) e mochila a jato (bolha temporária). A regra de cada um, e o balanço da prancha, ficam em player.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Foam } from './foam.js';
import { gloss } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), q = new THREE.Quaternion(), p = V(), a = V(), b = V();
// a prancha se desfaz em água da rabeta ao bico (e se forma ao contrário), com espuma na borda do corte; corte 1 é inteira
const corte = { value: 1 }, BORDA = 'float hh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float nn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }';
const desfaz = m => { m.side = THREE.DoubleSide; m.onBeforeCompile = s => { s.uniforms.corte = corte;
  s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
  s.fragmentShader = 'varying vec3 vO; uniform float corte;\n' + BORDA + '\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat fz=(vO.z/1.15*.5+.5)*.72+nn(vO*vec3(11.,11.,9.))*.28,bd=corte*1.16-fz; if(bd<0.) discard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.75,.95,1.)*smoothstep(.13,.0,bd)*step(corte,.995);'); }; };
export class Gear {
  constructor(scene, fx) {
    this.fx = fx; const mesh = (g, c, o) => { const m = new THREE.Mesh(g, gloss(c, { roughness: .16 })); m.castShadow = true; m.frustumCulled = false; o.add(m); return m; };
    // prancha: elipse fina de bico erguido, com faixa e quilhas
    const casco = (w, h, l, y) => { const g = new THREE.SphereGeometry(1, 36, 18).scale(w, h, l), t = g.attributes.position; for (let i = 0; i < t.count; i++) { const z = t.getZ(i) / l; t.setX(i, t.getX(i) * (1 - Math.max(0, -z) * .22)); t.setY(i, t.getY(i) + y + (z < 0 ? z * z * .2 : z * z * .05)); } g.computeVertexNormals(); return g; };
    this.board = new THREE.Group(); mesh(casco(.36, .055, 1.15, 0), 0xf8fbff, this.board); mesh(casco(.12, .058, 1.1, .004), 0x18b4f0, this.board); mesh(mergeGeometries([-.16, .16].map(x => new THREE.ConeGeometry(.07, .24, 10).scale(.35, 1, 1).rotateX(Math.PI).translate(x, -.13, .72))), 0xff8a2a, this.board); this.board.children.forEach(m => desfaz(m.material)); scene.add(this.board);
    // mochila: dois tanques de água e os bicos
    this.pack = new THREE.Group(); const par = f => mergeGeometries([-.13, .13].map(x => f().translate(x, 0, 0))); mesh(par(() => new THREE.CapsuleGeometry(.105, .26, 8, 20)), 0x22c0f4, this.pack); mesh(mergeGeometries([par(() => new THREE.CylinderGeometry(.112, .112, .05, 22)), new THREE.CapsuleGeometry(.05, .2, 6, 14).rotateZ(Math.PI / 2)]), 0xf8fbff, this.pack); mesh(par(() => new THREE.CylinderGeometry(.05, .085, .12, 18).translate(0, -.27, 0)), 0xff8a2a, this.pack); scene.add(this.pack);
    this.foam = new Foam(scene); this.kb = this.kp = 0; this.puff = 0; this.clear(false);
  }
  clear(hide = true) { this.kb = this.kp = 0; if (hide) { this.board.visible = this.pack.visible = this.foam.anel.visible = false; this.foam.ua.k.value = 0; } else { this.board.scale.setScalar(.0001); this.pack.scale.setScalar(.0001); } } // no carregamento desenha invisível, para preparar os materiais
  update(P, dt, audio) {
    const k = 1 - Math.exp(-12 * dt), show = P.rig.root.visible; this.kb = P.board?.k || 0; this.kp += ((P.fuel > 0 ? 1 : 0) - this.kp) * k;
    this.board.visible = show && this.kb > .02; this.pack.visible = show && this.kp > .02;
    if (this.board.visible) { const B = P.board; this.board.position.set(P.pos.x - Math.sin(B.yaw) * .1, P.pos.y + .04 + B.y, P.pos.z - Math.cos(B.yaw) * .1); this.board.rotation.set(B.pitch, B.yaw, B.roll, 'YXZ'); this.board.scale.setScalar(1); corte.value = this.kb;
      for (const m of this.board.children) m.castShadow = this.kb > .5; const D = this.fx.drops;
      if (dt && this.kb < .97) for (let i = 0; i < 4; i++) { p.set((Math.random() - .5) * .6, (Math.random() - .5) * .1, (this.kb * 2 - 1) * 1.1 + (Math.random() - .5) * .3).applyEuler(this.board.rotation).add(this.board.position); D.add(p, a.set(P.vel.x * .55 + (Math.random() - .5) * 2, P.vel.y * .5 + Math.random() * 1.6, P.vel.z * .55 + (Math.random() - .5) * 2), .025 + Math.random() * .05, .8); } } // as gotas saem de onde a prancha está se desfazendo
    this.foam.update(dt, P, P.board, Math.hypot(P.vel.x, P.vel.z));
    if (this.pack.visible) {
      const T = P.rig.parts.torso, s = P.rig.scale; T.updateWorldMatrix(true, false); T.getWorldPosition(p); T.getWorldQuaternion(q); this.pack.quaternion.copy(q); this.pack.position.copy(p).add(a.set(0, .36 * s, .43 * s).applyQuaternion(q)); this.pack.scale.setScalar(s * this.kp);
      if (P.thrust) { for (const x of [-.13, .13]) for (let i = 0; i < 2; i++) this.fx.drops.add(a.set(x * s, -.34 * s, 0).applyQuaternion(q).add(this.pack.position), b.set(P.vel.x * .4 + (Math.random() - .5) * 1.6, P.vel.y - 9 - Math.random() * 5, P.vel.z * .4 + (Math.random() - .5) * 1.6), .03 + Math.random() * .04, .7); if ((this.puff -= dt) < 0) { this.puff = .1; audio.thrust(); } }
    }
  }
}
