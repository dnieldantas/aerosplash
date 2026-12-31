// Itens de cura: bolha de vidro com uma cruz verde dentro, sobre uma base branca e com um facho de luz visível de longe.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colliders, glass, gloss, groundAt, heightAt, pads, rel, solidAt } from './world.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const CURA = 25, ATIVAS = 3, FOLEGO = 15; // quanto cura; quantas por onda; o mínimo que volta ao fim de cada onda
export class Pickups {
  // pontos: lugares marcados de uma arena, [x, y, z]; sem eles, sorteia N no jardim
  constructor(scene, pontos = null, N = pontos ? 0 : 11) {
    let sd = 4177; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; this.l = (pontos || []).map(([x, y, z]) => ({ x, y, z, on: false, k: 1 }));
    for (let t = 0; t < 6000 && this.l.length < N; t++) {
      const a = rnd() * 6.283, d = 17 + rnd() * 46, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (y < 1 || solidAt(x, y + 1, z, .9) || groundAt(x, z, y + 1).h > y + .05) continue;
      if (Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)) + Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1)) > .8 || this.l.some(o => Math.hypot(o.x - x, o.z - z) < 17) || pads.some(o => Math.hypot(o.x - x, o.z - z) < 5)) continue;
      if (colliders.some(c => c.w && (o => Math.hypot(o.dx, o.dz) < 2)(rel(c, x, z)))) continue; this.l.push({ x, y, z, on: false, k: 1 });
    }
    const n = this.l.length, inst = (g, m, o = 0) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.renderOrder = o; scene.add(i); return i; }, green = gloss(0x2fae08, { roughness: .16, emissive: 0x1f9a00, emissiveIntensity: .6 });
    this.cross = inst(mergeGeometries([new RoundedBoxGeometry(.2, .6, .2, 4, .07), new RoundedBoxGeometry(.6, .2, .2, 4, .07)]), green); this.cross.castShadow = true;
    this.orb = inst(new THREE.SphereGeometry(.52, 32, 22), glass(0xd4ffe0, .13), 3); this.base = inst(new THREE.CylinderGeometry(.55, .75, .22, 40), gloss(0xf4f6fa)); this.trim = inst(new THREE.TorusGeometry(.6, .045, 8, 40).rotateX(Math.PI / 2), gloss(0x8be02c, { emissive: 0x4a9a00, emissiveIntensity: .5 }));
    this.beam = inst(new THREE.CylinderGeometry(.34, .5, 9, 24, 1, true).translate(0, 4.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: .3 } }, vertexShader: 'varying float h; varying vec3 n,v; void main(){ h=uv.y; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float h; varying vec3 n,v; uniform float k; void main(){ gl_FragColor=vec4(vec3(.45,1.,.3)*pow(1.-h,1.6)*pow(abs(dot(normalize(n),normalize(v))),1.5)*k,1.); }' }), 4); this.beam.layers.set(1); this.time = 0;
    this.l.forEach((o, i) => { this.base.setMatrixAt(i, M.makeTranslation(o.x, o.y + .06, o.z)); this.trim.setMatrixAt(i, M.makeTranslation(o.x, o.y + .13, o.z)); }); this.reset(); this.partes = [this.cross, this.orb, this.base, this.trim, this.beam];
  }
  mostra(on) { for (const p of this.partes) p.visible = on; }
  // três cruzes por onda: a apanhada só volta na próxima, em outra base; a que sobrou continua onde estava
  reset() { for (const o of this.l) o.on = o.usada = false; this.repoe(); }
  repoe() { for (let n = this.l.filter(o => o.on).length; n < ATIVAS; n++) { const l = this.l.filter(o => !o.on && !o.usada); if (!l.length) break; l[Math.random() * l.length | 0].on = true; } for (const o of this.l) o.usada = false; }
  // devolve o item apanhado neste quadro
  update(dt, pos, hp) {
    this.time += dt; let got = null; this.beam.material.uniforms.k.value += ((hp < 45 ? .75 + Math.sin(this.time * 5) * .25 : .26) - this.beam.material.uniforms.k.value) * Math.min(1, dt * 5);
    this.l.forEach((o, i) => {
      if (o.on && hp < 100 && !got && Math.hypot(pos.x - o.x, pos.z - o.z) < 1.25 && pos.y - o.y < 1.7 && pos.y - o.y > -1) { got = o; o.on = false; o.usada = true; }
      o.k += ((o.on ? 1 : 0) - o.k) * Math.min(1, dt * (o.on ? 5 : 16)); const y = o.y + 1.05 + Math.sin(this.time * 1.8 + i) * .09, s = Math.max(.0001, o.k);
      Q.setFromAxisAngle(UP, this.time * 1.4 + i); this.cross.setMatrixAt(i, M.compose(P.set(o.x, y, o.z), Q, S.setScalar(s))); this.orb.setMatrixAt(i, M.compose(P, Q, S.setScalar(s))); this.beam.setMatrixAt(i, M.compose(P.set(o.x, o.y + .15, o.z), Q.identity(), S.set(s, s, s)));
    });
    this.cross.instanceMatrix.needsUpdate = this.orb.instanceMatrix.needsUpdate = this.beam.instanceMatrix.needsUpdate = true; return got;
  }
}
