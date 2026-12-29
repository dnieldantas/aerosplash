/* Vidro das miras. A retícula é desenhada dentro da lente, em luz própria (nas miras abertas) ou gravada nela (nas lunetas), e não por cima da tela:
   assim ela some atrás da borda, brilha de verdade e fica sempre no eixo do tiro, como num colimador, enquanto a arma balança em volta. */
import * as THREE from 'three';
import { liveEnv } from './world.js';

const TIPO = { dot: 0, holo: 1 }, MEIA = { dot: [.0352, .0352], holo: [.039, .031] }; // metade da largura e da altura de cada vidro
// olho: altura do centro do vidro na peça; acesa: só a da arma que está diante do olho mostra a retícula
export const vidroAberto = (tipo, olho, acesa = 0) => {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: { liveEnv, tipo: { value: TIPO[tipo] }, olho: { value: olho }, meia: { value: new THREE.Vector2(...MEIA[tipo]) }, acesa: { value: acesa }, T: { value: 1 }, falta: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec3 vV,vW,vN; varying vec2 vP; uniform float olho; uniform vec2 meia; void main(){ vP=(position.xy-vec2(0.,olho))/meia; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*vec3(0.,0.,1.)); vV=(viewMatrix*w).xyz; gl_Position=projectionMatrix*vec4(vV,1.); }',
    fragmentShader: `varying vec3 vV,vW,vN; varying vec2 vP; uniform samplerCube liveEnv; uniform float tipo,acesa,T; uniform vec2 falta;
    float grao(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453); }
    float traco(float d,float w,float px){ return 1.-smoothstep(w-px,w+px,abs(d)); }
    void main(){ vec3 v=normalize(vW-cameraPosition); float frente=dot(v,vN); // positivo: visto pela frente da arma
      float e=tipo<.5?length(vP):pow(pow(abs(vP.x),6.)+pow(abs(vP.y),6.),1./6.), borda=smoothstep(.8,1.,e);
      if(frente>0.){ vec3 r=textureLod(liveEnv,reflect(v,-vN),1.5).rgb; gl_FragColor=vec4((r*vec3(1.05,.42,.2)+vec3(.05,.01,.02))*.62,.7); return; } // o tratamento da lente devolve luz avermelhada para quem está na mira
      vec3 r=textureLod(liveEnv,reflect(v,vN),2.).rgb; float f=.012+.10*borda*smoothstep(-.4,.9,vP.y-vP.x*.4); vec3 c=r*vec3(.55,.8,1.)*f; float a=.03+.3*borda*borda; // vidro limpo: quase nada no meio, um pouco mais escuro na borda
      if(acesa>.5){ vec2 x=vV.xy/-vV.z/T-falta; float d=length(x),px=max(fwidth(d),1e-5)*.7,n=0.,halo=0.;
        if(tipo<.5){ float t=atan(x.y,x.x),R=.0115*(1.+.05*sin(t*3.+.6)+.035*sin(t*5.)); n=1.-smoothstep(R-px,R+px,d); halo=.42*exp(-d*d/3.4e-4)+.05*exp(-d/.03)+.05*exp(-dot(x-vec2(.017,.024),x-vec2(.017,.024))/6e-5); } // diodo: miolo claro, contorno um pouco irregular e um segundo reflexo fraco no vidro
        else { float anel=traco(d-.088,.0026,px),risco=(traco(x.x,.0026,px)+traco(x.y,.0026,px))*step(.088,d)*(1.-smoothstep(.112-px,.112+px,d)); n=max(max(anel,min(1.,risco)),1.-smoothstep(.0052-px,.0052+px,d)); n*=.62+.6*grao(x*430.+vP*9.); halo=.16*exp(-abs(d-.088)/.007)+.2*exp(-d*d/1.2e-4); } // laser: a luz tem um grão fino que cintila quando a arma mexe
        vec3 luz=mix(vec3(1.05,.0,.0),vec3(1.25,.1,.05),n*smoothstep(.007,.0,d)); c=c*(1.-n)+luz*n+vec3(1.1,.02,.01)*halo; a=max(a,max(n*.98,min(.8,halo*1.5))); }
      gl_FragColor=vec4(c,a); }` });
  m.userData.mira = tipo; return m;
};
const feitos = {}; export const vidroDe = (tipo, olho) => feitos[tipo] ||= vidroAberto(tipo, olho); // o das armas vistas de fora, sem retícula

/* Retículas gravadas das lunetas, em raios de lente a partir do eixo do tiro. Devolve a tinta em .a e a luz em .rgb.
   0: fio fino com marcas a cada passo e ponto aceso no meio; 1 (ACOG): divisa acesa com a ponta no alvo e escada embaixo */
export const GRAVADA = `
  float faixa(float d,float w,float px){ return 1.-smoothstep(w-px,w+px,abs(d)); }
  float entre(float v,float a,float b,float px){ return smoothstep(a-px,a+px,v)*(1.-smoothstep(b-px,b+px,v)); }
  vec4 gravada(vec2 x,float tipo){ float px=max(fwidth(x.y),1e-5)*.75,fio=max(.0032,px*.75),d=length(x); vec2 q=abs(x); float t=0.; vec3 luz=vec3(0.);
    if(tipo<.5){ float m=max(q.x,q.y),o=min(q.x,q.y); t=faixa(o,fio,px)*entre(m,.032,.5,px); t=max(t,faixa(o,mix(fio,.017,smoothstep(.46,.52,m)),px)*entre(m,.46,1.2,px));
      float k=clamp(floor(m/.075+.5),1.,6.),g=mod(k,2.)<.5?.021:.012; t=max(t,faixa(m-k*.075,fio,px)*(1.-smoothstep(g-px,g+px,o)));
      float R=.013; luz=mix(vec3(1.05,.0,.0),vec3(1.25,.1,.05),smoothstep(R,.0,d))*(1.-smoothstep(R-px,R+px,d))+vec3(.9,.02,.01)*.45*exp(-d*d/6e-4); }
    else { float y=-x.y,s=abs(y-q.x*1.45)/1.761,ch=(1.-smoothstep(.0125-px,.0125+px,s))*entre(y,-.03,.115,px); luz=vec3(1.1,.0,.0)*ch+vec3(.9,.02,.01)*.3*exp(-abs(y-q.x*1.45)/.03)*entre(y,-.06,.15,.03);
      t=faixa(x.x,fio,px)*entre(y,.15,.56,px); for(int i=0;i<4;i++){ float f=float(i); t=max(t,faixa(y-.21-f*.1-f*f*.006,fio,px)*(1.-smoothstep(.07-f*.014-px,.07-f*.014+px,q.x))); }
      t=max(t,faixa(x.y,mix(fio,.013,smoothstep(.5,.6,q.x)),px)*entre(q.x,.42,1.2,px)); }
    return vec4(luz,t*.95); }`;
