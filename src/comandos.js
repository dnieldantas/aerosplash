/* Comandos do teclado, do mouse e do controle. Cada ação tem até dois botões de cada lado; o jogador troca em Settings e a escolha fica no computador.
   Para criar uma ação: uma linha em ACOES e o uso dela em input(), em main.js. Fixos: Esc pausa, F11 tela cheia, roda do mouse e, no controle, os direcionais analógicos e Menu. */
export const ACOES = {
  frente: { nome: 'Move forward', t: ['KeyW'] }, tras: { nome: 'Move back', t: ['KeyS'] }, esq: { nome: 'Move left', t: ['KeyA'] }, dir: { nome: 'Move right', t: ['KeyD'] },
  pula: { nome: 'Jump / glide', t: ['Space'], c: [0] }, impulso: { nome: 'Dash', t: ['ShiftLeft', 'ShiftRight'], c: [1] }, desliza: { nome: 'Slide', t: ['KeyC'], c: [10] },
  atira: { nome: 'Fire', t: ['Mouse0', 'Enter'], c: [7] }, mira: { nome: 'Aim', t: ['Mouse2'], c: [6] }, trava: { nome: 'Aim lock', t: ['KeyX'], c: [] }, visao: { nome: 'Aim view', t: ['KeyV'], c: [12] }, recarrega: { nome: 'Reload', t: ['KeyR'], c: [2] },
  letal: { nome: 'Throw lethal', t: ['KeyF'], c: [5] }, tatico: { nome: 'Throw tactical', t: ['KeyG'], c: [4] },
  arma1: { nome: 'Primary weapon', t: ['Digit1', 'Numpad1'], c: [] }, arma2: { nome: 'Secondary weapon', t: ['Digit2', 'Numpad2'], c: [] }, troca: { nome: 'Switch weapon', t: [], c: [3, 15] }, mao: { nome: 'Switch gun hand', t: ['KeyQ'], c: [13] },
  olhaC: { nome: 'Look up', t: ['ArrowUp'] }, olhaB: { nome: 'Look down', t: ['ArrowDown'] }, olhaE: { nome: 'Look left', t: ['ArrowLeft'] }, olhaD: { nome: 'Look right', t: ['ArrowRight'] },
};
export const VAGAS = 2, RESERVADAS = ['Escape', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'Backspace', 'Delete'];
export const normal = code => code === 'NumpadEnter' ? 'Enter' : code; // os dois Enter valem como um só
const padrao = () => Object.fromEntries(Object.entries(ACOES).map(([a, x]) => [a, { t: [...x.t], c: x.c && [...x.c] }]));
const vale = { t: v => typeof v === 'string' && /^[A-Za-z0-9]{1,24}$/.test(v) && !RESERVADAS.includes(v), c: v => Number.isInteger(v) && v >= 0 && v < 17 && v !== 9 };
// qualquer coisa vinda do disco vira um mapa válido: a mesma tecla nunca fica em duas ações
export function limpaComandos(o) {
  const M = padrao(); for (const lado of ['t', 'c']) { const usados = new Set(); for (const a in ACOES) { if (!ACOES[a][lado]) continue; const l = Array.isArray(o?.[a]?.[lado]) ? o[a][lado] : null; if (l) M[a][lado] = l.slice(0, VAGAS).filter(v => vale[lado](v) && !usados.has(v) && usados.add(v)); }
    for (const a in ACOES) if (ACOES[a][lado] && !Array.isArray(o?.[a]?.[lado])) M[a][lado] = M[a][lado].filter(v => !usados.has(v) && usados.add(v)); } return M;
}
export let mapa = limpaComandos((() => { try { return JSON.parse(localStorage.comandos); } catch { return null; } })());
const guarda = () => { localStorage.comandos = JSON.stringify(mapa); };
// põe v na vaga i da ação (v vazio limpa a vaga); devolve a ação que perdeu esse botão, se havia
export function liga(a, lado, i, v) {
  let de = null; if (v !== null) { if (!vale[lado](v)) return null; for (const b in mapa) { const l = mapa[b][lado], k = l?.indexOf(v) ?? -1; if (k >= 0) { if (b === a && k === i) return null; l.splice(k, 1); if (b !== a) de = b; else if (k < i) i--; } } }
  const l = mapa[a][lado]; v === null ? l.splice(i, 1) : l[Math.min(i, l.length)] = v; guarda(); return de;
}
export function restaura(lado) { const P = padrao(); for (const a in mapa) if (P[a][lado]) mapa[a][lado] = P[a][lado]; guarda(); }
export const acaoDe = code => Object.keys(mapa).find(a => mapa[a].t.includes(code));

const T = { Space: 'Space', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Caps', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '\'', Backquote: '`', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<', IntlRo: '/', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .' };
let letras = null; navigator.keyboard?.getLayoutMap?.().then(m => letras = m).catch(() => {}); // o nome segue o teclado da pessoa: a mesma tecla é Q num e A noutro
export const nomeTecla = c => T[c] || (/^(Key|Digit)|^(Semicolon|Quote|Bracket)/.test(c) && letras?.get(c)?.toUpperCase()) || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
export const nomeBotao = n => ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L Stick', 'R Stick', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →', 'Home'][n] || `Button ${n}`;
const CURTO = { Mouse0: 'M1', Mouse1: 'M3', Mouse2: 'M2', Mouse3: 'M4', Mouse4: 'M5', Space: 'Spc', ShiftLeft: 'Shf', ShiftRight: 'Shf', ControlLeft: 'Ctl', ControlRight: 'Ctl', AltLeft: 'Alt', AltRight: 'Alt', CapsLock: 'Cap', Enter: 'Ent' };
export const tecla = a => { const c = mapa[a].t[0]; return c ? CURTO[c] || nomeTecla(c).replace('Num ', 'N') : ''; }; // nome curto, para o painel do jogo
