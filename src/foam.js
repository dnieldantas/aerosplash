// Espuma no mar. De quem afunda: um anel que ferve em volta do corpo. Da prancha: a saia esconde a linha onde o casco entra na água, e o rastro fica no mar, abre e se desfaz.
import * as THREE from 'three';

const N = 96, PASSO = .42, VIDA = 1.9; // pontos do rastro, metros entre eles e segundos até sumir
const RUIDO = `float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
  float bolhas(vec2 p){ return ns(p)*.5+ns(p*2.3+7.)*.3+ns(p*5.1+3.)*.2; }`;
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
    // anel de quem afunda: s é quanto já afundou. O ruído escorre para fora em duas camadas que se revezam, sem emenda; duas ondas se abrem a cada ciclo
    const a = this.ua = { t: u.t, k: { value: 0 }, s: { value: 0 }, m: { value: new THREE.Vector2() } }; this.anel = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), mat(a, 'varying vec2 q; void main(){ q=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      `uniform float t,k,s; uniform vec2 m; varying vec2 q; ${RUIDO}
      float renda(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=vec2(x,y),o=vec2(hs(i+c),hs(i+c+17.3)); float d=length(c+.5+.38*sin(t*.9+6.28*o)-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; } // distância até a parede entre duas bolhas
      float veu(vec2 p,float e){ return max(smoothstep(e,e*.25,renda(p*5.)),smoothstep(e*1.1,e*.3,renda(p*11.+4.))*.75); }
      void main(){ vec2 p=q+m*smoothstep(.2,1.4,length(q)); float r=length(p),A=fract(t*.4),B=fract(t*.4+.5),R=.5+s*.16+(ns(p*4.+t*.6)-.5)*.3,f=smoothstep(R+.5,R-.12,r); for(int i=0;i<2;i++){ float w=fract(t*.5+float(i)*.5); f=max(f,smoothstep(.12,.0,abs(r-.55-w*1.2+(ns(p*3.)-.5)*.2))*(1.-w)*.6); }
        if(f<.02) discard; float e=.06+.34*f*f,n=mix(veu(p*(1.25-A*.45)+floor(t*.4)*3.1,e),veu(p*(1.25-B*.45)+floor(t*.4+.5)*3.1+9.,e),abs(A*2.-1.)),junto=smoothstep(.75,1.,f)*bolhas(p*9.-t*.3); // junto do corpo ela é mais cheia
        gl_FragColor=vec4(mix(vec3(.78,.94,1.),vec3(1.),n),min(1.,n*smoothstep(0.,.5,f)*.8+junto*.45)*k*.85); }`)); this.anel.renderOrder = 1; this.anel.position.y = .02;
    for (const m of [this.anel, this.saia, this.fita]) { m.frustumCulled = false; m.layers.set(1); scene.add(m); }
  }
  // B: a prancha (veja player.js); sp: velocidade. O tempo é próprio, para que em pausa nada ande
  update(dt, P, B, sp) {
    this.t += dt; const u = this.u, on = !!B && B.k > .3 && P.onWater && P.grounded, V = Math.min(1, sp / 14); u.t.value = this.t % 600; if (this.t > 600) { this.t = 0; this.a.array.fill(-99); this.a.needsUpdate = true; }
    u.k.value += ((on ? 1 : 0) - u.k.value) * (1 - Math.exp(-10 * dt)); u.v.value += (V - u.v.value) * (1 - Math.exp(-6 * dt)); this.saia.visible = u.k.value > .02;
    if (this.saia.visible && B) { const s = Math.sin(B.yaw), c = Math.cos(B.yaw); this.saia.position.set(P.pos.x - s * .1, 0, P.pos.z - c * .1); this.saia.rotation.y = B.yaw; u.b.value.set(P.pos.y + .04 + B.y, Math.sin(B.pitch), Math.sin(B.roll)); }
    { const a = this.ua, sea = P.onWater && P.grounded && P.adrift && !P.dead, q = sea ? Math.min(1, Math.max(0, (P.soak - .12) / .3)) : 0, e = 1 - Math.exp(-(sea ? 5 : 3) * dt); a.k.value += (q - a.k.value) * e; a.s.value += (P.sunk - a.s.value) * e; a.m.value.x += (P.vel.x * .05 - a.m.value.x) * e; a.m.value.y += (P.vel.z * .05 - a.m.value.y) * e; this.anel.visible = a.k.value > .02; if (sea) { this.anel.position.x = P.pos.x; this.anel.position.z = P.pos.z; } }
    // o último ponto anda colado na rabeta; a cada PASSO ele fica no lugar e nasce outro
    if (on) { const s = Math.sin(B.yaw), c = Math.cos(B.yaw), x = P.pos.x + s * .75, z = P.pos.z + c * .75, F = V * V * (3 - 2 * V), novo = !this.last || Math.hypot(x - this.last.x, z - this.last.z) > 4; if (novo) { this.anda(); this.poe(x, z, c, -s, 0, 0); this.last = { x, z }; this.anda(); } if (Math.hypot(x - this.last.x, z - this.last.z) > PASSO) { this.poe(x, z, c, -s, F, Math.min(1, Math.abs(B.roll) * 2)); this.last = { x, z }; this.anda(); } this.poe(x, z, c, -s, F, Math.min(1, Math.abs(B.roll) * 2)); this.vivo = VIDA; }
    else { this.last = null; this.vivo -= dt; } this.fita.visible = this.vivo > 0;
  }
  // a fita é uma fila: cheia, descarta o ponto mais antigo
  anda() { if (this.i < N - 1) { this.i++; return; } for (const [A, n] of [[this.p, 6], [this.d, 4], [this.a, 6]]) { A.array.copyWithin(0, n); A.needsUpdate = true; } }
  poe(x, z, dx, dz, f, g) { for (let i = this.i; i < N; i++) for (const s of [0, 1]) { const n = i * 2 + s; this.p.setXYZ(n, x, 0, z); this.d.setXY(n, dx * f, dz * f); this.a.setXYZ(n, this.t, s * 2 - 1, g); } this.p.needsUpdate = this.d.needsUpdate = this.a.needsUpdate = true; }
}
