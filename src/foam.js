// Espuma no mar. De quem afunda: contorna as peças do boneco onde elas cortam a água, primeiro as pernas, depois o corpo. Da prancha: a saia esconde a linha onde o casco entra na água, e o rastro fica no mar, abre e se desfaz.
import * as THREE from 'three';

const N = 96, PASSO = .42, VIDA = 1.9; // pontos do rastro, metros entre eles e segundos até sumir
const RUIDO = `float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
  float bolhas(vec2 p){ return ns(p)*.5+ns(p*2.3+7.)*.3+ns(p*5.1+3.)*.2; }`;
const PECAS = ['legL', 'legR', 'torso', 'head', 'armL', 'armR'], PASSOS = 28, perfis = new Map();
const perfil = g => { // meia largura em x e em z a cada altura da peça
  let f = perfis.get(g); if (f) return f; g.computeBoundingBox(); const p = g.attributes.position, y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, l = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); let a = l.find(a => Math.abs(a.y - y) < 1e-3); if (!a) l.push(a = { y, x: 0, z: 0 }); a.x = Math.max(a.x, Math.abs(p.getX(i))); a.z = Math.max(a.z, Math.abs(p.getZ(i))); } l.sort((a, b) => a.y - b.y);
  const em = (y, k) => { const n = Math.max(1, l.findIndex(a => a.y >= y)), a = l[n - 1], b = l[n]; return Math.max(.01, a[k] + (b[k] - a[k]) * (y - a.y) / (b.y - a.y || 1)); }; f = { y0, y1, x: [], z: [] }; for (let i = 0; i < PASSOS; i++) { const y = y0 + (y1 - y0) * (i + .5) / PASSOS; f.x.push(em(y, 'x')); f.z.push(em(y, 'z')); } perfis.set(g, f); return f;
};
const mat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, vertexShader, fragmentShader });
export class Foam {
  constructor(scene) {
    this.t = 0; this.i = 0; this.last = null; this.vivo = 0; const u = this.u = { t: { value: 0 }, k: { value: 0 }, v: { value: 0 }, b: { value: new THREE.Vector3() } }; // b: altura, inclinação do bico e inclinação lateral
    // quanto o casco toca a água em cada ponto: H é a altura do fundo, e onde ele está fora da água não há espuma. As medidas são as da prancha em gear.js
    const TOQUE = `float toque(vec2 q){ float z=clamp(q.y/1.15,-1.,1.),w=.36*(1.-max(0.,-z)*.22),e=length(q/vec2(w,1.15)),d=(e-1.)*w; vec2 c=q/max(e,1.);
      float H=b.x+c.x*b.z-c.y*b.y+z*z*(z<0.?.2:.05)-.045,m=smoothstep(.022,-.012,H),L=.06+v*.06+max(0.,z)*v*.07; return m*smoothstep(L,-.01,d)*(1.-.35*smoothstep(-.02,-.14,d)); }`;
    const g = new THREE.PlaneGeometry(2.2, 3.8, 44, 76).rotateX(-Math.PI / 2); this.saia = new THREE.Mesh(g, mat(u, `uniform vec3 b; uniform float v,t,k; varying vec2 q; varying float h; ${RUIDO} ${TOQUE} void main(){ q=position.xz; h=toque(q); vec3 p=position; p.y=.018+h*(.03+.045*v)*(.4+ns(q*7.+vec2(0.,-t*(1.+v*5.))))*k; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      `uniform vec3 b; uniform float v,t,k; varying vec2 q; varying float h; ${RUIDO} ${TOQUE} void main(){ float f=toque(q),n=bolhas(q*vec2(11.,8.)+vec2(0.,-t*(.6+v*9.))); float a=smoothstep(.36,.62,f*.95+(n-.5)*.75)*smoothstep(0.,.12,f); vec3 c=mix(vec3(.7,.9,.98),vec3(1.),smoothstep(.3,.65,n+f*.25)); float anda=smoothstep(.05,.4,v); // parada não faz espuma: só um fio de água clara no contato
        float fio=smoothstep(.15,.7,f)*.3; gl_FragColor=vec4(mix(vec3(.62,.93,1.),c,anda),k*mix(fio,a*(.6+.22*v),anda)); }`)); this.saia.renderOrder = 1;
    // rastro: fita com dois vértices por ponto; dir: para o lado, com a força no comprimento; a: nascimento, lado e giro
    const f = new THREE.BufferGeometry(), ix = []; this.p = new THREE.BufferAttribute(new Float32Array(N * 6), 3); this.d = new THREE.BufferAttribute(new Float32Array(N * 4), 2); this.a = new THREE.BufferAttribute(new Float32Array(N * 6).fill(-99), 3); f.setAttribute('position', this.p); f.setAttribute('dir', this.d); f.setAttribute('a', this.a);
    for (let i = 0; i < N - 1; i++) { const n = i * 2; ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); } f.setIndex(ix); this.fita = new THREE.Mesh(f, mat(u, `attribute vec2 dir; attribute vec3 a; uniform float t; varying vec4 o; varying vec2 w; void main(){ float i=(t-a.x)/${VIDA},s=length(dir); vec2 n=s>0.?dir/s:vec2(0.); float l=.15+sqrt(max(i,0.))*(.5+a.z*.4); vec3 p=position; p.xz+=n*a.y*l; p.y=.012; o=vec4(a.y,i,s,a.z); w=p.xz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `uniform float t; varying vec4 o; varying vec2 w; ${RUIDO} void main(){ if(o.y>1.||o.y<0.||o.z<.02) discard; float x=abs(o.x),n=bolhas(w*3.4+vec2(t*.12,-t*.08)),fim=1.-o.y;
        float meio=smoothstep(1.,.15,x)*fim*fim,borda=smoothstep(.3,.0,abs(x-.8))*fim*(.55+o.w*.4),f=max(meio*.8,borda*.9)*min(1.,o.z); float a=smoothstep(.34,.64,f*.9+(n-.5)*.95)*smoothstep(0.,.15,f)*smoothstep(0.,.06,o.y+.03)*smoothstep(1.,.92,x); gl_FragColor=vec4(mix(vec3(.72,.92,.98),vec3(1.),smoothstep(.35,.7,n)),a*(.2+.5*fim)); }`));
    // quem afunda: a mesma espuma da saia, em volta do corte real de cada peça na linha d'água. C: centro do corte e recuo de quem não toca; M: o corte, um círculo de raio 1 depois da conta. O ruído fica preso ao mar, então andar não arrasta nem estica o desenho. Ela nasce opaca: k e s só mudam a largura
    const a = this.ua = { t: u.t, k: { value: 0 }, s: { value: 0 }, v: { value: 0 }, C: { value: PECAS.map(() => new THREE.Vector3(0, 0, 1)) }, M: { value: PECAS.map(() => new THREE.Vector4(9, 0, 0, 9)) } }, CORPO = `uniform vec3 C[${PECAS.length}]; uniform vec4 M[${PECAS.length}];
      float toque(vec2 q){ float D=9.; for(int i=0;i<${PECAS.length};i++){ vec2 p=q-C[i].xy,e=vec2(dot(p,M[i].xy),dot(p,M[i].zw)); float l=length(e),d=l*(l-1.)/max(length(M[i].xy*e.x+M[i].zw*e.y),1e-4)+C[i].z*.4,h=clamp(.5+.5*(D-d)/.05,0.,1.); D=mix(D,d,h)-.05*h*(1.-h); }
        float L=(.1+.05*s+.05*v)*k; return smoothstep(L,-.02,D+(ns(w*6.+t*.35)-.5)*.07+(1.-k)*.12); }`;
    this.anel = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8, 56, 56).rotateX(-Math.PI / 2), mat(a, `uniform float v,t,k,s; varying vec2 q,w; ${RUIDO} ${CORPO} void main(){ q=position.xz; w=(modelMatrix*vec4(position,1.)).xz; float h=toque(q); vec3 p=position; p.y=.018+h*(.035+.03*v)*(.4+ns(w*7.-t*.8)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      `uniform float v,t,k,s; varying vec2 q,w; ${RUIDO} ${CORPO} void main(){ float f=toque(q),n=bolhas(w*vec2(11.,10.)+vec2(sin(t*.5)*.6,-t*.5)); float a=smoothstep(.36,.62,f*.95+(n-.5)*.75)*smoothstep(0.,.12,f); gl_FragColor=vec4(mix(vec3(.7,.9,.98),vec3(1.),smoothstep(.3,.65,n+f*.25)),a*.86); }`)); this.anel.renderOrder = 1;
    // pulo na água: uma coroa de espuma que sobe e cai e uma mancha que se abre no mar. uv.x: volta; uv.y: do centro à borda ou do pé ao alto; alto: 1 na coroa. n: nascimento, força e semente. Some abrindo buracos, sem ficar transparente
    const g2 = new THREE.BufferGeometry(), ps = [], uv = [], al = [], id = [], VO = 48, AN = 7; for (const c of [0, 1]) { const b0 = ps.length / 3; for (let j = 0; j <= AN; j++) for (let i = 0; i <= VO; i++) { ps.push(0, 0, 0); uv.push(i / VO, j / AN); al.push(c); if (i < VO && j < AN) { const n = b0 + j * (VO + 1) + i; id.push(n, n + 1, n + VO + 1, n + 1, n + VO + 2, n + VO + 1); } } }
    g2.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setAttribute('alto', new THREE.Float32BufferAttribute(al, 1)); g2.setIndex(id); this.nasce = new THREE.InstancedBufferAttribute(new Float32Array(12).fill(-99), 3); g2.setAttribute('n', this.nasce);
    this.salpico = new THREE.InstancedMesh(g2, mat({ t: u.t }, `attribute float alto; attribute vec3 n; uniform float t; varying vec4 o; varying vec3 c; ${RUIDO} void main(){ float F=n.y,i=(t-n.x)/(.75+.35*F),a=uv.x*6.28318; vec2 d=vec2(cos(a),sin(a)); float x=clamp(i,0.,1.),R=(.3+(.75+.6*F)*(1.-(1.-x)*(1.-x))),y=.02,r=uv.y*R*(.82+.5*ns(d*2.6+n.z)*(.6+.4*ns(d*7.+n.z))); o=vec4(uv.y,i,alto,F);
        if(alto>.5){ float bico=.45+.9*ns(d*3.2+n.z),z=clamp(i*1.7,0.,1.),H=(.35+.75*F)*bico*4.*z*(1.-z); r=(.24+(.4+.35*F)*z)*(1.+uv.y*(.35+.3*bico)*z); y=.02+uv.y*H; o.y=z; } vec3 p=vec3(d.x*r,y,d.y*r); c=vec3(alto>.5?d*3.5:d*r*2.6,n.z+(alto>.5?uv.y*3.:0.)); gl_Position=projectionMatrix*viewMatrix*(modelMatrix*instanceMatrix*vec4(p,1.)); }`,
      `uniform float t; varying vec4 o; varying vec3 c; ${RUIDO} void main(){ if(o.y<0.||o.y>=1.) discard; float n=bolhas(c.xy*3.+vec2(c.z,c.z*1.7)),f; if(o.z>.5) f=(1.-o.x*.55)*(1.05-o.y*o.y*.95); else { float b=smoothstep(.45,.88,o.x)*smoothstep(1.,.9,o.x); f=max(b,(1.-o.y)*.75*smoothstep(1.,.8,o.x))*(1.08-o.y*.95); }
        float a=smoothstep(.36,.5,f*.95+(n-.5)*.9)*smoothstep(0.,.1,f); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(.72,.92,.98),vec3(1.),smoothstep(.3,.62,n+f*.2)),a*.88); }`), 4); this.qual = 0; this.jorro = 0; this.salpico.renderOrder = 1;
    for (const m of [this.anel, this.saia, this.fita, this.salpico]) { m.frustumCulled = false; m.layers.set(1); scene.add(m); }
  }
  // B: a prancha (veja player.js); sp: velocidade. O tempo é próprio, para que em pausa nada ande
  update(dt, P, B, sp) {
    this.t += dt; const u = this.u, on = !!B && B.k > .3 && P.onWater && P.grounded, V = Math.min(1, sp / 14); u.t.value = this.t % 600; if (this.t > 600) { this.t = 0; this.a.array.fill(-99); this.nasce.array.fill(-99); this.a.needsUpdate = this.nasce.needsUpdate = true; }
    u.k.value += ((on ? 1 : 0) - u.k.value) * (1 - Math.exp(-10 * dt)); u.v.value += (V - u.v.value) * (1 - Math.exp(-6 * dt)); this.saia.visible = u.k.value > .02;
    if (this.saia.visible && B) { const s = Math.sin(B.yaw), c = Math.cos(B.yaw); this.saia.position.set(P.pos.x - s * .1, 0, P.pos.z - c * .1); this.saia.rotation.y = B.yaw; u.b.value.set(P.pos.y + .04 + B.y, Math.sin(B.pitch), Math.sin(B.roll)); }
    // toda queda no mar espirra, mesmo de baixo; pular de dentro dele também, menos
    const mar = P.onWater && P.grounded; if (mar && this.ar) this.espirra(P.pos.x, P.pos.z, Math.min(1, .4 + Math.max(0, -this.vy - 6) / 18)); else if (!mar && this.mar && P.vel.y > 3) this.espirra(P.pos.x, P.pos.z, .25); this.mar = mar; this.ar = !P.grounded; if (this.ar) this.vy = P.vel.y; this.jorro -= dt; this.salpico.visible = this.jorro > 0;
    const sea = P.onWater && P.grounded && P.adrift && !P.dead, a = this.ua, e = 1 - Math.exp(-6 * dt); { const q = sea ? 1 : 0; a.k.value += (q - a.k.value) * e; a.s.value += (P.sunk - a.s.value) * e; a.v.value += (Math.min(1, sp / 9) - a.v.value) * e; this.anel.visible = a.k.value > .02; if (this.anel.visible) { this.anel.position.set(P.pos.x, 0, P.pos.z); this.contorno(P, dt); } }
    // o último ponto anda colado na rabeta; a cada PASSO ele fica no lugar e nasce outro
    if (sea && sp > .5) this.rumo = Math.atan2(-P.vel.x, -P.vel.z); // sem prancha, o rastro sai de trás do corpo, com metade da largura
    if (on || (sea && a.k.value > .05)) { const yaw = on ? B.yaw : this.rumo || 0, giro = on ? Math.min(1, Math.abs(B.roll) * 2) : 0, L = on ? .75 : .2, U = on ? V : Math.min(1, sp / 7) * .62 * a.k.value, s = Math.sin(yaw), c = Math.cos(yaw), x = P.pos.x + s * L, z = P.pos.z + c * L, F = U * U * (3 - 2 * U), novo = !this.last || Math.hypot(x - this.last.x, z - this.last.z) > 4; if (novo) { this.anda(); this.poe(x, z, c, -s, 0, 0); this.last = { x, z }; this.anda(); } if (Math.hypot(x - this.last.x, z - this.last.z) > PASSO) { this.poe(x, z, c, -s, F, giro); this.last = { x, z }; this.anda(); } this.poe(x, z, c, -s, F, giro); this.vivo = VIDA; }
    else { this.last = null; this.vivo -= dt; } this.fita.visible = this.vivo > 0;
  }
  espirra(x, z, f) { const i = this.qual = (this.qual + 1) % 4; this.salpico.setMatrixAt(i, new THREE.Matrix4().setPosition(x, 0, z)); this.nasce.setXYZ(i, this.t, f, Math.random() * 40); this.salpico.instanceMatrix.needsUpdate = this.nasce.needsUpdate = true; this.jorro = 1.2; }
  // corta cada peça na altura da água (y = 0). As peças são torneadas: o raio no corte sai do perfil da própria geometria, e a inclinação alonga o corte
  contorno(P, dt) {
    P.rig.root.updateMatrixWorld(true); const { C, M } = this.ua, e = 1 - Math.exp(-9 * dt);
    PECAS.forEach((nome, i) => {
      const o = P.rig.parts[nome], m = o.matrixWorld.elements, f = perfil(o.geometry), c = C.value[i], r = (this.raios ||= PECAS.map(() => [.01, .01, 1]))[i], yy = m[5] < 0 ? Math.min(m[5], -.35) : Math.max(m[5], .35), y = -m[13] / yy, toca = y > f.y0 - (i < 4 ? .1 : 0) && y < f.y1; // a folga de .1 embaixo pega a sola pousada na água e o vão entre as pernas e o tronco
      const h = Math.min(f.y1, Math.max(f.y0 + .06, y)), n = Math.min(PASSOS - 1, (h - f.y0) / (f.y1 - f.y0) * PASSOS | 0); r[0] += ((toca ? f.x[n] : .01) - r[0]) * e; r[1] += ((toca ? f.z[n] : .01) - r[1]) * e; r[2] += ((toca ? 0 : 1) - r[2]) * e;
      c.set(m[12] + m[4] * h - P.pos.x, m[14] + m[6] * h - P.pos.z, r[2]); const eixo = (x, y, z, r) => { const t = Math.hypot(x, y, z), l = Math.hypot(x, z) || 1e-3, g = Math.max(l / t, .6) / (l * t * r); return [x * g, z * g]; }; M.value[i].set(...eixo(m[0], m[1], m[2], r[0]), ...eixo(m[8], m[9], m[10], r[1])); // no máximo 1,7 vez mais longo, para um braço deitado não virar uma faixa
    });
  }
  // a fita é uma fila: cheia, descarta o ponto mais antigo
  anda() { if (this.i < N - 1) { this.i++; return; } for (const [A, n] of [[this.p, 6], [this.d, 4], [this.a, 6]]) { A.array.copyWithin(0, n); A.needsUpdate = true; } }
  poe(x, z, dx, dz, f, g) { for (let i = this.i; i < N; i++) for (const s of [0, 1]) { const n = i * 2 + s; this.p.setXYZ(n, x, 0, z); this.d.setXY(n, dx * f, dz * f); this.a.setXYZ(n, this.t, s * 2 - 1, g); } this.p.needsUpdate = this.d.needsUpdate = this.a.needsUpdate = true; }
}
