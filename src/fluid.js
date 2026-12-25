// Fluidos: água que escorre no chão, líquido dentro dos tanques, jatos e ondulações do mar.
import * as THREE from 'three';
import { NOISE, SUN, colliders, heightAt, liveEnv, nt, uTime } from './world.js';

const mod = (a, n) => ((a % n) + n) % n, floatTex = (d, w, h, f, wrap) => { const t = new THREE.DataTexture(d, w, h, f, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };

// leito do chão: terreno, pisos baixos e obstáculos altos (parede)
function bedAt(x, z) {
  const h0 = heightAt(x, z); let h = Math.max(0, h0);
  for (const c of colliders) { if (c.off || c.w) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > c.r * c.r) continue; if (c.s) { if (Math.abs(c.y - h0) < 1) return [h0 + 4, 1, Math.max(0, h0)]; } else if (c.y0 <= h0 + .6) { if (c.y1 > h0 + 1.6) return [h0 + 4, 1, Math.max(0, h0)]; h = Math.max(h, c.y1); } }
  return [h, h0 < -.05 && h <= 0 ? 2 : 0]; // [altura, tipo, chão desenhado]; tipo 1 parede, 2 mar ou beira de plataforma
}
// leito de uma plataforma na altura y; passando da beira, a água cai e some
function bedAlto(x, z, y) {
  let h = -1; for (const c of colliders) { if (c.off || c.w) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > c.r * c.r) continue; if (c.s) { if (Math.abs(c.y - y) < 1) return [y + 4, 1, y]; } else if (c.y0 <= y + .6) { if (c.y1 > y + 1.6) return [y + 4, 1, y]; if (c.y1 > y - 1.2) h = Math.max(h, c.y1); } }
  return h < 0 ? [y - .5, 2] : [h, 0];
}

/* Águas rasas com inércia (Chentanez e Müller, 2010): a profundidade fica no centro de cada célula e a velocidade, nas
   divisas. A velocidade é levada pela própria corrente, ganha força do desnível e perde no atrito; a água anda com ela.
   Contra picos: velocidade limitada a meia célula por passo e correção da crista que passa do ponto na frente da onda.
   A água desce ladeira, contorna obstáculos, empoça e é absorvida. A janela de 25 m acompanha o jogador;
   as dos tanques (veja FX.juntaTanques) ficam paradas em volta deles, para a água escorrer mesmo longe do jogador. */
export class GroundFluid {
  constructor(scene, N = 96) {
    this.N = N; this.fixa = this.feita = null; this.C = .26; for (const k of ['b', 'd', 'ux', 'uz', 'nx', 'nz', 'fx', 'fz', 'cabe', 'vx', 'vz', 'chao']) this[k] = new Float32Array(N * N); this.kind = new Uint8Array(N * N); this.data = new Float32Array(N * N * 4); this.tex = floatTex(this.data, N, N, THREE.RGBAFormat, true); this.ox = this.oz = 1e6; this.box = null; this.G = 9.8;
    const g = new THREE.PlaneGeometry(1, 1, N - 3, N - 3), p = g.attributes.position; for (let j = 0, q = 0; j < N - 2; j++) for (let i = 0; i < N - 2; i++, q++) p.setXYZ(q, i + 1, 0, j + 1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    this.o = { value: new THREE.Vector2() };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { f: { value: this.tex }, o: this.o, uTime, nt, liveEnv, sun: { value: SUN } },
      vertexShader: `uniform sampler2D f; uniform vec2 o; varying vec2 vU; varying vec3 vW; void main(){ vec2 c=o+position.xz; vU=(c+.5)/${N}.; vec4 s=texture2D(f,vU); vW=vec3((c.x+.5)*${this.C},s.r+.012,(c.y+.5)*${this.C}); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vW; uniform sampler2D f; uniform float uTime; uniform vec3 sun; uniform samplerCube liveEnv; ${NOISE}
      float rip(vec2 p){return noise(p*3.1)*.6+noise(p*7.3+3.)*.3;}
      void main(){ vec4 s=texture2D(f,vU); float e=1./${N}.; float d=s.g+(noise(vW.xz*4.)-.5)*.012*smoothstep(.05,.0,s.g); if(d<.006)discard;
        float gx=texture2D(f,vU-vec2(e,0)).r-texture2D(f,vU+vec2(e,0)).r,gz=texture2D(f,vU-vec2(0,e)).r-texture2D(f,vU+vec2(0,e)).r; vec2 v=s.ba; float sp=length(v);
        // ondinhas levadas pela correnteza, em duas fases que se revezam
        float a=fract(uTime*.8),b=fract(uTime*.8+.5),w=abs(a*2.-1.); vec2 vl=v/max(1.,sp/1.6),pa=vW.xz-vl*a*.9,pb=vW.xz-vl*b*.9; float q=.07; float h=mix(rip(pa),rip(pb),w); vec2 rg=vec2(h-mix(rip(pa+vec2(q,0)),rip(pb+vec2(q,0)),w),h-mix(rip(pa+vec2(0,q)),rip(pb+vec2(0,q)),w))/q*(.03+min(sp,1.5)*.03);
        vec3 n=normalize(vec3(clamp(gx/${(this.C * 2).toFixed(2)},-1.5,1.5)+rg.x,1.,clamp(gz/${(this.C * 2).toFixed(2)},-1.5,1.5)+rg.y)); vec3 V=normalize(cameraPosition-vW),r=reflect(-V,n); r.y=abs(r.y);
        float F=.03+.97*pow(1.-max(dot(n,V),0.),4.); vec3 body=mix(vec3(.10,.42,.45),vec3(.02,.33,.5),smoothstep(0.,.7,d)); float A=1.-exp(-d*4.5);
        vec3 c=mix(body,textureLod(liveEnv,r,.5).rgb,F); float g=max(dot(r,sun),0.); c+=(pow(g,300.)*8.+pow(g,40.)*.35)*vec3(1.,.9,.7);
        float foam=smoothstep(1.,3.4,sp+h*1.2)*smoothstep(.3,.8,mix(noise(pa*8.),noise(pb*8.),w))+smoothstep(.035,.012,d)*smoothstep(.25,.9,sp)*.5; c=mix(c,vec3(.95,1.,1.),clamp(foam,0.,1.)*.8);
        gl_FragColor=vec4(c,clamp((.12+A*.72+F*.7+foam*.5+pow(g,300.))*smoothstep(.006,.022,d),0.,.96)); }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(1); this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  id(i, j) { return mod(j, this.N) * this.N + mod(i, this.N); }
  cell(i, j, keep) { const q = this.id(i, j), X = (i + .5) * this.C, Z = (j + .5) * this.C, [h, k, chao = h] = this.fixa?.alto ? bedAlto(X, Z, this.fixa.y) : bedAt(X, Z); this.b[q] = h; this.chao[q] = chao; if (k === 1) keep = false; this.kind[q] = k; if (!keep) { this.d[q] = this.ux[q] = this.uz[q] = this.nx[q] = this.nz[q] = this.fx[q] = this.fz[q] = this.vx[q] = this.vz[q] = 0; this.data[q * 4] = chao; this.data[q * 4 + 1] = 0; } }
  // prende a janela em volta de (x, z), num piso de altura y
  prende(x, z, y) { this.fixa = { x, z, y, alto: y - Math.max(0, heightAt(x, z)) > 1.5 }; this.ox = Math.floor(x / this.C) - this.N / 2; this.oz = Math.floor(z / this.C) - this.N / 2; this.o.value.set(this.ox, this.oz); for (let q = 0; q < this.d.length; q++) this.data[q * 4] = y; }
  // o leito de uma janela presa é calculado aos poucos, à medida que a água avança, para não travar o quadro
  garante(i0, j0, i1, j1) {
    if (!this.fixa) return; const F = this.feita, m = this.N - 1; i0 = Math.max(this.ox, i0); j0 = Math.max(this.oz, j0); i1 = Math.min(this.ox + m, i1); j1 = Math.min(this.oz + m, j1); if (F && i0 >= F[0] && j0 >= F[1] && i1 <= F[2] && j1 <= F[3]) return;
    const n = this.feita = F ? [Math.min(F[0], i0), Math.min(F[1], j0), Math.max(F[2], i1), Math.max(F[3], j1)] : [i0, j0, i1, j1]; for (let j = n[1]; j <= n[3]; j++) for (let i = n[0]; i <= n[2]; i++) if (!F || i < F[0] || i > F[2] || j < F[1] || j > F[3]) this.cell(i, j);
  }
  follow(x, z) {
    const N = this.N, nx = Math.floor(x / this.C) - N / 2, nz = Math.floor(z / this.C) - N / 2; if (nx === this.ox && nz === this.oz) return; const px = this.ox, pz = this.oz, all = Math.abs(nx - px) >= N || Math.abs(nz - pz) >= N; this.ox = nx; this.oz = nz;
    for (let j = nz; j < nz + N; j++) { const oldJ = !all && j >= pz && j < pz + N; if (!oldJ) { for (let i = nx; i < nx + N; i++) this.cell(i, j); continue; } for (let i = nx; i < Math.min(px, nx + N); i++) this.cell(i, j); for (let i = Math.max(px + N, nx); i < nx + N; i++) this.cell(i, j); }
    this.o.value.set(nx, nz); if (this.box) { const B = this.box; B[0] = Math.max(B[0], nx); B[1] = Math.max(B[1], nz); B[2] = Math.min(B[2], nx + N - 1); B[3] = Math.min(B[3], nz + N - 1); if (B[0] > B[2] || B[1] > B[3]) this.box = null; this.tex.needsUpdate = true; }
  }
  refresh(x, z, r) { const C = this.C, F = this.feita; if (this.fixa && !F) return; for (let j = Math.floor((z - r) / C); j <= (z + r) / C; j++) for (let i = Math.floor((x - r) / C); i <= (x + r) / C; i++) if (this.inside(i, j) && (!this.fixa || (i >= F[0] && j >= F[1] && i <= F[2] && j <= F[3]))) this.cell(i, j, true); }
  inside(i, j) { return i >= this.ox + 1 && j >= this.oz + 1 && i < this.ox + this.N - 1 && j < this.oz + this.N - 1; }
  // despeja volume (m³) num disco
  add(x, z, vol, r = .2) {
    const C = this.C, i0 = Math.floor((x - r) / C), i1 = Math.floor((x + r) / C), j0 = Math.floor((z - r) / C), j1 = Math.floor((z + r) / C), hit = []; this.garante(i0 - 1, j0 - 1, i1 + 1, j1 + 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.inside(i, j) && ((i + .5) * C - x) ** 2 + ((j + .5) * C - z) ** 2 <= (r + C * .5) ** 2 && this.kind[this.id(i, j)] === 0) hit.push(this.id(i, j));
    if (!hit.length) return false; for (const q of hit) this.d[q] += vol / (hit.length * C * C); const B = this.box; this.box = B ? [Math.min(B[0], i0), Math.min(B[1], j0), Math.max(B[2], i1), Math.max(B[3], j1)] : [i0, j0, i1, j1]; return true;
  }
  // água que sai pelo pé de uma coluna de raio r: entra num anel, já correndo para fora a v m/s
  jorra(x, z, vol, r, v) {
    const { C } = this, R = r + C, l = []; let soma = 0; const a = [Math.floor((x - R) / C), Math.floor((z - R) / C), Math.floor((x + R) / C), Math.floor((z + R) / C)]; this.garante(a[0] - 1, a[1] - 1, a[2] + 1, a[3] + 1);
    for (let j = a[1]; j <= a[3]; j++) for (let i = a[0]; i <= a[2]; i++) { const dx = (i + .5) * C - x, dz = (j + .5) * C - z, D = Math.hypot(dx, dz), q = this.id(i, j); if (D > R || !this.inside(i, j) || this.kind[q]) continue; const k = .15 + (D / r) ** 2; soma += k; l.push([q, k, dx / (D || 1), dz / (D || 1), Math.min(1, D / r)]); }
    if (!l.length) return; for (const [q, k, nx, nz, D] of l) { const w = vol * k / soma / (C * C), m = w / (this.d[q] + w); this.d[q] += w; this.ux[q] += (nx * v * D - this.ux[q]) * m; this.uz[q] += (nz * v * D - this.uz[q]) * m; }
    const B = this.box; this.box = B ? [Math.min(B[0], a[0]), Math.min(B[1], a[1]), Math.max(B[2], a[2]), Math.max(B[3], a[3])] : a;
  }
  at(x, z) { const i = Math.floor(x / this.C), j = Math.floor(z / this.C); if (!this.box || !this.inside(i, j)) return null; const q = this.id(i, j), d = this.d[q]; return d > .02 ? { d, s: this.b[q] + d, vx: this.vx[q], vz: this.vz[q] } : null; }
  step(dt, lawn) {
    this.mesh.visible = !!this.box; if (!this.box) return; const { N, C, b, d, fx, fz, cabe, vx, vz, kind, data, G } = this, sub = dt > .02 ? 4 : 2, h = Math.min(dt, .04) / sub, soak = Math.exp(-.12 * dt), dry = .011 * dt, k = h / C, lim = .5 / k, seco = 1e-4;
    let [x0, z0, x1, z1] = this.box; this.garante(x0 - sub - 2, z0 - sub - 2, x1 + sub + 2, z1 + sub + 2); const lo = (a, m) => Math.max(a, m + 1), hi = (a, m) => Math.min(a, m + N - 2);
    for (let s = 0; s < sub; s++) {
      x0 = lo(x0 - 1, this.ox); z0 = lo(z0 - 1, this.oz); x1 = hi(x1 + 1, this.ox); z1 = hi(z1 + 1, this.oz); const { ux, uz, nx, nz } = this;
      // velocidade na divisa entre q e p: inércia (diferença contra a corrente), desnível e atrito, que cresce em água fina
      const face = (q, p, U, W, atras, frente, um, dois) => {
        if (kind[q] === 1 || kind[p] === 1) return 0; const dq = d[q], dp = d[p]; if (dq < seco && dp < seco) return 0; const Hq = b[q] + dq, Hp = b[p] + dp; if ((dp < seco && b[p] >= Hq) || (dq < seco && b[q] >= Hp)) return 0;
        const e = Math.max(-.5, Math.min(.5, Hp - Hq)); U -= k * (U * (U > 0 ? U - atras : frente - U) + W * (W > 0 ? U - um : dois - U) + G * e); const f = Math.max(.03, U > 0 ? dq : dp); U /= 1 + h * (.35 + .03 * Math.abs(U) / f); return U > lim ? lim : U < -lim ? -lim : U;
      };
      for (let j = z0; j <= z1; j++) { const r0 = mod(j, N) * N, rt = mod(j - 1, N) * N, rb = mod(j + 1, N) * N; for (let i = x0; i <= x1; i++) {
        const c = mod(i, N), cl = c ? c - 1 : N - 1, cr = c === N - 1 ? 0 : c + 1, q = r0 + c, l = r0 + cl, r = r0 + cr, t = rt + c, u = rb + c;
        nx[q] = i === x1 ? 0 : face(q, r, ux[q], (uz[q] + uz[t] + uz[r] + uz[rt + cr]) * .25, ux[l], ux[r], ux[t], ux[u]);
        nz[q] = j === z1 ? 0 : face(q, u, uz[q], (ux[q] + ux[l] + ux[u] + ux[rb + cl]) * .25, uz[t], uz[u], uz[l], uz[r]);
      } }
      this.ux = nx; this.uz = nz; this.nx = ux; this.nz = uz;
      // cada célula só entrega a água que tem; a vazão usa a profundidade de onde a água vem
      for (let j = z0; j <= z1; j++) { const r0 = mod(j, N) * N, rt = mod(j - 1, N) * N; for (let i = x0; i <= x1; i++) { const c = mod(i, N), q = r0 + c, sai = k * (Math.max(0, nx[q]) + Math.max(0, nz[q]) + (i > x0 ? Math.max(0, -nx[r0 + (c ? c - 1 : N - 1)]) : 0) + (j > z0 ? Math.max(0, -nz[rt + c]) : 0)); cabe[q] = sai > 1 ? 1 / sai : 1; } }
      for (let j = z0; j <= z1; j++) { const r0 = mod(j, N) * N, rb = mod(j + 1, N) * N; for (let i = x0; i <= x1; i++) { const c = mod(i, N), q = r0 + c, r = r0 + (c === N - 1 ? 0 : c + 1), u = rb + c, U = nx[q], W = nz[q]; fx[q] = U > 0 ? U * d[q] * cabe[q] : U < 0 ? U * d[r] * cabe[r] : 0; fz[q] = W > 0 ? W * d[q] * cabe[q] : W < 0 ? W * d[u] * cabe[u] : 0; } }
      for (let j = z0; j <= z1; j++) { const r0 = mod(j, N) * N, rt = mod(j - 1, N) * N; for (let i = x0; i <= x1; i++) { const c = mod(i, N), q = r0 + c; d[q] = Math.max(0, d[q] + k * ((i > x0 ? fx[r0 + (c ? c - 1 : N - 1)] : 0) - fx[q] + (j > z0 ? fz[rt + c] : 0) - fz[q])); } }
      // crista que passou do ponto: célula mais alta que as duas vizinhas, com queda brusca de um lado, cede o excesso a esse lado
      for (let j = z0 + 1; j < z1; j++) { const r0 = mod(j, N) * N, rt = mod(j - 1, N) * N, rb = mod(j + 1, N) * N; for (let i = x0 + 1; i < x1; i++) { const c = mod(i, N), q = r0 + c; if (d[q] < .02 || kind[q] === 1) continue; for (let e = 0; e < 2; e++) {
        const m = e ? rt + c : r0 + (c ? c - 1 : N - 1), p = e ? rb + c : r0 + (c === N - 1 ? 0 : c + 1); if (kind[m] === 1 || kind[p] === 1) continue; const H = b[q] + d[q], dm = H - b[m] - d[m], dp = H - b[p] - d[p]; if (dm <= 0 || dp <= 0 || Math.max(dm, dp) < .03) continue; const x = Math.min(d[q], (dm + dp) * .16), a = x * dm / (dm + dp); d[q] -= x; d[m] += a; d[p] += x - a; } } }
    }
    for (let j = z0; j <= z1; j++) { const r0 = mod(j, N) * N, rt = mod(j - 1, N) * N; for (let i = x0; i <= x1; i++) { const c = mod(i, N), q = r0 + c; vx[q] = (this.ux[q] + this.ux[r0 + (c ? c - 1 : N - 1)]) * .5; vz[q] = (this.uz[q] + this.uz[rt + c]) * .5; } }
    let nx0 = 1e9, nz0 = 1e9, nx1 = -1e9, nz1 = -1e9;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const q = this.id(i, j), o = q * 4; let w = d[q]; if (w > 0) { w = Math.max(0, w * soak - dry); if (kind[q] === 2 || i === this.ox + 1 || j === this.oz + 1 || i === this.ox + N - 2 || j === this.oz + N - 2) w = 0; d[q] = w; } if (w > .002) { if (i < nx0) nx0 = i; if (i > nx1) nx1 = i; if (j < nz0) nz0 = j; if (j > nz1) nz1 = j; }
      if (kind[q] === 1 || w <= .002) { let sy = 0, sd = 0, n = 0; for (const p of [this.id(i - 1, j), this.id(i + 1, j), this.id(i, j - 1), this.id(i, j + 1)]) if (d[p] > .002 && kind[p] !== 1) { sy += b[p] + d[p]; sd += d[p]; n++; } data[o] = n ? (kind[q] === 1 ? sy / n : Math.min(b[q], sy / n)) : this.chao[q] - .05; data[o + 1] = kind[q] === 1 && n ? sd / n : 0; data[o + 2] = data[o + 3] = 0; }
      else { let H = b[q] + w, a = 0, n = 0; for (const p of [this.id(i - 1, j), this.id(i + 1, j), this.id(i, j - 1), this.id(i, j + 1)]) if (d[p] > .002 && kind[p] !== 1 && Math.abs(b[p] - b[q]) < .2) { a += b[p] + d[p]; n++; } if (n) H += (a / n - H) * .5; data[o] = Math.max(H, b[q] + .004); data[o + 1] = w; /* a malha mostra a superfície alisada entre as vizinhas */ data[o + 2] = vx[q]; data[o + 3] = vz[q]; if (lawn && w > .03 && Math.random() < .03) lawn.stamp((i + .5) * C, (j + .5) * C, .4, Math.min(.6, w * 1.5), vx[q] * .5, vz[q] * .5); }
    }
    this.box = nx1 >= nx0 ? [nx0, nz0, nx1, nz1] : null; this.tex.needsUpdate = true;
  }
}

/* Superfície dentro do tanque: equação de onda num disco. */
export class Cup {
  constructor(r) { const n = this.n = 22; this.r = r; this.h = new Float32Array(n * n); this.v = new Float32Array(n * n); this.m = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(i - n / 2 + .5, j - n / 2 + .5) < n / 2 + .4) this.m.push(j * n + i); this.tex = floatTex(this.h, n, n, THREE.RedFormat); this.live = 0; }
  hit(x, z, k, w = .3) { const n = this.n, cx = (x / this.r * .5 + .5) * n - .5, cz = (z / this.r * .5 + .5) * n - .5, W = Math.max(1.6, w * n); for (const q of this.m) { const d = Math.hypot(q % n - cx, (q / n | 0) - cz) / W; if (d < 1) this.v[q] += k * (1 - d * d); } this.live = 1; }
  tilt(x, z) { const n = this.n; for (const q of this.m) this.v[q] += ((q % n - n / 2 + .5) * x + ((q / n | 0) - n / 2 + .5) * z) / n * 2; this.live = 1; }
  step(dt) {
    if (this.live < .002) return; const { n, h, v, m } = this, s = Math.min(dt, .03) / 2, c2 = 95, dm = Math.exp(-1.1 * s); let e = 0, avg = 0; const A = (q, o, i) => i ? h[q + o] : h[q];
    for (let k = 0; k < 2; k++) { for (const q of m) { const i = q % n, j = q / n | 0, lap = A(q, -1, i > 0) + A(q, 1, i < n - 1) + A(q, -n, j > 0) + A(q, n, j < n - 1) - 4 * h[q]; v[q] = (v[q] + lap * c2 * s) * dm; } for (const q of m) h[q] = Math.max(-.6, Math.min(.6, h[q] + v[q] * s)); }
    for (const q of m) avg += h[q]; avg /= m.length; for (const q of m) { h[q] -= avg; e = Math.max(e, Math.abs(h[q]), Math.abs(v[q]) * .1); }
    for (let q = 0; q < h.length; q++) if (Math.hypot(q % n - n / 2 + .5, (q / n | 0) - n / 2 + .5) >= n / 2 + .4) h[q] = 0; this.live = e; this.tex.needsUpdate = true;
  }
}
// Água do tanque: o raio refrata na parede, percorre o volume, perde vermelho com a distância e sai do outro lado.
export const cupMaterial = (x, y0, z, r, cup) => new THREE.ShaderMaterial({
  transparent: true, uniforms: { C: { value: new THREE.Vector3(x, y0, z) }, R: { value: r }, level: { value: y0 }, wh: { value: cup.tex }, liveEnv, uTime, nt, sun: { value: SUN } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 vW; uniform vec3 C,sun; uniform float R,level,uTime; uniform sampler2D wh; uniform samplerCube liveEnv; ${NOISE}
  float micro(vec2 p){ return (noise(p*2.2+uTime*.5)+noise(p*3.7-uTime*.6)*.6-.8)*.012; }
  float sf(vec2 p){ return level+texture2D(wh,(p-C.xz)/(2.*R)+.5).r+micro(p); }
  vec3 sn(vec2 p){ float e=.08; return normalize(vec3(sf(p-vec2(e,0))-sf(p+vec2(e,0)),2.*e,sf(p-vec2(0,e))-sf(p+vec2(0,e)))); }
  vec3 env(vec3 d){ return textureLod(liveEnv,d,.3).rgb; }
  vec3 vol(vec3 p,vec3 d){ vec2 o=p.xz-C.xz; float a=dot(d.xz,d.xz),b=dot(o,d.xz),q=dot(o,o)-R*R; float ts=(-b+sqrt(max(b*b-a*q,0.)))/max(a,1e-4),tt=d.y>0.?max(level-p.y,0.)/d.y:1e3,tb=d.y<0.?(C.y-p.y)/d.y:1e3,t=min(ts,min(tt,tb)); vec3 e=p+d*t,bg;
    if(tb<=t){ float k=0.; vec2 w=e.xz*2.3+sf(e.xz)*3.; for(int i=0;i<3;i++){ w+=vec2(sin(w.y*1.7+uTime*1.1),cos(w.x*1.5-uTime*.9))*.45; k+=pow(1.-abs(sin(w.x+w.y*.6)),6.); } bg=vec3(.62,.74,.78)*(.55+k*.32); }
    else if(tt<=t){ vec3 N=-sn(e.xz),u=refract(d,N,1.33); bg=dot(u,u)>0.?env(u):env(reflect(d,N))*vec3(.5,.85,.95); }
    else { vec3 N=vec3(C.x-e.x,0.,C.z-e.z)/R,u=refract(d,N,1.33); bg=env(dot(u,u)>0.?u:reflect(d,N)); }
    float lit=exp(-max(level-e.y,0.)*.16); return bg*exp(-t*vec3(.42,.085,.04))+vec3(.005,.22,.32)*(1.-exp(-t*.2))*(.45+.75*lit); }
  void main(){ vec3 d=normalize(vW-cameraPosition),n=normalize(vec3(vW.x-C.x,0.,vW.z-C.z)); float s=sf(vW.xz); vec3 c;
    if(vW.y>s){ if(d.y>=-.001)discard; vec3 q=vW+d*(level-vW.y)/d.y; q=vW+d*(sf(q.xz)-vW.y)/d.y; if(length(q.xz-C.xz)>R)discard; vec3 N=sn(q.xz); float F=.02+.98*pow(1.-max(dot(-d,N),0.),5.); vec3 r=reflect(d,N); c=mix(vol(q,refract(d,N,.75)),env(r),F)+pow(max(dot(r,sun),0.),260.)*6.; }
    else { c=vol(vW,refract(d,n,.75)); float m=smoothstep(.05,.0,s-vW.y); c=mix(c,vec3(.8,.97,1.),m*.45); c*=1.-.25*smoothstep(.05,.09,s-vW.y)*smoothstep(.16,.09,s-vW.y); }
    gl_FragColor=vec4(c,1.); }` });

/* Coluna de água sem vidro: uma superfície de revolução que começa cilíndrica, arredonda, alarga e some no chão.
   Usa o mesmo aspecto da água do chão, para uma virar a outra sem emenda. */
const quedaGeo = (() => { let g; return () => { if (g) return g; g = new THREE.PlaneGeometry(1, 1, 72, 34); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, (p.getX(i) + .5) * Math.PI * 2, .5 - p.getY(i), 0); return g; }; })();
export class Queda {
  constructor(scene) {
    const u = this.u = { c: { value: new THREE.Vector3() }, R: { value: 1 }, H: { value: .001 }, p: { value: 9 }, k: { value: 0 }, inc: { value: new THREE.Vector2() }, uTime, nt, liveEnv, sun: { value: SUN } };
    const m = this.mesh = new THREE.Mesh(quedaGeo(), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: u,
      vertexShader: `uniform vec3 c; uniform float R,H,p,k,uTime; uniform vec2 inc; varying vec3 vW,vN; varying vec2 vS; ${NOISE}
        void main(){ float a=position.x,t=position.y*1.5708,e=2./p; vec2 d=vec2(cos(a),sin(a)); float s=pow(max(sin(t),0.),e),y=pow(max(cos(t),0.),e); float n=noise(d*2.1+vec2(3.,y*1.6-uTime*2.5))-.5,q=noise(d*4.7+vec2(y*2.5-uTime*4.,9.))-.5,g=smoothstep(0.,.35,k);
          float rr=R*s*(1.+g*(n*.3+q*.14)*s),yy=H*y*(1.+g*(noise(d*s*2.3+uTime*1.7)-.5)*.5); vec3 w=c+vec3(d.x*rr,yy,d.y*rr); w.y+=dot(inc,d*rr)*(1.-y); vW=w; vS=vec2(a,y); vN=normalize(vec3(d.x*pow(s,p-1.)/R,pow(y,p-1.)/max(H,.05),d.y*pow(s,p-1.)/R)+1e-5); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float k,uTime; uniform vec3 sun,c; uniform samplerCube liveEnv; varying vec3 vW,vN; varying vec2 vS; ${NOISE}
        // de lado, a água escorre em fios; por cima, vira marola comum (fios se juntariam no centro como um guarda-chuva)
        float lado(vec3 w){ vec2 d=normalize(w.xz-c.xz+1e-4)*1.5; vec2 q=vec2(d.x*3.7+d.y*2.3,w.y*.9+uTime*3.2),z=vec2(d.y*4.1-d.x*2.6,w.y*1.3+uTime*4.4); return noise(q*1.6)*.38+noise(z*2.9+3.)*.34+noise(q*6.3+7.)*.28; }
        float cima(vec3 w){ vec2 q=w.xz-normalize(w.xz-c.xz+1e-4)*k*1.6; return noise(q*2.3+uTime*.6)*.45+noise(q*5.1-uTime*.9)*.33+noise(q*11.)*.22; }
        float lam(vec3 w,float m){ return mix(lado(w),cima(w),m); }
        void main(){ vec3 V=normalize(cameraPosition-vW),n=normalize(vN); float m=smoothstep(.35,.8,n.y),h=lam(vW,m),e=.07; vec3 T=normalize(vec3(-sin(vS.x),0.,cos(vS.x))),B=normalize(cross(T,n)); n=normalize(n+(T*(h-lam(vW+T*e,m))+B*(h-lam(vW+B*e,m)))*1.5); if(dot(n,V)<0.)n=-n;
          float nv=max(dot(n,V),0.),F=.03+.97*pow(1.-nv,4.); vec3 r=reflect(-V,n); r.y=abs(r.y); vec3 f=refract(-V,n,.75); vec3 corpo=mix(textureLod(liveEnv,f,2.).rgb*vec3(.45,.8,.86),vec3(.04,.42,.56),.55); vec3 cor=mix(corpo,textureLod(liveEnv,r,.5).rgb,F); float g=max(dot(r,sun),0.); cor+=(pow(g,300.)*8.+pow(g,40.)*.3)*vec3(1.,.9,.7);
          float esp=smoothstep(.5,.95,h+smoothstep(0.,.6,k)*.1+(1.-vS.y)*.16*k)*smoothstep(.02,.3,k); cor=mix(cor,vec3(.93,1.,1.),esp*.6);
          gl_FragColor=vec4(cor,(.86+esp*.1)*smoothstep(0.,mix(.01,.3,smoothstep(.05,.4,k)),vS.y)*smoothstep(1.,.72,k)); }` }));
    m.frustumCulled = false; m.renderOrder = 2; m.onAfterRender = () => { if (!this.on) m.visible = false; }; scene.add(m); // desenhada uma vez, sem tamanho, só para compilar no carregamento
  }
  mostra(on) { this.on = on; if (on) this.mesh.visible = true; else this.mesh.visible = false; }
}
/* Jatos: um tubo contínuo em arco balístico por furo. */
export class Jets {
  constructor(scene, N = 90) {
    this.N = N; this.q = []; const g = new THREE.CylinderGeometry(1, 1, 1, 7, 22, true).translate(0, .5, 0); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const k of ['position', 'normal']) ig.setAttribute(k, g.attributes[k]); ig.setAttribute('aO', this.a); ig.setAttribute('aV', this.b); this.g = ig;
    this.mesh = new THREE.Mesh(ig, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uTime, nt, liveEnv, sun: { value: SUN } },
      vertexShader: `attribute vec4 aO,aV; varying vec3 vN,vW; uniform float uTime; ${NOISE} void main(){ float t=position.y*aV.w; vec3 T=aV.xyz-vec3(0,14.*t,0); vec3 c=aO.xyz+aV.xyz*t-vec3(0,7.*t*t,0); vec3 z=normalize(T),x=normalize(cross(z,vec3(.31,.2,.93))),y=cross(x,z); float k=aO.x*3.+aO.z*5.;
        float r=aO.w*sqrt(length(aV.xyz)/max(length(T),.01))*(1.+.7*(noise(vec2(t*13.-uTime*7.,k))-.5)+position.y*.7*(noise(vec2(t*30.-uTime*15.,k+7.))-.3)); c+=(x*(noise(vec2(t*6.-uTime*5.,k+3.))-.5)+y*(noise(vec2(t*6.-uTime*5.,k+9.))-.5))*aO.w*2.*position.y; vN=x*position.x+y*position.z; vW=c+vN*r; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `varying vec3 vN,vW; uniform vec3 sun; uniform samplerCube liveEnv; void main(){ vec3 V=normalize(cameraPosition-vW),n=normalize(vN); if(dot(n,V)<0.)n=-n; float nv=dot(n,V),F=.04+.96*pow(1.-nv,3.); vec3 up=refract(-V,n,.75); up.y=abs(up.y)*.7+.25; vec3 c=mix(textureLod(liveEnv,normalize(up),1.).rgb,vec3(.62,.9,1.),.4); c=mix(c,textureLod(liveEnv,reflect(-V,n),.5).rgb*1.2,F)+pow(max(dot(reflect(-V,n),sun),0.),70.)*3.; gl_FragColor=vec4(c,.55+.4*F); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  // devolve o ponto de queda
  add(o, v, r, floor) { const h = Math.max(0, o.y - floor), T = (v.y + Math.sqrt(v.y * v.y + 28 * h)) / 14; if (this.q.length < this.N) this.q.push([o.x, o.y, o.z, r, v.x, v.y, v.z, T]); return [o.x + v.x * T, o.z + v.z * T, T]; }
  flush() { this.q.forEach((j, i) => { this.a.array.set(j.slice(0, 4), i * 4); this.b.array.set(j.slice(4), i * 4); }); this.g.instanceCount = this.q.length; this.mesh.visible = this.q.length > 0; this.a.needsUpdate = this.b.needsUpdate = true; this.q.length = 0; }
}

/* Ondulações do mar em volta do jogador: equação de onda em 128x128, só quando há perturbação. */
export class SeaRipples {
  constructor(sea) { const N = this.N = 128; this.W = 28; this.h = new Float32Array(N * N); this.p = new Float32Array(N * N); this.tex = floatTex(this.h, N, N, THREE.RedFormat, true); this.live = 0; this.c = sea.material.uniforms.rc.value; sea.material.uniforms.rt.value = this.tex; }
  hit(x, z, k, r = .5) { const { N, W } = this, C = W / N, R = r / C; if (Math.abs(x - this.c.x) > W / 2 - 2 || Math.abs(z - this.c.y) > W / 2 - 2) return; const cx = x / C, cz = z / C; for (let j = Math.ceil(cz - R); j <= cz + R; j++) for (let i = Math.ceil(cx - R); i <= cx + R; i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d < 1) { const q = mod(j, N) * N + mod(i, N); this.h[q] = Math.max(-.35, Math.min(.35, this.h[q] + k * (1 - d * d))); } } this.live = 1; }
  step(dt, x, z) {
    this.c.set(x, z); if (this.live < .002) return; const { N, h, p } = this; let e = 0;
    for (let j = 0; j < N; j++) { const a = j * N, u = (j ? j - 1 : N - 1) * N, w = (j === N - 1 ? 0 : j + 1) * N; for (let i = 0; i < N; i++) { const l = i ? i - 1 : N - 1, r = i === N - 1 ? 0 : i + 1, q = a + i; p[q] = ((h[a + l] + h[a + r] + h[u + i] + h[w + i]) * .5 - p[q]) * .982; const m = p[q] < 0 ? -p[q] : p[q]; if (m > e) e = m; } }
    this.h = p; this.p = h; this.tex.image.data = p; this.tex.needsUpdate = true; this.live = e;
  }
}
