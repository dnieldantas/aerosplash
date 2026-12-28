/* Até 6 PCs na mesma partida. Todos entram pelo líder (id 0), que dá um número a cada um e apresenta os convidados entre si; cada par tenta então
   uma ligação direta, a mais rápida. Enquanto ela não sai, ou se a rede dos dois não deixar, o líder repassa os dados desse par.
   Recado certo: { d: de quem, r: para quem (um bit por jogador), m }. Pacote rápido: [de quem, para quem, ...números]. */
import { ErroRede, Rede } from './rede.js';

export const VAGAS = 6;
const ESPERA = 25000, bit = id => 1 << id; // ms para uma ligação sair antes de desistir dela
export class Malha {
  constructor(ev) { this.ev = ev; /* aberta(), veio(id), saiu(id), certo(de, m), rapido(de, números), caiu(motivo), pode() */ this.eu = 0; this.lider = false; this.elos = new Map(); this.pend = new Map(); this.gente = new Set(); this.on = false; this.vez = 0; this.teste = { atraso: 0, perda: 0, semDireto: false }; }
  elo(ev) { const r = new Rede({ aberta() {}, certo() {}, rapido() {}, caiu() {}, ...ev }); r.atraso = this.teste.atraso; r.perda = this.teste.perda; return r; }
  testa(o) { Object.assign(this.teste, o); for (const r of this.elos.values()) { r.atraso = this.teste.atraso; r.perda = this.teste.perda; } }
  fecha() { this.vez++; this.on = false; for (const r of [...this.elos.values(), ...this.pend.values()]) r.fecha(); this.primeiro?.fecha(); this.primeiro = null; this.elos.clear(); this.pend.clear(); this.gente.clear(); }

  // ---------- líder ----------
  abre() { this.fecha(); this.lider = this.on = true; this.eu = 0; }
  get cheia() { return this.gente.size + this.pend.size >= VAGAS - 1; }
  porta() { // uma ligação à espera de um convidado
    const chave = {}, vez = this.vez, r = this.elo({
      aberta: () => {
        this.pend.delete(chave); let id = 1; while (this.gente.has(id)) id++; const nao = id >= VAGAS ? 'cheia' : this.ev.pode(); if (nao) { r.manda({ t: '_', _: 'nao', m: nao }); return setTimeout(() => r.fecha(), 1500); }
        r.id = id; r.manda({ t: '_', _: 'id', id, g: [...this.gente] }); for (const o of this.elos.values()) o.manda({ t: '_', _: 'vem', id }); this.elos.set(id, r); this.gente.add(id); this.ev.veio(id);
      },
      certo: e => r.id && this.recebe(r.id, e), rapido: a => r.id && this.recebeRapido(r.id, a), caiu: () => r.id && this.perde(r.id),
    });
    this.pend.set(chave, r); setTimeout(() => { if (vez === this.vez && this.pend.get(chave) === r) { this.pend.delete(chave); r.fecha(); } }, ESPERA); return r;
  }
  perde(id) { if (!this.gente.delete(id)) return; this.elos.delete(id); for (const o of this.elos.values()) o.manda({ t: '_', _: 'sai', id }); this.ev.saiu(id); }
  // códigos longos: o líder gera a oferta, em vez de respondê-la. Sem limite de espera, porque há duas pessoas copiando e colando
  async cria() { this.abre(); const r = this.porta(); for (const [k, x] of this.pend) if (x === r) this.pend.delete(k); this.primeiro = r; return r.cria(); }
  async completa(c) { if (!this.primeiro) throw new ErroRede('Create the match again'); return this.primeiro.completa(c); }

  // ---------- convidado ----------
  bate() { // a ligação com o líder; o número de cada um chega por ela
    this.fecha(); this.lider = false; this.eu = -1; const r = this.primeiro = this.elo({ certo: e => this.recebe(0, e), rapido: a => this.recebeRapido(0, a), caiu: m => { this.fecha(); this.ev.caiu(m); } }); return r;
  }
  // apresentados pelo líder, os dois convidados trocam os códigos por ele mesmo; quem chegou por último oferece
  async liga(id) {
    if (this.teste.semDireto) return; const r = this.par(id), c = await r.cria(); this.manda({ t: '_', _: 'o', c }, id);
  }
  par(id) {
    this.pend.get(id)?.fecha(); this.elos.get(id)?.fecha(); this.elos.delete(id); const vez = this.vez, r = this.elo({ aberta: () => { if (this.pend.get(id) !== r) return r.fecha(); this.pend.delete(id); this.elos.set(id, r); }, certo: e => this.recebe(id, e), rapido: a => this.recebeRapido(id, a), caiu: () => { if (this.elos.get(id) === r) this.elos.delete(id); } }); // caiu a direta: volta a valer o repasse
    this.pend.set(id, r); setTimeout(() => { if (vez === this.vez && this.pend.get(id) === r) { this.pend.delete(id); r.fecha(); } }, ESPERA); return r;
  }
  async controle(de, m) {
    try {
      if (!this.lider && de === 0) {
        if (m._ === 'nao') { this.fecha(); return this.ev.caiu(m.m === 'cheia' ? 'This room is full' : 'This match already started. Try again when it ends'); }
        const ok = n => Number.isInteger(n) && n > 0 && n < VAGAS;
        if (m._ === 'id' && this.eu < 0 && ok(m.id) && Array.isArray(m.g)) { this.eu = m.id; this.on = true; this.elos.set(0, this.primeiro); this.primeiro = null; this.gente.add(0); const g = m.g.filter(n => ok(n) && n !== m.id); for (const n of g) this.gente.add(n); this.ev.aberta(); for (const n of g) this.liga(n).catch(() => {}); return; }
        if (m._ === 'vem' && ok(m.id) && m.id !== this.eu) return void this.gente.add(m.id);
        if (m._ === 'sai' && this.gente.delete(m.id)) { for (const L of [this.elos, this.pend]) { const r = L.get(m.id); L.delete(m.id); r?.fecha(); } return this.ev.saiu(m.id); }
      }
      if (this.lider || de < 1 || typeof m.c !== 'string') return;
      if (m._ === 'o' && !this.teste.semDireto) { const r = this.par(de), c = await r.entra(m.c); this.manda({ t: '_', _: 'r', c }, de); } else if (m._ === 'r') await this.pend.get(de)?.completa(m.c);
    } catch { /* a ligação direta não saiu: segue pelo líder */ }
  }

  // ---------- ida e volta ----------
  direto(id) { return this.elos.get(id)?.on; }
  // separa quem ouve direto de quem depende do líder
  rota(para) { const L = para === undefined ? [...this.gente] : this.gente.has(para) ? [para] : [], ja = []; let resto = 0; for (const id of L) if (id && this.direto(id)) ja.push(id); else if (!this.lider) resto |= bit(id); return [ja, resto]; }
  manda(m, para) { if (!this.on) return; const [ja, resto] = this.rota(para); for (const id of ja) this.elos.get(id).manda({ t: '.', d: this.eu, r: bit(id), m }); if (resto) this.elos.get(0)?.manda({ t: '.', d: this.eu, r: resto, m }); }
  estado(a) { if (!this.on) return; const [ja, resto] = this.rota(), b = new Float32Array(a.length + 2); b[0] = this.eu; b.set(a, 2); for (const id of ja) { b[1] = bit(id); this.elos.get(id).estado(b); } if (resto) { b[1] = resto; this.elos.get(0)?.estado(b); } }
  // só o líder pode trazer recados de outra pessoa
  vale(elo, de) { return de === elo || (!this.lider && elo === 0 && this.gente.has(de)); }
  recebe(elo, e) {
    if (e.t === '_') { if (elo === 0) this.controle(0, e); return; } if (e.t !== '.' || !this.vale(elo, e.d) || !e.m || typeof e.m.t !== 'string') return; const r = e.r | 0;
    if (this.lider) for (const id of this.gente) if (id !== elo && r & bit(id)) this.elos.get(id)?.manda({ t: '.', d: elo, r: bit(id), m: e.m });
    if (this.eu < 0 || !(r & bit(this.eu))) return; if (e.m.t === '_') this.controle(e.d === 0 ? -1 : e.d, e.m); else this.ev.certo(e.d, e.m);
  }
  recebeRapido(elo, a) {
    if (a.length < 3 || !this.vale(elo, a[0])) return; const r = a[1] | 0; if (this.lider) for (const id of this.gente) if (id !== elo && r & bit(id)) { const b = a.slice(); b[1] = bit(id); this.elos.get(id)?.estado(b); }
    if (this.eu >= 0 && r & bit(this.eu)) this.ev.rapido(a[0], a.subarray(2));
  }
}
