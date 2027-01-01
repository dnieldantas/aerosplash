import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { barkTex, frondTex, grassTex, leafTex, panelTex } from './tex.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- util ----------
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const ss = THREE.MathUtils.smoothstep;
export const WORLD_R = 190;

// ---------- terreno e colisão ----------
const ISLETS = [
  { x: 125, z: 20, r: 32, h: 5 }, { x: -115, z: 60, r: 36, h: 6 },
  { x: -50, z: -130, r: 38, h: 7 }, { x: 70, z: -115, r: 26, h: 4 }, { x: 55, z: 128, r: 30, h: 5 },
];
/* O mundo pode ser trocado: relevo é a função de altura do mapa em uso (null: o jardim), e lim.r é até onde se anda. Os mapas do Versus estão em arena.js. */
let relevo = null; export const lim = { r: WORLD_R }, emArena = () => !!relevo;
export function ilhotas(x, z) { let y = -7; for (const i of ISLETS) { const d = Math.hypot(x - i.x, z - i.z); if (d < i.r) y = Math.max(y, -7 + (i.h + 7) * (1 - ss(d, i.r * 0.4, i.r))); } return y; }
export function heightAt(x, z) {
  if (relevo) return relevo(x, z);
  const r = Math.hypot(x, z);
  const hills = 2 * Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06) + 1.5 * Math.sin((x + z) * 0.045)
    + 9 * Math.exp(-((x + 42) ** 2 + (z + 30) ** 2) / 380) + 6 * Math.exp(-((x - 38) ** 2 + (z - 40) ** 2) / 300);
  let y = -7 + (12 + hills * ss(r, 17, 34)) * (1 - ss(r, 60, 94));
  return Math.max(y, ilhotas(x, z));
}
export const chao = (x, z) => !relevo && x * x + z * z < 231 ? 5.26 : Math.max(.02, heightAt(x, z)); // a praça e o relevo; o que está em cima não conta
export const colliders = [];
/* Obstáculos por casa de 6 m: cada conta de colisão olha só os poucos que estão por perto, e não o mapa inteiro. Cada um entra com folga de 3 m, mais que o alcance de qualquer conta daqui.
   Quem entra em colliders é notado sozinho; quem esvazia a lista chama refazGrade */
const CASA = 6, FOLGA = 3, NINGUEM = [], grade = new Map(); let naGrade = 0; export const refazGrade = () => { grade.clear(); naGrade = 0; };
export function perto(x, z) {
  if (naGrade !== colliders.length) { if (naGrade > colliders.length) refazGrade(); for (; naGrade < colliders.length; naGrade++) { const c = colliders[naGrade], r = c.r + FOLGA, a = Math.floor((c.x + r) / CASA), b = Math.floor((c.z + r) / CASA); for (let i = Math.floor((c.x - r) / CASA); i <= a; i++) for (let j = Math.floor((c.z - r) / CASA); j <= b; j++) { const k = i * 4096 + j, L = grade.get(k); L ? L.push(c) : grade.set(k, [c]); } } }
  return grade.get(Math.floor(x / CASA) * 4096 + Math.floor(z / CASA)) || NINGUEM;
}
const cyl = (x, z, r, y0, y1) => colliders.push({ x, z, r, y0, y1 });
const sph = (x, y, z, r) => colliders.push({ s: 1, x, y, z, r });
// caixa de cantos redondos: c.q = [meia largura e meia profundidade do miolo, cos, sen], c.t = raio dos cantos
// parede: c.w = pontos da linha de centro, c.t = meia espessura; rel() dá o vetor até o ponto mais próximo
const _o = { dx: 0, dz: 0, end: false, k: 0 };
export function rel(c, x, z) {
  _o.dx = x - c.x; _o.dz = z - c.z; _o.end = false; if (!c.w && !c.q) return _o; if (Math.abs(_o.dx) > c.r + 3 || Math.abs(_o.dz) > c.r + 3) { _o.end = true; return _o; }
  if (c.q) { const [hx, hz, co, si] = c.q, u = _o.dx * co + _o.dz * si, v = _o.dz * co - _o.dx * si, a = u - Math.max(-hx, Math.min(hx, u)), b = v - Math.max(-hz, Math.min(hz, v)); _o.dx = a * co - b * si; _o.dz = a * si + b * co; _o.k = 0; return _o; }
  const w = c.w; let b = 1e9; for (let i = 0; i < w.length - 1; i++) { const p = w[i], q = w[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], u = ((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez), t = u < 0 ? 0 : u > 1 ? 1 : u, dx = x - p[0] - ex * t, dz = z - p[1] - ez * t, d = dx * dx + dz * dz; if (d < b) { b = d; _o.dx = dx; _o.dz = dz; _o.end = (i === 0 && u < 0) || (i === w.length - 2 && u > 1); _o.k = -c.k[i] * Math.sign(ex * dz - ez * dx); } }
  return _o;
}
// raio do cilindro na altura y (torres afinam em direção ao topo)
export const radAt = (c, y) => c.w || c.q ? c.t : c.tp ? c.r * (1 - c.tp * THREE.MathUtils.clamp((y - c.y0) / (c.y1 - c.y0), 0, 1)) : c.r;
// parede curva mais próxima para correr: torres, tanques, cúpulas e esferas
export function wallAt(p, reach, only = null) {
  let best = null; const y = p.y + 1;
  for (const c of only ? [only] : perto(p.x, p.z)) {
    if (c.off || c.r < 1.1) continue; let r;
    if (c.s) { const dy = THREE.MathUtils.clamp(c.y, p.y + .4, p.y + 1.5) - c.y; if (Math.abs(dy) > c.r * 0.65) continue; r = Math.sqrt((c.r + .4) ** 2 - dy * dy) - .4; }
    else { if (c.y1 - c.y0 < 3.5 || y < c.y0 || y > c.y1 - 0.1) continue; r = radAt(c, y); }
    const o = rel(c, p.x, p.z), dx = o.dx, dz = o.dz, d = Math.hypot(dx, dz) || 1e-4, gap = d - r; if (c.w || c.q) { if (o.end) continue; r = Math.abs(o.k) < .01 ? 1e4 : 1 / o.k; }
    if (gap < reach && gap > -1 && (!best || gap < best.gap)) best = { c, r, gap, nx: dx / d, nz: dz / d };
  }
  return best;
}
export const visao = { x: 0, y: 0, z: -1, cos: -1 }; // para onde a câmera olha e o cosseno da metade do ângulo que ela vê: copas distantes fora disso não são desenhadas
export const pads = [], cabos = []; // bolhas de pulo e linhas do bondinho (ver baia.js)
// tanques de vidro quebráveis: x, z, raio, altura, y de busca do chão
export const TANKS = [[9, 8, 1.3, 4], [-9, 8, 1.3, 4], [9, -8, 1.3, 4], [-9, -8, 1.3, 4], [24, -6, 1.8, 5.5], [-22, 8, 1.8, 5.5], [4, -32, 2.2, 6],
  [18, 32, 1.6, 4.5], [-14, 40, 2, 6], [46, 8, 1.8, 5], [-48, 16, 1.7, 5], [30, -46, 2, 6], [-20, -52, 1.7, 5], [118, 30, 2, 6], [-112, 48, 2, 6], [-40, -122, 2, 6], [6, 50, 1.4, 4, 60], [-7, -3, 1.4, 4, 60]];

export function groundAt(x, z, y, step = 0.55, lista = perto(x, z)) { // lista: só os obstáculos por perto, para quem mede muitos pontos de uma vez
  let h = heightAt(x, z), water = false;
  if (h < 0) { h = 0; water = true; }
  for (const c of lista) {
    if (c.off || c.s || c.y1 > y + step || c.y1 <= h) continue;
    const o = rel(c, x, z); if (Math.hypot(o.dx, o.dz) < radAt(c, c.y1) + 0.15) { h = c.y1; water = false; }
  }
  return { h, water };
}
export function solidAt(x, y, z, m = 0) {
  if (y < heightAt(x, z) + m || y < 0) return true;
  for (const c of perto(x, z)) {
    if (c.off) continue;
    const o = rel(c, x, z), dx = o.dx, dz = o.dz;
    if (c.s) { const dy = y - c.y; if (dx * dx + dy * dy + dz * dz < (c.r + m) ** 2) return true; }
    else if (y > c.y0 - m && y < c.y1 + m && dx * dx + dz * dz < (radAt(c, y) + m) ** 2) return true;
  }
  return false;
}
// distância livre ao longo de um raio
export function castWorld(o, d, max, m = 0, step = 0.4) {
  for (let t = step; t < max; t += step) if (solidAt(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, m)) return t - step / 2;
  return max;
}
// empurra cápsula para fora; devolve true se apoiada numa esfera
export const contactN = new THREE.Vector3(0, 1, 0);
export function resolve(p, v, rad, height) {
  let grounded = false;
  for (const c of perto(p.x, p.z)) {
    if (c.off) continue;
    const o = rel(c, p.x, p.z), dx = o.dx, dz = o.dz;
    if (c.s) {
      const cy = THREE.MathUtils.clamp(c.y, p.y + rad, p.y + height - rad);
      const dy = cy - c.y, d = Math.hypot(dx, dy, dz) || 1e-4, pen = c.r + rad - d;
      if (pen <= 0) continue;
      const nx = dx / d, ny = dy / d, nz = dz / d, vn = v.x * nx + v.y * ny + v.z * nz;
      p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
      if (vn < 0) { v.x -= nx * vn; v.y -= ny * vn; v.z -= nz * vn; }
      if (ny > 0.6) { grounded = true; contactN.set(nx, ny, nz); }
    } else {
      const cr = radAt(c, p.y + height / 2), d = Math.hypot(dx, dz) || 1e-4, pen = cr + rad - d;
      if (pen <= 0 || p.y >= c.y1 - 0.5 || p.y + height <= c.y0) continue;
      if (v.y > 0 && p.y + height - c.y0 < 0.7 && d < cr) { p.y = c.y0 - height; v.y = 0; continue; }
      const nx = dx / d, nz = dz / d, vn = v.x * nx + v.z * nz;
      p.x += nx * pen; p.z += nz * pen;
      if (vn < 0) { v.x -= nx * vn; v.z -= nz * vn; }
    }
  }
  return grounded;
}

// ---------- materiais ----------
export const uTime = { value: 0 };
export const liveEnv = { value: null }; // cubo com o cenário ao vivo em volta do jogador
export const SUN = new THREE.Vector3(0.56, 0.47, -0.68).normalize();
// superfície com vida: variação de cor, escorridos e poeira sutil conforme a posição no mundo
export function weather(m, k = 1) {
  m.onBeforeCompile = s => { s.uniforms.nt = nt;
    s.vertexShader = 'varying vec3 vWe;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 we=vec4(position,1.);
      #ifdef USE_INSTANCING
        we=instanceMatrix*we;
      #endif
      vWe=(modelMatrix*we).xyz;`);
    s.fragmentShader = `varying vec3 vWe; ${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float wa=fbm(vWe.xz*.9+vWe.y*.6),wb=noise(vec2((vWe.x+vWe.z)*7.,vWe.y*.7)); diffuseColor.rgb*=1.-${(0.34 * k).toFixed(2)}*smoothstep(.35,.8,wa)-${(0.2 * k).toFixed(2)}*smoothstep(.55,.95,wb);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(wa-.45)*.35,.04,1.);`); };
  return m;
}
export const metal = (color = 0xdde5ea, rough = 0.24) => weather(new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough }), 0.5);
export const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, ...o });
export const glass = (color = 0xbfeeff, opacity = 0.28) => new THREE.MeshPhysicalMaterial({
  color, transparent: true, opacity, roughness: 0.03, metalness: 0.1, envMapIntensity: 1.6, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); // uma passada: em duas, o three refaz o programa do material a cada vidro, a cada quadro

export const SKYCOL = `vec3 skyCol(vec3 d){float h=max(d.y,0.);vec3 c=mix(vec3(.62,.9,.98),vec3(.13,.55,.93),smoothstep(0.,.35,h));c=mix(c,vec3(.02,.2,.68),smoothstep(.25,1.,h));return c;}`;

export const bubbleMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { sun: { value: SUN }, liveEnv },
  vertexShader: `attribute vec4 aTint; varying vec3 vN,vV; varying vec4 vT;
  void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(position,1.); vN=normalize(mat3(m)*normal); vV=normalize(cameraPosition-w.xyz); vT=aTint; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 vN,vV; varying vec4 vT; uniform vec3 sun; uniform samplerCube liveEnv; ${SKYCOL}
  void main(){ vec3 n=normalize(vN);
   if(vT.a>.7&&vT.a<.8){ // gota de água: refrata o céu invertido, borda escura e brilho nítido
     float nv=max(dot(n,vV),0.),e=.03+.97*pow(1.-nv,3.); vec3 c=textureLod(liveEnv,refract(-vV,n,.75),1.).rgb*vec3(.74,.94,1.); c=mix(c,textureLod(liveEnv,reflect(-vV,n),.5).rgb*1.2,e);
     float s=pow(max(dot(reflect(-sun,n),vV),0.),60.)*4.; gl_FragColor=vec4(c+s,clamp(.45+.5*e+s,0.,1.)); return; }
   float f=pow(1.-max(dot(n,vV),0.),2.2);
   vec3 ir=.5+.5*cos(6.283*(f*1.3+n.y*.35+vec3(0.,.33,.67)));
   float s=pow(max(dot(reflect(-sun,n),vV),0.),60.); float s2=pow(max(dot(reflect(normalize(vec3(-.5,-.7,.3)),n),vV),0.),25.);
   vec3 c=mix(vT.rgb,mix(vec3(1.),ir,.35),f*.75)+s*2.+s2*.5;
   gl_FragColor=vec4(c,clamp(vT.a*(.25+f)+s+s2*.5,0.,1.)); }`,
});

// bolha azul dos pula-pulas: película fina que refrata o cenário, com borda iridescente e tremor próprio
const padMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { sun: { value: SUN }, liveEnv, uTime, wob: { value: 0 }, lit: { value: 0 } },
  vertexShader: `varying vec3 vN,vV; varying float vY; uniform float uTime,wob;
  void main(){ vec3 p=position; float a=atan(p.z,p.x),k=(.012+wob*.09)*(1.-p.y*.5); p+=normal*k*(sin(a*3.+uTime*5.)*sin(p.y*4.+uTime*3.4)+.6*sin(a*2.-uTime*3.7+p.y*6.)); vY=position.y;
   vec4 w=modelMatrix*vec4(p,1.); vN=normalize(mat3(modelMatrix)*(normal+vec3(cos(a*3.+uTime*5.),sin(uTime*3.4+p.y*4.),sin(a*2.-uTime*3.7))*k*1.6)); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 vN,vV; varying float vY; uniform vec3 sun; uniform float lit; uniform samplerCube liveEnv;
  void main(){ vec3 n=normalize(vN),v=normalize(vV); float nv=clamp(dot(n,v),0.,1.),f=pow(1.-nv,2.4);
   vec3 rf=textureLod(liveEnv,reflect(-v,n),.5).rgb,ir=.5+.5*cos(6.283*(f*1.2+vY*.5+vec3(.0,.3,.62)));
   float low=pow(1.-clamp(vY,0.,1.),2.5),s=pow(max(dot(reflect(-sun,n),v),0.),220.)*5.,s2=pow(max(dot(reflect(normalize(vec3(-.4,-.8,.35)),n),v),0.),40.)*.55;
   vec3 c=mix(vec3(.0,.34,.95),vec3(.08,.72,1.),low*.7+f*.4); c=mix(c,rf*vec3(.7,.9,1.1),.12+.42*f); c+=ir*f*.28+vec3(.25,.75,1.)*(low*.3+lit*.45);
   gl_FragColor=vec4(c+s+s2,clamp(.46+f*.46+low*.16+lit*.12+s+s2,0.,.97)); }`,
});

// ruído pré-calculado: uma leitura de textura no lugar de várias contas por pixel
const nd = new Float32Array(65536); for (let i = 0; i < 65536; i++) nd[i] = Math.random();
export const nt = { value: Object.assign(new THREE.DataTexture(nd, 256, 256, THREE.RedFormat, THREE.FloatType), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }) };
export const NOISE = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform sampler2D nt; float noise(vec2 p){vec2 i=floor(p),f=fract(p);return textureLod(nt,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.;a*=.5;}return s;}`;

function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { nt, uTime, sun: { value: SUN } },
    vertexShader: `varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform vec3 sun; ${NOISE} ${SKYCOL}
    void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); float s=max(dot(d,sun),0.);
      if(d.y>.015){ vec2 p=d.xz/(d.y+.18)*1.5+uTime*.006; float n=fbm(p); float cl=smoothstep(.5,.78,n)*smoothstep(.015,.16,d.y);
        vec2 q=p+sun.xz*.12; float sh=noise(q)*.5+noise(q*2.03+17.)*.25+noise(q*4.1+51.)*.19; c=mix(c,mix(vec3(1.),vec3(.7,.86,.97),smoothstep(.45,.85,sh)),cl*.92); }
      float a=atan(d.x,d.z); // faixas de aurora
      for(int i=0;i<3;i++){ float k=float(i); float y=.34+.1*k+.09*sin(a*2.+k*1.7+uTime*.05)+.04*sin(a*5.-uTime*.07+k);
        float b=smoothstep(.09,0.,abs(d.y-y))*smoothstep(-.02,.05,d.y-y+.05); c+=b*.16*mix(vec3(.25,1.,.55),vec3(.3,.9,1.),k*.5)*(.6+.4*sin(a*3.+k)); }
      c+=smoothstep(.99955,.9998,s)*24.*vec3(1.,.93,.78)+pow(s,700.)*2.5*vec3(1.,.9,.7)+pow(s,60.)*.28*vec3(1.,.88,.66)+pow(s,8.)*.07*vec3(1.,.9,.72);
      gl_FragColor=vec4(c,1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 10; // depois do cenário: só pinta o que sobrou
  return m;
}

// profundidade do mar em volta: N pontos num quadrado de S metros
function fundoDoMar(N, S) {
  const data = new Float32Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) data[(j * N + i) * 4] = heightAt((i / (N - 1) - 0.5) * S, (j / (N - 1) - 0.5) * S);
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
}
function makeWater() {
  const S = 440, tex = fundoDoMar(256, S);
  const m = new Reflector(new THREE.CircleGeometry(880, 64), {
    textureWidth: 640, textureHeight: 360, clipBias: 0.02, multisample: 0,
    shader: {
      name: 'Mar',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, sun: { value: SUN.clone() }, hm: { value: null }, nt: { value: null }, rt: { value: null }, rc: { value: new THREE.Vector2(1e5, 1e5) }, lado: { value: S } },
      vertexShader: `uniform mat4 textureMatrix; varying vec3 vP; varying vec4 vR; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vR=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vP; varying vec4 vR; uniform float uTime; uniform vec3 sun; uniform sampler2D hm,tDiffuse,rt; uniform vec2 rc; uniform float lado; ${NOISE} ${SKYCOL}
      float wv(vec2 p){ float w=1.,f=.32,sp=1.1,s=0.,tot=0.,a=0.;
        for(int i=0;i<13;i++){ vec2 d=vec2(sin(a),cos(a)); float x=dot(d,p)*f+uTime*sp; float v=exp(sin(x)-1.); p-=d*v*cos(x)*w*.22; s+=v*w; tot+=w; w*=.8; f*=1.23; sp*=1.09; a+=1232.4; }
        return s/tot; }
      void main(){ vec3 V=cameraPosition-vP; float D=length(V); V/=D; vec2 p=vP.xz; float e=.06; float h=wv(p);
        float k=1.5/(1.+D*.018); vec3 n=normalize(vec3((h-wv(p+vec2(e,0)))*k,e,(h-wv(p+vec2(0,e)))*k));
        { vec2 rd=abs(vP.xz-rc); float rm=smoothstep(13.,9.,max(rd.x,rd.y)); if(rm>0.){ vec2 ru=vP.xz/28.+.5/128.; float re=1./128.; vec2 rg=vec2(texture2D(rt,ru-vec2(re,0)).r-texture2D(rt,ru+vec2(re,0)).r,texture2D(rt,ru-vec2(0,re)).r-texture2D(rt,ru+vec2(0,re)).r); rg*=2.2; rg/=1.+length(rg)*1.6; n=normalize(n+vec3(rg.x,0.,rg.y)*rm); } }
        vec2 uv=p/lado+.5; float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float depth=mix(7.,-texture2D(hm,uv+n.xz*.004).r,inb);
        vec3 body=mix(vec3(.2,.92,.84),vec3(.0,.46,.74),smoothstep(.2,5.5,depth)); body=mix(body,vec3(0.,.22,.52),smoothstep(5.,7.2,depth)*.8);
        body+=vec3(.05,.3,.25)*smoothstep(.35,.75,h)*.6; // luz atravessando a crista
        float ca=1.-abs(noise(p*.8+uTime*.4)-noise(p*.8-uTime*.35+9.))*5.; body+=max(ca,0.)*.22*smoothstep(6.,0.,depth);
        float f=.02+.98*pow(1.-max(dot(n,V),0.),5.); vec3 r=reflect(-V,n); r.y=abs(r.y);
        vec3 pl=texture2D(tDiffuse,vR.xy/vR.w+n.xz*vec2(.09,.14)).rgb;
        vec3 c=mix(body,mix(skyCol(r),pl,.85),clamp(f*1.1+.05,0.,.9)); float gl=max(dot(r,sun),0.); c+=(pow(gl,420.)*9.+pow(gl,60.)*.5)*vec3(1.,.88,.66);
        float foam=smoothstep(.8,0.,depth+sin(uTime*1.3+noise(p*.2)*8.)*.25)*(.35+.65*noise(p*2.2+uTime*.5));
        c=mix(c,vec3(1.),foam*.85); float fog=1.-exp(-D*.0022); c=mix(c,skyCol(vec3(0.,.02,0.)),fog*fog);
        gl_FragColor=vec4(c,mix(clamp(.5+depth*.13+f,0.,.98),1.,smoothstep(60.,140.,D))); }`,
    },
  });
  m.rotation.x = -Math.PI / 2; m.material.transparent = true; m.material.uniforms.uTime = uTime; m.material.uniforms.hm.value = tex; m.material.uniforms.nt = nt; m.material.depthWrite = false; m.renderOrder = -1;
  return m;
}

// faixas de corte: cada passada do cortador deita a grama para um lado e muda o tom
const TURF = `float band(vec2 p){ float b=(p.x*.86+p.y*.5)/5.2; float w=fwidthSafe; return smoothstep(-.05-w,.05+w,sin(b*3.14159)); }
  vec2 turfDir(vec2 p){ return vec2(-.5,.86)*(band(p)*2.-1.); }
  vec3 turf(vec2 p){ float m=fbm(p*.045); return mix(vec3(.82,.88,.8),vec3(1.2,1.14,1.06),band(p))*mix(vec3(.88,.92,.84),vec3(1.12,1.06,1.),smoothstep(.3,.7,m)); }`.replace('fwidthSafe', '.02');
let _gm; const grassMaps = () => _gm ||= grassTex();
function chaoGeo(S, n) {
  const g = new THREE.PlaneGeometry(S, S, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = heightAt(x, z); p.setY(i, y);
  }
  g.computeVertexNormals(); return g;
}
const areia = { value: 0 }; // sobe o começo da grama em relação à areia: as arenas são ilhas mais baixas
function makeTerrain() {
  const g = chaoGeo(400, 260);
  const u = { rocha: { value: 0 }, ao: { value: null }, bend: { value: null }, lc: { value: new THREE.Vector2(1e5, 1e5) } }, G = grassMaps(), mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gm: { value: G.map }, gn: { value: G.normal }, uTime, nt, ao: u.ao, bend: u.bend, lc: u.lc, areia, rocha: u.rocha });
    s.vertexShader = 'varying vec3 vG,vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position; vU=normal;');
    s.fragmentShader = `varying vec3 vG,vU; uniform sampler2D gm,gn,ao,bend; uniform vec2 lc; uniform float uTime,areia,rocha; float gWet,gSand,gRock; vec3 gN; ${NOISE} ${TURF}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=vG.xz; float dist=length(cameraPosition-vG),far=smoothstep(14.,70.,dist);
        // duas amostras giradas e em escalas diferentes, misturadas por ruído: esconde a repetição
        vec2 ua=p*.6,ub=mat2(.76,.65,-.65,.76)*p*.47+.37,uc=mat2(.5,-.866,.866,.5)*p*.11; float mx=smoothstep(.35,.65,noise(p*.33)+(noise(p*1.7)-.5)*.35);
        vec3 ga=mix(texture2D(gm,ua).rgb,texture2D(gm,ub).rgb,mx),gb=texture2D(gm,uc).rgb; vec3 gr=mix(ga,gb*1.05,far*.65);
        gr*=mix(turf(p),vec3(1.,1.01,.94)*(.86+.3*noise(p*.06)),rocha*.72)*vec3(2.1,2.05,1.7); { vec2 ld=abs(p-lc); vec3 tb=texture2D(bend,p/22.+.5/192.).rgb; float tr=smoothstep(.12,.55,tb.b); gr*=1.+(.5*min(length(tb.xy-.502)*2.,1.)*(1.-tr)-.48*tr)*smoothstep(10.8,9.5,max(ld.x,ld.y)); } gr*=1.+.1*smoothstep(.5,.8,noise(p*.09-uTime*vec2(.35,.22)));
        // terra nas encostas, areia na praia, areia molhada na linha d'água
        gSand=gWet=0.; vec3 sand=vec3(0.),nA=vec3(0.,0.,1.); // só calcula a areia onde pode haver areia
        if(vG.y+areia<1.9){ float edgeN=(noise(p*.7)-.5)*.7+(noise(p*3.)-.5)*.25; gSand=1.-smoothstep(.75,1.35,vG.y+areia+edgeN); }
        if(gSand>0.){ float fi=p.x*3.1+noise(p*.5)*7.+p.y*1.3,gro=noise(p*22.); sand=vec3(.86,.73,.5)*(.88+.1*gro+.06*sin(fi)+.1*noise(p*1.3)); nA=vec3(cos(fi)*.16,gro*.1-.05,1.);
          gWet=gSand*(1.-smoothstep(.1,.5,vG.y+sin(uTime*.9+noise(p*.15)*6.)*.13)); sand*=mix(1.,.5,gWet); }
        diffuseColor.rgb=mix(gr,sand,gSand)*texture2D(ao,p/400.+.5).r;
        vec3 na=mix(texture2D(gn,ua).xyz,texture2D(gn,ub).xyz,mx)*2.-1.; gN=mix(vec3(na.x,-na.y,1.),nA,gSand); gN.xy*=(1.-far*.85)*(1.-gWet*.9)*.6;
        gRock=0.; if(rocha>0.){ // mapa grande: granito nas encostas, trilhas de terra, ruas claras e calçadão de ondas
          vec4 pt=texture2D(ao,p/400.+.5); vec3 U=normalize(vU); float fw=max(fwidth(p.x),fwidth(p.y)); gRock=smoothstep(.17,.4,1.-U.y+(noise(p*.3+vG.y*.2)-.5)*.2)*smoothstep(1.5,3.2,vG.y); float a1=noise(vec2(p.x*.5,vG.y*.5))*abs(U.z)+noise(vec2(p.y*.5,vG.y*.5))*abs(U.x),a2=noise(vec2(p.x*2.1,vG.y*2.))*abs(U.z)+noise(vec2(p.y*2.1,vG.y*2.))*abs(U.x);
          vec2 lz=abs(U.xz)/(abs(U.x)+abs(U.z)+1e-4); vec3 ro=mix(vec3(.47,.43,.43),vec3(.78,.71,.64),clamp((fbm(vec2(p.x*.1,vG.y*.07))*lz.y+fbm(vec2(p.y*.1+40.,vG.y*.07))*lz.x)*1.25-.1,0.,1.))*(.86+.2*a1+.12*a2); ro*=1.-.34*smoothstep(.5,.78,noise(vec2(p.x*.42,vG.y*.03))*lz.y+noise(vec2(p.y*.42+9.,vG.y*.03))*lz.x)-.16*smoothstep(.55,.8,noise(vec2(p.x*1.6,vG.y*.08+7.))*lz.y+noise(vec2(p.y*1.6,vG.y*.08+3.))*lz.x);
          ro=mix(ro,diffuseColor.rgb,.75*smoothstep(.62,.74,noise(p*.21+vG.y*.17))*(1.-smoothstep(.45,.7,1.-U.y))); diffuseColor.rgb=mix(diffuseColor.rgb,ro*pt.r,gRock); gN=mix(gN,vec3((a1-.5)*.9+(a2-.5)*.5,(a2-.5)*.9,1.),gRock*(1.-far*.6));
          vec2 pq=smoothstep(.34,.66,pt.gb+(noise(p*5.)-.5)*vec2(.3,0.)); float tr=pq.x*(1.-pq.y),ru=pq.y*(1.-pq.x),ca=pq.x*pq.y,bo=smoothstep(.5,.62,pt.b)*(1.-smoothstep(.8,.95,pt.b))*(1.-pq.x); vec3 te=vec3(.79,.6,.38)*(.84+.22*noise(p*1.4)+.14*noise(p*9.)); diffuseColor.rgb=mix(diffuseColor.rgb,te*pt.r,tr); vec2 lj=abs(fract(p/vec2(1.6,.8)+vec2(step(1.,mod(p.y/.8,2.))*.5,0.))-.5); float ju=smoothstep(.5-.02-fw*.5,.5,lj.x)+smoothstep(.5-.035-fw,.5,lj.y); vec3 rc=mix(vec3(.58,.69,.76),vec3(.9,.95,.97),bo)*(.92+.1*hash(floor(p/vec2(1.6,.8)))*(1.-far)+.05*noise(p*3.))*(1.-.2*min(ju,1.)*(1.-far)*(1.-bo)); diffuseColor.rgb=mix(diffuseColor.rgb,rc*pt.r,ru);
          float on=(p.y+.6*sin(p.x*1.25))/2.6,fo=abs(fract(on)-.5),wa=smoothstep(.25-fw*.5,.25+fw*.5,fo); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.13,.5,.68),vec3(.93,.96,.97),wa)*(.95+.07*noise(p*6.))*pt.r,ca); float du=max(max(tr,ru),ca); gRock=max(gRock*(1.-du),du*.7); gN.xy*=1.-.9*max(ru,ca); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.62,.9,max(gSand,gRock)),.07,gWet);`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float gk=mix(.12,1.,gSand); material.specularColor*=gk; material.specularColorBlended*=gk; material.specularF90*=gk; } // grama não é encerada')
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+(viewMatrix*vec4(gN.x,0.,gN.y,0.)).xyz);`);
  };
  const m = new THREE.Mesh(g, mat); m.userData.u = u; m.receiveShadow = true; m.renderOrder = 5; /* é o material mais caro da tela: entra depois do resto do cenário e só pinta o que sobrou */ return m;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S3 = new THREE.Vector3();
const setI = (mesh, i, x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0)), S3.set(sx, sy, sz)));

const reserved = []; // áreas sem vegetação
const isFree = (x, z, m = 0) => reserved.every(r => Math.hypot(x - r.x, z - r.z) > r.r + m);

/* Gramado de campo: um tapete de lâminas curtas (6 a 10 cm) que acompanha o jogador. É uma malha só, um único
   desenho; as lâminas "reaparecem" do outro lado conforme ele anda e, longe, a textura do chão assume. */
/* Física da grama: um mapa de molas amortecidas (192x192 em 22 m) que anda com o jogador. Cada ponto guarda o quanto
   a grama está tombada, para onde e o quanto foi pisada; as 150 mil lâminas só leem esse mapa. */
class LawnPhysics {
  constructor() { const N = this.N = 192; this.W = 22; this.k = N / this.W; for (const f of ['x', 'z', 'vx', 'vz', 'p']) this[f] = new Float32Array(N * N); this.px = new Uint8Array(N * N * 4).fill(128); this.on = new Uint8Array(N * N); this.list = []; this.tex = new THREE.DataTexture(this.px, N, N); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; for (let i = 0; i < N * N; i++) this.px[i * 4 + 2] = 0; this.tex.needsUpdate = true; this.c = new THREE.Vector2(); }
  // r: raio; press: pisada 0..1; (dx,dz): arrasto; out: empurrão para fora
  stamp(x, z, r, press, dx = 0, dz = 0, out = 0) {
    if (Math.abs(x - this.c.x) > 10.5 + r || Math.abs(z - this.c.y) > 10.5 + r) return; const { N, k } = this, R = Math.min(r * k, 80), cx = x * k, cz = z * k;
    for (let j = Math.ceil(cz - R); j <= cz + R; j++) for (let i = Math.ceil(cx - R); i <= cx + R; i++) {
      const ex = i - cx, ez = j - cz, d = Math.hypot(ex, ez); if (d > R) continue; const w = 1 - (d / R) ** 2, q = ((j % N + N) % N) * N + (i % N + N) % N, u = d > .01 ? out * w / d : 0;
      if (!this.on[q]) { this.on[q] = 1; this.list.push(q); } this.vx[q] += dx * w + ex * u; this.vz[q] += dz * w + ez * u; const pr = press * Math.min(1, w * 1.8); if (pr > this.p[q]) this.p[q] = pr;
    }
  }
  step(dt) {
    if (!this.list.length) return; const { x, z, vx, vz, p, px } = this, h = Math.min(dt, .033), fr = Math.exp(-5.5 * h), rec = Math.exp(-.3 * h); let n = 0;
    for (const q of this.list) { // mola: tomba, passa do ponto, balança e volta; o pisado levanta devagar
      const st = 150 * (1 - p[q] * .75) * h; vx[q] = (vx[q] - x[q] * st) * fr; vz[q] = (vz[q] - z[q] * st) * fr; x[q] = Math.max(-1, Math.min(1, x[q] + vx[q] * h)); z[q] = Math.max(-1, Math.min(1, z[q] + vz[q] * h)); p[q] *= rec; const o = q * 4;
      if (Math.abs(x[q]) + Math.abs(z[q]) + Math.abs(vx[q]) * .1 + Math.abs(vz[q]) * .1 + p[q] < .015) { x[q] = z[q] = vx[q] = vz[q] = p[q] = 0; this.on[q] = 0; px[o] = px[o + 1] = 128; px[o + 2] = 0; }
      else { px[o] = 128 + x[q] * 127; px[o + 1] = 128 + z[q] * 127; px[o + 2] = p[q] * 255; this.list[n++] = q; }
    }
    this.list.length = n; this.tex.needsUpdate = true;
  }
}
// altura do terreno em n × n pontos de um quadrado de S metros; nua(x, z): ali não nasce grama
function alturas(n, S, nua) {
  const d = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i / (n - 1) - .5) * S, z = (j / (n - 1) - .5) * S; d[j * n + i] = nua?.(x, z) ? -9 : heightAt(x, z); }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function makeGrass() {
  const N = 150000, W = 22, pos = new Float32Array(N * 9), off = new Float32Array(N * 9);
  for (let i = 0; i < N; i++) {
    const cx = (Math.random() - .5) * W, cz = (Math.random() - .5) * W, a = Math.random() * 6.283, w = .012 + Math.random() * .009, h = .05 + Math.random() * .05, l = Math.random() * 6.283, ln = .015 + Math.random() * .04, rn = Math.random();
    pos.set([Math.cos(a) * w, 0, Math.sin(a) * w, -Math.cos(a) * w, 0, -Math.sin(a) * w, Math.cos(l) * ln, h, Math.sin(l) * ln], i * 9); for (let k = 0; k < 3; k++) off.set([cx, cz, rn], i * 9 + k * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aO', new THREE.BufferAttribute(off, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N * 9).map((_, i) => i % 3 === 1 ? 127 : 0), 3, true));
  // altura exata do terreno nos mesmos pontos da malha
  const alt = { value: alturas(261, 400) }, he = { value: new THREE.Vector2(400, 261) };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), ctr = { value: new THREE.Vector2() }, phys = new LawnPhysics(); phys.c = ctr.value;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime, nt, ht: alt, he, areia, ctr, bend: { value: phys.tex } });
    s.vertexShader = `attribute vec3 aO; uniform float uTime; uniform vec2 ctr,he; uniform float areia; uniform sampler2D ht,bend; varying vec3 vC; ${NOISE} ${TURF}\n` + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 q=aO.xy+floor((ctr-aO.xy)/${W}.+.5)*${W}.; float gy=texture2D(ht,((q/he.x+.5)*(he.y-1.)+.5)/he.y).r, tip=step(.001,position.y);
      float edgeN=(noise(q*.7)-.5)*.7+(noise(q*3.)-.5)*.25; float sc=smoothstep(.95,1.5,gy+areia+edgeN)*smoothstep(${W / 2}.,${W / 2 - 4}.,distance(q,ctr)); sc*=.8+.4*noise(q*1.3); vec3 bd=texture2D(bend,q/22.+.5/192.).rgb; vec2 bn=(bd.xy-.502)*2.; float gust=smoothstep(.45,.85,noise(q*.16-uTime*vec2(1.1,.7)));
      vec3 transformed=vec3(q.x,gy-.008,q.y)+position*vec3(1.,sc*(1.-.82*bd.z)*(1.-.45*min(dot(bn,bn),1.)),1.)*step(.02,sc); transformed.xz+=tip*sc*(vec2(.05,.032)*gust+vec2(.012,.008)*sin(uTime*3.+q.x*1.6+q.y*1.1+aO.z*2.)+turfDir(q)*.03+bn*.13);
      float tr=smoothstep(.12,.55,bd.z); vC=turf(q)*(1.-.5*tr)*(1.+.75*min(length(bn),1.)*(1.-tr))*(1.+.22*gust*tip)*mix(vec3(.05,.15,.018),mix(vec3(.17,.43,.05),vec3(.27,.54,.08),aO.z),tip);`);
    s.fragmentShader = 'varying vec3 vC;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.layers.set(1); Object.assign(mesh.userData, { ctr: ctr.value, phys, alt, he }); return mesh;
}

function tint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
class Flowers {
  constructor(scene) {
    const parts = [tint(new THREE.CylinderGeometry(0.025, 0.03, 0.7, 5).translate(0, 0.35, 0), 0x4fae1a)];
    for (let i = 0; i < 6; i++) parts.push(tint(new THREE.SphereGeometry(0.15, 8, 6).scale(1, 0.35, 0.62).translate(0.17, 0, 0).rotateY(i * 1.047).translate(0, 0.72, 0), 0xffffff));
    parts.push(tint(new THREE.SphereGeometry(0.1, 8, 6).translate(0, 0.76, 0), 0xffc414));
    this.N = 900; this.i = 0; this.grow = [];
    this.mesh = new THREE.InstancedMesh(mergeGeometries(parts), gloss(0xffffff, { vertexColors: true }), this.N); this.mesh.layers.set(1);
    this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    for (let k = 0; k < 230; k++) { const a = rnd() * 6.28, r = 18 + rnd() * 50; this.add(Math.cos(a) * r, Math.sin(a) * r, 0); }
  }
  add(x, z, delay = 0) {
    const y = heightAt(x, z); if (y < 1.2 || !isFree(x, z)) return;
    const i = this.i++ % this.N; this.mesh.count = Math.max(this.mesh.count, i + 1);
    const cols = [0xffffff, 0xff8fc4, 0xffa53a, 0x7fd4ff, 0xe5a0ff];
    this.mesh.setColorAt(i, new THREE.Color(cols[(rnd() * cols.length) | 0])); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    setI(this.mesh, i, x, y, z, 0.001); this.mesh.instanceMatrix.needsUpdate = true;
    this.grow.push({ i, x, y, z, t: -delay, s: 0.24 + rnd() * 0.2, r: rnd() * 6.28 });
  }
  burst(x, z, n, r) { for (let k = 0; k < n; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r; this.add(x + Math.cos(a) * d, z + Math.sin(a) * d, d * 0.12); } }
  update(dt) {
    if (!this.grow.length) return;
    for (const f of this.grow) { f.t += dt * 1.8; if (f.t <= 0) continue; const k = Math.min(f.t, 1), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; setI(this.mesh, f.i, f.x, f.y, f.z, f.s * e, f.s * e, f.s * e, f.r); }
    this.grow = this.grow.filter(f => f.t < 1); this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildWorld(scene, renderer) {
  const antes = new Set(scene.children), longe = (x, y, z) => Math.hypot(x, z) > 95; // longe: aparece no horizonte de todos os mapas
  const sky = makeSky(), skyScene = new THREE.Scene(); skyScene.add(sky);
  const lower = new THREE.Mesh(new THREE.CircleGeometry(800, 32).rotateX(-Math.PI / 2).translate(0, -20, 0), new THREE.MeshBasicMaterial({ color: 0x4fb4c8 })); skyScene.add(lower);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(skyScene, 0, 1, 2000).texture; scene.environmentIntensity = 0.75;
  scene.add(sky); scene.fog = new THREE.FogExp2(0xb4e8f8, 0.0024);
  const sun = new THREE.DirectionalLight(0xfff0da, 4.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 230 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0x9fcfff, 0x8fb0a0, 0.8));
  const terrain = makeTerrain(), mar = makeWater(); scene.add(terrain, mar);

  const white = weather(gloss(0xfff0f9, { roughness: 0.34, clearcoat: 0.6 }), 0.4), green = weather(gloss(0x6fbf26)), blue = weather(gloss(0x1b93d6)), steel = metal(), gold = metal(0xffc070, 0.2), dark = weather(new THREE.MeshStandardMaterial({ color: 0x4c5a62, roughness: 0.6, metalness: 0.3 })), gl = glass(), glB = glass(0x8fd8ff, 0.2);
  const add = (g, m, x, y, z, shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = shadow; scene.add(o); return o; };
  // peças paradas são fundidas por material no final
  const batch = new Map(), stat = (g, m, x = 0, y = 0, z = 0) => { g = (g.index ? g.toNonIndexed() : g.clone()).translate(x, y, z); const c = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), key = m.uuid + Math.round((c.min.x + c.max.x) / 130) + '_' + Math.round((c.min.z + c.max.z) / 130) + (longe((c.min.x + c.max.x) / 2, c.min.y, (c.min.z + c.max.z) / 2) ? 'L' : ''); if (!batch.has(key)) batch.set(key, [m]); batch.get(key).push(g); };
  const flush = () => { for (const [chave, [m, ...gs]] of batch) { for (const g of gs) for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const trim = m === aqua || m === lime, o = add(mergeGeometries(gs), m, 0, 0, 0, !trim); if (trim) o.layers.set(1); o.userData.longe = chave.endsWith('L'); } batch.clear(); };
  const C = (a, b, h, s = 48) => new THREE.CylinderGeometry(a, b, h, s);
  const torus = (r, t) => new THREE.TorusGeometry(r, t, t > .08 ? 10 : 6, r > 3 ? 56 : 32).rotateX(Math.PI / 2);
  const spin = [];
  const plants = []; // plantas fixas: [x, y, z, escala, tem tronco]
  const T = 360, bark = barkTex(), trunk = new THREE.InstancedMesh(mergeGeometries([C(0.13, 0.3, 2.6, 12).translate(0, 1.2, 0), C(0.05, 0.1, 1.3, 7).rotateZ(-0.8).translate(0.42, 2.1, 0.15), C(0.05, 0.1, 1.2, 7).rotateZ(0.85).translate(-0.4, 2.15, 0.15), C(0.05, 0.1, 1.1, 7).rotateX(-0.8).translate(0, 2.15, -0.42)]), new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normal, roughness: 0.85 }), T);
  const blobs = [[0, 3.05, 0, 1.3], [0.85, 2.6, 0.3, 0.9], [-0.8, 2.7, 0.35, 0.92], [0.05, 2.6, -0.9, 0.9], [0.2, 2.35, 0.7, 0.7]], cards = [];
  { // copa: folhas em cartões, com normal da esfera (luz macia) e sombra interna por vértice
    const pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3();
    for (const [x, y, z, r] of blobs) for (let i = 0, k = Math.round(80 * r); i < k; i++) {
      v.set(rnd() - .5, rnd() - .42, rnd() - .5).normalize(); const rr = r * (0.78 + rnd() * 0.3), w = 0.42 + rnd() * 0.2, cx = x + v.x * rr, cy = y + v.y * rr, cz = z + v.z * rr;
      t.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(v).normalize(); b.crossVectors(v, t).addScaledVector(v, (rnd() - .5) * 1.1).normalize();
      const N = [cx, cy - 2.75, cz], l = Math.hypot(...N) || 1, ao = Math.min(1.15, 0.5 + 0.28 * (cy - 1.7) + 0.2 * (rr / r - 0.78) / 0.3), q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
      for (const [a, c] of q) { pos.push(cx + (t.x * a + b.x * c) * w, cy + (t.y * a + b.y * c) * w, cz + (t.z * a + b.z * c) * w); nor.push(v.x * .5 + N[0] / l * .5, v.y * .5 + N[1] / l * .5, v.z * .5 + N[2] / l * .5); uv.push(a * .5 + .5, c * .5 + .5); col.push(ao, ao, ao * .92); }
    }
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); cards.push(g);
  }
  const loGeo = (() => { // 1 em cada 3 folhas, maiores: para longe e para os reflexos
    const src = cards[0], g = new THREE.BufferGeometry(), nq = src.attributes.position.count / 6; for (const k of ['position', 'normal', 'uv', 'color']) { const a = src.attributes[k], out = []; for (let i = 0; i < nq; i += 3) { const c = [0, 0, 0]; if (k === 'position') for (const v of [0, 2]) for (let d = 0; d < 3; d++) c[d] += a.array[(i * 6 + v) * 3 + d] / 2; for (let v = 0; v < 6; v++) for (let d = 0; d < a.itemSize; d++) { const x = a.array[(i * 6 + v) * a.itemSize + d]; out.push(k === 'position' ? c[d] + (x - c[d]) * 1.65 : x); } } g.setAttribute(k, new THREE.Float32BufferAttribute(out, a.itemSize)); } return g; })();
  const DITHER = '{ float dc=length(vViewPosition); if(dc<5. && fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>smoothstep(2.6,5.,dc)) discard; }';
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.4 });
  leafMat.onBeforeCompile = s => { s.uniforms.uTime = uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ip=vec3(instanceMatrix[3]); transformed+=vec3(sin(uTime*1.3+position.y*2.+ip.x),sin(uTime*2.1+position.x*4.+ip.z)*.5,cos(uTime*1.1+position.x*2.+ip.z))*.035;');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal); nonPerturbedNormal=normal;')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n{ float dc=length(vViewPosition); if(dc<5. && fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>smoothstep(2.6,5.,dc)) discard; }')
      .replace('#include <opaque_fragment>', `vec3 sunV=normalize((viewMatrix*vec4(${SUN.x.toFixed(3)},${SUN.y.toFixed(3)},${SUN.z.toFixed(3)},0.)).xyz); outgoingLight+=diffuseColor.rgb*vec3(1.,1.15,.4)*pow(max(dot(-normalize(vViewPosition),sunV),0.),4.)*1.3; // luz atravessando a folha
      #include <opaque_fragment>`); };
  const leaf = new THREE.InstancedMesh(cards[0], leafMat, T), core = new THREE.InstancedMesh(mergeGeometries(blobs.map(([x, y, z, r]) => new THREE.SphereGeometry(r * 0.74, 7, 5).translate(x, y, z))), new THREE.MeshLambertMaterial({ color: 0x1d4a0c }), T); core.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + DITHER); };

  // praça central
  reserved.push({ x: 0, z: 0, r: 15.6 });
  const mirror = new Reflector(new THREE.CircleGeometry(15, 48), { textureWidth: 640, textureHeight: 360, clipBias: 0.01, multisample: 0 }); mirror.rotation.x = -Math.PI / 2; mirror.position.y = 5.25; mirror.updateMatrixWorld();
  const floorMat = new THREE.MeshPhysicalMaterial({ color: 0xb9d3e0, roughness: 0.32 });
  floorMat.onBeforeCompile = s => {
    s.uniforms.nt = nt; s.uniforms.mt = mirror.material.uniforms.tDiffuse; s.uniforms.mm = mirror.material.uniforms.textureMatrix;
    s.vertexShader = 'uniform mat4 mm; varying vec4 vM; varying vec3 vG;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fw=modelMatrix*vec4(transformed,1.); vG=fw.xyz; vM=mm*vec4(fw.x,-fw.z,0.,1.);');
    s.fragmentShader = `uniform sampler2D mt; varying vec4 vM; varying vec3 vG; ${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float rr=length(vG.xz),an=atan(vG.z,vG.x)/6.28318*floor(6.+rr*1.6-mod(rr*1.6,3.)),fr=fract(rr/1.9),wr=fwidth(rr)/1.9; float g1=smoothstep(.0,.012+wr,min(fr,1.-fr)-.004),af=fract(an),wa=min(fwidth(an),.2); float g2=smoothstep(0.,.02+wa,min(af,1.-af)-.006); float tile=g1*g2;
      float cell=hash(vec2(floor(rr/1.9),floor(an))+3.); diffuseColor.rgb*=mix(.45,.84+.26*cell,tile); diffuseColor.rgb*=.94+.1*fbm(vG.xz*1.7);`)
      .replace('#include <opaque_fragment>', `vec3 Vw=normalize(cameraPosition-vG); if(vG.y>5.2){ float F=.16+.84*pow(1.-max(Vw.y,0.),3.5); vec2 mu=vM.xy/vM.w+(vec2(noise(vG.xz*3.),noise(vG.zx*3.+7.))-.5)*.006; vec2 b=vec2(.0016,.0026);
        vec3 rf=(texture2D(mt,mu).rgb*2.+texture2D(mt,mu+b).rgb+texture2D(mt,mu-b).rgb+texture2D(mt,mu+b*vec2(1,-1)).rgb+texture2D(mt,mu-b*vec2(1,-1)).rgb)/6.; outgoingLight=mix(outgoingLight,rf,clamp(F*mix(.35,1.,tile),0.,.9)); }
      #include <opaque_fragment>`); };
  const plaza = add(C(15, 15.4, 3, 96), floorMat, 0, 3.75, 0); cyl(0, 0, 15, 2, 5.25);
  stat(torus(14.7, 0.1), steel, 0, 5.27, 0); stat(torus(9, 0.035), gold, 0, 5.25, 0);
  // identidade do parque: plástico branco arredondado com faixas ciano e verde-limão
  const aqua = gloss(0x18bfe4, { roughness: .18 }), lime = gloss(0xb2ea34, { roughness: .2 }), soil = weather(new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 1 }), 1.6);
  const stripes = (x, y, z, r, t = .05) => { stat(torus(r, t), aqua, x, y, z); stat(torus(r, t * .6), lime, x, y - t * 2.4, z); };
  stripes(0, 4.98, 0, 15.06, .07);
  const clear = (x, z, m) => TANKS.every(t => Math.hypot(t[0] - x, t[1] - z) > (t[2] || 2) + m) && [-12, 12].every(k => Math.hypot(k - x, z) > 1.7 + m) && Math.hypot(x, z - 12) > 3.2;
  const planter = (x, y, z, r) => { stat(new THREE.TorusGeometry(r, .17, 8, 28).rotateX(Math.PI / 2).scale(1, 1.5, 1), white, x, y + .24, z); stat(C(r + .14, r + .2, .3, 40), white, x, y + .12, z); stripes(x, y + .2, z, r + .19, .03); stat(C(r, r, .1, 32), soil, x, y + .33, z); for (let i = 0; i < 4; i++) plants.push([x + Math.cos(i * 1.9 + x) * r * .45, y + .36, z + Math.sin(i * 1.9 + x) * r * .45, .2 + (i % 3) * .07, 0]); cyl(x, z, r + .15, y - .5, y + .5); };
  for (let i = 0; i < 10; i++) { const a = i * .628 + .3, x = Math.cos(a) * 12.4, z = Math.sin(a) * 12.4; if (clear(x, z, 1.6)) planter(x, 5.25, z, 1); }
  const arch = a => { // portal por onde se entra na praça
    const x = Math.cos(a) * 17.4, z = Math.sin(a) * 17.4, y = heightAt(x, z) - .3, ry = Math.PI / 2 - a, R = 2.9, H = 2.2; reserved.push({ x, z, r: 4.2 });
    const tube = (rad, t, m) => { stat(new THREE.TorusGeometry(rad, t, 14, 48, Math.PI).translate(0, H, 0).rotateY(ry), m, x, y, z); for (const s of [-1, 1]) stat(new THREE.CylinderGeometry(t, t, H, 18).translate(s * rad, H / 2, 0).rotateY(ry), m, x, y, z); };
    tube(R, .42, white); for (const [o, m] of [[.2, aqua], [-.2, lime]]) for (const f of [-1, 1]) { stat(new THREE.TorusGeometry(R + o, .05, 8, 48, Math.PI).translate(0, H, f * .37).rotateY(ry), m, x, y, z); for (const s of [-1, 1]) stat(new THREE.CylinderGeometry(.05, .05, H, 8).translate(s * (R + o), H / 2, f * .37).rotateY(ry), m, x, y, z); }
    stat(new THREE.SphereGeometry(.4, 24, 16), aqua, x, y + H + R + .72, z); for (const s of [-1, 1]) { const lx = x + Math.cos(ry) * s * R, lz = z - Math.sin(ry) * s * R; stat(C(.62, .72, .5, 32), white, lx, y + .35, lz); cyl(lx, lz, .5, y - 1, y + H + 1); }
  };
  arch(.75); arch(3.9);
  // lâminas d'água entre os degraus do chafariz
  const fall = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime, nt }, vertexShader: 'varying vec2 u; varying vec3 vW; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec2 u; varying vec3 vW; uniform float uTime; ${NOISE} void main(){ float a=noise(vec2(u.x*90.,u.y*1.6+uTime*3.2)),b=noise(vec2(u.x*34.+5.,u.y*.8+uTime*2.1)); float k=smoothstep(.35,.85,a*.6+b*.5); gl_FragColor=vec4(mix(vec3(.45,.86,.95),vec3(1.),k),.22+.55*k+.3*smoothstep(.18,.0,u.y)); }` });
  add(new THREE.CylinderGeometry(3.05, 3.38, .56, 72, 1, true), fall, 0, 6.38, 0, false); add(new THREE.CylinderGeometry(3.55, 3.95, .5, 72, 1, true), fall, 0, 5.86, 0, false);
  // chafariz em degraus com espelho d'água
  stat(C(4.05, 4.2, .34, 64), white, 0, 5.42, 0); stat(C(3.5, 3.7, .5, 64), white, 0, 5.84, 0); stat(C(3, 3.2, .55, 64), white, 0, 6.36, 0); stat(torus(3.5, .06), steel, 0, 6.1, 0); stat(torus(3, .06), steel, 0, 6.64, 0); stat(torus(4.05, .05), steel, 0, 5.6, 0); cyl(0, 0, 3.6, 5, 6.65);
  add(new THREE.SphereGeometry(3.6, 48, 32), gl, 0, 9.6, 0, false); sph(0, 9.6, 0, 3.6);
  plants.push([0, 6.6, 0, 1.12, 1]); for (let i = 0; i < 6; i++) plants.push([Math.cos(i * 1.047) * 1.7, 6.75, Math.sin(i * 1.047) * 1.7, .34, 0]);
  const ring = add(new THREE.TorusGeometry(4.6, 0.09, 14, 96), steel, 0, 9.6, 0); ring.rotation.x = 1.2; spin.push([ring, 'z', 0.5]);
  const ring2 = add(new THREE.TorusGeometry(5.1, 0.06, 14, 96), gold, 0, 9.6, 0); ring2.rotation.y = 0.8; spin.push([ring2, 'y', -0.4]);

  // cúpulas geodésicas com jardim dentro
  const beams = [], beam = (a, b) => beams.push([a, b]);
  for (const [x, z, r] of [[34, -22, 6], [-30, 26, 7], [125, 20, 7], [-50, -130, 8]]) {
    const y = heightAt(x, z); reserved.push({ x, z, r: r + 0.6 }); sph(x, y, z, r); add(new THREE.SphereGeometry(r, 48, 24), glB, x, y, z, false);
    stat(torus(r, 0.16), steel, x, y + 0.3, z); stat(C(r + .35, r + .6, 1.6, 64), white, x, y - .55, z);
    const e = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(r * 1.004, 3), 1).attributes.position;
    for (let i = 0; i < e.count; i += 2) if (e.getY(i) > .1 && e.getY(i + 1) > .1) beam(new THREE.Vector3(e.getX(i) + x, e.getY(i) + y, e.getZ(i) + z), new THREE.Vector3(e.getX(i + 1) + x, e.getY(i + 1) + y, e.getZ(i + 1) + z));
    plants.push([x, y + .2, z, r * .2, 1]); for (let i = 0; i < 6; i++) { const a = i * 1.05 + r; plants.push([x + Math.cos(a) * r * .62, y + .3, z + Math.sin(a) * r * .62, .4 + rnd() * .25, 0]); }
  }
  for (const [a, b] of beams) { const L = a.distanceTo(b); stat(new THREE.CylinderGeometry(.035, .035, L, 4, 1, true).applyQuaternion(Q.setFromUnitVectors(P.set(0, 1, 0), S3.subVectors(b, a).normalize())), steel, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
  // torres: fachada de vidro escuro, lajes, montantes, átrio e jardim no topo
  const panels = panelTex();
  for (const [x, z, h, r] of [[-115, 60, 48, 5], [-104, 70, 30, 4], [70, -115, 40, 5], [55, 128, 54, 5.5], [46, 120, 34, 3.8], [135, 32, 36, 4], [-48, -118, 26, 3.6]]) {
    const y = heightAt(x, z) - 1, R = k => r * (1 - 0.3 * k), rt = r * 0.72; colliders.push({ x, z, r, y0: y, y1: y + h, tp: 0.3 }); sph(x, y + h, z, rt); reserved.push({ x, z, r: r + 1.2 });
    const pt = panels.map.clone(), pn = panels.normal.clone(); for (const t of [pt, pn]) t.repeat.set(3, h / 10);
    add(C(r * 0.7, r, h, 64), new THREE.MeshPhysicalMaterial({ map: pt, normalMap: pn, normalScale: new THREE.Vector2(1.3, 1.3), metalness: 0.45, roughness: 0.06, ior: 2.2, clearcoat: 1, clearcoatRoughness: 0.02 }), x, y + h / 2, z);
    for (let f = 2.5; f < h; f += 2.5) stat(C(R(f / h) + (f % 10 ? .1 : .26), R(f / h) + (f % 10 ? .1 : .3), f % 10 ? .1 : .34, 56), f % 10 ? steel : white, x, y + f, z);
    const lean = Math.atan(0.3 * r / h); for (let i = 0; i < 12; i++) stat(new THREE.BoxGeometry(.13, h, .1).rotateZ(lean).translate(R(.5) + .04, h / 2, 0).rotateY(i * Math.PI / 6), steel, x, y, z);
    stat(C(r + .5, r + .9, 1.9, 56), white, x, y + .7, z); stat(torus(r + .5, .06), steel, x, y + 1.66, z); stat(C(rt + .12, rt, .5, 48), white, x, y + h, z); stat(torus(rt, .09), steel, x, y + h + .3, z);
    add(new THREE.SphereGeometry(rt, 40, 20, 0, 6.2832, 0, 1.5708), glB, x, y + h + .25, z, false); for (let i = 0; i < 8; i++) stat(new THREE.TorusGeometry(rt, .045, 6, 20, Math.PI / 2).rotateY(i * Math.PI / 4), steel, x, y + h + .25, z);
    stat(C(.03, .1, h * .16, 8), steel, x, y + h + rt + h * .08, z); stat(new THREE.SphereGeometry(.16, 12, 8), gold, x, y + h + rt + h * .16, z);
    plants.push([x, y + h + .1, z, rt * .19, 1]); for (let i = 0; i < 4; i++) plants.push([x + Math.cos(i * 1.57) * rt * .6, y + h + .25, z + Math.sin(i * 1.57) * rt * .6, rt * .13, 0]);
  }
  // turbinas eólicas: pá com perfil de asa, torção e nacele
  const blade = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 14, 18), q = g.attributes.position, uvx = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { const k = q.getY(i) + .5, x = q.getX(i), z = q.getZ(i), ch = k < .12 ? .16 + k * 2.6 : .47 * (1 - (k - .12) * .93), th = k < .12 ? .16 - k * .4 : .11 * (1 - k * .85), tw = .55 * (1 - k); uvx.set((x > 0 ? x * 1.55 : x * .6) * ch, 0, z * th * (x > 0 ? 1 - x * .75 : 1)).applyAxisAngle(new THREE.Vector3(0, 1, 0), tw); q.setXYZ(i, uvx.x, k * 8.2, uvx.z); } g.computeVertexNormals(); return g; })();
  for (const [x, z] of [[-46, -34], [-55, -8], [42, 44], [118, 6], [-62, -140], [-122, 46], [8, 62]]) {
    const y = heightAt(x, z), h = 17; cyl(x, z, 0.5, y - 1, y + h); stat(C(0.24, 0.52, h, 28), white, x, y + h / 2, z); for (const f of [.02, .36, .68]) stat(torus(.52 - f * .28 + .015, .03), steel, x, y + h * f, z); stat(C(.95, 1.1, .5, 32), dark, x, y + .05, z);
    stat(new THREE.CapsuleGeometry(.44, 1.5, 8, 20).rotateX(Math.PI / 2).scale(1, .95, 1), white, x, y + h + .25, z - .25); stat(C(.02, .02, .7, 6), steel, x, y + h + .95, z - .9);
    const hub = new THREE.Group(); hub.position.set(x, y + h + .25, z + 1.05); hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16).scale(1, 1, 1.35), white));
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(blade, white); b.rotation.z = i * 2.094; b.castShadow = true; hub.add(b); }
    scene.add(hub); spin.push([hub, 'z', 0.8 + rnd() * 0.4]);
  }
  // jardins suspensos: gramado, borda metálica, casco e plantas pendentes
  const GT = grassMaps(), lawn = new THREE.MeshStandardMaterial({ map: GT.map.clone(), normalMap: GT.normal.clone(), roughness: 0.75, color: new THREE.Color(1.35, 1.3, 1.1) }); lawn.map.repeat.set(3, 3); lawn.normalMap.repeat.set(3, 3);
  const hull = new THREE.LatheGeometry([[0, -1.7], [.18, -1.68], [.3, -1.5], [.5, -1.18], [.8, -.72], [.99, -.42], [1.03, -.22], [1.03, -.04], [.985, .02], [.97, -.03]].map(q => new THREE.Vector2(...q)), 56);
  const plat = (x, z, y, r) => {
    cyl(x, z, r, y - 0.9, y); stat(C(r * .975, r * .975, .2, 48), lawn, x, y - .1, z); stat(hull.clone().scale(r, r > 6 ? 2.2 : 1.15, r), white, x, y, z); stat(torus(r * 1.035, .05), steel, x, y - .12, z); stat(torus(r * .82, .04), steel, x, y - .8, z);
    add(new THREE.SphereGeometry(r * .24, 20, 12), glow, x, y - (r > 6 ? 3.6 : 1.9), z, false);
    const m = r > 6 ? 12 : 4; for (let i = 0; i < m; i++) { const a = i / m * 6.283 + x + rnd(); plants.push([x + Math.cos(a) * r * .93, y - .12, z + Math.sin(a) * r * .93, .2 + rnd() * .14, 0]); }
  };
  const glow = gloss(0x9fe8ff, { emissive: 0x38b8ff, emissiveIntensity: .9 });
  for (let i = 0; i < 14; i++) { const a = i * 0.52 + 0.5, r = 25 - i * 0.35; plat(Math.cos(a) * r, Math.sin(a) * r, 9.5 + i * 2.7, 3.1 + (i % 3) * 0.6); }
  plat(0, 0, 50, 11); add(new THREE.SphereGeometry(4, 40, 24), gl, 0, 52, 0, false); sph(0, 52, 0, 4); plants.push([0, 49.9, 0, 1.15, 1]);
  for (const [x, z, y] of [[70, -52, 9], [84, -72, 10], [-78, 18, 9], [-92, 34, 11], [92, 12, 8], [40, 92, 9], [-44, -92, 10]]) plat(x, z, y, 4);
  // pula-pulas: bolhas
  const padGeo = new THREE.SphereGeometry(1, 48, 24, 0, 6.2832, 0, Math.PI / 2);
  for (const [x, z] of [[12, 0], [-12, 0], [0, 26], [-26, -26], [30, 12], [60, -38], [-62, 14], [110, 14], [-42, -112], [48, 108], [-102, 50]]) {
    const y = groundAt(x, z, 20).h; pads.push({ x, z, y, r: 1.7, k: 0, s: 0, sv: 0 }); reserved.push({ x, z, r: 2 });
    stat(C(1.72, 1.95, 0.3), white, x, y + 0.1, z); stat(torus(1.5, .09), steel, x, y + .27, z); stripes(x, y + .16, z, 1.84, .035); stat(C(1.44, 1.44, .06, 48), aqua, x, y + .24, z); const top = add(padGeo, padMaterial(), x, y + 0.25, z, false); top.layers.set(1); top.renderOrder = 3;
    pads.at(-1).mesh = top;
  }
  for (const [x, z, r2, , top] of TANKS) if (!top) reserved.push({ x, z, r: r2 + 0.5 });
  // paredes de corrida: vidro com água, suspensas em pés brancos (dá para passar por baixo). O lugar é sorteado com semente fixa
  {
    let sd = 7331; const rw = () => (sd = sd * 16807 % 2147483647) / 2147483647, walls = [];
    const line = (L, o = 0) => Array.from({ length: 9 }, (_, i) => [(i / 8 - .5) * L, o]), arc = (R, A) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20 - .5) * A; return [Math.sin(a) * R, Math.cos(a) * R - R * .85]; }), ess = (L, h) => Array.from({ length: 25 }, (_, i) => [(i / 24 - .5) * L, Math.sin(i / 24 * 6.283) * h]);
    const kinds = [[line(17, -2.7), line(17, 2.7)], [arc(12, 1.7)], [ess(24, 2.6)], [line(14, -2.7), line(14, 2.7).map(([x, z]) => [x + 9, z])]], glassW = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, sun: { value: SUN }, liveEnv, nt },
      vertexShader: 'varying vec2 u; varying vec3 vN,vW; void main(){ u=uv; vN=normal; vW=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; varying vec3 vN,vW; uniform vec3 sun; uniform float uTime; uniform samplerCube liveEnv; ${NOISE}
      void main(){ vec3 v=normalize(cameraPosition-vW),n=normalize(vN); float a=noise(u*vec2(2.2,1.3)+vec2(uTime*.25,-uTime*.6)),b=noise(u*vec2(3.1,2.)+vec2(-uTime*.3,-uTime*.35)+9.); n=normalize(n+vec3(a-.5,(b-.5)*.8,b-.5)*.16);
       float nv=clamp(dot(n,v),0.,1.),f=.05+.95*pow(1.-nv,3.),ca=pow(1.-abs(a-b),9.); vec3 c=mix(vec3(.0,.42,.86),vec3(.25,.88,.98),clamp(u.y/4.6,0.,1.)); c+=vec3(.5,.95,1.)*ca*.22; c=mix(c,textureLod(liveEnv,reflect(-v,n),1.).rgb,f*.8);
       vec2 q=vec2(u.x*1.6,u.y*1.1-uTime*.55),id=floor(q); float h=hash(id),r=.05+.13*fract(h*7.); vec2 e=fract(q)-.5-vec2(sin(uTime*1.7+h*30.)*.12,0.); e.x/=1.45; float d=length(e)/r,bu=h>.72?smoothstep(1.,.8,d)*(.25+.75*smoothstep(.45,.95,d)):0.; c+=bu*vec3(.6,.85,.9);
       float s=pow(max(dot(reflect(-sun,n),v),0.),160.)*3.; gl_FragColor=vec4(c+s,clamp(.42+f*.4+ca*.1+bu*.35+s,0.,.95)); }` });
    const build = pts => {
      const n = pts.length, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const hs = pts.map(p => heightAt(...p)), y0 = Math.max(...hs) + 2.4, y1 = y0 + 4.9, cx = pts.reduce((s, p) => s + p[0], 0) / n, cz = pts.reduce((s, p) => s + p[1], 0) / n;
      const nor = pts.map((_, i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }), ang = i => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]), seg = i => { const a = Math.max(0, i - 1), b = Math.min(n - 2, i + 1); let d = ang(b) - ang(a); d = Math.atan2(Math.sin(d), Math.cos(d)); return d / ((len[b] + len[b + 1] - len[a] - len[a + 1]) / 2); };
      colliders.push({ w: pts, k: pts.slice(1).map((_, i) => seg(i)), t: .3, x: cx, z: cz, r: Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cz))) + .4, y0, y1 });
      const tube = (o, y, r, m) => stat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p, i) => new THREE.Vector3(p[0] + nor[i][0] * o, y, p[1] + nor[i][1] * o))), n * 2, r, 12), m);
      tube(0, y0, .33, white); tube(0, y1 - .3, .3, white); for (const s of [-1, 1]) { tube(s * .31, y0 + .1, .05, aqua); tube(s * .33, y0 - .04, .035, lime); tube(s * .29, y1 - .3, .045, aqua); }
      const pos = [], no = [], uv = [], ix = []; for (const s of [-1, 1]) { const b0 = pos.length / 3; pts.forEach((p, i) => { for (const y of [y0 + .15, y1 - .4]) { pos.push(p[0] + nor[i][0] * s * .2, y, p[1] + nor[i][1] * s * .2); no.push(nor[i][0] * s, 0, nor[i][1] * s); uv.push(len[i], y - y0); } if (i) { const a = b0 + i * 2 - 2; s > 0 ? ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); add(g, glassW, 0, 0, 0, false).layers.set(1);
      for (const i of [0, n >> 1, n - 1]) { const [x, z] = pts[i], h = hs[i], end = i !== n >> 1; stat(C(.2, .26, y0 - h + .3, 20), white, x, (y0 + h - .3) / 2, z); stat(C(.5, .66, .34, 32), white, x, h + .1, z); stat(torus(.57, .04), aqua, x, h + .2, z); cyl(x, z, .3, h - 1, y0); if (end) { stat(C(.3, .33, y1 - y0 - .3, 20), white, x, (y0 + y1 - .3) / 2, z); for (const [y, r] of [[y0, .37], [y1 - .3, .36]]) stat(new THREE.SphereGeometry(r, 20, 14), white, x, y, z); } else stat(C(.07, .07, y1 - y0 - .3, 10), steel, x, (y0 + y1 - .3) / 2, z); }
      pts.forEach(p => reserved.push({ x: p[0], z: p[1], r: 1.1 }));
    };
    const fits = P => { let lo = 1e9, hi = -1e9; for (const [x, z] of P) { const h = heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < 1 || hi - lo > 1.7 || !isFree(x, z, 1.5) || walls.some(w => Math.hypot(w[0] - x, w[1] - z) < 7.5)) return false; } return colliders.every(c => { const b = c.s ? c.y - c.r : c.y0, t = c.s ? c.y + c.r : c.y1; if (b > hi + 10.5 || t < hi + .3) return true; return P.every(([x, z]) => { const o = rel(c, x, z); return Math.hypot(o.dx, o.dz) > (c.w ? c.t : c.r) + 2; }); }); };
    for (let i = 0, t = 0; i < 12 && t < 6000; t++) { const a = rw() * 6.283, d = 20 + rw() * 42, r = i % 2 ? rw() * 6.283 : a + 1.57 + (rw() - .5) * .6, ca = Math.cos(r), sa = Math.sin(r), K = kinds[t % 4 === i % 4 ? i % 4 : (t >> 2) % 4].map(l => l.map(([x, z]) => [Math.cos(a) * d + x * ca - z * sa, Math.sin(a) * d + x * sa + z * ca])); if (!K.every(fits)) continue; K.forEach(build); K.forEach(l => walls.push(...l)); i++; }
  }
  // árvores
  let n = 0; const lc = [0xffffff, 0xf2ffc0, 0xc4f0c0, 0xfff6a8];
  for (let t = 0; t < 900 && n < 70; t++) {
    let x, z; if (n < 45) { const a = rnd() * 6.28, r = 20 + rnd() * 54; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    else { const i = ISLETS[n % 5], a = rnd() * 6.28, r = rnd() * i.r * 0.6; x = i.x + Math.cos(a) * r; z = i.z + Math.sin(a) * r; }
    const y = heightAt(x, z); if (y < 1.6 || !isFree(x, z, 1.5)) continue;
    const s = 0.9 + rnd() * 0.9; setI(trunk, n, x, y - 0.1, z, s); { const ry = rnd() * 6.28; setI(leaf, n, x, y - 0.1, z, s, s, s, ry); setI(core, n, x, y - 0.1, z, s, s, s, ry); } leaf.setColorAt(n, new THREE.Color(lc[n % 4]));
    cyl(x, z, 0.28 * s, y - 1, y + 2 * s); reserved.push({ x, z, r: 0.4 }); n++;
  }
  // praia: guarda-sóis e espreguiçadeiras
  { const shade = [0xf6fbfc, 0x22b8dc].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .55, side: THREE.DoubleSide })); let nu = 0;
    for (let t = 0; t < 3000 && nu < 16; t++) { const a = rnd() * 6.283, d = 60 + rnd() * 24, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (y < .7 || y > 1.5 || !isFree(x, z, 2.4)) continue; nu++; reserved.push({ x, z, r: 2.2 }); cyl(x, z, .12, y - 1, y + 2.5);
      stat(C(.035, .035, 2.9, 10), white, x, y + 1.3, z); stat(new THREE.SphereGeometry(.07, 12, 8), aqua, x, y + 2.8, z); for (let i = 0; i < 8; i++) stat(new THREE.CylinderGeometry(.04, 1.55, .55, 4, 2, true, i * Math.PI / 4, Math.PI / 4), shade[i % 2], x, y + 2.48, z);
      const ry = Math.atan2(-x, -z) + Math.PI; for (const s of [-1, 1]) { const px = x + Math.cos(ry) * s * .95, pz = z - Math.sin(ry) * s * .95, py = heightAt(px, pz); const part = (g, m) => stat(g.rotateY(ry), m, px, py, pz); part(new THREE.CapsuleGeometry(.3, 1, 6, 16).rotateX(Math.PI / 2).scale(1, .25, 1).translate(0, .34, .3), aqua); part(new THREE.CapsuleGeometry(.3, .5, 6, 16).rotateX(Math.PI / 2).scale(1, .25, 1).rotateX(.75).translate(0, .6, -.62), aqua); for (const q of [-.22, .22]) part(new THREE.CapsuleGeometry(.035, 1.7, 4, 8).rotateX(Math.PI / 2).translate(q, .26, .1), white); for (const q of [-.5, .8]) part(new THREE.CapsuleGeometry(.03, .5, 4, 8).rotateZ(Math.PI / 2).translate(0, .13, q), white); } } }
  // pedras, moitas e palmeiras
  const rockG = new THREE.IcosahedronGeometry(1, 3), rp = rockG.attributes.position; for (let i = 0; i < rp.count; i++) { P.fromBufferAttribute(rp, i).normalize(); const k = 1 + .22 * Math.sin(P.x * 3.1 + 1) * Math.cos(P.z * 2.7) + .13 * Math.sin(P.y * 6 + P.x * 5) + .06 * Math.sin(P.z * 13 + P.y * 11) + .035 * Math.sin(P.x * 23 + P.z * 19); rp.setXYZ(i, P.x * k, P.y * k * .68, P.z * k); }
  const rockS = mergeVertices(rockG.deleteAttribute('uv').deleteAttribute('normal')); rockS.computeVertexNormals(); const NR = 90, rock = new THREE.InstancedMesh(rockS, weather(new THREE.MeshStandardMaterial({ color: 0x9c948a, roughness: .78 }), 1.7), NR); let nr = 0;
  for (let t = 0; t < 6000 && nr < NR; t++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 160, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (y < -.5 || (y > 1.1 && rnd() > .012) || !isFree(x, z, 1)) continue; const s = .25 + rnd() ** 3 * 1.5; setI(rock, nr++, x, y, z, s, s * (.7 + rnd() * .5), s, rnd() * 6.28, rnd() * .5); if (s > .8) cyl(x, z, s * .85, y - 1, y + s * .6); }
  rock.count = nr; rock.castShadow = rock.receiveShadow = true; rock.frustumCulled = false; scene.add(rock);
  for (let t = 0, k = 0; t < 500 && k < 34; t++) { const a = rnd() * 6.283, d = 18 + rnd() * 50, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (y < 1.8 || !isFree(x, z, 1)) continue; plants.push([x, y - .05, z, .3 + rnd() * .3, 0]); k++; }
  const NP = 30, ptr = [], curve = k => [.9 * k * k, 5.2 * k]; { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 26), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = q.getY(i) + .5, [ox, oy] = curve(k), rr = (.2 - .09 * k + .1 * Math.exp(-k * 14)) * (1 + .1 * ((k * 26) % 2 < 1 ? 1 : -1)); q.setXYZ(i, q.getX(i) * rr + ox, oy, q.getZ(i) * rr); } g.computeVertexNormals(); ptr.push(g); }
  const fr = []; for (let i = 0; i < 15; i++) { const g = new THREE.PlaneGeometry(1, 1, 9, 2), q = g.attributes.position, L = 2.5 + (i % 3) * .25, up = i % 3 === 0 ? .9 : i % 3 === 1 ? .45 : .05; for (let j = 0; j < q.count; j++) { const k = q.getX(j) + .5, w = q.getY(j); q.setXYZ(j, k * L * (1 - .16 * k * k), up * k * 1.7 - 2.05 * k * k - Math.abs(w) * .5, w * .95); } g.rotateY(i * 2.4).translate(.9, 5.2, 0); g.computeVertexNormals(); const nn = g.attributes.normal; for (let j = 0; j < nn.count; j++) nn.setXYZ(j, nn.getX(j) * .4, Math.abs(nn.getY(j)) + .3, nn.getZ(j) * .4); fr.push(g); }
  const palmG = mergeGeometries(fr); palmG.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(palmG.attributes.position.count * 3).fill(1), 3)); const palmM = leafMat.clone(); palmM.map = frondTex(); palmM.onBeforeCompile = leafMat.onBeforeCompile;
  const pT = new THREE.InstancedMesh(ptr[0], trunk.material, NP * 2), pL = new THREE.InstancedMesh(palmG, palmM, NP * 2); let np = 0;
  for (let t = 0; t < 4000 && np < NP; t++) { const k = rnd() < .55 ? null : ISLETS[(rnd() * 5) | 0], a = rnd() * 6.283, d = k ? rnd() * k.r : 66 + rnd() * 16, x = (k ? k.x : 0) + Math.cos(a) * d, z = (k ? k.z : 0) + Math.sin(a) * d, y = heightAt(x, z); if (y < .7 || y > 2.6 || !isFree(x, z, 1.6)) continue; const s = .95 + rnd() * .5, ry = rnd() * 6.28; for (const m of [pT, pL]) setI(m, np, x, y - .1, z, s, s, s, ry); cyl(x, z, .24, y - 1, y + 3 * s); reserved.push({ x, z, r: .8 }); np++; }
  pT.count = pL.count = np; for (const m of [pT, pL]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  for (const [x, y, z, s, t] of plants) { if (n >= T) break; const ry = rnd() * 6.28, oy = t ? y - .1 : y - 1.85 * s; setI(trunk, n, x, oy, z, t ? s : .0001); setI(leaf, n, x, oy, z, s, s, s, ry); setI(core, n, x, oy, z, s, s, s, ry); leaf.setColorAt(n, new THREE.Color(lc[n % 4])); n++; }
  flush();
  trunk.count = leaf.count = core.count = n; for (const m of [trunk, leaf, core]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  // níveis de detalhe: copas completas perto, leves longe; os reflexos usam sempre as leves
  const mirrorLeaf = new THREE.InstancedMesh(loGeo, leafMat, T), farLeaf = new THREE.InstancedMesh(loGeo, leafMat, T); let full = leaf.instanceMatrix.array.slice(0, n * 16), tone = leaf.instanceColor.array.slice(0, n * 3);
  const tons = () => { const a = new Float32Array(T * 3); a.set(tone); return new THREE.InstancedBufferAttribute(a, 3); }; mirrorLeaf.count = n; mirrorLeaf.instanceMatrix.array.set(full); mirrorLeaf.instanceColor = tons(); farLeaf.instanceColor = tons(); mirrorLeaf.layers.set(2); farLeaf.layers.set(1); leaf.layers.set(1);
  for (const m of [mirrorLeaf, farLeaf]) { m.frustumCulled = false; m.receiveShadow = true; scene.add(m); } farLeaf.castShadow = true;
  // no mapa grande, da meia distância em diante a árvore é uma peça só: copa de poucos lados, clara em cima e escura embaixo, e o tronco
  const simples = (() => { const G = [...blobs.map(([x, y, z, r], i) => new THREE.IcosahedronGeometry(r * 1.02, 1).translate(x, y, z)), C(.13, .3, 2.6, 5).translate(0, 1.2, 0).toNonIndexed()].map((g, i) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); g.computeVertexNormals(); for (let k = 0; k < p.count; k++) { const t = ss(p.getY(k), 1.7, 3.9), j = .82 + .36 * ((Math.sin(p.getX(k) * 9 + p.getZ(k) * 7 + p.getY(k) * 5) + 1) / 2); c.set(i < blobs.length ? [(.045 + .13 * t) * j, (.14 + .27 * t) * j, (.014 + .026 * t) * j] : [.13, .075, .04], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; }); const m = new THREE.InstancedMesh(mergeGeometries(G), new THREE.MeshLambertMaterial({ vertexColors: true }), T); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(T * 3).fill(1), 3); m.frustumCulled = false; m.count = 0; scene.add(m); return m; })(); let troncos = trunk.instanceMatrix.array.slice(0, n * 16), tres = false;
  const poe16 = (m, j, A, o) => { const a = m.instanceMatrix.array; for (let k = 0; k < 16; k++) a[j * 16 + k] = A[o + k]; }, poe3 = (m, j, o) => { const a = m.instanceColor.array; for (let k = 0; k < 3; k++) a[j * 3 + k] = tone[o + k]; };
  let lodT = 0; const lod = (c, zf = 1) => { let a = 0, b = 0, d = 0, e = 0; for (let i = 0; i < n; i++) { const o = i * 16, ex = full[o + 12] - c.x, ey = full[o + 13] - c.y, ez = full[o + 14] - c.z, l = Math.hypot(ex, ey, ez); if (l > 50 && ex * visao.x + ey * visao.y + ez * visao.z < l * visao.cos) continue; if (tres) { if (l > 52 * zf && troncos[o] > .01) { poe16(simples, d, full, o); poe3(simples, d++, i * 3); continue; } poe16(core, e, full, o); poe16(mirrorLeaf, e, full, o); poe3(mirrorLeaf, e, i * 3); poe16(trunk, e++, troncos, o); }
    const near = l < 24 * zf, m = near ? leaf : farLeaf, j = near ? a++ : b++; poe16(m, j, full, o); poe3(m, j, i * 3); } leaf.count = a; farLeaf.count = b; simples.count = d; if (tres) { core.count = trunk.count = mirrorLeaf.count = e; for (const m of [core, trunk, mirrorLeaf, simples]) m.instanceMatrix.needsUpdate = true; mirrorLeaf.instanceColor.needsUpdate = simples.instanceColor.needsUpdate = true; } for (const m of [leaf, farLeaf]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };
  // balões
  const balloons = [], cloth = [0xe8641a, 0x1c8fd0, 0x5fae1e, 0xd8447a, 0xf3efe4].map(c => weather(new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), .6));
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), cs = [0xff8a1f, 0x2ab0f0, 0x86d92a, 0xff5f9e], a = i * 0.9, r = 95 + i * 13;
    for (let k = 0; k < 8; k++) g.add(new THREE.Mesh(new THREE.SphereGeometry(6, 6, 24, k * Math.PI / 4, Math.PI / 4).scale(1, 1.15, 1), k % 2 ? cloth[4] : cloth[i % 4]));
    const b = new THREE.Mesh(C(1.1, 0.9, 1.4, 16), trunk.material); b.position.y = -10; g.add(b); for (let k = 0; k < 6; k++) { const q = new THREE.Mesh(C(.025, .025, 5.4, 4), steel); q.position.set(Math.cos(k * 1.047) * 2.1, -6.9, Math.sin(k * 1.047) * 2.1); q.rotation.set(Math.sin(k * 1.047) * .36, 0, -Math.cos(k * 1.047) * .36); g.add(q); }
    g.position.set(Math.cos(a) * r, 38 + (i * 17) % 40, Math.sin(a) * r); scene.add(g); balloons.push({ g, y: g.position.y, i });
  }
  // peixes saltadores
  const fishO = gloss(0xff8420, { roughness: .15 });
  const fishG = mergeGeometries([new THREE.SphereGeometry(0.6, 18, 12).scale(1.5, 0.8, 0.4), new THREE.ConeGeometry(0.5, 0.8, 12).scale(1, 1, 0.25).rotateZ(-Math.PI / 2).translate(-1.05, 0, 0)]);
  const fish = [...Array(9)].map((_, i) => { const m = new THREE.Mesh(fishG, i % 2 ? fishO : blue); m.castShadow = true; scene.add(m); return { m, t: rnd() * 5, x: 0, z: 0, a: 0 }; });
  // bolhas do ambiente
  const NB = 170, bg = new THREE.SphereGeometry(1, 14, 10), tn = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) tn.set([0.75, 0.93, 1, 0.55], i * 4);
  bg.setAttribute('aTint', new THREE.InstancedBufferAttribute(tn, 4));
  const bub = new THREE.InstancedMesh(bg, bubbleMaterial(), NB); bub.frustumCulled = false; scene.add(bub);
  const bd = [...Array(NB)].map(() => { const a = rnd() * 6.28, r = rnd() ** .85 * 125; return { x: Math.cos(a) * r, z: Math.sin(a) * r, o: rnd() * 60, v: 0.5 + rnd(), s: 0.12 + rnd() ** 3 * 1.3 }; });

  const oclusao = pinta => { // escurece o chão junto da base das coisas (oclusão), calculado uma vez por mapa
    const N = 1024, d = new Uint8Array(N * N).fill(255), k = N / 400;
    for (const c of colliders) { if (c.w) continue; const base = c.s ? c.y : c.y0, h = heightAt(c.x, c.z); if (base > h + 2.5) continue; const top = (c.s ? c.y + c.r : c.y1) - h; if (top < .3) continue; const w = c.r < 1 ? 1.5 : 2.6, R = (c.r + w) * k, cx = (c.x + 200) * k, cz = (c.z + 200) * k, a0 = c.r < 1 ? .4 : .55; for (let j = Math.max(0, cz - R | 0); j <= Math.min(N - 1, cz + R); j++) for (let i = Math.max(0, cx - R | 0); i <= Math.min(N - 1, cx + R); i++) { const q = c.q && rel(c, i / k - 200, j / k - 200), e = Math.max(0, q ? Math.hypot(q.dx, q.dz) - c.t : Math.hypot(i - cx, j - cz) / k - c.r) / w; if (e < 1) d[j * N + i] *= 1 - a0 * (1 - e) ** 2; } }
    const t = pinta ? new THREE.DataTexture(pinta(d, N), N, N) : new THREE.DataTexture(d, N, N, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }; terrain.userData.u.ao.value = oclusao();
  const lawnMesh = makeGrass(); scene.add(lawnMesh); terrain.userData.u.bend.value = lawnMesh.userData.phys.tex; terrain.userData.u.lc.value = lawnMesh.userData.ctr;
  const flowers = new Flowers(scene);
  /* Troca de mapa. O jardim é o mundo de sempre; as arenas do Versus (arena.js) são ilhas menores, montadas na primeira vez que entram em jogo.
     Céu, mar, balões e as ilhotas do horizonte ficam; o resto do jardim se esconde, e relevo, obstáculos, plantas, grama e sombras passam a ser os da arena. */
  const fixos = new Set([sky, sun, sun.target, terrain, mar, lawnMesh, bub, trunk, leaf, core, mirrorLeaf, farLeaf, simples, pT, pL, ...balloons.map(b => b.g), ...fish.map(f => f.m)]);
  const soJardim = scene.children.filter(o => !antes.has(o) && !o.isLight && !fixos.has(o) && !(o.userData.longe ?? (!o.isInstancedMesh && longe(o.position.x, o.position.y, o.position.z))));
  const horizonte = [...scene.children.filter(o => !antes.has(o) && !o.isLight && !fixos.has(o) && !soJardim.includes(o)), ...balloons.map(b => b.g)]; // o que fica em volta do jardim e das arenas; o mapa grande tem o seu
  const matas = (k => ({ full, tone, tr: k(trunk, n), n, pal: k(pT, np), np }))((m, q) => m.instanceMatrix.array.slice(0, q * 16)), ug = lawnMesh.userData, um = mar.material.uniforms;
  const jardim = { relevo: null, limite: WORLD_R, areia: 0, mata: matas, ao: terrain.userData.u.ao.value, alt: ug.alt.value, he: [400, 261], hm: um.hm.value, lado: um.lado.value }; let serra = null; /* o fundo do mar e as ilhotas, com um buraco raso onde ficava o jardim */
  // as árvores de uma arena, mais as que ficam nas ilhotas
  const mataDe = (plantas, palmas, so) => { // so: nada das ilhotas, que o mapa grande cobre
    const F = [], To = [], Tr = [], Pa = [], fora = (a, i) => !so && Math.hypot(a[i * 16 + 12], a[i * 16 + 14]) > 95, m4 = (x, y, z, s, ry) => [...M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S3.setScalar(s)).elements]; let k = 0;
    for (let i = 0; i < matas.n; i++) if (fora(matas.full, i)) { F.push(...matas.full.subarray(i * 16, i * 16 + 16)); Tr.push(...matas.tr.subarray(i * 16, i * 16 + 16)); To.push(...matas.tone.subarray(i * 3, i * 3 + 3)); k++; }
    for (const [x, y, z, s, t] of plantas) { if (k >= T) break; const ry = rnd() * 6.28, oy = t ? y - .1 : y - 1.85 * s; F.push(...m4(x, oy, z, s, ry)); Tr.push(...m4(x, oy, z, t ? s : .0001, 0)); To.push(...new THREE.Color(lc[k % 4]).toArray()); k++; }
    for (let i = 0; i < matas.np; i++) if (fora(matas.pal, i)) Pa.push(...matas.pal.subarray(i * 16, i * 16 + 16)); for (const [x, y, z, s] of palmas) Pa.push(...m4(x, y - .1, z, s, rnd() * 6.28));
    return { full: new Float32Array(F), tone: new Float32Array(To), tr: new Float32Array(Tr), n: k, pal: new Float32Array(Pa), np: Pa.length / 16 };
  };
  const planta = m => {
    ({ full, tone, n } = m); troncos = m.tr; tres = !!m.tres; trunk.instanceMatrix.array.set(m.tr); core.instanceMatrix.array.set(full); mirrorLeaf.instanceMatrix.array.set(full); mirrorLeaf.instanceColor.array.set(tone); trunk.count = core.count = mirrorLeaf.count = n; for (const p of [pT, pL]) { p.instanceMatrix.array.set(m.pal); p.count = m.np; p.instanceMatrix.needsUpdate = true; }
    for (const q of [trunk, core, mirrorLeaf]) q.instanceMatrix.needsUpdate = true; mirrorLeaf.instanceColor.needsUpdate = true; lodT = 0;
  };
  let alcance = 1; const kit = { scene, C, torus, white, green, blue, aqua, lime, steel, gold, soil, dark, gl, glB, fall, lawn, padGeo, padMaterial };
  return {
    flowers, mirror, plaza, lawn: lawnMesh.userData.phys, mapa: null,
    // estoura as bolhas do ambiente que tocam o trecho de a até b, com folga r; a bolha volta a nascer embaixo na próxima subida
    estoura(a, b, r, f) {
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz;
      for (const q of bd) { if (!q.r) continue; const x = q.px - a.x, y = q.y - a.y, z = q.pz - a.z, k = l ? Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / l)) : 0, R = q.r + r; if ((x - dx * k) ** 2 + (y - dy * k) ** 2 + (z - dz * k) ** 2 < R * R) { const s = q.r; q.fora = true; q.r = 0; f(q.px, q.y, q.pz, s); } }
    },
    // o que muda no cenário com o nível gráfico (ver GRAFICOS, em main.js)
    qualidade(Q) { lawnMesh.geometry.setDrawRange(0, Math.floor(lawnMesh.geometry.attributes.position.count / 3 * Q.grama) * 3); alcance = Q.longe; if (sun.shadow.mapSize.x !== Q.sombra[0]) { sun.shadow.mapSize.setScalar(Q.sombra[0]); sun.shadow.map?.dispose(); sun.shadow.map = null; } },
    // f: a arena (veja arena.js) ou null para o jardim. Devolve false se já era o mapa em uso
    troca(f) {
      if (f === this.mapa) return false; const velho = this.mapa || jardim; velho.col = colliders.slice(); velho.pads = pads.slice(); velho.cabos = cabos.slice(); cabos.length = 0; if (velho.grupo) velho.grupo.visible = false; this.mapa = f; const m = f || jardim;
      relevo = m.relevo; lim.r = m.limite; areia.value = m.areia ?? .6; colliders.length = pads.length = 0; refazGrade(); terrain.visible = !f; for (const o of soJardim) o.visible = !f;
      if (f && !f.grupo) {
        f.grupo = new THREE.Group(); f.monta(kit); f.grupo.add(f.chao ? f.chao(terrain.material) : Object.assign(new THREE.Mesh(chaoGeo(f.S, 300), terrain.material), { receiveShadow: true, renderOrder: 5 })); scene.add(f.grupo);
        f.ao = oclusao(f.pinta); { const n = f.grande ? 641 : 521; f.he = [f.S, n]; f.alt = alturas(n, f.S, f.nua); } f.hm = fundoDoMar(384, f.S); f.lado = f.S; f.mata = mataDe(f.plantas, f.palmas, f.grande); f.mata.tres = f.grande;
      } else { colliders.push(...m.col); pads.push(...m.pads); cabos.push(...m.cabos); } if (f) f.grupo.visible = true;
      if (f && !f.grande && !serra) { const g = terrain.geometry.clone(), p = g.attributes.position, q = g.attributes.normal, ix = []; { const a = g.index.array, fora = i => Math.hypot(p.getX(i), p.getZ(i)) > 84; for (let i = 0; i < a.length; i += 3) if (fora(a[i]) || fora(a[i + 1]) || fora(a[i + 2])) ix.push(a[i], a[i + 1], a[i + 2]); g.setIndex(ix); } /* só a serra do horizonte: o miolo ficaria escondido debaixo da arena */ for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < 92) { p.setY(i, -7.3); q.setXYZ(i, 0, 1, 0); } serra = new THREE.Mesh(g, terrain.material); serra.renderOrder = 6; scene.add(serra); } if (serra) serra.visible = !!f && !f.grande; for (const o of horizonte) o.visible = !f?.grande; terrain.userData.u.rocha.value = f?.grande ? 1 : 0;
      terrain.userData.u.ao.value = m.ao; ug.alt.value = m.alt; ug.he.value.set(...m.he); um.hm.value = m.hm; um.lado.value = m.lado; planta(m.mata); return true;
    },
    update(dt, focus, cam) {
      uTime.value += dt; const t = uTime.value; sky.position.copy(cam); { const fx = focus.x - cam.x, fz = focus.z - cam.z, l = Math.hypot(fx, fz) || 1; lawnMesh.userData.ctr.set(focus.x + fx / l * 4.5, focus.z + fz / l * 4.5); }
      // alinha a sombra à grade de texels para não tremer
      const g = 96 / 2048 * 8, fx = Math.round(focus.x / g) * g, fy = Math.round(focus.y / g) * g, fz = Math.round(focus.z / g) * g;
      lod(cam, (this.zf || 1) * alcance); sun.target.position.set(fx, fy, fz); sun.position.set(fx, fy, fz).addScaledVector(SUN, 120);
      if ((lodT -= dt) < 0) { lodT = .25; if (this.mapa?.miudos) for (const o of this.mapa.miudos) { const b = o.geometry.boundingSphere; o.visible = b.center.distanceTo(cam) - b.radius < 75 * alcance * (this.zf || 1); } if (this.mapa?.pares) for (const [o, q] of this.mapa.pares) { const b = o.geometry.boundingSphere; o.visible = b.center.distanceTo(cam) - b.radius < 48 * alcance * (this.zf || 1); q.visible = !o.visible; } }
      for (const [o, ax, v] of this.mapa ? this.mapa.gira : spin) o.rotation[ax] += v * dt;
      for (const b of balloons) { b.g.position.y = b.y + Math.sin(t * 0.3 + b.i) * 3; b.g.rotation.y += dt * 0.08; }
      for (const p of pads) { p.k = Math.max(0, p.k - dt * 1.6); for (let i = 0; i < 2; i++) { p.sv += (-190 * p.s - 5 * p.sv) * dt / 2; p.s = Math.min(.5, Math.max(-.62, p.s + p.sv * dt / 2)); } const h = 1 + p.s + Math.sin(t * 2.2 + p.x) * .025, w = 1.44 / Math.pow(h, .3); p.mesh.scale.set(w, 1.12 * h, w); p.mesh.material.uniforms.wob.value = Math.min(1, Math.abs(p.s) + Math.abs(p.sv) * .06); p.mesh.material.uniforms.lit.value = p.k; }
      for (const f of fish) {
        f.t -= dt;
        if (f.t < 0) { const a = Math.random() * 6.28, r = 98 + Math.random() * 25; f.x = Math.cos(a) * r; f.z = Math.sin(a) * r; f.a = Math.random() * 6.28; f.t = 2 + Math.random() * 5; f.m.visible = heightAt(f.x, f.z) < -2; }
        const k = f.t > 1.6 ? 0 : 1 - f.t / 1.6, d = (k - 0.5) * 8;
        f.m.position.set(f.x + Math.cos(f.a) * d, -1.5 + Math.sin(k * Math.PI) * 5, f.z - Math.sin(f.a) * d); f.m.rotation.set(0, f.a, Math.cos(k * Math.PI) * 1.1);
      }
      for (let i = 0; i < NB; i++) { const b = bd[i], s = b.o + t * b.v, y = s % 60; if (b.volta !== (s / 60 | 0)) { b.volta = s / 60 | 0; b.fora = false; } b.px = b.x + Math.sin(t * 0.4 + b.o) * 2; b.y = y; b.pz = b.z + Math.cos(t * 0.3 + b.o) * 2; b.r = b.fora ? 0 : b.s * Math.min(1, (60 - y) / 3); setI(bub, i, b.px, y, b.pz, b.r); }
      bub.instanceMatrix.needsUpdate = true; flowers.update(dt); lawnMesh.userData.phys.step(dt);
    },
  };
}
