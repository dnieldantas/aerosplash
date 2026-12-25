# AeroSplash

Shooter em terceira pessoa com estética Frutiger Aero. Three.js + Electron, tudo gerado por código.

- `npm run dev`: desenvolvimento no navegador, com recarga automática
- `npm start`: compila e abre como aplicativo
- `npm run app`: gera `release/AeroSplash-<versão>.AppImage`

Branches, pull requests e versões: [CONTRIBUTING.md](CONTRIBUTING.md).

`F11` alterna tela cheia. O argumento `--janela` abre em janela.

| Arquivo | Conteúdo |
| --- | --- |
| `src/world.js` | terreno, mar, céu, cenário, colisão |
| `src/glass.js` | vidro que racha, líquido, gotas, poças, cacos, tanques |
| `src/rig.js` | corpo flutuante animado por código |
| `src/weapons.js` | seis armas de água: modelos, atributos e miniaturas |
| `src/fluid.js` | água que escorre, tanques, jatos, ondulações do mar |
| `src/rings.js` | anéis de energia |
| `src/aa.js` | suavização de serrilhado |
| `src/pickups.js` | itens de cura |
| `src/scope.js` | luneta física da Íris |
| `src/reticles.js` | retícula de cada arma |
| `src/player.js` | movimento, câmera e regra da prancha |
| `src/gear.js` | modelos da prancha e da mochila a jato |
| `src/foam.js` | espuma e rastro da prancha |
| `src/enemies.js` | comportamento dos inimigos de vidro |
| `src/shots.js` | aparência dos tiros de cada arma |
| `src/matilha.js` | luta da matilha: cão-chefe e os quatro cães |
| `src/canino.js` | movimento dos cães: marchas, poses e molas |
| `src/dogs.js` | modelos dos cães |
| `src/foes.js` | tipos de inimigo, armas deles e montagem das ondas |
| `src/main.js` | entrada, tiro, ondas, lobby, HUD |
| `src/ui/` | menu, configurações, estilo, logo 3D com água dentro e fonte Michroma (licença OFL 1.1) |
| `electron/main.cjs` | janela do aplicativo |
| `tools/logo.html` | gera `assets/logo.png`, `assets/logo.glb` e `build/icon.png` do modelo da logo |
| `tools/ilha.cjs` | fotografa a ilha em 360° (`src/ui/ilha.webp`) para os reflexos da logo |
