// Escolha de power-up sem parar o jogo: uma faixa no topo da tela e três cartões flutuando à frente do jogador.
// Para não escolher sem querer, o cartão precisa encher de água: segurando 1 a 3 (um toque rápido só troca de arma) ou atirando nele
// até completar; parar no meio esvazia. A próxima wave espera a escolha até o tempo acabar, e aí ela fica guardada para depois da wave.
import * as THREE from 'three';
import { castWorld, groundAt } from './world.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), W = 1.5, H = 1.86, TEMPO = 25, LONGE = 20, SEGURA = .55, CHEIO = 95; // segundos de tecla e dano de tiro para encher
const COR = { agua: ['#b6fbff', '#3fd0f8', '#1191dd', '#0b74c4'], tanque: ['#d2fff2', '#4fe0c4', '#12a894', '#0a8478'], corpo: ['#f2ffb0', '#a6ea3e', '#5cba12', '#3f9a0a'], passo: ['#f0d8ff', '#c08cff', '#8648e0', '#5c28b4'], chefe: ['#fffbd0', '#ffd84a', '#eaa00c', '#b87400'] }; // as mesmas de style.css
export class Choice {
  constructor(scene, g) {
    this.g = g; this.on = false; this.o = V(); this.c = [0, 1, 2].map(() => { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 476; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthTest: false, uniforms: { map: { value: t }, f: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D map; uniform float f,t; void main(){ vec4 c=texture2D(map,u); float n=f*1.08-.04+sin(u.x*9.+t*5.)*.012+sin(u.x*17.-t*7.)*.006,d=n-u.y,k=smoothstep(0.,.008,d)*step(.001,f); vec3 a=mix(vec3(.05,.55,.95),vec3(.35,.9,1.),smoothstep(.5,0.,d)); c.rgb=mix(c.rgb,c.rgb*.35+a*.65,k*.8)+vec3(.5)*smoothstep(.022,.0,abs(d-.01))*step(.001,f); gl_FragColor=c;\n#include <colorspace_fragment>\n }' })); m.layers.set(1); m.renderOrder = 6; m.frustumCulled = false; m.scale.setScalar(.0001); scene.add(m); return { m, t, x: cv.getContext('2d'), s: 0, v: 0, k: 1, f: 0, q: 0, d: 0, j: 0, g: 0 }; });
  } // os cartões ficam no primeiro quadro, minúsculos, só para preparar o material no carregamento
  open(title, list, P, yes) {
    this.on = true; this.list = list; this.yes = yes; this.held = -1; this.t = TEMPO; this.age = 0; this.armed = false; this.aim = -1; list.forEach((d, i) => { this.paint(this.c[i], d, i); Object.assign(this.c[i], { s: 0, v: 0, k: 1, f: 0, q: 0, d: 0, j: 0, g: 0 }); }); this.place(P);
    $('pick').innerHTML = `<h2>${title}</h2><div>` + list.map((c, i) => `<section class="${c.cor}" style="--n:${i}"><i><svg><use href="#u-${c.id}"/></svg></i><p><strong><kbd>${i + 1}</kbd>${c.nome}</strong><span>${c.txt}</span><span class="niv">${Array.from({ length: c.max }, (_, k) => `<em class="${k < c.n - 1 ? 'tem' : k === c.n - 1 ? 'vem' : ''}"></em>`).join('')}</span></p></section>`).join('') + '</div><footer><b></b><span>Hold 1 to 3, or shoot a card until it fills</span></footer>'; $('pick').className = 'abre';
  }
  paint({ x, t }, d, i) {
    const w = 384, h = 476, k = COR[d.cor], ouro = d.cor === 'chefe'; x.clearRect(0, 0, w, h); let q = x.createLinearGradient(0, 0, 0, h); [[0, '#ffffff'], [.46, '#f7fafb'], [.54, '#e9eff3'], [1, '#f6f9fb']].forEach(a => q.addColorStop(...a)); x.fillStyle = q; x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 52); x.fill(); x.lineWidth = 9; x.strokeStyle = ouro ? '#f2b420' : '#34beed'; x.stroke();
    const X = w / 2, Y = 178, R = 104; q = x.createRadialGradient(X, Y + R, 6, X, Y + 10, R * 1.15); k.forEach((c, j) => q.addColorStop([0, .38, .75, 1][j], c)); x.fillStyle = q; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
    x.textAlign = 'center'; x.fillStyle = ouro ? '#b57a00' : '#0f8fc4'; x.font = '34px Michroma, sans-serif'; const L = d.nome.split(' '); L.forEach((s, j) => x.fillText(s, X, (L.length > 1 ? 340 : 362) + j * 44)); x.fillStyle = '#7d8c97'; x.font = '40px Michroma, sans-serif'; x.fillText(i + 1, 52, 72); t.needsUpdate = true;
    const im = new Image(); im.onload = () => { x.drawImage(im, X - 58, Y - 58, 116, 116); const b = x.createLinearGradient(0, Y - R, 0, Y - 10); b.addColorStop(0, '#ffffffa0'); b.addColorStop(1, '#ffffff10'); x.fillStyle = b; x.beginPath(); x.ellipse(X, Y - 52, 74, 42, 0, 0, 7); x.fill(); t.needsUpdate = true; };
    im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="116" height="116" viewBox="0 0 24 24" color="#fff" fill="#fff">${$('u-' + d.id).innerHTML}</svg>`);
  }
  // em fileira à frente da câmera, acima da cabeça do personagem e lado a lado, para um nunca cobrir o outro; se houver obstáculo, procura um lado livre
  place(P) {
    const n = this.list.length, L = P.cam.side, o = V(P.pos.x + Math.cos(P.yaw) * L, P.pos.y + 3.4, P.pos.z - Math.sin(P.yaw) * L), f = V(); this.o.copy(P.pos);
    const fila = (a, d) => this.list.map((_, i) => { const l = (i - (n - 1) / 2) * 2.15, x = o.x - Math.sin(a) * d + Math.cos(a) * l, z = o.z - Math.cos(a) * d - Math.sin(a) * l; return V(x, Math.max(groundAt(x, z, P.pos.y + 2.5).h + 1.3, o.y), z); }), livre = q => q.every(p => { f.subVectors(p, o); const t = f.length(); return castWorld(o, f.divideScalar(t), t + .6, .6, .2) >= t + .55; });
    let q = null; for (const d of [7, 5.5, 4.2]) { for (const a of [0, .3, -.3, .6, -.6, .95, -.95]) { const r = fila(P.yaw + a, d); if (livre(r)) { q = r; break; } } if (q) break; } q ||= fila(P.yaw, 4.2); q.forEach((p, i) => { const c = this.c[i]; c.p = p; c.s = Math.min(c.s, .2); });
  }
  // o tiro passou por um cartão? só vale tiro novo: quem ainda segura o gatilho da luta não escolhe sem querer
  hit(b) {
    if (!this.on || !this.armed || b.foe || b.j <= this.from) return false;
    for (let i = 0; i < this.list.length; i++) { const { m } = this.c[i], d = b.p.clone().sub(m.position), y = m.rotation.y; if (Math.abs(d.y) < H / 2 + b.r && Math.abs(d.x * Math.cos(y) - d.z * Math.sin(y)) < W / 2 + b.r && Math.abs(d.x * Math.sin(y) + d.z * Math.cos(y)) < .4) { this.c[i].d += b.dmg || CHEIO / 2; return true; } } return false;
  }
  // distância do cartão na mira, para o tiro convergir nele
  ray(o, f) { let best = Infinity, w = -1; if (this.on) for (let i = 0; i < this.list.length; i++) { const d = this.c[i].m.position.clone().sub(o), t = d.dot(f); if (t > 0 && t < best && d.addScaledVector(f, -t).length() < .92) { best = t; w = i; } } this.last = w; return best; }
  pick(i) {
    if (!this.on || !this.list[i]) return false; this.on = false; const { fx, audio } = this.g, d = this.list[i]; this.c.slice(0, this.list.length).forEach((c, j) => { const p = c.m.position; fx.bubbles(p, j === i ? 34 : 10, j === i ? 5 : 2.5); if (j === i) { fx.splash(p, 30, 6, .07); fx.rings.add(p.x, p.y, p.z, Math.sin(c.m.rotation.y), 0, Math.cos(c.m.rotation.y), 2.6, .45, 1); } c.k = 0; });
    audio.pop(); [...$('pick').querySelectorAll('section')][i]?.classList.add('foi'); $('pick').className = 'fecha'; this.yes(d.id); return true;
  }
  clear() { this.on = false; $('pick').className = ''; $('pick').textContent = ''; for (const c of this.c) { c.k = c.s = 0; c.m.visible = false; } }
  // guarda a escolha: some da tela e volta depois da próxima wave
  later() { this.on = false; $('pick').className = 'fecha'; for (const c of this.c) c.k = 0; }
  update(dt, P, cam, fire, serie) {
    const D = this.dir ||= V(); if (this.on) {
      this.age += dt; this.t -= dt; if (!this.armed && !fire && this.age > .5) { this.armed = true; this.from = serie - 1; } if (Math.hypot(P.pos.x - this.o.x, P.pos.z - this.o.z) > LONGE) this.place(P); { const p = this.c[this.list.length >> 1].m.position; this.giro = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); } cam.getWorldDirection(D); this.ray(cam.position, D); if (this.last !== this.aim) { this.aim = this.last; [...$('pick').querySelectorAll('section')].forEach((e, i) => e.classList.toggle('sel', i === this.aim)); }
      $('pick').lastChild.firstChild.style.width = Math.max(0, this.t / TEMPO * 100).toFixed(1) + '%'; 
      const S = $('pick').querySelectorAll('section'); for (let i = 0; i < this.list.length && this.on; i++) { // um disparo enche no máximo metade, mesmo com vários bagos ou duas armas: sempre são precisos dois
        const c = this.c[i], was = c.f; if ((c.j -= dt) < 0) c.j = c.g = 0; if (c.d && !c.g) c.j = .3; const ganho = Math.min(.5 - c.g, c.d / CHEIO); c.g += ganho; if (c.d || this.held === i) { c.f += ganho + (this.held === i ? dt / SEGURA : 0); c.q = this.held === i ? .05 : .9; } else if ((c.q -= dt) < 0) c.f = Math.max(0, c.f - dt * 2.5); c.d = 0; if ((c.f * 8 | 0) > (was * 8 | 0)) this.g.audio.gulp(Math.min(1, c.f)); if (c.f !== was) S[i].style.setProperty('--f', (Math.min(1, c.f) * 100).toFixed(1) + '%'); if (c.f >= 1) this.pick(i);
      }
      if (this.on && this.t <= 0) this.later();
    }
    this.c.forEach((c, i) => { c.m.material.uniforms.f.value = Math.min(1, c.f); c.m.material.uniforms.t.value = this.age; const alvo = c.k && this.on && i < this.list.length ? i === this.aim ? 1.12 : 1 : 0; if (!alvo && c.s < .02) { c.m.visible = false; return; } c.v += ((alvo - c.s) * 190 - c.v * 17) * Math.min(dt, .03); c.s = Math.max(0, c.s + c.v * Math.min(dt, .03)); c.m.visible = true; c.m.scale.setScalar(Math.max(.0001, c.s)); if (c.p) c.m.position.copy(c.p).setY(c.p.y + Math.sin(this.age * 1.9 + i * 1.3) * .07); c.m.rotation.y = this.giro; });
  }
}
