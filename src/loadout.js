/* Loadout: arma primária e secundária com attachments, um item letal, um tático e os perks. Vale na horda e no Versus.
   Os perks custam pontos: são 8, e cada espaço vazio (arma ou equipamento) dá mais um.
   Para criar um perk: uma linha em PERKS e um desenho em ui/icones.js. O efeito pode ser:
     ficha(w)  muda a cópia da ficha de cada arma;   k(k)  muda os valores do jogador, os mesmos dos power-ups (powers.js);
     ou nenhum dos dois, quando o jogo pergunta P.perk('<id>') no lugar em que ele age.
   rede: os outros PCs precisam saber. A posição na lista REDE vai no pacote de posição, como um bit. */
import { WEAPONS, daClasse } from './weapons.js';
import { MAX, limpaLista } from './attach.js';

export const PONTOS = 8, QUANTOS = 5; // pontos de perk; loadouts guardados
export const GRUPOS = { speed: 'Speed', handling: 'Handling', stealth: 'Stealth', awareness: 'Awareness', resistance: 'Resistance', equipment: 'Equipment', elite: 'Elite' };
export const PERKS = {
  carrega: { nome: 'Heavy Lifter', g: 'speed', custo: 1, txt: 'The heavier the gun, the more this helps: 60% less slowdown', ficha: w => { if (w.passo < 1) w.passo += (1 - w.passo) * .6; } },
  maratona: { nome: 'Marathon', g: 'speed', custo: 2, txt: 'Dashes come back 50% faster', k: k => { k.dash *= 1.5; } },
  destreza: { nome: 'Sleight of Hand', g: 'speed', custo: 2, txt: 'Reload 40% faster', k: k => { k.pressa *= 1.4; } },
  agil: { nome: 'Agility', g: 'speed', custo: 3, txt: 'Move 12% faster', k: k => { k.passo *= 1.12; } },
  espreita: { nome: 'Stalker', g: 'speed', custo: 3, txt: 'Move at full speed while aiming', k: k => { k.mirando = 1; } },

  correndo: { nome: 'On the Go', g: 'handling', custo: 1, txt: 'Each dash finishes half of your reload' },
  rapido: { nome: 'Quickdraw', g: 'handling', custo: 2, txt: 'Aim and switch weapons twice as fast', ficha: w => { w.tMira *= .5; }, k: k => { k.troca = .6; } }, // a troca já conta metade do tempo de mira, que também cai
  coldre: { nome: 'Self Reload', g: 'handling', custo: 2, txt: 'The gun you put away reloads itself in 2 seconds, with water from your tank' },
  longe: { nome: 'Long Stream', g: 'handling', custo: 2, txt: 'Your shots keep full damage from 60% farther away', ficha: w => { if (w.cai) w.cai = [w.cai[0] * 1.6, w.cai[1] * 1.6, w.cai[2]]; } },
  firme: { nome: 'Steady Hands', g: 'handling', custo: 3, txt: '35% less recoil', ficha: w => { w.rec *= .65; w.mira *= .65; } },

  anonimo: { nome: 'Takedown', g: 'stealth', custo: 2, rede: 1, so: 1, txt: 'Splashing a rival gives you 40 health back, and they never see your name' },
  incognito: { nome: 'Incog', g: 'stealth', custo: 2, rede: 1, so: 1, txt: 'Rivals only see your outline and name from very close' },
  oculto: { nome: 'Blind Eye', g: 'stealth', custo: 2, rede: 1, so: 1, txt: 'Your hits never show where they came from' },
  silencio: { nome: 'Dead Silence', g: 'stealth', custo: 2, rede: 1, so: 1, txt: 'Your steps, jumps and dashes make no sound' },
  semsinal: { nome: 'Off the Grid', g: 'stealth', custo: 2, rede: 1, so: 1, txt: 'Nothing can mark you: sensors, Recon, Ping or Wiretap' },

  vigia: { nome: 'SitRep', g: 'awareness', custo: 1, so: 1, txt: 'See rival mines and gadgets through walls' },
  olhos: { nome: 'Keen Eye', g: 'awareness', custo: 1, so: 1, txt: 'See outlines and names from twice as far' },
  ouvido: { nome: 'Amplify', g: 'awareness', custo: 2, so: 1, txt: 'Rival movement is much louder and heard from farther' },
  recon: { nome: 'Recon', g: 'awareness', custo: 2, txt: 'Your explosives mark everyone they hit for 5 seconds' },
  escuta: { nome: 'Wiretap', g: 'awareness', custo: 3, txt: 'Every 10 seconds, the closest enemy is marked' },

  foco: { nome: 'Focus', g: 'resistance', custo: 1, txt: 'Getting hit barely shakes your view' },
  sereno: { nome: 'Tac Resist', g: 'resistance', custo: 1, so: 1, txt: 'Flashbangs and concussions last 60% less on you' },
  ancora: { nome: 'Resilience', g: 'resistance', custo: 2, txt: '60% less knockback, and you sink half as fast', k: k => { k.empurra = .4; k.afunda = .5; } },
  colete: { nome: 'Blast Shield', g: 'resistance', custo: 2, txt: '45% less damage from explosions' },
  icu: { nome: 'ICU', g: 'resistance', custo: 3, txt: 'Health comes back twice as soon. In hordes, it returns up to 40' },

  maistatico: { nome: 'Extra Tactical', g: 'equipment', custo: 1, txt: 'Carry two tacticals' },
  maisletal: { nome: 'Extra Lethal', g: 'equipment', custo: 2, txt: 'Carry two lethals' },
  coleta: { nome: 'Scavenger', g: 'equipment', custo: 2, txt: 'Every enemy you break gives water. Rivals also give back equipment' },
  cheio: { nome: 'Fully Loaded', g: 'equipment', custo: 2, txt: 'Shots, lethals and tacticals use 30% less water', ficha: w => { w.agua *= .7; } },
  maispeca: { nome: 'Extra Attachment', g: 'equipment', custo: 3, txt: 'Three attachments per weapon' },

  dupla: { nome: 'Overkill', g: 'elite', custo: 2, txt: 'Carry a primary weapon as your secondary' },
  sorte: { nome: 'Gambler', g: 'elite', custo: 2, txt: 'A random extra perk in each life' },
  ping: { nome: 'Ping', g: 'elite', custo: 3, txt: 'Breaking an enemy marks the others around for 3 seconds' },
  estouro: { nome: 'Danger Close', g: 'elite', custo: 4, txt: 'Explosions are 25% stronger and larger', k: k => { k.bomba *= 1.25; } },
  sequencia: { nome: 'Deadeye', g: 'elite', custo: 4, txt: 'Each rival splashed in a life adds 10% damage, up to 40%. In hordes, every 8 enemies' },
};
const IDS = Object.keys(PERKS), REDE = IDS.filter(p => PERKS[p].rede);
export const bitsDe = l => REDE.reduce((b, p, i) => l.includes(p) ? b | 1 << i : b, 0), temBit = (b, p) => !!(b >> REDE.indexOf(p) & 1);

// ---------- equipamento ----------
// dano e raio: multiplicam a bomba de bolha; agua: quanto tira do tanque; espeta: gruda onde bate; pavio: segundos até agir
export const LETAIS = {
  bolha: { nome: 'Bubble Bomb', txt: 'Bursts on impact', agua: 35 },
  frag: { nome: 'Frag Grenade', txt: 'Bounces and bursts after 2 seconds. The strongest blast', agua: 30, pavio: 2, vel: 24, dano: 1.4, raio: 1.1 },
  semtex: { nome: 'Semtex', txt: 'Sticks to walls and enemies, then bursts', agua: 30, pavio: 1.5, vel: 25, espeta: 1, dano: 1.2, raio: .9 },
  faca: { nome: 'Ice Knife', txt: 'Breaks a rival in one hit. Walk over it to pick it up again', agua: 10, vel: 50, espeta: 1, golpe: 125, dura: 20 },
  mina: { nome: 'I.E.D.', txt: 'Sticks to a surface and bursts when an enemy comes close', agua: 30, vel: 15, espeta: 1, dano: 1.25, raio: .9, dura: 60, sente: 3.4 },
};
export const TATICOS = {
  clarao: { nome: 'Flashbang', txt: 'Blinds everyone who sees it burst', agua: 15, pavio: 1.3, vel: 24 },
  atordoa: { nome: 'Concussion', txt: 'Slows movement and aim nearby', agua: 15, pavio: 1.2, vel: 24, raio: 9 },
  nevoa: { nome: 'Fog Grenade', txt: 'A thick cloud that hides everything for 10 seconds. Horde enemies inside slow down', agua: 15, pavio: 1, vel: 22, raio: 5.2, fica: 10 },
  sensor: { nome: 'Motion Sensor', txt: 'Marks enemies nearby, even behind walls, for 30 seconds', agua: 15, vel: 13, espeta: 1, dura: 30, raio: 17 },
  trofeu: { nome: 'Trophy System', txt: 'Destroys the next 3 explosives that come close', agua: 20, vel: 9, espeta: 1, dura: 60, raio: 9, cargas: 3 },
};
export const EQUIPA = { ...LETAIS, ...TATICOS }, TIPOS = Object.keys(EQUIPA); // a posição em TIPOS vai pela rede

// ---------- o que cabe num loadout ----------
const nomes = c => c.flatMap(daClasse).map(i => WEAPONS[i].nome);
export const PRIMARIAS = nomes([1, 2, 3, 4, 5, 6]), SECUNDARIAS = nomes([0, 7]), indice = n => WEAPONS.findIndex(w => w.nome === n);
export const VAGAS = ['a', 'b', 'letal', 'tatico'], pontos = L => PONTOS + VAGAS.filter(v => !L[v]).length, gasto = l => l.reduce((s, p) => s + PERKS[p].custo, 0);
// por enquanto os perks não valem na horda, até serem balanceados para ela: sai também o que só cabe com eles (terceira peça e segunda arma primária)
export const paraHorda = L => { const b = !L.b || SECUNDARIAS.includes(L.b); return { ...L, perks: [], pa: L.pa.slice(0, MAX), b: b ? L.b : 'Droplet', pb: b ? L.pb.slice(0, MAX) : [] }; };
export const maxPecas = L => L.perks.includes('maispeca') ? 3 : MAX, serveB = L => L.perks.includes('dupla') ? [...SECUNDARIAS, ...PRIMARIAS] : SECUNDARIAS;
const PADRAO = [
  { nome: 'Assault', a: 'Current', pa: ['dot', 'grip'], b: 'Droplet', pb: [], letal: 'frag', tatico: 'clarao', perks: ['destreza', 'rapido', 'coleta', 'foco', 'maistatico'] },
  { nome: 'Runner', a: 'Brook', pa: ['holo'], b: 'Squirt', pb: [], letal: 'semtex', tatico: 'atordoa', perks: ['agil', 'maratona', 'longe', 'correndo'] },
  { nome: 'Breacher', a: 'Surge', pa: [], b: 'Droplet', pb: ['dot'], letal: 'bolha', tatico: 'trofeu', perks: ['carrega', 'colete', 'ancora', 'longe', 'foco'] },
  { nome: 'Sniper', a: 'Abyss', pa: [], b: 'Geyser', pb: ['dot'], letal: 'mina', tatico: 'sensor', perks: ['rapido', 'incognito', 'silencio', 'oculto'] },
  { nome: 'Heavy', a: 'Torrent', pa: ['holo', 'grip'], b: 'Droplet', pb: [], letal: 'faca', tatico: 'nevoa', perks: ['cheio', 'carrega', 'icu', 'recon'] },
];
// qualquer coisa vinda do disco vira um loadout válido. A ordem importa: os perks mudam o que cabe, e os espaços vazios mudam os pontos
export function limpaLoadout(o, n = 0) {
  const d = PADRAO[n % PADRAO.length]; if (!o || typeof o !== 'object') o = d; const um = (v, l) => l.includes(v) ? v : '';
  const L = { nome: d.nome, a: um(o.a, PRIMARIAS), letal: um(o.letal, Object.keys(LETAIS)), tatico: um(o.tatico, Object.keys(TATICOS)), perks: [...new Set(Array.isArray(o.perks) ? o.perks : [])].filter(p => PERKS[p]) };
  L.b = um(o.b, serveB(L)); if (!L.a && !L.b) L.a = d.a; if (L.a === L.b) L.b = ''; // sempre com uma arma, e nunca duas iguais
  while (gasto(L.perks) > pontos(L)) L.perks.pop(); if (L.b && !serveB(L).includes(L.b)) L.b = '';
  L.pa = L.a ? limpaLista(indice(L.a), o.pa, maxPecas(L)) : []; L.pb = L.b ? limpaLista(indice(L.b), o.pb, maxPecas(L)) : []; return L;
}
export const limpaTudo = o => ({ em: Number.isInteger(o?.em) && o.em >= 0 && o.em < QUANTOS ? o.em : 0, l: Array.from({ length: QUANTOS }, (_, i) => limpaLoadout(o?.l?.[i], i)) });
// põe ou tira um perk; devolve o motivo quando não dá
export function mudaPerk(L, p) {
  if (L.perks.includes(p)) return limpaLoadout({ ...L, perks: L.perks.filter(q => q !== p) }); const falta = gasto(L.perks) + PERKS[p].custo - pontos(L);
  return falta > 0 ? `You need ${falta} more point${falta > 1 ? 's' : ''}` : limpaLoadout({ ...L, perks: [...L.perks, p] });
}
export const sorteia = l => { const c = IDS.filter(p => !l.includes(p) && !['sorte', 'dupla', 'maispeca'].includes(p)); return c[Math.random() * c.length | 0]; }; // Gambler: fora os que só mudam a montagem do loadout
