/* As armas de água: os cinco modelos do começo do jogo e a ficha de cada arma. Os outros modelos ficam em arsenal.js, e as ferramentas em kit.js. */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { copia, Kit, V, lathe, lying, mats, outline, txt, wave } from './kit.js';
import { ARSENAL, ferro, trilho } from './arsenal.js';

const build = [
  () => { // Gota: pistola compacta, ferrolho cromado e punho emborrachado
    const k = new Kit({ scale: 1.25, mz: [.44, .083], trilho: [-.02, .135], movel: 1, boca: [.44, .085, .036], flanco: [.1, .0], punho: [-.115, -.36] }), m = mats();
    k.side(m.pearl, [[-.235, .035], [.36, .035], [.385, -.0], [.37, -.045], [.25, -.062], [.215, -.15, .05], [.1, -.178, .05], [.0, -.15], [-.03, -.3], [-.2, -.31], [-.165, -.11, .05], [-.245, -.02, .05]], .104, { b: .03, holes: [[[.2, -.066], [.165, -.13], [.085, -.146], [.022, -.115], [.03, -.06]]] });
    k.side(m.teal, [[-.022, -.1], [-.04, -.288], [-.188, -.297], [-.155, -.1, .05], [-.2, -.028], [-.1, -.03]], .118, { b: .03 }).side(m.pearl, [[-.028, -.29], [-.026, -.328], [-.206, -.338], [-.203, -.3]], .112, { b: .02, r: .012 });
    k.side(m.pearl, [[.125, -.055], [.095, -.1, .03], [.105, -.137], [.08, -.137], [.07, -.09, .03], [.085, -.055]], .03, { b: .01, r: .012 });
    k.knob(m.chrome, .022, .112, .13, -.012).knob(m.grey, .014, .116, -.005, -.13);
    k.moving = 1; k.side(m.chrome, [[-.235, .04], [-.215, .128, .03], [.335, .128, .03], [.39, .108], [.39, .04]], .096, { b: .024 }).side(m.teal, [[-.205, .052], [-.192, .11], [-.075, .11], [-.1, .052]], .106, { b: .02, r: .012 });
    for (let i = 0; i < 5; i++) k.both(m.dark, [[.2 + i * .022, .06], [.206 + i * .022, .112], [.212 + i * .022, .112], [.206 + i * .022, .06]], .008, .046, { b: .002, r: .002 });
    k.side(m.dark, [[-.2, .125], [-.195, .146], [-.17, .146], [-.165, .125]], .04, { b: .005, r: .004 }).side(m.aqua, [[.31, .125], [.318, .144], [.332, .144], [.338, .125]], .014, { b: .003, r: .003 }); k.moving = 0;
    k.turn(m.chrome, [[.3, .036], [.415, .036], [.425, .032], [.425, .024], [.4, .021], [.3, .021]], .085).tube(m.dark, .021, .3, .4, .085).tube(m.chrome, .014, .3, .4, .032).ring(m.aqua, .034, .005, .408, .085);
    k.tank(m.clear, lying(new THREE.CapsuleGeometry(.024, .19, 8, 20)).scale(2.65, 1, 1), 0x19b8f0, .024, .1, V(0, .004, -.27), .92);
    return k.decal((x, w, h) => { x.fillStyle = '#18bfe4'; x.fillRect(w * .3, h * .44, w * .68, h * .12); wave(x, h * .7, h * .5, h * .36, '#18bfe4'); }, -.07, .008, .22, .036, .0535).end();
  },
  () => { // Esguicho: brinquedo translúcido com garrafinha deitada
    const k = new Kit({ scale: 1.25, mz: [.5, .068], trilho: [.05, .28], flanco: [.22, .065] }), m = mats();
    k.side(m.green, [[-.13, .035], [.33, .025], [.35, .06], [.33, .11], [.05, .11], [-.1, .075]], .09, { b: .028 }).side(m.green, [[-.02, .05], [-.035, -.1, .04], [-.055, -.29], [-.215, -.275], [-.165, -.08, .05], [-.16, .05]], .092, { b: .032 });
    k.both(m.green, [[.02, .04], [.03, .19], [.09, .245], [.21, .245], [.27, .17], [.25, .04]], .026, .09, { b: .01, r: .03, holes: [Object.assign([[.075, .075], [.075, .115], [.215, .115], [.215, .075]], { r: .014 })] });
    k.side(m.lime, [[-.27, .238], [-.1, .272, .06], [.2, .272, .05], [.345, .205], [.345, .165], [.19, .235, .05], [-.09, .243, .06], [-.26, .218]], .1, { b: .016, r: .012 }).side(m.green, [[.29, .19], [.345, .19], [.35, .07], [.3, .07]], .1, { b: .02 });
    for (let i = 0; i < 4; i++) k.both(m.lime, [[-.045 - i * .006, -.07 - i * .05], [-.05 - i * .006, -.09 - i * .05], [-.16 - i * .009, -.085 - i * .05], [-.155 - i * .009, -.065 - i * .05]], .012, .045, { b: .005, r: .008 });
    k.tube(m.green, .05, .32, .43, .068); for (let i = 0; i < 4; i++) k.ring(m.lime, .05, .006, .34 + i * .022, .068);
    k.turn(m.yellow, [[.42, 0], [.42, .043], [.44, .043], [.455, .03], [.49, .024], [.5, .018], [.5, .01], [.46, .01]], .068).tube(m.yellow, .06, .25, .34, .165); for (let i = 0; i < 12; i++) k.put(m.yellow, new THREE.CapsuleGeometry(.006, .06, 3, 6).rotateX(Math.PI / 2).translate(Math.cos(i * .5236) * .06, .165 + Math.sin(i * .5236) * .06, -.295));
    k.moving = 1; k.tube(m.chrome, .011, -.03, .06, -.045).turn(m.red, [[.05, 0], [.05, .02], [.075, .028], [.085, .022], [.085, 0]], -.045); k.moving = 0;
    const st = Array.from({ length: 10 }, (_, i) => { const a = i * .6283 + Math.PI / 2, r = i % 2 ? .014 : .032; return [.145 + Math.cos(a) * r, .185 + Math.sin(a) * r]; }); k.both(m.yellow, st, .012, .106, { b: .004, r: .002 });
    k.tank(m.violet, lying(lathe([[0, -.3], [.035, -.293], [.068, -.262], [.078, -.21], [.078, .1], [.076, .2], [.055, .25], [.045, .27]])), 0x8a5cf0, .078, .28, V(0, .165, .0), .93);
    return k.end();
  },
  () => { // Maré: fuzil compacto de coronha integrada, carregador de água
    const k = new Kit({ scale: 1.08, mz: [.74, .092], fore: [.36, -.02], trilho: [.0, .205], boca: [.74, .092, .034], baixo: [.4, -.045], flanco: [.12, .1], cresce: [-.07, 1.4, -.34] }), m = mats();
    k.side(m.pearl, [[-.6, .15, .04], [-.2, .172], [.12, .172, .06], [.35, .13], [.36, .055], [.2, .012, .05], [.17, -.1, .04], [.02, -.118, .04], [-.02, -.2, .05], [-.15, -.225, .05], [-.24, -.19, .06], [-.29, -.07, .06], [-.6, -.14, .04]], .128, { b: .042, holes: [[[.125, .02], [.12, -.06], [.03, -.075], [.0, -.02], [.015, .02]], [[-.12, .03], [-.115, -.05], [-.15, -.14], [-.205, -.135], [-.225, -.02], [-.21, .03]]] });
    k.side(m.rubber, [[-.655, .15], [-.59, .152], [-.59, -.14], [-.645, -.148]], .132, { b: .03 }); for (let i = 0; i < 5; i++) k.side(m.dark, [[-.664, .115 - i * .055], [-.64, .12 - i * .055], [-.64, .09 - i * .055], [-.664, .085 - i * .055]], .12, { b: .01, r: .008 });
    k.side(m.dark, [[-.2, .15], [-.17, .185, .02], [.14, .185, .02], [.26, .165, .03], [.37, .165], [.37, .12], [.12, .15]], .07, { b: .024 }).both(m.aqua, [[-.13, .158], [-.12, .172], [.08, .172], [.1, .158]], .01, .034, { b: .003, r: .005 }); trilho(k, m.chrome, -.14, .12, .19, .042); ferro(k, m.aqua, -.17, .33, .155); // trilho e mira de ferro
    k.side(m.dark, [[.19, .0], [.33, .058], [.5, .065], [.53, .035], [.5, -.0, .04], [.38, -.055, .05], [.25, -.055, .04]], .112, { b: .035 }).both(m.aqua, [[.27, -.012], [.3, .008], [.47, .028], [.45, .012], [.33, -.018]], .01, .054, { b: .003, r: .006 });
    k.tube(m.dark, .034, .33, .52, .092).tube(m.chrome, .02, .5, .68, .092).turn(m.chrome, [[.64, .02], [.645, .033], [.735, .033], [.742, .028], [.742, .016], [.7, .014]], .092); for (const u of [.665, .69, .715]) k.ring(m.dark, .033, .005, u, .092); k.ring(m.aqua, .034, .006, .53, .092);
    for (let i = 0; i < 2; i++) k.both(m.dark, [[-.04 + i * .19, .135], [-.035 + i * .19, .148], [.12 + i * .15, .146], [.12 + i * .15, .133]], .01, .061, { b: .003, r: .005 });
    k.side(m.orange, [[.085, .018], [.065, -.02, .02], [.075, -.05], [.055, -.05], [.045, -.01, .02], [.055, .018]], .026, { b: .008, r: .01 }); k.moving = 1; k.both(m.chrome, [[-.07, .095], [-.07, .118], [.01, .118], [.01, .095]], .014, .064, { b: .004, r: .01 }); k.moving = 0;
    k.parte = 'pente'; { const s = outline([[-.055, .14], [.055, .13], [.07, -.135], [-.045, -.14]], .02), g = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelThickness: .014, bevelSize: .014, bevelOffset: -.014, bevelSegments: 3 }).translate(0, 0, -.02); k.tank(m.clear, toCreasedNormals(g, .7).rotateY(Math.PI / 2), 0x19b8f0, .13, .06, V(0, -.2, .37), .92); }
    k.parte = 'base'; k.side(m.aqua, [[-.45, -.322], [-.45, -.345], [-.285, -.345], [-.285, -.322]], .074, { b: .012, r: .01 }); k.parte = 'pente'; for (let i = 0; i < 3; i++) k.both(m.pearl, [[-.33 - i * .032, -.13], [-.322 - i * .032, -.13], [-.31 - i * .032, -.31], [-.318 - i * .032, -.31]], .006, .034, { b: .002, r: .002 }); k.parte = '';
    return k.decal((x, w, h) => { wave(x, h * .5, h * .5, h * .4, '#18bfe4'); x.fillStyle = '#5f7482'; for (let i = 0; i < 3; i++) x.fillRect(h * 1.25, h * (.3 + i * .17), w * (.5 - i * .13), h * .06); }, -.42, .06, .24, .07, .0645).end();
  },
  () => { // Pulso: bloco branco minimalista com fita de luz
    const k = new Kit({ scale: 1.02, mz: [.64, .07], fore: [.36, -.05], trilho: [.22, .213], baixo: [.4, -.06], flanco: [.28, .1] }), m = mats(), du = p => p.map(([u, v, r]) => [u - .07, v, r]);
    k.side(m.pearl, du([[.66, .205, .03], [.68, .16], [.68, -.03], [.66, -.07, .03], [.08, -.07, .04], [.045, -.13, .05], [.035, -.225], [-.17, -.228, .05], [-.4, -.06, .05], [-.45, .06], [-.28, .19, .06]]), .15, { b: .034, holes: [du([[-.085, -.02], [-.07, -.16], [-.17, -.168], [-.33, -.04], [-.31, .0]]), Object.assign(du([[.115, .012], [.115, -.045], [.235, -.045], [.235, .012]]), { r: .028 })] });
    k.side(m.grey, du([[-.26, .182, .06], [-.4, .165], [-.66, .158, .04], [-.69, .12], [-.69, -.035], [-.66, -.07, .04], [-.44, -.07], [-.34, .07, .05]]), .156, { b: .04 }).both(m.pearl, du([[.6, .185], [.6, .045], [-.22, .045], [-.25, .185]]), .014, .074, { b: .007, r: .05 });
    for (const s of [-1, 1]) k.put(m.led, new THREE.CapsuleGeometry(.0075, .68, 6, 12).rotateX(Math.PI / 2).translate(s * .081, .118, -.12));
    { const o = outline(du([[.1, .027], [.1, -.06], [.25, -.06], [.25, .027]]), .042); o.holes.push(outline(du([[.13, .002], [.13, -.036], [.22, -.036], [.22, .002]]), .018, new THREE.Path())); const g = new THREE.ExtrudeGeometry(o, { depth: .14, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelOffset: -.008, bevelSegments: 3 }).translate(0, 0, -.07); k.put(m.orange, toCreasedNormals(g, .7).rotateY(Math.PI / 2)); }
    k.side(m.chrome, du([[.165, .0], [.15, -.02], [.158, -.036], [.143, -.036], [.137, -.01], [.148, .0]]), .03, { b: .006, r: .006 }).both(m.grey, du([[.29, .0], [.29, -.028], [.35, -.028], [.35, .0]]), .012, .076, { b: .005, r: .013 });
    for (let i = 0; i < 6; i++) k.side(m.grey, du([[.05 - i * .003, -.105 - i * .019], [.05 - i * .003, -.112 - i * .019], [.0, -.112 - i * .019], [.0, -.105 - i * .019]]), .156, { b: .002, r: .002 });
    for (const [v, r] of [[.15, .026], [.07, .034], [-.01, .026]]) k.turn(m.chrome, [[.56, r + .012], [.62, r + .012], [.632, r + .006], [.632, r - .008], [.59, r - .01]], v).tube(m.led, r - .012, .58, .6, v).ring(m.aqua, r + .012, .004, .612, v);
    k.moving = 1; k.side(m.aqua, du([[-.05, .195], [-.04, .217], [.12, .217], [.13, .195]]), .05, { b: .008, r: .01 }); k.moving = 0;
    k.tank(m.clear, lying(new THREE.CapsuleGeometry(.05, .2, 8, 24)).scale(1.64, 1, 1), 0x19c8f4, .05, .15, V(0, .06, .57), .93);
    const G = k.end(); G.led = m.led; return G;
  },
  () => { // Hidro: canhão azul com garrafão em cima
    const k = new Kit({ scale: 1.05, mz: [.68, .095], fore: [.36, -.08], trilho: [.3, .198], boca: [.68, .095, .05], baixo: [.36, -.105], flanco: [-.2, .08], cresce: [.235, 1.3, .58] }), m = mats();
    k.side(m.blue, [[-.52, .06], [-.47, .135, .04], [-.2, .165], [.5, .178], [.56, .14], [.56, .0], [.5, -.03], [-.3, -.015], [-.5, -.03]], .145, { b: .03 });
    k.side(m.rubber, [[.18, -.005], [.155, -.135, .04], [.01, -.155, .04], [-.04, -.275], [-.19, -.285, .03], [-.44, -.2, .04], [-.525, -.02, .04], [-.3, .0]], .108, { b: .03, holes: [[[.13, -.035], [.11, -.105], [.015, -.115], [.0, -.035]], [[-.2, -.045], [-.205, -.2], [-.34, -.165], [-.42, -.05]]] });
    k.side(m.dark, [[.53, .172], [.63, .155, .04], [.655, .11], [.655, .02], [.62, -.02, .03], [.53, -.024]], .158, { b: .035 }).turn(m.chrome, [[.6, .05], [.67, .05], [.682, .043], [.682, .026], [.64, .022]], .095).ring(m.aqua, .05, .006, .66, .095).knob(m.grey, .02, .164, .59, .03).knob(m.grey, .02, .164, .59, .15);
    k.moving = 1; k.side(m.dark, [[.19, -.015], [.52, -.02], [.5, -.09, .03], [.45, -.115], [.24, -.115], [.2, -.07, .03]], .15, { b: .025 }); for (let i = 0; i < 6; i++) k.both(m.rubber, [[.235 + i * .042, -.04], [.255 + i * .042, -.04], [.24 + i * .042, -.1], [.22 + i * .042, -.1]], .012, .074, { b: .005, r: .005 });
    for (const s of [-1, 1]) k.tube(m.dark, .017, -.06, .28, .112, s * .076); k.moving = 0; k.knob(m.orange, .024, .16, .02, .055).knob(m.chrome, .012, .166, .02, .055);
    k.side(m.orange, [[.085, -.03], [.06, -.07, .02], [.07, -.1], [.05, -.1], [.04, -.06, .02], [.052, -.03]], .028, { b: .008, r: .01 });
    k.put(m.dark, new THREE.CylinderGeometry(.062, .075, .045, 32).translate(0, .188, .1)).put(m.grey, new THREE.CylinderGeometry(.05, .05, .04, 32).translate(0, .222, .1)); for (const s of [.06, .2, .34]) k.side(m.dark, [[s, .168], [s + .01, .19], [s + .09, .19], [s + .1, .168]], .05, { b: .008, r: .008 });
    k.parte = 'pente'; k.tank(m.clear, lathe([[.032, -.175], [.036, -.15], [.075, -.115], [.092, -.07], [.09, -.03], [.093, .06], [.091, .1], [.07, .15], [.03, .168], [0, .168]]), 0x19b8f0, .16, .09, V(0, .41, .1), .92); k.parte = '';
    return k.decal((x, w, h) => { x.fillStyle = '#fff'; x.fillRect(w * .04, h * .26, w * .5, h * .06); for (let i = 0; i < 9; i++) { x.beginPath(); const a = w * (.62 + i * .042); x.moveTo(a, h * .12); x.lineTo(a + w * .022, h * .12); x.lineTo(a - w * .0, h * .46); x.lineTo(a - w * .022, h * .46); x.fill(); } wave(x, w * .09, h * .76, h * .17, '#8fe6ff'); x.fillStyle = '#ffffffb0'; x.fillRect(w * .2, h * .68, w * .55, h * .03); x.fillRect(w * .2, h * .78, w * .4, h * .03); txt(x, 'H₂O 400', w * .2, h * .92, h * .12, '#fff', 500); }, .4, .075, .27, .13, .0735).end();
  },
];
// as classes. A última, Special, só cabe na secundária: lançador, faca e escudo
export const CLASSES = ['Pistol', 'Submachine gun', 'Assault rifle', 'Light machine gun', 'Marksman rifle', 'Shotgun', 'Sniper rifle', 'Special'];
/* A ficha. notas, de 0 a 10: dano, cadência, precisão, alcance e mobilidade. Delas saem os números do jogo (ver ficha()), e o que vier escrito
   aqui vale por cima, porque a nota orienta, mas não conta tudo sobre a arma. A nota de dano compara armas da mesma classe.
   Os cinco primeiros usam os modelos deste arquivo; os outros, o de ARSENAL com o mesmo nome. A posição na lista vai pela rede.
   pente: tiros por carregador; cartucho: recarrega um por um, neste tempo cada, e atirar interrompe; cab: dano na cabeça, vezes o normal; eco: desconto na água por tiro; mira: tranco da retícula por tiro; n: jatos por disparo; rj: rajada; semi: um tiro por clique;
   foguete: o tiro explode, com dano e raio vezes os da bomba de bolha; modo: jeito próprio de segurar (rig.js); corpo: não atira nem mira; golpe: ataque de perto, com alcance, metade da abertura (rad), segundos em que acerta e bote (até onde avança num alvo);
   escudo: água gasta por ponto de dano que ele para; txt: o que aparece no loadout, no lugar dos attachments;
   rec: recuo; ret: escala do desenho da retícula; forma: família do tiro e retícula, e tiro: o desenho dele, quando tem um só seu (shots.js); som: [voz, tom] (audio.js); r: raio do tiro; vel: velocidade */
export const WEAPONS = [
  { nome: 'Droplet', classe: 0, notas: [5, 5, 9, 6, 8], tipo: 'Precision pistol', pente: 12, cd: .2, dmg: 24, mira: 430, vel: 110, r: .1, rec: 1.6, forma: 0, som: [0, 1], c: [.35, .95, 1, 1.4] },
  { nome: 'Squirt', classe: 0, notas: [3, 10, 8, 3, 9], tipo: 'Water stream', pente: 90, jato: 1, cd: .05, dmg: 6, mira: 60, vel: 95, r: .075, vida: .36, grav: 1.5, esp: [.0015, .003], rec: .45, zoom: 54, forma: 1, som: [1, 1], c: [.72, .55, 1, 1.3] },
  { nome: 'Tide', classe: 2, notas: [4, 9, 6, 6, 6], tipo: 'Rapid assault', pente: 36, mira: 280, vel: 95, r: .085, rec: .85, forma: 2, som: [2, 1], c: [.35, .85, 1, 1.4] },
  { nome: 'Pulse', classe: 2, notas: [7, 4, 9, 8, 5], tipo: 'Three-round burst', pente: 30, cd: .4, rj: 3, dmg: 17, mira: 260, vel: 125, r: .1, rec: 1.1, zoom: 46, forma: 3, som: [3, 1], c: [.4, 1, 1, 1.9] },
  { nome: 'Hydro', classe: 5, notas: [7, 5, 3, 2, 6], tipo: 'Semi-automatic 12 gauge', pente: 8, semi: 1, cd: .36, kb: 1, cai: [7, 24, .25], n: 14, dmg: 6, eco: .7, mira: 260, ret: .36, vel: 72, r: .13, vida: .55, esp: [.07, .1], rec: 4.4, zoom: 54, forma: 4, som: [11, 1], c: [.3, .75, 1, 1.4] },
  { nome: 'Coral', classe: 6, notas: [9, 3, 9, 9, 4], tipo: 'Light sniper', pente: 6, cd: .85, dmg: 85, mira: 900, vel: 210, r: .11, vida: 1.6, esp: [0, .022], rec: 5, luneta: [{ fov: 20.6, x: 4 }, { fov: 10.4, x: 8 }], forma: 5, som: [5, 1], c: [.55, 1, .75, 2] },
  { nome: 'Geyser', classe: 0, notas: [7, 2, 8, 5, 6], tipo: 'Double barrel, strong headshots', pente: 2, recarga: .85, cab: 1.45, semi: 1, cd: .2, dmg: 45, mira: 650, vel: 125, r: .12, rec: 3.6, forma: 0, tiro: 8, som: [6, 1], c: [.4, 1, 1, 1.8] },
  { nome: 'Brook', classe: 1, notas: [4, 7, 8, 5, 7], tipo: 'Precise', pente: 32, mira: 230, vel: 105, r: .08, rec: .75, forma: 2, tiro: 13, som: [7, 1], c: [.35, .8, 1, 1.4] },
  { nome: 'Drizzle', classe: 1, notas: [2, 9, 6, 4, 8], tipo: 'High fire rate', pente: 50, mira: 210, vel: 95, r: .075, rec: .7, forma: 2, tiro: 14, som: [17, 1], c: [.45, .95, 1, 1.4] },
  { nome: 'Fizz', classe: 1, notas: [1, 10, 3, 2, 9], tipo: 'Bubble blaster', pente: 80, n: 4, eco: .5, kb: .25, cai: [5, 13, .4], dmg: 2.6, mira: 90, ret: .6, vel: 38, r: .13, vida: .42, esp: [.055, .075], rec: .5, zoom: 56, forma: 6, som: [8, 1], c: [.7, .9, 1, 1] },
  { nome: 'Current', classe: 2, notas: [6, 6, 8, 7, 5], tipo: 'All-rounder', pente: 30, mira: 300, vel: 110, r: .09, rec: 1.05, forma: 2, tiro: 11, som: [15, 1], c: [.35, .85, 1, 1.5] },
  { nome: 'Rapids', classe: 2, notas: [5, 8, 5, 6, 7], tipo: 'Fast and loose', pente: 35, mira: 330, vel: 100, r: .085, rec: 1.1, forma: 2, tiro: 12, som: [16, 1], c: [.3, 1, .95, 1.5] },
  { nome: 'Torrent', classe: 3, notas: [8, 5, 5, 8, 3], tipo: 'Heavy hitter', pente: 60, mira: 380, vel: 110, r: .11, rec: 1.6, forma: 2, tiro: 15, som: [9, 1], c: [.4, 1, .6, 1.7] },
  { nome: 'Monsoon', classe: 3, notas: [7, 6, 4, 7, 1], tipo: 'Drum magazine', pente: 100, mira: 340, vel: 105, r: .105, rec: 1.45, forma: 2, tiro: 16, som: [18, 1], c: [.35, .8, 1, 1.7] },
  { nome: 'Heron', classe: 4, notas: [8, 4, 9, 9, 5], tipo: 'Bolt action, quick to aim', pente: 6, tMira: .2, cd: .72, dmg: 70, mira: 800, vel: 185, r: .11, vida: 1.6, rec: 4.2, zoom: 34, forma: 0, tiro: 9, som: [10, 1], c: [.5, 1, 1, 1.8] },
  { nome: 'Crystal', classe: 4, notas: [7, 5, 7, 8, 4], tipo: 'Semi-automatic', pente: 14, semi: 1, cd: .28, dmg: 35, mira: 480, vel: 165, r: .1, vida: 1.6, rec: 2.2, zoom: 36, forma: 0, tiro: 10, som: [19, 1], c: [.75, 1, 1, 1.6] },
  { nome: 'Abyss', classe: 6, notas: [10, 1, 10, 10, 2], tipo: 'Heavy sniper', pente: 4, tMira: .48, cd: 1.5, dmg: 110, mira: 1000, vel: 240, r: .13, vida: 1.6, esp: [0, .03], rec: 7.5, luneta: [{ fov: 20.6, x: 4 }, { fov: 10.4, x: 8 }], forma: 5, tiro: 18, som: [20, 1], c: [.4, .75, 1, 2.2] },
  { nome: 'Surge', classe: 5, notas: [10, 1, 3, 3, 4], tipo: 'Pump-action 12 gauge', pente: 6, cartucho: .46, cd: .95, bomba: 1, kb: 1.8, cai: [8, 28, .25], n: 14, dmg: 13.5, eco: .7, mira: 340, ret: .36, vel: 76, r: .16, vida: .55, esp: [.06, .09], rec: 8, zoom: 54, forma: 4, tiro: 17, som: [4, .92], c: [.3, .75, 1, 1.6] },
  { nome: 'Typhoon', classe: 7, notas: [10, 1, 6, 6, 3], tipo: 'Water rocket launcher', txt: 'One heavy water rocket that bursts on impact. Each one takes 30 water, and the blast also throws you if you are close.', modo: 'ombro', foguete: { dano: 1.35, raio: .82 }, pente: 1, recarga: 2.6, semi: 1, cd: .5, dmg: 130, agua: 30, mira: 700, vel: 46, grav: 3, r: .16, vida: 3, esp: [.002, .03], rec: 6, zoom: 50, forma: 7, som: [12, 1], c: [.35, .85, 1, 1.4] },
  { nome: 'Marlin', classe: 7, notas: [10, 5, 10, 1, 10], tipo: 'Knife', txt: 'Breaks a rival in one hit, uses no water and makes you faster. It lunges at whoever is right in front of you.', modo: 'faca', corpo: 1, golpe: { alc: 2.5, abre: .62, t: [.07, .24], bote: 4.4 }, pente: 1, agua: 0, cd: .75, dmg: 105, kb: 2, mira: 260, esp: [.02, .02], rec: 0, forma: 8, som: [13, 1], c: [.5, 1, 1, 1.4] },
  { nome: 'Reef', classe: 7, notas: [5, 4, 10, 1, 3], tipo: 'Shield', txt: 'Stops everything that comes from the front, but each hit it stops takes water from your tank. A bash breaks a rival in two hits.', modo: 'escudo', corpo: 1, escudo: .5, golpe: { alc: 2.1, abre: .55, t: [.07, .22], passo: 6 }, pente: 1, agua: 0, cd: .85, dmg: 55, kb: 9, mira: 260, esp: [.03, .03], rec: 0, forma: 9, som: [14, 1], c: [.5, 1, 1, 1.4] },
];
// dano por tiro de cada classe automática: base + passo por nota
const DANO = { 1: [6.8, .9], 2: [.3, 1.85], 3: [-1.6, 2.2] }, entre = (a, b, n) => a + (b - a) * n / 10;
function ficha(w) {
  const [d, c, p, a, m] = w.notas, [b, q] = DANO[w.classe] || [0, 0], quadril = .0245 - .00225 * p;
  w.cd ??= 60 / (150 + 85 * c); w.dmg ??= b + q * d; w.esp ??= [quadril * .28, quadril]; w.cai ??= a > 9 ? null : [4 + 4 * a, 8 + 8 * a, .55]; w.vida ??= 1.4; w.zoom ??= entre(56, 42, a);
  w.agua ??= w.dmg * (w.n || 1) * .06 * (w.eco || 1); // água por tiro: mesma água para o mesmo dano; quem espalha o tiro paga menos, porque de longe boa parte se perde
  w.passo = .64 + .06 * m; // peso: multiplica a velocidade ao correr, deslizar, surfar e dar o impulso. A nota 6 é a de sempre; a metralhadora mais pesada anda a 70% dela e a pistola a 112%
  w.tMira ??= .42 - .03 * m; // segundos para levar a arma ao olho
  w.recarga ??= 4 - 1 / 3 * m; // segundos: quanto mais pesada, mais demorada
}
WEAPONS.forEach(ficha);
export const daClasse = c => WEAPONS.flatMap((w, i) => w.classe === c ? [i] : []), ORDEM = CLASSES.flatMap((_, c) => daClasse(c));
const moldes = []; export const makeGun = i => { let g = moldes[i]; if (!g) { g = moldes[i] = (build[i] || ARSENAL[WEAPONS[i].nome.toLowerCase()])(); if (WEAPONS[i].bomba) g.pump = 0; g.modo = WEAPONS[i].modo; } return copia(g); };
const p = V(), q = new THREE.Quaternion(), f = V();
// nível e balanço do líquido; mola do ferrolho
export function updateGun(g, dt, level, slosh, kick) {
  if (g.pump > 0) g.pump = Math.max(0, g.pump - dt / .42); const pu = g.pump > 0 ? Math.sin(Math.min(1, Math.max(0, (1 - g.pump) * 1.25 - .25)) * Math.PI) : 0; if (g.foreZ === undefined) g.foreZ = g.fore?.z;
  g.slide.position.z = g.pump !== undefined ? pu * .15 : Math.min(1.4, kick) * .055; if (g.pump !== undefined) g.fore.z = g.foreZ + pu * .15; const s = g.scale.x * (g.parent?.scale.x || 1); if (g.led) g.led.emissiveIntensity = .5 + level / 100 * 2.2 + kick * 2;
  if (g.partes?.carga) g.partes.carga.visible = level > 1; // o foguete some do cano ao sair
  for (const t of g.tanks || []) { t.l.getWorldPosition(p); t.l.getWorldQuaternion(q); f.set(0, 0, -1).applyQuaternion(q); const h = (t.hv * (t.k || 1) * Math.hypot(f.x, f.z) + t.hl * Math.abs(f.y)) * s, u = t.l.material.uniforms; u.level.value = p.y + (level / 50 - 1) * h; u.c0.value.set(p.x, p.z); u.slosh.value.set(-slosh.x * 1.3, -slosh.z * 1.3); }
}
// fotos de lado, transparentes, renderizadas dos próprios modelos: modelos é uma lista de funções que montam o que vai na foto
export function fotografa(renderer, env, modelos) {
  const W = 220, H = 110, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, W / H, .1, 20), rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4 }), px = new Uint8Array(W * H * 16), old = renderer.getRenderTarget(), tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate; sc.environment = env; const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(2, 4, 1.5); sc.add(l); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; const ca = renderer.getClearAlpha(), cc = renderer.getClearColor(new THREE.Color());
  const out = modelos.map(faz => { const g = faz(); g.scale.setScalar(1); if (g.modo === 'escudo') g.rotation.y = -1.15; /* de lado não se veria o escudo */ sc.add(g); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V()), z = b.getSize(V()); cam.position.set(c.x + 6, c.y + 1.1, c.z - 1.5); cam.lookAt(c); cam.fov = 2 * Math.atan(Math.max(z.z / 2 * H / W, z.y / 2) * 1.12 / 6) * 57.3; cam.updateProjectionMatrix(); updateGun(g, 0, 75, V(), 0);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, px); const k = document.createElement('canvas'); k.width = W * 2; k.height = H * 2; const x = k.getContext('2d'), d = x.createImageData(W * 2, H * 2); for (let y = 0; y < H * 2; y++) for (let a = 0; a < W * 2; a++) { const s = ((H * 2 - 1 - y) * W * 2 + a) * 4, t = (y * W * 2 + a) * 4; for (let e = 0; e < 3; e++) d.data[t + e] = 255 * Math.pow(px[s + e] / 255, 1 / 2.2); d.data[t + 3] = px[s + 3]; } x.putImageData(d, 0, 0); g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); return k.toDataURL(); });
  renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh; rt.dispose(); return out;
}
