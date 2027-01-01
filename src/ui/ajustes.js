/* Páginas de Settings. Um ajuste novo é uma linha em AJUSTES, com o que ele faz em `aplica`, em main.js; o valor fica no localStorage com o mesmo id.
   min/max/passo: barra; lista: opções que se alternam. un: como o número aparece */
import { ACOES, VAGAS, RESERVADAS, liga, mapa, nomeBotao, nomeTecla, normal, restaura } from '../comandos.js';
const $ = id => document.getElementById(id), pc = v => Math.round(v * 100) + '%', vezes = v => (+v).toFixed(2).replace(/0$/, '');
const vol = (id, nome, v = 1, max = 1.5) => ({ id, nome, min: 0, max, passo: .05, v, un: pc });
export const AJUSTES = {
  game: [
    { id: 'sens', nome: 'Mouse sensitivity', min: .3, max: 2.5, passo: .05, v: 1, un: vezes }, { id: 'smira', nome: 'Aiming sensitivity', min: .3, max: 2, passo: .05, v: 1, un: pc }, { id: 'sluneta', nome: 'Scope sensitivity', min: .3, max: 2, passo: .05, v: 1, un: pc },
    { id: 'inverte', nome: 'Invert vertical look', lista: ['Off', 'On'], v: 0 }, { id: 'modomira', nome: 'Aim button', lista: ['Hold', 'Toggle'], v: 0 }, { id: 'visao', nome: 'Aim view', lista: ['First person', 'Third person'], v: 0 }, { id: 'mapa', nome: 'Minimap', lista: ['Off', 'On'], v: 1 }, { id: 'corret', nome: 'Reticle color', lista: ['White', 'Cyan', 'Lime', 'Yellow', 'Pink'], v: 0 },
  ],
  video: [
    { id: 'grafico', nome: 'Graphics quality', lista: ['Low', 'Medium', 'High'], v: 2 },    { id: 'campo', nome: 'Field of view', min: 60, max: 100, passo: 1, v: 72, un: v => v + '°' }, { id: 'cmove', nome: 'Camera motion', min: 0, max: 1.5, passo: .1, v: 1, un: pc }, { id: 'treme', nome: 'Screen shake', min: 0, max: 1.5, passo: .1, v: 1, un: pc }, { id: 'mblur', nome: 'Motion blur', min: 0, max: 1.5, passo: .1, v: 1, un: pc },
    { id: 'resol', nome: 'Resolution', lista: ['Auto', 'Low', 'Medium', 'High'], v: 0 }, { id: 'cheia', nome: 'Full screen', lista: ['Off', 'On'], v: 1, app: 1 }, { id: 'fps', nome: 'Show frame rate', lista: ['Off', 'On'], v: 0 },
  ],
  sound: [vol('vol', 'Master', .6, 1), vol('vol-musica', 'Music'), vol('vol-armas', 'Weapons'), vol('vol-inimigos', 'Enemies'), vol('vol-passos', 'Footsteps'), vol('vol-mar', 'Sea and board'), vol('vol-efeitos', 'Effects')],
  controller: [{ id: 'csens', nome: 'Stick sensitivity', min: .3, max: 2.5, passo: .05, v: 1, un: vezes }, { id: 'zona', nome: 'Dead zone', min: .05, max: .4, passo: .01, v: .14, un: pc }],
};
const TODOS = Object.values(AJUSTES).flat(), DE = Object.fromEntries(TODOS.map(a => [a.id, a])), ABAS = { game: 'Game', video: 'Video', sound: 'Sound', keyboard: 'Keyboard', controller: 'Controller' };
// valor guardado, sempre dentro do que o ajuste aceita
export const valor = id => { const a = DE[id], g = localStorage[id], n = g === undefined || g === '' ? NaN : +g; return !Number.isFinite(n) ? a.v : a.lista ? a.lista[n] ? n : a.v : Math.min(a.max, Math.max(a.min, n)); };

export class Ajustes {
  // aplica(id, valor, mexeu): o que muda no jogo; comandos(): os botões mudaram
  constructor(ui, aplica, comandos) {
    Object.assign(this, { ui, aplica, comandos, cap: null }); const tabs = $('settabs'), pags = $('setpags');
    for (const n in ABAS) { const t = document.createElement('button'), p = document.createElement('div'); t.dataset.tab = n; t.textContent = ABAS[n]; t.onclick = () => { ui.audio.select(); ui.tab(n); }; p.className = 'page'; p.id = 't-' + n; p.hidden = true; tabs.append(t); pags.append(p); for (const a of AJUSTES[n] || []) if (!a.app || window.aplicativo?.cheia) p.append(this.linha(a)); if (n === 'keyboard' || n === 'controller') { const d = document.createElement('div'); d.className = 'teclas'; p.append(d); } }
    $('setpadrao').onclick = () => ui.ask(`Reset ${ABAS[this.aba].toLowerCase()} settings?`, () => this.volta(this.aba));
    this.desenha(); for (const a of TODOS) if (!a.app) aplica(a.id, valor(a.id), false);
    // a próxima tecla ou o próximo clique vai para a vaga escolhida, sem chegar ao menu
    addEventListener('keydown', e => { if (!this.cap) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') return this.fecha(); if (e.code === 'Backspace' || e.code === 'Delete') return this.poe(null); if (this.cap.lado === 't') { const c = normal(e.code); c && !RESERVADAS.includes(c) ? this.poe(c) : this.diz('That key is reserved'); } }, true);
    addEventListener('mousedown', e => { if (!this.cap) return; e.preventDefault(); e.stopImmediatePropagation(); if (this.cap.lado === 't') { this.engole = true; this.poe('Mouse' + e.button); } else this.fecha(); }, true);
    for (const n of ['mouseup', 'click', 'auxclick']) addEventListener(n, e => { if (!this.engole) return; e.preventDefault(); e.stopImmediatePropagation(); if (n === 'mouseup') setTimeout(() => this.engole = false, 60); }, true); // o clique que virou comando não aperta nada no menu; ele chega logo depois de soltar
    addEventListener('blur', () => this.fecha());
  }
  linha(a) {
    const l = document.createElement('label'), s = document.createElement('span'); l.className = 'opt'; s.textContent = a.nome; l.append(s);
    if (a.lista) { const b = document.createElement('button'); b.id = a.id; b.className = 'cicla'; b.innerHTML = '<i></i><b></b><i></i>'; b.sync = () => { b.children[1].textContent = a.lista[this.le(a.id)]; b.setAttribute('aria-label', `${a.nome}: ${a.lista[this.le(a.id)]}`); }; b.passa = d => { const n = a.lista.length; this.muda(a.id, (this.le(a.id) + d + n) % n); }; b.onclick = e => { e.preventDefault(); this.ui.audio.tick(); b.passa(e.target === b.children[0] ? -1 : 1); }; l.append(b); b.sync(); }
    else { const i = document.createElement('input'), o = document.createElement('output'); Object.assign(i, { id: a.id, type: 'range', min: a.min, max: a.max, step: a.passo }); i.sync = () => { i.value = valor(a.id); i.style.setProperty('--v', (i.value - a.min) / (a.max - a.min) * 100 + '%'); o.textContent = a.un(+i.value); }; i.addEventListener('input', () => this.muda(a.id, +i.value)); l.append(i, o); i.sync(); }
    return l;
  }
  le(id) { return id === 'cheia' ? +(innerWidth >= screen.width && innerHeight >= screen.height) : valor(id); }
  muda(id, v) { if (id === 'cheia') { this.aplica(id, v, true); setTimeout(() => $(id)?.sync(), 400); return; } localStorage[id] = v; $(id).sync(); this.aplica(id, valor(id), true); }
  volta(aba) { for (const a of AJUSTES[aba] || []) if (!a.app) { delete localStorage[a.id]; $(a.id).sync(); this.aplica(a.id, a.v, false); } const l = { keyboard: 't', controller: 'c' }[aba]; if (l) { restaura(l); this.desenha(); this.comandos(); } this.diz('Defaults restored'); $('setpadrao').focus(); }
  diz(t = '') { $('settxt').textContent = t || ({ keyboard: 'Esc pauses. The mouse wheel switches weapons and changes the scope zoom', controller: 'Left stick moves, right stick looks. Menu pauses' }[this.aba] || ''); }
  // listas de comandos: uma linha por ação, uma vaga por coluna
  desenha() {
    for (const [aba, lado] of [['keyboard', 't'], ['controller', 'c']]) { const nome = lado === 't' ? nomeTecla : nomeBotao, foco = document.activeElement?.dataset?.v; $('t-' + aba).querySelector('.teclas').replaceChildren(...Object.keys(ACOES).filter(a => ACOES[a][lado]).map(a => { const d = document.createElement('div'), s = document.createElement('span'); s.textContent = ACOES[a].nome; d.append(s); for (let i = 0; i < VAGAS; i++) { const b = document.createElement('button'), v = mapa[a][lado][i]; b.dataset.v = `${lado}-${a}-${i}`; b.textContent = v === undefined ? '-' : nome(v); b.classList.toggle('vazia', v === undefined); b.setAttribute('aria-label', `${ACOES[a].nome}, ${v === undefined ? 'empty' : nome(v)}`); b.onclick = () => this.espera(b, a, lado, i); d.append(b); } return d; })); if (foco) $('t-' + aba).querySelector(`[data-v="${foco}"]`)?.focus(); }
  }
  espera(b, a, lado, i) { this.fecha(); this.cap = { b, a, lado, i, t: performance.now() }; b.classList.add('ouve'); b.textContent = '...'; this.ui.audio.select(); this.diz(`${lado === 't' ? 'Press a key or mouse button' : 'Press a controller button'} for ${ACOES[a].nome}. Backspace clears, Esc cancels`); }
  poe(v) { const { a, lado, i } = this.cap; this.cap = null; const de = liga(a, lado, i, v); this.ui.audio.swap(); this.desenha(); this.diz(de ? `Taken from ${ACOES[de].nome}` : ''); this.comandos(); }
  fecha() { if (!this.cap) return; this.cap = null; this.desenha(); this.diz(); }
  // botões recém-apertados do controle; true: a leitura é desta espera, e não do menu
  pad(novos) { if (!this.cap) return false; if (this.cap.lado === 'c') { const n = novos.find(n => n !== 9 && n < 17); if (novos.includes(9)) this.fecha(); else if (n !== undefined) this.poe(n); } else if (novos.length) this.fecha(); return true; }
}
