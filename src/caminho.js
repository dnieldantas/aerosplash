/* Caminhos dos inimigos. Uma grade cobre a ilha e, para cada tamanho de corpo, guarda onde ele cabe. De tempos em tempos a distância
   até o jogador se espalha por ela (campo de fluxo); cada inimigo desce esse campo e, com o trajeto livre, vai reto. */
import { colliders, groundAt, heightAt } from './world.js';

const C = 1.2, N = 168, M = N * C / 2, INF = 65535, FOLGA = .5, ix = x => Math.floor((x + M) / C), em = i => (i + .5) * C - M;
const VIZ = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
let solo = null, sobre = null; // altura do chão em cada casa; 1 se o chão é uma peça, e não o terreno
function chao() { solo = new Float32Array(N * N); sobre = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = em(i), z = em(j), t = Math.max(0, heightAt(x, z)), h = groundAt(x, z, t + .6).h; solo[j * N + i] = h; sobre[j * N + i] = +(h > t + .1); } }
class Mapa {
  constructor(rad, alt) { this.rad = rad; this.alt = alt; this.n = new Uint8Array(N * N); this.f = new Uint8Array(N * N); /* n: não cabe; f: raspa em algo, só passa se não houver outro jeito */ this.d = new Uint16Array(N * N); this.off = colliders.map(() => true); this.casa = -1; this.t = -9; }
  // soma ou retira uma peça das casas onde o corpo encostaria nela
  peca(c, s) {
    const R = c.r + this.rad + FOLGA + C, i0 = Math.max(0, ix(c.x - R)), i1 = Math.min(N - 1, ix(c.x + R)), j0 = Math.max(0, ix(c.z - R)), j1 = Math.min(N - 1, ix(c.z + R));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = j * N + i; if (this.toca(c, em(i), em(j), solo[a], this.rad + FOLGA)) { this.f[a] += s; if (this.toca(c, em(i), em(j), solo[a], this.rad)) this.n[a] += s; } }
  }
  toca(c, x, z, h, rad) {
    if (c.s) { const y = Math.min(Math.max(c.y, h + rad), h + this.alt - rad); return Math.hypot(x - c.x, y - c.y, z - c.z) < c.r + rad; }
    if (h >= c.y1 - .5 || h + this.alt <= c.y0) return false; if (!c.w) return Math.hypot(x - c.x, z - c.z) < c.r * (c.tp ? 1 - c.tp * Math.min(1, Math.max(0, (h + this.alt / 2 - c.y0) / (c.y1 - c.y0))) : 1) + rad;
    for (let k = 0; k < c.w.length - 1; k++) { const [a, b] = c.w[k], ex = c.w[k + 1][0] - a, ez = c.w[k + 1][1] - b, u = Math.min(1, Math.max(0, ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez))); if (Math.hypot(x - a - ex * u, z - b - ez * u) < c.t + rad) return true; } return false;
  }
  livre(i, j) { return i >= 0 && j >= 0 && i < N && j < N && !this.n[j * N + i]; }
  // passo de a para b: descer sempre dá; subir numa peça, só até a altura de um degrau
  passa(a, b) { return !sobre[b] || solo[b] - solo[a] < .5; }
  reto(x0, z0, x1, z1) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / (C * .5)); let a = -1, sai = true; for (let k = 0; k <= n; k++) { const i = ix(x0 + (x1 - x0) * k / n), j = ix(z0 + (z1 - z0) * k / n), q = j * N + i; if (q === a) continue; if (k && !this.livre(i, j)) return false; if (!this.f[q]) sai = false; else if (!sai) return false; if (a >= 0 && !this.passa(a, q)) return false; a = q; } return true; }
  // refaz o campo quando o jogador muda de casa, no máximo duas vezes por segundo
  campo(P, t) {
    for (let k = 0; k < colliders.length; k++) { const o = !!colliders[k].off; if (o !== this.off[k]) { this.off[k] = o; this.peca(colliders[k], o ? -1 : 1); this.casa = -1; } } // tanques quebram e voltam
    const pi = ix(P.x), pj = ix(P.z), casa = pj * N + pi; if (casa === this.casa || (t - this.t < .5 && t >= this.t && this.casa >= 0)) return; this.casa = casa; this.t = t; const d = this.d.fill(INF), fila = [[]];
    for (let r = 0; r < 9 && !fila[0].length; r++) for (let j = pj - r; j <= pj + r; j++) for (let i = pi - r; i <= pi + r; i++) if (Math.max(Math.abs(i - pi), Math.abs(j - pj)) === r && this.livre(i, j)) { d[j * N + i] = 0; fila[0].push(j * N + i); } // jogador onde o corpo não cabe: vale o lugar mais próximo
    for (let q = 0; q < fila.length && q < 1100; q++) { const l = fila[q]; if (!l) continue; for (const a of l) { if (d[a] !== q) continue; const i = a % N, j = (a - i) / N; for (const [x, y, w] of VIZ) { if (!this.livre(i + x, j + y) || (x && y && !(this.livre(i + x, j) && this.livre(i, j + y)))) continue; const b = a + y * N + x, e = q + w + (this.f[b] ? 25 : 0); if (e < d[b] && this.passa(b, a)) { d[b] = e; (fila[e] ||= []).push(b); } } } }
  }
  // ponto para onde andar: desce o campo e mira a casa mais distante que dá para alcançar em linha reta. null: sem caminho
  rumo(p) {
    let i = ix(p.x), j = ix(p.z); if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return null; const d = this.d;
    if (d[j * N + i] === INF) { let b = INF, bi = i, bj = j; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const X = i + x, Y = j + y; if (X < 0 || Y < 0 || X >= N || Y >= N || d[Y * N + X] === INF) continue; const q = Math.hypot(x, y) * 100 + d[Y * N + X] * .1; if (q < b) { b = q; bi = X; bj = Y; } } return b === INF ? null : [em(bi), em(bj)]; } // encostado: volta à casa livre mais próxima
    let r = null; for (let k = 0; k < 14; k++) { const a = j * N + i; let b = d[a], bi = -1, bj = 0; for (const [x, y] of VIZ) { const X = i + x, Y = j + y; if (!this.livre(X, Y) || (x && y && !(this.livre(X, j) && this.livre(i, Y))) || !this.passa(a, Y * N + X)) continue; if (d[Y * N + X] < b) { b = d[Y * N + X]; bi = X; bj = Y; } } if (bi < 0) break; i = bi; j = bj; if (k > 1 && !this.reto(p.x, p.z, em(i), em(j))) break; r = [em(i), em(j)]; } return r;
  }
}
const mapas = {};
// um mapa por tamanho de corpo
export const mapa = s => { if (!solo) chao(); return mapas[s] ||= new Mapa(.4 * s + .05, 1.9 * s); };
// feito no carregamento, para a primeira onda não engasgar
export const prepara = (tamanhos, P) => { for (const s of new Set(tamanhos)) mapa(s).campo(P, performance.now() / 1000); };
