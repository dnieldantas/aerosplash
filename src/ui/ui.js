// Menu, configurações e diálogos. Para criar uma barra lateral nova, basta acrescentar uma linha em BARS e tratar a ação em main.js.
import { Logo } from './logo.js';
const $ = id => document.getElementById(id), desktop = navigator.userAgent.includes('Electron');
// quique: cresce, passa do ponto, recua e assenta
const calm = matchMedia('(prefers-reduced-motion: reduce)'), bounce = e => { if (e?.tagName !== 'BUTTON' || calm.matches) return; e.q?.cancel(); e.q = e.animate({ scale: [1, 1.12, .955, 1.035, .99, 1], offset: [0, .28, .52, .72, .87, 1], easing: 'ease-in-out' }, 520); };
// destaque por classe: continua visível mesmo com a janela fora de foco
const mark = e => { if (!e.classList.contains('sel')) { document.querySelector('#menu .sel')?.classList.remove('sel'); e.classList.add('sel'); bounce(e); } if (document.activeElement !== e) e.focus({ preventScroll: true }); };
export const BARS = {
  power: [], // a escolha de power-up usa cartões (choose), sem barra lateral
  menu: [['play', 'Play', 'play'], ['settings', 'Settings', 'gear'], ['exit', 'Exit', 'exit']],
  pause: [['play', 'Resume', 'play'], ['settings', 'Settings', 'gear'], ['leave', 'Main Menu', 'home']],
  over: [['play', 'Play Again', 'redo'], ['settings', 'Settings', 'gear'], ['home', 'Main Menu', 'home']],
};
export class UI {
  // act(nome): play, leave, home, exit
  constructor(audio, act) {
    this.audio = audio; this.act = act; this.open = true; this.lock = 0; this.pad = [];
    $('bars').onclick = e => { const b = e.target.closest('button'); if (b) this.pick(b.dataset.a); };
    for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => this.tab(t.dataset.tab);
    $('setclose').onclick = () => this.settings(false); $('askno').onclick = () => this.answer(false); $('askyes').onclick = () => this.answer(true);
    $('menu').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && !b.contains(e.relatedTarget) && b.classList.contains('sel')) bounce(b); });
    this.logo = new Logo($('logo')); $('menu').addEventListener('pointermove', e => { const b = e.target.closest('button,input'); if (b && b !== document.activeElement && !e.buttons) mark(b); });
    $('menu').addEventListener('focusin', e => { mark(e.target); this.audio.tick(); }); for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => this.audio.start(), { once: true }); if (desktop) this.audio.start(); // no aplicativo a música do menu já começa sozinha
    addEventListener('keydown', e => this.key(e)); for (const i of $('t-options').querySelectorAll('input')) { const f = () => { const v = (i.value - i.min) / (i.max - i.min) * 100; i.style.setProperty('--v', v + '%'); i.nextElementSibling.textContent = i.id === 'sens' ? (+i.value).toFixed(1) : Math.round(i.value * 100) + '%'; }; i.addEventListener('input', f); i.sync = f; }
    const clock = () => { const d = new Date(); $('clock').textContent = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }); $('date').textContent = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }); }; clock(); setInterval(clock, 5000);
  }
  show(kind, title = '', stats = null) {
    this.open = true; this.kind = kind; this.lock = performance.now() + (kind === 'over' ? 600 : 150); $('menu').hidden = false; $('menu').className = kind; $('logo').hidden = kind !== 'menu'; kind === 'menu' ? this.logo.start() : this.logo.on = false; $('mtitle').hidden = kind === 'menu'; $('mtitle').textContent = title; $('ask').hidden = $('settings').hidden = true;
    $('bars').innerHTML = BARS[kind].filter(b => b[0] !== 'exit' || desktop).map(([a, t, i], n) => `<button data-a="${a}" id="b-${a}" style="--n:${n}"><i><svg><use href="#i-${i}"/></svg></i><span>${t}</span></button>`).join('');
    this.stats = stats; $('results').hidden = !stats; $('results').innerHTML = (stats || []).map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join(''); $('best').textContent = (+localStorage.best || 0).toLocaleString('en-US');
    $('cards').hidden = kind !== 'power'; const f = $('bars').firstElementChild; if (f) mark(f);
  }
  // cartões de escolha: um clique, Enter ou 1 a 3 decide; não dá para fechar sem escolher
  choose(title, list, yes) {
    this.show('power', title); this.lock = performance.now() + 650;
    $('cards').innerHTML = list.map((c, i) => `<button class="${c.cor}" data-id="${c.id}" style="--n:${i}"><i><svg><use href="#u-${c.id}"/></svg></i><strong>${c.nome}</strong><p>${c.txt}</p><span class="niv" aria-label="Level ${c.n} of ${c.max}">${Array.from({ length: c.max }, (_, k) => `<em class="${k < c.n - 1 ? 'tem' : k === c.n - 1 ? 'vem' : ''}"></em>`).join('')}</span><kbd>${i + 1}</kbd></button>`).join('');
    $('cards').onclick = e => { const b = e.target.closest('button'); if (!b || performance.now() < this.lock) return; this.lock = Infinity; this.audio.select(); yes(b.dataset.id); }; mark($('cards').children[list.length >> 1]);
  }
  hide() { this.open = this.logo.on = false; $('menu').hidden = true; document.activeElement?.blur(); }
  // clarão branco entre telas
  flash() { const f = $('fade'); f.className = ''; void f.offsetWidth; f.className = 'go'; }
  pick(a) {
    if (performance.now() < this.lock) return; if (a === 'settings') return this.settings($('settings').hidden); this.audio.select();
    if (a === 'leave') return this.ask('Return to the main menu? Your current run will be lost.', () => this.act('home')); if (a === 'exit') return this.ask('Exit AeroSplash?', () => this.act('exit')); this.act(a);
  }
  settings(on) { this.audio.select(); $('settings').hidden = !on; $('results').hidden = on || !this.stats; $('menu').classList.toggle('set', on); if (on) this.tab('options'); else mark($('b-settings')); }
  tab(n) { for (const t of document.querySelectorAll('[data-tab]')) { const on = t.dataset.tab === n; t.classList.toggle('on', on); $('t-' + t.dataset.tab).hidden = !on; if (on) mark(t); } }
  ask(text, yes) { $('asktext').textContent = text; this.yes = yes; this.from = document.activeElement; $('ask').hidden = false; mark($('askno')); }
  answer(y) { $('ask').hidden = true; this.audio.select(); if (y) this.yes(); else if (this.from) mark(this.from); }
  back() { if (!$('ask').hidden) this.answer(false); else if (!$('settings').hidden) this.settings(false); }
  move(dx, dy) {
    const s = !$('ask').hidden ? $('ask') : !$('settings').hidden ? $('settings') : this.kind === 'power' ? $('cards') : $('bars'), a = document.activeElement, L = [...s.querySelectorAll('button,input')].filter(e => e.offsetParent), i = L.indexOf(a);
    if (i < 0) return L[0] && mark(L[0]); if (s === $('settings') && dx && a.dataset.tab) return this.tab(a.dataset.tab === 'options' ? 'controls' : 'options');
    if (dx && a.type === 'range') { a[dx > 0 ? 'stepUp' : 'stepDown'](); a.dispatchEvent(new Event('input', { bubbles: true })); return this.audio.tick(); }
    if (s === $('settings')) { if (!dy) return; const R = [L.find(e => e.classList.contains('on')), ...L.filter(e => e.type === 'range'), $('setclose')], j = R.indexOf(a); return mark(R[(j + dy + R.length) % R.length]); }
    const d = s === $('bars') ? dy : dx || dy; if (d) mark(L[(i + d + L.length) % L.length]);
  }
  key(e) {
    if (!this.open) return; const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code]; if (m) { e.preventDefault(); this.move(...m); }
    else if (this.kind === 'power' && !e.repeat && /^(Digit|Numpad)[1-3]$/.test(e.code)) $('cards').children[e.code.at(-1) - 1]?.click();
    else if (e.code === 'Escape' && !e.repeat) this.back(); else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && (e.repeat || performance.now() < this.lock)) e.preventDefault(); // tiro ainda pressionado não escolhe nada
  }
  gamepad() {
    const p = navigator.getGamepads?.().find(x => x && x.mapping === 'standard'); if (!p) return; const ax = v => Math.abs(v) > .6 ? Math.sign(v) : 0, now = [...p.buttons.map(b => b.pressed)], sx = ax(p.axes[0]), sy = ax(p.axes[1]); now.push(sy < 0, sy > 0, sx < 0, sx > 0); const n = p.buttons.length, j = i => now[i] && !this.pad[i], was = this.pad.length; const go = i => was && j(i);
    if (this.open) { if (go(12) || go(n)) this.move(0, -1); if (go(13) || go(n + 1)) this.move(0, 1); if (go(14) || go(n + 2)) this.move(-1, 0); if (go(15) || go(n + 3)) this.move(1, 0); if (go(0)) { this.audio.start(); if (performance.now() > this.lock) document.activeElement?.click(); } if (go(1)) this.back(); } this.pad = now;
  }
}
