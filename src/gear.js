// Equipamentos presos ao personagem: prancha (recompensa de boss) e mochila a jato (bolha temporária). A regra de cada um fica em player.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gloss } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), q = new THREE.Quaternion(), p = V(), a = V(), b = V();
export class Gear {
  constructor(scene, fx) {
    this.fx = fx; const mesh = (g, c, o) => { const m = new THREE.Mesh(g, gloss(c, { roughness: .16 })); m.castShadow = true; m.frustumCulled = false; o.add(m); return m; };
    // prancha: elipse fina de bico erguido, com faixa e quilhas
    const casco = (w, h, l, y) => { const g = new THREE.SphereGeometry(1, 36, 18).scale(w, h, l), t = g.attributes.position; for (let i = 0; i < t.count; i++) { const z = t.getZ(i) / l; t.setX(i, t.getX(i) * (1 - Math.max(0, -z) * .22)); t.setY(i, t.getY(i) + y + (z < 0 ? z * z * .2 : z * z * .05)); } g.computeVertexNormals(); return g; };
    this.board = new THREE.Group(); mesh(casco(.36, .055, 1.15, 0), 0xf8fbff, this.board); mesh(casco(.12, .058, 1.1, .004), 0x18b4f0, this.board); mesh(mergeGeometries([-.16, .16].map(x => new THREE.ConeGeometry(.07, .24, 10).scale(.35, 1, 1).rotateX(Math.PI).translate(x, -.13, .72))), 0xff8a2a, this.board); scene.add(this.board);
    // mochila: dois tanques de água e os bicos
    this.pack = new THREE.Group(); const par = f => mergeGeometries([-.13, .13].map(x => f().translate(x, 0, 0))); mesh(par(() => new THREE.CapsuleGeometry(.105, .26, 8, 20)), 0x22c0f4, this.pack); mesh(mergeGeometries([par(() => new THREE.CylinderGeometry(.112, .112, .05, 22)), new THREE.CapsuleGeometry(.05, .2, 6, 14).rotateZ(Math.PI / 2)]), 0xf8fbff, this.pack); mesh(par(() => new THREE.CylinderGeometry(.05, .085, .12, 18).translate(0, -.27, 0)), 0xff8a2a, this.pack); scene.add(this.pack);
    this.yaw = 0; this.kb = this.kp = 0; this.puff = 0; this.clear(false);
  }
  clear(hide = true) { this.kb = this.kp = 0; if (hide) this.board.visible = this.pack.visible = false; else { this.board.scale.setScalar(.0001); this.pack.scale.setScalar(.0001); } } // no carregamento desenha invisível, para preparar os materiais
  update(P, dt, audio) {
    const sp = Math.hypot(P.vel.x, P.vel.z), k = 1 - Math.exp(-12 * dt), show = P.rig.root.visible; this.kb += ((P.k.prancha && P.onWater && P.grounded ? 1 : 0) - this.kb) * k; this.kp += ((P.fuel > 0 ? 1 : 0) - this.kp) * k;
    this.board.visible = show && this.kb > .02; this.pack.visible = show && this.kp > .02;
    if (this.board.visible) { const y = sp > 1 ? Math.atan2(-P.vel.x, -P.vel.z) : P.yaw, d = Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)); this.yaw += d * (1 - Math.exp(-9 * dt)); this.board.position.set(P.pos.x, P.pos.y + .04, P.pos.z); this.board.rotation.set(Math.min(.12, sp * .008), this.yaw, THREE.MathUtils.clamp(d, -.5, .5) * .6, 'YXZ'); this.board.scale.setScalar(this.kb); }
    if (this.pack.visible) {
      const T = P.rig.parts.torso, s = P.rig.scale; T.updateWorldMatrix(true, false); T.getWorldPosition(p); T.getWorldQuaternion(q); this.pack.quaternion.copy(q); this.pack.position.copy(p).add(a.set(0, .36 * s, .43 * s).applyQuaternion(q)); this.pack.scale.setScalar(s * this.kp);
      if (P.thrust) { for (const x of [-.13, .13]) for (let i = 0; i < 2; i++) this.fx.drops.add(a.set(x * s, -.34 * s, 0).applyQuaternion(q).add(this.pack.position), b.set(P.vel.x * .4 + (Math.random() - .5) * 1.6, P.vel.y - 9 - Math.random() * 5, P.vel.z * .4 + (Math.random() - .5) * 1.6), .03 + Math.random() * .04, .7); if ((this.puff -= dt) < 0) { this.puff = .1; audio.thrust(); } }
    }
  }
}
