/* Sala com código curto. Os dois PCs precisam se achar antes da ligação direta: quem cria a sala escuta num quadro de recados público (MQTT),
   num endereço que só sai do código, e quem entra deixa ali o pedido. Pela rede pública passam só esses dois recados, cifrados com o código;
   a partida em si vai direto de um PC ao outro (rede.js). Os serviços são gratuitos e sem garantia: usamos três ao mesmo tempo, e se todos
   falharem restam os códigos longos. */
import { ErroRede, PROTO } from './rede.js';

const QUADROS = [['wss://broker.emqx.io:8084/mqtt'], ['wss://broker.hivemq.com:8884/mqtt'], ['wss://public.cloud.shiftr.io', 'public', 'public']], // o último pede este usuário e esta senha, que são públicos
  LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', TAM = 6; // sem 0/O, 1/I/L, que se confundem ao ditar
const te = new TextEncoder(), td = new TextDecoder(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), sorteia = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const limpaCodigo = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, TAM), codigoCerto = s => s.length === TAM && [...s].every(c => LETRAS.includes(c));
const novoCodigo = () => { let s = ''; while (s.length < TAM) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 256 - 256 % LETRAS.length && s.length < TAM) s += LETRAS[b % LETRAS.length]; return s; };

// o mínimo do MQTT 3.1.1: entrar, assinar um assunto, publicar e manter a linha viva
const texto = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }, pacote = (tipo, corpo) => { const t = []; let n = corpo.length; do { t.push(n % 128 | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); return new Uint8Array([tipo, ...t, ...corpo]); };
class Quadro {
  constructor([url, ...conta], assina, chegou) { Object.assign(this, { url, conta, assina, chegou, pronto: false, fim: false }); this.abre(); }
  abre() {
    if (this.fim) return; const w = this.w = new WebSocket(this.url, 'mqtt'); w.binaryType = 'arraybuffer'; let resto = new Uint8Array(0);
    w.onopen = () => w.send(pacote(0x10, [...texto('MQTT'), 4, this.conta.length ? 0xc2 : 2, 0, 40, ...texto('a' + sorteia(8)), ...this.conta.flatMap(texto)]));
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
  constructor(malha, avisa, info) { this.malha = malha; this.avisa = avisa; this.info = info; this.codigo = ''; this.q = []; this.vez = 0; } // avisa(fase): 'pronta', 'achou', 'fora' (serviços fora do ar), 'travou' (a ligação direta não saiu). info(): o que mostrar da sala a quem ainda não entrou
  async abre(codigo, dono) {
    this.fecha(); const vez = this.vez, base = await crypto.subtle.importKey('raw', te.encode(codigo), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('AeroSplash sala'), iterations: 250000 }, base, 384)); // demora de propósito: encarece adivinhar códigos
    this.chave = await crypto.subtle.importKey('raw', b.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']); if (vez !== this.vez) throw new ErroRede(''); const raiz = 'aerosplash/' + hex(b.slice(0, 16)); this.meu = raiz + (dono ? '/dono' : '/visita'); this.dele = raiz + (dono ? '/visita' : '/dono');
    this.q = QUADROS.map(u => new Quadro(u, this.meu, d => this.recebe(d, vez))); this.codigo = codigo;
  }
  async recebe(d, vez) { try { const m = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.chave, d.slice(12)))); if (vez === this.vez && typeof m?.id === 'string') await this.ouve(m); } catch { /* recado de outra coisa, ou estragado */ } }
  async manda(m) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.chave, te.encode(JSON.stringify(m)))), d = new Uint8Array([...iv, ...c]); for (const q of this.q) q.publica(this.dele, d); }
  semServico(s) { clearTimeout(this.tempo); this.tempo = setTimeout(() => { if (!this.q.some(q => q.pronto)) this.avisa('fora'); }, s * 1000); }
  // o líder: o código vale enquanto a sala existir. Cada pedido é respondido uma vez, e a resposta é repetida se o pedido se repetir
  async cria(codigo = novoCodigo()) {
    await this.abre(codigo, true); const pedidos = new Map(), vistos = new Set(), vez = this.vez; this.semServico(14); for (const q of this.q) q.ligou = () => this.avisa('pronta');
    this.ouve = async m => {
      if (m.t === 've') { const k = m.id + m.n; if (vistos.has(k)) return; if (vistos.size > 200) vistos.clear(); vistos.add(k); return this.manda(m.v === PROTO ? { t: 'sala', id: m.id, ...this.info() } : { t: 'nao', id: m.id, m: 'versao' }); }
      if (m.t !== 'pede' || typeof m.c !== 'string') return; if (m.v !== PROTO) return this.manda({ t: 'nao', id: m.id, m: 'versao' }); const p = pedidos.get(m.id); if (p) return p.resposta && this.manda(p.resposta);
      const nao = this.malha.cheia ? 'cheia' : this.malha.ev.pode(); const novo = { resposta: nao ? { t: 'nao', id: m.id, m: nao } : null }; pedidos.set(m.id, novo); /* os serviços repetem recados, às vezes com atraso: um pedido recusado continua recusado */ if (nao) return this.manda(novo.resposta);
      if (pedidos.size > 60) pedidos.delete(pedidos.keys().next().value); this.avisa('achou'); const r = this.malha.porta(), c = await r.entra(m.c); if (vez !== this.vez) return;
      setTimeout(() => { if (vez === this.vez && !r.abriu) this.avisa('travou'); }, 20000); novo.resposta = { t: 'sim', id: m.id, c }; await this.manda(novo.resposta);
    };
    return codigo;
  }
  // antes de entrar: pergunta de quem é a sala e segue perguntando, para o cartão não ficar velho. mostra(dados) ou mostra(null, erro)
  async olha(codigo, mostra) {
    await this.abre(codigo, false); const id = sorteia(8), t0 = performance.now(); let n = 0, visto = 0; const pede = () => this.manda({ t: 've', id, n: ++n, v: PROTO }).catch(() => {}), acaba = m => { this.fecha(); mostra(null, m); }; for (const q of this.q) q.ligou = pede;
    this.repete = setInterval(() => { const t = performance.now(); if (visto ? t - visto > 11000 : t - t0 > 12000) return acaba(visto ? 'The room was closed' : this.q.some(q => q.pronto) ? 'Room not found. Check the code' : 'Could not reach the lobby service. Try the long codes'); pede(); }, 2500);
    this.ouve = m => { if (m.id !== id) return; if (m.t === 'nao') return acaba('Your friend has a different version of the game'); if (m.t === 'sala') { visto = performance.now(); mostra(m); } };
  }
  // quem entra: repete o pedido até ouvir a resposta
  async entra(codigo) {
    const rede = this.malha.bate(); clearInterval(this.repete); this.ouve = () => {}; /* quem já estava vendo a sala usa a mesma linha */ const [oferta] = await Promise.all([rede.cria(), this.codigo === codigo ? 0 : this.abre(codigo, false)]), id = sorteia(8), vez = this.vez, pede = () => this.manda({ t: 'pede', id, v: PROTO, c: oferta }).catch(() => {});
    return new Promise((ok, falha) => {
      this.desiste = () => falha(new ErroRede('')); let feito = false; const acaba = m => { clearInterval(this.repete); clearTimeout(this.tempo); if (m) { this.desiste = null; this.fecha(); rede.fecha(); falha(new ErroRede(m)); } }; for (const q of this.q) q.ligou = pede; pede(); this.repete = setInterval(pede, 1500);
      this.tempo = setTimeout(() => acaba(this.q.some(q => q.pronto) ? 'Room not found. Check the code' : 'Could not reach the lobby service. Try the long codes'), 12000);
      this.ouve = async m => {
        if (m.id !== id || feito) return; if (m.t === 'nao') return acaba(m.m === 'versao' ? 'Your friend has a different version of the game' : m.m === 'jogo' ? 'This match already started. Try again when it ends' : 'This room is full');
        if (m.t !== 'sim' || typeof m.c !== 'string') return; feito = true; acaba(); await rede.completa(m.c); if (vez !== this.vez) return; this.avisa('achou'); ok(); this.tempo = setTimeout(() => { if (!rede.abriu) this.avisa('travou'); }, 20000);
      };
    });
  }
  fecha() { this.vez++; this.codigo = ''; clearInterval(this.repete); clearTimeout(this.tempo); for (const q of this.q) q.fecha(); this.q = []; this.ouve = () => {}; const d = this.desiste; this.desiste = null; d?.(); }
}
