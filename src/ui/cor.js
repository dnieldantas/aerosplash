/* Seletor de cor: um quadrado com todas as intensidades de um matiz (saturação na horizontal, brilho na vertical) e uma barra com todos os matizes, além do código da cor.
   Enquanto se arrasta, o boneco muda na hora; ao soltar, a cor é guardada e vai para a sala. Setas e controle movem a marca; Enter ou A passa ao próximo. */
const $ = id => document.getElementById(id), lim = v => Math.min(1, Math.max(0, v)), texto = n => '#' + n.toString(16).padStart(6, '0').toUpperCase();
const deHsv = (h, s, v) => [5, 3, 1].reduce((n, k) => { const q = (k + h * 6) % 6; return n * 256 + Math.round(255 * (v - v * s * Math.max(0, Math.min(q, 4 - q, 1)))); }, 0);
const paraHsv = n => { const r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, v = Math.max(r, g, b), d = v - Math.min(r, g, b); return [d ? ((v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6 + 1) % 1 : null, v ? d / v : 0, v]; };
export class Seletor {
  constructor(ui) {
    this.ui = ui; this.hsv = [0, 0, 0]; const Q = $('vquadro'), M = $('vmatiz'), T = $('vhex');
    const arrasta = (e, f) => { const anda = ev => { const r = e.getBoundingClientRect(); f(lim((ev.clientX - r.x) / r.width), lim((ev.clientY - r.y) / r.height)); this.prova(); };
      e.onpointerdown = ev => { if (ev.button) return; e.setPointerCapture(ev.pointerId); e.onpointermove = anda; anda(ev); }; e.onpointerup = e.onpointercancel = () => { if (e.onpointermove) { e.onpointermove = null; this.guarda(); } }; };
    arrasta(Q, (x, y) => { this.hsv[1] = x; this.hsv[2] = 1 - y; }); arrasta(M, (x, y) => { this.hsv[0] = Math.min(.9999, y); });
    Q.passa = (dx, dy) => { this.hsv[1] = lim(this.hsv[1] + dx * .04); this.hsv[2] = lim(this.hsv[2] - dy * .04); this.tecla(); }; M.passa = (dx, dy) => { this.hsv[0] = (this.hsv[0] + (dy || dx) * .02 + 1) % 1; this.tecla(); };
    Q.onclick = e => { if (!e.detail) M.focus(); }; M.onclick = e => { if (!e.detail) T.focus(); }; // só Enter ou o botão do controle: o clique do mouse já escolheu a cor
    T.oninput = () => { const m = /^#?([0-9a-f]{6})$/i.exec(T.value.trim()); if (m) { this.le(parseInt(m[1], 16)); this.prova(false); this.guarda(); } }; T.onblur = () => this.pinta();
    $('vauto').onclick = () => { ui.audio.select(); ui.act('mudaCor', null); this.abre(); }; $('vsorte').onclick = () => { ui.audio.select(); this.le(ui.act('corViva')); this.prova(); this.guarda(); };
  }
  le(n) { const [h, s, v] = paraHsv(n); this.hsv = [h ?? this.hsv[0], s, v]; } // cinza não tem matiz: a barra fica onde estava
  get cor() { return deHsv(...this.hsv); }
  abre() { this.le(this.ui.act('meuHex')); this.pinta(); }
  prova(escreve = true) { this.ui.act('provaCor', this.cor); this.pinta(escreve); }
  guarda() { clearTimeout(this.t); this.t = 0; this.ui.act('mudaCor', this.cor); }
  tecla() { this.prova(); clearTimeout(this.t); this.t = setTimeout(() => this.guarda(), 250); }
  fecha() { if (this.t) this.guarda(); }
  pinta(escreve = true) {
    const [h, s, v] = this.hsv, c = texto(this.cor), Q = $('vquadro'), M = $('vmatiz'); Q.style.setProperty('--m', texto(deHsv(h, 1, 1))); Q.style.setProperty('--x', s * 100 + '%'); Q.style.setProperty('--y', (1 - v) * 100 + '%'); M.style.setProperty('--y', h * 100 + '%'); $('vcor').style.setProperty('--c', c);
    Q.setAttribute('aria-label', `Shade, ${c}`); M.setAttribute('aria-label', `Hue, ${Math.round(h * 360)} degrees`); if (escreve) $('vhex').value = c;
  }
}
