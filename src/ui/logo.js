// Logo 3D: letras de vidro desenhadas para o jogo, cheias de água que fica nivelada enquanto a peça flutua. Tem canvas próprio, nítido e transparente.
// O mesmo modelo gera o PNG, o ícone e o .glb (tools/logo.html).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import ILHA from './ilha.webp';

// cada letra: polígonos [x, y, raio do canto] numa caixa de 100 de altura; W = largura; o segundo polígono é o vão
const G = {
  A: W => [[[0, 0, 40], [W, 0, 14], [W, 100, 4], [W - 31, 100, 4], [W - 31, 73, 4], [31, 73, 4], [31, 100, 4], [0, 100, 4]], [[31, 27, 9], [W - 31, 27, 4], [W - 31, 47, 4], [31, 47, 4]]],
  E: W => [[[0, 0, 32], [W, 0, 9], [W - 7, 26, 9], [31, 26, 5], [31, 38, 5], [W - 12, 38, 9], [W - 19, 62, 9], [31, 62, 5], [31, 74, 5], [W, 74, 9], [W - 7, 100, 9], [0, 100, 32]]],
  R: W => [[[0, 0, 4], [W, 0, 34], [W, 67, 32], [W - 32, 67, 2], [W, 100, 4], [W - 38, 100, 5], [W - 62, 67, 5], [31, 67, 5], [31, 100, 4], [0, 100, 4]], [[31, 26, 4], [W - 30, 26, 8], [W - 30, 41, 8], [31, 41, 4]]],
  S: W => [[[0, 0, 32], [W, 0, 9], [W - 7, 26, 9], [31, 26, 5], [31, 38, 5], [W, 38, 30], [W, 100, 32], [0, 100, 9], [7, 74, 9], [W - 31, 74, 5], [W - 31, 62, 5], [0, 62, 30]]],
  P: W => [[[0, 0, 4], [W, 0, 34], [W, 69, 32], [31, 69, 5], [31, 100, 4], [0, 100, 4]], [[31, 26, 4], [W - 30, 26, 8], [W - 30, 43, 8], [31, 43, 4]]],
  L: W => [[[0, 0, 4], [31, 0, 4], [31, 74, 6], [W, 74, 9], [W - 7, 100, 9], [0, 100, 32]]],
  H: W => [[[0, 0, 4], [31, 0, 4], [31, 37, 5], [W - 31, 37, 5], [W - 31, 0, 4], [W, 0, 4], [W, 100, 4], [W - 31, 100, 4], [W - 31, 63, 5], [31, 63, 5], [31, 100, 4], [0, 100, 4]]],
};
const SK = -.2, CX = 372, CY = 164, N = 128, U = .01; // inclinação, centro do desenho, colunas de água, unidades por ponto
const path = (P, f, T = THREE.Path) => { // polígono com cantos redondos
  const q = new T(), n = P.length; P.forEach((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], A = [a[0] - p[0], a[1] - p[1]], B = [b[0] - p[0], b[1] - p[1]], la = Math.hypot(...A), lb = Math.hypot(...B), th = Math.acos(THREE.MathUtils.clamp((A[0] * B[0] + A[1] * B[1]) / la / lb, -1, 1)), d = Math.min(p[2] / Math.tan(th / 2), la * .49, lb * .49), at = (V, l, k) => f(p[0] + V[0] / l * d * k, p[1] + V[1] / l * d * k); const s = at(A, la, 1); i ? q.lineTo(...s) : q.moveTo(...s); q.bezierCurveTo(...at(A, la, .45), ...at(B, lb, .45), ...at(B, lb, 1)); }); q.closePath(); return q; };
const row = (word, x, y, k, gap) => word.map(([c, W]) => { const f = (a, b) => [(x + a * k + SK * k * (b - 100) - CX) * U, -(y + b * k - CY) * U], X = x; x += (W + gap) * k; const [o, h] = G[c](W), g = (a, b) => [(X + a * k + SK * k * (b - 100) - CX) * U, -(y + b * k - CY) * U], s = path(o, g, THREE.Shape), full = path(o, g, THREE.Shape); if (h) s.holes.push(path(h, g)); return { s, full }; });
const extrude = (s, o) => { // faces planas ficam planas; só o chanfro é alisado
  const g = new THREE.ExtrudeGeometry(s, { bevelEnabled: true, curveSegments: 7, bevelSegments: 5, ...o }), P = g.attributes.position, part = k => { const a = []; for (const { start, count, materialIndex } of g.groups) if (materialIndex === k) a.push(...P.array.subarray(start * 3, (start + count) * 3)); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return q; }, cap = part(0), side = part(1); cap.computeVertexNormals(); return mergeGeometries([cap, toCreasedNormals(side, .75)]); };
// a ilha em 360°: é ela que aparece refletida e refratada no vidro, como nas torres
const pano = new THREE.TextureLoader().load(ILHA, () => { pano.ok.value = 1; pano.go?.(); }); pano.wrapS = THREE.RepeatWrapping; pano.generateMipmaps = true; pano.minFilter = THREE.LinearMipmapLinearFilter; pano.ok = { value: 0 }; export const panoReady = new Promise(q => { pano.go = q; });
const SKY = `
  uniform vec3 sun; uniform float time,panOk; uniform sampler2D pan,sil;
  vec3 env(vec3 d,float lod){ vec2 u=vec2(atan(d.x,-d.z)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5); vec3 c=textureLod(pan,u,lod).rgb; return mix(mix(vec3(.45,.72,.8),vec3(.3,.65,1.),smoothstep(-.3,.6,d.y)),c,panOk); }
  vec2 shade(vec2 q){ return texture2D(sil,q/vec2(8.7,4.35)+.5).rg; } // silhueta das letras: r nítida, g bem desfocada
  float glint(vec3 r){ float k=max(dot(r,sun),0.); return pow(k,900.)*5.+pow(k,140.)*1.1+pow(k,16.)*.20; }
  float caust(vec2 q){ vec2 a=q*5.5; float c=1.; for(int i=0;i<3;i++){ float t=time*.7*(1.-.3*float(i)); a+=vec2(cos(t-a.x)+sin(t+a.y),sin(t-a.y)+cos(t+a.x)); c*=.55+.45*sin(a.x+a.y); } return pow(clamp(c*1.5,0.,1.),1.6); }`;
const VS = 'varying vec3 p,n; void main(){ p=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// água: segue o raio de visão dentro da letra até a parede do fundo e vê onde ele cruza a superfície
const WATER = `varying vec3 p,n; uniform vec3 cam; uniform sampler2D wav; uniform vec4 lv; uniform vec2 slope; uniform vec4 orb; uniform float flip;
  ${SKY}
  float lvl(vec3 q){ float u=q.x/7.6+.5; return lv.x+slope.x*(q.x-lv.w)+slope.y*q.z+texture2D(wav,vec2(flip>0.?1.-u:u,.5)).r; }
  float bubbles(vec2 q,float s){ vec2 g=q*s; g.y-=time*(.32+s*.03); vec2 i=floor(g),f=fract(g)-.5; float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5); if(h>.34) return 0.; vec2 o=vec2(fract(h*91.)-.5,fract(h*57.)-.5)*.55; float r=.05+.11*fract(h*33.),d=length(f-o); return smoothstep(r,r*.86,d)*(.12+.7*smoothstep(r*.45,r,d))+1.5*smoothstep(r*.3,0.,length(f-o-vec2(-r,r)*.38)); }
  vec3 deep(float y){ float k=clamp((y-lv.y)/(lv.x-lv.y+.001),0.,1.); return mix(vec3(.20,.80,1.),vec3(.14,.68,1.),k); }
  void main(){ vec3 v=normalize(p-cam),N=normalize(n),M=N; bool ball=orb.w>0.; float cap=smoothstep(.9,1.,N.z);
    if(!ball) M=normalize(N+vec3(p.x*.05+.03*sin(p.y*3.),(p.y-lv.z)*.5,0.)*cap); // vidro levemente abaulado
    vec3 r=refract(v,ball?N:normalize(mix(vec3(0.,0.,1.),N,.45)),.78); float tb=ball?max(-2.*dot(r,p-orb.xyz),.02):min((p.z+.10)/max(-r.z,.15),1.3); vec3 q=p+r*tb; float e0=p.y-lvl(p),e1=q.y-lvl(q); bool cr=e0*e1<0.; float tc=cr?tb*e0/(e0-e1):tb; vec3 c;
    // luz e sombra dentro da peça: a parede virada para o sol faz sombra para dentro, a oposta junta a luz
    vec2 s0=shade(p.xy),sd=sun.xy*.16; float in0=ball?1.:smoothstep(.55,.95,s0.g),dir=ball?dot(N,vec3(-sun.xy,0.))*.55:shade(p.xy-sd).g-shade(p.xy+sd).g; float dark=clamp(-dir*-1.,0.,1.),lit=clamp(-dir,0.,1.);
    vec3 far=ball?normalize(reflect(r,vec3(0.,0.,1.))*vec3(-1.,-1.,-1.)+vec3(0.,0.,0.)):normalize(r+vec3((p.x-lv.w)*.05+N.x*.5,(p.y-lv.z)*.55+N.y*.5,0.)); // o mundo atrás, torcido pela lente
    vec3 thru=env(far,ball?1.5:2.6);
    if(e0<0.){ vec3 e=p+r*tc; vec3 w=deep(mix(p.y,e.y,.6)); w=mix(w,w*w,(1.-exp(-tc*1.3))*.16); c=mix(w,vec3(dot(thru,vec3(.3,.5,.2)))*vec3(.34,.92,1.1)+vec3(0.,.08,.12),.22); c+=vec3(.55,.95,.9)*caust(q.xy)*.42*(cr?.5:1.)*(.5+.5*in0); c+=vec3(.75,.95,1.)*(bubbles(p.xy+r.xy*.12,4.6)+.6*bubbles(q.xy+7.3,7.))*.8; if(cr) c=mix(c,vec3(.45,.86,1.),.4); }
    else { float tl=dot(thru,vec3(.3,.5,.2)); vec3 air=mix(mix(vec3(tl),thru,.45)*vec3(.80,1.,1.16),vec3(.93,.985,1.),.62); air*=mix(.84,1.04,in0); if(cr){ vec3 e=p+r*tc; vec3 sr=reflect(r,normalize(vec3(-slope.x*2.,1.,.12))); c=mix(vec3(.16,.62,.88),env(sr,2.),.45)+.35*caust(e.xz*1.4); c=mix(air,c,.86); } else c=air; }
    c*=1.-.62*dark; c+=(e0<0.?vec3(.25,.75,.85):vec3(.5,.55,.6))*lit*.75; if(!ball) c*=mix(.62,1.,smoothstep(.45,.9,s0.g));
    float fw=.013; c=mix(c,vec3(1.),smoothstep(fw+.012,fw,abs(e0))*.92); c*=1.-.35*smoothstep(.10,.0,-e0)*step(e0,0.); c=mix(c,vec3(.86,.98,1.),smoothstep(.018,.005,abs(e1))*(e0<0.?.25:.55));
    c*=ball?1.:mix(mix(.55,1.05,smoothstep(-.6,.5,dot(N,sun))),1.,cap); // chanfro claro para o sol e escuro do outro lado
    vec3 R=reflect(v,M); float F=.045+.955*pow(1.-max(dot(-v,M),0.),ball?3.:3.6); c=mix(c,env(R,ball?1.:1.6)*1.18,clamp(F*1.15,0.,.92)); c+=env(R,2.)*env(R,2.)*.16*cap; c+=vec3(1.,.97,.88)*glint(R);
    // listra de luz vertical, como a que corre nas torres
    { float x=ball?N.x*1.6+.62:fract((p.x+p.y*.2)*.19-R.x*.8+.1)*2.-1.; c+=vec3(1.)*(exp(-x*x*90.)*.34+exp(-(x-.17)*(x-.17)*700.)*.22)*(ball?smoothstep(-.2,.5,N.z):cap*in0); }
    if(ball){ c=mix(c,c*vec3(.30,.60,.88),smoothstep(.45,.05,dot(-v,N))*.75*smoothstep(.95,-.5,N.y)); vec3 l=normalize(vec3(.22,.66,.72)); c=mix(c,vec3(1.),smoothstep(.90,.965,dot(N,l))*.72); c+=vec3(.5,.95,1.)*smoothstep(.72,1.,dot(N,normalize(vec3(-sun.xy,.55))))*.35; }
    gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;
const PLATE = `varying vec3 p,n; uniform vec3 cam,col; uniform float gl; ${SKY} void main(){ vec3 v=normalize(p-cam),N=normalize(n),M=normalize(N+vec3(p.x*.03,p.y*.14,0.)),R=reflect(v,M); float d=.42+.72*max(dot(N,sun),0.); float hh=.13-p.z; vec2 o=sun.xy/sun.z*hh; float sh=mix(shade(p.xy+o).r,shade(p.xy+o).g,.25),ao=shade(p.xy).g; float F=.05+.9*pow(1.-max(dot(-v,N),0.),4.); vec3 c=col*d; float cap=smoothstep(.8,1.,N.z);
    c*=1.-.78*sh*mix(.6,1.,cap); c*=1.-.45*ao*(1.-gl*.3); c+=vec3(.05,.42,.62)*pow(caust(p.xy*1.1+4.),1.4)*sh*.75*gl*cap; // a sombra da água é azul e cheia de luz
    c=mix(c,env(R,1.5),clamp(F*(gl*.9+.1),0.,.9)*(1.-.6*sh)); c+=vec3(1.,.97,.9)*glint(R)*(.7*gl+.15)*(1.-.8*sh); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;
// silhueta das letras em duas nitidezes, para sombra projetada e escurecimento de contato
function silhouette(list, oc, R) {
  const W = 1024, H = 512, one = b => { const k = document.createElement('canvas'); k.width = W; k.height = H; const x = k.getContext('2d'); x.filter = `blur(${b}px)`; x.fillStyle = '#fff'; const X = v => (v / 8.7 + .5) * W, Y = v => (.5 - v / 4.35) * H; x.beginPath(); for (const s of list) for (const l of [s, ...s.holes]) l.getPoints(8).forEach((q, i) => i ? x.lineTo(X(q.x), Y(q.y)) : x.moveTo(X(q.x), Y(q.y))); x.fill('evenodd'); if (oc) { x.beginPath(); x.arc(X(oc.x), Y(oc.y), R / 8.7 * W, 0, 7); x.fill(); } return x.getImageData(0, 0, W, H).data; };
  const a = one(3), b = one(11), d = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = (y * W + x) * 4, t = ((H - 1 - y) * W + x) * 4; d[t] = a[f + 3]; d[t + 1] = b[f + 3]; d[t + 3] = 255; } const T = new THREE.DataTexture(d, W, H); T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true; return T;
}

export class LogoModel {
  // solo: só o "A", para o ícone
  constructor(solo = false) {
    const g = this.group = new THREE.Group(), wd = this.wd = new Uint16Array(N), tex = this.tex = new THREE.DataTexture(wd, N, 1, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.h = new Float32Array(N); this.v = new Float32Array(N); this.fill = 1; this.sl = new THREE.Vector2(); this.sv = new THREE.Vector2(); this.t = 0; this.sh = { sun: { value: new THREE.Vector3(.42, .72, .55).normalize() }, time: { value: 0 }, cam: { value: new THREE.Vector3(0, 0, 14) }, wav: { value: tex }, pan: { value: pano }, panOk: pano.ok, sil: { value: null }, slope: { value: this.sl } };
    const a = this.a = row([['A', 126], ['E', 112], ['R', 120]], 28, 44, 1.2, 9), b = this.b = row([['S', 108], ['P', 108], ['L', 92], ['A', 114], ['S', 108], ['H', 112]], 22, 178, 1.02, 9), oc = this.oc = new THREE.Vector3((544.6 - CX) * U, -(104 - CY) * U, .2), R = this.R = .67;
    if (solo) { a.length = 1; b.length = 0; } this.sh.sil.value = silhouette([...a, ...b].map(l => l.s), solo ? null : oc, R); const body = { depth: .26, bevelThickness: .13, bevelSize: .1, bevelOffset: -.075 }, at = (l, o, z) => !l.length ? new THREE.BufferGeometry() : mergeGeometries(l.map(s => extrude(s, o))).translate(0, 0, z), disc = r => { const s = new THREE.Shape(); s.absarc(oc.x, oc.y, r, 0, Math.PI * 2); return s; };
    const join = path([[66, 130, 2], [560, 130, 2], [600, 172, 2], [640, 250, 2], [46, 250, 2]], (x, y) => [(x - CX) * U, -(y - CY) * U], THREE.Shape), all = [...a, ...b].map(l => l.full), base = solo ? all : [...all, join];
    const water = (geo, top, H, flip, orb) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: WATER, uniforms: { ...this.sh, lv: { value: new THREE.Vector4() }, orb: { value: orb || new THREE.Vector4() }, flip: { value: flip } } }), o = new THREE.Mesh(geo, m); o.userData = { top: -(top - CY) * U, H: H * U, mid: orb ? oc.x : 0 }; g.add(o); return o; }, plate = (geo, col, gl) => { const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: PLATE, uniforms: { ...this.sh, col: { value: new THREE.Vector3(...col) }, gl: { value: gl } } })); g.add(o); return o; };
    this.w = [water(at(a.map(l => l.s), body, .13), 44, 120, 0)]; if (!solo) this.w.push(water(at(b.map(l => l.s), body, .13), 178, 102, 1), water(new THREE.SphereGeometry(R, 64, 44).translate(oc.x, oc.y, oc.z), 104 - 67, 134, 0, new THREE.Vector4(oc.x, oc.y, oc.z, R)));
    this.navy = plate(mergeGeometries([at(base, { depth: .3, bevelThickness: .06, bevelSize: .06, bevelOffset: .075, bevelSegments: 3 }, -.36), at([disc(R + .135)], { depth: .3, bevelThickness: .06, bevelSize: .06, bevelOffset: -.06, curveSegments: 48 }, -.36)].slice(0, solo ? 1 : 2)), [.035, .17, .47], 1);
    this.rim = plate(mergeGeometries([at(base, { depth: .22, bevelThickness: .03, bevelSize: .03, bevelOffset: .14, bevelSegments: 2 }, -.38), at([disc(R + .17)], { depth: .22, bevelThickness: .03, bevelSize: .03, bevelOffset: -.03, curveSegments: 48 }, -.38)].slice(0, solo ? 1 : 2)), [1, 1, 1], .25);
    const D = this.dm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 p,n; void main(){ vec4 q=instanceMatrix*vec4(position,1.); p=q.xyz; n=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*q; }', fragmentShader: `varying vec3 p,n; uniform vec3 cam; ${SKY} void main(){ vec3 v=normalize(p-cam),N=normalize(n),R=reflect(v,N); float F=.05+.95*pow(1.-max(dot(-v,N),0.),3.); vec3 c=mix(vec3(.05,.45,.93),vec3(.5,.97,.98),smoothstep(.4,-.8,N.y)); c=mix(c,env(refract(v,N,.75),2.)*vec3(.6,.93,1.),.4); gl_FragColor=vec4(mix(c,env(R,1.),F)+glint(R)*1.6,1.); }`, uniforms: this.sh }), 60); D.count = 0; D.frustumCulled = false; g.add(D); this.drops = [];
  }
  calm() { let a = 0; for (const x of this.h) a = Math.max(a, Math.abs(x)); return Math.max(0, 1 - a / .11); } // água já agitada recebe menos força
  push(x, f) { const c = (x / 7.6 + .5) * N, R = 11; for (let i = Math.max(0, Math.ceil(c - R)); i < Math.min(N, c + R); i++) this.v[i] += f * Math.cos((i - c) / R * 1.5708) ** 2; } // empurrão arredondado, sem quina
  splash(x, y, n) { this.push(x, 1.3 * this.calm()); for (let i = 0; i < n && this.drops.length < 60; i++) { const a = Math.PI * (.15 + Math.random() * .7), s = 1.6 + Math.random() * 2.6; this.drops.push({ p: new THREE.Vector3(x, y, .5), v: new THREE.Vector3(Math.cos(a) * s, Math.sin(a) * s, .4 + Math.random() * 1.4), r: .02 + Math.random() * .05 }); } }
  update(dt) {
    const { h, v, sh } = this; this.t += dt; sh.time.value = this.t; if (Math.random() < dt * .9) this.push((Math.random() - .5) * 7, .7 * (Math.random() - .5));
    const n0 = Math.max(3, Math.ceil(dt * 180)), o = this.ov ||= new Float32Array(N); for (let s = 0; s < n0; s++) { const d = dt / n0; o.set(v); for (let i = 0; i < N; i++) { const l = h[i ? i - 1 : 0], r = h[i < N - 1 ? i + 1 : i]; v[i] += ((l + r - 2 * h[i]) * 620 - h[i] * 30 + (o[i ? i - 1 : 0] + o[i < N - 1 ? i + 1 : i] - 2 * o[i]) * 45) * d; /* viscosidade: apaga as ondas curtas, que virariam serrilhado, e deixa as longas */ v[i] = Math.max(-2.5, Math.min(2.5, v[i] * (1 - 2.6 * d))); } let md = 0; for (let i = 0; i < N; i++) md += (h[i] = Math.max(-.2, Math.min(.2, h[i] + v[i] * d))); md /= N; for (let i = 0; i < N; i++) h[i] -= md; } // o volume não muda: a média fica em zero
    // o que se desenha é a onda filtrada: dentes de poucos pontos nunca chegam à tela, venham de onde vierem
    let y = this.y1 ||= new Float32Array(N), z = this.y2 ||= new Float32Array(N); y.set(h); for (let k = 0; k < 8; k++) { for (let i = 0; i < N; i++) z[i] = y[i] * .5 + (y[i ? i - 1 : 0] + y[i < N - 1 ? i + 1 : i]) * .25; [y, z] = [z, y]; }
    for (let i = 0; i < N; i++) { const a = i / N * 7.6; this.wd[i] = THREE.DataUtils.toHalfFloat(.13 * Math.tanh(y[i] / .13) + Math.sin(a * 2.1 + this.t * 1.7) * .02 + Math.sin(a * 4.7 - this.t * 2.3) * .011); } this.tex.needsUpdate = true;
    // a superfície procura o nível do mundo, com atraso e balanço de mola
    const g = this.group; g.updateMatrixWorld(true); const up = (this.up ||= new THREE.Vector3()).set(0, 1, 0).applyQuaternion((this.qi ||= new THREE.Quaternion()).copy(g.quaternion).invert()), n = Math.max(1, Math.ceil(dt / .01)); for (let i = 0; i < n; i++) { const d = dt / n; this.sv.x += ((-up.x / up.y - this.sl.x) * 38 - this.sv.x * 5) * d; this.sv.y += ((-up.z / up.y - this.sl.y) * 38 - this.sv.y * 5) * d; this.sl.addScaledVector(this.sv, d).clampLength(0, .3); }
    for (const w of this.w) { const { top, H, mid } = w.userData; w.material.uniforms.lv.value.set(top - H * (1.04 - .56 * this.fill), top - H, top - H / 2, mid); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), S = new THREE.Vector3(), d = new THREE.Vector3(); this.drops = this.drops.filter(o => { o.v.y -= 6.5 * dt; o.p.addScaledVector(o.v, dt); return o.p.y > -3; }); this.dm.count = this.drops.length; this.drops.forEach((o, i) => { const l = o.v.length(); this.dm.setMatrixAt(i, m.compose(o.p, q.setFromUnitVectors(X, d.copy(o.v).divideScalar(l)), S.set(o.r * (1 + Math.min(1, l * .22)), o.r, o.r))); }); this.dm.instanceMatrix.needsUpdate = true;
  }
  view(cam) { this.group.updateMatrixWorld(true); this.sh.cam.value.copy(cam.position); this.group.worldToLocal(this.sh.cam.value); }
}
const VW = 8.7, VH = 4.35; export const frameCam = () => { const c = new THREE.PerspectiveCamera(2 * Math.atan(VH / 2 / 13) * 57.2958, VW / VH, 1, 40); c.position.z = 13; return c; };
export class Logo {
  constructor(cv) {
    this.cv = cv; this.tx = this.ty = this.px = this.py = 0; const at = e => { const b = this.box ||= cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width - .5) * VW, (.5 - (e.clientY - b.top) / b.height) * VH]; };
    addEventListener('pointermove', e => { this.tx = e.clientX / innerWidth - .5; this.ty = e.clientY / innerHeight - .5; if (!this.on || !this.m) return; const [x, y] = at(e); if (Math.abs(x) < 3.8 && Math.abs(y) < 1.7) this.mx = x; this.mf = Math.min(1, (this.mf || 0) + Math.hypot(e.movementX, e.movementY) * .012); });
    cv.addEventListener('pointerdown', e => { if (this.m) { this.m.splash(...at(e), 18); this.kick = 1; } }); addEventListener('resize', () => { this.box = null; this.w = 0; });
  }
  start() { this.on = true; this.box = null; if (this.m) this.m.fill = 0; }
  update(dt) {
    if (!this.on) return; if (!this.m) { this.r = new THREE.WebGLRenderer({ canvas: this.cv, alpha: true, antialias: true }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.s = new THREE.Scene(); this.c = frameCam(); this.m = new LogoModel(); this.m.fill = 0; this.s.add(this.m.group); }
    const w = this.cv.clientWidth; if (w && w !== this.w) { this.w = w; this.r.setPixelRatio(Math.min(2, Math.max(1, devicePixelRatio))); this.r.setSize(w, this.cv.clientHeight, false); }
    const m = this.m, g = m.group, t = m.t, e = 1 - Math.exp(-4 * dt); this.px += (this.tx - this.px) * e; this.py += (this.ty - this.py) * e; this.kick = (this.kick || 0) * Math.exp(-3 * dt);
    // flutua: sobe, desce e gira de leve, e se inclina para o mouse
    g.rotation.set(Math.sin(t * .62) * .07 + this.py * .28 + this.kick * .1 * Math.sin(t * 16), Math.sin(t * .47) * .17 + this.px * .5, Math.sin(t * .53 + 1) * .028); g.position.y = Math.sin(t * .9) * .07;
    if (this.mf > .01) { m.push(this.mx, this.mf * Math.min(1.5, dt * 60) * .55 * m.calm()); this.mf = 0; } // um empurrão por quadro, por mais eventos que o mouse mande
    m.fill += (1 - m.fill) * (1 - Math.exp(-1.4 * dt)); if (m.fill < .9) m.push(1.7, Math.sin(t * 13) * .3 * dt * 60 * m.calm()); m.update(dt); m.view(this.c); this.r.render(this.s, this.c);
  }
}
