/* Entradas em cena. Uma nascente se abre no chão, na cor de quem vem, e a pessoa vê de longe onde o inimigo vai surgir.
   abre() devolve a nascente; quem a abriu chama fecha() quando termina de sair. som: 1 troca a água por ondas de som (cães). */
import * as THREE from 'three';
import { NOISE, groundAt, nt, uTime } from './world.js';

const AN = 10, SETOR = 40, UP = new THREE.Vector3(0, 1, 0);
const discoGeo = () => { // anéis em volta do centro; a altura de cada ponto é refeita para seguir o chão
  const g = new THREE.BufferGeometry(), n = (AN + 1) * (SETOR + 1), u = new Float32Array(n * 2), ix = []; for (let i = 0, q = 0; i <= AN; i++) for (let j = 0; j <= SETOR; j++, q++) { const a = j / SETOR * Math.PI * 2; u[q * 2] = Math.cos(a) * i / AN; u[q * 2 + 1] = Math.sin(a) * i / AN; if (i < AN && j < SETOR) { const b = q + SETOR + 1; ix.push(q, q + 1, b, b, q + 1, b + 1); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(ix); return g;
};
const luzGeo = new THREE.CylinderGeometry(1, .82, 1, 40, 1, true).translate(0, .5, 0);
export class Entradas {
  constructor(scene, lawn, N = 14) {
    this.lawn = lawn; this.l = Array.from({ length: N }, () => {
      const u = { k: { value: 0 }, f: { value: 0 }, som: { value: 0 }, cor: { value: new THREE.Color() }, uTime, nt };
      const disco = new THREE.Mesh(discoGeo(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: u,
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 u; uniform float k,f,som,uTime; uniform vec3 cor; ${NOISE}
          void main(){ float d=length(u)/max(k,.001); if(d>1.)discard; vec3 c; float a;
            if(som<.5){ float g=uTime*1.7+3.2*(1.-d),s=sin(g),o=cos(g); vec2 q=mat2(o,-s,s,o)*u; float n=noise(q*4.+7.)*.6+noise(q*9.+3.)*.4;
              c=mix(cor*.2+vec3(0.,.07,.15),mix(cor,vec3(.3,.85,1.),.25)*1.1,smoothstep(.1,.95,d+(n-.5)*.5)); c+=vec3(.8,1.,1.)*(smoothstep(.6,.78,n)*.55*d+smoothstep(.08,.0,abs(d-.92))*.6+pow(max(0.,1.-length(u/max(k,.001)-vec2(-.32,-.38))*2.6),2.)*.45); a=(.55+.35*(1.-d))*smoothstep(1.,.9,d)+.3*smoothstep(.08,.0,abs(d-.92)); }
            else { float o=.5+.5*sin(d*20.-uTime*13.),h=fract(uTime*1.6),t=atan(u.y,u.x)*24./6.28318,b=step(.22,fract(t)),e=.62+.34*noise(vec2(floor(t)*3.7,floor(uTime*11.))); c=cor*(.25+o*o*1.1)+vec3(1.)*smoothstep(.07,.0,abs(d-h))*(1.-h); c+=cor*1.6*b*step(.6,d)*step(d,e); a=(.5+.4*o)*smoothstep(1.,.94,d); }
            gl_FragColor=vec4(c,a*f); }` }));
      const luz = new THREE.Mesh(luzGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
        vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 p; uniform float f,som,uTime; uniform vec3 cor; ${NOISE} void main(){ float n=noise(vec2(p.x*5.+p.z*3.,p.y*2.-uTime*3.)),y=1.-p.y; gl_FragColor=vec4(mix(cor,vec3(.5,.9,1.),.35)*y*y*y*(.12+n*.3)*mix(1.,.6+.6*sin(p.y*26.-uTime*16.),som)*f,1.); }` }));
      for (const m of [disco, luz]) { m.frustumCulled = false; m.visible = false; m.layers.set(1); m.renderOrder = m === disco ? 1 : 3; scene.add(m); }
      return { u, disco, luz, on: false, t: 0, fim: -1, R: 1, x: 0, z: 0, y: 0, alt: 5 };
    });
    for (const o of this.l.slice(0, 1)) { o.disco.visible = o.luz.visible = true; o.aquece = true; } // desenhada sem tamanho no carregamento, para compilar antes da partida
  }
  abre({ x, y, z, R, cor, som = 0, alt = 5 }) {
    const o = this.l.find(o => !o.on) || this.l.reduce((a, b) => a.t > b.t ? a : b); Object.assign(o, { on: true, t: 0, fim: -1, R, x, y, z, alt, aquece: false }); o.u.cor.value.set(cor); o.u.som.value = som; const p = o.disco.geometry.attributes.position, v = o.disco.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) { const X = x + v.getX(i) * R, Z = z + v.getY(i) * R, h = groundAt(X, Z, y + .8).h; p.setXYZ(i, X, Math.max(y - 1.2, h) + .07, Z); } p.needsUpdate = true;
    o.luz.position.set(x, y, z); o.disco.visible = o.luz.visible = true; o.fecha = () => { if (o.fim < 0) o.fim = 0; }; this.lawn?.stamp(x, z, R * 1.15, .95, 0, 0, 3); this.pinta(o); return o;
  }
  pinta(o) {
    const a = Math.min(1, o.t / .32), e = 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2, s = o.fim < 0 ? 0 : Math.min(1, o.fim / .45); o.u.k.value = Math.max(0, e) * (1 - s * s); o.u.f.value = 1 - s ** 3; const r = o.R * .92 * o.u.k.value; o.luz.scale.set(r + .001, o.alt * Math.min(1, o.t / .22) * (1 - s) + .001, r + .001);
  }
  update(dt) { for (const o of this.l) { if (o.aquece) { o.aquece = false; o.disco.visible = o.luz.visible = false; } if (!o.on) continue; o.t += dt; if (o.fim >= 0) o.fim += dt; else if (o.t > 8) o.fim = 0; if (o.fim > .45) { o.on = o.disco.visible = o.luz.visible = false; continue; } this.pinta(o); } }
  clear() { for (const o of this.l) o.on = o.disco.visible = o.luz.visible = false; }
}
