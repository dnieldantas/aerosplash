/* Ligação direta entre dois jogos (WebRTC), sem servidor próprio; malha.js junta várias. Quem cria a sala manda um código, quem entra devolve outro, e os dois PCs
   passam a conversar. O código leva os endereços de rede de quem o gerou, então só deve ir para quem vai jogar.
   Dois canais: "certo" entrega tudo e em ordem (dano, mortes, tiros); "rapido" perde pacotes sem esperar por eles (posições). */
import { version } from '../package.json';

export const PROTO = version + '/14'; // muda junto com o formato das mensagens: versões diferentes não se conectam
const MARCA = 'AERO', SALTOS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; // servidores públicos que só dizem a cada PC qual é o seu endereço na internet
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export class ErroRede extends Error {} // mensagem pronta para mostrar ao jogador
const erro = m => { throw new ErroRede(m); };

// do SDP só interessam as credenciais, a impressão digital e os endereços; o resto é igual em todo jogo e é remontado do outro lado
function resume(sdp, tipo) {
  const pega = r => (sdp.match(r) || [])[1], cand = [...sdp.matchAll(/^a=candidate:\S+ 1 udp (\d+) (\S+) (\d+) typ (host|srflx)/gim)].map(m => [m[4] === 'host' ? 0 : 1, m[2], +m[3]]);
  const vistos = new Set(), l = cand.filter(c => { const k = c.join(); return !vistos.has(k) && vistos.add(k); }).sort((a, b) => b[0] - a[0]).slice(0, 10), fp = Uint8Array.from(pega(/^a=fingerprint:sha-256 (\S+)/im).split(':'), x => parseInt(x, 16));
  return MARCA + b64(new TextEncoder().encode(JSON.stringify([PROTO, tipo === 'offer' ? 0 : 1, pega(/^a=ice-ufrag:(\S+)/m), pega(/^a=ice-pwd:(\S+)/m), b64(fp), l])));
}
// o código vem de fora: cada campo é conferido antes de entrar no SDP
function abre(codigo, tipo) {
  let d; try { const s = codigo.replace(/\s+/g, ''); if (!s.startsWith(MARCA)) throw 0; d = JSON.parse(new TextDecoder().decode(de64(s.slice(MARCA.length)))); } catch { erro('That is not a valid code'); }
  if (!Array.isArray(d)) erro('That is not a valid code'); const [v, t, u, p, f, c] = d; if (v !== PROTO) erro('Your friend has a different version of the game');
  if (t !== (tipo === 'offer' ? 0 : 1)) erro(tipo === 'offer' ? 'That is a reply code. Ask for the match code' : 'That is a match code. Ask for the reply code');
  const ice = /^[A-Za-z0-9+/]{4,256}$/; let fp; try { fp = de64(f); } catch { fp = []; } if (!ice.test(u) || !ice.test(p) || fp.length !== 32 || !Array.isArray(c) || c.length > 10) erro('That is not a valid code');
  const ends = c.filter(x => Array.isArray(x) && /^[A-Za-z0-9.:-]{3,64}$/.test(x[1]) && x[2] > 0 && x[2] < 65536), L = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', `a=ice-ufrag:${u}`, `a=ice-pwd:${p}`, `a=fingerprint:sha-256 ${[...fp].map(x => x.toString(16).padStart(2, '0').toUpperCase()).join(':')}`, `a=setup:${tipo === 'offer' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144'];
  return { sdp: L.join('\r\n') + '\r\n', cand: ends.map(([k, ip, porta], i) => ({ candidate: `candidate:${i + 1} 1 udp ${(k ? 1677729535 : 2122260223) - i} ${ip} ${porta | 0} typ ${k ? 'srflx raddr 0.0.0.0 rport 0' : 'host'}`, sdpMid: '0', sdpMLineIndex: 0 })) };
}
export class Rede {
  constructor(ev) { this.ev = ev; /* aberta(), certo(msg), rapido(Float32Array), caiu(motivo) */ this.on = false; this.atraso = 0; this.perda = 0; /* só para testes: segundos e fração */ }
  nova() {
    this.fecha(); const pc = this.pc = new RTCPeerConnection({ iceServers: SALTOS }); this.certo = pc.createDataChannel('certo', { negotiated: true, id: 0 }); this.rapido = pc.createDataChannel('rapido', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); this.rapido.binaryType = 'arraybuffer';
    let abertos = 0; for (const c of [this.certo, this.rapido]) { c.onopen = () => { if (++abertos === 2 && this.pc === pc) { this.on = this.abriu = true; clearInterval(this.insiste); this.ev.aberta(); } }; c.onclose = () => this.cai(pc, 'left'); }
    this.certo.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (this.pc === pc && m && typeof m.t === 'string') this.ev.certo(m); }; this.rapido.onmessage = e => { if (this.pc === pc && e.data.byteLength % 4 === 0) this.ev.rapido(new Float32Array(e.data)); };
    pc.onconnectionstatechange = () => { if (this.on && pc.connectionState === 'failed') this.cai(pc, 'Connection lost'); }; return pc;
  }
  async pronto(pc) { await new Promise(r => { // basta conhecer um endereço da internet; o resto quase sempre é repetição, e esperar por tudo custa segundos
      if (pc.iceGatheringState === 'complete') return r(); setTimeout(r, 3000); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); pc.addEventListener('icecandidate', e => { if (e.candidate?.type === 'srflx') setTimeout(r, 150); }); });
    if (this.pc !== pc) erro(''); const d = pc.localDescription; return resume(d.sdp, d.type); }
  // entre um código e outro passa o tempo de duas pessoas copiando e colando; as tentativas do navegador morrem antes, então os endereços são oferecidos de novo até ligar
  async tenta(pc, cand) { const vai = async () => { for (const c of cand) try { await pc.addIceCandidate(c); } catch { /* endereço que este PC não entende */ } }; await vai(); clearInterval(this.insiste); this.insiste = setInterval(() => { if (this.pc !== pc || this.on) return clearInterval(this.insiste); vai(); }, 4000); }
  async cria() { const pc = this.nova(); await pc.setLocalDescription(await pc.createOffer()); return this.pronto(pc); }
  async entra(codigo) { const o = abre(codigo, 'offer'), pc = this.nova(); await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }); await pc.setLocalDescription(await pc.createAnswer()); const r = await this.pronto(pc); await this.tenta(pc, o.cand); return r; }
  async completa(codigo) { const o = abre(codigo, 'answer'), pc = this.pc; if (!pc || pc.signalingState !== 'have-local-offer') erro('Create the match again'); await pc.setRemoteDescription({ type: 'answer', sdp: o.sdp }); await this.tenta(pc, o.cand); }
  sai(f) { if (this.atraso) setTimeout(f, this.atraso * 1000); else f(); }
  manda(m) { const c = this.certo, s = JSON.stringify(m); if (this.on) this.sai(() => { if (c.readyState === 'open') c.send(s); }); }
  estado(a) { const c = this.rapido; if (!this.on || Math.random() < this.perda) return; const b = a.slice(); this.sai(() => { if (c.readyState === 'open' && c.bufferedAmount < 4096) c.send(b); }); }
  cai(pc, motivo) { if (this.pc !== pc || !this.on) return; this.fecha(); this.ev.caiu(motivo); }
  fecha() { clearInterval(this.insiste); this.on = false; const pc = this.pc; this.pc = null; pc?.close(); }
}
