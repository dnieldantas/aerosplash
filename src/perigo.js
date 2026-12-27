/* Cor dos avisos de ataque, a mesma no jogo inteiro: quanto mais vida o golpe tira, mais vermelho e mais forte.
   De 12 pontos para baixo é um coral claro; de 42 para cima, vermelho puro. Todo aviso novo (marca no chão, faixa ou linha de mira) passa o dano real, já com a força da onda e do elite */
const FRACO = [1, .4, .27], FORTE = [1, 0, .012], vec = c => `vec3(${c.map(x => x.toFixed(3))})`;
export const perigoDe = dano => Math.min(1, Math.max(0, (dano - 12) / 30));
// para materiais comuns, como as linhas de mira
export const pintaAviso = (cor, dano) => { const k = Math.sqrt(perigoDe(dano)); return cor.setRGB(...FRACO.map((x, i) => x + (FORTE[i] - x) * k)); };
// para shaders: p é o perigo, de 0 a 1; aviso(p, brilho) dá a cor, e o brilho clareia menos os golpes fortes
export const AVISO = `uniform float p; vec3 aviso(float p,float b){ return mix(mix(${vec(FRACO)},${vec(FORTE)},sqrt(p)),vec3(1.,.93,.85),b*(1.-.72*p)); }`;
