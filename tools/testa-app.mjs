// Joga um pouco no aplicativo já aberto com --remote-debugging-port=9333: entra, troca de arma, atira, pausa e sai.
// Um caminho como argumento guarda ali uma foto da partida. Falha se algo não responder ou se houver erro no console. Espera por estados, e não por tempo, para valer também em máquina sem placa de vídeo.
import { writeFileSync } from 'node:fs';
const z = t => new Promise(r => setTimeout(r, t)), falha = m => { console.error('FALHOU:', m); process.exit(1); };
let alvo; for (let i = 0; i < 60 && !alvo; i++) { await z(1000); alvo = await fetch('http://127.0.0.1:9333/json').then(r => r.json()).then(l => l.find(x => x.url.startsWith('jogo://app/'))).catch(() => 0); }
if (!alvo) falha('o jogo não abriu');
const w = new WebSocket(alvo.webSocketDebuggerUrl), espera = {}, erros = []; let n = 0, fechou = false; await new Promise(r => w.onopen = r); await z(1500);
w.onmessage = m => {
  const d = JSON.parse(m.data); if (d.id) { espera[d.id]?.(d.result); delete espera[d.id]; }
  if (d.method === 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') erros.push(d.params.args.map(a => a.value || a.description).join(' '));
};
w.onclose = () => { fechou = true; };
const manda = (method, params = {}) => new Promise(r => { espera[++n] = r; setTimeout(r, 30000, {}); /* a página pode trocar no meio e nunca responder */ w.send(JSON.stringify({ id: n, method, params })); });
const le = async e => (await manda('Runtime.evaluate', { expression: e, awaitPromise: true, userGesture: true })).result?.value;
const tecla = async (type, code, key, v) => manda('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: v });
const ate = async (nome, e, s = 200) => { const t = Date.now(); while (Date.now() - t < s * 1000) { if (await le(e)) return console.log(`ok   ${nome} (${((Date.now() - t) / 1000).toFixed(1)} s)`); await z(300); } console.error(erros.slice(0, 5)); falha(nome); };
const quadros = () => le('new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t<4000?requestAnimationFrame(f):r((n/(performance.now()-t)*1000).toFixed(1))};f()})');

await manda('Runtime.enable'); await manda('Emulation.setFocusEmulationEnabled', { enabled: true }); // sem foco, o jogo pausa sozinho
 await ate('menu na tela', "!!document.getElementById('b-jogar') && !menu.hidden");
const video = await le("(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');return g?g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER):'sem WebGL 2'})()"); console.log('vídeo:', video);
if (/Basic Render|SwiftShader|llvmpipe/.test(video)) { await manda('Emulation.setDeviceMetricsOverride', { width: 320, height: 200, deviceScaleFactor: 1, mobile: false }); console.log('sem placa de vídeo: tela reduzida para o teste'); await z(3000); }
// clica até a tela seguinte aparecer: o menu ignora cliques enquanto entra
await ate('escolha do modo', "(()=>{ if (!modos.hidden) return true; document.getElementById('b-jogar').click(); return !modos.hidden; })()"); await ate('partida começou', "(()=>{ if (menu.hidden && !hud.hidden) return true; document.querySelector('#mlista [data-m=horda]')?.click(); return false; })()");
await ate('inimigos chegaram', "+document.getElementById('left').textContent > 0"); console.log('quadros por segundo:', await quadros());
const armas = "document.getElementById('arms').innerHTML", antes = await le(armas), balas = "parseInt(document.getElementById('bala').textContent)";
await tecla('keyDown', 'Digit2', '2', 50); await tecla('keyUp', 'Digit2', '2', 50); await ate('trocou de arma', `${armas} !== ${JSON.stringify(antes)}`); await z(1000); const cheio = await le(balas);
await tecla('keyDown', 'Enter', 'Enter', 13); await ate('atirou e gastou o carregador', `${balas} < ${cheio}`); await tecla('keyUp', 'Enter', 'Enter', 13);
if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from((await manda('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
await tecla('keyDown', 'Escape', 'Escape', 27); await tecla('keyUp', 'Escape', 'Escape', 27); await ate('pausou', '!menu.hidden');
if (erros.length) { console.error(erros.slice(0, 10)); falha('erros no console'); }
// clica até a pergunta aparecer: o menu ignora cliques enquanto entra na tela
const pergunta = b => ate(`pergunta ao clicar em ${b}`, `(()=>{ if (!ask.hidden) return true; document.getElementById('${b}')?.click(); return !ask.hidden; })()`), sim = () => le('askyes.click()');
await z(600); await pergunta('b-leave'); await sim(); await ate('voltou ao menu', "ask.hidden && !!document.getElementById('b-exit')"); await z(600); await pergunta('b-exit'); sim(); for (let i = 0; i < 40 && !fechou; i++) await z(500); if (!fechou) falha('não fechou pelo Exit');
console.log('ok   fechou pelo Exit'); process.exit(0);
