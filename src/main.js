import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LightAA } from './aa.js';
import { Scope, T0 as SCOPE_T } from './scope.js'; import { Mapa, some } from './mapa.js'; import { Bondinho } from './bondinho.js'; import { ARENAS, NOMES } from './arena.js'; import { Visor } from './visor.js';
import { Choice } from './choice.js';
import { BOLHAS, DURA, Drops } from './drops.js';
import { Gear } from './gear.js';
import { POWERS, escolhaDa, sortear } from './powers.js';
import { CURA, FOLEGO, Pickups } from './pickups.js';
import { RETICLES } from './reticles.js'; import { acaoDe, mapa, normal, tecla } from './comandos.js'; import { AJUSTES, Ajustes } from './ui/ajustes.js';
import { UI } from './ui/ui.js'; import { Shots } from './shots.js';
import { PECAS, arma, limpaPecas, notasCom, peca, pecasDe } from './attach.js';
import { EQUIPA, LETAIS, PERKS, TIPOS, limpaLoadout, limpaTudo, paraHorda } from './loadout.js'; import { Granadas, modelo as modeloDe } from './granadas.js'; import { icone } from './ui/icones.js';
import { WEAPONS, fotografa, makeGun, updateGun } from './weapons.js';
import { SUN, colliders, emArena, pads, cabos, visao, rel, buildWorld, bubbleMaterial, liveEnv, castWorld, groundAt, heightAt, solidAt } from './world.js';
import { FX, addCrack, crackMaterial, liquidMaterial } from './glass.js'; import { ESPERA_AGUA, Player } from './player.js'; import { Enemy, spawnPoint, updateFalling } from './enemies.js'; import { Diretor, TYPES, chefeDa, grupoDe, intervaloDe, respiroDe } from './foes.js'; import { Entradas } from './entrada.js'; import { prepara } from './caminho.js'; import { Queda } from './fluid.js'; import { Cao, Chefe, aquece } from './matilha.js'; import { Golfinho, Palco } from './golfinho.js'; import { AVISO, perigoDe } from './perigo.js'; import { BICHOS, aqueceMar } from './mar.js'; import { John, aqueceJohn } from './john.js'; import { Audio } from './audio.js'; import { CORES, corViva, hexDe, livre, paletaDe, SO_COR, gelDe, gelProva, limpaVisual, mexe, miniaturas, sorteiaVisual, veste } from './visual.js'; import { Duelo, MODOS, TIMES, limpaNome, limpaBots, limpaRegras } from './duelo.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, .1, 2000); camera.layers.enable(1);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 })); composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .45, 1.15), bs = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bs(w / 3 | 0, h / 3 | 0); { const h = bloom.materialHighPassFilter, f = h.fragmentShader.replace('65504.0', '4.0'); if (f === h.fragmentShader) console.warn('bloom sem limite'); h.fragmentShader = f; } composer.addPass(bloom);
// sol na tela: raios que passam entre folhas e prédios, reflexo de lente e gradação de cor
const rays = new ShaderPass({ uniforms: { neon: { value: 0 }, tDiffuse: { value: null }, sp: { value: new THREE.Vector2() }, on: { value: 0 }, vis: { value: 0 }, sc: { value: new THREE.Vector2(.5, .5) }, sr: { value: .3 }, sa: { value: 0 }, asp: { value: 1 }, M: { value: new THREE.Matrix4() }, mb: { value: 0 }, rad: { value: 0 }, cp: { value: new THREE.Vector2(.5, .5) } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u; uniform float neon; uniform sampler2D tDiffuse; uniform vec2 sp; uniform float on,vis,asp,mb,rad,sr,sa; uniform vec2 sc; uniform mat4 M; uniform vec2 cp;
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){ vec2 A=vec2(asp,1.); vec3 c;
    // desfoque: segue o giro real da câmera e abre em raios nos impulsos; o personagem fica nítido
    if(mb+rad>.001){ vec4 pv=M*vec4(u*2.-1.,1.,1.); vec2 w=mb>0.&&pv.w>0.?(u-(pv.xy/pv.w*.5+.5))*mb:vec2(0.); vec2 e=u-.5; w+=e*dot(e*A,e*A)*rad; w*=smoothstep(.1,.24,length((u-cp)*A*vec2(1.25,.72))); float L=length(w); w*=min(1.,.055/max(L,1e-5));
      if(L>.0008){ float j=ign(gl_FragCoord.xy); c=vec3(0.); for(int i=0;i<8;i++) c+=min(texture2D(tDiffuse,u+w*((float(i)+j)/8.-.5)).rgb,vec3(8.)); c/=8.; } else c=texture2D(tDiffuse,u).rgb; }
    else c=texture2D(tDiffuse,u).rgb;
    if(sa>.01){ vec2 q=(u-sc)*A; float r=length(q)/sr;
      if(r>1.){ float R=mix(.0015,.022,smoothstep(1.2,1.75,r))*sa*(1.-.8*smoothstep(.34,.2,abs(q.x))*step(q.y,0.)) /* a arma embaixo da luneta fica mais nítida que o fundo */,j=ign(gl_FragCoord.xy)*6.283; vec3 s=c; for(int i=0;i<12;i++){ float a=j+float(i)*2.4; s+=min(texture2D(tDiffuse,u+vec2(cos(a),sin(a))/A*R*sqrt((float(i)+.5)/12.)).rgb,vec3(4.)); } c=s/13.*(1.-.38*sa*smoothstep(1.15,1.7,r)); }
      else { float e=r*r*r*.007*sa; vec2 k=q/A/max(r,.01)*e; c.r=texture2D(tDiffuse,u-k).r; c.b=texture2D(tDiffuse,u+k).b; } }
    if(on>.01){ vec2 d=sp-u; float L=length(d*A),j=ign(gl_FragCoord.xy); vec3 s=vec3(0.); d*=min(1.,.75/max(L,.001)); if(L<.6) for(int i=0;i<10;i++){ float k=(float(i)+j)/10.; vec2 q=u+d*k; vec3 t=min(texture2D(tDiffuse,q).rgb,vec3(6.)); float w=smoothstep(1.5,4.,dot(t,vec3(.33)))*smoothstep(.45,.0,length((q-sp)*A)); s+=t*w*(1.-k*.4); }
      c+=s/10.*vec3(1.,.86,.62)*.16*on*smoothstep(.6,.1,L); float g=exp(-L*3.2); c+=vec3(1.,.82,.55)*g*.07*vis*on;
      vec2 m=vec2(.5)-sp; for(int i=0;i<4;i++){ float k=.55+float(i)*.42; vec2 q=sp+m*k; float r=.028+.02*float(i); float e=length((u-q)*A); c+=mix(vec3(.3,1.,.7),vec3(.4,.6,1.),float(i)/3.)*smoothstep(r,r*.75,e)*(.35+.65*smoothstep(r*.5,r,e))*.07*vis*on; } }
    float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*min(c,vec3(1.))),step(c,vec3(1.))*.17); c*=1.-.12*pow(length((u-.5)*1.25),3.);
    if(neon>.001){ float y=dot(c,vec3(.2126,.7152,.0722)),hi=smoothstep(.55,1.6,y); vec3 n=c*mix(vec3(.2,.3,.62),vec3(.5,.24,.62),smoothstep(.1,.9,u.x+.25*sin(u.y*3.)))+vec3(.012,.008,.045); n=mix(n,c*vec3(.75,.62,1.05),hi*.55); float cor=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b); n+=c*smoothstep(.0,.5,c.r-c.g)*.75; n+=c*cor*.12; c=mix(c,n,neon); } /* noite de neon da luta do John; os avisos vermelhos continuam fortes */
    gl_FragColor=vec4(c,1.); }` }); composer.addPass(rays); composer.addPass(new OutputPass());
const prevVP = new THREE.Matrix4(), curVP = new THREE.Matrix4(), chP = new THREE.Vector3(); let blurK = 1, hadPrev = false;
function motionBlur(raw) {
  const u = rays.uniforms, play = g.state === 'play', v = P.vel, sp = Math.hypot(v.x, v.z); curVP.extractRotation(camera.matrixWorld).invert().premultiply(camera.projectionMatrix); P.cam.dash = (P.cam.dash || 0) * Math.exp(-5 * raw);
  if (play && hadPrev && blurK > 0 && Q.borrao) { u.M.value.copy(curVP).invert().premultiply(prevVP); u.mb.value = blurK * Math.min(1.6, .017 / Math.max(raw, .004)); u.rad.value = blurK * (P.cam.dash * .34 + clamp((sp - 13) / 14, 0, 1) * .12); chP.copy(P.pos).setY(P.pos.y + 1).project(camera); u.cp.value.set(chP.x * .5 + .5, chP.y * .5 + .5); if (P.cam.sc > 0) { u.mb.value *= 1 - P.cam.sc * .75; u.rad.value *= 1 - P.cam.sc; u.cp.value.set(-9, -9); } } else u.mb.value = u.rad.value = 0;
  prevVP.copy(curVP); hadPrev = play;
}
const sunP = new THREE.Vector3(); let sunVis = 0;
function sunOnScreen() {
  sunP.copy(camera.position).addScaledVector(SUN, 500).project(camera); const f = V(0, 0, -1).applyQuaternion(camera.quaternion).dot(SUN), u = rays.uniforms; u.sp.value.set(sunP.x * .5 + .5, sunP.y * .5 + .5); u.asp.value = camera.aspect;
  const edge = clamp(1.6 - Math.max(Math.abs(sunP.x), Math.abs(sunP.y)), 0, 1); u.on.value = f > 0 && Q.raios ? edge : 0; const free = edge > 0 && f > 0 && castWorld(camera.position, SUN, 90, 0, .7) >= 90 ? 1 : 0; sunVis += (free - sunVis) * .15; u.vis.value = sunVis;
} const aa = new ShaderPass(LightAA); aa.uniforms.px.value = new THREE.Vector2(); composer.addPass(aa);
const igpu = /intel|uhd|iris|mali|adreno|llvmpipe|swiftshader/i.test((() => { const c = renderer.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()); let scale = igpu ? .9 : Math.min(devicePixelRatio, 1.5), escala0 = scale; const cheia0 = scale;
const size = () => { const w = innerWidth, h = innerHeight; if (!w || !h) return; renderer.setPixelRatio(scale); renderer.setSize(w, h, false); composer.setPixelRatio(scale); composer.setSize(w, h); aa.uniforms.px.value.set(1 / (w * scale), 1 / (h * scale)); g.drawn = ''; camera.aspect = w / h; camera.updateProjectionMatrix(); }; addEventListener('resize', size);

// ---------- entrada ----------
const jogando = () => g.state === 'play' && !duelo.menu, noMapa = () => jogando() || (duelo.on && g.state === 'dying' && !duelo.menu) /* no duelo o Esc vale também entre a morte e a volta */, keys = {}, press = {}, mouse = { x: 0, y: 0, get l() { return !!keys.Mouse0; }, set l(v) { keys.Mouse0 = v; }, get r() { return !!keys.Mouse2; }, set r(v) { keys.Mouse2 = v; } }; /* o mouse é um teclado de botões Mouse0 a Mouse4 */ const ligado = a => mapa[a].t.some(c => keys[c]), apertou = a => mapa[a].t.some(c => press[c]), op = {}; let sens = 1, free = false, wheelT = 0, aimT = false; const look = { x: 0, y: 0 };
function desce(code) { // tecla ou botão do mouse, com o jogo na tela
  const d = /^(?:Digit|Numpad)([1-3])$/.exec(code), a = acaoDe(code), n = { arma1: 0, arma2: 1 }[a], vai = () => { if (n !== undefined) P.vaga(n); else if (a === 'troca') P.passa(1); };
  if (d && escolha.on && d[1] <= escolha.list.length) segura = { i: d[1] - 1, tecla: code, solta: vai }; else vai(); if (a === 'trava' || (a === 'mira' && op.modomira)) aimT = !aimT; else if (a === 'mira') aimT = false;
}
addEventListener('keydown', e => { const code = normal(e.code), joga = jogando(); if (joga && !/^F\d+$/.test(code)) e.preventDefault(); /* nenhuma tecla aciona atalhos da janela durante o jogo */ if (e.repeat) return; keys[code] = true; press[code] = true; if (code === 'Escape' && noMapa()) pause(); if (joga) desce(code); });
addEventListener('wheel', e => { if (jogando() && Math.abs(e.deltaY) > 1 && performance.now() - wheelT > 110) { wheelT = performance.now(); if (duelo.pronto && P.w.luneta && (ligado('mira') || aimT)) { P.zoomLv = clamp((P.zoomLv || 0) - Math.sign(e.deltaY), 0, P.w.luneta.length - 1); g.audio.swap(); } else P.passa(Math.sign(e.deltaY)); } }, { passive: true });
addEventListener('keyup', e => { keys[normal(e.code)] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (duelo.on) free = noMapa(); /* a partida segue sem menu enquanto você está em outra janela; um clique prende o mouse de novo */ else if (noMapa()) pause(); });
addEventListener('mousemove', e => { if (jogando() && (document.pointerLockElement || (free && document.hasFocus()))) { mouse.x += clamp(e.movementX, -300, 300); mouse.y += clamp(e.movementY, -300, 300); } });
addEventListener('mousedown', e => { if (g.state === 'dying') press.click = true; if (duelo.on && free && noMapa()) prende(); if (!jogando()) return; const c = 'Mouse' + e.button; keys[c] = press[c] = true; if (e.button > 2) e.preventDefault(); desce(c); }); addEventListener('mouseup', e => { keys['Mouse' + e.button] = false; if (e.button > 2) e.preventDefault(); }); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { const f = () => { if (document.pointerLockElement || !noMapa() || free) return; if (duelo.on && !document.hasFocus()) free = true; else pause(); }; if (duelo.on) setTimeout(f, 80); /* ao trocar de janela, o mouse se solta antes de o foco mudar */ else f(); });
let padPrev = [];
let segura = null; // tecla ou direcional apertado durante a escolha: segurar escolhe, um toque troca de arma
function input(dt) {
  if (duelo.menu) { for (const k in press) delete press[k]; mouse.x = mouse.y = 0; segura = null; return { x: 0, y: 0, mx: 0, my: 0 }; } // no duelo o menu não para o jogo: o boneco só fica parado
  const I = { x: ligado('dir') - ligado('esq'), y: ligado('tras') - ligado('frente'), jump: apertou('pula'), jumpHeld: ligado('pula'), dash: apertou('impulso'), slide: ligado('desliza'), fire: ligado('atira'), ads: (ligado('mira') && !op.modomira) || aimT, visao: apertou('visao'), bomb: apertou('letal'), tatico: apertou('tatico'), hand: apertou('mao'), reload: apertou('recarrega'), mx: mouse.x * .0021 * sens, my: mouse.y * .0021 * sens }, l = Math.hypot(I.x, I.y); if (l > 1) { I.x /= l; I.y /= l; }
  // câmera pelas teclas: o touchpad costuma ser desligado pelo sistema enquanto há teclas pressionadas
  const lx = ligado('olhaD') - ligado('olhaE'), ly = ligado('olhaB') - ligado('olhaC'), lk = v => 1 - Math.exp(-(v ? 7 : 16) * dt); look.x += (lx - look.x) * lk(lx); look.y += (ly - look.y) * lk(ly); I.mx += look.x * 2.9 * dt * sens; I.my += look.y * 1.7 * dt * sens;
  const p = navigator.getGamepads?.().find(x => x && x.mapping === 'standard');
  if (p) { const dz = v => Math.abs(v) < op.zona ? 0 : v, b = i => !!p.buttons[i]?.pressed, j = i => b(i) && !padPrev[i], sb = a => mapa[a].c.some(b), sj = a => mapa[a].c.some(i => j(i) && segura?.botao !== i), [a, c, x, y] = p.axes.map(dz); if (a || c) { I.x = a; I.y = c; } I.mx += x * Math.abs(x) * 3.2 * dt * op.csens; I.my += y * Math.abs(y) * 2.2 * dt * op.csens; if (segura && segura.tecla === undefined) segura.fim = !b(segura.botao); if (escolha.on) [14, 12, 15].forEach((q, i) => { if (j(q) && i < escolha.list.length) segura = { i, botao: q, solta: () => mapa.troca.c.includes(q) && P.passa(1) }; }); if (sj('troca')) P.passa(1); if (sj('arma1')) P.vaga(0); if (sj('arma2')) P.vaga(1); I.jump ||= sj('pula'); I.jumpHeld ||= sb('pula'); I.dash ||= sj('impulso'); I.slide ||= sb('desliza'); I.bomb ||= sj('letal'); I.tatico ||= sj('tatico'); I.fire ||= sb('atira'); I.hand ||= sj('mao'); I.visao ||= sj('visao'); I.reload ||= sj('recarrega'); if (sj('trava') || (op.modomira && sj('mira'))) aimT = !aimT; else if (sj('mira')) aimT = false; I.ads ||= aimT || (!op.modomira && sb('mira')); if (j(9)) pause(); padPrev = p.buttons.map(q => q.pressed); }
  if (segura) { if (segura.tecla ? !keys[segura.tecla] : segura.fim) { if (!segura.feito && (segura.t || 0) < .22) segura.solta(); segura = null; } else { segura.t = (segura.t || 0) + dt; segura.feito ||= !escolha.on; } } escolha.held = segura && !segura.feito ? segura.i : -1;
  if (op.inverte) I.my *= -1; if (I.ads && !P.w.corpo) { const k = .6 * (P.w.luneta ? op.sluneta : op.smira); I.mx *= k; I.my *= k; } if (P.tonto > 0) { I.mx *= .4; I.my *= .4; } mouse.x = mouse.y = 0; for (const k in press) delete press[k]; return I;
}

// ---------- jogo ----------
let resize = false; const g = { scene, state: 'menu', enemies: [], falling: [], shots: [], stats: { hit: 0 }, score: 0, wave: 0, queue: [], pause: 0, audio: new Audio() };
g.world = buildWorld(scene, renderer); g.fx = new FX(scene, (() => { let o; scene.traverse(x => { if (x.isReflector) o = x; }); return o; })(), g.world.lawn); g.fx.audio = g.audio; g.entradas = new Entradas(scene, g.world.lawn); g.cupula = new Queda(scene); /* água que revela os chefes */ g.palco = new Palco(scene); g.olho = camera.position; g.lente = camera; /* avisos e ondas do golfinho */ g.player = new Player(scene, g); const P = g.player;
// reflexo ao vivo: uma face do cubo a cada dois quadros, em volta do jogador. Cada volta completa vira uma "foto";
// o que o vidro mostra é a passagem contínua da foto anterior para a nova, refeita em todo quadro, e por isso não anda aos pulos
const cubo = mip => new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, depthBuffer: !mip }), fotos = [cubo(false), cubo(false), cubo(false)], vista = cubo(true);
const cube = new THREE.CubeCamera(.3, 1200, fotos[0]), mixCam = new THREE.CubeCamera(.1, 10, vista); for (const q of [cube, mixCam]) { q.coordinateSystem = renderer.coordinateSystem; q.updateCoordinateSystem(); } mixCam.updateMatrixWorld(true); liveEnv.value = vista.texture;
const mixS = new THREE.Scene(), mixM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; uniform samplerCube a,b; uniform float k; void main(){ gl_FragColor=mix(textureCube(a,d),textureCube(b,d),k); }' }); { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mixM); m.frustumCulled = false; mixS.add(m); }
let mixK = 1; // fotos: [desenhando, anterior, nova]
function mixReflect() {
  mixK = Math.min(1, mixK + 1 / 12); const u = mixM.uniforms, rt = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; if (u.k.value === 1 && mixK === 1) return; u.a.value = fotos[1].texture; u.b.value = fotos[2].texture; u.k.value = mixK; renderer.shadowMap.autoUpdate = false;
  for (let f = 0; f < 6; f++) { vista.texture.generateMipmaps = f === 5; renderer.setRenderTarget(vista, f); renderer.render(mixS, mixCam.children[f]); } renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = au;
}
/* Níveis gráficos, do mais leve ao completo. res: resolução máxima da imagem; mar e cubo: de quantos em quantos quadros se refazem o espelho do mar e o reflexo do vidro; sombra: [tamanho do mapa, de quantos
   em quantos quadros]; grama: parte das folhas; brilho, raios, borrão e serrilhado: os passes da tela; longe: distância em que as coisas perdem detalhe; gotas: parte dos respingos */
const GRAFICOS = [
  { res: .62, mar: 4, cubo: 8, sombra: [1024, 4], grama: .22, brilho: false, raios: false, borrao: false, aa: false, longe: .5, gotas: .4 },
  { res: .8, mar: 2, cubo: 4, sombra: [1024, 2], grama: .5, brilho: true, raios: false, borrao: true, aa: true, longe: .75, gotas: .7 },
  { res: 9, mar: 1, cubo: 2, sombra: [2048, 2], grama: 1, brilho: true, raios: true, borrao: true, aa: true, longe: 1, gotas: 1 },
]; let Q = GRAFICOS[2];
let face = 0, sea = null, tick = 0; scene.traverse(o => { if (o.isReflector) sea = o; });
// espelhos são atualizados por aqui, um por vez, nunca um dentro do outro
const seaUp = sea.onBeforeRender.bind(sea), mir = g.world.mirror, mirUp = mir.onBeforeRender.bind(mir); sea.onBeforeRender = () => {};
{ // luz ambiente fotografa a ilha inteira, não só o céu
  P.rig.root.visible = false; const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(scene, 0, .5, 1500, { position: V(0, 13, 26) }).texture; scene.environment = t; scene.environmentIntensity = .7; P.rig.root.visible = true;
}
for (const m of [mir, sea]) { const l = m.getReflectionCamera(camera).layers; l.set(0); l.enable(2); } cube.layers.enable(2); for (const c of cube.children) c.layers = cube.layers;
renderer.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false; // ver frame()
function mirrors() {
  const c = camera.position, near = Math.hypot(c.x, c.z) < 34 && c.y > 5.3 && c.y < 30, inside = Math.hypot(c.x, c.z) < 26 && c.y < 14; camera.updateMatrixWorld(); tick++;
  if (near && !emArena() && (Q.mar > 2 ? tick & 1 && (inside || tick & 2) : tick & 1 || inside)) { g.world.plaza.visible = false; mirUp(renderer, scene, camera); g.world.plaza.visible = true; }
  if (c.y > 0 && tick % (near ? Math.max(Q.mar, inside ? 4 : 2) : Q.mar) === 0) seaUp(renderer, scene, camera);
}
function liveReflect(n = 1) {
  if (face === 0) cube.position.copy(P.pos).setY(P.pos.y + 1.1); cube.updateMatrixWorld(true); const vis = P.rig.root.visible , au = renderer.shadowMap.autoUpdate, rt = renderer.getRenderTarget(), tm = renderer.toneMapping;
  P.rig.root.visible = false; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
  while (n--) { renderer.setRenderTarget(fotos[0], face); renderer.render(scene, cube.children[face]); face = (face + 1) % 6; if (face === 0) { fotos.push(fotos.shift()); mixK = 0; mixM.uniforms.k.value = -1; } }
  P.rig.root.visible = vis; renderer.shadowMap.autoUpdate = au; renderer.toneMapping = tm; renderer.setRenderTarget(rt);
}
const NS = 260, tiros = new Shots(scene, g.fx), tiros2 = new Shots(scene, g.fx, 1), tiros3 = Array.from({ length: 5 }, () => new Shots(scene, g.fx, 1)); /* jato da segunda Squirt e da Squirt de cada rival */ let serie = 0;
const flash = new THREE.PointLight(0x7fe0ff, 0, 9); scene.add(flash);
g.enemyShot = (o, d, sp, dmg, r, x) => { if (g.shots.length < NS) g.shots.push({ p: o.clone(), v: d.clone().multiplyScalar(sp), t: 5, dmg, r, foe: true, c: [1, .35, .25, 1.6], ...x }); };
// explosão de inimigo: fere você, trinca tanques e também atinge os outros inimigos
g.foeBoom = (p0, R, dmg, dmgE = 0) => {
  const p = p0.clone(); g.audio.foe.boom(); g.fx.splash(p, 46, 6, .09); g.fx.bubbles(p, 18, 5); g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, R, .45, 1); g.world.lawn.stamp(p.x, p.z, R * .8, .5, 0, 0, 9); const c = P.pos.clone().setY(P.pos.y + .9), d = c.distanceTo(p); P.cam.shake = Math.max(P.cam.shake, clamp(1.1 - d / 14, 0, .9));
  if (d < R + .3) { const n = c.sub(p).normalize(); n.y = .45; g.hurt(dmg * (P.perk('colete') ? .55 : 1) * (1 - d / (R + .3) * .55), n, 10); }
  if (dmgE) for (const e of [...g.enemies]) { const q = e.pos.clone().setY(e.pos.y + e.s), l = q.distanceTo(p); if (!e.dead && l < R + e.s * .4) e.hit(dmgE * (1 - l / (R + 1) * .6), q, q.clone().sub(p).normalize(), 'torso'); }
  for (const t of g.fx.tanks) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < R * .7 + t.r && Math.abs(t.y + t.h / 2 - p.y) < R + t.h / 2) t.hit(V(t.x + (p.x - t.x) * .5, clamp(p.y, t.y + .4, t.y + t.h - .4), t.z + (p.z - t.z) * .5), 60);
};
g.summon = (t, n, p) => { for (let i = 0; i < n && g.enemies.length < 12; i++) { const a = Math.random() * 6.283, e = new Enemy(g, t, p.x + Math.cos(a) * 3.5, p.z + Math.sin(a) * 3.5, g.wave, p.y + 1); g.enemies.push(e); } };
// alvo no chão: o disco enche até a hora do impacto
g.marks = (() => { const N = 14, m = [], geo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2); for (let i = 0; i < N; i++) { const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { k: { value: 0 }, p: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: AVISO + 'varying vec2 u; uniform float k; void main(){ float d=length(u),r=smoothstep(.06,.02,abs(d-.93)),f=step(d,k*.93)*(.3+.2*p),a=atan(u.y,u.x),t=smoothstep(.03,.0,abs(d-.78))*step(.5,fract(a*1.91+k*2.)); gl_FragColor=vec4(aviso(p,r*.5),max(max(r*.95,f),t*.7)); }' })); o.visible = false; o.renderOrder = 4; o.layers.set(1); scene.add(o); m.push({ o, t: 0, d: 1 }); } let i = 0; const n = V();
  return { add(x, y, z, r, d, dano) { const q = m[i = (i + 1) % N]; q.t = q.d = d; q.o.material.uniforms.p.value = perigoDe(dano); n.set(heightAt(x - .8, z) - heightAt(x + .8, z), 1.6, heightAt(x, z - .8) - heightAt(x, z + .8)).normalize(); if (Math.abs(y - heightAt(x, z)) > .3) n.set(0, 1, 0); q.o.quaternion.setFromUnitVectors(V(0, 1, 0), n); q.o.position.set(x, y + .14, z); q.o.scale.setScalar(r); q.o.visible = true; const c = q.c = {}; return () => { if (q.c === c) q.o.visible = false; }; /* apaga a marca de um golpe cancelado */ }, update(dt) { for (const q of m) if (q.o.visible) { q.t -= dt; q.o.material.uniforms.k.value = 1 - q.t / q.d; if (q.t < -.05) q.o.visible = false; } }, clear() { for (const q of m) q.o.visible = false; } }; })();
// direção do dano: cada golpe acende um arco do lado de onde veio; ele gira junto com a câmera e some sozinho
const golpes = (() => {
  const arc = (r, a, w) => { const p = (R, t) => `${(Math.sin(t) * R).toFixed(2)} ${(-Math.cos(t) * R).toFixed(2)}`; return `M${p(r, -a)}A${r} ${r} 0 0 1 ${p(r, a)}A${r * 1.02} ${r * 1.02} 0 0 0 ${p(r + w, 0)}A${r * 1.02} ${r * 1.02} 0 0 0 ${p(r, -a)}Z`; }; // meia-lua: cheia no meio, fina nas pontas
  $('dano').innerHTML = `<svg viewBox="-100 -100 200 200"><path d="${arc(74, .36, 4.2)}" fill="#ff5470" stroke="#fff" stroke-opacity=".55" stroke-width=".7"/></svg>`.repeat(4); const l = [...$('dano').children].map(e => ({ e, t: 0, x: 0, z: 0, k: 1 })), f = V();
  return { add(d, n) { const L = Math.hypot(d.x, d.z); if (L < .01) return; const x = -d.x / L, z = -d.z / L, o = l.find(o => o.t > 0 && o.x * x + o.z * z > .9) || l.reduce((a, b) => a.t < b.t ? a : b); Object.assign(o, { x, z, t: 1.3, k: clamp(.5 + n / 45, .55, .95) }); },
    update(dt) { let on = false; for (const o of l) { if (o.t <= 0) continue; if (!on) { camera.getWorldDirection(f); on = true; } o.t = Math.max(0, o.t - dt); const a = Math.atan2(o.z * f.x - o.x * f.z, o.x * f.x + o.z * f.z), q = Math.max(0, (o.t - 1.15) / .15); o.e.style.opacity = (o.k * Math.min(1, o.t / .7)).toFixed(3); o.e.style.transform = `rotate(${a.toFixed(3)}rad) scale(${(1 + q * .1).toFixed(3)})`; } },
    clear() { for (const o of l) { o.t = 0; o.e.style.opacity = 0; } } };
})();
// depois de um golpe há um instante de proteção, mas um golpe mais forte ainda cobra a diferença; esquiva e escudo protegem de tudo
g.hurt = (n, dir, kb) => { const seg = P.inv > 0; if (P.dead || (seg && n <= P.golpe)) return; if (P.tampa(dir)) { const r = P.bloqueia(n); aparou(null, n, null, dir); if (r <= 0) { P.golpe = n; P.inv = Math.max(P.inv, .25); P.vel.x += dir.x * kb * .35 * P.k.empurra; P.vel.z += dir.z * kb * .35 * P.k.empurra; return; } n = r; } if (P.k.escudo && P.guard <= 0) { P.golpe = 1e9; return bolha.pop(); } P.hp -= seg ? n - P.golpe : n; P.golpe = n; calmo = 0; const foco = P.perk('foco'); kb *= P.k.empurra; if (!seg) P.inv = .3; P.vel.x += dir.x * kb; P.vel.z += dir.z * kb; P.vel.y = Math.max(P.vel.y, dir.y * kb); P.cam.shake = Math.max(P.cam.shake, foco ? .2 : .8); P.flow *= .6; hurtA = foco ? .4 : 1; g.audio.hurt(); golpes.add(dir, n); if (P.hp <= 0) die(dir); };
g.onKill = e => { g.score += Math.round(e.T.pts * (e.el ? 2 : 1) * mult()); const cura = e.type === 'boss' ? 25 : Math.min(P.k.gole, P.k.goleMax - P.bebeu); if (e.type !== 'boss') P.bebeu += cura; P.hp = Math.min(P.k.vida, P.hp + Math.max(0, cura)); P.flow = Math.min(1, P.flow + .12); drops.kill(e, g.wave, g.enemies.filter(q => !q.dead).length + g.queue.length); if (P.k.onda) respingo(e); quebrou(e.pos, false); };
// bolhas temporárias que caem dos inimigos
const escolha = new Choice(g), gear = new Gear(scene, g.fx), drops = new Drops(scene), forca = () => drops.on('dobro') ? 2 : 1, lerdo = () => drops.on('lento') ? .5 : 1;
function apanha(dt) {
  const agua = drops.on('agua'), o = drops.update(dt, P.pos, g.enemies.length + g.queue.length > 0); if (o) { const p = V(o.x, o.y + 1.1, o.z); g.audio.pop(); g.audio.chime([784, 988, 1175, 1568]); g.fx.bubbles(p, 30, 5); g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, 3, .5, 1); P.cam.shake = Math.max(P.cam.shake, .25); tempHud(o.id); if (o.id === 'jetpack') P.fuel = BOLHAS.jetpack.dura; }
  drops.left.jetpack = P.fuel; P.dual(drops.on('akimbo') && !P.w.modo); gear.update(P, dt, g.audio); { const c = P.rig.visual?.costas?.g; if (c) c.visible = !gear.pack.visible; } /* a mochila a jato ocupa as costas */
  if (P.k.arrasto && P.dashT > 0) for (const e of [...g.enemies]) if (!e.dead && !P.hitBy.has(e) && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 1 + e.s * .7 && Math.abs(e.pos.y - P.pos.y) < 1 + e.s) { P.hitBy.add(e); const n = V(P.vel.x, 0, P.vel.z).normalize(), at = e.pos.clone().setY(e.pos.y + e.s); e.vel.addScaledVector(n, 9 / e.s); e.vel.y = 4 / e.s; if (e.s < 1.5) e.stun = .5; e.grounded = false; g.fx.splash(at, 26, 6, .07, n); e.hit(P.k.arrasto, at, n, 'torso'); }
  if (drops.on('agua')) { P.water = 100; drunk = 100; if (!P.pente[P.arm]) { P.pente[P.arm] = P.cabe(); P.rec = null; } } else if (agua) P.regen = 0;
  for (const e of $('temp').children) { const t = drops.left[e.dataset.id] || 0; e.firstElementChild.style.setProperty('--p', (t / (BOLHAS[e.dataset.id].dura || DURA) * 100).toFixed(1) + '%'); e.classList.toggle('fim', t < 3); if (!t) { e.remove(); g.audio.swap(); } }
}
function tempHud(id) { if (!id) return $('temp').textContent = ''; const b = BOLHAS[id]; $('temp').querySelector(`[data-id=${id}]`)?.remove(); $('temp').insertAdjacentHTML('beforeend', `<div class="nova" data-id="${id}" style="--a:${b.cor[0]};--b:${b.cor[1]};--c:${b.cor[2]};--d:${b.cor[3]}"><i><svg><use href="#t-${id}"/></svg></i><span>${b.nome}<small>${b.txt}</small></span></div>`); const e = $('temp').lastChild; e.addEventListener('animationend', a => { if (a.animationName === 'destaque') e.classList.remove('nova'); }); } // sem a classe, voltar do pause não repete a explicação
// Chain Splash: o inimigo quebrado estoura em água e fere os vizinhos, nunca você
function respingo(e0) {
  const p = e0.pos.clone().setY(e0.pos.y + e0.s), R = 4.2; g.fx.splash(p, 34, 7, .08); g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, R, .4, 1);
  for (const e of [...g.enemies]) if (!e.dead) { const q = e.pos.clone().setY(e.pos.y + e.s), l = q.distanceTo(p); if (l < R + e.s * .4) { const n = q.clone().sub(p).normalize(); e.vel.addScaledVector(n, 5 / e.s); e.hit(P.k.onda * forca() * (1 - l / (R + 1) * .5), q, n, 'torso'); } }
}
// Bubble Shield: película em volta do corpo; estoura no lugar do golpe e volta depois de um tempo
const pelicula = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.22, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p; void main(){ p=position; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec3 n,v,p; uniform float k,t; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))),b=sin(p.y*5.+sin(p.x*3.+t)*1.5+t*1.3)*.5+.5; vec3 c=mix(vec3(.45,.95,1.),mix(vec3(1.,.7,.95),vec3(.8,1.,.6),b),.45*f); gl_FragColor=vec4(c,(.03+pow(f,2.6)*.7)*k); }' })); m.visible = false; m.renderOrder = 5; m.layers.set(1); return m; };
const bolha = (() => {
  const m = pelicula(); scene.add(m); let k = 0;
  return { pop() { P.guard = P.k.escudo; P.inv = .6; g.audio.pop(); g.audio.ping(); const p = V(P.pos.x, P.pos.y + 1, P.pos.z); g.fx.bubbles(p, 26, 5); g.fx.splash(p, 14, 4, .05); g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, 2.6, .4, 1); P.cam.shake = Math.max(P.cam.shake, .35); k = 0; },
    update(dt) { if (P.guard > 0 && (P.guard -= dt) <= 0 && P.k.escudo) g.audio.full(); const on = (P.k.escudo && P.guard <= 0) || (duelo.on && duelo.salvo > 0); k += ((on ? 1 : 0) - k) * (1 - Math.exp(-7 * dt)); m.visible = k > .02 && P.rig.root.visible && P.cam.sc < .1; m.material.uniforms.k.value = k; m.material.uniforms.t.value += dt; const e = 1 + (1 - k) * .25; m.scale.set(e, e * 1.05, e); m.position.set(P.pos.x, P.pos.y - P.depth + 1, P.pos.z); },
    clear() { k = 0; m.visible = false; } };
})();
g.drown = n => { if (P.dead) return; P.hp -= n; hurtA = 1; P.cam.shake = Math.max(P.cam.shake, .4); g.audio.sink(); g.fx.bubbles(V(P.pos.x, .1, P.pos.z), 10, 1.4, .13); if (P.hp <= 0) die(V()); };
g.fx.onTank = (t, vol) => { duelo.tanque(t); const c = V(t.x, t.y + 1, t.z), R = t.r * 5; g.world.lawn.stamp(t.x, t.z, R, .55, 0, 0, 12); g.score += 25; for (const e of g.enemies) { const d = e.pos.distanceTo(c); if (d < R && !e.dead) { const n = e.pos.clone().sub(c).setY(0).normalize(); if (e.type !== 'rival') { e.vel.addScaledVector(n, 13 * vol / e.s); e.vel.y = 6 * vol / e.s; } /* o tanque também quebra no PC do rival, e lá ele já é empurrado */ e.stun = .8; e.grounded = false; e.hit(35 * vol * (1 - d / R) + 8, e.pos.clone().setY(e.pos.y + e.s), n, 'torso'); } } const d = P.pos.distanceTo(c); if (d < R) { const n = P.pos.clone().sub(c).setY(0).normalize(); P.vel.addScaledVector(n, 7 * vol); const w = 100 - P.water; P.water = 100; P.pente[P.arm] = P.cabe(); /* a enxurrada enche também o pente da mão */ P.rec = null; drunk = 100; if (w > 2) { g.audio.flood(); gain('wt', `+${Math.round(w)} water`); } } P.cam.shake = Math.max(P.cam.shake, clamp(1 - d / 30, 0, .7)); };
const mult = () => 1 + Math.floor(P.flow * 3.99);
// tudo que encosta no chão mexe na grama
function treadLawn(dt) {
  const L = g.world.lawn, k = Math.min(1, dt * 60), feet = (rig, s, v, on) => { if (!on) return; for (const F of rig.feet) if (F.t > .8 || F.h < .04) L.stamp(F.x, F.z, .3 * s, 1, v.x * .05 * k, v.z * .05 * k, 1.1 * k); };
  if (P.pos.y - heightAt(P.pos.x, P.pos.z) < .9) { const v = P.vel, sp = Math.hypot(v.x, v.z), low = P.grounded; feet(P.rig, 1, v, low && !P.sliding && !P.onWater); if (P.sliding) L.stamp(P.pos.x, P.pos.z, .55, 1, v.x * .3 * k, v.z * .3 * k, 2 * k); else if (sp > 1) L.stamp(P.pos.x, P.pos.z, .62, 0, v.x * .09 * k, v.z * .09 * k, .5 * k); if (P.dashT > 0) L.stamp(P.pos.x, P.pos.z, 1.3, 0, v.x * .12 * k, v.z * .12 * k, 2 * k); if (low && !P.wasLow && P.fallV < -6) L.stamp(P.pos.x, P.pos.z, 1.6, .5, 0, 0, -P.fallV * .5); P.wasLow = low; P.fallV = v.y; } else { P.wasLow = false; P.fallV = P.vel.y; }
  for (const e of g.enemies) if (e.grounded) feet(e.rig, e.s, e.vel, true);
}
// correnteza empurra quem está dentro, molha e reabastece; o corpo também agita a água
function wade(dt) {
  const F = g.fx, w = F.at(P.pos.x, P.pos.z, P.pos.y), sp = Math.hypot(P.vel.x, P.vel.z);
  if (w && P.pos.y < w.s + .15) { const k = 1 - Math.exp(-Math.min(1, w.d * 2.5) * 2.2 * dt); P.vel.x += (w.vx * 1.6 - P.vel.x) * k * .6; P.vel.z += (w.vz * 1.6 - P.vel.z) * k * .6; if (P.wet < 0) P.water = Math.min(100, P.water + 55 * dt); if (sp > 2 && Math.random() < dt * sp * 3) g.fx.splash(V(P.pos.x, w.s + .03, P.pos.z), 2, 1 + sp * .15, .035, V(P.vel.x * .02, .4, P.vel.z * .02)); }
  for (const e of g.enemies) { const u = F.at(e.pos.x, e.pos.z, e.pos.y); if (u && e.pos.y < u.s + .15) { const k = (1 - Math.exp(-Math.min(1, u.d * 2.5) * 3 * dt)) / e.s; e.vel.x += (u.vx * 1.8 - e.vel.x) * k; e.vel.z += (u.vz * 1.8 - e.vel.z) * k; } }
  if (P.onWater) g.fx.sea.hit(P.pos.x, P.pos.z, -Math.min(.07, .01 + sp * .005), .55); for (const t of g.fx.tanks) if (t.alive && P.wall?.c === t.col) t.cup.tilt(-P.wall.nx * .02, -P.wall.nz * .02);
}
// explosão dos letais, seus ou de um rival (eco: já foi contada no PC dele; aqui é só o que se vê e ouve). ficha: dano e raio de cada um, em relação à bomba de bolha
function boom(p, eco = false, ficha = {}, tipo = 'bolha', voo = null, bot = null) {
  const K = P.k.bomba * (ficha.dano || 1); if (!eco) duelo.letal(tipo);
  if (p.y < .6) g.fx.sea.hit(p.x, p.z, -.35, 1.8); for (const t of g.fx.tanks) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (t.alive && d < 18) t.cup.tilt((t.x - p.x) / d * 9 / d, (t.z - p.z) / d * 9 / d); }
  g.world.lawn.stamp(p.x, p.z, 6.5, 0, 0, 0, 16); g.world.lawn.stamp(p.x, p.z, 1.6, 1, 0, 0, 6);
  g.world.estoura(p, p, 5, estalou); eco ? duelo.som(p, u => u.boom(), 110) : g.audio.boom(); g.fx.splash(p, 90, 9, .13); g.fx.bubbles(p, 40, 7, .25); P.cam.shake = Math.max(P.cam.shake, clamp(1.1 - p.distanceTo(P.pos) / 26, 0, 1)); if (bot) { const R = duelo.explodiu(bot, p, ficha, tipo, voo); duelo.eco = true; for (const t of g.fx.tanks) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < R - 1 + t.r && Math.abs(t.y + t.h / 2 - p.y) < R + t.h / 2) t.smash(); duelo.eco = false; } if (eco) return; const R = 6.5 * P.k.bomba * (ficha.raio || 1);
  for (const e of [...g.enemies]) { const c = e.pos.clone().setY(e.pos.y + e.s), d = Math.max(0, c.distanceTo(p) - e.s * .5); if (d < R && !e.dead) { const n = c.sub(p).normalize(); e.vel.addScaledVector(n, 12 / e.s); e.vel.y = 7 / e.s; e.stun = .7; e.grounded = false; const esc = e.tampa?.(voo && d < .9 ? voo : n); /* em cheio, vale de onde o foguete veio */ if (P.perk('recon')) marca(e, 5); const at = e.pos.clone().setY(e.pos.y + e.s).addScaledVector(n, -.3); for (let i = 0; i < 3 && !e.dead; i++) e.hit(32 * K * forca() * (1 - d / R * .6), at.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5)), n, esc ? 'shield' : i ? 'torso' : 'legL'); } }
  for (const t of g.fx.tanks) if (t.alive && Math.hypot(t.x - p.x, t.z - p.z) < R - 1 + t.r && Math.abs(t.y + t.h / 2 - p.y) < R + t.h / 2) t.smash();
  const c = P.pos.clone().setY(P.pos.y + .9), d = c.distanceTo(p); if (d < R) { const n = c.sub(p).normalize(), k = 1 - d / R * .5; P.vel.x += n.x * 17 * k; P.vel.z += n.z * 17 * k; P.vel.y = Math.max(P.vel.y, 0) + (7 + n.y * 13) * k; P.grounded = false; P.coyote = 0; P.jumps = P.k.pulos; }
}
// ---------- equipamento e perks ----------
const gran = new Granadas(g, {
  estoura: (p, eco, F, t, bot) => boom(p, eco, F, t, null, bot), hostil: (a, b) => a !== b && !duelo.aliados(a ? a.j : duelo.eu, b ? b.j : duelo.eu), alvosDe: bot => duelo.alvosDe(bot), golpeBot: (bot, j, d) => duelo.golpeBot(bot, j, d), manda: m => duelo.conta1(m), eu: () => duelo.on ? duelo.malha.eu : -1, quem: id => duelo.gente.get(id)?.rival || null, marca: (e, s) => marca(e, s),
  som: (p, f, alcance = 60) => duelo.som(p, f, alcance), luz: (p, k) => { flash.position.copy(p).setY(p.y + .6); flash.intensity = k; },
  golpeou: (e, p, d, k) => { duelo.letal('faca'); e.hit(LETAIS.faca.golpe * forca() / (k === 'head' && e.type === 'rival' ? P.k.cabeca : 1), p.clone(), d.clone(), k); g.audio.foe.crack(); },
  sentem: (t, p, r, R) => duelo.sentem(t, p, r, R), cegou: k => { cego = Math.max(cego, 3.2 * k * (P.perk('sereno') ? .4 : 1)); g.audio.tone(3400, 3300, 1.6 * k, .05); }, tonteou: s => { P.tonto = Math.max(P.tonto, s * (P.perk('sereno') ? .4 : 1)); P.cam.shake = Math.max(P.cam.shake, .8); },
  catou: () => { P.cargas.letal = Math.min(P.maxCarga('letal'), P.cargas.letal + 1); g.audio.swap(); },
}); let cego = 0, escutaT = 5, calmo = 0; // segundos de clarão nos olhos; até a próxima escuta do Wiretap; sem levar dano
function arremessa(v, dir) {
  const t = P.equip?.[v], livre = drops.on('agua'), custo = t && !livre ? P.custoDe(v) : 0; if (!t) return; if ((!livre && !P.cargas[v]) || P.water < custo) { P.bombCd = .2; return g.audio.empty(); }
  if (!livre) P.cargas[v]--; P.water -= custo; P.bombCd = .7 * P.k.troca; P.regen = ESPERA_AGUA; P.wet = .75; P.rig.kick = 1.6; P.punchCam(.3, .03, 4); const F = EQUIPA[t], alto = t === 'bolha' || t === 'faca' ? 0 : .12;
  gran.joga(t, P.rig.muzzle.clone(), dir.clone().setY(dir.y + alto).normalize().multiplyScalar(F.vel || 30).addScaledVector(P.vel, .3)); g.audio.jump(2);
}
// marcado: aparece na tela, mesmo atrás das paredes, por alguns segundos. Off the Grid não deixa
function marca(e, s) { if (e.dead || (e.type === 'rival' && (e.salvo || e.perk('semsinal')))) return false; e.marcado = Math.max(e.marcado || 0, s); return true; }
// você quebrou alguém
function quebrou(p, rival) {
  P.serie += rival ? 1 : 1 / 8; if (rival && P.perk('anonimo') && !P.dead) { P.hp = Math.min(P.k.vida, P.hp + 40); gain('hp', '+40 health'); } if (P.perk('ping')) for (const e of g.enemies) if (!e.dead && e.pos.distanceTo(p) < 30) marca(e, 3);
  if (P.perk('coleta')) { P.water = Math.min(100, P.water + (rival ? 40 : 5)); if (rival) { for (const v in P.cargas) P.cargas[v] = Math.min(P.maxCarga(v), P.cargas[v] + 1); gain('wt', '+40 water'); } }
}
const mv = V(), MARGEM = 46;
function perksHud(dt) {
  cego = P.dead ? 0 : Math.max(0, cego - dt); calmo += dt; set('clarao', 'opacity', cego ? Math.min(1, cego / 1.2).toFixed(2) : '0'); { const n = gran.dentro(camera.position); set('bruma', 'opacity', n > .02 ? Math.min(.96, n * 1.15).toFixed(2) : '0'); } set('zonzo', 'display', P.tonto > 0 ? 'block' : 'none'); set('zonzo', 'opacity', Math.min(1, Math.max(0, P.tonto)).toFixed(2));
  if (P.perk('escuta') && (escutaT -= dt) < 0) { escutaT = 10; const e = g.enemies.filter(e => !e.dead).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).find(e => marca(e, 2.5)); if (e) g.audio.beep(2); }
  if (P.perk('icu') && !duelo.on && !P.dead && calmo > 5 && P.hp < 40 && P.soak < .5) P.hp = Math.min(40, P.hp + 6 * dt);
  const L = []; for (const e of g.enemies) if (e.marcado > 0) { e.marcado -= dt; if (!e.dead) L.push(['alvo', mv.copy(e.pos).setY(e.pos.y + 1.05 * e.s).clone(), '']); }
  if (duelo.on && !P.dead) for (const R of duelo.rivais) if (R.aliado && !R.dead) L.push(['amigo', mv.copy(R.pos).setY(R.pos.y + 2.3).clone(), R.j.nome, R.cor.claro]);
  for (const o of gran.l) if (o.de && !o.de.aliado) { const d = o.p.distanceTo(P.pos); if (o.F.dano && !o.F.dura && d < 9) L.push(['perigo', o.p, o.tipo]); else if (o.F.dura && o.preso && d < 45 && P.perk('vigia')) L.push(['coisa', o.p, o.tipo]); }
  const M = $('marcas'); while (M.childElementCount < Math.min(12, L.length)) M.append(document.createElement('div')); [...M.children].forEach((d, i) => {
    const x = L[i]; if (!x) { if (d.className) d.className = ''; return; } if (d.className !== x[0]) d.className = x[0]; if (d.dataset.t !== x[2]) { d.dataset.t = x[2]; if (x[0] === 'amigo') d.textContent = x[2]; else d.innerHTML = x[2] ? `<img src="${fotosEquip()[x[2]]}" alt="">` : ''; } d.style.color = x[3] || '';
    mv.copy(x[1]).project(camera); let X = mv.x, Y = mv.y; d.style.visibility = x[0] === 'amigo' && (mv.z > 1 || Math.abs(X) > .98 || Math.abs(Y) > .95) ? 'hidden' : ''; if (mv.z > 1) { X = -X; Y = -1; } X = clamp((X * .5 + .5) * innerWidth, MARGEM, innerWidth - MARGEM); Y = clamp((.5 - Y * .5) * innerHeight, MARGEM, innerHeight - MARGEM * 2); d.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%)`;
  });
  for (const v of ['letal', 'tatico']) { const e = $('eq-' + v); if (!e) continue; const n = P.cargas[v], m = P.maxCarga(v), k = v + n; if (cache['eq' + v] !== k) { cache['eq' + v] = k; e.className = n ? '' : 'vazio'; e.children[1].textContent = m > 1 ? n : ''; } e.style.setProperty('--p', n < m ? (P.volta[v] / P.tCarga * 100).toFixed(0) + '%' : '0%'); }
}
function meusPerks() { const e = $('meus'); e.innerHTML = P.perks.map(p => `<i class="${PERKS[p].g}${p === P.extra ? ' extra' : ''}">${icone(p)}<small>${PERKS[p].nome}</small></i>`).join(''); e.className = ''; void e.offsetWidth; e.className = 'v'; }
function shoot(dt, I) {
  P.fireCd -= dt; P.bombCd -= dt; if (!I.fire) { P.fluindo = false; P.solto = true; } if (!I.fire && !I.bomb && !I.tatico && !P.burst) return; const f = V(0, 0, -1).applyQuaternion(camera.quaternion), skip = P.cam.real + .6, o = camera.position.clone().addScaledVector(f, skip); let d = castWorld(o, f, 130, 0, .35);
  for (const e of g.enemies) { const c = e.pos.clone().setY(e.pos.y + e.s).sub(o), t = c.dot(f); if (t > 0 && t < d && c.addScaledVector(f, -t).length() < e.s) d = t; }
  if (P.w.jato) { const k = Math.log(d); jetD += (k - jetD) * (P.fluindo ? 1 - Math.exp(-dt / .09) : 1); d = Math.exp(jetD); } P.fluindo = !!P.w.jato && I.fire; // jato: a convergência da mira desliza, em vez de saltar, quando algo cruza a retícula
  const alvo = o.addScaledVector(f, d), dois = P.rig.gun2 && P.rig.muzzle2, dir2 = dois && alvo.clone().sub(dois).normalize(); if (dois && dir2.dot(f) < .3) dir2.copy(f);
  const dir = alvo.sub(P.rig.muzzle).normalize(); if (dir.dot(f) < .3) dir.copy(f);
  if ((I.bomb || I.tatico) && P.bombCd <= 0) return arremessa(I.bomb ? 'letal' : 'tatico', dir);
  const w = P.w, rt = P.k.ritmo; if (w.golpe) { P.burst = 0; if (I.fire && P.fireCd <= 0) golpeia(w, f); return; } const forte = w.jato ? rt : 1, cd = w.jato || rt === 1 ? w.cd : (w.cd + dt / 2) / rt; // Rapid Flow: o jato já é contínuo, então ganha força em vez de cadência
  if (P.rec) { if (w.cartucho && P.pente[P.arm] && I.fire && P.solto) P.paraRecarga(); P.solto = false; P.burst = 0; return; } // cartuchos: atirar interrompe e aproveita os que já entraram
  jet = !!w.jato && I.fire && P.pente[P.arm] > 0; if (jet) { jetDir.copy(dir); if (dois) jetDir2.copy(dir2); P.rig.kick = Math.max(P.rig.kick, .4); flash.position.copy(P.rig.muzzle); flash.intensity = Math.max(flash.intensity, 9); } if (P.fireCd > 0 || (!I.fire && !P.burst) || (w.semi && !P.solto)) return;
  if (!P.pente[P.arm]) { P.fireCd = .15; P.burst = 0; g.audio.empty(); P.recarrega(); return; } P.solto = false;
  if (w.rj) { P.burst = (P.burst || w.rj) - 1; P.fireCd = P.burst ? .055 : cd - .11; } else P.fireCd = cd + (rt > 1 && !w.jato ? Math.max(P.fireCd, -dt) : 0); // com Rapid Flow a sobra do quadro conta, senão o ganho some no arredondamento
  if (!drops.on('agua') && !--P.pente[P.arm]) P.burst = 0; P.regen = ESPERA_AGUA; P.wet = w.cd + .15;
  const saiu = duelo.on && [], d1 = dir, rec = w.rec, mirou = P.cam.mira || 0, sp = w.esp[1] + (w.esp[0] - w.esp[1]) * mirou, m = P.rig.muzzle; ret.v += w.mira * (1 - .3 * mirou); if (!w.jato) P.rig.kick = Math.min(1.8, .75 + rec * .25); if (!w.jato) P.punchCam(.05 * rec, .0065 * rec, rec > 3 ? 5 : 0, (Math.random() - .5) * .007 * Math.min(rec, 3)); P.pitch += .0025 * Math.min(rec, 2); P.cam.shake = Math.max(P.cam.shake, w.jato ? .02 : .12 * Math.min(rec, 3.5));
  // akimbo: a segunda arma sai de graça, com 60% do dano
  for (const [m, dir, parte] of dois ? [[P.rig.muzzle, d1, 1], [dois, dir2, .6]] : [[P.rig.muzzle, d1, 1]]) for (let i = 0; i < (w.n || 1); i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * sp, v = V(Math.cos(a) * q, Math.sin(a) * q, 0).applyQuaternion(camera.quaternion).add(dir).normalize(); const b = { k: P.arm, o: m.clone(), j: serie++, grav: w.grav, p: m.clone(), v: v.multiplyScalar(w.vel * (w.n ? .85 + Math.random() * .3 : 1)), t: w.vida, r: w.r, jato: w.jato, fog: w.foguete, dmg: w.dmg * multi() * forte * parte, c: tinta() || w.c, kb: w.kb, cai: w.cai, cab: w.cab, d: 0 }; g.shots.push(b); tiros.fired(b); if (saiu) saiu.push(b.v); } if (saiu) duelo.atirou(P.arm, saiu); if (w.bomba) { P.rig.gun.pump = 1; if (dois) P.rig.gun2.pump = 1; P.vel.x -= dir.x * 3; P.vel.z -= dir.z * 3; }
  if (w.jato) return; // jato: luz, recuo e som são contínuos
  flash.position.copy(m); flash.intensity = 10 + Math.min(rec, 5) * 5; g.fx.splash(m, rec > 3 ? 12 : 2, rec > 3 ? 3 : 1.4, .03, dir); if (dois) g.fx.splash(dois, rec > 3 ? 12 : 2, rec > 3 ? 3 : 1.4, .03, dir2); if (rec > 3) g.fx.rings.add(m.x, m.y, m.z, dir.x, dir.y, dir.z, .5, .25, 1); g.audio.fire(P.arm, w.rj ? w.rj - 1 - P.burst : 0, w.mudo);
}
// tudo que aumenta o dano das armas: melhorias, Deadeye e dano dobrado
const multi = () => P.k.dano * (P.perk('sequencia') ? 1 + .1 * Math.min(4, Math.floor(P.serie)) : 1) * forca();
// ---------- lançador, faca e escudo ----------
function explode(b) { const k = b.k, p = b.p.clone().addScaledVector(b.v, -.25 / b.v.length()); if (b.bot) return boom(p, true, WEAPONS[k].foguete, k, b.v, b.bot); duelo.foguete(p); boom(p, false, WEAPONS[k].foguete, k, b.v); }
let corte = null; // golpe em andamento: em quem já pegou
function golpeia(w, f) {
  const rt = P.k.ritmo, G = w.golpe; P.fireCd = w.cd / rt; P.rig.golpeia(w.cd * .8 / rt); ret.v += w.mira; corte = { t: 0, w, rt, v: new Set() }; g.audio.fire(P.arm); if (duelo.on) duelo.atirou(P.arm, []);
  // bote: quem está um pouco além do alcance, bem na frente, puxa você até ele
  let passo = G.passo || 0; if (G.bote) for (const e of g.enemies) { if (e.dead || e.nasce) continue; const x = e.pos.x - P.pos.x, z = e.pos.z - P.pos.z, d = Math.hypot(x, z) || 1, borda = d - e.s * .5; if (borda < G.bote && borda > 1 && Math.abs(e.pos.y - P.pos.y) < 2.5 && (x * f.x + z * f.z) / d > .85 * Math.hypot(f.x, f.z)) { passo = Math.max(passo, Math.min(17, borda * 6)); } }
  const l = Math.hypot(f.x, f.z) || 1, x = f.x / l, z = f.z / l, ja = P.vel.x * x + P.vel.z * z; if (passo > ja) { P.vel.x += x * (passo - ja); P.vel.z += z * (passo - ja); } P.punchCam(-.12, 0, 3, (P.rig.vira || 1) * .012);
}
const LEQUE = [[0, 0], [-.5, 0], [.5, 0], [-1, 0], [1, 0], [0, -.4], [-.6, -.4], [.6, -.4]];
function cortando(dt) {
  const C = corte; if (!C) return; if (P.dead || P.w.nome !== C.w.nome) { corte = null; return; } C.t += dt * C.rt; const w = C.w, G = w.golpe; if (C.t < G.t[0]) return; if (C.t > G.t[1]) corte = null;
  const o = V(P.pos.x, P.pos.y + 1.15, P.pos.z), r = w.escudo ? .38 : .26, dano = w.dmg * multi(), bateu = (p, forte) => { P.cam.shake = Math.max(P.cam.shake, forte ? .35 : .18); g.fx.splash(p, forte ? 16 : 7, 4, .05); g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, forte ? 1.3 : .6, .22, 1); w.escudo ? g.audio.aparou(.7) : g.audio.cortou(); };
  for (const [ax, ay] of LEQUE) {
    const d = V(0, 0, -1).applyEuler(new THREE.Euler(P.pitch * .8 + ay, P.yaw + ax * G.abre, 0, 'YXZ')), L = Math.min(G.alc, castWorld(o, d, G.alc, 0, .15));
    for (let s = .25; s <= L; s += .22) {
      const p = o.clone().addScaledVector(d, s); for (const t of g.fx.tanks) if (t.alive && !C.v.has(t) && t.contains(p)) { C.v.add(t); t.hit(p, dano); bateu(p); }
      for (const e of g.enemies) { if (e.dead || C.v.has(e) || Math.hypot(e.pos.x - p.x, e.pos.z - p.z) > 3 * e.s + 2) continue; let k = e.hitTest(p, r); if (!k) continue; C.v.add(e); const n = V(e.pos.x - P.pos.x, 0, e.pos.z - P.pos.z).normalize(); if (e.tampa?.(n)) k = 'shield'; else if (k === 'head' || e.type === 'rival') k = 'torso'; /* de perto não há tiro na cabeça */ bateu(p, true); e.hit(dano, p, n, k); if (!e.dead) { const q = w.kb / e.s ** 2; e.vel.addScaledVector(n, q); e.vel.y += q * .35; if (e.s < 1.5) e.stun = Math.max(e.stun, w.escudo ? .8 : .3); } }
    }
  }
}
// um escudo parou um golpe: o seu (R nulo) ou o de um rival
function aparou(R, n, p, dir) {
  const q = p || V(P.pos.x - dir.x * .8, P.pos.y + 1.15, P.pos.z - dir.z * .8), k = clamp(n / 90, 0, 1), rig = R ? R.rig : P.rig; rig.recuo = Math.min(1.2, (rig.recuo || 0) + .25 + k); g.fx.rings.add(q.x, q.y, q.z, -dir.x, 0, -dir.z, .45 + k * .7, .28, 1); g.fx.splash(q, 5 + k * 12 | 0, 3, .045, V(-dir.x * 2, .5, -dir.z * 2)); if (!R) P.cam.shake = Math.max(P.cam.shake, .15 + k * .35);
  if (performance.now() - aparouT > 60) { aparouT = performance.now(); R ? duelo.som(q, u => u.aparou(k), 60) : g.audio.aparou(k); }
}
let aparouT = 0;
// bolhas do cenário: estouram com tiro, explosão ou quando alguém encosta. São enfeite, então cada PC estoura as suas
const bolA = V(), bolB = V(); let estalo = 0;
function estalou(x, y, z, r) {
  const p = V(x, y, z); g.fx.bubbles(p, 5 + r * 9 | 0, 1.2 + r * 2.4, .05 + r * .05); g.fx.splash(p, 4 + r * 10 | 0, 1.5 + r * 2, .025 + r * .02); if (r > .35) g.fx.rings.add(x, y, z, 0, 1, 0, r * 2.2, .35, 1);
  if (performance.now() - estalo > 45) { estalo = performance.now(); const k = clamp(1.5 - r * .6, .6, 1.5); duelo.som(p, u => u.estalo(k), 55); }
}
function bolhasDoCenario() {
  const corpo = (p, alto, r) => g.world.estoura(bolA.copy(p).setY(p.y + r), bolB.copy(p).setY(p.y + alto), r, estalou); if (!P.dead) corpo(P.pos, P.sliding ? 1 : 1.6, .42);
  for (const e of g.enemies) if (!e.dead) corpo(e.pos, 1.5 * e.s, .45 * e.s); if (duelo.on) for (const R of duelo.rivais) if (R.aliado && !R.dead) corpo(R.pos, 1.6, .42);
  g.world.estoura(camera.position, camera.position, .2, estalou); const jato = (m, d) => { if (!m || !d) return; const l = castWorld(m, d, 40); g.world.estoura(m, bolB.copy(d).multiplyScalar(l).add(m), .08, estalou); }; if (!P.dead && jet) { jato(P.rig.muzzle, jetDir); if (P.rig.gun2) jato(P.rig.muzzle2, jetDir2); } if (duelo.on) for (const R of duelo.rivais) if (R.jato) jato(R.rig.muzzle, R.jato);
}
function updateShots(dt) {
  if (duelo.parado) return;
  bolhasDoCenario(); duelo.antes(); cortando(dt); gran.update(dt); const corpoEm = (p, dono) => (!P.dead && Math.hypot(p.x - P.pos.x, p.y - clamp(p.y, P.pos.y + .2, P.pos.y + 1.75), p.z - P.pos.z) < .4) || g.enemies.some(e => e !== dono && !e.dead && Math.abs(e.pos.x - p.x) < 1 && Math.abs(e.pos.z - p.z) < 1 && e.hitTest(p, .1)); // o tiro de um rival também para no corpo dos outros
  const dir = V(), lento = dt * lerdo();
  g.shots = g.shots.filter(b => {
    const h = b.foe ? lento : dt; b.t -= h; if (b.fog) { g.fx.bubbles(b.p, 1, .5, .13); if (b.t <= 0) { if (!b.foe || b.bot) explode(b); return false; } } if (b.grav) b.v.y -= b.grav * h; const sp = b.v.length(), n = Math.max(1, Math.ceil(sp * h / .3)); dir.copy(b.v).divideScalar(sp);
    g.world.estoura(b.p, bolB.copy(b.v).multiplyScalar(h).add(b.p), b.r, estalou);
    for (let i = 0; i < n; i++) {
      b.p.addScaledVector(b.v, h / n); if (b.cai) b.d += sp * h / n;
      if (b.foe) { const y = clamp(b.p.y, P.pos.y + .2, P.pos.y + (P.sliding ? 1.1 : 1.75)); if (Math.hypot(b.p.x - P.pos.x, b.p.y - y, b.p.z - P.pos.z) < b.r + .36 && !P.dead) { if (b.bot) { if (b.fog) explode(b); else duelo.acertou(b, null, b.p.y > P.pos.y + (P.sliding ? .85 : 1.42) ? 'head' : 'torso', dir); return false; } if (b.eco) return false; /* o dano deste chega pela rede */ if (b.splash) { g.foeBoom(b.p, b.splash, b.dmg); return false; } if (P.inv > 0 && b.dmg <= P.golpe) continue; g.hurt(b.dmg, dir, 4); return false; } if (b.bot) { let R = null, k; for (const q of duelo.rivais) if (q !== b.de && !q.dead && Math.abs(q.pos.x - b.p.x) < 1.2 && Math.abs(q.pos.z - b.p.z) < 1.2 && (k = q.hitTest(b.p, b.r))) { R = q; break; } if (R) { if (b.fog) explode(b); else duelo.acertou(b, R, k, dir); return false; } } else if (b.de && corpoEm(b.p, b.de)) return false; }
      else for (const e of g.enemies) { if (e.dead || e === b.furou) continue; const k = e.hitTest(b.p, b.r); if (k) { if (b.fog) { explode(b); return false; } e.hit((b.cai ? b.dmg * (1 - clamp((b.d - b.cai[0]) / (b.cai[1] - b.cai[0]), 0, 1) * (1 - b.cai[2])) : b.dmg) * (k === 'head' && b.cab || 1), b.p, dir, k); if (b.kb && !e.dead) { const q = b.kb / e.s ** 2 * (1 - clamp(b.d / 22, 0, 1)); e.vel.addScaledVector(dir, q); e.vel.y += q * .35; if (e.s < 1.5) e.stun = Math.max(e.stun, .22); } if (P.k.fura && !b.furou && k !== 'shield') { b.furou = e; b.dmg *= .6; break; } return false; } }
      for (const t of g.fx.tanks) if (t.contains(b.p)) { if (b.fog) { if (!b.foe || b.bot) explode(b); return false; } if (b.splash) g.foeBoom(b.p, b.splash, b.dmg); else if (b.bot) { duelo.eco = true; t.hit(b.p, b.dmg); duelo.eco = false; } else t.hit(b.p, b.eco ? 0 : b.foe ? 8 : b.dmg); g.fx.splash(b.p, b.jato ? 1 : 4, 2, b.jato ? .026 : .04); tiros.land(b, dir); return false; }
      if (solidAt(b.p.x, b.p.y, b.p.z)) { if (b.fog) { if (!b.foe || b.bot) explode(b); return false; } if (b.splash) g.foeBoom(b.p, b.splash, b.dmg); else { if (b.jato) g.fx.splash(b.p.addScaledVector(dir, -.05), 2, 2.6, .026); else g.fx.splash(b.p.addScaledVector(dir, -.15), 5, 2.2, .04); tiros.land(b, dir); if (b.p.y - heightAt(b.p.x, b.p.z) < .5) g.world.lawn.stamp(b.p.x, b.p.z, .5, .3, dir.x * 3, dir.z * 3, 4); } return false; }
    }
    return b.t > 0;
  });
  duelo.depois(); const bate = p => solidAt(p.x, p.y, p.z) || g.fx.tanks.some(t => t.contains(p)) || g.enemies.some(e => !e.dead && Math.abs(e.pos.x - p.x) < 4 && Math.abs(e.pos.z - p.z) < 4 && e.hitTest(p, .1)); tiros.draw(g.shots, dt, P.rig.muzzle, jet && !P.dead ? jetDir : null, bate); if (P.rig.muzzle2) tiros2.draw([], dt, P.rig.muzzle2, jet && !P.dead && P.rig.gun2 ? jetDir2 : null, bate);
  if (duelo.on) duelo.rivais.forEach((R, i) => tiros3[i].draw([], dt, R.rig.muzzle, R.jato, p => solidAt(p.x, p.y, p.z) || g.fx.tanks.some(t => t.contains(p)) || corpoEm(p, R)));
}
const dir = new Diretor();
// fim da wave: um pulso sai do jogador e refaz os tanques por onde passa, do mais perto ao mais longe
function mend(pulse = false) { const l = g.fx.tanks.map(t => [t, Math.hypot(t.x - P.pos.x, t.z - P.pos.z)]).sort((a, b) => a[1] - b[1]); let n = 0; for (const [t, d] of l) if (t.regrow(d / 42 + .15, d < 60 && n < 3)) n++; if (pulse) for (let i = 0, y = groundAt(P.pos.x, P.pos.z, P.pos.y).h; i < 3; i++) g.fx.rings.add(P.pos.x, y + .15 + i * .05, P.pos.z, 0, 1, 0, 5 + i * 6, .6 + i * .3, 1); }
function nextWave() {
  const w = ++g.wave, o = dir.onda(w); P.bebeu = 0; cures.repoe(); g.queue = o.fila; if (w > 1) mend();
  say(o.titulo, o.dica); g.audio.chime(); g.spawnT = 1.2; g.squad = grupoDe(w);
}
// pelotões: entram juntos, depois um respiro, mais longo se você está mal; a próxima leva vem antes se o campo esvaziar
function waves(dt) {
  if (duelo.on) return;
  if (g.queue.length) {
    g.spawnT -= dt; const live = g.enemies.length; if (g.lull && live <= 2) g.spawnT = Math.min(g.spawnT, .6);
    if (g.spawnT < 0 && live < dir.vivos) {
      const c = {}; for (const e of g.enemies) c[e.type] = (c[e.type] || 0) + 1; const i = g.queue.findIndex(q => { const k = q.split('+')[0]; return (c[k] || 0) < (TYPES[k].viva || 99) + Math.floor(g.wave / 12); }); if (i < 0) return; const k = g.queue.splice(i, 1)[0], far = TYPES[k.split('+')[0]].near > 20;
      const [x, z] = far ? spawnPoint(P.pos, 28, 40) : k === 'boss' ? spawnPoint(P.pos, 16, 26, 4.4) : spawnPoint(P.pos); const C = k === 'boss' && (chefeDa(g.wave).matilha ? Chefe : chefeDa(g.wave).golfinho ? Golfinho : chefeDa(g.wave).john ? John : null); const M = BICHOS[k.split('+')[0]]; g.enemies.push(M ? new M(g, k, x, z, g.wave) : C ? new C(g, x, z, g.wave, { ...TYPES.boss, ...chefeDa(g.wave) }) : new Enemy(g, k, x, z, g.wave)); g.lull = --g.squad <= 0; if (g.lull) { g.squad = grupoDe(g.wave); g.spawnT = respiroDe(g.wave) * (P.hp < 35 && g.wave < 10 ? 1.4 : 1); } else g.spawnT = intervaloDe(g.wave);
    }
  }
  else if (!g.enemies.length) { if (!g.pause) { g.pause = 3.5; if (g.wave) { { const q = escolhaDa(g.wave); if (q) guardadas.push({ q }); g.offer = guardadas.length > 0; } say('Wave clear'); mend(true); recupera(); g.score += 200 * g.wave; g.audio.chime([784, 1047, 1318, 1568]); } } if (!escolha.on) g.pause -= dt; if (g.offer && g.pause < 2.6) { g.offer = false; offer(); } else if (g.pause <= 0) { g.pause = 0; nextWave(); } }
}
// escolha de power-up, nas waves que dão uma: o jogo segue, e a próxima wave espera por ela
const guardadas = []; // escolhas ainda não feitas
function offer() {
  if (P.dead) return;
  const o = guardadas[0], boss = o.q === 'boss', l = (o.l ||= sortear(P.up, boss, 3, P.gastos)).filter(id => (P.up[id] || 0) < POWERS[id].max); if (!l.length) return void guardadas.shift(); // o sorteio fica guardado: esperar não troca as opções
  g.audio.chime([523, 784]); escolha.open(boss ? 'Boss reward' : 'Choose a power-up', l.map(id => { const u = POWERS[id], n = (P.up[id] || 0) + 1; return { id, nome: u.nome, cor: u.cor, txt: u.txt(n), n, max: u.max }; }), P, id => { P.power(id); upsHud(id); g.audio.chime([659, 988, 1319]); guardadas.shift(); if (guardadas.length) { g.offer = true; g.pause = 2.9; } });
}
// fim de cada onda: volta metade da vida que falta, e no mínimo FOLEGO. Ajuda mais quem terminou mal, sem encher a barra; as cruzes e os power-ups somam por cima
function recupera() { const falta = P.k.vida - P.hp, h = Math.min(falta, Math.max(FOLEGO, Math.ceil(falta / 2))); if (P.dead || h <= 0) return; P.hp += h; g.audio.heal(); gain('hp', `+${Math.ceil(h)} health`); g.fx.bubbles(V(P.pos.x, P.pos.y + 1, P.pos.z), 14, 3); }
function upsHud(novo) { $('ups').hidden = false; $('ups').innerHTML = Object.entries(P.up).map(([id, n]) => `<i class="${POWERS[id].cor}${id === novo ? ' novo' : ''}" id="up-${id}"><svg><use href="#u-${id}"/></svg>${POWERS[id].max > 1 ? `<b>${n}</b>` : ''}</i>`).join(''); $('temp').style.top = Object.keys(P.up).length > 6 ? '7.200rem' : ''; }
const PERIGO = .3; let perigo = 0; // alarme de vida baixa: abaixo de 30%, uma vinheta vermelha cerca a tela e respira devagar até a vida voltar (a animação está no CSS)
let sayT = 0, hurtA = 0, hitA = 0; // aviso de wave: cada letra bate na tela, passa do ponto e assenta; na saída elas sobem em fila
const say = (t, d = '') => {
  const m = $('msg'), [a, b] = t.split(': '); let n = 0; m.textContent = ''; m.className = '';
  for (const [k, s] of [['t', a], ['nome', b]]) if (s) { const l = document.createElement('div'); l.className = k; l.setAttribute('aria-label', s); for (const w of s.split(' ')) { const g = document.createElement('span'); g.className = 'pal'; for (const c of w) { const i = document.createElement('i'); i.textContent = c; i.style.setProperty('--i', n++); g.append(i); } l.append(g); n++; } m.append(l); }
  if (d) { const e = document.createElement('small'); e.textContent = d; m.append(e); } m.style.setProperty('--n', n); void m.offsetWidth; m.className = 'entra' + (b ? ' forte' : ''); if (b && g.state === 'play') P.cam.shake = Math.max(P.cam.shake, .45); sayT = d ? 4.8 : b ? 3.4 : 2.4;
};
g.aviso = say;
const cache = {}, set = (id, prop, v) => { if (cache[id + prop] !== v) { cache[id + prop] = v; prop === 't' ? $(id).textContent = v : prop[0] === '-' ? $(id).style.setProperty(prop, v) : $(id).style[prop] = v; } };
const mapaV = new Mapa($('minimapa'));
function mapaHud(dt) {
  if (!op.mapa) return; const L = []; for (const o of cures.l) if (o.on) L.push({ x: o.x, z: o.z, cor: '#35c22b', r: 6, cruz: 1 });
  if (duelo.on) for (const R of duelo.rivais) { if (R.dead) continue; if (R.aliado) L.push({ x: R.pos.x, z: R.pos.z, cor: R.cor.txt, r: 5.5, dir: R.yaw, preso: 1 }); else if (R.marcado > 0) L.push({ x: R.pos.x, z: R.pos.z, cor: '#ff3b30', r: 6, preso: 1 }); else { const a = some(R.desde); if (a) L.push({ x: R.visto.x, z: R.visto.z, cor: '#ff3b30', r: 6, a, preso: 1 }); } }
  else for (const e of g.enemies) if (!e.dead) { const b = e.type === 'boss'; L.push({ x: e.pos.x, z: e.pos.z, cor: b ? '#ff7a18' : '#ff3b30', r: b ? 9 : 4.5, preso: 1 }); }
  mapaV.troca(duelo.on ? duelo.regras.mp : 0, g.world.mapa); mapaV.desenha(dt, P.pos, P.yaw, L, g.fx.tanks);
}
function hud(dt) {
  mapaHud(dt);
  perksHud(dt); if (duelo.on) { melhores(); placa(); }
  golpes.update(dt); sayT -= dt; hurtA = Math.max(0, hurtA - dt * 2); if (g.stats.hit) { hitA = 1; set('hit', 'borderColor', g.stats.hit > 1 ? '#ffb02e' : '#baff4a'); g.stats.hit = 0; } hitA = Math.max(0, hitA - dt * 6);
  { const v = P.hp / P.k.vida, on = !P.dead && v <= PERIGO; perigo += ((on ? .75 + .25 * (1 - Math.max(0, v) / PERIGO) : 0) - perigo) * Math.min(1, dt * 5); set('perigo', 'opacity', perigo < .004 ? '0' : perigo.toFixed(3)); if (cache.perigo !== on) { cache.perigo = on; $('vitals').classList.toggle('perigo', on); } }
  if (sayT <= 0 && $('msg').classList.contains('entra')) $('msg').className = 'sai'; set('hurt', 'opacity', hurtA.toFixed(2)); set('hit', 'opacity', hitA.toFixed(2)); set('hit', 'transform', `scale(${(1.25 - hitA * .35).toFixed(2)})`); set('hp', 'width', Math.max(0, P.hp / P.k.vida * 100).toFixed(0) + '%'); set('hpn', 't', Math.max(0, Math.ceil(P.hp)) + ''); set('wt', 'width', P.water.toFixed(0) + '%'); set('wtn', 't', Math.floor(P.water) + ''); { const n = P.pente[P.arm], q = P.cabe(), res = P.reserva, R = P.rec, el = $('bala'); if (el && cache.bala !== n + '/' + res) { cache.bala = n + '/' + res; el.children[0].textContent = n; el.children[1].textContent = '/' + res; /* quantos tiros a água do tanque ainda rende nesta arma */ } if (el) { el.style.display = P.w.corpo ? 'none' : ''; /* direto, porque o elemento é refeito a cada troca de loadout */ el.className = (R ? 'enche' : n <= q * .25 ? 'pouco' : '') + (res ? '' : ' seco'); el.lastChild.style.width = (R ? R.d === Infinity ? n / q : R.t / R.d : n / q) * 100 + '%'; } } if (cache.wavet !== g.wave + '') { const e = $('wave').parentElement; e.classList.remove('pula'); void e.offsetWidth; e.classList.add('pula'); } set('wave', 't', g.wave + ''); { const surfa = P.k.prancha && !P.cansada, k = surfa ? 1 - P.fole : P.soak, sea = P.onWater && P.grounded, t = !sea ? '' : surfa ? k > .7 ? 'Board running out! Get to land' : '' : k > .55 ? k >= 1 ? 'Drowning! Get to land' : 'Sinking! Get to land' : ''; set('boia', 'opacity', k > .02 ? '1' : '0'); $('boia').className = k > .55 ? 'fim' : ''; $('boia').firstElementChild.style.width = ((1 - k) * 100).toFixed(0) + '%'; if (cache.terra !== t) { cache.terra = t; if (t) { $('terra').textContent = t; g.audio.sink(); } $('terra').className = t ? 'v' : ''; } } set('left', 't', g.enemies.length + g.queue.length + ''); set('score', 't', num(g.score)); set('mult', 't', 'x' + mult()); set('fl', 'width', (P.flow * 100).toFixed(0) + '%'); if ($('dashes').childElementCount !== P.k.impulsos) $('dashes').innerHTML = '<i></i>'.repeat(P.k.impulsos); if (P.k.escudo) $('up-escudo')?.classList.toggle('off', P.guard > 0); if (P.k.prancha) $('up-prancha')?.classList.toggle('off', P.cansada); [...$('dashes').querySelectorAll('i')].forEach((e, i) => e.className = i < P.dashes ? '' : 'off');
  const b = g.enemies.find(e => e.type === 'boss'); $('boss').hidden = !b; if (b) set('bossn', 't', b.T.nome); if (b) set('bosshp', 'width', (b.hp / b.max * 100).toFixed(1) + '%');
}
let armas = []; const fotosA = {}, foto = f => fotografa(renderer, scene.environment, [f])[0]; // armas: fotos sem peças, para a lista de kills e o menu
const fotoArma = (i, l) => l.length ? fotosA[i + l.join()] ||= foto(() => arma(i, l)) : armas[i]; let fEq; const fotosEquip = () => fEq ||= Object.fromEntries(fotografa(renderer, scene.environment, TIPOS.map(t => () => modeloDe(t))).map((f, i) => [TIPOS[i], f]));
// ícone do modo de mira, na ponta da barra de armas: olho é primeira pessoa, boneco é terceira. pisca: acabou de trocar
const MODO = ['<path d="M2 12C5 6.6 8.3 4.6 12 4.6S19 6.6 22 12c-3 5.4-6.3 7.4-10 7.4S5 17.4 2 12Z"/><circle cx="12" cy="12" r="3.1"/>', '<circle cx="7.6" cy="9.6" r="3.2"/><path d="M1.8 21c0-4.4 2.2-6.2 5.8-6.2s5.8 1.8 5.8 6.2Z"/><circle cx="18.6" cy="7.4" r="3.9"/><path d="M18.6 7.4h.01"/>'];
function modoHud(pisca) { const o = $('modo'); if (!o) return; o.firstElementChild.innerHTML = MODO[+!!P.ombro]; o.title = P.ombro ? 'Third-person aim' : 'First-person aim'; if (pisca) { o.className = ''; void o.offsetWidth; o.className = 'v'; } }
function armHud() { // o que você leva: as armas, o equipamento e os tiros
  if (!armas.length) armas = fotografa(renderer, scene.environment, WEAPONS.map((w, i) => () => arma(i, []))); const el = $('arms');
  el.innerHTML = `<s id="modo"><svg viewBox="0 0 24 24"></svg><em>${tecla('visao')}</em></s>` + P.lista.map(i => `<div><img src="${fotoArma(i, P.pecas[WEAPONS[i].nome])}" alt=""></div>`).join('') + ['letal', 'tatico'].filter(v => P.equip[v]).map(v => `<u id="eq-${v}"><img src="${fotosEquip()[P.equip[v]]}" alt=""><b></b><em>${tecla(v)}</em></u>`).join('') + '<output id="bala"><b></b><small></small><i></i></output><p></p>'; for (const k of ['bala', 'eqletal', 'eqtatico']) delete cache[k];
  g.onPick = (i, quieto) => { const w = WEAPONS[i]; [...el.querySelectorAll('div')].forEach((d, k) => d.classList.toggle('on', P.lista[k] === i)); if (quieto) return; const p = el.lastChild; p.innerHTML = `${w.nome}<small>${w.tipo}</small>`; p.className = ''; void p.offsetWidth; p.className = 'v'; }; g.onPick(P.arm, true); modoHud();
}
// loadouts guardados no computador; o escolhido vale na hora no menu e, no meio de uma partida, a partir da próxima vida
let LD = limpaTudo((() => { try { return JSON.parse(localStorage.loadouts); } catch { return null; } })()), espera = false, noVersus = null; const emJogo = () => g.state !== 'menu' || (duelo.on && duelo.etapa !== 'sala');
function equipou() { espera = false; noVersus = duelo.on; P.leva(noVersus ? LD.l[LD.em] : paraHorda(LD.l[LD.em])); if (armas.length) armHud(); }
function guardaLD() { localStorage.loadouts = JSON.stringify(LD); if (duelo.treino && emJogo() && !P.dead) { equipou(); P.calcula(); for (const v in P.cargas) P.cargas[v] = P.maxCarga(v); meusPerks(); } /* só com bots: vale na hora */ else if (emJogo()) espera = true; else { equipou(); P.calcula(); } }
function reset() { undie(); corte = null; if (espera || noVersus !== duelo.on) equipou(); gran.clear(); cego = 0; escutaT = 5; for (const e of g.enemies) { e.las?.removeFromParent(); e.rig.dispose(); } for (const f of g.falling) f.m.removeFromParent(); Object.assign(g, { enemies: [], falling: [], shots: [], score: 0, wave: 0, queue: [], pause: 0, offer: false }); guardadas.length = 0; segura = null; for (const t of g.fx.tanks) t.reset(); P.reset(); upsHud(); bolha.clear(); drops.reset(); tempHud(); gear.clear(); escolha.clear(); tiros2.clear(); for (const t of tiros3) t.clear(); P.cam.real = undefined; dir.reset(); g.marks.clear(); g.entradas.clear(); g.palco.limpa(true); g.cupula.mostra(false); g.neon = g.neonAlvo = 0; cures.reset(); drunk = 100; $('msg').className = ''; $('msg').textContent = ''; sayT = 0; tiros.clear(); golpes.clear(); flash.intensity = 0; P.cam.sc = 0; scope.g.visible = visor.g.visible = false; rays.uniforms.sa.value = 0; P.rig.root.visible = true; menuT = 0; }
async function play() {
  const fresh = g.state !== 'pause' && !duelo.on; if (duelo.on && !duelo.menu) return; duelo.menu = false; if (fresh) { reset(); aimT = false; ui.flash(); } for (const k in keys) keys[k] = false; for (const k in press) delete press[k]; // Enter que escolheu "Play" não vira tiro
  g.audio.start(); g.audio.quiet(); if (!P.dead) g.state = 'play'; ui.hide(); $('hud').hidden = P.dead; if (fresh) meusPerks(); return prende();
}
async function prende(ultima) {
  free = false; try { await $('c').requestPointerLock({ unadjustedMovement: true }); } catch { try { await $('c').requestPointerLock(); } catch { if (!ultima && window.aplicativo) window.aplicativo.prende(); else free = !document.pointerLockElement; } }
}
window.prendeMouse = () => { if (noMapa() && !document.pointerLockElement) prende(true); };
function regra(r) { if ('bn' in r || 'bf' in r) { duelo.mudaBots(r); localStorage.bots = JSON.stringify(duelo.bots); return; } duelo.escolhe(r); localStorage.regras = JSON.stringify(duelo.regras); } // guarda o que o líder escolheu para a próxima sala
const num = n => n.toLocaleString('en-US'), ui = new UI(g.audio, (a, x) => ({ play, home: lobby, exit: () => window.close(), loadouts: () => LD, fotosArsenal: () => ({ armas, equip: fotosEquip() }), fotoArma: ([i, l]) => fotoArma(i, l), mostraArma: v => { const i = P.lista[Math.min(v, P.lista.length - 1)]; if (!emJogo()) P.empunha(i); } /* o boneco do menu segura a arma da página aberta */, espera: () => espera,
  usaLoadout: i => { LD.em = i; guardaLD(); }, mudaLoadout: L => { LD.l[LD.em] = limpaLoadout(L, LD.em); guardaLD(); }, fotoPecas: l => fotografa(renderer, scene.environment, l.map(p => () => peca(p))),
  visual: () => visual, mudaVisual: v => { visual = limpaVisual(v); let antes = {}; try { antes = JSON.parse(localStorage.visual) || {}; } catch { /* sem visual salvo */ } localStorage.visual = JSON.stringify(SO_COR ? { ...antes, cor: visual.cor } : visual); /* os acessórios salvos esperam a volta deles */ duelo.mudaVisual(visual); }, provaCor: hex => vesteEu(livre(hex)), mudaCor: hex => ui.act('mudaVisual', { ...visual, cor: hex === null ? null : livre(hex) }), meuHex: () => hexDe(minhaCor()), corViva: () => hexDe(corViva()), corAtual: () => minhaCor(), sorteia: () => sorteiaVisual(), fotos: l => miniaturas(renderer, scene.environment, l, visual, minhaCor()), procura: ({ c, f }) => duelo.procura(c, f), sala: () => { duelo.abre(); return duelo.sala.cria(); }, regra, comeca: () => duelo.inicia(), aceita: () => duelo.aceita(!duelo.eu.aceito), trocaTime: () => duelo.troca(), volta: () => duelo.volta(), entrarSala: c => duelo.sala.entra(c), nome: n => duelo.mudaNome(limpaNome(n) || 'Player'), criar: () => duelo.malha.cria(), entrar: c => duelo.malha.bate().entra(c), completar: c => duelo.malha.completa(c), desistir: () => duelo.desiste() })[a](x));
const minhaCor = () => duelo.on && duelo.eu ? duelo.eu.cor : visual.cor ?? 0, tinta = () => duelo.on ? paletaDe(minhaCor()).agua : null; // a água dos seus tiros, na sua cor
const VOLTA = 20; // segundos até uma cruz das arenas voltar
// troca o mundo inteiro: relevo, obstáculos, torres de água e cruzes. 0 é o jardim
function trocaMapa(i) {
  const f = ARENAS[i]; if (!g.world.troca(f)) return; g.fx.troca(f); cures.mostra(false); if (f && !f.cruzes) f.cruzes = new Pickups(scene, f.curas); cures = f ? f.cruzes : curesJardim; cures.mostra(true); g.fx.fluid.follow(P.pos.x, P.pos.z); escalaDoMapa();
}
/* Compila já os programas de tudo que está na cena, mesmo escondido (água que ainda vai cair, vidro que ainda vai quebrar), e do que só entra na hora do tiro. Sem isto, cada coisa nova trava um quadro
   por mais de 100 ms na primeira vez em que aparece */
function compila() {
  const t = renderer.getRenderTarget(), e = new THREE.Mesh(new THREE.BoxGeometry(.01, .01, .01), [crackMaterial('#39c4ff', 7), liquidMaterial('#1fb2ff')]); scene.add(e); renderer.setRenderTarget(composer.readBuffer); renderer.compile(scene, camera); renderer.setRenderTarget(t); e.removeFromParent();
}
function lobby() { duelo.sai(); trocaMapa(0); $('hud').classList.remove('duelo'); painel(); reset(); g.audio.quiet(); aimT = false; g.state = 'menu'; $('hud').hidden = true; ui.flash(); ui.show('menu'); }
// morte em câmera lenta: o corpo vira vidro, racha, estoura e a água dele se espalha no chão
let visual = limpaVisual((() => { try { return JSON.parse(localStorage.visual); } catch { return null; } })()); P.rig.mexe = mexe; // a sua cor e os seus acessórios, guardados no computador
function vesteEu(prova) { const c = prova ?? minhaCor(); P.gel = prova ? gelProva(c) : gelDe(c); if (!P.dead) for (const m of Object.values(P.rig.parts)) m.material = P.gel; veste(P.rig, visual, c); }
const DIE = { t: 0, gm: null, lm: null, gun: null, crack: 0, broke: false }, dC = V(), dD = V(), dO = V();
// Second Wind: em vez de morrer, uma onda sai do corpo e afasta quem está em volta
function renasce() {
  delete P.up.folego; P.gastos.folego = 1; P.calcula(); P.hp = P.k.vida / 2; P.inv = 2.5; P.golpe = 1e9; P.soak = 0; upsHud(); const p = V(P.pos.x, P.pos.y + 1, P.pos.z); g.audio.flood(); g.audio.heal(); gain('hp', 'Second wind!'); g.fx.splash(p, 90, 9, .1); for (let i = 0; i < 3; i++) g.fx.rings.add(p.x, p.y - .6 + i * .3, p.z, 0, 1, 0, 4 + i * 3, .5 + i * .2, 1); P.cam.shake = 1;
  for (const e of g.enemies) { const n = e.pos.clone().sub(P.pos).setY(0), d = n.length(); if (!e.dead && d < 10) { e.vel.addScaledVector(n.normalize(), 15 / e.s); e.vel.y = 6 / e.s; e.stun = 1.1; e.grounded = false; } }
}
function die(dir) {
  if (P.up.folego) return renasce();
  P.dead = true; g.state = 'dying'; aimT = mouse.l = mouse.r = false; for (const k in press) delete press[k]; $('hud').hidden = $('ups').hidden = true; bolha.clear(); gear.clear(); escolha.clear(); P.dual(false); g.audio.quiet(); g.audio.dying(); scope.g.visible = visor.g.visible = false; P.cam.sc = 0; rays.uniforms.sa.value = 0; P.rig.root.visible = true; if (duelo.on) duelo.morri(V(dir?.x, 0, dir?.z));
  Object.assign(DIE, { t: 0, crack: 0, broke: false, dir: V(dir?.x, 0, dir?.z).normalize(), at: P.pos.clone(), a: Math.atan2(camera.position.x - P.pos.x, camera.position.z - P.pos.z), d: clamp(Math.hypot(camera.position.x - P.pos.x, camera.position.z - P.pos.z), 2.6, 5), y: camera.position.y - P.pos.y, look: V(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(4).add(camera.position) });
  DIE.gm ||= crackMaterial('#39c4ff', 7); DIE.lm ||= liquidMaterial('#1fb2ff'); { const c = minhaCor() ? paletaDe(minhaCor()).vidro : ''; DIE.gm.uniforms.col.value.set(c || '#39c4ff'); DIE.lm.uniforms.col.value.set(c || '#1fb2ff'); } DIE.lm.uniforms.level.value = 999; for (const h of DIE.gm.uniforms.hits.value) h.set(0, 0, 0, 0); DIE.gm.uniforms.flash.value = 2.2;
  for (const m of Object.values(P.rig.parts)) { m.material = DIE.gm; m.renderOrder = 2; const l = new THREE.Mesh(m.geometry, DIE.lm); l.scale.set(.9, .95, .9); l.renderOrder = 1; l.frustumCulled = false; l.userData.agua = true; m.add(l); }
}
function undie() { if (!P.dead && !DIE.gun) return; for (const m of Object.values(P.rig.parts)) { m.material = P.gel; m.renderOrder = 0; for (const l of m.children.filter(x => x.userData.agua)) l.removeFromParent(); } if (DIE.gun) { DIE.gun = null; P.rig.setGun(P.rig.gun); } }
function shatter() {
  DIE.broke = true; const p = DIE.at, rnd = (a, b) => a + Math.random() * (b - a); estilhaca(P.rig, p, DIE.dir);
  const gun = P.rig.gun; scene.attach(gun); DIE.gun = { m: gun, v: V(DIE.dir.x * 2 + rnd(-1, 1), 4.6, DIE.dir.z * 2 + rnd(-1, 1)), w: V(rnd(-1, 1), rnd(-.4, .4), rnd(-1, 1)).normalize(), r: 7 }; P.rig.root.visible = false;
  flash.position.copy(p).setY(p.y + 1); flash.intensity = 16; g.audio.shatter(); P.cam.shake = 1;
}
// o corpo em pedaços e a água dele: vale para você e para o rival do duelo
function estilhaca(rig, p, dir) {
  const pc = { g, burst: Enemy.prototype.burst }, q = V(), rnd = (a, b) => a + Math.random() * (b - a); rig.root.updateMatrixWorld(true);
  for (const [k, m] of Object.entries(rig.parts)) {
    m.getWorldPosition(q); if (k === 'torso' || /leg/.test(k)) { pc.burst(q.setY(q.y + .3), k === 'torso' ? 60 : 22, .26, dir, 1); continue; }
    const c = m.clone(); m.matrixWorld.decompose(c.position, c.quaternion, c.scale); scene.add(c); const h = k === 'head'; g.falling.push({ m: c, v: V(dir.x * 1.6 + rnd(-1.5, 1.5), h ? 6.2 : rnd(3, 5), dir.z * 1.6 + rnd(-1.5, 1.5)), w: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), r: rnd(3, 8), e: pc, s: 1, b: h ? 26 : 14 });
  }
  // a água do corpo: coluna que estoura para os lados, chuva e uma poça que escorre
  for (let i = 0; i < 420; i++) { const a = Math.random() * 6.283, d = Math.random() * .3, s = rnd(.6, 5.5); g.fx.drops.add(q.set(p.x + Math.cos(a) * d, p.y + rnd(.1, 1.75), p.z + Math.sin(a) * d), V(Math.cos(a) * s + dir.x, rnd(.5, 7.5), Math.sin(a) * s + dir.z), rnd(.022, .085), 2.6); }
  g.fx.bubbles(q.copy(p).setY(p.y + 1), 34, 3.4, .11); g.fx.rings.add(p.x, p.y + .15, p.z, 0, 1, 0, 4.2, .7, 1); g.fx.rings.add(p.x, p.y + .9, p.z, dir.x || .01, 0, dir.z, 2.4, .45); const gr = groundAt(p.x, p.z, p.y + .3); if (gr.water) g.fx.splash(q.copy(p), 60, 6, .1); else { g.fx.fluid.refresh(p.x, p.z, 1.2); if (!g.fx.fluid.add(p.x, p.z, 1.5, .7)) g.fx.puddles.add(p.x, gr.h, p.z, 2.6, 14); } g.world.lawn.stamp(p.x, p.z, 2.4, .5, 0, 0, 8); g.world.flowers.burst(p.x, p.z, 26, 4);
}
function dying(dt) {
  DIE.t += dt; const t = DIE.t, W = P.rig.root, slow = t < .85 ? .22 : .3 + Math.min(.7, (t - .85) * .42), h = dt * slow; DIE.gm.uniforms.flash.value *= Math.exp(-dt * 7);
  if (!DIE.broke) { // tremor crescente e rachaduras que se espalham do peito para o resto
    const s = .012 + t * .03; W.position.set(P.pos.x + (Math.random() - .5) * s, P.pos.y - P.depth + (Math.random() - .5) * s, P.pos.z + (Math.random() - .5) * s); const C = [[.08, 0, 1, .3, .3], [.26, .2, 1.5, .2, .34], [.42, -.4, 1, .15, .4], [.56, .15, .3, .15, .5], [.68, 0, 1.1, -.3, 1.1]]; const c = C[DIE.crack];
    if (c && t > c[0]) { DIE.crack++; addCrack(DIE.gm, V(c[1], c[2], c[3]), c[4]); g.audio.crack(); g.fx.splash(dO.set(P.pos.x + c[1] * .5, P.pos.y + c[2], P.pos.z), 7, 2.4, .035, DIE.dir); P.cam.shake = .35 + DIE.crack * .06; } if (t > .85) shatter();
  }
  if (DIE.gun) { const G = DIE.gun; if (!G.rest) { G.v.y -= 22 * h; G.m.position.addScaledVector(G.v, h); G.m.rotateOnWorldAxis(G.w, G.r * h); const y = groundAt(G.m.position.x, G.m.position.z, G.m.position.y + .3).h + .1; if (G.m.position.y < y) { G.m.position.y = y; if (Math.abs(G.v.y) < 1.6) G.rest = true; else { G.v.y *= -.38; G.v.x *= .55; G.v.z *= .55; G.r *= .5; g.audio.clack(0, 1300); } } } }
  // câmera: aproxima no tremor, abre e gira devagar em volta da poça
  const e = DIE.broke ? 1 - Math.exp(-(t - .85) * 1.3) : 0, k = 1 - Math.exp(-5 * dt), a = DIE.a + t * .13 + e * .35, r = DIE.broke ? 3.1 + e * 1.9 : Math.max(2.6, DIE.d - t * 1.1); dC.copy(DIE.at).setY(DIE.at.y + 1.15 - e * .55); dD.set(Math.sin(a), .16 + e * .34, Math.cos(a)).normalize(); const L = castWorld(dC, dD, r, .2, .1); dO.copy(dC).addScaledVector(dD, Math.max(.9, L)); camera.position.lerp(dO, k); DIE.look.lerp(dC, 1 - Math.exp(-9 * dt)); P.cam.shake = Math.max(0, P.cam.shake - dt * 1.6); const s = P.cam.shake ** 2 * .1; camera.position.x += (Math.random() - .5) * s; camera.position.y += (Math.random() - .5) * s; camera.lookAt(DIE.look); camera.fov += (52 - camera.fov) * k; camera.updateProjectionMatrix();
  for (const o of [...g.enemies]) if (!o.dead) o.update(h); g.enemies = g.enemies.filter(o => !o.dead); updateFalling(g, h); if (duelo.on) duelo.update(dt); updateShots(duelo.on ? dt : h); /* o duelo segue em tempo real */ g.marks.update(h); g.entradas.update(h); g.palco.update(h, g);  g.fx.update(h, P.pos); flash.intensity *= Math.exp(-dt * 7); g.world.update(h, P.pos, camera.position);
  if (duelo.on) { if (duelo.morto <= 0 && duelo.etapa === 'jogo') duelo.nasce(); } else if (t > 3.9 || (t > 1.3 && (press.Space || press.Enter || press.click))) over();
}
function pause() { if (!noMapa() || duelo.etapa === 'fim') return; if (duelo.on) { duelo.menu = true; g.audio.jet(false); aimT = mouse.l = mouse.r = false; $('hud').hidden = true; ui.show(duelo.treino ? 'solo' : 'duelo', duelo.so ? NOMES[duelo.regras.mp] : MODOS[duelo.regras.eq], duelo.so ? null : tabela()); document.exitPointerLock?.(); return; } segura = null; g.audio.jet(false); g.audio.surf(0); g.state = 'pause'; aimT = mouse.l = mouse.r = false; $('hud').hidden = true; ui.show('pause', 'Paused', [['Wave', g.wave], ['Score', num(g.score)]]); document.exitPointerLock?.(); }
function over() { g.state = 'over'; $('ups').hidden = false; ui.flash(); aimT = mouse.l = mouse.r = false; const old = +localStorage.best || 0, best = Math.max(g.score, old); localStorage.best = best; $('hud').hidden = true; ui.show('over', 'Game Over', [['Wave', g.wave], ['Score', num(g.score)], [g.score > old ? 'New best!' : 'Best', num(best)]]); document.exitPointerLock?.(); }
// ajustes de Settings: o que cada um muda no jogo. Mexer num volume toca uma amostra do canal
const canais = Object.fromEntries(Object.keys(g.audio.vol).map(k => [k === 'geral' ? 'vol' : 'vol-' + k, k])); let amostraT; const COR_RET = ['#fff', '#5fe6ff', '#c3f53c', '#ffe14a', '#ff7ad0'];
function aplica(id, v, mexeu) {
  op[id] = v; if (canais[id]) { const k = canais[id]; g.audio.volume(k, v); if (mexeu) { clearTimeout(amostraT); amostraT = setTimeout(() => g.audio.amostra(k), 90); } }
  else if (id === 'sens') sens = v; else if (id === 'cmove') P.cam.motion = v; else if (id === 'treme') P.cam.treme = v; else if (id === 'mblur') blurK = v; else if (id === 'campo') P.cam.campo = v; else if (id === 'modomira') aimT = false; else if (id === 'visao') { P.ombro = !!v; modoHud(true); } else if (id === 'mapa') $('hud').classList.toggle('semmapa', !v);
  else if (id === 'corret') $('cross').style.setProperty('--cor', COR_RET[v]); else if (id === 'fps') $('quadros').hidden = !v; else if (id === 'cheia') window.aplicativo?.cheia?.(!!v); else if (id === 'grafico') grafico(v); else if (id === 'resol') { const q = [null, .6, .8, Math.max(1, Math.min(devicePixelRatio, 1.5))][v]; if (scale !== (q || escala0)) { scale = q || escala0; resize = true; } }
}
// troca o nível gráfico na hora. No automático, a resolução sobe até onde o nível deixa; escolhida à mão, vale a escolha
/* A resolução que cada mapa aguentou neste PC, por nível gráfico e tamanho de janela: a partida já começa nela, em vez de engasgar até descobrir de novo.
   Na primeira vez, uma placa integrada entra no mapa grande um pouco abaixo do máximo */
const ft = []; let good = 0, boas = {}; try { boas = JSON.parse(localStorage.escalas) || {}; } catch { /* nada guardado */ } const chaveE = () => [g.world.mapa?.nome || 'Garden', GRAFICOS.indexOf(Q), innerWidth, innerHeight].join();
function escalaDoMapa() { if (op.resol) return; const b = +boas[chaveE()]; scale = clamp(b || escala0 * (igpu && g.world.mapa?.grande ? .8 : 1), PISO(), escala0); cap = b && b < escala0 ? scale * 1.03 : 9; good = 0; ft.length = 0; resize = true; }
const guardaEscala = () => { boas[chaveE()] = +scale.toFixed(3); localStorage.escalas = JSON.stringify(boas); };
let cap = 9; const PISO = () => Math.min(.6, escala0 * .7);
function grafico(v) {
  Q = GRAFICOS[v]; escala0 = Math.min(cheia0, Q.res); cap = 9; escalaDoMapa(); bloom.enabled = Q.brilho; aa.enabled = Q.aa; g.world.qualidade(Q); g.fx.drops.parte = Q.gotas; renderer.shadowMap.needsUpdate = true;
}
AJUSTES.video.find(a => a.id === 'grafico').v = igpu ? 1 : 2; /* placa integrada começa no médio */ ui.ajustes = new Ajustes(ui, aplica, () => armas.length && armHud());
ui.show('menu');
// ---------- duelo 1 contra 1 ----------
// quem está na frente vem primeiro; no empate de kills, quem morreu menos
const corDe = j => paletaDe(j.cor).txt, linha = j => ({ nome: j.nome, k: j.k, d: j.d, ping: j === duelo.eu || j.bot ? '' : j.ping, cor: corDe(j) }), nomeTime = t => CORES[TIMES[t]].nome + ' team';
// os times, do que está na frente ao que está atrás
const times = () => [...TIMES.keys()].map(t => ({ t, nome: nomeTime(t), k: duelo.soma(t), d: duelo.doTime(t).reduce((n, j) => n + j.d, 0), cor: CORES[TIMES[t]].txt, eu: duelo.eu.time === t })).sort((a, b) => b.k - a.k || a.t - b.t);
const tabela = () => duelo.regras.eq ? times().flatMap(t => [{ ...t, ping: '', time: 1 }, ...duelo.ordem.filter(j => j.time === t.t).map(linha)]) : duelo.ordem.map(linha);
const salaUI = () => ui.sala({ lider: duelo.lider, regras: { ...duelo.regras, ...duelo.bots }, treino: duelo.treino, prontos: duelo.prontos, aceito: duelo.eu.aceito, gente: [...duelo.gente.values()].sort((a, b) => a.id - b.id).map(j => ({ id: j.id, nome: j.nome, cor: corDe(j), eu: j === duelo.eu, lider: j.id === 0, bot: !!j.bot, aceito: j.aceito })), cheios: duelo.cheios }), relogio = s => { s = Math.ceil(s); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
let tabT = 0;
// o placar durante o jogo: os três melhores e, se você não estiver entre eles, a sua linha embaixo
function melhores() {
  const pega = (id, nome, k, n, eu, cor) => ({ id, nome, k, n, eu, cor }); let R; if (duelo.regras.eq) R = times().map((t, i, T) => pega(t.t, t.nome, t.k, 1 + T.filter(o => o.k > t.k).length, t.eu, t.cor)); else { const L = duelo.ordem, i = L.indexOf(duelo.eu), M = L.slice(0, 3); if (i > 2) M.push(duelo.eu); R = M.map(j => pega(j.id, j.nome, j.k, 1 + L.filter(o => o.k > j.k).length, j === duelo.eu, corDe(j))); }
  const s = JSON.stringify(R); if (cache.placar === s) return; cache.placar = s;
  $('placar').replaceChildren(...R.map(j => { const d = document.createElement('div'); d.className = j.eu ? 'eu' : ''; d.style.setProperty('--c', j.cor); d.append(...[['em', j.n], ['span', j.nome], ['b', j.k]].map(([t, x]) => Object.assign(document.createElement(t), { textContent: x }))); return d; }));
}
function noFeed(...L) { const d = document.createElement('div'); d.append(...L); $('feed').prepend(d); while ($('feed').childElementCount > 5) $('feed').lastChild.remove(); setTimeout(() => d.remove(), 6000); }
const nomeDe = j => { const s = document.createElement('span'); s.textContent = j.nome; s.style.color = corDe(j); return s; };
function feito(quem, k, morto) { // lista de kills: quem, com qual arma, em quem
  const img = Object.assign(new Image(), { src: armas[k] || fotosEquip()[Object.keys(LETAIS)[k - WEAPONS.length]] || '', alt: '' }), semNome = quem?.rival?.perk('anonimo') && Object.assign(document.createElement('span'), { textContent: '???' }); if (quem === duelo.eu && morto.rival) quebrou(morto.rival.pos, true); if (quem) noFeed(semNome || nomeDe(quem), img, nomeDe(morto)); else noFeed(nomeDe(morto), ' drowned');
}
// o que a partida mostra por cima do jogo: contagem, tempo de renascer, lista de kills e a tabela do Tab
function painel(dt = 0) {
  const E = duelo.etapa, vivo = duelo.on && E !== 'sala' && !duelo.menu && (g.state === 'play' || g.state === 'dying'), volta = vivo && g.state === 'dying' && E === 'jogo', n = !vivo ? 0 : E === 'conta' ? duelo.relogio : volta ? duelo.morto : 0, c = Math.ceil(n); $('duelohud').hidden = !vivo; if (!vivo && E !== 'jogo') $('feed').replaceChildren();
  $('conta').hidden = n <= 0; if (n > 0) { set('contaq', 't', E === 'conta' ? `${duelo.regras.eq ? nomeTime(duelo.eu.time) + ' · ' : ''}First to ${duelo.regras.k}` : duelo.algoz ? `Splashed by ${duelo.algoz}` : 'You drowned'); set('contat', 't', E === 'conta' ? 'Match starts in' : 'Respawning in'); set('contan', '--p', (n - c + 1) * 100 + '%'); if (cache.conta !== c) { set('contan', 't', c + ''); if (E === 'conta') g.audio.tick(); } } cache.conta = c;
  const tab = vivo && keys.Tab && E !== 'conta'; $('tab').hidden = !tab; if ((tabT -= dt) < 0 || (tab && !cache.tab)) { tabT = .5; if (tab) ui.tabela($('tab'), tabela()); else if (duelo.menu && ui.kind === 'duelo') ui.tabela($('results'), tabela()); } cache.tab = tab;
  if (vivo) { set('tempo', 't', duelo.limite ? relogio(E === 'conta' ? duelo.limite * 60 : duelo.resta) : '∞'); const f = E === 'jogo' && duelo.limite > 0 && duelo.resta <= 30; if (cache.acaba !== f) { cache.acaba = f; $('tempo').className = f ? 'pod fim' : 'pod'; } const s = Math.ceil(duelo.resta); if (f && s <= 10 && cache.seg !== s) g.audio.tick(); cache.seg = s; }
}
// o mapa volta ao começo sem levar os rivais junto; as cruzes verdes ficam de fora, porque cada PC as sortearia num lugar
function limpaMapa() { g.enemies = g.enemies.filter(e => e.type !== 'rival'); reset(); for (const o of cures.l) o.on = false; }
function naSala() { trocaMapa(0); limpaMapa(); $('hud').classList.remove('duelo'); $('hud').hidden = true; g.audio.quiet(); aimT = false; g.state = 'menu'; ui.flash(); }
const titulo = () => { const { n, empate } = duelo.lugarFinal; return empate ? 'Draw' : n === 1 ? 'Victory!' : duelo.regras.eq || duelo.gente.size === 2 ? 'Defeat' : `${n}${['', '', 'nd', 'rd'][n] || 'th'} place`; };
const duelo = new Duelo(g, {
  bolha: pelicula, dispara: b => { if (g.shots.length < NS) { g.shots.push(b); tiros.fired(b); } }, granada: (R, m, vet) => gran.ouve(R, m, vet), aparou: (R, n, p, d) => aparou(R, n, p, d), estourou: (R, p) => { g.shots = g.shots.filter(b => !(b.fog && b.de === R)); boom(p, true); }, abateu: p => { const b = g.shots.filter(b => b.fog && !b.foe).sort((a, c) => a.p.distanceTo(p) - c.p.distanceTo(p))[0]; if (b) { gran.faisca(b.p); g.shots.splice(g.shots.indexOf(b), 1); } }, foi: R => gran.larga(R), morre: d => die(d), refaz: () => mend(), aviso: t => say(t),
  estilhaca: (R, d) => { const gm = (DIE.rm ||= {})[R.j.cor] ||= crackMaterial(R.cor.vidro, 7); for (const m of Object.values(R.rig.parts)) m.material = gm; R.linha.mostra(0, 0); estilhaca(R.rig, R.pos, d); for (const m of Object.values(R.rig.parts)) m.material = R.gel; R.rig.root.visible = false; duelo.som(R.pos, u => u.shatter(), 120); },
  feriu: (n, d, oculto) => { const foco = P.perk('foco'); hurtA = foco ? .4 : 1; P.cam.shake = Math.max(P.cam.shake, Math.min(.8, .2 + n / 50) * (foco ? .2 : 1)); if (!oculto) golpes.add(d, n); if (performance.now() - feriuT > 110) { feriuT = performance.now(); g.audio.hurt(); } },
  renasce: (x, y, z, yaw) => { undie(); if (espera) equipou(); P.reset(); meusPerks(); cego = 0; P.pos.set(x, y, z); P.yaw = yaw; P.cam.y = y; P.cam.real = undefined; P.cam.sc = 0; P.rig.root.visible = true; drunk = 100; flash.intensity = hurtA = 0; golpes.clear(); g.state = 'play'; for (const k in press) delete press[k]; $('hud').hidden = duelo.menu; $('ups').hidden = false; if (duelo.etapa === 'jogo' && !document.pointerLockElement && !free && document.hasFocus()) pause(); },
  vesteEu: () => vesteEu(),
  ligou: () => { naSala(); g.audio.chime(); }, mudou: () => salaUI(), fase: f => { if (!duelo.on || !duelo.chegou || f === 'travou') ui.fase(f); }, // com gente na sala, só interessa saber que alguém não conseguiu entrar
  pegou: i => { const o = cures.l[i]; if (o) { o.on = false; o.volta = VOLTA; } },
  prepara: () => { trocaMapa(duelo.regras.mp); duelo.armaBots(); compila(); limpaMapa(); if (emArena()) for (const o of cures.l) o.on = true; $('hud').classList.add('duelo'); $('feed').replaceChildren(); for (const k in keys) keys[k] = false; aimT = mouse.l = mouse.r = false; g.audio.start(); g.audio.quiet(); free = true; ui.flash(); ui.hide(); (document.hasFocus() ? prende() : Promise.resolve()).then(() => { if (!document.hasFocus()) free = true; }); }, // quem está em outra janela entra na partida e prende o mouse com um clique
  valendo: () => { say('Splash!'); g.audio.chime(); }, matou: feito, acabou: () => { g.audio.jet(false); mouse.l = mouse.r = false; if (!P.dead) say(titulo()); g.audio.chime(duelo.lugarFinal.n === 1 ? [523, 659, 784, 1047, 1318] : [523, 440, 349]); },
  resultado: () => { duelo.menu = true; g.state = 'over'; menuT = 0; $('hud').hidden = true; g.audio.quiet(); ui.flash(); ui.show('fim', titulo(), tabela()); document.exitPointerLock?.(); },
  saiu: j => { if (duelo.etapa === 'sala') return; noFeed(nomeDe(j), ' left'); if (duelo.lider && !duelo.chegou) { document.exitPointerLock?.(); duelo.etapa = 'sala'; duelo.menu = false; naSala(); duelo.poeBots(); salaUI(); ui.avisa(`${j.nome} left the match. The room is still open`, true); } },
  voltou: () => { naSala(); salaUI(); },
  caiu: m => {
    const L = duelo.gente.get(0)?.nome; if (m === 'left') m = L ? `${L} closed the room` : 'The room was closed'; if (duelo.on) { document.exitPointerLock?.(); lobby(); ui.duelo(true); } else ui.passo('entrasala'); ui.avisa(m);
  },
}); let feriuT = 0; ui.nome(); duelo.visual = visual; vesteEu(); equipou(); P.reset(); try { duelo.regras = limpaRegras(JSON.parse(localStorage.regras)); } catch { /* fica o padrão */ } try { duelo.bots = limpaBots(JSON.parse(localStorage.bots)); } catch { /* sem bots */ } duelo.enevoado = (p, q) => gran.tapa(p, q);
// o que os bots jogam, e a granada rival de que eles fogem
duelo.lancou = (bot, t, p, v) => { gran.joga(t, p, v, bot.R, undefined, bot); duelo.som(bot.R.pos, u => u.jump(2)); bot.R.rig.kick = Math.max(bot.R.rig.kick, 1.2); };
duelo.perigo = (j, p) => gran.l.find(o => o.F.dano && !o.F.dura && (o.de ? o.de.j : duelo.eu) !== j && !duelo.aliados(o.de ? o.de.j : duelo.eu, j) && o.p.distanceTo(p) < 7)?.p;
// o nome aparece sobre o rival mais perto da mira, se não houver nada na frente
const plV = V(), plD = V(), NOME = [20, 28]; let plA = 0, plR = null; // metros: até onde o nome aparece inteiro; onde ele some
function placa() {
  let m = null, mn = .38, q = 0; for (const R of duelo.rivais) {
    if (R.dead || P.dead || R.aliado) continue; /* o nome dos aliados aparece sempre, em perksHud */ plV.copy(R.pos).setY(R.pos.y + 1.6).project(camera); const d = Math.hypot(plV.x * camera.aspect, plV.y); if (plV.z >= 1 || d >= mn) continue; plD.copy(R.pos).setY(R.pos.y + 1.2).sub(camera.position); const L = plD.length();
    const z = duelo.nitido(R); if (L < NOME[1] * z && castWorld(camera.position, plD.divideScalar(L), L, 0, .5) >= L - .6 && !gran.tapa(camera.position, plV.copy(R.pos).setY(R.pos.y + 1.2))) { m = R; mn = d; q = 1 - THREE.MathUtils.smoothstep(L, NOME[0] * z, NOME[1] * z); }
  }
  if (m && m !== plR && plA < .05) { plR = m; set('placa', 'color', m.cor.claro); } plA += ((m && m === plR ? q : 0) - plA) * .25; set('placa', 'opacity', plA < .02 ? '0' : plA.toFixed(2));
  if (plA >= .02 && plR?.j) { plV.copy(plR.pos).setY(plR.pos.y + 2.25).project(camera); set('placa', 't', plR.j.nome); set('placa', 'transform', `translate(${((plV.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - plV.y * .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`); }
}

const scope = new Scope(scene), visor = new Visor(scene); let aimed = '';
// retícula: a abertura mostra a dispersão real do tiro naquele zoom (menos nas de calibre 12 e na Fizz, cujo desenho é reduzido por `ret` para não cobrir o personagem)
const ret = { x: 0, v: 0 }; // mola: abre no tiro, fecha passando um pouco do ponto e assenta
function aim(I, dt) {
  { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { ret.v += (-ret.x * 260 - ret.v * 17) * h; ret.x += ret.v * h; } ret.x = clamp(ret.x, -5, 46); }
  const w = P.w, el = $('cross'), sc = scope.g.visible, rm = visor.g.visible && w.reticula, /* nas miras a retícula está desenhada no vidro e sobe com ele: nunca há mira no olho sem retícula */ key = P.arm + (sc ? 's' : rm || ''); if (aimed !== key) { aimed = key; for (const k of ['rxt', 'rdt']) delete cache[k]; el.innerHTML = sc ? RETICLES.luneta : RETICLES[rm || w.forma]; el.className = sc ? 'sc' : ''; $('hud').classList.toggle('scoped', sc); }
  const px = (w.ret || 1) * (w.esp[1] + (w.esp[0] - w.esp[1]) * (P.cam.mira || 0)) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2; set('cross', '--g', px.toFixed(1) + 'px'); set('cross', '--s', (px / 20).toFixed(3)); set('cross', '--k', ret.x.toFixed(1) + 'px'); set('cross', '--q', (ret.x / 20).toFixed(3)); set('cross', 'opacity', !P.rig.root.visible && P.cam.sc > .05 && !sc && !visor.g.visible ? '0' : '1'); { const [x, y] = sc ? scope.falta.map(v => v / SCOPE_T) : [0, 0]; set('cross', 'transform', x + y > .001 ? `translate(${(x * innerHeight / 2).toFixed(1)}px,${(y * innerHeight / 2).toFixed(1)}px)` : 'none'); }
  if (sc) { const L = w.luneta[Math.min(P.zoomLv || 0, w.luneta.length - 1)], o = V(0, 0, -1).applyQuaternion(camera.quaternion), d = castWorld(camera.position, o, 220, 0, .5); set('rx', 't', L.x + '×'); set('rd', 't', d >= 220 ? '--- m' : Math.round(d) + ' m'); scope.lens.material.uniforms.tipo.value = w.divisa || 0; }
  if (w.rj && !sc) el.dataset.b = P.burst || 0;
}
// aviso de ganho: a barra acende e o valor sobe ao lado
function gain(bar, text) { const b = $(bar).parentElement, e = $('ganho'); b.classList.remove('brilha'); void b.offsetWidth; b.classList.add('brilha'); e.textContent = text; e.className = ''; void e.offsetWidth; e.className = 'sobe ' + bar; }
prepara([...Object.values(TYPES).map(t => t.scale), 1.3, 3.2], P.pos); const curesJardim = new Pickups(scene); let cures = curesJardim; let drunk = 100, sipT = 0, sips = 0;
function refill(dt) {
  const up = (P.water - drunk) / dt; drunk = P.water; sipT -= dt; $('wt').parentElement.classList.toggle('bebe', up > 25);
  if (up > 45) { if (sipT < 0) { sipT = .115; sips++; g.audio.gulp(P.water / 100); } } else if (P.water >= 100 && sips > 2) { sips = 0; g.audio.full(); gain('wt', 'Water full'); } else if (sipT < -.6) sips = 0;
  if (emArena()) for (const o of cures.l) if (!o.on && (o.volta -= dt) <= 0) o.on = true;
  const o = cures.update(dt, P.pos, P.dead ? 100 : P.hp / P.k.vida * 100); if (o) { if (emArena()) { o.volta = VOLTA; duelo.conta1({ t: 'cu', i: cures.l.indexOf(o) }); } const h = Math.min(CURA, P.k.vida - P.hp); P.hp += h; g.audio.heal(); gain('hp', `+${Math.ceil(h)} health`); const p = V(o.x, o.y + 1.05, o.z); g.fx.bubbles(p, 22, 4); g.fx.rings.add(o.x, o.y + .3, o.z, 0, 1, 0, 2.2, .5, 1); }
}
let menuT = 0;
// lobby: o personagem na praça central, de frente; a câmera respira, segue o ponteiro de leve e abre espaço para o painel
const lobT = V(), PI = Math.PI, LOB = { vira: 1, dist: 5.3, x: 0, z: 12, yaw: 3.62, pitch: -.1, side: 0, px: 0, py: 0, mx: .12, my: .02 }; addEventListener('pointermove', e => { LOB.mx = e.clientX / innerWidth - .5; LOB.my = e.clientY / innerHeight - .5; });
// na sala: todos lado a lado, na ordem de chegada, e a câmera recua o bastante para caber todo mundo acima do painel
function fila(dt) {
  const L = [...duelo.gente.values()].sort((a, b) => a.id - b.id), q = 1 - Math.exp(-7 * dt); L.forEach((j, i) => { const x = (i - (L.length - 1) / 2) * 1.35; j.lx = j.lx === undefined ? x : j.lx + (x - j.lx) * q; j.lz = 12 - j.lx * j.lx * .05; });
  const d = Math.max(7.4, (L.length * 1.35 + .9) / (.6886 * camera.aspect)); LOB.d = LOB.d ? LOB.d + (d - LOB.d) * q : d; LOB.x = duelo.eu.lx; LOB.z = duelo.eu.lz;
}
function fila2(dt) { LOB.dist = 5.3;
  const y = P.pos.y, h = LOB.d * .6886, a = LOB.px * .06, s = Math.sin(a) * LOB.d, c = Math.cos(a) * LOB.d, alvo = y + 1.2 - h * .12; camera.position.set(s, alvo + .55 - LOB.py * .25, 12 + c); if (camera.fov !== 38) { camera.fov = 38; camera.updateProjectionMatrix(); } camera.lookAt(0, alvo, 12); camera.updateMatrixWorld(); duelo.posa(dt, y, camera.position);
  for (const j of duelo.gente.values()) { const e = ui.tags.get(j.id); if (!e || j.lx === undefined) continue; plV.set(j.lx, y + (j.visual.cabeca ? 2.27 : 2.02), j.lz).project(camera); e.style.transform = `translate(${((plV.x * .5 + .5) * innerWidth).toFixed(1)}px,${Math.max((.5 - plV.y * .5) * innerHeight, innerHeight * .2).toFixed(1)}px) translate(-50%,-100%)`; /* sem subir nos botões do topo */ }
}
function lobbyView(dt) {
  const prova = !$('visual').hidden || !$('loadout').hidden, naFila = duelo.on && ui.kind === 'sala' && !prova; if (prova) for (const R of duelo.rivais) R.rig.root.visible = R.bolha.visible = false; if (naFila) fila(dt); else { LOB.x = 0; LOB.z = 12; LOB.d = 0; }
  const k = 1 - Math.exp(-4 * dt), set = !$('settings').hidden; LOB.px += (LOB.mx - LOB.px) * k; LOB.py += (LOB.my - LOB.py) * k; LOB.side += ((prova ? $('loadout').hidden ? 1.12 : 1.42 : set ? .62 : ui.kind === 'sala' ? .3 : -.62) - LOB.side) * (menuT < .1 ? 1 : k);
  P.pos.set(LOB.x, 5.25, LOB.z); P.vel.set(0, 0, 0);
  // a arma aponta para onde o mouse está: o alvo é um ponto do raio do ponteiro, um pouco à frente do personagem; desconta que ela fica no ombro direito
  lobT.set(LOB.mx * 2, -LOB.my * 2, .5).unproject(camera).sub(camera.position).normalize(); lobT.multiplyScalar(2.7 / Math.max(.3, -lobT.z)).add(camera.position).sub(P.pos); lobT.y -= 1.14; const D = Math.hypot(lobT.x, lobT.z), L = Math.sqrt(Math.max(.2, D * D - .16)), yw = Math.atan2(-lobT.x, -lobT.z) + Math.atan(.4 / L), q = 1 - Math.exp(-9 * dt);
  LOB.yaw += Math.atan2(Math.sin(yw - LOB.yaw), Math.cos(yw - LOB.yaw)) * q; LOB.pitch += (clamp(Math.atan2(lobT.y, L), -.7, .8) - LOB.pitch) * q; if (prova) { LOB.vira += ((ui.costas ? 0 : 1) - LOB.vira) * (1 - Math.exp(-6 * dt)); LOB.yaw = .42 + LOB.vira * (PI + .1) + Math.sin(menuT * .7) * .16; LOB.pitch = 0; } else LOB.vira = 1; P.yaw = LOB.yaw; P.pitch = LOB.pitch; P.rig.update(dt, { pos: P.pos, vel: P.vel, yaw: LOB.yaw, pitch: LOB.pitch, grounded: true, ready: !prova }); updateGun(P.rig.gun, dt, 82, P.rig.lean, 0); cures.update(dt, P.pos, 100); if (naFila) return fila2(dt);
  const a = .1 + Math.sin(menuT * .22) * .05 + LOB.px * .1, d = LOB.dist += ((prova ? 4.5 : 5.3) - LOB.dist) * k, c = Math.cos(a), s = Math.sin(a), o = LOB.side * Math.min(1, camera.aspect / 1.6); camera.position.set(P.pos.x + s * d + c * o, P.pos.y + 1.12 + Math.sin(menuT * .31) * .05 - LOB.py * .25, P.pos.z + c * d - s * o); camera.lookAt(P.pos.x + c * o, P.pos.y + .98, P.pos.z - s * o); if (camera.fov !== 38) { camera.fov = 38; camera.updateProjectionMatrix(); }
}
const jetDir = V(), jetDir2 = V(); let jetD = 0, jet = false; // gatilho da Squirt apertado neste quadro
const olhar = V(), andaBonde = dt => bonde.update(dt, duelo.on && g.world.mapa?.grande ? [...duelo.gente.values()].map(j => duelo.corpo(j)).filter(c => !c.morto).map(c => c.pos) : []);
function step(dt, over = null) {
  if (g.state !== 'pause') andaBonde(dt); { const o = camera.getWorldDirection(olhar), h = Math.tan(camera.fov * Math.PI / 360); visao.x = o.x; visao.y = o.y; visao.z = o.z; visao.cos = Math.cos(Math.min(3.1, Math.atan(h * Math.hypot(1, camera.aspect)) + .3)); }
  g.versus = duelo.on; rays.uniforms.neon.value = g.state === 'menu' ? 0 : g.neon || 0;
  if (duelo.on) { duelo.tempo(); painel(dt); } ui.gamepad(); g.audio.vigia(); g.audio.jet(jet && g.state === 'play'); if (g.state !== 'play') g.audio.surf(0); jet = false;
  if (g.state === 'play') { const I = { ...input(dt), ...over }; if (duelo.on && duelo.etapa !== 'jogo') { I.fire = I.bomb = I.tatico = I.ads = false; if (duelo.etapa === 'conta') { I.x = I.y = 0; I.jump = I.jumpHeld = I.dash = I.slide = false; } } if (P.w.corpo) I.ads = false; if (I.visao) { ui.ajustes.muda('visao', P.ombro ? 0 : 1); g.audio.swap(); } if (I.ads) { const w = P.w, z = w.luneta ? Math.max(.16, camera.fov / 50) : Math.min(1, w.zoom / 48); I.mx *= z; I.my *= z; } duelo.pronto = I.ads || I.fire; P.update(dt, I); P.camera(dt, camera, I); g.world.zf = Math.min(4, 72 / camera.fov); scope.update(dt, camera, P.w.luneta ? P.cam.olho : 0, I.mx * 50 / camera.fov, I.my * 50 / camera.fov, P.rig.kick, P.cam.motion ?? 1, P.cam.bt * .5, rays.uniforms, P); visor.update(dt, camera, P.cam.olho, P, scope, P.cam.bt * .5, P.cam.motion ?? 1); aim(I, dt); shoot(dt, I); if (duelo.on) duelo.update(dt, jet ? jetDir : null); for (const e of [...g.enemies]) if (!e.dead) e.update(dt * lerdo() * (e.type === 'rival' ? 1 : gran.ritmo(e, dt))); g.enemies = g.enemies.filter(e => !e.dead); updateFalling(g, dt); updateShots(dt); g.marks.update(dt * lerdo()); g.entradas.update(dt * lerdo()); g.palco.update(dt * lerdo(), g); g.neon += (g.neonAlvo - g.neon) * (1 - Math.exp(-2.2 * dt)); refill(dt); bolha.update(dt); apanha(dt); escolha.update(dt); treadLawn(dt); wade(dt); waves(dt); g.fx.update(dt, P.pos); flash.intensity *= Math.exp(-dt * 22); g.world.update(dt, P.pos, camera.position); g.audio.music('jogo'); hud(dt); }
  else if (g.state === 'dying') dying(dt);
  else if (g.state !== 'pause') { menuT += dt; if (g.state === 'menu') { lobbyView(dt); ui.logo.update(dt); g.audio.music('menu'); } else { const a = menuT * .06 + .9; camera.position.set(Math.sin(a) * 40, 15 + Math.sin(menuT * .1) * 3, Math.cos(a) * 40); camera.lookAt(0, 10, 0); if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); } } g.fx.update(dt, P.pos); updateFalling(g, dt); g.world.update(dt, P.pos, camera.position); }
}
// trocar o tamanho apaga o canvas: só pode acontecer antes de desenhar, senão pisca um quadro vazio
const bonde = new Bondinho(scene, pelicula); let canil = aquece(scene), aquario = aqueceMar(scene), hotel = aqueceJohn(scene); let nQ = 0, tQ = 0, last = performance.now(), warm = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (resize) { resize = false; size(); } step(clamp(raw, .001, .05)); if (g.state !== 'pause' || g.drawn !== 'pause' || import.meta.env.DEV) { scene.updateMatrixWorld(); /* uma vez por quadro, e não a cada um dos desenhos dele (sombra, espelho, reflexo e tela) */ if (!g.warm) { tiros.warm(); tiros2.warm(); for (const t of tiros3) t.warm(); liveReflect(12); } else if (tick % Q.cubo === 1) liveReflect(); mixReflect(); if (!g.warm) { armHud(); requestAnimationFrame(() => ui.flash()); } g.warm = true; mirrors(); sunOnScreen(); motionBlur(raw); renderer.shadowMap.needsUpdate = tick % Q.sombra[1] === 1 || !g.drawn; composer.render(); canil?.(); aquario?.(); hotel?.(); canil = aquario = hotel = null; g.palco.pronto?.(); } g.drawn = g.state;
  // resolução adaptativa para manter a fluidez
// ignora os segundos de carregamento e um ou dois engasgos soltos. Mais que isso é a placa de vídeo sem dar conta: ela acumula quadros e para de vez em quando, e esses quadros longos entram na média.
// Quanto mais longe dos 60, maior o passo; o piso é o de PISO()
if (op.fps && (nQ++, now - tQ > 500)) { $('quadros').textContent = Math.round(nQ * 1000 / (now - tQ)) + ' FPS'; nQ = 0; tQ = now; }
if (!op.resol && raw < .25 && (g.state === 'play' || g.state === 'menu')) { ft.push(raw); if (ft.length >= 90) { const longos = ft.filter(x => x > .045).length, f = 88 / ft.sort((a, b) => a - b).slice(0, 88).reduce((q, x) => q + x, 0); ft.length = 0; cap += .004; if (warm++ < 2) return; if ((f < 55 || longos > 1) && scale > PISO()) { cap = scale * .97; scale = Math.max(PISO(), scale * clamp(Math.sqrt(f / 60), .78, .94)); good = 0; resize = true; guardaEscala(); } else { if (f > 57 && ++good >= 5 && scale * 1.06 <= Math.min(escala0, cap)) { scale *= 1.06; good = 0; resize = true; guardaEscala(); } } } }
}
size(); requestAnimationFrame(frame);
if (import.meta.env.DEV) window.__g = { press, mapaV, armHud, visto: () => scope.g.visible || visor.g.visible ? 1 : 0, get Q() { return Q; }, set Q(v) { Q = v; }, grafico, rays, aa, bloom, mirrors, liveReflect, mixReflect, renderer, trocaMapa, mundo: { pads, cabos, rel, solidAt, groundAt, heightAt }, colisores: () => colliders, get cures() { return cures; }, ARENAS, gran, chefeDa, get LD() { return LD; }, set LD(v) { LD = limpaTudo(v); guardaLD(); }, marca, notasCom, arma, peca, PECAS, pecasDe, limpaPecas,  refl: { fotos, vista, get k() { return mixK; } }, ui, LOB, drops, escolha, Diretor, TYPES, Cao, Chefe, Golfinho, John, dir, duelo, colliders, makeGun, updateGun, WEAPONS, scene, g, P, step, camera, composer, renderer, Enemy, play, THREE, keys, mouse, boom };
