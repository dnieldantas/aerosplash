<p align="center"><img src="assets/logo.png" alt="AeroSplash" width="520"></p>

<p align="center">Um jogo de tiro com água em uma ilha brilhante de vidro, grama e céu azul.</p>

![Tela inicial do AeroSplash](docs/menu.jpg)

Você defende uma ilha no estilo **Frutiger Aero** contra ondas de inimigos feitos de vidro e líquido. Corre pelas paredes, dá pulo duplo, escolhe power-ups e enfrenta um chefe a cada 5 ondas. O objetivo é durar o máximo possível e bater o seu recorde.

O jogo está em desenvolvimento, e os textos dentro dele são em inglês.

## Baixar e jogar

### Windows

1. Abra a página de [**versões**](https://github.com/dnieldantas/aerosplash/releases/latest) e baixe `AeroSplash-Windows.exe`.
2. Abra o arquivo. O Windows pode mostrar um aviso azul, porque o jogo ainda não tem assinatura digital. Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. O jogo se instala sozinho e cria um atalho com a logo na área de trabalho. Nas próximas vezes, é só abrir por ele.

Para remover, use **Configurações > Aplicativos**, como em qualquer programa.

### Linux

1. Na mesma página de [**versões**](https://github.com/dnieldantas/aerosplash/releases/latest), baixe `AeroSplash-Linux.AppImage`.
2. Nas propriedades do arquivo, permita que ele seja executado como programa.
3. Abra com dois cliques.

O jogo é pesado para a placa de vídeo. Se estiver lento, feche outros programas e, em um notebook, ligue na tomada.

## Como jogar

1. Quebre todos os inimigos da onda para chamar a próxima.
2. **A água é a sua munição.** Ela volta sozinha quando você para de atirar, e mais rápido no mar. Mas cuidado: no mar você afunda aos poucos e pode se afogar.
3. **Procure as cruzes verdes** para recuperar vida. São no máximo três por onda, e o facho de luz mostra onde elas estão. Terminar uma onda também devolve metade da vida que falta.
4. **Mire na cabeça** para causar mais dano.
5. **Quebre os tanques** de vidro: a água se espalha pelo chão, recarrega você e empurra quem estiver nela.

![Combate contra inimigos de vidro](docs/combate.jpg)

### Controles

| Tecla | Ação |
| --- | --- |
| `W` `A` `S` `D` | Andar |
| Mouse ou setas | Virar a câmera |
| Clique ou `Enter` | Atirar |
| Botão direito ou `X` | Mirar |
| `V` (controle: direcional para cima) | Alternar a mira entre primeira e terceira pessoa |
| `Espaço` | Pular; no ar, pula de novo; segurado, plana |
| `Shift` | Impulso |
| `C` | Deslizar |
| `1` / `2` ou roda do mouse | Arma primária / secundária |
| `F` / `G` | Jogar o letal / o tático |
| `Q` | Trocar a arma de mão |
| `Esc` | Pausar |
| `F11` | Tela cheia |

Para **correr na parede**, pule de lado contra ela. Pule de novo para se lançar para longe. Em **Settings** você muda todas as teclas e botões do controle (até dois por ação), sensibilidade, campo de visão, imagem e volumes. **Graphics quality** (Low, Medium ou High) troca qualidade por fluidez; em placa integrada o jogo começa no Medium. Em **Customize**, a cor do personagem é livre; os acessórios estão desligados por enquanto.

### Armas

Você leva duas, as do seu loadout.

| Tipo | Armas |
| --- | --- |
| Pistolas | Droplet, Squirt (jato contínuo), Geyser (dois canos, forte na cabeça) |
| Fuzis de assalto | Tide, Pulse (rajadas de três), Current, Rapids |
| Submetralhadoras | Brook (precisa), Drizzle (rápida), Fizz (bolhas) |
| Metralhadoras leves | Torrent, Monsoon |
| Calibre 12 | Hydro (semiautomática), Surge (de bombear, o maior dano do jogo) |
| Rifles de precisão (marksman) | Heron (ferrolho), Crystal (semiautomático) |
| Snipers | Coral (leve), Abyss (pesado); a roda do mouse muda o zoom |
| Especiais, só na secundária | Typhoon (lançador de foguete de água), Marlin (faca), Reef (escudo) |

O nível da água no carregador mostra quantos tiros restam. A água do tanque é a munição de todas as armas: `R` recarrega e tira dele a água que cabe nos tiros que faltavam, então armas de mais dano gastam mais. O tanque enche sozinho depois de 2 segundos sem atirar, e bem mais rápido no mar. Quanto mais pesada a arma, mais demora a recarga e mais devagar você corre, desliza e surfa com ela. A faca não gasta água; o escudo gasta a do tanque a cada golpe que para, e sem ela deixa de proteger. As notas de cada arma ficam em `WEAPONS`, em `src/weapons.js`.

**Play** abre a escolha entre **Horde** e **Versus**. Versus já cria uma sala, com um código para os amigos; lá o líder escolhe o mapa, o modo (**Free for All** ou **Team Deathmatch**, com dois times, placar somado e sem fogo amigo) e as regras da partida. **Join a friend** entra na sala de outra pessoa. Sozinho na sala, **Explore map** abre o mapa sem relógio nem placar. O minimapa mostra os aliados sempre e os rivais só quando atiram sem silenciador.

Sem ninguém para jogar, **Bots** põe de 1 a 5 adversários na sala, em qualquer mapa e modo. São quatro dificuldades (**Easy**, **Normal**, **Hard** e **Expert**) e **Mixed**, com um bot de cada nível. Ela muda a mira, a reação, a agressividade e o equipamento: cada nível tem 6 loadouts, feitos com as mesmas regras dos seus, das armas puras do Easy às combinações completas do Expert. Eles trocam de arma, jogam granadas e táticos, ouvem tiros sem silenciador e fogem de granada. Só com bots, abrir o menu pausa a partida, e a troca de loadout vale na hora. Quando um amigo entra na sala, os bots saem.

Mapas do Versus, com torres de água, bolhas de pulo e cruzes de vida, que voltam 20 segundos depois de apanhadas:

- **Garden:** o parque da horda.
- **Sugarloaf Bay:** mapa grande, de uns 330 × 180 m, inspirado na Urca, no Rio de Janeiro, em escala de 1 para 5: bairro na beira da baía, marina, Praia Vermelha, forte, e os morros da Urca, do Pão de Açúcar, Cara de Cão e da Babilônia. Cada morro tem uma trilha. O bondinho liga a praia aos dois maiores: entre no aro da estação, viaje dentro da bolha, mirando e atirando, e pule se quiser descer no caminho. Encosta a prumo não se sobe a pé.

Três arenas pequenas (Twin Villas, Marina Club e Canal Market) estão guardadas: o código continua em `src/arena.js`, e `NA_LISTA` diz quais mapas aparecem na sala.

Em **Loadout**, no menu, na sala do Versus e na pausa da partida, você monta 5 loadouts, que valem na horda e no Versus: arma primária, secundária (pistola, lançador, faca ou escudo), um letal, um tático e perks. Uma troca no meio da partida vale a partir da próxima vida; só com bots, na hora.

- **Attachments:** até 2 por arma, um por lugar: mira (Red Dot, Holographic, ACOG, Variable Zoom), cano (Silencer, Muzzle Brake), empunhadura (Foregrip), carregador (Extended Mag) e tiro (Rapid Fire, Slugs). A tela mostra só o que cabe na arma; as que têm mais de uma saída não recebem peça de cano. Ficam em `src/attach.js`.
- **Letais:** Bubble Bomb, Frag Grenade, Semtex, Ice Knife e I.E.D. **Táticos:** Flashbang, Concussion, Fog Grenade, Motion Sensor e Trophy System. Cada um tem uma carga, que volta com o tempo (8 segundos na horda, 16 no Versus), e gasta água do tanque.
- **Perks:** 35, em 7 categorias, com custo de 1 a 4. São 8 pontos, e cada espaço vazio (arma ou equipamento) dá mais um. Os que só fazem sentido contra outros jogadores aparecem como "Versus only". Por enquanto só valem no Versus: na horda ficam desligados até serem balanceados para ela. As regras ficam em `src/loadout.js`.

### Power-ups

![Escolha de power-ups](docs/power-ups.jpg)

No meio de cada ciclo de 5 ondas, você escolhe 1 de 3 melhorias. **Segure** `1`, `2` ou `3` para escolher; um toque rápido só troca de arma. Vencer um chefe dá uma recompensa mais forte, como a prancha de surfe, que deixa você surfar por 15 segundos; depois ela some, e só então começa o tempo normal de afundar.

Alguns inimigos também soltam bolhas com efeitos temporários, como dano em dobro, água infinita e mochila a jato.

### Inimigos

| Inimigo | Dica |
| --- | --- |
| Runner | Corre até você; atire antes que ele chegue |
| Dripling | Pequeno, ataca em bando e pula em você |
| Gunner | Atira em rajadas, de longe |
| Bubbler | Explode de perto; estoure de longe |
| Balloonist | Fure o balão para derrubá-lo |
| Shieldbearer | Dê a volta ou quebre o escudo |
| Watcher | Saia da linha vermelha |
| Mortar | Saia do círculo no chão |
| Colossus | Demora para recarregar; ataque na pausa |
| AeroDog | Cão-chefe da onda 5: bata forte enquanto uiva, para parar a matilha |
| Symphony | Golfinho de cristal, chefe da onda 10: atire na esfera de cristal até ela voltar e encalhá-lo |
| Moon Jelly | Tropa do golfinho: saia do círculo e bata enquanto ela murcha |
| Puffer | Tropa do golfinho: derrube-o na direção dos outros, porque ele estoura |
| Crab | Tropa do golfinho: atire quando ele ameaçar com as garras, para virá-lo |
| John Frutiger | Chefe da onda 15, luta sozinho: acerte-o na recarga, atire na moeda antes dele e pule o escorregão para abrir o paletó |
| Giants | Os chefes seguintes, a cada 5 ondas |

A partir da onda 7 aparecem os **elites**, com um anel colorido sobre a cabeça: amarelo é mais rápido, azul aguenta mais e vermelho bate mais forte. Eles valem o dobro de pontos.

![Tanque de água se desfazendo](docs/tanque.jpg)

## Achou um problema?

Conte em [Issues](https://github.com/dnieldantas/aerosplash/issues/new): o que aconteceu, em que onda você estava e, se der, um print. Diga também o seu Windows e a sua placa de vídeo.

## Para quem vai mexer no código

Feito com Three.js e Electron. A ilha, os personagens e os efeitos são gerados por código.

Você precisa do [Node.js](https://nodejs.org) 22.12 ou mais novo. Na pasta do projeto, instale as dependências:

```bash
npm install
```

Depois, abra o jogo:

```bash
npm start
```

- `npm run dev`: desenvolvimento no navegador, com recarga automática
- `npm run app`: gera o aplicativo para Linux em `release/`
- O argumento `--janela` abre o aplicativo em janela, e não em tela cheia

Branches, pull requests e versões: [CONTRIBUTING.md](CONTRIBUTING.md).

<details>
<summary>O que há em cada arquivo</summary>

| Arquivo | Conteúdo |
| --- | --- |
| `src/world.js` | terreno, mar, céu, cenário, colisão |
| `src/glass.js` | vidro que racha, líquido, gotas, poças, cacos, tanques |
| `src/rig.js` | corpo flutuante animado por código |
| `src/weapons.js` | ficha das armas (notas, pentes, recarga), modelos antigos e miniaturas |
| `src/arsenal.js` | modelos das outras armas |
| `src/attach.js` | attachments: modelos, efeitos e o que cabe em cada arma |
| `src/loadout.js` | loadouts: letais, táticos, perks, pontos e o que cabe em cada espaço |
| `src/granadas.js` | letais e táticos: modelos, física e efeitos |
| `src/ui/icones.js` | desenhos dos perks |
| `src/visor.js` | mirar em primeira pessoa pelas miras abertas |
| `src/kit.js` | ferramentas e materiais para montar uma arma |
| `src/fluid.js` | água que escorre, tanques, jatos, ondulações do mar |
| `src/rings.js` | anéis de energia |
| `src/aa.js` | suavização de serrilhado |
| `src/pickups.js` | itens de cura |
| `src/scope.js` | luneta física dos snipers |
| `src/otica.js` | vidro das miras e retículas desenhadas dentro dele |
| `src/reticles.js` | retícula de cada arma, sem mirar |
| `src/player.js` | movimento, câmera e regra da prancha |
| `src/gear.js` | modelos da prancha e da mochila a jato |
| `src/foam.js` | espuma e rastro da prancha |
| `src/enemies.js` | comportamento dos inimigos de vidro |
| `src/caminho.js` | caminho dos inimigos em volta dos obstáculos |
| `src/shots.js` | aparência dos tiros de cada arma |
| `src/matilha.js` | luta da matilha: cão-chefe e os quatro cães |
| `src/golfinho.js` | luta do golfinho: saltos, sonar, esfera, onda e filhotes |
| `src/delfim.js` | modelo articulado do golfinho, expressões e esfera de cristal |
| `src/onda.js` | física e aparência da onda do golfinho |
| `src/mar.js` | tropas do golfinho: água-viva, baiacu e caranguejo na luta |
| `src/fauna.js` | modelos articulados e expressões desses três bichos |
| `src/john.js` | luta do John Frutiger: tiros, escorregão, lápis, moeda, esquivas e o filhote |
| `src/gente.js` | boneco do John na base do jogador, expressões, pistolas, lápis e moeda |
| `src/perigo.js` | cor dos avisos de ataque, mais vermelha quanto maior o dano |
| `src/rastro.js` | rastro de arco-íris dos saltos |
| `src/canino.js` | movimento dos cães: marchas, poses e molas |
| `src/dogs.js` | modelos dos cães |
| `src/foes.js` | tipos de inimigo, armas deles e montagem das ondas |
| `src/main.js` | entrada, tiro, ondas, lobby, HUD |
| `src/comandos.js` | ações, teclas e botões do controle, e o que o jogador trocou |
| `src/mapa.js` | minimapa: o mapa visto de cima e quem aparece nele |
| `src/bot.js` | bots do Versus: dificuldades, loadouts e decisões |
| `src/rota.js` | caminhos dos bots, com vários andares, e pontos de nascimento espalhados |
| `src/arena.js` | mapas do Versus: as peças de construção, as três arenas pequenas e a lista dos mapas |
| `src/baia.js` | Sugarloaf Bay: relevo, ruas, construções, mata e horizonte |
| `src/bondinho.js` | cabines do bondinho e a bolha de quem viaja |
| `src/ui/cor.js` | seletor de cor do personagem |
| `src/ui/ajustes.js` | páginas de Settings e a edição dos comandos |
| `src/ui/` | menu, configurações, estilo, logo 3D com água dentro e fonte Michroma (licença OFL 1.1) |
| `electron/main.cjs` | janela do aplicativo |
| `tools/logo.html` | gera `assets/logo.png`, `assets/logo.glb` e `build/icon.png` do modelo da logo |
| `tools/ilha.cjs` | fotografa a ilha em 360° (`src/ui/ilha.webp`) para os reflexos da logo |

</details>
