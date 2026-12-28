// Retículas em SVG (coordenadas em px a partir do centro). Classes: u/d/e/r afastam pela dispersão; z escala com ela.
const svg = s => `<svg viewBox="-150 -150 300 300">${s}</svg>`, L = (a, b, c, d, k = '') => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${k}"/>`, dot = (r = 2, k = 'f') => `<circle r="${r}" class="${k}"/>`;
const arc = (r, a, b, k = '') => { const p = t => [Math.cos(t * Math.PI / 180) * r, Math.sin(t * Math.PI / 180) * r].map(v => v.toFixed(2)); return `<path d="M${p(a)}A${r} ${r} 0 0 1 ${p(b)}" class="${k}"/>`; };
const four = f => [0, 90, 180, 270].map(f).join('');
// luneta: 100 unidades = raio útil da lente
const marks = [12, 24, 36, 48].map((v, i) => L(-v, -2, -v, 2) + L(v, -2, v, 2) + L(-(7 - i), v, 7 - i, v) + `<text x="${9 - i}" y="${v + 1.4}">${(i + 1) * 50}</text>` + L(-1.5, -v, 1.5, -v)).join('') + [6, 18, 30, 42].map(v => L(-v, -1, -v, 1) + L(v, -1, v, 1) + L(-1.5, v, 1.5, v)).join('');
export const RETICLES = [
  svg(dot(2.2) + `<g class="z" style="--m:.55">${four(a => arc(20, a + 18, a + 72))}</g>`), // Gota: anel fino aberto
  svg(dot(1.8) + `<g class="z" style="--m:.7"><g class="gira">${[0, 60, 120, 180, 240, 300].map((a, i) => arc(14, a, a + 32, i % 2 ? 'l' : '')).join('')}</g></g>`), // Esguicho: jato girando
  svg(dot(1.8, 'lf') + `<g class="u">${L(0, -5, 0, -14)}</g><g class="d">${L(0, 5, 0, 14)}</g><g class="e">${L(-5, 0, -14, 0)}</g><g class="r">${L(5, 0, 14, 0)}</g>`), // Maré: cruz que abre
  svg(`<g class="e"><path d="M-8 -11L-15 0L-8 11"/></g><g class="r"><path d="M8 -11L15 0L8 11"/></g>${dot(2)}` + [-9, 0, 9].map((x, i) => `<circle cx="${x}" cy="22" r="2.6" class="a b${i + 1}" style="fill:#5fe6ff"/>`).join('')), // Pulso: um ponto por tiro da rajada
  svg(dot(2) + `<g class="z" style="--m:.8;stroke-width:2.8">${four(a => arc(20, a + 22, a + 68))}</g>` + `<g class="z" style="--m:.8">${four(a => arc(26, a - 8, a + 8, 'a'))}</g>`), // Hydro: anel duplo compacto
  svg(`<path d="M0 -4L4 0L0 4L-4 0Z"/><g class="e">${L(-8, 0, -24, 0)}</g><g class="r">${L(8, 0, 24, 0)}</g>`), // sniper no quadril: pouca ajuda, de propósito
  svg(dot(1.8) + `<g class="z" style="--m:.8">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `<circle cx="${(Math.cos(a) * 20).toFixed(1)}" cy="${(Math.sin(a) * 20).toFixed(1)}" r="2.6" class="a"/>`; }).join('')}</g>`), // bolhas em roda
  svg(dot(2.4, 'a') + `<g class="z" style="--m:.7">${[45, 135, 225, 315].map(a => arc(26, a - 22, a + 22)).join('')}</g>` + L(0, 34, 0, 44) + L(-5, 38, 5, 38) + L(-3, 44, 3, 44)), // foguete: roda larga e marcas da queda
  svg(dot(2) + `<g class="e"><path d="M-9 -9Q-15 0 -9 9"/></g><g class="r"><path d="M9 -9Q15 0 9 9"/></g>`), // faca: dois cortes
  svg(dot(2) + `<path d="M-13 -12Q0 -17 13 -12V2Q12 12 0 18Q-12 12 -13 2Z"/>`), // escudo
];
RETICLES.dot = svg('<circle r="3.4" class="rubi"/>');
RETICLES.holo = svg(`<g class="rubi l"><circle r="24"/>${[0, 90, 180, 270].map(a => `<path d="M0 -24V-30" transform="rotate(${a})"/>`).join('')}</g><circle r="2.4" class="rubi"/>`);
RETICLES.luneta = `<svg viewBox="-100 -100 200 200">${L(-88, 0, -52, 0, 't') + L(52, 0, 88, 0, 't') + L(0, 52, 0, 88, 't') + L(-52, 0, -4, 0) + L(4, 0, 52, 0) + L(0, 4, 0, 52) + L(0, -88, 0, -4) + marks}<circle r="3" class="c"/><circle r=".7" class="cf"/></svg><p id="rx"></p><p id="rd"></p><div class="bar blue"><span id="rw"></span></div>`;
