// Menu, configurações e diálogos. Para criar uma barra lateral nova, basta acrescentar uma linha em BARS e tratar a ação em main.js.
import { Logo } from './logo.js'; import { Seletor } from './cor.js'; import { limpaCodigo } from '../sala.js'; import { ACESSORIOS, SO_COR, TONS } from '../visual.js'; import { PECAS, LUGARES, limpaLista, notasCom, pecasDe } from '../attach.js'; import { WEAPONS, daClasse } from '../weapons.js';
import { EQUIPA, GRUPOS, LETAIS, PERKS, PRIMARIAS, TATICOS, gasto, indice, limpaLoadout, maxPecas, mudaPerk, pontos, serveB } from '../loadout.js'; import { icone } from './icones.js'; import { MODOS, REGRAS, SKILL } from '../duelo.js'; import { NA_LISTA, NOMES } from '../arena.js';
const escreve = e => e?.tagName === 'TEXTAREA' || (e?.tagName === 'INPUT' && e.type === 'text'), $ = id => document.getElementById(id), desktop = navigator.userAgent.includes('Electron');
// quique: cresce, passa do ponto, recua e assenta
const calm = matchMedia('(prefers-reduced-motion: reduce)'), bounce = e => { if (e?.tagName !== 'BUTTON' || calm.matches) return; e.q?.cancel(); e.q = e.animate({ scale: [1, 1.12, .955, 1.035, .99, 1], offset: [0, .28, .52, .72, .87, 1], easing: 'ease-in-out' }, 520); };
// destaque por classe: continua visível mesmo com a janela fora de foco
const quieto = e => !!e.closest('#mlista,#dcartas,#dlista'); // os cartões com imagem têm o próprio movimento
const mark = e => { if (!e.classList.contains('sel')) { document.querySelector('#menu .sel')?.classList.remove('sel'); e.classList.add('sel'); if (!quieto(e)) bounce(e); } if (document.activeElement !== e) e.focus({ preventScroll: true }); e.closest('#setpags,#dlista') && e.scrollIntoView({ block: 'nearest' }); };
export const BARS = {
  menu: [['jogar', 'Play', 'play'], ['loadout', 'Loadout', 'armas'], ['visual', 'Customize', 'visual'], ['settings', 'Settings', 'gear'], ['exit', 'Exit', 'exit']],
  pause: [['play', 'Resume', 'play'], ['settings', 'Settings', 'gear'], ['leave', 'Main Menu', 'home']],
  sala: [['loadout', 'Loadout', 'armas'], ['visual', 'Customize', 'visual'], ['settings', 'Settings', 'gear'], ['leave', 'Leave Room', 'home']],
  duelo: [['play', 'Resume', 'play'], ['loadout', 'Loadout', 'armas'], ['settings', 'Settings', 'gear'], ['leave', 'Leave Match', 'home']],
  solo: [['play', 'Resume', 'play'], ['volta', 'Back to Lobby', 'duelo'], ['loadout', 'Loadout', 'armas'], ['settings', 'Settings', 'gear']],
  fim: [['volta', 'Back to Lobby', 'duelo'], ['leave', 'Leave Room', 'home']],
  over: [['play', 'Play Again', 'redo'], ['loadout', 'Loadout', 'armas'], ['settings', 'Settings', 'gear'], ['home', 'Main Menu', 'home']],
};
// tela Play: dois lados, com um print do jogo no fundo (src/ui/modos/<id>.jpg)
const JOGAR = [['versus', 'Versus', 'Online matches for up to 6 players'], ['horda', 'Horde', 'Endless waves of glass and a boss every five']];
// o que o líder escolhe na sala: cada lista abre por cima do painel. Um modo novo entra em MODOS (duelo.js), aqui e com um print em src/ui/modos
const LISTAS = {
  mapa: { nome: 'Choose a map', r: 'mp', so: NA_LISTA, l: NOMES.map((n, i) => [n, ['Open park, walls to run on', 'Two houses, one square', 'A pavilion by the sea', 'Shops, bridges and a canal', 'Peaks, a beach and a cable line'][i] || '', 'mapa' + i]) },
  modo: { nome: 'Choose a mode', r: 'eq', l: MODOS.map((n, i) => [n, ['Everyone for themselves', 'Two teams, one shared score'][i] || '', ['livre', 'times'][i]]) },
  regras: { nome: 'Match settings', l: [['Kills to win', 'k', REGRAS.k, n => n], ['Time limit', 'm', REGRAS.m, n => n ? n + ' min' : 'No limit']] },
  bots: { nome: 'Bots', l: [['How many', 'bn', [0, 1, 2, 3, 4, 5], n => n || 'None'], ['Difficulty', 'bf', [0, 1, 2, 3, 4], n => SKILL[n]]] },
};
export class UI {
  // act(nome): play, leave, home, exit
  constructor(audio, act) {
    this.audio = audio; this.act = act; this.open = true; this.lock = 0; this.pad = []; this.tags = new Map(); // tags: a etiqueta sobre cada boneco da sala, por número
    $('bars').onclick = e => { const b = e.target.closest('button'); if (b) this.pick(b.dataset.a); };
    $('mvolta').onclick = () => this.back(); $('mlista').onclick = e => { const b = e.target.closest('button'); if (b) this.modo(b.dataset.m); }; $('setclose').onclick = () => this.settings(false); $('visclose').onclick = () => this.visual(false); $('ldclose').onclick = () => this.loadout(false); $('ldvolta').onclick = () => { this.audio.select(); this.ldAbre('main'); }; for (const t of $('visual').querySelectorAll('[data-v]')) t.onclick = () => { this.audio.select(); this.vaba(t.dataset.v); }; if (SO_COR) for (const t of $('visual').querySelectorAll('[data-v]:not([data-v=cor])')) t.hidden = true; this.seletor = new Seletor(this); for (const b of $('duelo').querySelectorAll('[data-d]')) b.onclick = () => this.passo(b.dataset.d); for (const t of $('duelo').querySelectorAll('textarea:not([readonly])')) t.oninput = () => this.codigo(t); $('dnome').value = localStorage.nome || ''; $('dnome').onchange = () => this.nome(); for (const b of $('dcartas').children) b.onclick = () => { this.audio.select(); this.lista($('dlista').hidden || this.ls !== b.dataset.l ? b.dataset.l : ''); }; $('dlista').querySelector('.close').onclick = () => { this.audio.select(); this.lista(''); }; $('dsala').oninput = () => { const c = $('dsala').value = limpaCodigo($('dsala').value); if (c.length === 6) this.procura(c); else { this.vi = null; $('dachou').hidden = true; this.act('desistir'); this.avisa(''); } }; $('askno').onclick = () => this.answer(false); $('askyes').onclick = () => this.answer(true);
    $('menu').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && !b.contains(e.relatedTarget) && b.classList.contains('sel') && !quieto(b)) bounce(b); });
    this.logo = new Logo($('logo')); $('menu').addEventListener('pointermove', e => { const b = e.target.closest('button,input:not([type=text])'); if (b && b !== document.activeElement && !e.buttons && !escreve(document.activeElement)) mark(b); });
    $('menu').addEventListener('focusin', e => { mark(e.target); this.audio.tick(); }); for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => this.audio.start(), { once: true }); if (desktop) this.audio.start(); // no aplicativo a música do menu já começa sozinha
    addEventListener('keydown', e => this.key(e));
    const clock = () => { const d = new Date(); $('clock').textContent = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }); $('date').textContent = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }); }; clock(); setInterval(clock, 5000);
  }
  show(kind, title = '', stats = null) {
    this.open = true; this.kind = kind; this.lock = performance.now() + (kind === 'over' ? 600 : 150); $('menu').hidden = false; $('menu').className = kind; $('results').classList.remove('tabela'); const casa = kind === 'menu' || kind === 'sala'; $('logo').hidden = !casa; casa ? this.logo.start() : this.logo.on = false; $('mtitle').hidden = casa; $('mtitle').textContent = title; $('ask').hidden = $('settings').hidden = $('visual').hidden = $('loadout').hidden = $('duelo').hidden = $('modos').hidden = $('dgente').hidden = true; $('menu').classList.remove('set', 'prova');
    $('bars').innerHTML = BARS[kind].filter(b => b[0] !== 'exit' || desktop).map(([a, t, i], n) => `<button data-a="${a}" id="b-${a}" style="--n:${n}"><i><svg><use href="#i-${i}"/></svg></i><span>${t}</span></button>`).join('');
    this.stats = stats; $('results').hidden = !stats; if (stats?.[0]?.nome !== undefined) this.tabela($('results'), stats); else $('results').innerHTML = (stats || []).map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join(''); $('best').textContent = (+localStorage.best || 0).toLocaleString('en-US');
    mark($('bars').firstElementChild);
  }
  hide() { this.open = this.logo.on = false; $('menu').hidden = true; document.activeElement?.blur(); }
  // clarão branco entre telas
  flash() { const f = $('fade'); f.className = ''; void f.offsetWidth; f.className = 'go'; }
  pick(a) {
    if (performance.now() < this.lock) return; if (a === 'settings') return this.settings($('settings').hidden); if (a === 'visual') return this.visual(true); if (a === 'loadout') return this.loadout(true); if (a === 'jogar') { this.audio.select(); if (!$('duelo').hidden) { this.act('desistir'); $('duelo').hidden = true; } $('menu').classList.remove('set'); return this.modos(true); } this.audio.select();
    if (a === 'leave') return this.kind === 'sala' && !this.cheia ? this.act('home') : this.ask({ sala: 'Leave the room?', duelo: this.criou ? 'Leave the match? It will end for everyone.' : 'Leave the match?', fim: 'Leave the room?', solo: 'Leave the room?' }[this.kind] || 'Return to the main menu? Your current run will be lost.', () => this.act('home')); if (a === 'exit') return this.ask('Exit AeroSplash?', () => this.act('exit')); this.act(a);
  }
  // ---------- escolha do modo ----------
  // em: o lado que começa escolhido
  modos(abre, em = 'versus') {
    $('modos').hidden = !abre; $('menu').classList.toggle('modos', !!abre); if (!abre) return mark($('b-jogar'));
    $('mlista').replaceChildren(...JOGAR.map(([id, nome, txt]) => { const b = document.createElement('button'); b.dataset.m = id; b.innerHTML = `<i class="m-${id}"></i><span><b>${nome}</b><small>${txt}</small></span>`; return b; })); mark($('mlista').querySelector(`[data-m=${em}]`));
  }
  modo(id) { if (performance.now() < this.lock) return; this.audio.select(); if (id === 'horda') return this.act('play'); this.abreSala(); } // Versus já abre uma sala; mapa, modo e regras se escolhem lá dentro
  // ---------- versus: entrar na sala de alguém ----------
  duelo(on) { if (on) { $('settings').hidden = $('modos').hidden = true; $('menu').classList.remove('modos'); this.passo('entrasala'); } else this.act('desistir'); $('duelo').hidden = !on; $('menu').classList.toggle('set', on); if (!on) { this.audio.select(); this.modos(true); } }
  avisa(m, bom = false) { $('dstatus').textContent = m; $('dstatus').className = m ? bom ? 'bom' : 'ruim' : ''; }
  async passo(p) {
    if (p === 'copia1' || p === 'copia2') { const t = $(p === 'copia1' ? 'dconvite' : 'dresposta'); if (!t.value) return; try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } this.audio.select(); return this.avisa('Copied!', true); }
    if (p === 'copiasala') { try { await navigator.clipboard.writeText($('dnumero').textContent); this.avisa('Copied!', true); } catch { this.avisa('Could not copy. Read the code to your friend'); } return this.audio.select(); }
    if (p === 'amigo') { this.audio.select(); this.act('home'); return this.duelo(true); } if (p === 'fora') return this.duelo(false); if (p === 'vaisala') return this.entraSala(); if (p === 'comeca') return this.act('comeca'); if (p === 'troca') { this.audio.select(); return this.act('trocaTime'); } if (p === 'pronto') { this.audio.select(); return this.act('aceita'); }
    if (p === 'cola1' || p === 'cola2') { const t = $(p === 'cola1' ? 'dvolta' : 'dcodigo'); try { t.value = await navigator.clipboard.readText(); } catch { t.value = ''; } if (t.value.trim()) return this.codigo(t); t.focus(); return this.avisa('Click the box and press Ctrl+V'); }
    this.act('desistir'); this.avisa(''); for (const t of $('duelo').querySelectorAll('textarea')) t.value = ''; for (const s of $('duelo').querySelectorAll('.page')) s.hidden = s.id !== 'd-' + p; mark($('d-' + p).querySelector(p === 'entrasala' ? 'input' : 'button'));
    if (p === 'entrasala') { $('dsala').value = ''; $('dsala').disabled = false; $('dachou').hidden = true; this.vi = null; }
    if (p === 'criar' || p === 'entrar') this.sigla = ''; if (p === 'criar') { this.criou = true; this.avisa('Creating the code...', true); try { $('dconvite').value = await this.act('criar'); this.avisa(''); } catch (e) { if (e.message) this.avisa(e.message); } }
  }
  // a sala: quem cria já entra nela e espera; quem chega vê as regras, marca que está pronto e espera o líder
  async abreSala() { this.criou = true; this.sigla = ''; this.avisa('Opening the room...', true); try { this.sigla = await this.act('sala'); $('dnumero').textContent = this.sigla; } catch (e) { if (e.message) this.avisa(e.message); } }
  sala({ lider, regras, treino, prontos, aceito, gente, cheios }) {
    const nova = this.kind !== 'sala' || !this.open, chegou = gente.length > 1; if (nova) { this.lista(''); this.show('sala'); $('duelo').hidden = false; $('menu').classList.add('set'); for (const s of $('duelo').querySelectorAll('.page')) s.hidden = s.id !== 'd-sala'; } this.cheia = chegou && !treino;
    $('dsigla').hidden = !this.sigla && !(lider && this.criou && !chegou); $('dnumero').textContent = this.sigla || '······'; if (document.activeElement !== $('dnome')) $('dnome').value = localStorage.nome || '';
    this.tags.clear(); $('dgente').hidden = !$('settings').hidden || !$('visual').hidden || !$('loadout').hidden; $('dquantos').textContent = `Room code · ${gente.length} of 6 players`; $('dtroca').hidden = !regras.eq || !chegou || treino; $('dchama').hidden = !treino; this.regras = regras;
    for (const b of $('dcartas').children) { const t = b.dataset.l, L = LISTAS[t], x = L.r && L.l[regras[L.r]]; b.disabled = !lider; b.querySelector('b').textContent = x ? x[0] : t === 'bots' ? regras.bn ? `${regras.bn} · ${SKILL[regras.bf]}` : 'None' : `First to ${regras.k} · ${regras.m ? regras.m + ' min' : 'No limit'}`; if (t === 'bots') b.hidden = !treino; if (x) b.querySelector('i').className = 'm-' + x[2]; }
    if (!$('dlista').hidden) { if (lider) this.marcados(); else this.lista(''); }
    $('dgente').replaceChildren(...gente.map(x => { const d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('small'); d.style.setProperty('--c', x.cor); d.className = x.eu ? 'eu' : ''; b.textContent = x.nome; t.textContent = x.lider ? 'Host' : x.bot ? 'Bot' : x.aceito ? 'Ready' : 'Not ready'; if (x.aceito && !x.lider && !x.bot) t.className = 'sim'; d.append(b, t); this.tags.set(x.id, d); return d; }));
    $('dcomeca').hidden = !lider; $('dcomeca').disabled = !prontos; $('dcomeca').textContent = chegou ? 'Start match' : 'Explore map'; $('dpronto').hidden = lider; $('dpronto').textContent = aceito ? 'Cancel ready' : 'Ready'; $('dpronto').classList.toggle('ja', aceito); const falta = gente.filter(x => !x.lider && !x.aceito);
    if (treino && chegou) this.avisa('Bots leave when a friend joins', true); else if (chegou && !cheios) this.avisa('Each team needs at least one player'); else if (chegou) this.avisa(lider ? falta.length ? `Waiting for ${falta.length > 2 ? falta.length + ' players' : falta.map(x => x.nome).join(' and ')} to be ready...` : '' : aceito ? falta.length ? 'Waiting for the others...' : `Waiting for ${gente[0].nome} to start...` : '', true); else if (!nova && lider && this.sigla) this.avisa('Tell your friends the code', true);
    if ($('settings').hidden && $('visual').hidden && $('loadout').hidden && $('ask').hidden) { if (nova) mark(lider ? $('bars').firstElementChild : $('dpronto')); else if (lider && prontos && !$('duelo').contains(document.activeElement)) mark($('dcomeca')); }
  }
  // ---------- mapas, modos e regras ----------
  // abre uma das LISTAS por cima do painel da sala; vazio fecha
  lista(t) {
    const D = $('dlista'), L = LISTAS[t], era = this.ls; D.hidden = !L; this.ls = t; for (const b of $('dcartas').children) b.classList.toggle('on', b.dataset.l === t); if (!L) return era && mark($('dcartas').querySelector(`[data-l=${era}]`));
    D.className = t; D.querySelector('h2').textContent = L.nome; const bt = (k, v, html) => { const b = document.createElement('button'); b.dataset.r = `${k}:${v}`; b.innerHTML = html; b.onclick = () => { this.audio.select(); this.act('regra', { [k]: v }); if (L.r) this.lista(''); }; return b; };
    D.lastElementChild.replaceChildren(...L.r ? L.l.map(([n, txt, img], i) => bt(L.r, i, `<i class="m-${img}"></i><span><b>${n}</b><small>${txt}</small></span>`)).filter((_, i) => !L.so || L.so.includes(i)) : L.l.map(([n, k, vs, f]) => { const d = document.createElement('div'); d.className = 'regra'; d.append(Object.assign(document.createElement('span'), { textContent: n }), ...vs.map(v => bt(k, v, f(v)))); return d; }));
    this.marcados(); mark(D.querySelector('[data-r].on'));
  }
  marcados() { for (const b of $('dlista').querySelectorAll('[data-r]')) { const [k, v] = b.dataset.r.split(':'); b.classList.toggle('on', this.regras[k] === +v); } }
  tabela(onde, L) { onde.classList.add('tabela'); const l = (cor, ...t) => { const d = document.createElement('div'); if (cor) d.style.setProperty('--c', cor); else d.className = 'cab'; t.forEach((x, i) => d.append(Object.assign(document.createElement(i ? 'b' : 'span'), { textContent: x }))); return d; }; onde.replaceChildren(l('', 'Player', 'Kills', 'Deaths', L.some(p => p.ping !== '') ? 'Ping' : ''), ...L.map(p => { const d = l(p.cor, p.nome, p.k, p.d, p.ping); if (p.time) d.className = 'time'; return d; })); }
  nome() { localStorage.nome = $('dnome').value; this.act('nome', $('dnome').value); }
  // com o código inteiro, mostra de quem é a sala; só entra quem clica em Join
  async procura(c) {
    this.vi = null; $('dachou').hidden = true; this.avisa('Looking for the room...', true);
    try { await this.act('procura', { c, f: (m, erro) => {
      if ($('dsala').value !== c || $('dsala').disabled || $('d-entrasala').hidden) return; const nova = m && !this.vi; this.vi = m; $('dachou').hidden = !m; if (!m) return this.avisa(erro); this.avisa(''); $('dachoun').textContent = `${m.nome}'s room`;
      $('dachour').textContent = `${MODOS[m.regras.eq]} · ${NOMES[m.regras.mp]} · ${m.gente} of 6 players · First to ${m.regras.k} · ${m.regras.m ? m.regras.m + ' min' : 'No time limit'}`; const nao = m.jogo ? 'In a match' : m.gente > 5 ? 'Full' : '', b = $('dachou').querySelector('button'); b.disabled = !!nao; b.textContent = nao || 'Join'; if (nova) { this.audio.select(); if (!nao) mark(b); }
    } }); } catch (e) { if (e.message) this.avisa(e.name === 'Error' ? e.message : 'Something went wrong. Try again'); }
  }
  async entraSala() {
    const t = $('dsala'), c = limpaCodigo(t.value), b = $('dachou').querySelector('button'); if (t.disabled) return; if (c.length < 6) return this.avisa('The code has 6 characters'); if (!this.vi) return this.procura(c); if (b.disabled) return;
    this.criou = false; this.sigla = c; t.disabled = b.disabled = true; this.audio.select(); this.avisa('Joining...', true);
    try { await this.act('entrarSala', c); } catch (e) { if (!e.message) return; this.avisa(e.name === 'Error' ? e.message : 'Something went wrong. Try again'); this.vi = null; $('dachou').hidden = true; t.disabled = false; t.focus(); t.select(); }
  }
  fase(f) { const [m, bom] = { pronta: ['Tell your friends the code', true], achou: ['Player found! Connecting...', true], fora: ['Lobby service offline. Try the long codes in Join a friend'], travou: ['A network blocked the connection. Try another network'] }[f] || ['']; this.avisa(m, bom); if (f === 'travou') { $('dsala').disabled = false; $('dachou').hidden = true; this.vi = null; } }
  async codigo(t) {
    const c = t.value.trim(); if (!c || t.ocupado) return; t.ocupado = true; this.audio.select();
    try { if (t.id === 'dvolta') { await this.act('completar', c); this.avisa('Connecting...', true); } else { this.criou = false; this.avisa('Creating the reply...', true); $('dresposta').value = await this.act('entrar', c); this.avisa('Send the reply. The match starts when your friend pastes it', true); } }
    catch (e) { if (e.message) this.avisa(e.name === 'Error' ? e.message : 'That code did not work. Ask for a new one'); t.value = ''; } t.ocupado = false;
  }
  settings(on) { this.audio.select(); const sala = this.kind === 'sala'; if (sala) this.lista(''); if (on && !$('duelo').hidden) { if (!sala) this.act('desistir'); $('duelo').hidden = true; } $('settings').hidden = !on; if (sala) $('duelo').hidden = $('dgente').hidden = on; $('results').hidden = on || !this.stats; $('menu').classList.toggle('set', on || sala); if (on) this.tab('game'); else { this.ajustes?.fecha(); mark($('b-settings')); } }
  // ---------- personalização ----------
  get costas() { return !$('visual').hidden && this.va === 'costas'; } // o boneco se vira para mostrar as costas
  visual(on) { this.prova('visual', on); if (on) this.vaba('cor'); else this.seletor.fecha(); }
  loadout(on) { this.prova('loadout', on); if (on) this.ldAbre('main', 'l' + this.act('loadouts').em); else this.act('mostraArma', 0); }
  // abre ou fecha um painel com o boneco à vista
  prova(id, on) {
    this.audio.select(); const sala = this.kind === 'sala'; if (sala) this.lista(''); if (on && !sala && !$('duelo').hidden) { this.act('desistir'); $('duelo').hidden = true; } if (on) $('settings').hidden = true; $(id).hidden = !on; if (sala) $('duelo').hidden = $('dgente').hidden = on;
    $('menu').classList.toggle('prova', on); $('menu').classList.toggle('set', on || sala); if (!on) mark($('b-' + id));
  }
  vaba(n) { this.va = n; for (const t of $('visual').querySelectorAll('[data-v]')) t.classList.toggle('on', t.dataset.v === n); this.vgrade(); mark(SO_COR ? $('vquadro') : $('visual').querySelector(`[data-v=${n}]`)); }
  // a aba da cor tem o seletor; as outras, quadros, e o primeiro é sempre "nenhum"
  vgrade() {
    const so = this.va === 'cor'; $('vcor').hidden = !so; $('vgrade').hidden = so; if (so) { $('vtinta').hidden = true; return this.seletor.abre(); }
    const n = this.va, v = this.act('visual'), dono = document.activeElement?.parentElement, foco = dono === $('vgrade') || dono === $('vtons') ? [...dono.children].indexOf(document.activeElement) : -1, tom = 'tom' + n, L = [['', 'None'], ...Object.entries(ACESSORIOS[n]).map(([k, a]) => [k, a.nome])];
    const f = [n, v[tom], this.act('corAtual')].join(); if (this.vfoto !== f) { this.vfoto = f; this.vf = this.act('fotos', n); }
    $('vgrade').replaceChildren(...L.map(([k, nome]) => {
      const b = document.createElement('button'), i = document.createElement(k ? 'img' : 'i'), s = document.createElement('span'); s.textContent = nome; if (i.tagName === 'IMG') { i.src = this.vf[k]; i.alt = ''; } else i.className = 'nada';
      b.className = v[n] === k ? 'on' : ''; b.setAttribute('aria-pressed', v[n] === k); b.append(i, s); b.onclick = () => { this.audio.select(); this.act('mudaVisual', { ...this.act('visual'), [n]: k }); this.vgrade(); }; return b;
    })); // a cor do acessório: só aparece quando há um acessório naquele lugar
    $('vtinta').hidden = false; const veste = v[n]; $('vtom').textContent = veste ? `${ACESSORIOS[n][v[n]].nome} color` : '';
    $('vtons').replaceChildren(...(veste ? [[null, 'Auto'], ...TONS.map((t, i) => [i, t.nome, '#' + t.hex.toString(16).padStart(6, '0')])] : []).map(([k, nome, c]) => {
      const b = document.createElement('button'); b.className = (c ? 'tom' : 'tom auto') + (v[tom] === k ? ' on' : ''); if (c) b.style.setProperty('--c', c); b.title = nome; b.setAttribute('aria-label', nome); b.setAttribute('aria-pressed', v[tom] === k); b.onclick = () => { this.audio.select(); this.act('mudaVisual', { ...this.act('visual'), [tom]: k }); this.vgrade(); }; return b;
    })); if (foco >= 0) mark(dono.children[Math.min(foco, dono.children.length - 1)]);
  }
  // ---------- loadout: a página principal e uma para cada espaço (a: primária, b: secundária, letal, tatico, perks) ----------
  get ld() { const D = this.act('loadouts'); return D.l[D.em]; }
  ldAbre(p, foco) { const de = this.lp; this.lp = p; if (p === 'a' || p === 'b') { const n = this.ld[p]; this.ac = n ? WEAPONS[indice(n)].classe : p === 'b' ? 0 : -1; } this.ldDesenha(); this.act('mostraArma', p === 'b' ? 1 : 0); const e = foco || (p === 'main' ? 'v' + de : ''), L = $('ldpag'); mark($('loadout').querySelector(`[data-f="${e}"]`) || L.querySelector('button.on') || L.querySelector('button') || $('ldabas').querySelector('.on')); }
  // guarda a mudança; se um espaço ocupado levou um ponto, avisa qual perk saiu
  ldMuda(m) { const a = this.ld, b = limpaLoadout({ ...a, ...m }), saiu = a.perks.filter(p => !b.perks.includes(p)); this.act('mudaLoadout', b); this.act('mostraArma', this.lp === 'b' ? 1 : 0); this.ldDesenha(); if (saiu.length && this.lp !== 'perks') $('ldtxt').textContent = `Out of points: ${saiu.map(p => PERKS[p].nome).join(' and ')} removed`; }
  ldDesenha() {
    const foco = document.activeElement?.dataset.f, D = this.act('loadouts'), L = this.ld, p = this.lp, F = this.act('fotosArsenal'), pag = $('ldpag'), T = $('ldabas'), usados = gasto(L.perks), total = pontos(L);
    const bt = (f, on, html, faz, txt = '') => { const b = document.createElement('button'); b.dataset.f = f; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', !!on); b.innerHTML = html; b.onclick = faz; b.onfocus = b.onmouseenter = () => diz(txt); return b; }, div = (id, ...f) => { const d = document.createElement('div'); d.className = id; d.append(...f); return d; };
    const padrao = this.act('espera') ? 'Changes apply on your next life' : '', diz = t => { $('ldtxt').textContent = t || padrao; }, nao = t => { this.audio.empty(); $('ldtxt').textContent = t; }, vazio = '<i class="nada"></i>';
    $('loadout').dataset.p = p; $('ldvolta').hidden = p === 'main'; $('ldclose').hidden = p !== 'main'; /* nas páginas internas só dá para voltar: com os dois botões, saía-se para o menu sem querer */ $('ldpontos').hidden = p !== 'perks'; $('ldpontos').innerHTML = `<b>${total - usados}</b> point${total - usados === 1 ? '' : 's'} left<span>${Array.from({ length: total }, (_, i) => `<i class="${i < usados ? 'v' : ''}"></i>`).join('')}</span>`; diz();
    if (p === 'main') {
      T.replaceChildren(...D.l.map((l, i) => bt('l' + i, i === D.em, l.nome, () => { this.audio.select(); this.act('usaLoadout', i); this.ldDesenha(); })));
      const arma = (v, nome) => { const n = L[v], l = L['p' + v]; return bt('v' + v, false, `<small>${nome}</small>${n ? `<img src="${this.act('fotoArma', [indice(n), l])}" alt="">` : vazio}<span>${n || 'None'}</span><em>${n ? l.map(q => PECAS[q].nome).join(', ') || (WEAPONS[indice(n)].txt ? WEAPONS[indice(n)].tipo : 'No attachments') : '+1 perk point'}</em>`, () => { this.audio.select(); this.ldAbre(v); }, n && WEAPONS[indice(n)].tipo); };
      const eq = (v, nome) => { const n = L[v]; return bt('v' + v, false, `<small>${nome}</small>${n ? `<img src="${F.equip[n]}" alt="">` : vazio}<span>${n ? EQUIPA[n].nome : 'None'}</span>${n ? '' : '<em>+1 perk point</em>'}`, () => { this.audio.select(); this.ldAbre(v); }, n && EQUIPA[n].txt); };
      const pk = bt('vperks', false, `<small>Perks<s>Versus only for now</s></small><em>${usados} of ${total} points</em><div>${L.perks.map(q => `<u><i class="${PERKS[q].g}">${icone(q)}</i>${PERKS[q].nome}</u>`).join('') || 'None'}</div>`, () => { this.audio.select(); this.ldAbre('perks'); }); pag.replaceChildren(div('ldarmas', arma('a', 'Primary'), arma('b', 'Secondary')), div('ldeq', eq('letal', 'Lethal'), eq('tatico', 'Tactical')), pk);
    } else if (p === 'a' || p === 'b') this.ldArma(L, p, F, { bt, div, diz, nao, vazio, pag, T });
    else if (p === 'perks') {
      T.replaceChildren(); pag.replaceChildren(...Object.entries(GRUPOS).map(([g, nome]) => { const h = document.createElement('small'); h.textContent = nome; return div('ldcol ' + g, h, ...Object.keys(PERKS).filter(q => PERKS[q].g === g).map(q => { const K = PERKS[q], tem = L.perks.includes(q), b = bt('p' + q, tem, `<i class="${g}">${icone(q)}</i><span>${K.nome}</span><b>${K.custo}</b>`, () => { const n = mudaPerk(L, q); if (typeof n === 'string') return nao(n); this.audio.swap(); this.ldMuda(n); diz(K.txt); }, K.txt + (K.so ? '. Versus only' : '')); b.classList.toggle('cheio', !tem && K.custo > total - usados); return b; })); }));
    } else {
      const O = p === 'letal' ? LETAIS : TATICOS, h = document.createElement('h2'); h.textContent = p === 'letal' ? 'Lethal' : 'Tactical'; T.replaceChildren(h);
      pag.replaceChildren(div('ldgrade', ...['', ...Object.keys(O)].map(k => bt('e' + k, L[p] === k, k ? `<img src="${F.equip[k]}" alt=""><span>${O[k].nome}</span>` : `${vazio}<span>None</span>`, () => { this.audio.swap(); this.ldMuda({ [p]: k }); }, k ? O[k].txt : 'Leave this empty for one more perk point'))));
    }
    if (foco) { const e = $('loadout').querySelector(`[data-f="${foco}"]`); if (e?.offsetParent) mark(e); }
  }
  // página de uma arma: classe, modelo, notas e attachments
  ldArma(L, v, F, { bt, div, diz, nao, vazio, pag, T }) {
    const outra = v === 'a' ? 'b' : 'a', cabe = v === 'a' ? null : serveB(L), classes = [['Pistols', 0], ['Assault', 2], ['SMGs', 1], ['LMGs', 3], ['Shotguns', 5], ['Marksman', 4], ['Snipers', 6], ['Special', 7]].filter(([, c]) => (v === 'a' ? PRIMARIAS : cabe).includes(WEAPONS[daClasse(c)[0]].nome)), n = L[v], max = maxPecas(L);
    const pega = i => { const w = WEAPONS[i].nome; if (v === 'b' && w === L.a) return nao('Already your primary weapon'); if (w === n) return; this.audio.select(); this.ac = WEAPONS[i].classe; this.ldMuda({ [v]: w, ['p' + v]: [] }); };
    T.replaceChildren(...classes.map(([t, c]) => bt('c' + c, c === this.ac, t, () => { this.audio.select(); this.ac = c; const i = daClasse(c).find(i => v === 'a' || WEAPONS[i].nome !== L.a); if (!n || WEAPONS[indice(n)].classe !== c) pega(i); else this.ldDesenha(); })), bt('c-1', !n, 'None', () => { if (!L[outra]) return nao('Keep at least one weapon'); this.audio.select(); this.ac = -1; this.ldMuda({ [v]: '', ['p' + v]: [] }); }, 'Leave this empty for one more perk point'));
    if (!n) { pag.replaceChildren(div('ldvazio', Object.assign(document.createElement('p'), { textContent: 'No weapon here. You get one more perk point.' }))); return; }
    this.fp ||= (l => { const f = this.act('fotoPecas', l); return Object.fromEntries(l.map((p, i) => [p, f[i]])); })(Object.keys(PECAS).filter(p => PECAS[p].monta));
    const em = indice(n), usa = L['p' + v], w = WEAPONS[em], base = notasCom(em), ta = document.createElement('div'); ta.id = 'anotas'; const foto = new Image(); foto.id = 'afoto'; foto.alt = ''; foto.src = this.act('fotoArma', [em, usa]);
    const troca = p => usa.includes(p) ? usa.filter(q => q !== p) : [...usa.filter(q => PECAS[q].lugar !== PECAS[p].lugar), p], notas = l => { // a faixa verde é o ganho das peças; a vermelha, o que elas tiram
      const x = notasCom(em, l); ta.innerHTML = /* só o pente mostra número, porque é uma contagem de tiros; o resto é a barra */ ['Damage', w.corpo ? 'Speed' : 'Fire rate', 'Accuracy', 'Range', 'Mobility', 'Magazine'].map((t, i) => { const d = x[i] - base[i]; return `<div class="${d > 0 ? 'mais' : d < 0 ? 'menos' : ''}"><span>${t}</span>${i < 5 ? `<i style="--a:${Math.min(x[i], base[i], 100)}%;--b:${Math.min(Math.max(x[i], base[i]), 100)}%"></i>` : `<b>${x[i]}</b><small>${d ? (d > 0 ? '+' : '−') + Math.abs(d) : ''}</small>`}</div>`; }).filter((_, i) => !w.corpo || (i !== 2 && i !== 5)).join(''); // faca e escudo não têm precisão nem pente
    }, resumo = w.txt ? w.tipo : `${w.tipo}. Attachments: ${usa.length} of ${max}`;
    const pecas = pecasDe(em).map(p => {
      const nova = troca(p), b = bt('q' + p, usa.includes(p), `${this.fp[p] ? `<img src="${this.fp[p]}" alt="">` : '<svg><use href="#i-drop"/></svg>'}<span>${PECAS[p].nome}</span><small>${LUGARES[PECAS[p].lugar]}</small>`, () => { if (nova.length > max) return nao(`Only ${max} attachments per weapon. Remove one first`); this.audio.swap(); this.ldMuda({ ['p' + v]: nova }); }); b.classList.toggle('cheio', nova.length > max);
      b.onfocus = b.onmouseenter = () => { diz(`${PECAS[p].nome}: ${PECAS[p].txt}`); notas(!usa.includes(p) && nova.length <= max ? limpaLista(em, nova) : usa); }; b.onmouseleave = () => { diz(resumo); notas(usa); }; return b; // passar por cima de uma peça já mostra o que ela faria
    });
    pag.replaceChildren(div('alista', ...daClasse(this.ac).map(i => { const b = bt('w' + i, i === em, `<img src="${F.armas[i]}" alt=""><span>${WEAPONS[i].nome}</span>`, () => pega(i), WEAPONS[i].tipo); b.classList.toggle('cheio', WEAPONS[i].nome === L[outra]); return b; })), div('aficha', foto, ta), w.txt ? div('asobre', Object.assign(document.createElement('p'), { textContent: w.txt })) : div('apecas', ...pecas)); notas(usa); diz(resumo);
  }
  tab(n) { for (const t of $('settings').querySelectorAll('[data-tab]')) { const on = t.dataset.tab === n; t.classList.toggle('on', on); $('t-' + t.dataset.tab).hidden = !on; if (on) mark(t); } this.ajustes.fecha(); this.ajustes.aba = n; $('cheia')?.sync(); /* o F11 também muda a tela cheia */ $('setpags').scrollTop = 0; this.ajustes.diz(); }
  ask(text, yes) { $('asktext').textContent = text; this.yes = yes; this.from = document.activeElement; $('ask').hidden = false; mark($('askno')); }
  answer(y) { $('ask').hidden = true; this.audio.select(); if (y) this.yes(); else if (this.from) mark(this.from); }
  back() { if (!$('ask').hidden) this.answer(false); else if (!$('settings').hidden) this.settings(false); else if (!$('visual').hidden) this.visual(false); else if (!$('loadout').hidden) { if (this.lp === 'main') this.loadout(false); else $('ldvolta').click(); } else if (this.kind === 'sala') { if (document.activeElement === $('dnome')) mark($('dcomeca').hidden ? $('dpronto') : $('dcomeca')); else if (!$('dlista').hidden) { this.audio.select(); this.lista(''); } else this.pick('leave'); } else if (!$('duelo').hidden) $('d-entrasala').hidden ? this.passo($('d-longo').hidden ? 'longo' : 'entrasala') : this.duelo(false); else if (!$('modos').hidden) { this.audio.select(); this.modos(); } }
  move(dx, dy) {
    if ($('ask').hidden && !$('visual').hidden && /^v(quadro|matiz)$/.test(document.activeElement.id)) return document.activeElement.passa(dx, dy);
    const grade = [$('visual'), $('loadout'), $('settings'), this.kind === 'sala' && !$('duelo').hidden ? $('dlista') : null].find(e => e && !e.hidden), foco = document.activeElement; if ($('ask').hidden && grade === $('settings') && dx) { // nas configurações, os lados mudam a página ou o valor
      if (foco.dataset.tab) { const T = [...grade.querySelectorAll('[data-tab]')]; return this.tab(T[(T.indexOf(foco) + dx + T.length) % T.length].dataset.tab); } if (foco.passa) { this.audio.tick(); return foco.passa(dx); }
      if (foco.type === 'range') { foco[dx > 0 ? 'stepUp' : 'stepDown'](); foco.dispatchEvent(new Event('input', { bubbles: true })); return foco.id.startsWith('vol') || this.audio.tick(); } // os volumes tocam a própria amostra
    }
    if ($('ask').hidden && grade) { // grade: vai ao botão mais próximo naquela direção
      const c = e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, L = [...grade.querySelectorAll('button,input')].filter(e => e.offsetParent), a = document.activeElement; if (!L.includes(a)) return mark(L[0]); const [x, y] = c(a); let m = null, mn = 1e9; for (const e of L) { const [X, Y] = c(e), f = (X - x) * dx + (Y - y) * dy, l = Math.abs((X - x) * dy) + Math.abs((Y - y) * dx); if (e !== a && f > 6 && f + l * 2.5 < mn && !(dx && l > 20)) { mn = f + l * 2.5; m = e; } } return m && mark(m);
    }
    const s = !$('ask').hidden ? $('ask') : !$('duelo').hidden ? $('duelo') : !$('modos').hidden ? $('mlista') : $('bars'), a = document.activeElement, L = [...s.querySelectorAll('button,input'), ...(this.kind === 'sala' && s === $('duelo') ? $('bars').children : [])].filter(e => e.offsetParent && !e.disabled), i = L.indexOf(a);
    if (i < 0) return L[0] && mark(L[0]);
    const d = s === $('ask') || s === $('duelo') || s === $('mlista') ? dx || dy : dy; if (d) mark(L[(i + d + L.length) % L.length]);
  }
  key(e) {
    if (!this.open) return; const campo = e.target, sai = campo.id === 'dnome' && campo.selectionStart === campo.selectionEnd && ((e.code === 'ArrowRight' && campo.selectionEnd === campo.value.length) || (e.code === 'ArrowLeft' && !campo.selectionStart)); // na ponta do texto, as setas saem do campo do nome
    if (escreve(e.target) && !sai && !(e.code === 'Escape' || (e.target.tagName === 'INPUT' && /^Arrow(Up|Down)$/.test(e.code)))) { if (/Enter$/.test(e.code)) { if (e.target.id === 'dsala') this.entraSala(); else if (e.target.id === 'dnome') this.back(); } return; } /* nos campos as teclas são texto */ const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code]; if (m) { e.preventDefault(); this.move(...m); }
    else if (e.code === 'Escape' && !e.repeat) this.back(); else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && (e.repeat || performance.now() < this.lock)) e.preventDefault(); // tiro ainda pressionado não escolhe nada
  }
  gamepad() {
    const p = navigator.getGamepads?.().find(x => x && x.mapping === 'standard'); if (!p) return; const ax = v => Math.abs(v) > .6 ? Math.sign(v) : 0, now = [...p.buttons.map(b => b.pressed)], sx = ax(p.axes[0]), sy = ax(p.axes[1]); now.push(sy < 0, sy > 0, sx < 0, sx > 0); const n = p.buttons.length, j = i => now[i] && !this.pad[i], was = this.pad.length; const go = i => was && j(i);
    if (this.open && this.ajustes?.pad(was ? now.slice(0, n).flatMap((v, i) => j(i) ? [i] : []) : [])) { /* esperando um botão para um comando */ } else if (this.open) { if (go(12) || go(n)) this.move(0, -1); if (go(13) || go(n + 1)) this.move(0, 1); if (go(14) || go(n + 2)) this.move(-1, 0); if (go(15) || go(n + 3)) this.move(1, 0); if (go(0)) { this.audio.start(); if (performance.now() > this.lock) document.activeElement?.click(); } if (go(1)) this.back(); } this.pad = now;
  }
}
