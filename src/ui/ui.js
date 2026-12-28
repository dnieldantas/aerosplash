// Menu, configurações e diálogos. Para criar uma barra lateral nova, basta acrescentar uma linha em BARS e tratar a ação em main.js.
import { Logo } from './logo.js'; import { limpaCodigo } from '../sala.js'; import { ACESSORIOS, CORES, TONS } from '../visual.js'; import { MAX, PECAS, LUGARES, limpaLista, notasCom, pecasDe } from '../attach.js'; import { WEAPONS, daClasse } from '../weapons.js';
const escreve = e => e?.tagName === 'TEXTAREA' || (e?.tagName === 'INPUT' && e.type === 'text'), $ = id => document.getElementById(id), desktop = navigator.userAgent.includes('Electron');
// quique: cresce, passa do ponto, recua e assenta
const calm = matchMedia('(prefers-reduced-motion: reduce)'), bounce = e => { if (e?.tagName !== 'BUTTON' || calm.matches) return; e.q?.cancel(); e.q = e.animate({ scale: [1, 1.12, .955, 1.035, .99, 1], offset: [0, .28, .52, .72, .87, 1], easing: 'ease-in-out' }, 520); };
// destaque por classe: continua visível mesmo com a janela fora de foco
const mark = e => { if (!e.classList.contains('sel')) { document.querySelector('#menu .sel')?.classList.remove('sel'); e.classList.add('sel'); bounce(e); } if (document.activeElement !== e) e.focus({ preventScroll: true }); };
export const BARS = {
  menu: [['play', 'Play', 'play'], ['duelo', 'Versus', 'duelo'], ['armaria', 'Weapons', 'armas'], ['visual', 'Customize', 'visual'], ['settings', 'Settings', 'gear'], ['exit', 'Exit', 'exit']],
  pause: [['play', 'Resume', 'play'], ['settings', 'Settings', 'gear'], ['leave', 'Main Menu', 'home']],
  sala: [['armaria', 'Weapons', 'armas'], ['visual', 'Customize', 'visual'], ['settings', 'Settings', 'gear'], ['leave', 'Leave Room', 'home']],
  duelo: [['play', 'Resume', 'play'], ['settings', 'Settings', 'gear'], ['leave', 'Leave Match', 'home']],
  fim: [['volta', 'Back to Lobby', 'duelo'], ['leave', 'Leave Room', 'home']],
  over: [['play', 'Play Again', 'redo'], ['settings', 'Settings', 'gear'], ['home', 'Main Menu', 'home']],
};
export class UI {
  // act(nome): play, leave, home, exit
  constructor(audio, act) {
    this.audio = audio; this.act = act; this.open = true; this.lock = 0; this.pad = []; this.tags = new Map(); // tags: a etiqueta sobre cada boneco da sala, por número
    $('bars').onclick = e => { const b = e.target.closest('button'); if (b) this.pick(b.dataset.a); };
    for (const t of $('settings').querySelectorAll('[data-tab]')) t.onclick = () => this.tab(t.dataset.tab);
    $('setclose').onclick = () => this.settings(false); $('visclose').onclick = () => this.visual(false); $('armaclose').onclick = () => this.armaria(false); for (const t of $('visual').querySelectorAll('[data-v]')) t.onclick = () => { this.audio.select(); this.vaba(t.dataset.v); }; $('vsorte').onclick = () => { this.audio.select(); this.act('mudaVisual', this.act('sorteia')); this.vgrade(); }; for (const b of $('duelo').querySelectorAll('[data-d]')) b.onclick = () => this.passo(b.dataset.d); for (const t of $('duelo').querySelectorAll('textarea:not([readonly])')) t.oninput = () => this.codigo(t); $('dnome').value = localStorage.nome || ''; $('dnome').oninput = () => this.nome(); $('dsala').oninput = () => { const c = $('dsala').value = limpaCodigo($('dsala').value); if (c.length === 6) this.procura(c); else { this.vi = null; $('dachou').hidden = true; this.act('desistir'); this.avisa(''); } }; $('askno').onclick = () => this.answer(false); $('askyes').onclick = () => this.answer(true);
    $('menu').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && !b.contains(e.relatedTarget) && b.classList.contains('sel')) bounce(b); });
    this.logo = new Logo($('logo')); $('menu').addEventListener('pointermove', e => { const b = e.target.closest('button,input:not([type=text])'); if (b && b !== document.activeElement && !e.buttons && !escreve(document.activeElement)) mark(b); });
    $('menu').addEventListener('focusin', e => { mark(e.target); this.audio.tick(); }); for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => this.audio.start(), { once: true }); if (desktop) this.audio.start(); // no aplicativo a música do menu já começa sozinha
    addEventListener('keydown', e => this.key(e)); for (const i of $('settings').querySelectorAll('input')) { const f = () => { const v = (i.value - i.min) / (i.max - i.min) * 100; i.style.setProperty('--v', v + '%'); i.nextElementSibling.textContent = i.id === 'sens' ? (+i.value).toFixed(1) : Math.round(i.value * 100) + '%'; }; i.addEventListener('input', f); i.sync = f; }
    const clock = () => { const d = new Date(); $('clock').textContent = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }); $('date').textContent = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }); }; clock(); setInterval(clock, 5000);
  }
  show(kind, title = '', stats = null) {
    this.open = true; this.kind = kind; this.lock = performance.now() + (kind === 'over' ? 600 : 150); $('menu').hidden = false; $('menu').className = kind; $('results').classList.remove('tabela'); const casa = kind === 'menu' || kind === 'sala'; $('logo').hidden = !casa; casa ? this.logo.start() : this.logo.on = false; $('mtitle').hidden = casa; $('mtitle').textContent = title; $('ask').hidden = $('settings').hidden = $('visual').hidden = $('armaria').hidden = $('duelo').hidden = $('dgente').hidden = true; $('menu').classList.remove('set', 'prova');
    $('bars').innerHTML = BARS[kind].filter(b => b[0] !== 'exit' || desktop).map(([a, t, i], n) => `<button data-a="${a}" id="b-${a}" style="--n:${n}"><i><svg><use href="#i-${i}"/></svg></i><span>${t}</span></button>`).join('');
    this.stats = stats; $('results').hidden = !stats; if (stats?.[0]?.nome !== undefined) this.tabela($('results'), stats); else $('results').innerHTML = (stats || []).map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join(''); $('best').textContent = (+localStorage.best || 0).toLocaleString('en-US');
    mark($('bars').firstElementChild);
  }
  hide() { this.open = this.logo.on = false; $('menu').hidden = true; document.activeElement?.blur(); }
  // clarão branco entre telas
  flash() { const f = $('fade'); f.className = ''; void f.offsetWidth; f.className = 'go'; }
  pick(a) {
    if (performance.now() < this.lock) return; if (a === 'settings') return this.settings($('settings').hidden); if (a === 'visual') return this.visual(true); if (a === 'armaria') return this.armaria(true); if (a === 'duelo') return this.duelo($('duelo').hidden); this.audio.select();
    if (a === 'leave') return this.kind === 'sala' && !this.cheia ? this.act('home') : this.ask({ sala: 'Leave the room?', duelo: this.criou ? 'Leave the match? It will end for everyone.' : 'Leave the match?', fim: 'Leave the room?' }[this.kind] || 'Return to the main menu? Your current run will be lost.', () => this.act('home')); if (a === 'exit') return this.ask('Exit AeroSplash?', () => this.act('exit')); this.act(a);
  }
  // ---------- duelo: troca de códigos ----------
  duelo(on) { this.audio.select(); if (on) { $('settings').hidden = true; this.passo('inicio'); } else this.act('desistir'); $('duelo').hidden = !on; $('menu').classList.toggle('set', on); if (!on) mark($('b-duelo')); }
  avisa(m, bom = false) { $('dstatus').textContent = m; $('dstatus').className = m ? bom ? 'bom' : 'ruim' : ''; }
  async passo(p) {
    if (p === 'copia1' || p === 'copia2') { const t = $(p === 'copia1' ? 'dconvite' : 'dresposta'); if (!t.value) return; try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } this.audio.select(); return this.avisa('Copied!', true); }
    if (p === 'copiasala') { try { await navigator.clipboard.writeText($('dnumero').textContent); this.avisa('Copied!', true); } catch { this.avisa('Could not copy. Read the code to your friend'); } return this.audio.select(); }
    if (p === 'vaisala') return this.entraSala(); if (p === 'sala') { this.audio.select(); return this.abreSala(); } if (p === 'comeca') return this.act('comeca'); if (p === 'pronto') { this.audio.select(); return this.act('aceita'); }
    if (p === 'cola1' || p === 'cola2') { const t = $(p === 'cola1' ? 'dvolta' : 'dcodigo'); try { t.value = await navigator.clipboard.readText(); } catch { t.value = ''; } if (t.value.trim()) return this.codigo(t); t.focus(); return this.avisa('Click the box and press Ctrl+V'); }
    this.act('desistir'); this.avisa(''); for (const t of $('duelo').querySelectorAll('textarea')) t.value = ''; for (const s of $('duelo').querySelectorAll('.page')) s.hidden = s.id !== 'd-' + p; mark($('d-' + p).querySelector(p === 'entrasala' ? 'input' : 'button'));
    if (p === 'entrasala') { $('dsala').value = ''; $('dsala').disabled = false; $('dachou').hidden = true; this.vi = null; }
    if (p === 'criar' || p === 'entrar') this.sigla = ''; if (p === 'criar') { this.criou = true; this.avisa('Creating the code...', true); try { $('dconvite').value = await this.act('criar'); this.avisa(''); } catch (e) { if (e.message) this.avisa(e.message); } }
  }
  // a sala: quem cria já entra nela e espera; quem chega vê as regras, marca que está pronto e espera o líder
  async abreSala() { this.criou = true; this.sigla = ''; this.avisa('Opening the room...', true); try { this.sigla = await this.act('sala'); $('dnumero').textContent = this.sigla; } catch (e) { if (e.message) this.avisa(e.message); } }
  sala({ lider, regras, prontos, aceito, gente }) {
    const nova = this.kind !== 'sala' || !this.open, chegou = gente.length > 1; if (nova) { this.show('sala'); $('duelo').hidden = false; $('menu').classList.add('set'); for (const s of $('duelo').querySelectorAll('.page')) s.hidden = s.id !== 'd-sala'; } this.cheia = chegou;
    $('dsigla').hidden = !this.sigla && !(lider && this.criou && !chegou); $('dnumero').textContent = this.sigla || '······';
    this.tags.clear(); $('dgente').hidden = !$('settings').hidden || !$('visual').hidden || !$('armaria').hidden; $('dquantos').textContent = `${gente.length} of 6 players`;
    $('dgente').replaceChildren(...gente.map(x => { const d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('small'); d.style.setProperty('--c', x.cor); d.className = x.eu ? 'eu' : ''; b.textContent = x.nome; t.textContent = x.lider ? 'Host' : x.aceito ? 'Ready' : 'Not ready'; if (x.aceito && !x.lider) t.className = 'sim'; d.append(b, t); this.tags.set(x.id, d); return d; }));
    for (const b of $('d-sala').querySelectorAll('[data-r]')) { const [k, v] = b.dataset.r.split(':'); b.classList.toggle('on', regras[k] === +v); b.disabled = !lider; b.onclick = () => { this.audio.select(); this.act('regra', { [k]: +v }); }; }
    $('dcomeca').hidden = !lider; $('dcomeca').disabled = !prontos; $('dpronto').hidden = lider; $('dpronto').textContent = aceito ? 'Cancel ready' : 'Ready'; $('dpronto').classList.toggle('ja', aceito); const falta = gente.filter(x => !x.lider && !x.aceito);
    if (chegou) this.avisa(lider ? falta.length ? `Waiting for ${falta.length > 2 ? falta.length + ' players' : falta.map(x => x.nome).join(' and ')} to be ready...` : '' : aceito ? falta.length ? 'Waiting for the others...' : `Waiting for ${gente[0].nome} to start...` : '', true); else if (!nova && lider && this.sigla) this.avisa('Tell your friends the code', true);
    if ($('settings').hidden && $('visual').hidden && $('armaria').hidden && $('ask').hidden) { if (nova) mark(lider ? $('bars').firstElementChild : $('dpronto')); else if (lider && prontos && !$('duelo').contains(document.activeElement)) mark($('dcomeca')); }
  }
  tabela(onde, L) { onde.classList.add('tabela'); const l = (cor, ...t) => { const d = document.createElement('div'); if (cor) d.style.setProperty('--c', cor); else d.className = 'cab'; t.forEach((x, i) => d.append(Object.assign(document.createElement(i ? 'b' : 'span'), { textContent: x }))); return d; }; onde.replaceChildren(l('', 'Player', 'Kills', 'Deaths', 'Ping'), ...L.map(p => l(p.cor, p.nome, p.k, p.d, p.ping))); }
  nome() { localStorage.nome = $('dnome').value; this.act('nome', $('dnome').value); }
  // com o código inteiro, mostra de quem é a sala; só entra quem clica em Join
  async procura(c) {
    this.vi = null; $('dachou').hidden = true; this.avisa('Looking for the room...', true);
    try { await this.act('procura', { c, f: (m, erro) => {
      if ($('dsala').value !== c || $('dsala').disabled || $('d-entrasala').hidden) return; const nova = m && !this.vi; this.vi = m; $('dachou').hidden = !m; if (!m) return this.avisa(erro); this.avisa(''); $('dachoun').textContent = `${m.nome}'s room`;
      $('dachour').textContent = `${m.gente} of 6 players · First to ${m.regras.k} · ${m.regras.m ? m.regras.m + ' min' : 'No time limit'}`; const nao = m.jogo ? 'In a match' : m.gente > 5 ? 'Full' : '', b = $('dachou').querySelector('button'); b.disabled = !!nao; b.textContent = nao || 'Join'; if (nova) { this.audio.select(); if (!nao) mark(b); }
    } }); } catch (e) { if (e.message) this.avisa(e.name === 'Error' ? e.message : 'Something went wrong. Try again'); }
  }
  async entraSala() {
    const t = $('dsala'), c = limpaCodigo(t.value), b = $('dachou').querySelector('button'); if (t.disabled) return; if (c.length < 6) return this.avisa('The code has 6 characters'); if (!this.vi) return this.procura(c); if (b.disabled) return;
    this.criou = false; this.sigla = c; t.disabled = b.disabled = true; this.audio.select(); this.avisa('Joining...', true);
    try { await this.act('entrarSala', c); } catch (e) { if (!e.message) return; this.avisa(e.name === 'Error' ? e.message : 'Something went wrong. Try again'); this.vi = null; $('dachou').hidden = true; t.disabled = false; t.focus(); t.select(); }
  }
  fase(f) { const [m, bom] = { pronta: ['Tell your friends the code', true], achou: ['Player found! Connecting...', true], fora: ['Could not reach the lobby service. Try the long codes'], travou: ['A network blocked the connection. Try another network'] }[f] || ['']; this.avisa(m, bom); if (f === 'travou') { $('dsala').disabled = false; $('dachou').hidden = true; this.vi = null; } }
  async codigo(t) {
    const c = t.value.trim(); if (!c || t.ocupado) return; t.ocupado = true; this.audio.select();
    try { if (t.id === 'dvolta') { await this.act('completar', c); this.avisa('Connecting...', true); } else { this.criou = false; this.avisa('Creating the reply...', true); $('dresposta').value = await this.act('entrar', c); this.avisa('Send the reply. The match starts when your friend pastes it', true); } }
    catch (e) { if (e.message) this.avisa(e.name === 'Error' ? e.message : 'That code did not work. Ask for a new one'); t.value = ''; } t.ocupado = false;
  }
  settings(on) { this.audio.select(); const sala = this.kind === 'sala'; if (on && !$('duelo').hidden) { if (!sala) this.act('desistir'); $('duelo').hidden = true; } $('settings').hidden = !on; if (sala) $('duelo').hidden = $('dgente').hidden = on; $('results').hidden = on || !this.stats; $('menu').classList.toggle('set', on || sala); if (on) this.tab('options'); else mark($('b-settings')); }
  // ---------- personalização ----------
  get costas() { return !$('visual').hidden && this.va === 'costas'; } // o boneco se vira para mostrar as costas
  visual(on) { this.prova('visual', on); if (on) this.vaba('cor'); }
  armaria(on) { this.prova('armaria', on); if (on) { this.ac = WEAPONS[this.act('armaria').em].classe; this.agrade(); mark($('aclasses').children[this.ac]); } }
  // abre ou fecha um painel com o boneco à vista
  prova(id, on) {
    this.audio.select(); const sala = this.kind === 'sala'; if (on && !sala && !$('duelo').hidden) { this.act('desistir'); $('duelo').hidden = true; } if (on) $('settings').hidden = true; $(id).hidden = !on; if (sala) $('duelo').hidden = $('dgente').hidden = on;
    $('menu').classList.toggle('prova', on); $('menu').classList.toggle('set', on || sala); if (!on) mark($('b-' + id));
  }
  vaba(n) { this.va = n; for (const t of $('visual').querySelectorAll('[data-v]')) t.classList.toggle('on', t.dataset.v === n); this.vgrade(); mark($('visual').querySelector(`[data-v=${n}]`)); }
  // os quadros da aba aberta; o primeiro é sempre "nenhum" (nas cores, "automática")
  vgrade() {
    const n = this.va, v = this.act('visual'), dono = document.activeElement?.parentElement, foco = dono === $('vgrade') || dono === $('vtons') ? [...dono.children].indexOf(document.activeElement) : -1, tom = 'tom' + n, L = n === 'cor' ? [[null, 'Auto'], ...CORES.map((c, i) => [i, c.nome, c])] : [['', 'None'], ...Object.entries(ACESSORIOS[n]).map(([k, a]) => [k, a.nome])];
    const f = [n, v[tom], this.act('corAtual')].join(); if (n !== 'cor' && this.vfoto !== f) { this.vfoto = f; this.vf = this.act('fotos', n); }
    $('vgrade').replaceChildren(...L.map(([k, nome, c]) => {
      const b = document.createElement('button'), i = document.createElement(k && n !== 'cor' ? 'img' : 'i'), s = document.createElement('span'); s.textContent = nome; if (i.tagName === 'IMG') { i.src = this.vf[k]; i.alt = ''; } else if (c) { i.className = 'cor'; i.style.setProperty('--c', c.vidro); i.style.setProperty('--d', c.txt); } else i.className = n === 'cor' ? 'cor auto' : 'nada';
      b.className = v[n] === k ? 'on' : ''; b.setAttribute('aria-pressed', v[n] === k); b.append(i, s); b.onclick = () => { this.audio.select(); this.act('mudaVisual', { ...this.act('visual'), [n]: k }); this.vgrade(); }; return b;
    })); // a cor do acessório: só aparece quando há um acessório naquele lugar
    $('vtinta').hidden = n === 'cor'; const veste = n !== 'cor' && v[n]; $('vtom').textContent = veste ? `${ACESSORIOS[n][v[n]].nome} color` : '';
    $('vtons').replaceChildren(...(veste ? [[null, 'Auto'], ...TONS.map((t, i) => [i, t.nome, '#' + t.hex.toString(16).padStart(6, '0')])] : []).map(([k, nome, c]) => {
      const b = document.createElement('button'); b.className = (c ? 'tom' : 'tom auto') + (v[tom] === k ? ' on' : ''); if (c) b.style.setProperty('--c', c); b.title = nome; b.setAttribute('aria-label', nome); b.setAttribute('aria-pressed', v[tom] === k); b.onclick = () => { this.audio.select(); this.act('mudaVisual', { ...this.act('visual'), [tom]: k }); this.vgrade(); }; return b;
    })); if (foco >= 0) mark(dono.children[Math.min(foco, dono.children.length - 1)]);
  }
  // ---------- armas e attachments ----------
  agrade() {
    const { em, pecas, fotos } = this.act('armaria'), foco = document.activeElement?.dataset.f, w = WEAPONS[em], usa = pecas[w.nome], bt = (f, on, html, faz) => { const b = document.createElement('button'); b.dataset.f = f; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', !!on); b.innerHTML = html; b.onclick = faz; return b; };
    this.fp ||= Object.fromEntries(this.act('fotoPecas', Object.keys(PECAS).filter(p => PECAS[p].monta)).map((f, i) => [Object.keys(PECAS).filter(p => PECAS[p].monta)[i], f]));
    $('aclasses').replaceChildren(...['Pistols', 'SMGs', 'Assault', 'LMGs', 'Hunting', 'Shotguns', 'Snipers'].map((n, c) => bt('c' + c, c === this.ac, n, () => { this.audio.select(); this.ac = c; if (w.classe !== c) this.act('pega', daClasse(c)[0]); this.agrade(); })));
    $('alista').replaceChildren(...daClasse(this.ac).map(i => bt('w' + i, i === em, `<img src="${fotos[i]}" alt=""><span>${WEAPONS[i].nome}</span>`, () => { this.audio.select(); this.act('pega', i); this.agrade(); })));
    $('afoto').src = fotos[em]; const base = notasCom(em), notas = l => { // a faixa verde é o ganho das peças; a vermelha, o que elas tiram
      const v = notasCom(em, l); $('anotas').innerHTML = ['Damage', 'Fire rate', 'Accuracy', 'Range', 'Mobility', 'Magazine'].map((n, i) => { const d = v[i] - base[i]; return `<div class="${d > 0 ? 'mais' : d < 0 ? 'menos' : ''}"><span>${n}</span><i style="--a:${Math.min(v[i], base[i], 100)}%;--b:${Math.min(Math.max(v[i], base[i]), 100)}%"></i><b>${v[i]}</b><small>${d ? (d > 0 ? '+' : '−') + Math.abs(d) : ''}</small></div>`; }).join('');
    };
    const diz = p => { const tira = p && usa.includes(p), nova = p && !tira && limpaLista(em, [p, ...usa.filter(q => PECAS[q].lugar !== PECAS[p].lugar)]); notas(nova && usa.filter(q => PECAS[q].lugar !== PECAS[p].lugar).length < MAX ? nova : usa); /* passar por cima de uma peça já mostra o que ela faria */ $('atxt').textContent = p ? `${PECAS[p].nome}: ${PECAS[p].txt}` : `${w.tipo}. Attachments: ${usa.length} of ${MAX}`; };
    $('apecas').replaceChildren(...pecasDe(em).map(p => { const cheio = usa.length >= MAX && !usa.includes(p) && !usa.some(q => PECAS[q].lugar === PECAS[p].lugar), b = bt('p' + p, usa.includes(p), `${this.fp[p] ? `<img src="${this.fp[p]}" alt="">` : '<svg><use href="#i-drop"/></svg>'}<span>${PECAS[p].nome}</span><small>${LUGARES[PECAS[p].lugar]}</small>`, () => { if (this.act('encaixa', [em, p])) { this.audio.swap(); this.agrade(); diz(p); } else { this.audio.empty(); $('atxt').textContent = `Only ${MAX} attachments per weapon. Remove one first.`; } }); b.classList.toggle('cheio', cheio); b.onfocus = b.onmouseenter = () => diz(p); b.onmouseleave = () => diz(); return b; })); diz();
    if (foco) { const e = $('armaria').querySelector(`[data-f="${foco}"]`); if (e) mark(e); }
  }
  tab(n) { for (const t of $('settings').querySelectorAll('[data-tab]')) { const on = t.dataset.tab === n; t.classList.toggle('on', on); $('t-' + t.dataset.tab).hidden = !on; if (on) mark(t); } }
  ask(text, yes) { $('asktext').textContent = text; this.yes = yes; this.from = document.activeElement; $('ask').hidden = false; mark($('askno')); }
  answer(y) { $('ask').hidden = true; this.audio.select(); if (y) this.yes(); else if (this.from) mark(this.from); }
  back() { if (!$('ask').hidden) this.answer(false); else if (!$('settings').hidden) this.settings(false); else if (!$('visual').hidden) this.visual(false); else if (!$('armaria').hidden) this.armaria(false); else if (this.kind === 'sala') this.pick('leave'); else if (!$('duelo').hidden) $('d-inicio').hidden ? this.passo($('d-criar').hidden && $('d-entrar').hidden ? 'inicio' : 'longo') : this.duelo(false); }
  move(dx, dy) {
    const grade = [$('visual'), $('armaria')].find(e => !e.hidden); if ($('ask').hidden && grade) { // grade: vai ao botão mais próximo naquela direção
      const c = e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, L = [...grade.querySelectorAll('button')], a = document.activeElement; if (!L.includes(a)) return mark(L[0]); const [x, y] = c(a); let m = null, mn = 1e9; for (const e of L) { const [X, Y] = c(e), f = (X - x) * dx + (Y - y) * dy, l = Math.abs((X - x) * dy) + Math.abs((Y - y) * dx); if (e !== a && f > 6 && f + l * 2.5 < mn && !(dx && l > 20)) { mn = f + l * 2.5; m = e; } } return m && mark(m);
    }
    const s = !$('ask').hidden ? $('ask') : !$('settings').hidden ? $('settings') : !$('duelo').hidden ? $('duelo') : $('bars'), a = document.activeElement, L = [...s.querySelectorAll('button,input'), ...(this.kind === 'sala' && s === $('duelo') ? $('bars').children : [])].filter(e => e.offsetParent && !e.disabled), i = L.indexOf(a);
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
