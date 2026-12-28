// Power-ups: em algumas waves você escolhe 1 de 3 ao terminar. Valem até o fim da partida e acumulam por nível.
// Ritmo: um power-up no meio do ciclo de 5 waves e, ao vencer o boss, uma recompensa forte (3, 5, 8, 10, 13...)
export const escolhaDa = w => w % 5 === 0 ? 'boss' : w % 5 === 3 ? 'comum' : '';
// Para criar um novo: uma linha em POWERS, o número dele em efeitos() e um símbolo #u-<id> em index.html.
// txt(n): o que o cartão mostra para o nível n (o total, não o acréscimo). boss: só aparece como recompensa de boss; muda o jeito de jogar e traz um limite
export const SURFA = 15; // segundos de prancha no mar; depois ela some e o tempo normal de afundar começa do zero
export const POWERS = {
  dano: { nome: 'High Pressure', max: 5, cor: 'agua', txt: n => `Shots deal ${15 * n}% more damage` },
  ritmo: { nome: 'Rapid Flow', max: 4, cor: 'agua', txt: n => `Fire ${10 * n}% faster` },
  cabeca: { nome: 'Sharp Eye', max: 3, cor: 'agua', txt: n => `Headshots deal ${Math.round((1.8 + .35 * n) * 10) / 10}x damage` },
  onda: { nome: 'Chain Splash', max: 3, cor: 'agua', txt: n => `Broken enemies burst, dealing ${15 + 15 * n} damage nearby` },
  bomba: { nome: 'Big Bubble', max: 3, cor: 'agua', txt: n => `Explosives: ${20 * n}% more damage and size, ${15 * n}% less water` },
  custo: { nome: 'Big Magazine', max: 3, cor: 'tanque', txt: n => `Magazines hold ${20 * n}% more shots` },
  recarga: { nome: 'Quick Reload', max: 3, cor: 'tanque', txt: n => `Reload ${25 * n}% faster, and water refills ${30 * n}% faster` },
  vida: { nome: 'Big Heart', max: 3, cor: 'corpo', txt: n => `${100 + 25 * n} maximum health, and heal 25 now` },
  gole: { nome: 'Refresher', max: 3, cor: 'corpo', txt: n => `Heal ${1 + 2 * n} for each enemy broken, up to ${10 + 15 * n} per wave` },
  escudo: { nome: 'Bubble Shield', max: 3, cor: 'corpo', txt: n => `Blocks one hit every ${ESPERA(n)} seconds` },
  impulso: { nome: 'Extra Dash', max: 2, cor: 'passo', txt: n => `Hold ${2 + n} dashes` },
  passo: { nome: 'Light Feet', max: 3, cor: 'passo', txt: n => `Move ${7 * n}% faster` },
  prancha: { nome: 'Surfboard', max: 1, cor: 'chefe', boss: 1, txt: () => `Surf for ${SURFA} seconds. Then it vanishes and you start to sink as usual. Recharges on land` },
  triplo: { nome: 'Triple Jump', max: 1, cor: 'chefe', boss: 1, txt: () => 'Jump twice more in the air' },
  fura: { nome: 'Piercing Water', max: 1, cor: 'chefe', boss: 1, txt: () => 'Shots go through the first enemy and hit a second for 60% damage' },
  arrasto: { nome: 'Wave Dash', max: 1, cor: 'chefe', boss: 1, txt: () => 'Dashing through enemies deals 45 damage and knocks them back' },
  folego: { nome: 'Second Wind', max: 1, cor: 'chefe', boss: 1, txt: () => 'Cheat death once per game, coming back with half your health' },
};
const ESPERA = n => 20 - 4 * n;
export function efeitos(up) {
  const n = id => up[id] || 0;
  return { dano: 1 + .15 * n('dano'), ritmo: 1 + .1 * n('ritmo'), cabeca: 1.8 + .35 * n('cabeca'), onda: n('onda') && 15 + 15 * n('onda'), bomba: 1 + .2 * n('bomba'), bombaAgua: 1 - .15 * n('bomba'), pente: 1 + .2 * n('custo'), pressa: 1 + .25 * n('recarga'), recarga: 1 + .3 * n('recarga'), vida: 100 + 25 * n('vida'), gole: n('gole') && 1 + 2 * n('gole'), goleMax: 10 + 15 * n('gole'), escudo: n('escudo') && ESPERA(n('escudo')), impulsos: 2 + n('impulso'), passo: 1 + .07 * n('passo'), pulos: 1 + n('triplo'), prancha: n('prancha'), fura: n('fura'), arrasto: n('arrasto') && 45, dash: 1, mirando: .6, troca: 1, empurra: 1, afunda: 1 }; // os cinco últimos só mudam com perks (loadout.js)
}
// três opções diferentes, sem as que já estão no máximo; se as de boss acabarem, as comuns completam
export function sortear(up, boss, q = 3, fora = {}) {
  const l = Object.keys(POWERS).filter(id => !fora[id] && (up[id] || 0) < POWERS[id].max && !!POWERS[id].boss === !!boss);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } const r = l.slice(0, q); return boss && r.length < q ? [...r, ...sortear(up, false, q - r.length, fora)] : r;
}
