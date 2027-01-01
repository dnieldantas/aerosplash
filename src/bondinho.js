/* O que se vê do bondinho-bolha do mapa grande: cabines de vidro que vão e voltam pelas linhas, e a bolha em volta de quem está viajando. Quem move o passageiro é Player.bondinho(). */
import * as THREE from 'three';
import { cabos } from './world.js';
const p = new THREE.Vector3(), q = new THREE.Vector3();
const em = (c, t, o) => { const k = 1 - t; return o.set(k * k * c.a.x + 2 * k * t * c.m.x + t * t * c.b.x, k * k * c.a.y + 2 * k * t * c.m.y + t * t * c.b.y, k * k * c.a.z + 2 * k * t * c.m.z + t * t * c.b.z); };
// distância de um ponto à linha, olhando só o miolo dela
export const naLinha = (c, o) => { let m = 1e9; for (let i = 1; i < 40; i++) m = Math.min(m, em(c, i / 40, q).distanceTo(o)); return m; };
export class Bondinho {
  constructor(scene, bolha) { this.scene = scene; this.bolha = bolha; this.passageiros = []; this.t = 0; }
  cabine() { const g = new THREE.Group(), v = new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transparent: true, opacity: .3, roughness: .03, clearcoat: 1, envMapIntensity: 1.5, depthWrite: false }), b = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .15, clearcoat: 1 }), a = new THREE.MeshPhysicalMaterial({ color: 0xff8a3a, roughness: .2, clearcoat: 1 }), poe = (o, m, y) => { const s = new THREE.Mesh(o, m); s.position.y = y; g.add(s); return s; }; poe(new THREE.SphereGeometry(1.25, 32, 22).scale(1, .86, 1.3), v, 0).renderOrder = 3; poe(new THREE.CylinderGeometry(1.06, .6, .5, 32).scale(1, 1, 1.3), b, -.78); poe(new THREE.TorusGeometry(1.12, .07, 10, 40).rotateX(Math.PI / 2).scale(1, 1, 1.3), a, -.5); poe(new THREE.CylinderGeometry(.7, .8, .16, 32).scale(1, 1, 1.3), b, 1.04); poe(new THREE.CylinderGeometry(.06, .06, .9, 10), b, 1.5); this.scene.add(g); return g; }
  // corpos: a posição de cada jogador vivo
  update(dt, corpos) {
    this.t += dt; this.cabines ||= []; const n = cabos.length * 2; while (this.cabines.length < n) this.cabines.push(this.cabine()); this.cabines.forEach((g, i) => { g.visible = i < n; if (i >= n) return; const c = cabos[i >> 1], u = (this.t * 7 / c.L + (i & 1)) % 2, t = u < 1 ? u : 2 - u, l = i & 1 ? 1 : -1, s = t * t * (3 - 2 * t) * .9 + .05; em(c, s, g.position); q.subVectors(c.b, c.a).setY(0).normalize(); g.position.x -= q.z * 3.4 * l; g.position.z += q.x * 3.4 * l; g.position.y += 1.7; g.rotation.y = Math.atan2(q.x, q.z); });
    let k = 0; if (n) for (const o of corpos) { p.copy(o); if (!cabos.some(c => Math.hypot(o.x - c.a.x, o.z - c.a.z) > 1.7 && Math.hypot(o.x - c.b.x, o.z - c.b.z) > 1.7 && (o.x - c.a.x) * (o.x - c.b.x) <= 0 && naLinha(c, p) < 1.9)) continue; const b = this.passageiros[k] ||= (() => { const m = this.bolha(); m.scale.setScalar(1.15); this.scene.add(m); return m; })(); b.visible = true; b.position.copy(o); b.position.y += .95; b.material.uniforms.k.value = .8; b.material.uniforms.t.value = this.t; k++; }
    for (; k < this.passageiros.length; k++) this.passageiros[k].visible = false;
  }
}
