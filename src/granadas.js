/* Equipamento arremessado: letais e táticos (as fichas estão em loadout.js). Quem joga manda no que é seu: decide onde grudou, quando estoura e em quem
   acertou, e conta aos outros PCs, que só mostram uma cópia (de = o rival). O efeito de um tático em você é decidido aqui, pelo que você vê. */
import * as THREE from 'three';
import { EQUIPA, LETAIS, TIPOS } from './loadout.js';
import { castWorld, solidAt } from './world.js';
import { lathe as torno, mats } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, a = V(), b = V(), RR = (p, q) => p + Math.random() * (q - p);
const lathe = pts => torno([...pts].reverse()); // os perfis estão escritos de cima para baixo; o torno quer de baixo para cima, senão a peça sai do avesso
// ---------- modelos: potes arredondados com água dentro, nas cores do jogo ----------
const M = {
  bolha: (p, m) => { p(new THREE.SphereGeometry(.3, 30, 20), pelicula()); p(new THREE.SphereGeometry(.16, 20, 14), m.sky); },
  frag: (p, m) => { p(new THREE.SphereGeometry(.13, 30, 22).scale(1, 1.12, 1), m.clear, 2); p(new THREE.SphereGeometry(.113, 24, 18).scale(1, 1.08, 1), m.aqua); for (const y of [-.055, .055]) p(new THREE.TorusGeometry(.121, .013, 10, 36).rotateX(Math.PI / 2).translate(0, y, 0), m.lime); p(lathe([[0, .19], [.05, .19], [.062, .165], [.062, .13], [.045, .115], [0, .115]]), m.pearl); p(new THREE.CapsuleGeometry(.016, .13, 6, 14).rotateZ(.5).translate(.085, .13, 0), m.orange); p(new THREE.TorusGeometry(.036, .008, 8, 24).translate(-.085, .165, 0), m.chrome); },
  semtex: (p, m) => { p(lathe([[0, .075], [.1, .075], [.135, .045], [.142, 0], [.135, -.045], [.1, -.075], [0, -.075]]), m.orange); p(lathe([[0, .1], [.06, .098], [.082, .075], [0, .07]]), m.clear, 2); p(new THREE.SphereGeometry(.055, 18, 14).translate(0, .06, 0), m.led); for (let i = 0; i < 8; i++) { const t = i * .7854; p(new THREE.SphereGeometry(.027, 14, 10).translate(Math.cos(t) * .138, 0, Math.sin(t) * .138), m.yellow); } },
  faca: (p, m) => { const s = new THREE.Shape(); s.moveTo(-.035, 0); s.quadraticCurveTo(-.052, .16, 0, .31); s.quadraticCurveTo(.052, .16, .035, 0); p(new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelThickness: .013, bevelSize: .01, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, -.004), m.sky); p(new THREE.CapsuleGeometry(.024, .13, 8, 18).translate(0, -.085, 0), m.navy); p(new THREE.CapsuleGeometry(.018, .085, 6, 16).rotateZ(Math.PI / 2).translate(0, .002, 0), m.pearl); p(new THREE.SphereGeometry(.03, 16, 12).translate(0, -.175, 0), m.pearl); },
  mina: (p, m) => { p(lathe([[0, .05], [.11, .05], [.165, .02], [.175, -.02], [.165, -.05], [0, -.05]]), m.navy); p(new THREE.TorusGeometry(.13, .012, 10, 40).rotateX(Math.PI / 2).translate(0, .046, 0), m.pearl); p(new THREE.SphereGeometry(.088, 26, 14, 0, 7, 0, 1.6).translate(0, .043, 0), m.clear, 2); p(new THREE.SphereGeometry(.042, 18, 12).translate(0, .07, 0), m.coral).userData.pisca = 1; for (let i = 0; i < 3; i++) { const t = i * 2.094; p(new THREE.CapsuleGeometry(.02, .07, 6, 12).rotateZ(Math.PI / 2).rotateY(-t).translate(Math.cos(t) * .17, -.03, Math.sin(t) * .17), m.yellow); } },
  clarao: (p, m) => { p(new THREE.CapsuleGeometry(.062, .17, 10, 26), m.pearl); for (const y of [-.07, 0, .07]) p(new THREE.TorusGeometry(.064, .012, 10, 32).rotateX(Math.PI / 2).translate(0, y, 0), m.sky); p(lathe([[0, .2], [.035, .2], [.042, .18], [.042, .14], [0, .14]]), m.dark); p(new THREE.TorusGeometry(.032, .007, 8, 22).translate(-.066, .175, 0), m.chrome); },
  atordoa: (p, m) => { p(lathe([[0, .13], [.075, .13], [.1, .105], [.1, -.105], [.075, -.13], [0, -.13]]), m.yellow); for (const y of [-.05, .05]) p(new THREE.TorusGeometry(.1, .014, 10, 36).rotateX(Math.PI / 2).translate(0, y, 0), m.dark); p(lathe([[0, .175], [.04, .175], [.05, .155], [.05, .125], [0, .125]]), m.orange); p(new THREE.CapsuleGeometry(.014, .1, 6, 12).rotateZ(.3).translate(.085, .12, 0), m.pearl); },
  nevoa: (p, m) => { p(new THREE.CapsuleGeometry(.082, .15, 10, 28), m.clear, 2); p(new THREE.CapsuleGeometry(.068, .13, 10, 24), m.pearl); p(new THREE.CylinderGeometry(.087, .087, .05, 34), m.lime); p(lathe([[0, .2], [.04, .2], [.05, .18], [.05, .14], [0, .14]]), m.green); },
  sensor: (p, m) => { p(lathe([[0, .04], [.085, .04], [.12, .01], [.12, -.03], [.1, -.05], [0, -.05]]), m.pearl); p(new THREE.CylinderGeometry(.022, .03, .1, 20).translate(0, .08, 0), m.dark); p(new THREE.SphereGeometry(.07, 26, 18).translate(0, .16, 0), m.lens); p(new THREE.TorusGeometry(.076, .012, 10, 34).rotateX(Math.PI / 2).translate(0, .16, 0), m.lime); for (let i = 0; i < 3; i++) { const t = i * 2.094; p(new THREE.CapsuleGeometry(.018, .09, 6, 12).rotateZ(1.2).rotateY(-t).translate(Math.cos(t) * .13, -.035, Math.sin(t) * .13), m.teal); } },
  trofeu: (p, m) => { p(lathe([[0, .03], [.1, .03], [.14, 0], [.14, -.04], [0, -.04]]), m.dark); p(lathe([[0, .24], [.045, .24], [.062, .215], [.062, .02], [0, .02]]), m.clear, 2); p(new THREE.CylinderGeometry(.045, .045, .17, 24).translate(0, .12, 0), m.aqua); p(lathe([[0, .33], [.05, .325], [.095, .29], [.095, .255], [.05, .235], [0, .235]]), m.pearl); for (let i = 0; i < 4; i++) { const t = i * 1.5708; p(new THREE.CylinderGeometry(.018, .024, .06, 16).rotateZ(-Math.PI / 2).rotateY(-t).translate(Math.cos(t) * .105, .275, Math.sin(t) * .105), m.orange); } },
};
let _b; const pelicula = () => _b ||= new THREE.MeshPhysicalMaterial({ color: 0xbdf0ff, transparent: true, opacity: .42, roughness: .03, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.4, depthWrite: false });
const moldes = {}, S = 1.25; // um pouco maiores que o real, para se ler de longe
export function modelo(t) {
  if (!moldes[t]) { const G = new THREE.Group(); M[t]((geo, mat, ordem = 0) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; o.renderOrder = ordem; G.add(o); return o; }, mats()); moldes[t] = G; }
  const G = moldes[t].clone(); G.slide = new THREE.Group(); G.tanks = []; return G; // slide e tanks: o que a máquina de fotos das armas espera
}
let _f; const fumo = () => _f ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const t = Math.random() * 6.283, d = Math.random() * 30, r = RR(16, 34), X = 64 + Math.cos(t) * d, Y = 64 + Math.sin(t) * d, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, '#ffffff50'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; return T; })();
const PUFOS = 30, SOPRO = 1.1; // nuvens por granada de névoa; segundos até ela se abrir

export class Granadas {
  // h: estoura(p, eco, ficha, tipo), marca(quem, segundos), manda(mensagem), cegou(força), tonteou(segundos), catou(), quem(id do rival), eu(id), livre(rival): se ele não pode ser marcado; hostil(a, b): se dois donos são inimigos (nulo é você); e, para o que os bots jogam, alvosDe(bot) e golpeBot(bot, jogador, dir)
  constructor(g, h) { this.g = g; Object.assign(this, h); this.l = []; this.nuvens = []; this.n = 0; this.root = new THREE.Group(); g.scene.add(this.root); }
  clear() { for (const o of this.l) o.m.removeFromParent(); for (const c of this.nuvens) this.apaga(c); this.l.length = this.nuvens.length = 0; }
  apaga(c) { for (const s of c.s) { s.material.dispose(); s.removeFromParent(); } }
  get minhas() { return this.l.filter(o => !o.de); }
  joga(tipo, p, v, de = null, n = ++this.n, bot = null) { // bot: também roda neste PC, então quem decide o efeito é esta tela
    const F = EQUIPA[tipo], m = modelo(tipo); m.scale.setScalar(S); m.traverse(o => { o.layers.enable(0); }); m.position.copy(p); this.root.add(m); const o = { tipo, F, m, p: p.clone(), v: v.clone(), de, bot, meu: !de || !!bot, n, t: 0, preso: false, giro: V(RR(-9, 9), RR(-4, 4), RR(-9, 9)), cargas: F.cargas }; this.l.push(o);
    if (tipo === 'faca') { o.giro.set(0, 0, 0); this.aponta(o); }
    if (!de) { this.manda({ t: 'ga', k: TIPOS.indexOf(tipo), n, p: p.toArray().map(c => +c.toFixed(3)), v: v.toArray().map(c => +c.toFixed(3)) }); const L = this.minhas.filter(q => q.tipo === tipo); if (F.dura && L.length > 2) this.some(L[0]); }
    else if (bot && F.dura) { const L = this.l.filter(q => q.de === de && q.tipo === tipo); if (L.length > 2) this.some(L[0]); }
    return o;
  }
  aponta(o) { if (o.v.lengthSq() > .1) o.m.quaternion.setFromUnitVectors(b.set(0, 1, 0), a.copy(o.v).normalize()); }
  // tira do mapa sem efeito
  some(o, conta = true) { o.m.removeFromParent(); this.l = this.l.filter(q => q !== o); if (conta) this.manda({ t: 'gz', n: o.n, d: o.de ? o.de.j.id : this.eu() }); }
  acha(de, n) { return this.l.find(o => o.de === de && o.n === n); }
  // ---------- o que chega dos outros ----------
  ouve(R, m, vet) {
    const n = m.n | 0; if (m.t === 'ga') { const t = TIPOS[m.k | 0]; if (t && this.l.filter(o => o.de === R).length < 12) { this.joga(t, vet(m.p, 400), vet(m.v, 90), R, n); this.som(R.pos, u => u.jump(2)); R.rig.kick = Math.max(R.rig.kick, 1.2); } return; }
    if (m.t === 'gz') { const dono = this.quem(m.d), o = m.d === this.eu() ? this.acha(null, n) : this.acha(dono, n); if (o) { if (m.x) this.faisca(o.p); this.some(o, false); } return; }
    const o = this.acha(R, n), p = vet(m.p, 400);
    if (m.t === 'gu') { if (!o) return; o.p.copy(p); o.v.set(0, 0, 0); o.preso = true; const q = m.j === this.eu() ? this.g.player : m.j >= 0 ? this.quem(m.j) : null; o.em = q; if (q) o.d = p.clone().sub(q.pos); if (o.tipo === 'faca' && q) { o.preso = false; o.em = null; o.gasta = true; o.v.set(0, 2, 0); } }
    else if (m.t === 'gh') { const t = TIPOS[m.k | 0]; if (o) this.some(o, false); if (t) this.age(t, p, R); }
  }
  larga(R) { for (const o of this.l.filter(q => q.de === R)) this.some(o, false); }
  // ---------- física ----------
  bate(p) { if (solidAt(p.x, p.y, p.z)) return true; return this.g.fx.tanks.find(t => t.alive && t.contains(p)) || false; }
  corpo(p, r, bot) { if (bot) { for (const x of this.alvosDe(bot)) { const k = x.toca(p, r); if (k) return [x.e, k, x.j]; } return null; } for (const e of this.g.enemies) if (!e.dead && !e.salvo) { const k = e.hitTest(p, r); if (k) return [e, k]; } return null; }
  gruda(o, em = null) { o.preso = true; o.v.set(0, 0, 0); o.em = em; if (em) o.d = o.p.clone().sub(em.pos); this.manda({ t: 'gu', n: o.n, p: o.p.toArray().map(c => +c.toFixed(3)), j: em?.j ? em.j.id : -1 }); }
  anda(o, dt) {
    if (o.em) { if (o.em.dead) { o.em = null; o.preso = false; } else return void o.p.copy(o.em.pos).add(o.d); }
    if (o.preso) { if (o.tanque && !o.tanque.alive) { o.preso = false; o.tanque = null; } return; } if (o.parado) return;
    const F = o.F, h0 = dt; o.v.y -= (o.tipo === 'faca' && !o.gasta ? 5 : 16) * h0; const n = Math.max(1, Math.ceil(o.v.length() * h0 / .14));
    for (let i = 0; i < n; i++) {
      const q = b.copy(o.p).addScaledVector(o.v, h0 / n), meu = o.meu;
      if (meu && !o.gasta && (o.tipo === 'bolha' || o.tipo === 'semtex' || o.tipo === 'faca')) { const c = this.corpo(q, o.tipo === 'bolha' ? .42 : .14, o.bot); if (c) { o.p.copy(q); if (o.tipo === 'bolha') return this.solta(o); if (o.tipo === 'semtex') { if (!o.bot) this.g.stats.hit = 1; return this.gruda(o, c[0]); } const [e, k] = c; a.copy(o.v).normalize(); if (o.bot) this.golpeBot(o.bot, c[2], a); else this.golpeou(e, o.p, a, k); o.gasta = true; o.v.multiplyScalar(-.12); o.v.y = 2; o.giro.set(8, 2, 5); this.manda({ t: 'gu', n: o.n, p: o.p.toArray(), j: e.j ? e.j.id : -1 }); return; } }
      const s = this.bate(q); if (!s) { o.p.copy(q); continue; }
      if (o.tipo === 'bolha') { if (meu) return this.solta(o); o.parado = true; return; }
      if (F.espeta && !o.gasta) { o.tanque = s === true ? null : s; if (meu) this.gruda(o); else { o.preso = true; o.v.set(0, 0, 0); } this.som(o.p, u => u.clack(0, o.tipo === 'faca' ? 2600 : 1500)); if (o.tipo !== 'faca') o.m.rotation.set(0, o.m.rotation.y, 0); return; }
      // quica: descobre em que eixo bateu, testando um de cada vez
      let k = 0; const v0 = Math.abs(o.v.y) + Math.abs(o.v.x) + Math.abs(o.v.z); for (const e of ['y', 'x', 'z']) { a.copy(o.p); a[e] = q[e]; if (this.bate(a)) { o.v[e] *= -.42; k++; } else o.v[e] *= .78; } if (!k) o.v.multiplyScalar(-.4); o.giro.multiplyScalar(.7);
      if (v0 > 4) this.som(o.p, u => u.clack(0, 1100 + Math.random() * 300)); if (o.v.length() < 1.1) { o.v.set(0, 0, 0); o.parado = true; } return;
    }
  }
  // ---------- o efeito ----------
  solta(o) { this.some(o, false); this.manda({ t: 'gh', n: o.n, k: TIPOS.indexOf(o.tipo), p: o.p.toArray().map(c => +c.toFixed(3)) }); this.age(o.tipo, o.p.clone(), o.de, o.bot); }
  age(t, p, de, bot = null) {
    const F = EQUIPA[t], g = this.g, P = g.player, amigo = !!de?.aliado, perto = p.distanceTo(P.pos); // o que é de um aliado não cega nem atordoa você
    if (LETAIS[t]) return this.estoura(p, !!de, F, t, bot);
    const olho = g.olho, c = a.copy(p).setY(p.y + .25).sub(olho), d = c.length(), ve = castWorld(olho, c.divideScalar(d || 1), d, 0, .4) >= d - .9;
    if (t === 'clarao' || t === 'atordoa') this.sentem(t, p, F.raio, de);
    if (t === 'clarao') {
      g.fx.rings.add(p.x, p.y + .2, p.z, 0, 1, 0, 5, .3, 1); g.fx.bubbles(p, 16, 6); this.luz(p, 60); this.som(p, u => { u.crack(); u.noise(3000, .5, .5, .5, 'highpass', 6000); });
      if (!P.dead && !amigo && ve && d < 24) { const f = b.set(0, 0, -1).applyQuaternion(g.lente.quaternion).dot(c); this.cegou((1 - d / 24 * .6) * (f > .5 ? 1 : f > -.2 ? .65 : .3)); }
      if (!de) this.atinge(p, 13, e => { e.tonto = Math.max(e.tonto || 0, e.type === 'boss' ? 1 : 2.8); e.lerdeza = .12; });
    } else if (t === 'atordoa') {
      g.fx.rings.add(p.x, p.y + .2, p.z, 0, 1, 0, F.raio, .45, 1); g.fx.rings.add(p.x, p.y + .9, p.z, 0, 1, 0, F.raio * .7, .35); g.fx.splash(p, 30, 7, .07); this.luz(p, 20); this.som(p, u => { u.noise(300, .8, .5, .6, 'lowpass', 90); u.tone(240, 60, .5, .35); }); g.world.lawn.stamp(p.x, p.z, 4, .2, 0, 0, 10);
      if (!P.dead && !amigo && perto < F.raio && !solidAt(p.x, p.y + .3, p.z)) this.tonteou(1.6 + 3 * (1 - perto / F.raio));
      if (!de) this.atinge(p, F.raio, e => { e.tonto = Math.max(e.tonto || 0, e.type === 'boss' ? 2.5 : 5); e.lerdeza = .4; });
    } else if (t === 'nevoa') {
      const s = Array.from({ length: PUFOS }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: fumo(), color: new THREE.Color().setHSL(.54, .35, RR(.86, .97)), transparent: true, depthWrite: false, rotation: Math.random() * 6 })), q = i * 2.4, r = Math.sqrt((i + .5) / PUFOS) * F.raio * .82, y = i % 3 ? RR(1.3, 3) * (1.15 - r / F.raio * .4) : RR(.7, 1.1); m.userData = { x: Math.cos(q) * r, y, z: Math.sin(q) * r, w: Math.min(5.4, y * 2.5), g: RR(-.12, .12) }; /* quanto mais baixa, menor: assim nenhuma é cortada pelo chão */ m.layers.set(1); m.renderOrder = 6; this.root.add(m); return m; });
      this.nuvens.push({ p: p.clone(), t: 0, s, F }); this.som(p, u => u.noise(1800, .6, 1.6, .3, 'bandpass', 700)); g.fx.bubbles(p, 20, 4);
    }
  }
  atinge(p, r, f) { for (const e of this.g.enemies) if (!e.dead && e.type !== 'rival') { a.copy(e.pos).setY(e.pos.y + e.s); if (a.distanceTo(p) < r + e.s) { f(e); this.g.fx.bubbles(a, 8, 2); } } }
  // quanto o tempo anda para um inimigo da horda: tonto ou dentro da névoa ele fica lento
  ritmo(e, dt) { let k = 1; if (e.tonto > 0) { e.tonto -= dt; k = e.lerdeza; } else if (this.dentro(e.pos) > .3) k = .45; return k; }
  dentro(p) { let m = 0; for (const c of this.nuvens) { const q = clamp(1.25 - Math.hypot(p.x - c.p.x, (p.y - c.p.y) * 1.2, p.z - c.p.z) / c.F.raio, 0, 1); m = Math.max(m, q * c.k); } return m; }
  // há névoa entre dois pontos?
  tapa(p, q) { for (const c of this.nuvens) { if (c.k < .5) continue; a.copy(q).sub(p); const L = a.length(), t = clamp(b.copy(c.p).setY(c.p.y + 1.2).sub(p).dot(a) / (L * L || 1), 0, 1); if (b.copy(p).addScaledVector(a, t).distanceTo(V(c.p.x, c.p.y + 1.2, c.p.z)) < c.F.raio * .72) return true; } return false; }
  faisca(p) { this.g.fx.splash(p, 16, 5, .05); this.g.fx.rings.add(p.x, p.y, p.z, 0, 1, 0, 1.4, .25, 1); this.som(p, u => u.pop()); }
  update(dt) {
    const g = this.g, P = g.player;
    for (const o of [...this.l]) {
      if (!this.l.includes(o)) continue; o.t += dt; const F = o.F, meu = o.meu; this.anda(o, dt); if (!this.l.includes(o)) continue;
      o.m.position.copy(o.p); if (!o.preso && !o.parado) { if (o.tipo === 'faca' && !o.gasta) this.aponta(o); else { o.m.rotation.x += o.giro.x * dt; o.m.rotation.y += o.giro.y * dt; o.m.rotation.z += o.giro.z * dt; } if (o.t > .04 && Math.random() < dt * 40) g.fx.bubbles(o.p, 1, .5, .05); }
      if (o.tipo === 'mina') { for (const c of o.m.children) if (c.userData.pisca) c.scale.setScalar(1 + .5 * Math.max(0, Math.sin(o.t * 7))); }
      if (o.tipo === 'trofeu' && o.preso) o.m.rotation.y += dt * 1.6;
      if (F.pavio) { if ((o.bip = (o.bip ?? .1) - dt) < 0) { o.bip = Math.max(.09, (F.pavio - o.t) * .28); this.som(o.p, u => u.beep(o.tipo === 'semtex' ? 1.7 : 1.25), 30); } }
      if (!meu) { if (o.t > (F.pavio || F.dura || 4) + 4 || (o.tipo === 'bolha' && o.parado && o.t > 1)) this.some(o, false); continue; } // cópia: espera a palavra do dono, e some se ela se perder
      if (F.pavio ? o.t >= F.pavio : o.tipo === 'bolha' && o.t > 3) { this.solta(o); continue; } if (F.dura && o.t > F.dura) { this.faisca(o.p); this.some(o); continue; }
      if (o.tipo === 'faca' && (o.preso || o.parado || o.gasta) && o.t > .5) { const D = o.bot ? o.bot.P : P; if (!D.dead && o.p.distanceTo(a.copy(D.pos).setY(D.pos.y + .8)) < 1.7) { this.some(o); if (o.bot) D.cargas.letal = Math.min(D.maxCarga('letal'), D.cargas.letal + 1); else this.catou(); continue; } }
      if (!o.preso) continue;
      if (o.tipo === 'mina' && o.t > 1) { for (const e of o.bot ? this.alvosDe(o.bot).map(x => ({ pos: x.e.pos, s: 1 })) : g.enemies) { if (e.dead || e.salvo || e.nasce) continue; const c = V(e.pos.x, e.pos.y + e.s, e.pos.z), d = c.distanceTo(o.p) - (e.s - 1) * .6; if (d < F.sente) { const u = c.clone().sub(o.p), L = u.length(); u.divideScalar(L); if (castWorld(o.p.clone().addScaledVector(u, .35).add(V(0, .15, 0)), u, L - .35, 0, .3) >= L - 1.1) { this.solta(o); break; } } } }
      else if (o.tipo === 'sensor') { if ((o.pulso = (o.pulso ?? .4) - dt) < 0) { o.pulso = 1.3; let n = 0; if (o.bot) { const x = this.alvosDe(o.bot).find(x => !x.c.P?.perk('semsinal') && x.e.pos.distanceTo(o.p) < F.raio); if (x) o.bot.sabe(x.e.pos); } else for (const e of g.enemies) if (!e.dead && e.pos.distanceTo(o.p) < F.raio && this.marca(e, 1.5)) n++; g.fx.rings.add(o.p.x, o.p.y + .2, o.p.z, 0, 1, 0, 3.4, .7); if (n) this.som(o.p, u => u.beep(1.9), 45); } }
      else if (o.tipo === 'trofeu') {
        const alvo = this.l.find(q => this.hostil(o.de, q.de) && !q.gasta && !(q.F.dura && q.tipo !== 'faca') && q.p.distanceTo(o.p) < F.raio), tiro = !alvo && g.shots.find(s => (s.foe && !s.eco ? s.splash : s.fog) && this.hostil(o.de, s.de || null) && s.p.distanceTo(o.p) < F.raio);
        if (alvo || tiro) { const p = (alvo || tiro).p; this.raio(o.p, p); this.faisca(p); if (alvo) { this.some(alvo, false); this.manda({ t: 'gz', n: alvo.n, d: alvo.de ? alvo.de.j.id : this.eu(), x: 1 }); } else { g.shots.splice(g.shots.indexOf(tiro), 1); if (tiro.eco) this.manda({ t: 'bz', d: tiro.de.j.id, p: p.toArray().map(c => +c.toFixed(2)) }); } if (--o.cargas <= 0) { this.faisca(o.p); this.some(o); } }
      }
    }
    for (const c of [...this.nuvens]) {
      c.t += dt; c.k = Math.min(1, c.t / SOPRO) * clamp((c.F.fica - c.t) / 1.6, 0, 1); if (c.t > c.F.fica) { this.apaga(c); this.nuvens.splice(this.nuvens.indexOf(c), 1); continue; } const e = 1 - (1 - Math.min(1, c.t / SOPRO)) ** 3;
      for (const s of c.s) { const u = s.userData; s.position.set(c.p.x + u.x * e, c.p.y + u.y * (.35 + .65 * e) + Math.sin(c.t * .5 + u.x) * .15, c.p.z + u.z * e); s.scale.setScalar(u.w * (.3 + .7 * e)); s.material.rotation += u.g * dt; s.material.opacity = .95 * c.k * clamp((s.position.distanceTo(g.olho) - 1.2) / 1.6, 0, 1); /* as nuvens coladas no olho somem: a névoa de dentro é desenhada pela tela */ }
    }
  }
  raio(p, q) { const n = Math.ceil(p.distanceTo(q) * 5); for (let i = 0; i < n; i++) this.g.fx.drops.add(b.copy(p).setY(p.y + .3).lerp(q, i / n), a.set(RR(-.4, .4), RR(-.2, .6), RR(-.4, .4)), .045, .4, -999, .7); }
}
