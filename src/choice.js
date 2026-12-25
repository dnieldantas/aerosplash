// Escolha de power-up sem parar o jogo: uma faixa no topo da tela. Para não escolher sem querer, é preciso segurar 1 a 3 até o cartão
// encher de água (um toque rápido só troca de arma); soltar no meio esvazia. A próxima wave espera a escolha até o tempo acabar,
// e aí ela fica guardada para depois da wave.
const $ = id => document.getElementById(id), TEMPO = 25, SEGURA = .55; // segundos para decidir e segundos de tecla para encher
export class Choice {
  constructor(g) { this.g = g; this.on = false; this.held = -1; }
  open(title, list, P, yes) {
    Object.assign(this, { on: true, list, yes, P, held: -1, t: TEMPO, f: list.map(() => 0) });
    $('pick').innerHTML = `<h2>${title}</h2><div>` + list.map((c, i) => `<section class="${c.cor}" style="--n:${i}"><i><svg><use href="#u-${c.id}"/></svg></i><p><strong><kbd>${i + 1}</kbd>${c.nome}</strong><span>${c.txt}</span><span class="niv">${Array.from({ length: c.max }, (_, k) => `<em class="${k < c.n - 1 ? 'tem' : k === c.n - 1 ? 'vem' : ''}"></em>`).join('')}</span></p></section>`).join('') + `</div><footer><b></b><span>Hold ${list.length > 1 ? '1 to ' + list.length : '1'} to choose</span></footer>`; $('pick').className = 'abre';
    this.S = [...$('pick').querySelectorAll('section')]; this.barra = $('pick').querySelector('footer b');
  }
  pick(i) {
    if (!this.on || !this.list[i]) return false; this.on = false; const { fx, audio } = this.g, p = this.P.pos.clone(); p.y += 1; fx.bubbles(p, 26, 4);
    audio.pop(); this.S[i].classList.add('foi'); $('pick').className = 'fecha'; this.yes(this.list[i].id); return true;
  }
  clear() { this.on = false; $('pick').className = ''; $('pick').textContent = ''; }
  // guarda a escolha: some da tela e volta depois da próxima wave
  later() { this.on = false; $('pick').className = 'fecha'; }
  update(dt) {
    if (!this.on) return; this.t -= dt; this.barra.style.width = Math.max(0, this.t / TEMPO * 100).toFixed(1) + '%';
    for (let i = 0; i < this.list.length && this.on; i++) {
      const was = this.f[i], h = this.held === i, f = this.f[i] = h ? Math.min(1, was + dt / SEGURA) : Math.max(0, was - dt * 2.5); this.S[i].classList.toggle('sel', h); if (f === was) continue;
      this.S[i].style.setProperty('--f', (f * 100).toFixed(1) + '%'); if ((f * 8 | 0) > (was * 8 | 0)) this.g.audio.gulp(f); if (f >= 1) this.pick(i);
    }
    if (this.on && this.t <= 0) this.later();
  }
}
