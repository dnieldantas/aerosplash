// Menu, configurações e diálogos. Para criar uma barra lateral nova, basta acrescentar uma linha em BARS e tratar a ação em main.js.
import { Logo } from './logo.js'; import { limpaCodigo } from '../sala.js';
const escreve = e => e?.tagName === 'TEXTAREA' || (e?.tagName === 'INPUT' && e.type === 'text'), $ = id => document.getElementById(id), desktop = navigator.userAgent.includes('Electron');
// quique: cresce, passa do ponto, recua e assenta
const calm = matchMedia('(prefers-reduced-motion: reduce)'), bounce = e => { if (e?.tagName !== 'BUTTON' || calm.matches) return; e.q?.cancel(); e.q = e.animate({ scale: [1, 1.12, .955, 1.035, .99, 1], offset: [0, .28, .52, .72, .87, 1], easing: 'ease-in-out' }, 520); };
// destaque por classe: continua visível mesmo com a janela fora de foco
const mark = e => { if (!e.classList.contains('sel')) { document.querySelector('#menu .sel')?.classList.remove('sel'); e.classList.add('sel'); bounce(e); } if (document.activeElement !== e) e.focus({ preventScroll: true }); };
export const BARS = {
  menu: [['play', 'Play', 'play'], ['duelo', 'Duel 1v1', 'duelo'], ['settings', 'Settings', 'gear'], ['exit', 'Exit', 'exit']],
  pause: [['play', 'Resume', 'play'], ['settings', 'Settings', 'gear'], ['leave', 'Main Menu', 'home']],
  duelo: [['play', 'Play', 'play'], ['settings', 'Settings', 'gear'], ['leave', 'Leave Match', 'home']],
  over: [['play', 'Play Again', 'redo'], ['settings', 'Settings', 'gear'], ['home', 'Main Menu', 'home']],
};
export class UI {
  // act(nome): play, leave, home, exit
  constructor(audio, act) {
    this.audio = audio; this.act = act; this.open = true; this.lock = 0; this.pad = [];
    $('bars').onclick = e => { const b = e.target.closest('button'); if (b) this.pick(b.dataset.a); };
    for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => this.tab(t.dataset.tab);
    $('setclose').onclick = () => this.settings(false); for (const b of $('duelo').querySelectorAll('[data-d]')) b.onclick = () => this.passo(b.dataset.d); for (const t of $('duelo').querySelectorAll('textarea:not([readonly])')) t.oninput = () => this.codigo(t); $('dnome').value = localStorage.nome || ''; $('dnome').oninput = () => this.nome(); $('dsala').oninput = () => { const c = $('dsala').value = limpaCodigo($('dsala').value); if (c.length === 6) this.entraSala(); else this.avisa(''); }; $('askno').onclick = () => this.answer(false); $('askyes').onclick = () => this.answer(true);
    $('menu').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && !b.contains(e.relatedTarget) && b.classList.contains('sel')) bounce(b); });
    this.logo = new Logo($('logo')); $('menu').addEventListener('pointermove', e => { const b = e.target.closest('button,input:not([type=text])'); if (b && b !== document.activeElement && !e.buttons && !escreve(document.activeElement)) mark(b); });
    $('menu').addEventListener('focusin', e => { mark(e.target); this.audio.tick(); }); for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => this.audio.start(), { once: true }); if (desktop) this.audio.start(); // no aplicativo a música do menu já começa sozinha
    addEventListener('keydown', e => this.key(e)); for (const i of $('settings').querySelectorAll('input')) { const f = () => { const v = (i.value - i.min) / (i.max - i.min) * 100; i.style.setProperty('--v', v + '%'); i.nextElementSibling.textContent = i.id === 'sens' ? (+i.value).toFixed(1) : Math.round(i.value * 100) + '%'; }; i.addEventListener('input', f); i.sync = f; }
    const clock = () => { const d = new Date(); $('clock').textContent = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }); $('date').textContent = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }); }; clock(); setInterval(clock, 5000);
  }
  show(kind, title = '', stats = null) {
    this.open = true; this.kind = kind; this.lock = performance.now() + (kind === 'over' ? 600 : 150); $('menu').hidden = false; $('menu').className = kind; $('logo').hidden = kind !== 'menu'; kind === 'menu' ? this.logo.start() : this.logo.on = false; $('mtitle').hidden = kind === 'menu'; $('mtitle').textContent = title; $('ask').hidden = $('settings').hidden = $('duelo').hidden = true; $('menu').classList.remove('set');
    $('bars').innerHTML = BARS[kind].filter(b => b[0] !== 'exit' || desktop).map(([a, t, i], n) => `<button data-a="${a}" id="b-${a}" style="--n:${n}"><i><svg><use href="#i-${i}"/></svg></i><span>${t}</span></button>`).join('');
    this.stats = stats; $('results').hidden = !stats; $('results').innerHTML = (stats || []).map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join(''); $('best').textContent = (+localStorage.best || 0).toLocaleString('en-US');
    mark($('bars').firstElementChild);
  }
  hide() { this.open = this.logo.on = false; $('menu').hidden = true; document.activeElement?.blur(); }
  // clarão branco entre telas
  flash() { const f = $('fade'); f.className = ''; void f.offsetWidth; f.className = 'go'; }
  pick(a) {
    if (performance.now() < this.lock) return; if (a === 'settings') return this.settings($('settings').hidden); if (a === 'duelo') return this.duelo($('duelo').hidden); this.audio.select();
    if (a === 'leave') return this.ask('Return to the main menu? ' + (this.kind === 'duelo' ? 'The match will end.' : 'Your current run will be lost.'), () => this.act('home')); if (a === 'exit') return this.ask('Exit AeroSplash?', () => this.act('exit')); this.act(a);
  }
  // ---------- duelo: troca de códigos ----------
  duelo(on) { this.audio.select(); if (on) { $('settings').hidden = true; this.passo('inicio'); } else this.act('desistir'); $('duelo').hidden = !on; $('menu').classList.toggle('set', on); if (!on) mark($('b-duelo')); }
  avisa(m, bom = false) { $('dstatus').textContent = m; $('dstatus').className = m ? bom ? 'bom' : 'ruim' : ''; }
  async passo(p) {
    if (p === 'copia1' || p === 'copia2') { const t = $(p === 'copia1' ? 'dconvite' : 'dresposta'); if (!t.value) return; try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } this.audio.select(); return this.avisa('Copied!', true); }
    if (p === 'copiasala') { try { await navigator.clipboard.writeText($('dnumero').textContent); this.avisa('Copied!', true); } catch { this.avisa('Could not copy. Read the code to your friend'); } return this.audio.select(); }
    if (p === 'vaisala') return this.entraSala();
    if (p === 'cola1' || p === 'cola2') { const t = $(p === 'cola1' ? 'dvolta' : 'dcodigo'); try { t.value = await navigator.clipboard.readText(); } catch { t.value = ''; } if (t.value.trim()) return this.codigo(t); t.focus(); return this.avisa('Click the box and press Ctrl+V'); }
    this.act('desistir'); this.avisa(''); for (const t of $('duelo').querySelectorAll('textarea')) t.value = ''; for (const s of $('duelo').querySelectorAll('.page')) s.hidden = s.id !== 'd-' + p; mark($('d-' + p).querySelector(p === 'entrasala' ? 'input' : 'button'));
    if (p === 'sala') { this.criou = true; $('dnumero').textContent = '······'; this.avisa('Opening the room...', true); try { const c = await this.act('sala'); $('dnumero').textContent = c; } catch (e) { if (e.message) this.avisa(e.message); } }
    if (p === 'entrasala') { $('dsala').value = ''; $('dsala').disabled = false; }
    if (p === 'criar') { this.criou = true; this.avisa('Creating the code...', true); try { $('dconvite').value = await this.act('criar'); this.avisa(''); } catch (e) { if (e.message) this.avisa(e.message); } }
  }
  nome() { localStorage.nome = $('dnome').value; this.act('nome', $('dnome').value); }
  async entraSala() { const t = $('dsala'), c = limpaCodigo(t.value); if (t.disabled) return; if (c.length < 6) return this.avisa('The code has 6 characters'); this.criou = false; t.disabled = true; this.audio.select(); this.avisa('Looking for the room...', true); try { await this.act('entrarSala', c); } catch (e) { if (!e.message) return; this.avisa(e.name === 'Error' ? e.message : 'Something went wrong. Try again'); t.disabled = false; t.focus(); t.select(); } }
  fase(f) { const [m, bom] = { pronta: ['Waiting for your friend...', true], achou: ['Friend found! Connecting...', true], fora: ['Could not reach the lobby service. Try the long codes'], travou: ['Your networks blocked the connection. Try another network'] }[f] || ['']; if (!$('duelo').hidden) this.avisa(m, bom); if (f === 'travou') $('dsala').disabled = false; }
  async codigo(t) {
    const c = t.value.trim(); if (!c || t.ocupado) return; t.ocupado = true; this.audio.select();
    try { if (t.id === 'dvolta') { await this.act('completar', c); this.avisa('Connecting...', true); } else { this.criou = false; this.avisa('Creating the reply...', true); $('dresposta').value = await this.act('entrar', c); this.avisa('Send the reply. The match starts when your friend pastes it', true); } }
    catch (e) { if (e.message) this.avisa(e.name === 'Error' ? e.message : 'That code did not work. Ask for a new one'); t.value = ''; } t.ocupado = false;
  }
  settings(on) { this.audio.select(); if (on && !$('duelo').hidden) { this.act('desistir'); $('duelo').hidden = true; } $('settings').hidden = !on; $('results').hidden = on || !this.stats; $('menu').classList.toggle('set', on); if (on) this.tab('options'); else mark($('b-settings')); }
  tab(n) { for (const t of document.querySelectorAll('[data-tab]')) { const on = t.dataset.tab === n; t.classList.toggle('on', on); $('t-' + t.dataset.tab).hidden = !on; if (on) mark(t); } }
  ask(text, yes) { $('asktext').textContent = text; this.yes = yes; this.from = document.activeElement; $('ask').hidden = false; mark($('askno')); }
  answer(y) { $('ask').hidden = true; this.audio.select(); if (y) this.yes(); else if (this.from) mark(this.from); }
  back() { if (!$('ask').hidden) this.answer(false); else if (!$('settings').hidden) this.settings(false); else if (!$('duelo').hidden) $('d-inicio').hidden ? this.passo($('d-criar').hidden && $('d-entrar').hidden ? 'inicio' : 'longo') : this.duelo(false); }
  move(dx, dy) {
    const s = !$('ask').hidden ? $('ask') : !$('settings').hidden ? $('settings') : !$('duelo').hidden ? $('duelo') : $('bars'), a = document.activeElement, L = [...s.querySelectorAll('button,input')].filter(e => e.offsetParent), i = L.indexOf(a);
    if (i < 0) return L[0] && mark(L[0]); if (s === $('settings') && dx && a.dataset.tab) { const T = [...s.querySelectorAll('[data-tab]')]; return this.tab(T[(T.indexOf(a) + dx + T.length) % T.length].dataset.tab); }
    if (dx && a.type === 'range') { a[dx > 0 ? 'stepUp' : 'stepDown'](); a.dispatchEvent(new Event('input', { bubbles: true })); return a.id.startsWith('vol') || this.audio.tick(); } // os volumes tocam a própria amostra
    if (s === $('settings')) { if (!dy) return; const R = [L.find(e => e.classList.contains('on')), ...L.filter(e => e.type === 'range'), $('setclose')], j = R.indexOf(a); return mark(R[(j + dy + R.length) % R.length]); }
    const d = s === $('ask') || s === $('duelo') ? dx || dy : dy; if (d) mark(L[(i + d + L.length) % L.length]);
  }
  key(e) {
    if (!this.open) return; if (escreve(e.target) && !(e.code === 'Escape' || (e.target.tagName === 'INPUT' && /^Arrow(Up|Down)$/.test(e.code)))) { if (/Enter$/.test(e.code) && e.target.id === 'dsala') this.entraSala(); return; } /* nos campos as teclas são texto */ const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code]; if (m) { e.preventDefault(); this.move(...m); }
    else if (e.code === 'Escape' && !e.repeat) this.back(); else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && (e.repeat || performance.now() < this.lock)) e.preventDefault(); // tiro ainda pressionado não escolhe nada
  }
  gamepad() {
    const p = navigator.getGamepads?.().find(x => x && x.mapping === 'standard'); if (!p) return; const ax = v => Math.abs(v) > .6 ? Math.sign(v) : 0, now = [...p.buttons.map(b => b.pressed)], sx = ax(p.axes[0]), sy = ax(p.axes[1]); now.push(sy < 0, sy > 0, sx < 0, sx > 0); const n = p.buttons.length, j = i => now[i] && !this.pad[i], was = this.pad.length; const go = i => was && j(i);
    if (this.open) { if (go(12) || go(n)) this.move(0, -1); if (go(13) || go(n + 1)) this.move(0, 1); if (go(14) || go(n + 2)) this.move(-1, 0); if (go(15) || go(n + 3)) this.move(1, 0); if (go(0)) { this.audio.start(); if (performance.now() > this.lock) document.activeElement?.click(); } if (go(1)) this.back(); } this.pad = now;
  }
}
