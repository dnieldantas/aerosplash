/* Mirar em primeira pessoa com mira aberta (Red Dot, Holographic) ou sem peça nenhuma: a própria arma diante do olho.
   A retícula é luz dentro do vidro (otica.js), sempre no eixo do tiro, como num colimador de verdade: a arma balança em volta dela. */
import * as THREE from 'three';
import { PECAS } from './attach.js';
import { vidroAberto } from './otica.js';
import { updateGun } from './weapons.js';

const LONGE = .3, K = .6, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), e = new THREE.Euler(); // K: a arma inteira fica menor e mais perto do olho, o que dá a mesma imagem sem ela entrar nas paredes
const LIMPA = { olho: .062 }; // arma sem peça: o olho passa logo acima dela e a retícula é a da própria arma
export class Visor {
  constructor(scene) { this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.mao = new THREE.Mesh(new THREE.SphereGeometry(.075, 28, 20).scale(.95, .85, 1.35)); this.vidro = {}; this.mao.layers.set(1); this.mao.frustumCulled = false; }
  // s: a luneta, de onde vem o balanço da câmera; k: 0 a 1, da cintura ao olho
  update(dt, cam, k, P, s, bob, mo) {
    const w = P.w; this.g.visible = !w.luneta && !w.corpo && k > 0 && !P.rig.root.visible; /* só depois que o boneco sai da frente, para nunca haver duas armas na tela */ if (!this.g.visible) return;
    const G = P.modelo(P.visores), q = PECAS[w.reticula] || LIMPA, E = G.encaixe; if (this.arma !== G) {
      this.arma?.removeFromParent(); this.arma = G; this.g.add(G); if (!G.visor) { G.visor = G.scale.x * K; G.scale.setScalar(G.visor); G.traverse(o => { o.layers.set(1); o.frustumCulled = false; o.castShadow = false; const t = o.material?.userData?.mira; if (t) { o.material = this.vidro[t] ||= vidroAberto(t, PECAS[t].olho, 1); o.renderOrder = 5; } }); }
      if (G.fore) { G.add(this.mao); this.mao.position.copy(G.fore).add(a.set(0, -.045, .02)); } else this.mao.removeFromParent();
    }
    this.mao.material = P.gel; const t = 1 - (1 - THREE.MathUtils.clamp((k - .5) / .45, 0, 1)) ** 3, r = Math.min(1.8, P.rig.kick), lim = v => THREE.MathUtils.clamp(v, -.014, .014), x = lim(s.x) + Math.sin(s.t * .9) * .0009 + Math.sin(bob) * .003 * mo + (1 - t) * .16, y = lim(s.y) + Math.sin(s.t * 1.7) * .0011 - Math.abs(Math.cos(bob)) * .003 * mo - (1 - t) * .3 + r * .004 * mo;
    { const T = Math.tan(cam.fov * Math.PI / 360); const u = this.vidro[w.reticula]?.uniforms; if (u) { u.T.value = T; u.falta.value.set((1 - t) * .16 / LONGE / T, -(1 - t) * .3 / LONGE / T); } } // quanto falta para chegar ao centro: a retícula vem junto
    // o centro da peça vai para o eixo do olho; o resto da arma vem junto
    e.set(r * .022 * mo - (1 - t) * .5, 0, (1 - t) * .3); a.set(0, E.trilho[1] + q.olho, -E.trilho[0]).multiplyScalar(G.visor).applyEuler(e); G.rotation.copy(e); G.position.set(x * K, y * K, (-LONGE + r * .035 * mo) * K).sub(a);
    this.g.position.copy(cam.position); this.g.quaternion.copy(cam.quaternion); this.g.updateMatrixWorld(true); updateGun(G, dt, P.cheio, P.rig.lean, P.rig.kick); if (k > .6) P.rig.muzzle.copy(G.muzzle).applyMatrix4(G.matrixWorld); // o tiro sai do cano que você está vendo
  }
}
