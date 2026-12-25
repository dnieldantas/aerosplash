// Texturas geradas por código, todas repetíveis sem emenda.
import * as THREE from 'three';
let sd = 91; const R = () => (sd = (sd * 48271) % 2147483647) / 2147483647, RR = (a, b) => a + (b - a) * R();
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 3; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
// normal a partir da luminosidade (claro = alto)
function normalFrom(c, k) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, [o, x] = cv(w, h), im = x.createImageData(w, h), L = (i, j) => { const q = (((j + h) % h) * w + (i + w) % w) * 4; return (s[q] + s[q + 1] * 2 + s[q + 2]) / 1020; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (L(i - 1, j) - L(i + 1, j)) * k, dy = (L(i, j - 1) - L(i, j + 1)) * k, l = Math.hypot(dx, dy, 1), q = (j * w + i) * 4; im.data[q] = (dx / l * .5 + .5) * 255; im.data[q + 1] = (-dy / l * .5 + .5) * 255; im.data[q + 2] = (1 / l * .5 + .5) * 255; im.data[q + 3] = 255; }
  x.putImageData(im, 0, 0); return tex(o, false);
}
export function grassTex(n = 1024) {
  const [c, x] = cv(n); x.fillStyle = '#26470f'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  const N = 60000;
  for (let i = 0; i < N; i++) { // lâminas do fundo escuro até as pontas claras
    const k = i / N, a = R() * 6.283, l = RR(7, 17), px = R() * n, py = R() * n, ex = Math.cos(a) * l, ey = Math.sin(a) * l, b = RR(-3, 3), hue = RR(88, 108) - k * 5, li = 17 + k * 19 + RR(-4, 5);
    x.strokeStyle = R() < .012 ? `hsl(${RR(54, 66)},42%,${li + 10}%)` : `hsl(${hue},${RR(56, 72)}%,${li}%)`; x.lineWidth = RR(1.2, 2.4);
    for (const ox of [0, px + ex < 40 ? n : px + ex > n - 40 ? -n : 0]) for (const oy of [0, py + ey < 40 ? n : py + ey > n - 40 ? -n : 0]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + ex * .5 - ey / l * b, py + oy + ey * .5 + ex / l * b, px + ox + ex, py + oy + ey); x.stroke(); if (!ox && !oy) continue; }
  }
  return { map: tex(c), normal: normalFrom(c, 4) };
}
export function leafTex(n = 256) {
  const [c, x] = cv(n); x.clearRect(0, 0, n, n);
  for (let i = 0; i < 46; i++) { const k = i / 46, a = R() * 6.283, d = Math.sqrt(R()) * n * .36, l = RR(30, 46), w = l * RR(.36, .5); x.save(); x.translate(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d); x.rotate(a + RR(-.8, .8)); const g = x.createLinearGradient(0, -w / 2, 0, w / 2), h = RR(82, 108), li = 24 + k * 22; g.addColorStop(0, `hsl(${h},68%,${li + 9}%)`); g.addColorStop(.5, `hsl(${h},70%,${li}%)`); g.addColorStop(1, `hsl(${h + 6},70%,${li - 7}%)`); x.fillStyle = g; x.beginPath(); x.moveTo(-l / 2, 0); x.quadraticCurveTo(0, -w, l / 2, 0); x.quadraticCurveTo(0, w, -l / 2, 0); x.fill(); x.strokeStyle = `hsla(${h - 12},60%,${li + 20}%,.8)`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(-l / 2, 0); x.lineTo(l / 2, 0); x.stroke(); x.restore(); }
  // cor também fora das folhas, para o mipmap não criar borda preta
  const im = x.getImageData(0, 0, n, n), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 62; d[i + 1] = 118; d[i + 2] = 26; d[i + 3] = 1; } x.putImageData(im, 0, 0);
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
export function barkTex(n = 256) {
  const [c, x] = cv(n); x.fillStyle = '#6b4a2e'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) { const px = R() * n, py = R() * n, l = RR(20, 80), li = RR(14, 46); x.strokeStyle = `hsla(${RR(22, 34)},${RR(25, 42)}%,${li}%,.6)`; x.lineWidth = RR(1, 5); for (const oy of [0, -n]) { x.beginPath(); x.moveTo(px, py + oy); x.bezierCurveTo(px + RR(-5, 5), py + oy + l * .3, px + RR(-5, 5), py + oy + l * .6, px + RR(-3, 3), py + oy + l); x.stroke(); } }
  const map = tex(c), normal = normalFrom(c, 4); map.repeat.set(2, 2); normal.repeat.set(2, 2); return { map, normal };
}
// painéis de vidro: cada um levemente torto, como em fachada real
export function panelTex(n = 512, k = 8) {
  const [c, x] = cv(n), [m, y] = cv(n), s = n / k; x.fillStyle = '#9fb2bd'; x.fillRect(0, 0, n, n); y.fillStyle = 'rgb(128,128,255)'; y.fillRect(0, 0, n, n);
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const li = RR(15, 31), g = x.createLinearGradient(0, j * s, 0, (j + 1) * s); g.addColorStop(0, `hsl(${RR(198, 208)},82%,${li + 12}%)`); g.addColorStop(1, `hsl(${RR(200, 212)},85%,${li}%)`); x.fillStyle = g; x.fillRect(i * s + 2.5, j * s + 2.5, s - 5, s - 5); y.fillStyle = `rgb(${128 + RR(-9, 9)},${128 + RR(-9, 9)},254)`; y.fillRect(i * s + 2.5, j * s + 2.5, s - 5, s - 5); }
  return { map: tex(c), normal: tex(m, false) };
}
// folha de palmeira: nervura central com folíolos
export function frondTex(w = 512, h = 128) {
  const [c, x] = cv(w, h); x.clearRect(0, 0, w, h); x.lineCap = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const k = i / 46, px = 8 + k * (w - 30), l = (h * .47) * Math.sin(Math.PI * Math.min(1, .16 + k * .86)) + 6, li = RR(22, 40); x.strokeStyle = `hsl(${RR(80, 104)},${RR(55, 70)}%,${li}%)`; x.lineWidth = RR(4, 7) * (1 - k * .4); x.beginPath(); x.moveTo(px, h / 2); x.quadraticCurveTo(px + l * .35, h / 2 + s * l * .5, px + l * .62, h / 2 + s * l); x.stroke(); }
  x.strokeStyle = 'hsl(66,45%,46%)'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w - 12, h / 2); x.stroke();
  const im = x.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 66; d[i + 1] = 112; d[i + 2] = 28; d[i + 3] = 1; } x.putImageData(im, 0, 0);
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
