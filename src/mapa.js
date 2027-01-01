/* Minimapa: o jardim visto de cima, girando com a câmera, com você no centro. O fundo é pintado uma vez só, a partir do relevo e dos obstáculos
   de verdade; por quadro só entram os pontos. Na horda, os inimigos sempre aparecem. No Versus, um rival só vira ponto vermelho enquanto atira
   (e o silenciador esconde isso) ou enquanto está marcado. */
import { WORLD_R, colliders, emArena, heightAt } from './world.js';

const PERTO = 44, AMPLO = 78, LADO = WORLD_R * 2, PX = 4, SOME = 2.2, TAU = Math.PI * 2; // metros do centro à borda; metros e pixels por metro do fundo; segundos até o ponto de um tiro sumir
function pinta(f) { // f: a arena em uso, se houver
  const arena = emArena(), n = Math.round(LADO * PX), c = Object.assign(document.createElement('canvas'), { width: n, height: n }), x = c.getContext('2d'), m = LADO / 2, q = LADO | 0, b = Object.assign(document.createElement('canvas'), { width: q, height: q }), y = b.getContext('2d'), I = y.createImageData(q, q);
  for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const u = i - m, v = j - m, h = heightAt(u, v), k = Math.max(0, Math.min(1, h / (f?.grande ? 30 : 11))), [r, g, a] = !arena && u * u + v * v < 231 ? [236, 246, 250] : h < -4 ? [66, 178, 226] : h < 0 ? [112, 214, 240] : h < (arena ? .5 : .9) ? [240, 232, 196] : [150 - 46 * k, 214 - 26 * k, 92 - 14 * k]; I.data.set([r, g, a, 255], (j * q + i) * 4); }
  y.putImageData(I, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, n, n); x.scale(PX, PX); x.translate(m, m); x.lineCap = x.lineJoin = 'round';
  const caixa = (o, cor, borda) => { const [a, b] = o.q, t = o.t; x.beginPath(); x.roundRect(o.x - a - t, o.z - b - t, 2 * (a + t), 2 * (b + t), t); x.fillStyle = cor; x.fill(); if (borda) { x.lineWidth = .3; x.strokeStyle = borda; x.stroke(); } };
  if (f?.ruas) { const traco = (L, w, cor) => { x.beginPath(); L.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineWidth = w * 2; x.strokeStyle = cor; x.stroke(); }; for (const t of f.trilhas()) traco(t.L, t.w, '#e3c08c'); for (const [t, w, L] of f.ruas) traco(L, w, t === 2 ? '#f2f8fa' : '#c3d5de'); }
  for (const o of colliders) if (o.piso) caixa(o, '#e6f2f7', '#b9d3de');
  for (const o of colliders) { // obstáculos no chão; o que flutua fica de fora
    if (o.s || o.y1 - o.y0 < 1.2 || o.y0 > Math.max(0, heightAt(o.x, o.z)) + 3.2) continue;
    if (o.q) { if (!o.piso) caixa(o, o.y1 > heightAt(o.x, o.z) + 2.6 ? '#4f9dbd' : '#8fc3d8', '#2f7f9f'); continue; }
    if (o.w) { x.beginPath(); o.w.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineWidth = 1.9; x.strokeStyle = '#3c86a8'; x.stroke(); x.lineWidth = 1; x.strokeStyle = '#d8f6ff'; x.stroke(); }
    else { const arvore = !!o.tp; x.beginPath(); x.arc(o.x, o.z, Math.max(.8, arvore ? o.r * 2.4 : o.r), 0, TAU); x.fillStyle = arvore ? '#3f9a3a' : '#f7fbfd'; x.fill(); x.lineWidth = .4; x.strokeStyle = arvore ? '#2d7a33' : '#6c93a6'; x.stroke(); }
  }
  return c;
}
export class Mapa {
  constructor(el) { this.el = el; this.x = el.getContext('2d'); this.t = 0; this.id = 0; this.fundos = []; }
  troca(id, f) { this.id = id; this.f = f; }
  // P: jogador; yaw: para onde a câmera olha; L: pontos { x, z, cor, r, a (0 a 1), preso (fica na borda quando está longe), dir (seta) }; T: tanques
  desenha(dt, P, yaw, L, T) {
    if ((this.t -= dt) > 0) return; this.t = 1 / 40; const { el, x } = this, n = Math.round(el.clientWidth * Math.max(2, devicePixelRatio || 1)) /* sempre com folga de pontos, em qualquer nível gráfico: custa pouco e as bordas giram sem serrilhado */ || 0; if (!n) return; if (el.width !== n) el.width = el.height = n; this.fundo = this.fundos[this.id] ||= pinta(this.f); const ALCANCE = this.f?.grande ? AMPLO : PERTO;
    const m = n / 2, k = m / ALCANCE, R = m * .9; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, n, n); x.save(); x.beginPath(); x.arc(m, m, m, 0, TAU); x.clip(); x.fillStyle = '#42b2e2'; x.fillRect(0, 0, n, n); x.imageSmoothingQuality = 'high';
    x.translate(m, m); x.rotate(yaw); x.scale(k, k); x.translate(-P.x, -P.z); x.drawImage(this.fundo, -LADO / 2, -LADO / 2, LADO, LADO);
    for (const t of T) { if (Math.abs(t.x - P.x) > ALCANCE + 4 || Math.abs(t.z - P.z) > ALCANCE + 4) continue; x.beginPath(); x.arc(t.x, t.z, t.r, 0, TAU); x.fillStyle = t.alive ? '#23b4ea' : '#23b4ea55'; x.fill(); x.lineWidth = .7; x.strokeStyle = '#fff'; x.stroke(); }
    x.restore(); { const v = x.createLinearGradient(0, 0, 0, n); v.addColorStop(0, '#ffffff70'); v.addColorStop(.46, '#ffffff12'); v.addColorStop(.5, '#ffffff00'); x.fillStyle = v; x.beginPath(); x.ellipse(m, m * .62, m * .86, m * .58, 0, 0, TAU); x.fill(); } // brilho de vidro
    const c = Math.cos(yaw), s = Math.sin(yaw), u = n / 180;
    for (const o of L) {
      const dx = o.x - P.x, dz = o.z - P.z; let a = (dx * c - dz * s) * k, b = (dx * s + dz * c) * k; const d = Math.hypot(a, b); if (d > R) { if (!o.preso) continue; a *= R / d; b *= R / d; } const r = o.r * u * (d > R ? .75 : 1);
      x.globalAlpha = o.a ?? 1; x.fillStyle = o.cor; x.strokeStyle = '#fff'; x.lineWidth = 1.6 * u; x.beginPath(); if (o.dir !== undefined) seta(x, m + a, m + b, r * 1.35, yaw - o.dir); else if (o.cruz) { const q = r * .36; x.rect(m + a - r, m + b - q, r * 2, q * 2); x.rect(m + a - q, m + b - r, q * 2, r * 2); } else x.arc(m + a, m + b, r, 0, TAU); if (!o.cruz) x.stroke(); x.fill();
    }
    x.globalAlpha = 1; x.fillStyle = '#0f8fd0'; x.strokeStyle = '#fff'; x.lineWidth = 2 * u; x.beginPath(); seta(x, m, m, 8 * u, 0); x.stroke(); x.fill();
  }
}
// giro: 0 aponta para cima, no sentido do relógio
function seta(x, a, b, r, giro) { const c = Math.cos(giro), s = Math.sin(giro), p = (u, v) => [a + u * c - v * s, b + u * s + v * c]; x.moveTo(...p(0, -r)); x.lineTo(...p(r * .75, r * .8)); x.lineTo(...p(0, r * .4)); x.lineTo(...p(-r * .75, r * .8)); x.closePath(); }
export const some = t => Math.max(0, Math.min(1, (SOME - t) / .9)); // quanto do ponto de um tiro resta, t segundos depois
