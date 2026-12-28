/* Sala com código curto. Os dois PCs precisam se achar antes da ligação direta: quem cria a sala escuta num quadro de recados público (MQTT),
   num endereço que só sai do código, e quem entra deixa ali o pedido. Pela rede pública passam só esses dois recados, cifrados com o código;
   a partida em si vai direto de um PC ao outro (rede.js). Os serviços são gratuitos e sem garantia: usamos dois ao mesmo tempo, e se ambos
   falharem restam os códigos longos. */
import { ErroRede, PROTO } from './rede.js';

const QUADROS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', TAM = 6; // sem 0/O, 1/I/L, que se confundem ao ditar
const te = new TextEncoder(), td = new TextDecoder(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), sorteia = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const limpaCodigo = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, TAM), codigoCerto = s => s.length === TAM && [...s].every(c => LETRAS.includes(c));
const novoCodigo = () => { let s = ''; while (s.length < TAM) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 256 - 256 % LETRAS.length && s.length < TAM) s += LETRAS[b % LETRAS.length]; return s; };

// o mínimo do MQTT 3.1.1: entrar, assinar um assunto, publicar e manter a linha viva
const texto = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }, pacote = (tipo, corpo) => { const t = []; let n = corpo.length; do { t.push(n % 128 | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); return new Uint8Array([tipo, ...t, ...corpo]); };
class Quadro {
  constructor(url, assina, chegou) { Object.assign(this, { url, assina, chegou, pronto: false, fim: false }); this.abre(); }
  abre() {
    if (this.fim) return; const w = this.w = new WebSocket(this.url, 'mqtt'); w.binaryType = 'arraybuffer'; let resto = new Uint8Array(0);
    w.onopen = () => w.send(pacote(0x10, [...texto('MQTT'), 4, 2, 0, 40, ...texto('a' + sorteia(8))]));
    w.onmessage = e => {
      const b = new Uint8Array(e.data), t = new Uint8Array(resto.length + b.length); t.set(resto); t.set(b, resto.length); resto = t.length > 65536 ? new Uint8Array(0) : t;
      for (;;) { let n = 0, i = 1, k = 0; for (; i < resto.length && i < 5; i++, k += 7) { n |= (resto[i] & 127) << k; if (!(resto[i] & 128)) break; } if (i >= resto.length || resto[i] & 128 || resto.length < i + 1 + n) break; this.le(resto[0] >> 4, resto.subarray(i + 1, i + 1 + n)); resto = resto.slice(i + 1 + n); }
    };
    w.onclose = () => { this.pronto = false; clearInterval(this.vivo); if (!this.fim) this.volta = setTimeout(() => this.abre(), 2500); };
  }
  le(tipo, c) { if (tipo === 2 && !c[1]) this.w.send(pacote(0x82, [0, 1, ...texto(this.assina), 0])); else if (tipo === 9) { this.pronto = true; clearInterval(this.vivo); this.vivo = setInterval(() => this.w.readyState === 1 && this.w.send(pacote(0xc0, [])), 25000); this.ligou?.(); } else if (tipo === 3) this.chegou(c.slice(2 + (c[0] << 8 | c[1]))); }
  publica(assunto, dados) { if (this.pronto && this.w.readyState === 1) this.w.send(pacote(0x30, [...texto(assunto), ...dados])); }
  fecha() { this.fim = true; clearInterval(this.vivo); clearTimeout(this.volta); this.w.onmessage = this.w.onopen = null; this.w.close(); }
}
export class Sala {
  constructor(rede, avisa) { this.rede = rede; this.avisa = avisa; this.q = []; this.vez = 0; } // avisa(fase): 'pronta', 'achou', 'fora' (serviços fora do ar), 'cheia', 'travou' (a ligação direta não saiu)
  async abre(codigo, dono) {
    this.fecha(); const vez = this.vez, base = await crypto.subtle.importKey('raw', te.encode(codigo), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('AeroSplash sala'), iterations: 250000 }, base, 384)); // demora de propósito: encarece adivinhar códigos
    this.chave = await crypto.subtle.importKey('raw', b.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']); if (vez !== this.vez) throw new ErroRede(''); const raiz = 'aerosplash/' + hex(b.slice(0, 16)); this.meu = raiz + (dono ? '/dono' : '/visita'); this.dele = raiz + (dono ? '/visita' : '/dono');
    this.q = QUADROS.map(u => new Quadro(u, this.meu, d => this.recebe(d, vez)));
  }
  async recebe(d, vez) { try { const m = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.chave, d.slice(12)))); if (vez === this.vez && typeof m?.id === 'string') await this.ouve(m); } catch { /* recado de outra coisa, ou estragado */ } }
  async manda(m) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.chave, te.encode(JSON.stringify(m)))), d = new Uint8Array([...iv, ...c]); for (const q of this.q) q.publica(this.dele, d); }
  semServico(s) { clearTimeout(this.tempo); this.tempo = setTimeout(() => { if (!this.q.some(q => q.pronto)) this.avisa('fora'); }, s * 1000); }
  // quem cria: o código vale enquanto a tela estiver aberta. Cada pedido é respondido uma vez, e a resposta é repetida se o pedido se repetir
  async cria(codigo = novoCodigo()) { // com o código antigo, reabre a mesma sala depois que alguém sai
    await this.abre(codigo, true); let pedido = '', resposta = null; const vez = this.vez; this.semServico(14); for (const q of this.q) q.ligou = () => pedido || this.avisa('pronta');
    this.ouve = async m => {
      if (m.t !== 'pede' || typeof m.c !== 'string') return; if (m.v !== PROTO) return this.manda({ t: 'nao', id: m.id, m: 'versao' });
      if (pedido && m.id !== pedido && performance.now() - this.desde < 12000) return this.manda({ t: 'nao', id: m.id, m: 'cheia' }); // já está ligando com outra pessoa
      if (m.id !== pedido) { pedido = m.id; this.desde = performance.now(); resposta = null; this.avisa('achou'); const c = await this.rede.entra(m.c); if (vez !== this.vez || pedido !== m.id) return; resposta = { t: 'sim', id: m.id, c }; clearTimeout(this.tempo); this.tempo = setTimeout(() => { if (!this.rede.on) { pedido = ''; this.avisa('travou'); } }, 20000); }
      if (resposta) await this.manda(resposta);
    };
    return codigo;
  }
  // quem entra: repete o pedido até ouvir a resposta
  async entra(codigo) {
    const [oferta] = await Promise.all([this.rede.cria(), this.abre(codigo, false)]), id = sorteia(8), vez = this.vez, pede = () => this.manda({ t: 'pede', id, v: PROTO, c: oferta }).catch(() => {});
    return new Promise((ok, falha) => {
      this.desiste = () => falha(new ErroRede('')); let feito = false; const acaba = m => { clearInterval(this.repete); clearTimeout(this.tempo); if (m) { this.desiste = null; this.fecha(); this.rede.fecha(); falha(new ErroRede(m)); } }; for (const q of this.q) q.ligou = pede; this.repete = setInterval(pede, 1500);
      this.tempo = setTimeout(() => acaba(this.q.some(q => q.pronto) ? 'Room not found. Check the code' : 'Could not reach the lobby service. Try the long codes'), 12000);
      this.ouve = async m => {
        if (m.id !== id || feito) return; if (m.t === 'nao') return acaba(m.m === 'versao' ? 'Your friend has a different version of the game' : 'This room is full');
        if (m.t !== 'sim' || typeof m.c !== 'string') return; feito = true; acaba(); await this.rede.completa(m.c); if (vez !== this.vez) return; this.avisa('achou'); ok(); this.tempo = setTimeout(() => { if (!this.rede.on) this.avisa('travou'); }, 20000);
      };
    });
  }
  fecha() { this.vez++; clearInterval(this.repete); clearTimeout(this.tempo); for (const q of this.q) q.fecha(); this.q = []; this.ouve = () => {}; const d = this.desiste; this.desiste = null; d?.(); }
}
