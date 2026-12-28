// Bolhas temporárias: raras, caem dos inimigos quebrados e dão um efeito forte por alguns segundos.
// txt: a explicação que aparece ao apanhar. Para criar uma nova: uma linha em BOLHAS, um símbolo #t-<id> em index.html e o uso de drops.on('<id>') em main.js.
import * as THREE from 'three';
import { WORLD_R, groundAt } from './world.js';

export const BOLHAS = {
  dobro: { nome: 'Double Damage', txt: 'Your shots and bombs hit twice as hard', cor: ['#ffd0a0', '#ff8a3c', '#f0401c', '#c42410'], luz: [1, .45, .15] },
  agua: { nome: 'Endless Water', txt: 'Shoot without reloading and throw bombs without using water', cor: ['#c8fbff', '#4fd4fa', '#1191dd', '#0a63b4'], luz: [.2, .8, 1] },
  akimbo: { nome: 'Akimbo', txt: 'A second gun: 60% damage, no extra ammo', cor: ['#fff6b0', '#ffd83e', '#f5a412', '#dd7f0a'], luz: [1, .8, .15] },
  lento: { nome: 'Slow Tide', txt: 'Enemies and their shots move at half speed', cor: ['#f0d8ff', '#c08cff', '#8648e0', '#5c28b4'], luz: [.7, .4, 1] },
  jetpack: { nome: 'Jetpack', txt: 'Hold Space in the air to fly until the fuel runs out', cor: ['#dcffc0', '#a6ea3e', '#4fb31a', '#33850c'], luz: [.5, 1, .25], dura: 7 }, // combustível, gasto só ao voar (player.js)
};
export const DURA = 15, FICA = 16; // segundos de efeito; segundos que a bolha espera no chão
const IDS = Object.keys(BOLHAS), badge = id => { // selo redondo e brilhante com o ícone, desenhado uma vez
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = BOLHAS[id].cor, t = new THREE.CanvasTexture(c); c.width = c.height = 128; t.colorSpace = THREE.SRGBColorSpace;
  const g = x.createRadialGradient(64, 128, 4, 64, 70, 72); k.forEach((q, i) => g.addColorStop([0, .38, .75, 1][i], q)); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke();
  const i = new Image(); i.onload = () => { x.drawImage(i, 28, 28, 72, 72); const b = x.createLinearGradient(0, 8, 0, 58); b.addColorStop(0, '#ffffffb0'); b.addColorStop(1, '#ffffff10'); x.fillStyle = b; x.beginPath(); x.ellipse(64, 34, 42, 25, 0, 0, 7); x.fill(); t.needsUpdate = true; };
  i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" color="#fff" fill="#fff">${document.getElementById('t-' + id).innerHTML}</svg>`); return t;
};
export class Drops {
  constructor(scene) {
    const vert = 'varying vec3 n,v; varying float h; void main(){ h=uv.y; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', mat = (frag, o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, k: { value: 1 } }, vertexShader: vert, fragmentShader: 'varying vec3 n,v; varying float h; uniform vec3 c; uniform float k; void main(){ float d=abs(dot(normalize(n),normalize(v)));' + frag + '}', ...o });
    this.tex = Object.fromEntries(IDS.map(id => [id, badge(id)])); this.root = new THREE.Group(); scene.add(this.root); const put = (o, r) => { o.renderOrder = r; o.frustumCulled = false; o.layers.set(1); this.root.add(o); return o; };
    this.icon = put(new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.dobro, transparent: true, depthWrite: false })), 4); this.icon.scale.setScalar(.95);
    this.orb = put(new THREE.Mesh(new THREE.SphereGeometry(.78, 36, 24), mat('gl_FragColor=vec4(mix(c,vec3(1.),pow(1.-d,3.)),.06+pow(1.-d,2.2)*.85);')), 5);
    this.beam = put(new THREE.Mesh(new THREE.CylinderGeometry(.3, .5, 14, 24, 1, true).translate(0, 7, 0), mat('gl_FragColor=vec4(c*pow(1.-h,1.5)*pow(d,1.5)*k,1.);', { side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), 4);
    this.reset(); this.root.visible = true; this.root.scale.setScalar(.0001); // fica no primeiro quadro só para compilar durante o carregamento
  }
  reset() { this.at = null; this.left = {}; this.kills = 0; this.wave = -1; this.n = 0; this.last = ''; this.time = 0; this.root.visible = false; }
  on(id) { return this.left[id] > 0; }
  // cada inimigo quebrado sem bolha aumenta a chance da próxima; no máximo uma por wave (duas a partir da 10)
  kill(e, wave, resta) {
    if (this.wave !== wave) { this.wave = wave; this.n = 0; } if (e.type === 'boss' || this.at || this.n >= (wave < 10 ? 1 : 2)) return; this.kills++;
    if (resta < 4 || IDS.some(id => id !== 'jetpack' && this.on(id)) || Math.random() > this.kills * .005) return; // no fim da wave seria desperdício
    const l = IDS.filter(id => id !== this.last); this.spawn(l[Math.random() * l.length | 0], e.pos);
  }
  spawn(id, p) {
    const r = Math.hypot(p.x, p.z), k = Math.min(1, (WORLD_R - 4) / (r || 1)), x = p.x * k, z = p.z * k; this.kills = 0; this.n++; this.last = id; this.at = { id, x, z, y: groundAt(x, z, p.y + .5).h, fall: Math.max(0, p.y - groundAt(x, z, p.y + .5).h), t: FICA, s: 0 };
    this.icon.material.map = this.tex[id]; for (const m of [this.orb, this.beam]) m.material.uniforms.c.value.setRGB(...BOLHAS[id].luz); this.root.visible = true;
  }
  // corre: falso no intervalo entre as waves, para o efeito não se gastar à toa. Devolve a bolha apanhada neste quadro
  update(dt, pos, corre) {
    this.time += dt; if (corre) for (const id in this.left) if (id !== 'jetpack' && (this.left[id] -= dt) <= 0) delete this.left[id];
    const o = this.at; if (!o) { this.root.visible = false; return null; } if (corre) o.t -= dt; o.fall = Math.max(0, o.fall - dt * 6); o.s += (1 - o.s) * Math.min(1, dt * 7);
    const pisca = o.t < 4 && Math.sin(o.t * 11) < -.2 ? .35 : 1, y = o.y + 1.15 + Math.sin(this.time * 2.2) * .12; this.root.position.set(o.x, y + o.fall, o.z); this.root.scale.setScalar(Math.max(.0001, o.s * (1 + Math.sin(this.time * 4) * .03))); this.icon.material.opacity = pisca; this.beam.position.y = -1; this.beam.material.uniforms.k.value = .55 * pisca;
    if (Math.hypot(pos.x - o.x, pos.z - o.z) < 1.5 && Math.abs(pos.y + .9 - y - o.fall) < 2) { this.at = null; this.root.visible = false; this.left[o.id] = BOLHAS[o.id].dura || DURA; return o; }
    if (o.t <= 0) { this.at = null; this.root.visible = false; } return null;
  }
}
