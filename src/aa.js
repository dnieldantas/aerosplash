// Suavização leve de serrilhado: 5 leituras para achar a borda e 4 ao longo dela (a versão completa custa bem mais no vídeo integrado).
export const LightAA = {
  uniforms: { tDiffuse: { value: null }, px: { value: null } },
  vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform vec2 px; const vec3 L=vec3(.299,.587,.114);
  void main(){ vec3 m=texture2D(tDiffuse,u).rgb; float a=dot(texture2D(tDiffuse,u+vec2(-.5,-.5)*px).rgb,L),b=dot(texture2D(tDiffuse,u+vec2(.5,-.5)*px).rgb,L),c=dot(texture2D(tDiffuse,u+vec2(-.5,.5)*px).rgb,L),d=dot(texture2D(tDiffuse,u+vec2(.5,.5)*px).rgb,L),e=dot(m,L);
    float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d))); if(hi-lo<max(.03,hi*.09)){ gl_FragColor=vec4(m,1.); return; }
    vec2 g=vec2((c+d)-(a+b),(a+c)-(b+d)); float r=max((a+b+c+d)*.03,.008),k=1./(min(abs(g.x),abs(g.y))+r); g=clamp(g*k,-8.,8.)*px;
    vec3 A=.5*(texture2D(tDiffuse,u+g*(1./3.-.5)).rgb+texture2D(tDiffuse,u+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tDiffuse,u-g*.5).rgb+texture2D(tDiffuse,u+g*.5).rgb); float l=dot(B,L);
    gl_FragColor=vec4(l<lo||l>hi?A:B,1.); }`,
};
