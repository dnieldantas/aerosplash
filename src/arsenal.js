/* Modelos das armas novas. Todas seguem o jeito do jogo: volumes redondos e brilhantes, plástico perolado, cor viva, cromo e água à mostra.
   Para criar outra: uma função aqui, com os encaixes que ela aceita (ver Kit), e uma ficha em WEAPONS. */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, V, lathe, lying, mats, outline } from './kit.js';

const F = { r: .05, b: .04 }; // o arredondado padrão dos corpos
// punho com friso, guarda-mato e gatilho
const punho = (k, corpo, borda, x = 0, v = 0) => k
  .side(corpo, [[x + .0, v + .02], [x - .035, v - .12, .05], [x - .05, v - .27, .05], [x - .2, v - .275, .05], [x - .165, v - .1, .06], [x - .17, v + .02]], .104, { b: .042 })
  .side(borda, [[x - .036, v - .235], [x - .046, v - .3, .03], [x - .212, v - .305, .03], [x - .192, v - .24]], .112, { b: .034, r: .02 });
const gatilho = (k, aro, cor, x = 0, v = 0) => k
  .side(aro, [[x + .172, v + .025], [x + .16, v - .105, .05], [x - .03, v - .12, .05], [x - .055, v + .025]], .044, { b: .01, holes: [Object.assign([[x + .138, v - .012], [x + .128, v - .078], [x - .0, v - .09], [x - .018, v - .012]], { r: .03 })] })
  .side(cor, [[x + .085, v + .005], [x + .064, v - .035, .02], [x + .074, v - .07], [x + .054, v - .07], [x + .042, v - .03, .02], [x + .053, v + .005]], .028, { b: .01, r: .01 });
// boca do cano: anel cromado com um filete de cor
const boca = (k, m, u, v, r, cor) => k.turn(m.chrome, [[u - .07, r * .72], [u - .06, r], [u - .012, r], [u, r * .88], [u, r * .56], [u - .05, r * .5]], v).tube(m.dark, r * .52, u - .06, u - .03, v).ring(cor, r, r * .16, u - .045, v);
export const trilho = (k, mat, u0, u1, v, w = .05) => { k.side(mat, [[u0, v - .012], [u0 + .015, v + .014], [u1 - .015, v + .014], [u1, v - .012]], w, { b: .008, r: .01 }); const n = Math.floor((u1 - u0 - .04) / .045); for (let i = 0; i < n; i++) k.side(mat, [[u0 + .03 + i * .045, v + .006], [u0 + .033 + i * .045, v + .025], [u0 + .055 + i * .045, v + .025], [u0 + .058 + i * .045, v + .006]], w * .9, { b: .005, r: .006 }); return k; };
export const ferro = (k, cor, u0, u1, v) => { const p = k.parte; k.parte = 'ferro'; k.side(cor, [[u0 - .024, v - .04], [u0 - .012, v + .045], [u0 + .012, v + .045], [u0 + .024, v - .04]], .046, { b: .01, r: .012 }).side(cor, [[u1 - .024, v - .04], [u1 - .008, v + .052], [u1 + .008, v + .052], [u1 + .024, v - .04]], .016, { b: .006, r: .008 }); k.parte = p; return k; }; // mira de ferro
export const luneta = (k, m, corpo, aro, u, v, L, r) => { // tubo com as duas pontas abertas em sino, presa por dois anéis
  const h = L / 2; k.otica = { u: u - h, v, r: r * 1.1, corpo, aro }; /* a ocular: por onde se olha */ k.parte = 'luneta'; k.tube(corpo, r * .72, u - h * .62, u + h * .55, v).turn(aro, [[u + h * .45, r * .72], [u + h * .6, r * .8], [u + h * .86, r * 1.28], [u + h, r * 1.28], [u + h, r * 1.08], [u + h * .9, r]], v).turn(aro, [[u - h * .5, r * .72], [u - h * .62, r * .8], [u - h * .85, r * 1.1], [u - h, r * 1.1], [u - h, r * .92], [u - h * .9, r * .85]], v).tube(m.lens, r * 1.06, u + h * .88, u + h * .93, v).tube(m.lens, r * .88, u - h * .94, u - h * .89, v);
  k.parte = 'pes'; for (const s of [-.28, .24]) k.ring(m.chrome, r * .74, r * .16, u + h * s, v).side(corpo, [[u + h * s - .035, v - r * 1.75], [u + h * s - .022, v - r * .5], [u + h * s + .022, v - r * .5], [u + h * s + .035, v - r * 1.75]], .036, { b: .01, r: .01 });
  k.parte = 'luneta'; k.put(aro, new THREE.CylinderGeometry(r * .42, r * .48, r * .7, 24).translate(0, v + r * .95, -u)).knob(aro, r * .4, r * 2.2, u, v); k.parte = ''; return k;
};
export const caixa = (pts, w, r = .03, b = .03) => toCreasedNormals(new THREE.ExtrudeGeometry(outline(pts, r), { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4 }).translate(0, 0, b - w / 2), .7).rotateY(Math.PI / 2);
const AGUA = 0x19b8f0;
// carregador visto de cima ([u, x]) e puxado para baixo; e a janela que deixa ver a água dentro da moldura
const prisma = (pts, h, r = .02) => toCreasedNormals(new THREE.ExtrudeGeometry(outline(pts.map(([u, x]) => [x, u]), r), { depth: h - .02, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelOffset: -.01, bevelSegments: 3 }).translate(0, 0, .01 - h / 2), .7).rotateX(-Math.PI / 2);
const janela = (p, r = .02) => Object.assign(p, { r });
const emD = (u0, u1, w, n = 12) => [[u0, w], ...Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 - i / n * Math.PI; return [u1 - w + Math.cos(a) * w, Math.sin(a) * w]; }), [u0, -w]]; // atrás reto, na frente redondo

export const ARSENAL = {
  geyser() { // revólver de dois canos, um sobre o outro, cada um cheio de água
    const k = new Kit({ macio: 1, scale: 1.08, mz: [.66, .075], fore: [.24, -.03], trilho: [.02, .172], flanco: [.0, .06] }), m = mats();
    k.side(m.aqua, [[-.24, .06, .05], [-.2, .13, .06], [-.02, .165, .06], [.2, .155, .05], [.3, .13, .04], [.3, .02, .04], [.14, -.02, .05], [-.1, -.03, .05], [-.2, -.0, .05]], .13, { b: .05 });
    k.side(m.pearl, [[-.05, .14, .04], [.16, .175, .05], [.34, .15, .05], [.4, .075, .06], [.3, -.01, .05], [.2, .05, .05], [.05, .06, .04]], .146, { b: .04 }).both(m.chrome, [[-.14, .07], [-.11, .1], [-.02, .1], [-.05, .07]], .012, .064, { b: .005, r: .014 });
    // punho de garrucha: sai da traseira do corpo num pescoço fino, desce em curva e abre na ponta; o gatilho fica dentro de um aro redondo
    k.side(m.aqua, [[-.12, .135, .04], [-.21, .125, .08], [-.3, .06, .09], [-.355, -.05, .09], [-.41, -.185, .03], [-.29, -.25, .03], [-.265, -.15, .08], [-.215, -.06, .09], [-.13, -.03, .05], [-.06, -.02]], .1, { b: .046 }).side(m.pearl, [[-.385, -.155], [-.425, -.2, .03], [-.415, -.225, .025], [-.295, -.29, .025], [-.265, -.27, .03], [-.268, -.215]], .108, { b: .036, r: .02 });
    k.both(m.pearl, [[-.2, .06, .03], [-.27, .015, .04], [-.33, -.09, .05], [-.35, -.15, .02], [-.305, -.175, .02], [-.27, -.09, .05], [-.2, .0, .04]], .014, .047, { b: .006, r: .02 }); for (let i = 0; i < 4; i++) k.both(m.aqua, [[-.262 - i * .014, -.012 - i * .032], [-.268 - i * .014, -.024 - i * .032], [-.312 - i * .011, -.004 - i * .034], [-.306 - i * .011, .008 - i * .034]], .01, .054, { b: .004, r: .004 });
    k.put(m.aqua, new THREE.TorusGeometry(.066, .017, 16, 44).rotateY(Math.PI / 2).translate(0, -.062, -.03)).side(m.orange, [[.045, .0], [.03, -.045, .02], [.044, -.085], [.026, -.09], [.008, -.045, .02], [.012, .0]], .028, { b: .01, r: .01 });
    for (const v of [.115, .035]) { k.tank(m.clear, lying(new THREE.CapsuleGeometry(.036, .27, 8, 24)), AGUA, .036, .17, V(0, v, -.44), .9); k.turn(m.pearl, [[.3, .03], [.32, .043], [.345, .043], [.36, .034]], v).turn(m.pearl, [[.56, .034], [.575, .044], [.625, .042], [.655, .03], [.66, .026], [.66, .016], [.6, .014]], v).ring(m.orange, .043, .006, .6, v).tube(m.dark, .016, .61, .64, v); }
    k.side(m.pearl, [[.55, .13], [.55, .02], [.6, .02], [.6, .13]], .034, { b: .012 }); k.parte = 'ferro'; k.side(m.orange, [[.575, .15], [.582, .19], [.6, .19], [.607, .15]], .014, { b: .005, r: .006 }); k.parte = ''; trilho(k, m.chrome, -.08, .14, .166, .042);
    k.moving = 1; k.side(m.orange, [[-.235, .1], [-.27, .17, .02], [-.24, .185, .02], [-.19, .115]], .034, { b: .012, r: .012 }); k.moving = 0;
    return k.end();
  },
  brook() { // submetralhadora de precisão: tanque azul deitado dentro de uma moldura clara
    const k = new Kit({ macio: 1, scale: 1.02, mz: [.68, .075], fore: [.33, -.05], trilho: [.02, .212], boca: [.68, .075, .042], baixo: [.34, -.085], flanco: [.12, .0] }), m = mats();
    k.tank(m.azure, lying(lathe([[0, -.3], [.05, -.29], [.082, -.24], [.088, -.16], [.088, .16], [.08, .24], [.05, .285], [0, .295]])), AGUA, .088, .29, V(0, .115, -.02), .92);
    k.side(m.pearl, [[-.2, .03, .04], [-.12, .06, .04], [.34, .04, .05], [.38, .0, .04], [.3, -.04, .05], [-.16, -.035, .05]], .15, { b: .045 }).side(m.pearl, [[-.32, .2, .04], [-.24, .222, .04], [.32, .215, .05], [.42, .17, .05], [.42, .15], [.3, .188, .04], [-.24, .192, .04], [-.32, .165]], .1, { b: .03 });
    for (const u of [-.22, .12]) k.side(m.pearl, [[u - .03, .2], [u + .05, .2], [u + .09, .02], [u + .01, .02]], .194, { b: .03, r: .025 }); k.turn(m.pearl, [[.24, .09], [.26, .1], [.33, .096], [.38, .07], [.42, .05]], .1);
    k.turn(m.orange, [[.38, .05], [.4, .056], [.5, .05], [.52, .044], [.6, .042], [.6, .03]], .075).tube(m.chrome, .026, .58, .66, .075); for (let i = 0; i < 3; i++) k.ring(m.yellow, .053 - i * .002, .006, .42 + i * .035, .075); boca(k, m, .68, .075, .042, m.orange);
    k.side(m.orange, [[.21, -.02], [.45, .015], [.46, -.03, .03], [.4, -.085, .04], [.25, -.095, .04]], .096, { b: .04 }); punho(k, m.sky, m.pearl); gatilho(k, m.pearl, m.orange, .01, -.01);
    k.side(m.sky, [[-.15, .05], [-.32, .06, .05], [-.5, .085, .05], [-.535, .06, .04], [-.55, -.13, .05], [-.47, -.14, .04], [-.43, -.03, .05], [-.3, -.02, .06], [-.16, -.02]], .09, { b: .04 }).side(m.rubber, [[-.525, .08], [-.558, .07, .02], [-.572, -.13, .03], [-.54, -.14]], .096, { b: .03, r: .015 });
    trilho(k, m.chrome, -.1, .16, .218, .044); k.knob(m.orange, .03, .1, -.29, .2);
    return k.end();
  },
  drizzle() { // submetralhadora rápida: carregador comprido e transparente
    const k = new Kit({ macio: 1, scale: 1.06, mz: [.5, .115], fore: [.36, -.03], trilho: [.05, .2], boca: [.5, .115, .042], baixo: [.385, -.035], flanco: [.17, .1], cresce: [-.02, 1.3, -.41] }), m = mats();
    k.side(m.pearl, [[-.26, .1, .05], [-.18, .18, .06], [.1, .195, .06], [.36, .185, .05], [.42, .13, .05], [.38, .05, .05], [.1, .03, .05], [-.2, .04, .05]], .13, { b: .05 }).side(m.coral, [[-.1, .15, .03], [-.02, .205, .04], [.36, .2, .04], [.4, .16], [.24, .155, .03]], .112, { b: .04 });
    k.side(m.blue, [[.24, .07], [.21, -.06, .04], [.05, -.075, .04], [.03, -.02, .04], [-.06, -.01], [-.09, -.2, .05], [-.42, -.12, .05], [-.52, -.0, .05], [-.52, .13, .04], [-.44, .16, .04], [-.24, .12, .05], [-.1, .09]], .098, { b: .042, holes: [Object.assign([[-.13, .035], [-.135, -.13], [-.36, -.08], [-.42, .02], [-.4, .07], [-.24, .05]], { r: .04 })] });
    k.side(m.rubber, [[-.5, .13], [-.54, .12, .03], [-.545, -.0, .03], [-.505, -.02]], .104, { b: .034, r: .02 }).side(m.sky, [[-.075, -.03], [-.105, -.2, .04], [-.21, -.18, .04], [-.17, -.02]], .112, { b: .045 }); gatilho(k, m.blue, m.orange, -.04, .015);
    // carregador longo: moldura com um vidro alto, e dentro as cápsulas empilhadas
    k.parte = 'pente'; k.side(m.sky, [[.066, .0], [.214, .0], [.216, -.4, .055], [.07, -.41, .055]], .09, { b: .02, holes: [janela([[.1, -.045], [.182, -.045], [.184, -.36], [.104, -.365]])] }).tank(m.clear, caixa([[-.05, .175], [.05, .175], [.052, -.175], [-.046, -.18]], .078), AGUA, .17, .05, V(0, -.2, -.142), .92);
    for (let i = 0; i < 9; i++) k.put(m.coral, new THREE.CapsuleGeometry(.0105, .034, 5, 14).rotateX(Math.PI / 2).translate(0, -.066 - i * .035, -.142)); k.parte = '';
    k.side(m.coral, [[.28, .055], [.42, .06], [.43, .02, .03], [.39, -.05, .04], [.34, -.05, .03], [.32, .0, .04]], .066, { b: .03 }).tube(m.dark, .03, .38, .45, .115); boca(k, m, .5, .115, .042, m.coral);
    trilho(k, m.chrome, -.06, .22, .207, .042); k.moving = 1; k.both(m.chrome, [[.0, .1], [.01, .125], [.09, .125], [.08, .1]], .014, .068, { b: .005, r: .01 }); k.moving = 0;
    return k.end();
  },
  fizz() { // lançador de bolhas: boca larga cheia de furos e um pote de sabão embaixo
    const k = new Kit({ macio: 1, scale: 1.12, mz: [.4, .09], trilho: [-.02, .2], flanco: [.17, .05], cresce: [-.065, 1.3, -.33] }), m = mats();
    k.side(m.sky, [[-.2, .03, .06], [-.19, .15, .06], [-.05, .195, .06], [.2, .2, .05], [.26, .15, .05], [.26, .02, .05], [.14, -.02, .05], [-.14, -.02, .05]], .15, { b: .06 }); punho(k, m.sky, m.pearl, -.02, .0); gatilho(k, m.sky, m.yellow, .0, .0);
    k.turn(m.yellow, [[.23, .09], [.26, .115], [.31, .128], [.37, .13], [.395, .12], [.4, .106], [.37, .1]], .09).turn(m.pearl, [[.3, 0], [.352, .0], [.36, .09], [.35, .104], [.3, .104]], .09); for (const [n, r] of [[1, 0], [6, .042], [11, .08]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; k.tube(m.dark, .0125, .34, .367, .09 + Math.sin(a) * r, Math.cos(a) * r).ring(m.aqua, .0135, .0035, .367, .09 + Math.sin(a) * r, Math.cos(a) * r); }
    for (const s of [-1, 1]) { k.put(m.yellow, new THREE.TorusGeometry(.055, .013, 12, 32).rotateY(Math.PI / 2).translate(s * .078, .095, .03)); for (let i = 0; i < 8; i++) k.put(m.yellow, new THREE.SphereGeometry(.013, 10, 8).translate(s * .078, .095 + Math.sin(i * .785) * .068, .03 + Math.cos(i * .785) * .068)); k.put(m.violet, new THREE.SphereGeometry(.048, 20, 14).scale(.4, 1, 1).translate(s * .076, .095, .03)); k.put(m.yellow, new THREE.TorusGeometry(.028, .008, 10, 24).rotateY(Math.PI / 2).translate(s * .078, .13, -.12)); }
    for (let i = 0; i < 3; i++) k.both(m.yellow, [[-.11, .165 - i * .045], [-.27 + i * .02, .225 - i * .07, .025], [-.3 + i * .02, .185 - i * .07, .025], [-.13, .105 - i * .045]], .024, .058, { b: .011, r: .02 }); // asinhas
    k.put(m.yellow, new THREE.CylinderGeometry(.062, .068, .05, 32).translate(0, -.04, -.17)); k.parte = 'pente'; k.tank(m.clear, lathe([[0, -.17], [.06, -.168], [.084, -.15], [.09, -.1], [.09, .02], [.082, .07], [.056, .095], [0, .096]]), 0x8a5cf0, .13, .085, V(0, -.16, -.17), .92); k.parte = '';
    k.side(m.pearl, [[-.12, .19], [-.08, .215, .02], [.16, .22, .02], [.2, .195]], .06, { b: .016, r: .015 });
    return k.end();
  },
  current() { // fuzil de assalto padrão
    const k = new Kit({ macio: 1, scale: 1.02, mz: [.78, .1], fore: [.4, -.01], trilho: [.05, .205], boca: [.78, .1, .04], baixo: [.44, -.035], flanco: [.12, .06], cresce: [-.0, 1.4, -.255] }), m = mats();
    k.side(m.navy, [[-.24, .04, .05], [-.2, .15, .05], [.0, .18, .05], [.36, .178, .05], [.54, .15, .05], [.56, .07, .05], [.5, .0, .05], [.3, -.03, .05], [-.16, -.03, .05]], .13, { b: .05 }).side(m.pearl, [[-.2, .13, .04], [-.06, .178, .04], [.3, .19, .04], [.42, .165], [.28, .115, .05], [.1, .1, .05], [-.02, .05, .05], [-.16, .06, .05]], .142, { b: .04 });
    k.both(m.sky, [[.3, .085], [.33, .108], [.5, .108], [.48, .085]], .012, .063, { b: .005, r: .011 }); punho(k, m.navy, m.sky); gatilho(k, m.navy, m.orange);
    // carregador laranja inclinado, com frisos de cima a baixo e a água nos vãos
    k.parte = 'pente'; k.side(m.orange, [[.182, .0], [.312, .0], [.342, -.235, .03], [.214, -.25, .03]], .094, { b: .022, holes: [0, 1].map(i => janela([[.199 + i * .053, -.052], [.24 + i * .053, -.052], [.263 + i * .053, -.202], [.223 + i * .053, -.206]], .014)) }).tank(m.clear, caixa([[-.06, .105], [.055, .105], [.082, -.105], [-.034, -.115]], .08), AGUA, .105, .06, V(0, -.12, -.25), .92);
    k.side(m.yellow, [[.186, -.012], [.185, -.034], [.316, -.034], [.314, -.012]], .1, { b: .014, r: .009 }); k.parte = 'base'; k.side(m.navy, [[.208, -.232], [.211, -.272, .025], [.356, -.256, .025], [.35, -.217]], .102, { b: .032, r: .02 }); k.parte = '';
    k.side(m.orange, [[.34, .02], [.52, .05], [.54, .02, .03], [.5, -.035, .04], [.36, -.045, .04]], .108, { b: .042 }); for (let i = 0; i < 4; i++) k.both(m.yellow, [[.375 + i * .036, .01], [.387 + i * .036, .01], [.38 + i * .036, -.03], [.368 + i * .036, -.03]], .008, .053, { b: .003, r: .003 });
    k.tube(m.navy, .036, .52, .62, .1).tube(m.chrome, .024, .6, .74, .1); boca(k, m, .78, .1, .04, m.orange); trilho(k, m.chrome, -.1, .28, .196, .046); ferro(k, m.orange, -.14, .5, .175);
    k.tube(m.chrome, .026, -.46, -.2, .09).side(m.orange, [[-.27, .075], [-.27, .035, .02], [-.46, .0, .03], [-.46, .04]], .04, { b: .016, r: .016 }).side(m.navy, [[-.42, .14, .04], [-.6, .15, .05], [-.62, -.14, .06], [-.54, -.15, .05], [-.48, -.02, .06], [-.4, .03, .04]], .086, { b: .04 }).side(m.rubber, [[-.592, .145], [-.63, .135, .03], [-.645, -.135, .03], [-.605, -.15]], .092, { b: .032, r: .02 });
    k.moving = 1; k.both(m.chrome, [[.1, .135], [.11, .158], [.19, .158], [.18, .135]], .014, .073, { b: .005, r: .01 }); k.moving = 0;
    return k.end();
  },
  rapids() { // fuzil rápido: corpo translúcido, dá para ver a água correndo
    const k = new Kit({ macio: 1, scale: 1.04, mz: [.62, .105], fore: [.38, -.04], trilho: [.06, .2], boca: [.62, .105, .044], baixo: [.38, -.05], flanco: [.36, .05], cresce: [-.01, 1.4, -.28] }), m = mats();
    k.tank(m.azure, caixa([[-.24, .055, .05], [-.21, .12, .05], [.24, .125, .05], [.3, .06, .05], [.24, -.05, .05], [-.18, -.055, .05]], .134, .05, .05), 0x12c4d8, .09, .26, V(0, .08, -.0), .9);
    k.side(m.teal, [[-.2, .175], [-.16, .205, .03], [.4, .205, .03], [.47, .17, .03], [.44, .155], [-.16, .16]], .106, { b: .03, r: .015 }).side(m.sky, [[.24, .11, .04], [.5, .115, .04], [.53, .07, .04], [.48, .02, .04], [.26, .015, .04]], .15, { b: .045 }).both(m.cream, [[.29, .055], [.31, .082], [.47, .082], [.45, .055]], .01, .073, { b: .004, r: .012 });
    k.side(m.sky, [[-.16, .03, .03], [.27, .03, .03], [.24, -.02, .04], [.17, -.045, .04], [-.14, -.03, .04]], .12, { b: .042 }).side(m.cream, [[.25, .03], [.48, .035], [.5, -.01, .03], [.45, -.06, .04], [.28, -.06, .04]], .092, { b: .04 });
    punho(k, m.cream, m.sky); gatilho(k, m.sky, m.orange); 
    // carregador creme e largo, de gomos atravessados, com um visor alto no meio
    k.parte = 'pente'; k.side(m.cream, [[.122, .01], [.262, .01], [.274, -.27, .025], [.134, -.28, .025]], .1, { b: .024, holes: [janela([[.168, -.045], [.222, -.045], [.23, -.225], [.176, -.228]], .026)] }).tank(m.ice, caixa([[-.045, .115], [.045, .115], [.052, -.12], [-.038, -.12]], .086), 0x12c4d8, .115, .045, V(0, -.13, -.198), .92);
    for (let i = 0; i < 6; i++) for (const [a, b] of [[.128, .157], [.236, .266]]) k.both(m.teal, [[a + i * .0014, -.055 - i * .03], [a + i * .0014, -.066 - i * .03], [b + i * .0014, -.066 - i * .03], [b + i * .0014, -.055 - i * .03]], .008, .05, { b: .003, r: .004 }); k.parte = 'base'; k.side(m.teal, [[.124, -.262], [.126, -.305, .025], [.288, -.293, .025], [.284, -.25]], .108, { b: .034, r: .02 }); k.parte = '';
    k.side(m.teal, [[-.16, .15, .04], [-.3, .14, .04], [-.42, .1, .05], [-.43, .0, .05], [-.36, -.02, .04], [-.28, .02, .05], [-.16, .0]], .11, { b: .044 }).side(m.cream, [[-.41, .115], [-.455, .1, .03], [-.46, -.01, .03], [-.415, -.03]], .106, { b: .036, r: .02 });
    k.turn(m.teal, [[.49, .05], [.52, .054], [.56, .046], [.57, .04]], .105); boca(k, m, .62, .105, .044, m.orange); trilho(k, m.chrome, -.08, .26, .207, .044); for (const u of [-.1, .2]) k.knob(m.orange, .02, .142, u, .09);
    k.moving = 1; k.side(m.orange, [[.32, .19], [.33, .228], [.38, .228], [.39, .19]], .036, { b: .012, r: .012 }); k.moving = 0;
    return k.end();
  },
  torrent() { // metralhadora leve: cano grosso e um galão d'água por baixo
    const k = new Kit({ macio: 1, scale: 1.08, mz: [.82, .11], fore: [.46, -.02], trilho: [.04, .222], boca: [.82, .11, .052], baixo: [.53, -.04], flanco: [.3, .03], cresce: [-.03, 1.4, -.23] }), m = mats();
    k.side(m.green, [[-.26, .03, .05], [-.22, .16, .06], [.02, .2, .06], [.34, .195, .05], [.44, .13, .05], [.42, .01, .05], [.24, -.045, .06], [-.18, -.035, .05]], .16, { b: .058 }).side(m.dark, [[-.12, .15, .04], [.06, .195, .04], [.22, .18, .04], [.3, .1, .05], [.16, .055, .05], [-.08, .07, .05]], .172, { b: .04 }).both(m.lime, [[-.04, .11], [.0, .15], [.16, .145], [.2, .11]], .012, .083, { b: .005, r: .016 });
    // carregador curto e gordo, de frente redonda, com a água à mostra entre as nervuras
    k.parte = 'pente'; k.tank(m.clear, prisma(emD(.145, .345, .078), .2), 0x19c8e8, .1, .1, V(0, -.13, 0), .93).put(m.orange, prisma(emD(.135, .355, .088), .052).translate(0, -.05, 0)).side(m.orange, [[.132, -.04], [.165, -.04], [.165, -.225], [.132, -.225]], .176, { b: .024, r: .014 });
    for (let i = 0; i < 5; i++) { const a = (i - 2) * .72; k.put(m.orange, new THREE.CapsuleGeometry(.0125, .15, 6, 16).translate(Math.sin(a) * .08, -.13, -(.267 + Math.cos(a) * .08))); } k.parte = 'base'; k.put(m.orange, prisma(emD(.135, .357, .09), .05).translate(0, -.225, 0)).put(m.dark, prisma(emD(.15, .342, .075), .03).translate(0, -.252, 0)).put(m.lime, new THREE.TorusGeometry(.03, .007, 10, 28).rotateX(Math.PI / 2).translate(0, -.268, -.265)); k.parte = '';
    k.side(m.dark, [[.12, .02], [.12, -.032, .02], [.365, -.032, .02], [.365, .02]], .15, { b: .036, r: .02 });
    punho(k, m.lime, m.dark, -.02); gatilho(k, m.dark, m.orange, -.03, -.01);
    k.turn(m.orange, [[.4, .062], [.43, .075], [.62, .072], [.65, .058], [.66, .046]], .11); for (let i = 0; i < 6; i++) k.ring(m.yellow, .0735, .006, .45 + i * .03, .11); k.tube(m.chrome, .036, .64, .78, .11); boca(k, m, .82, .11, .052, m.lime);
    k.side(m.green, [[.42, .05], [.6, .055], [.61, .0, .04], [.56, -.05, .04], [.46, -.05, .04]], .1, { b: .042 }); for (const s of [-1, 1]) k.tube(m.orange, .017, -.5, -.2, .125, s * .036).tube(m.orange, .017, -.5, -.2, .045, s * .036);
    k.side(m.green, [[-.33, .16, .03], [-.39, .16, .03], [-.39, .01, .03], [-.33, .01, .03]], .124, { b: .036 }).side(m.dark, [[-.46, .17, .05], [-.6, .17, .05], [-.63, -.13, .06], [-.55, -.16, .05], [-.48, -.03, .06]], .104, { b: .046 }).side(m.rubber, [[-.592, .165], [-.63, .15, .03], [-.655, -.12, .03], [-.612, -.15]], .11, { b: .038, r: .02 });
    trilho(k, m.chrome, -.12, .24, .212, .05); ferro(k, m.orange, -.17, .38, .185); k.moving = 1; k.both(m.chrome, [[.26, .14], [.27, .165], [.36, .165], [.35, .14]], .016, .083, { b: .006, r: .011 }); k.moving = 0;
    return k.end();
  },
  monsoon() { // metralhadora pesada: um bloco com um galão d'água enorme
    const k = new Kit({ macio: 1, scale: 1.12, mz: [.7, .1], fore: [.5, -.03], trilho: [.09, .31], boca: [.7, .1, .058], baixo: [.54, -.065], flanco: [.12, .06], cresce: [-.045, 1.18, -.39, .27] }), m = mats();
    k.side(m.navy, [[-.24, .04, .06], [-.2, .18, .06], [.0, .22, .06], [.46, .215, .06], [.56, .15, .06], [.56, .02, .06], [.46, -.04, .06], [-.16, -.04, .06]], .19, { b: .07 }).side(m.pearl, [[.06, .2, .04], [.12, .232, .04], [.48, .228, .05], [.56, .17, .05], [.5, .13, .05], [.16, .14, .05]], .2, { b: .05 }).both(m.sky, [[.08, .07], [.12, .1], [.4, .1], [.36, .07]], .012, .093, { b: .005, r: .014 });
    // tambor deitado ao longo do cano: faces de vidro, cinta laranja com ressaltos e a água girando lá dentro
    k.parte = 'pente'; { const v = -.215, u = .27; k.tank(m.clear, lying(lathe([[0, -.115], [.12, -.115], [.148, -.108], [.156, -.09], [.156, .09], [.148, .108], [.12, .115], [0, .115]], 48)), AGUA, .156, .11, V(0, v, -u), .93);
    k.turn(m.orange, [[u - .058, .15], [u - .056, .165], [u - .045, .172], [u + .045, .172], [u + .056, .165], [u + .058, .15]], v, 0, 52); for (const s of [-1, 1]) k.ring(m.yellow, .153, .0095, u + s * .1, v).turn(m.orange, s < 0 ? [[u - .13, 0], [u - .13, .03], [u - .124, .042], [u - .105, .046]] : [[u + .105, .046], [u + .124, .042], [u + .13, .03], [u + .13, 0]], v);
    for (let i = 0; i < 12; i++) { const a = i * .5236; k.put(m.yellow, new THREE.CapsuleGeometry(.009, .07, 5, 12).rotateX(Math.PI / 2).translate(Math.cos(a) * .172, v + Math.sin(a) * .172, -u)); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i * 1.0472; k.put(m.orange, new THREE.CapsuleGeometry(.0065, .075, 4, 10).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * .088, v + Math.sin(a) * .088, -(u + s * .117))); } } k.parte = '';
    k.side(m.orange, [[.12, .0], [.11, -.045, .03], [.41, -.045, .03], [.42, .0]], .13, { b: .04, r: .02 }); punho(k, m.dark, m.orange, -.03, -.01); gatilho(k, m.orange, m.yellow, -.045, -.02);
    k.turn(m.orange, [[.54, .07], [.56, .082], [.61, .08], [.63, .064]], .1); boca(k, m, .7, .1, .058, m.yellow); for (let i = 0; i < 6; i++) k.tube(m.chrome, .012, .6, .685, .1 + Math.sin(i * 1.047) * .046, Math.cos(i * 1.047) * .046);
    k.side(m.orange, [[.42, -.005], [.6, .02], [.61, -.04, .04], [.55, -.075, .04], [.46, -.075, .04]], .11, { b: .046 });
    k.side(m.dark, [[-.2, .1, .05], [-.32, .12, .05], [-.34, -.05, .06], [-.24, -.045, .05], [-.18, .0]], .12, { b: .05 }).side(m.navy, [[-.28, .16, .06], [-.54, .165, .06], [-.57, .1, .05], [-.57, -.1, .06], [-.48, -.13, .06], [-.3, -.09, .06]], .16, { b: .065 }).side(m.rubber, [[-.545, .155], [-.585, .14, .03], [-.59, -.1, .03], [-.55, -.125]], .166, { b: .05, r: .02 }).side(m.orange, [[-.46, .15], [-.44, .19, .03], [-.31, .19, .03], [-.29, .15]], .12, { b: .036, r: .02 });
    k.tube(m.chrome, .016, -.02, .2, .29).side(m.chrome, [[-.03, .2], [-.03, .3, .02], [.0, .3, .02], [.0, .2]], .03, { b: .01, r: .012 }); // alça de carregar
    k.side(m.chrome, [[.18, .2], [.18, .3, .02], [.21, .3, .02], [.21, .2]], .03, { b: .01, r: .012 }); k.moving = 1; k.both(m.chrome, [[.42, .15], [.43, .178], [.52, .178], [.51, .15]], .016, .1, { b: .006, r: .012 }); k.moving = 0;
    return k.end();
  },
  surge() { // calibre 12 de bombear: o tubo de baixo guarda a água dos cartuchos
    const k = new Kit({ macio: 1, scale: 1.04, mz: [.98, .125], fore: [.44, -.01], trilho: [.02, .2], boca: [.98, .125, .046], flanco: [.1, .07] }), m = mats();
    k.side(m.pearl, [[-.2, .04, .05], [-.17, .15, .05], [.02, .18, .05], [.26, .175, .05], [.32, .12, .05], [.3, .02, .05], [.18, -.03, .05], [-.12, -.035, .05]], .126, { b: .05 }).side(m.blue, [[-.21, .02, .05], [-.16, .065, .05], [.06, .06, .05], [.24, .02, .05], [.18, -.045, .04], [-.12, -.05, .05]], .134, { b: .044 }).both(m.aqua, [[.02, .1], [.05, .13], [.22, .13], [.2, .1]], .014, .062, { b: .005, r: .013 });
    k.tube(m.pearl, .04, .28, .93, .125).turn(m.pearl, [[.28, .04], [.29, .05], [.36, .05], [.38, .04]], .125); boca(k, m, .98, .125, .046, m.red); k.tank(m.clear, lying(new THREE.CapsuleGeometry(.034, .5, 8, 26)), 0x12b8f4, .034, .28, V(0, .04, -.58), .92).turn(m.red, [[.82, .034], [.83, .048], [.88, .048], [.91, .034], [.915, 0]], .04).side(m.blue, [[.8, .17], [.8, .0], [.845, .0], [.845, .17]], .05, { b: .016, r: .015 });
    k.moving = 1; k.side(m.blue, [[.33, .06, .04], [.62, .075, .04], [.65, .03, .04], [.6, -.035, .05], [.36, -.045, .05]], .12, { b: .046 }); for (let i = 0; i < 6; i++) k.both(m.sky, [[.385 + i * .036, .03], [.399 + i * .036, .03], [.394 + i * .036, -.018], [.38 + i * .036, -.018]], .01, .059, { b: .004, r: .004 }); k.moving = 0;
    punho(k, m.blue, m.aqua); gatilho(k, m.blue, m.red, .0, -.012); trilho(k, m.blue, -.12, .2, .187, .046); ferro(k, m.blue, -.16, .82, .165);
    k.tube(m.chrome, .026, -.4, -.16, .06).side(m.blue, [[-.3, .1, .04], [-.38, .1, .04], [-.58, .02, .05], [-.6, -.17, .06], [-.52, -.18, .05], [-.44, -.06, .06], [-.3, .01, .04]], .084, { b: .04 }).side(m.pearl, [[-.28, .13, .04], [-.56, .13, .05], [-.57, .03, .04], [-.4, .07, .04], [-.29, .08, .03]], .1, { b: .04 }).side(m.rubber, [[-.56, .12], [-.605, .1, .03], [-.625, -.16, .03], [-.58, -.18]], .096, { b: .034, r: .02 });
    return k.end();
  },
  heron() { // rifle de caça de ferrolho: comprido e fino
    const k = new Kit({ macio: 1, scale: 1, mz: [1.0, .115], fore: [.42, .0], trilho: [.0, .19], boca: [1.0, .115, .036], baixo: [.45, -.005], flanco: [.2, .1], cresce: [.01, 1.6, -.14] }), m = mats();
    k.side(m.blue, [[-.22, .06, .05], [-.16, .15, .05], [.1, .175, .05], [.5, .165, .05], [.64, .14, .04], [.64, .085, .04], [.46, .045, .05], [.22, -.02, .06], [-.14, -.02, .05]], .114, { b: .046 }).side(m.pearl, [[-.06, .1, .04], [.06, .145, .04], [.36, .14, .04], [.5, .105, .04], [.34, .065, .05], [.1, .045, .05]], .124, { b: .034 }).both(m.yellow, [[.04, .075], [.07, .1], [.2, .1], [.17, .075]], .01, .06, { b: .004, r: .012 });
    k.side(m.orange, [[.3, .03], [.6, .09], [.62, .06, .02], [.5, .0, .05], [.34, -.03, .05]], .08, { b: .036 }); // carregador curto e inclinado, com uma escotilha
    k.parte = 'pente'; k.side(m.orange, [[.165, .01], [.295, .01], [.318, -.125, .035], [.2, -.155, .035]], .086, { b: .02, holes: [janela([[.2, -.03], [.274, -.03], [.288, -.1], [.217, -.115]], .03)] }).tank(m.clear, caixa([[-.045, .055], [.045, .055], [.058, -.055], [-.03, -.06]], .074), AGUA, .055, .045, V(0, -.07, -.24), .92); for (let i = 0; i < 2; i++) k.both(m.yellow, [[.207 + i * .004, -.128 - i * .0], [.21, -.137], [.3, -.115], [.298, -.106]], .006, .043, { b: .002, r: .003 }); k.parte = '';
    punho(k, m.blue, m.orange, .0, .01); k.side(m.blue, [[-.1, .1, .05], [-.3, .11, .05], [-.59, .08, .05], [-.62, -.14, .06], [-.52, -.16, .05], [-.36, -.03, .06], [-.14, -.0]], .096, { b: .042, holes: [Object.assign([[-.3, .055], [-.38, .025], [-.52, -.075], [-.55, .035]], { r: .03 })] }).side(m.rubber, [[-.59, .06], [-.632, .05, .03], [-.645, -.14, .03], [-.6, -.165]], .102, { b: .036, r: .02 }).side(m.pearl, [[-.56, .05], [-.53, .115, .03], [-.34, .13, .03], [-.29, .08]], .076, { b: .032, r: .02 }); gatilho(k, m.blue, m.orange, .0, -.01);
    k.tube(m.chrome, .026, .6, .86, .115).turn(m.orange, [[.82, .026], [.84, .034], [.96, .034], [.965, .028]], .115); for (let i = 0; i < 4; i++) k.ring(m.yellow, .034, .004, .86 + i * .025, .115); boca(k, m, 1.0, .115, .036, m.orange);
    trilho(k, m.chrome, -.1, .2, .184, .042); ferro(k, m.orange, -.14, .58, .15); k.moving = 1; k.put(m.chrome, new THREE.CapsuleGeometry(.012, .07, 5, 12).rotateZ(Math.PI / 2).translate(.085, .12, .06)).put(m.orange, new THREE.SphereGeometry(.028, 18, 14).translate(.135, .12, .06)).tube(m.chrome, .02, -.2, -.02, .135); k.moving = 0;
    return k.end();
  },
  crystal() { // rifle de caça semiautomático: todo transparente, com cano dourado por dentro
    const k = new Kit({ macio: 1, scale: 1, mz: [1.02, .11], fore: [.46, .0], trilho: [.02, .19], boca: [1.02, .11, .034], baixo: [.42, .042], flanco: [.3, .06], cresce: [.05, 1.55, -.12] }), m = mats();
    k.tank(m.ice, caixa([[-.38, .06, .05], [-.34, .12, .05], [.5, .12, .05], [.6, .085, .04], [.56, .035, .04], [.2, .0, .05], [-.32, -.01, .05]], .1, .05, .04), 0x8fe4ff, .065, .48, V(0, .045, .0), .86).tube(m.gold, .02, -.2, .9, .11).tube(m.gold, .032, -.08, .12, .11);
    k.side(m.pearl, [[-.4, .135], [-.36, .165, .03], [.5, .165, .03], [.58, .14, .03], [.5, .142], [-.36, .142]], .07, { b: .016, r: .015 }).side(m.gold, [[-.12, .162], [-.1, .182], [.46, .182], [.48, .162]], .04, { b: .008, r: .01 });
    k.parte = 'pente'; k.tank(m.ice, caixa([[-.06, .08], [.06, .08], [.055, -.08, .04], [-.05, -.09, .04]], .08), 0x8fe4ff, .085, .055, V(0, -.03, -.2), .9); k.parte = 'base'; k.side(m.gold, [[.14, -.095], [.146, -.14, .03], [.262, -.135, .03], [.262, -.085]], .086, { b: .032, r: .02 }); k.parte = ''; k.both(m.gold, [[.32, .07], [.34, .09], [.46, .09], [.44, .07]], .01, .052, { b: .004, r: .009 });
    punho(k, m.dark, m.gold, .0, .02); gatilho(k, m.pearl, m.gold, .01, .01);
    k.side(m.pearl, [[-.34, .165, .04], [-.62, .16, .05], [-.64, -.08, .06], [-.54, -.1, .05], [-.42, .0, .06], [-.34, .01, .04]], .1, { b: .044 }).side(m.dark, [[-.36, .15, .03], [-.4, .18, .04], [-.6, .178, .04], [-.63, .1, .04], [-.55, .06, .05], [-.42, .1, .05]], .108, { b: .044 }).side(m.rubber, [[-.61, .15], [-.65, .14, .03], [-.66, -.07, .03], [-.62, -.095]], .106, { b: .036, r: .02 });
    k.turn(m.pearl, [[.56, .034], [.58, .042], [.64, .036], [.66, .026]], .11).tube(m.gold, .024, .88, .98, .11); boca(k, m, 1.02, .11, .034, m.gold); ferro(k, m.gold, -.22, .52, .165);
    k.moving = 1; k.both(m.gold, [[.0, .135], [.01, .155], [.08, .155], [.07, .135]], .012, .055, { b: .004, r: .009 }); k.moving = 0;
    return k.end();
  },
  coral() { // sniper leve: galão deitado à mostra no meio do corpo
    const k = new Kit({ macio: 1, scale: 1, mz: [1.04, .105], fore: [.44, .0], trilho: [.02, .2], boca: [1.04, .105, .038], baixo: [.52, .02], flanco: [.02, .06] }), m = mats();
    k.side(m.coral, [[-.2, .04, .05], [-.16, .145, .05], [.06, .18, .05], [.52, .172, .05], [.62, .13, .05], [.6, .06, .05], [.38, .035, .04], [.36, .1, .03], [.14, .1, .03], [.12, .0, .04], [-.12, -.02, .05]], .12, { b: .046 }).both(m.pearl, [[-.1, .09], [-.06, .125], [.1, .13], [.1, .1]], .012, .061, { b: .005, r: .014 });
    k.side(m.coral, [[.1, .0, .03], [.4, .02, .03], [.42, -.02, .03], [.36, -.045, .04], [.12, -.045, .04]], .11, { b: .042 }); // tambor de revólver: seis cápsulas de água em volta de um eixo
    for (let i = 0; i < 6; i++) { const a = i * 1.0472; k.tank(m.clear, lying(new THREE.CapsuleGeometry(.0225, .115, 8, 20)), 0x1f9dff, .0225, .08, V(Math.cos(a) * .047, .052 + Math.sin(a) * .047, -.245), .86); } k.tube(m.chrome, .02, .13, .36, .052); for (const u of [.158, .332]) k.turn(m.pearl, [[u - .012, 0], [u - .012, .062], [u - .006, .072], [u + .006, .072], [u + .012, .062], [u + .012, 0]], .052);
    k.side(m.orange, [[.4, .04], [.62, .07], [.63, .03, .03], [.56, -.01, .04], [.44, -.02, .04]], .088, { b: .038 }); punho(k, m.navy, m.coral); gatilho(k, m.navy, m.orange);
    k.side(m.navy, [[-.1, .1, .05], [-.3, .11, .05], [-.6, .1, .05], [-.62, -.14, .06], [-.52, -.16, .05], [-.36, -.02, .06], [-.14, -.0]], .096, { b: .042, holes: [Object.assign([[-.3, .055], [-.38, .03], [-.52, -.07], [-.55, .05]], { r: .03 })] }).side(m.orange, [[-.5, .09], [-.47, .128, .03], [-.3, .13, .03], [-.27, .1]], .074, { b: .03, r: .02 }).side(m.rubber, [[-.59, .09], [-.632, .08, .03], [-.645, -.13, .03], [-.6, -.155]], .102, { b: .036, r: .02 });
    k.turn(m.pearl, [[.58, .046], [.61, .05], [.66, .042], [.68, .034]], .105).turn(m.orange, [[.66, .034], [.68, .04], [.95, .036], [.98, .03]], .105); for (let i = 0; i < 5; i++) k.ring(m.yellow, .0385, .0045, .73 + i * .045, .105); boca(k, m, 1.04, .105, .038, m.coral);
    trilho(k, m.chrome, -.1, .3, .19, .044); luneta(k, m, m.coral, m.navy, .06, .285, .36, .042);
    k.moving = 1; k.put(m.chrome, new THREE.CapsuleGeometry(.012, .06, 5, 12).rotateZ(Math.PI / 2).translate(.085, .13, .1)).put(m.orange, new THREE.SphereGeometry(.024, 18, 14).translate(.13, .13, .1)); k.moving = 0;
    return k.end();
  },
  abyss() { // sniper pesado: cano grosso, tanque de água funda e bipé recolhido
    const k = new Kit({ macio: 1, scale: 1.08, mz: [1.12, .11], fore: [.44, -.03], trilho: [.04, .232], boca: [1.12, .11, .052], baixo: [.4, -.03], flanco: [.1, .05], cresce: [-.01, 1.4, -.215] }), m = mats();
    k.side(m.navy, [[-.24, .03, .06], [-.2, .17, .06], [.04, .21, .06], [.46, .2, .06], [.62, .165, .05], [.62, .06, .05], [.46, -.02, .06], [-.16, -.04, .05]], .156, { b: .06 }).side(m.pearl, [[-.16, .14, .04], [.0, .19, .05], [.4, .185, .05], [.54, .14, .05], [.36, .11, .05], [.02, .1, .05], [-.12, .08, .05]], .168, { b: .042 }).both(m.sky, [[.12, .055], [.15, .08], [.44, .08], [.4, .055]], .012, .077, { b: .005, r: .012 });
    
    // carregador amarelo e fundo, com três visores deitados, um para cada andar de água
    k.parte = 'pente'; k.side(m.yellow, [[.15, .0], [.33, .0], [.345, -.215, .035], [.172, -.23, .035]], .122, { b: .026, holes: [0, 1, 2].map(i => janela([[.183 + i * .004, -.052 - i * .05], [.302 + i * .004, -.052 - i * .05], [.304 + i * .004, -.08 - i * .05], [.185 + i * .004, -.08 - i * .05]], .013)) }).tank(m.azure, caixa([[-.07, .095], [.07, .095], [.078, -.09], [-.056, -.095]], .106), 0x0d6ae0, .095, .07, V(0, -.115, -.245), .92);
    k.side(m.navy, [[.146, -.02, .01], [.166, -.02, .01], [.186, -.205, .01], [.166, -.21, .01]], .09, { b: .012 }); k.parte = 'base'; k.side(m.navy, [[.166, -.21], [.17, -.248, .025], [.358, -.232, .025], [.352, -.194]], .13, { b: .04, r: .02 }); k.parte = ''; punho(k, m.dark, m.yellow); gatilho(k, m.navy, m.orange, .0, -.02);
    k.side(m.navy, [[-.18, .13, .05], [-.38, .15, .06], [-.6, .15, .06], [-.64, -.0, .05], [-.62, -.17, .06], [-.5, -.18, .06], [-.34, -.05, .06], [-.18, -.01]], .124, { b: .054, holes: [Object.assign([[-.3, .06], [-.36, .02], [-.5, -.09], [-.53, .04], [-.48, .07]], { r: .035 })] }).side(m.yellow, [[-.55, .13], [-.52, .182, .03], [-.32, .182, .03], [-.29, .135]], .096, { b: .036, r: .02 }).side(m.rubber, [[-.6, .14], [-.648, .125, .03], [-.655, -.15, .03], [-.61, -.175]], .13, { b: .044, r: .02 });
    k.turn(m.navy, [[.58, .066], [.61, .076], [.84, .07], [.87, .056]], .11).turn(m.pearl, [[.655, .071], [.665, .079], [.79, .076], [.8, .067]], .11).tube(m.chrome, .038, .85, 1.02, .11).turn(m.yellow, [[.98, .04], [1.0, .054], [1.06, .054], [1.07, .046]], .11); boca(k, m, 1.12, .11, .052, m.orange); for (const u of [.63, .82]) k.ring(m.yellow, .073, .007, u, .11);
    for (const s of [-1, 1]) k.put(m.grey, new THREE.CapsuleGeometry(.013, .3, 6, 14).rotateX(Math.PI / 2 - .06).translate(s * .038, .012, -.62)).put(m.rubber, new THREE.SphereGeometry(.024, 16, 12).translate(s * .038, .022, -.455)); k.side(m.grey, [[.76, .05], [.76, -.01, .02], [.81, -.01, .02], [.81, .05]], .11, { b: .03, r: .015 }); // bipé dobrado para trás
    trilho(k, m.chrome, -.12, .34, .222, .05); luneta(k, m, m.navy, m.yellow, .08, .335, .46, .053); k.moving = 1; k.put(m.chrome, new THREE.CapsuleGeometry(.014, .07, 5, 12).rotateZ(Math.PI / 2).translate(.105, .15, .1)).put(m.orange, new THREE.SphereGeometry(.029, 18, 14).translate(.158, .15, .1)); k.moving = 0;
    return k.end();
  },
  typhoon() { // lançador de ombro: um tubo largo, com a água girando no meio e o foguete na boca
    const k = new Kit({ macio: 1, scale: 1.02, mz: [.72, .16], fore: [.3, -.06], trilho: [.0, .29], flanco: [.1, .1] }), m = mats();
    k.turn(m.sky, [[-.5, .075], [-.47, .1], [-.42, .11], [-.17, .112], [-.13, .104]], .16, 0, 48).turn(m.sky, [[.2, .104], [.24, .112], [.46, .112], [.52, .104]], .16, 0, 48).turn(m.orange, [[-.48, .082], [-.52, .092], [-.6, .135], [-.66, .15], [-.685, .144], [-.69, .13], [-.66, .118], [-.58, .072], [-.5, .06]], .16, 0, 48);
    k.turn(m.pearl, [[.48, .106], [.5, .13], [.55, .142], [.64, .142], [.665, .132], [.67, .116], [.64, .106], [.54, .1]], .16, 0, 48).ring(m.orange, .142, .009, .595, .16).tube(m.dark, .098, .44, .5, .16);
    k.tank(m.clear, lying(lathe([[0, -.18], [.09, -.18], [.106, -.165], [.108, -.1], [.108, .1], [.106, .165], [.09, .18], [0, .18]], 48)), AGUA, .108, .17, V(0, .16, -.03), .92); for (const u of [-.15, .21]) k.ring(m.orange, .108, .013, u, .16).ring(m.chrome, .111, .006, u + (u < 0 ? -.022 : .022), .16); for (const s of [-1, 1]) k.tube(m.chrome, .011, -.15, .21, .16, s * .118); k.tube(m.chrome, .011, -.15, .21, .278);
    k.side(m.pearl, [[-.2, .07, .03], [.36, .07, .03], [.32, .015, .04], [.18, -.02, .04], [-.12, -.02, .04]], .1, { b: .04 }); punho(k, m.navy, m.orange, .0, .0); gatilho(k, m.navy, m.orange, .0, -.0);
    k.side(m.navy, [[.24, .05], [.36, .05], [.35, -.06, .04], [.36, -.15, .03], [.255, -.155, .03], [.26, -.06, .04]], .078, { b: .034 }).side(m.rubber, [[-.42, .07, .02], [-.2, .07, .02], [-.22, .02, .03], [-.36, .0, .04]], .12, { b: .045 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.put(m.yellow, new THREE.CapsuleGeometry(.007, .05, 4, 10).rotateX(1.05).translate(s * .1125, .16, -.3 - i * .05)); ferro(k, m.orange, -.3, .4, .285);
    k.parte = 'carga'; k.turn(m.coral, [[.46, .05], [.5, .082], [.66, .086], [.73, .072], [.79, .04], [.81, 0]], .16, 0, 40).ring(m.yellow, .086, .008, .69, .16).turn(m.pearl, [[.775, .052], [.8, .032], [.822, .012], [.825, 0]], .16); k.parte = '';
    return k.end();
  },
  marlin() { // faca: lâmina de vidro cheia de água, com o fio cromado
    const k = new Kit({ macio: 1, scale: 1.08, mz: [.5, -.04] }), m = mats();
    k.tank(m.ice, caixa([[.03, .015, .01], [.2, .04, .1], [.36, .015, .1], [.53, -.075, .012], [.4, -.105, .1], [.2, -.11, .08], [.03, -.095, .01]], .036, .02, .014), 0x19c8f4, .07, .24, V(0, 0, 0), .88);
    k.side(m.chrome, [[.05, -.09], [.2, -.106, .08], [.4, -.1, .1], [.545, -.074, .004], [.4, -.122, .1], [.2, -.13, .08], [.05, -.115]], .014, { b: .006, r: .006 }).side(m.pearl, [[.03, .008], [.19, .034, .1], [.33, .02, .1], [.32, .036, .02], [.19, .056, .08], [.03, .032]], .03, { b: .011, r: .008 }); for (let i = 0; i < 3; i++) k.side(m.aqua, [[.07 + i * .05, .03 + i * .004], [.085 + i * .05, .066 + i * .002], [.11 + i * .05, .038 + i * .004]], .022, { b: .008, r: .008 });
    k.side(m.aqua, [[.0, .07, .02], [.04, .06, .02], [.045, -.14, .02], [.005, -.165, .02], [-.02, -.12, .02], [-.015, .03, .02]], .075, { b: .032 }).side(m.navy, [[-.01, .0, .03], [-.1, .012, .05], [-.21, -.005, .04], [-.22, -.085, .04], [-.12, -.095, .05], [-.01, -.09, .03]], .07, { b: .033 }); for (let i = 0; i < 4; i++) k.side(m.sky, [[-.045 - i * .04, .012], [-.057 - i * .04, .012], [-.065 - i * .04, -.095], [-.053 - i * .04, -.095]], .074, { b: .032, r: .006 });
    k.side(m.orange, [[-.2, .01, .02], [-.245, .0, .03], [-.255, -.085, .03], [-.21, -.1, .02]], .08, { b: .036 }); return k.end();
  },
  reef() { // escudo: vidro curvo com moldura, e nos lados duas colunas que mostram a água que ainda o sustenta
    const k = new Kit({ macio: 1, scale: 1, mz: [.35, .1], fore: [.1, -.05] }), m = mats(), R = .78, L = .44, A = .7, Y = -.08, em = (x, y, d = 0) => V(Math.sin(x / R) * (R + d), y + Y, -(Math.cos(x / R) * (R + d) - R + .24)); // a chapa é um pedaço de cilindro em volta de quem segura
    const curva = (l, a, c, n = 10) => { const p = []; for (const [sx, sy, t] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const q = (t + i / n) * Math.PI / 2; p.push([sx * (l - c) + Math.cos(q) * c, sy * (a - c) + Math.sin(q) * c]); } return p; };
    const chapa = (l, a, c, d, y0 = -a, y1 = a) => { const nx = 26, ny = 40, P = [], N = [], U = [], I = []; for (let j = 0; j <= ny; j++) { const y = y0 + (y1 - y0) * j / ny, f = Math.max(0, Math.abs(y) - (a - c)), w = l - c + Math.sqrt(Math.max(0, c * c - f * f)); for (let i = 0; i <= nx; i++) { const x = (i / nx * 2 - 1) * w, v = em(x, y, d); P.push(v.x, v.y, v.z); N.push(Math.sin(x / R), 0, -Math.cos(x / R)); U.push(i / nx, j / ny); } } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
    const fio = (mat, pts, r, fecha = false) => k.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, fecha, 'centripetal'), pts.length * 3, r, 12, fecha));
    k.put(m.ice, chapa(L, A, .16, 0)); fio(m.pearl, curva(L, A, .16).filter((_, i) => i % 11 !== 10).map(([x, y]) => em(x, y)), .032, true); fio(m.aqua, curva(L - .045, A - .045, .13).filter((_, i) => i % 11 !== 10).map(([x, y]) => em(x, y, .012)), .012, true);
    const onda = (y, h, f) => Array.from({ length: 17 }, (_, i) => { const x = (i / 16 * 2 - 1) * .27; return em(x, y + Math.sin(i / 16 * 6.283 + f) * h, .014); }); fio(m.aqua, onda(-.4, .035, 0), .017); fio(m.sky, onda(-.47, .035, .5), .013); fio(m.pearl, onda(-.53, .035, 1), .01);
    for (const s of [-1, 1]) { const p = em(s * .335, 0, .02); k.tank(m.clear, new THREE.CapsuleGeometry(.038, .92, 10, 26), AGUA, .49, .038, p, .88); for (const y of [-.5, 0, .5]) k.put(m.orange, new THREE.TorusGeometry(.04, .011, 10, 28).rotateX(Math.PI / 2).translate(p.x, p.y + y * .93, p.z)); }
    for (const s of [-1, 1]) { const x = s * .16; k.put(m.navy, new THREE.CapsuleGeometry(.026, .17, 8, 20).translate(x, -.05, .08)); for (const y of [.065, -.165]) fio(m.pearl, [V(x, y, .08), V(x, y, -.05), em(x, y - Y)], .018); }
    return k.end();
  },
};
