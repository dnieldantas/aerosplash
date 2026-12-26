# Classificação de dificuldade

A régua é um jogador simulado que mira, desvia, busca cura e usa os power-ups esperados para a onda. O número é quantas
**vidas cheias** ele perde para limpar a onda. Ele joga pior que uma pessoa: serve para comparar ondas entre si, não para prever em qual delas alguém morre.

| Nível | Vidas perdidas | Onde deve ficar |
| --- | --- | --- |
| Leve | até 0,5 | ondas 1 a 4 e 6 |
| Médio | 0,5 a 1,5 | chefe da 5, ondas 7 e 8 |
| Difícil | 1,5 a 3 | ondas 9 e 11 a 14 |
| Muito difícil | 3 a 6 | chefes da 10 e da 15, ondas 16 a 19 |
| Extremo | acima de 6 | chefe da 20 em diante |

## Regras da curva

- **Serra, não rampa.** A tensão sobe até o chefe e cai na onda seguinte, que usa 75% do orçamento.
- **O chefe fica pelo menos um nível acima** da faixa de ondas normais em volta. A dificuldade vem dele, não da escolta (poucos inimigos, no máximo cinco em campo contando o chefe, sem Colosso).
- **Gigante em fúria**: na metade da vida, atira 25% mais rápido e anda 15% mais rápido.
- **Elites aos poucos**: no máximo 12% da onda 7, até 66% a partir da 34. Rodadas só de elites a partir da 17, com até seis em campo. Escudeiro nunca é blindado.
- **Rodadas temáticas** têm tamanho máximo próprio (`n` em `ESPECIAIS`) e nunca caem na onda de respiro. Eram elas que causavam os picos.
- **Driplings**: poucos ao mesmo tempo. Dez saltando juntos não deixam saída.
- **Recurso novo**: se uma onda subir de nível sozinha, corrigir a composição dela antes de mexer nas curvas gerais.

## Outros jogos de horda

Crescimento em relação à primeira onda, calculado com as fórmulas publicadas:

| | Vida, onda 10 | Vida, onda 20 | Dano, onda 10 | Dano, onda 20 |
| --- | --- | --- | --- | --- |
| Call of Duty Zombies (clássico) | 7,0x | 18x | não pesquisado | não pesquisado |
| Brotato (Charger) | 6,6x | 12,9x | 8,7x | 17x |
| AeroSplash | 1,6x | 2,7x | 1,3x | 1,7x |

Neles o jogador compra ou melhora armas o tempo todo. Aqui são oito power-ups até a onda 20, então a vida e o dano precisam
crescer menos; o resto da dificuldade vem de quantidade, tipos novos, elites e chefes.

O acaso pesa muito (a mesma onda pode variar várias vezes): use a mediana de pelo menos três partidas. Ondas normais acima da 19 ainda não foram medidas.

Fontes: [rodadas do CoD Zombies](https://randomonialand.fandom.com/wiki/Spookystorm%27s_Guide_to_Black_Ops_Zombies), [inimigos do Brotato](https://brotato.wiki.spellsandguns.com/Enemies).
