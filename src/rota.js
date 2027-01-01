/* Caminhos dos bots do Versus. Ao contrário de caminho.js, que só conhece o chão, aqui cada casa da grade pode ter vários andares: terraços,
   pontes, o piso de baixo. As casas vizinhas se ligam por passo, por pulo (até SOBE) ou por queda, e a busca é um A*. */
import { cabos, colliders, groundAt, heightAt, lim, pads, radAt, rel } from './world.js';

const SOBE = 2.1, CAI = 7, LARG = .42, ALT = 1.9, B = 4; // metros: quanto se sobe num pulo; quanto se desce de uma vez; corpo; lado do balde de obstáculos
const VIZ = [[1, 0], [0, 1], [1, 1], [1, -1]], feitas = new WeakMap(), chaveJardim = {};
export class Rota {
  constructor(alcance, passo, lados = [alcance, alcance], teto = 16) { // teto: a altura de onde se procura o chão
    this.pressa = lados[0] > 90 ? 1.5 : 1; // num mapa grande a busca é mais direta: aceita um caminho um pouco mais longo para responder logo
    this.C = passo; this.N = 2 * Math.ceil(alcance / passo) + 1; this.M = (this.N - 1) / 2 * passo; this.x = []; this.z = []; this.h = []; this.custo = []; this.liga = []; this.casa = Array.from({ length: this.N * this.N }, () => []);
    this.balde = new Map(); this.todos = colliders.slice(); for (const c of this.todos) { const r = c.r + LARG + .3; for (let i = Math.floor((c.x - r) / B); i <= Math.floor((c.x + r) / B); i++) for (let j = Math.floor((c.z - r) / B); j <= Math.floor((c.z + r) / B); j++) { const k = i * 1000 + j; if (!this.balde.has(k)) this.balde.set(k, []); this.balde.get(k).push(c); } }
    for (let i = 0; i < this.N; i++) for (let j = 0; j < this.N; j++) {
      const x = i * passo - this.M, z = j * passo - this.M; if (Math.abs(x) > lados[0] + 1 || Math.abs(z) > lados[1] + 1 || Math.hypot(x, z) > lim.r - 1) continue; let y = teto;
      for (let n = 0; n < 6; n++) { const g = groundAt(x, z, y, 0, this.perto(x, z)); if (this.livre(x, g.h, z)) { const a = this.x.length; this.x.push(x); this.z.push(z); this.h.push(g.h); this.custo.push(g.water ? lados[0] > 90 ? 16 : 4 : pads.some(p => Math.hypot(p.x - x, p.z - z) < p.r + .3 && Math.abs(p.y - g.h) < 1) || cabos.some(c => [c.a, c.b].some(q => Math.hypot(q.x - x, q.z - z) < 1.9 && Math.abs(q.y - g.h) < 1)) ? 6 : 0); this.liga.push([]); this.casa[i * this.N + j].push(a); } if (g.water || g.h >= y) break; y = g.h - .05; }
    }
    for (let i = 0; i < this.N; i++) for (let j = 0; j < this.N; j++) for (const a of this.casa[i * this.N + j]) for (const [u, v] of VIZ) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= this.N || J >= this.N) continue; for (const b of this.casa[I * this.N + J]) this.une(a, b); }
    for (const c of cabos) for (const [q, s] of [[c.a, c.sai[1]], [c.b, c.sai[0]]]) { const a = this.casaDe(q), b = this.casaDe(s); if (a >= 0 && b >= 0) this.liga[a].push([b, c.L * .45 + 4]); } // o bondinho: entra pelo aro, sai do outro lado
    const n = this.x.length; this.g = new Float32Array(n); this.de = new Int32Array(n); this.vez = new Uint32Array(n); this.fim = new Uint32Array(n); this.v = 0;
    // só serve de destino o que está ligado à maior região
    const reg = new Int32Array(n).fill(-1); let maior = []; for (let s = 0; s < n; s++) { if (reg[s] >= 0) continue; const L = [s]; reg[s] = s; for (const a of L) for (const [b] of this.liga[a]) if (reg[b] < 0) { reg[b] = s; L.push(b); } if (L.length > maior.length) maior = L; } this.bons = maior.filter(a => !this.custo[a]); this.reg = reg; this.maior = reg[maior[0]];
  }
  perto(x, z) { return this.balde.get(Math.floor(x / B) * 1000 + Math.floor(z / B)) || []; }
  // o corpo cabe de pé aqui? A mesma conta com que ele é empurrado para fora das coisas
  livre(x, y, z) {
    for (const c of this.perto(x, z)) { const o = rel(c, x, z); if (c.s) { const cy = Math.min(Math.max(c.y, y + LARG), y + ALT - LARG); if (Math.hypot(o.dx, cy - c.y, o.dz) < c.r + LARG) return false; } else if (y < c.y1 - .5 && y + ALT > c.y0 && Math.hypot(o.dx, o.dz) < radAt(c, y + ALT / 2) + LARG) return false; } return true;
  }
  une(a, b) {
    const { x, z, h } = this, dh = h[b] - h[a], alto = Math.max(h[a], h[b]), l = Math.hypot(x[b] - x[a], z[b] - z[a]); if (Math.abs(dh) > CAI) return;
    for (const k of this.C > 1.2 ? [.25, .5, .75] : [.5]) if (!this.livre(x[a] + (x[b] - x[a]) * k, alto, z[a] + (z[b] - z[a]) * k)) return; if (Math.abs(dh) > .5 && !this.livre(dh > 0 ? x[a] : x[b], alto, dh > 0 ? z[a] : z[b])) return; // espaço para subir ou cair
    const c = d => l + (d > .5 ? 2 + d : d < -.5 ? 1 : 0); if (dh <= SOBE) this.liga[a].push([b, c(dh) + this.custo[b]]); if (-dh <= SOBE) this.liga[b].push([a, c(-dh) + this.custo[a]]);
  }
  // a casa mais perto de um ponto, sem olhar se ela tem saída
  casaDe(p) { let m = -1, mn = 4; const i = Math.round((p.x + this.M) / this.C), j = Math.round((p.z + this.M) / this.C); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const a of this.casa[(i + u) * this.N + j + v] || []) { const d = Math.hypot(this.x[a] - p.x, this.z[a] - p.z) + Math.abs(this.h[a] - p.y) * 2; if (d < mn) { mn = d; m = a; } } return m; }
  // a casa em que se está, ou a mais próxima
  no(p, raio = 3) {
    const i = Math.round((p.x + this.M) / this.C), j = Math.round((p.z + this.M) / this.C); let m = -1, mn = 1e9;
    for (let r = 0; r <= raio && (m < 0 || r < 2); r++) for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r || i + u < 0 || j + v < 0 || i + u >= this.N || j + v >= this.N) continue; for (const a of this.casa[(i + u) * this.N + j + v]) { const dh = this.h[a] - p.y, d = Math.hypot(this.x[a] - p.x, this.z[a] - p.z) + (dh > .6 ? dh * 4 : Math.abs(dh) * 1.2) + (this.reg[a] === this.maior ? 0 : 6); if (d < mn) { mn = d; m = a; } } } return m;
  }
  // lista de casas de p a q, sem a primeira; null se não há caminho
  acha(p, q) {
    const ini = this.no(p), alvo = this.no(q, 6); if (ini < 0 || alvo < 0) return null; const v = ++this.v, { g, de, vez, fim, x, z } = this, h = a => Math.hypot(x[a] - x[alvo], z[a] - z[alvo]) * this.pressa, H = [[h(ini), ini]]; g[ini] = 0; vez[ini] = v; de[ini] = -1;
    const poe = e => { let i = H.push(e) - 1; while (i) { const k = (i - 1) >> 1; if (H[k][0] <= e[0]) break; H[i] = H[k]; i = k; } H[i] = e; }, tira = () => { const t = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++; if (H[k][0] >= e[0]) break; H[i] = H[k]; i = k; } H[i] = e; } return t; };
    while (H.length) { const a = tira()[1]; if (fim[a] === v) continue; fim[a] = v; if (a === alvo) { const L = []; for (let k = a; k !== ini; k = de[k]) L.push(k); return L.reverse(); } for (const [b, c] of this.liga[a]) { const t = g[a] + c; if (vez[b] !== v || t < g[b]) { vez[b] = v; g[b] = t; de[b] = a; poe([t + h(b), b]); } } }
    return null;
  }
  // dá para ir reto de p até a casa b, sem mudar de andar?
  reto(p, b) { const X = this.x[b], Z = this.z[b], y = this.h[b]; if (Math.abs(y - p.y) > .35) return false; const l = Math.hypot(X - p.x, Z - p.z), n = Math.ceil(l / .6); for (let k = 1; k < n; k++) { const x = p.x + (X - p.x) * k / n, z = p.z + (Z - p.z) * k / n; if (!this.livre(x, y, z) || Math.abs(groundAt(x, z, y + .2, .3, this.perto(x, z)).h - y) > .5) return false; } return true; }
  // n lugares no térreo, o primeiro perto de (x, z) e cada um dos outros o mais longe possível dos anteriores
  espalha(n, x, z) {
    const L = this.bons.filter(a => Math.abs(groundAt(this.x[a], this.z[a], heightAt(this.x[a], this.z[a]) + 1).h - this.h[a]) < .1 && VIZ.every(([u, v]) => this.livre(this.x[a] + u * .8, this.h[a], this.z[a] + v * .8) && this.livre(this.x[a] - u * .8, this.h[a], this.z[a] - v * .8))), d = L.map(a => -Math.hypot(this.x[a] - x, this.z[a] - z)), R = [];
    for (let k = 0; k < n && L.length; k++) { let m = 0; for (let i = 1; i < L.length; i++) if (d[i] > d[m]) m = i; const e = L[m]; R.push([this.x[e], this.z[e]]); for (let i = 0; i < L.length; i++) { const l = Math.hypot(this.x[L[i]] - this.x[e], this.z[L[i]] - this.z[e]); d[i] = k ? Math.min(d[i], l) : l; } } return R;
  }
  sorteia() { return this.bons[Math.random() * this.bons.length | 0]; }
  ponto(a, o) { return o.set(this.x[a], this.h[a], this.z[a]); }
}
// feita uma vez por mapa; no jardim, só a parte central, com casas maiores
export function rotaDe(arena) { const k = arena || chaveJardim; if (!feitas.has(k)) feitas.set(k, arena ? new Rota(Math.max(...arena.lados) + 1, arena.grande ? 2 : 1, arena.lados, arena.teto) : new Rota(58, 1.4)); return feitas.get(k); }
