// Cor dos avisos no chão: quanto mais vida o golpe tira, mais vermelho e mais forte. De 12 pontos para baixo é um coral claro; de 42 para cima, vermelho puro
export const perigoDe = dano => Math.min(1, Math.max(0, (dano - 12) / 30));
// nos shaders: p é o perigo, de 0 a 1; aviso(p, brilho) dá a cor, e o brilho clareia menos os golpes fortes
export const AVISO = 'uniform float p; vec3 aviso(float p,float b){ return mix(mix(vec3(1.,.40,.27),vec3(1.,.0,.012),sqrt(p)),vec3(1.,.93,.85),b*(1.-.72*p)); }';
