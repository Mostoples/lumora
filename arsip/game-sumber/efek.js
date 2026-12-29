/* LUMORA game, bagian 6: guncangan kamera, partikel, api, air, ledakan, kembang api, fisika benda tegar, dan Lapangan Sains.
   Semuanya prosedural: tidak ada gambar, model, atau rekaman dari luar. */
"use strict";
(() => {
const { sin, cos, sqrt, abs, min, max, PI, hypot, exp, floor, atan2 } = Math, { V, M, Bentuk, jepit, campur, halus } = LM, TAU = PI * 2, O3 = [0, 0, 0];
const ac = (a = 1, b) => b === undefined ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a);

LM.Efek = function (R, D, ponsel, bunyi) {
  const fx = R.fx, MAKS = ponsel ? 520 : 1500, KUNCI = "lumora-game-guncang";
  let guncang = 1; try { const v = localStorage.getItem(KUNCI); if (v !== null) guncang = jepit(+v || 0, 0, 1); } catch (e) {}
  let waktu = 0, X = { P: { x: 0, y: 0, z: 0, v: 0, fase: 0 }, orang: [], mata: O3, tenang: false, mr: false, malam: 0, luar: true };
  const antre = [], nanti = (d, f) => antre.push([waktu + d, f]);

  /* ---------- partikel ---------- */
  const pk = []; let nTulis = 0;
  /* j: jenis, p: posisi, v: laju, h: umur, u: ukuran, b: tumbuh, g: gravitasi, k: hambatan, c: warna, a: alfa, n: panas, m: pantul (-1 hilang di tanah) */
  const lahir = (j, p, v, h, u, o = {}) => { const q = { j, x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], t: 0, h, u, b: 0, g: 0, k: 0, c: [1, 1, 1], a: 1, n: 1, m: 0, r: ac(PI), rs: ac(.6), s: Math.random(), l: .004, ...o }; if (pk.length < MAKS) pk.push(q); else { nTulis = (nTulis + 1) % MAKS; pk[nTulis] = q; } return q; };
  const sebar = (n, f) => { n = ponsel ? n * .55 : n; if (X.tenang) n *= .5; const m = floor(n) + (Math.random() < n % 1 ? 1 : 0); for (let i = 0; i < m; i++) f(i); };
  const arah = () => { const z = ac(1), a = ac(PI), r = sqrt(1 - z * z); return [cos(a) * r, sin(a) * r, z]; };
  const tanahDi = (x, y, z) => { const K = D.kolam; if (z < 2 && hypot((x - K.x) / 1.12, y - K.y) < K.r(atan2(y - K.y, (x - K.x) / 1.12)) * .97) return -.13; return z > 3.4 ? D.lantai(x, y, z) : 0; };
  const riakAir = []; const riakDi = (x, y, z, k = 1) => { if (riakAir.length < 60) riakAir.push({ x, y, z, t: 0, k }); };
  const majuPartikel = dt => {
    for (let i = pk.length; i--;) {
      const q = pk[i]; q.t += dt; if (q.t >= q.h) { pk[i] = pk[pk.length - 1]; pk.pop(); continue; }
      const f = exp(-q.k * dt); q.vx *= f; q.vy *= f; q.vz = q.vz * f - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.u += q.b * dt; q.r += q.rs * dt;
      if (q.m) { const z0 = q.z0 ?? 0; if (q.z < z0 + .01 && q.vz < 0) { if (q.m < 0) { if (Math.random() < .35) riakDi(q.x, q.y, z0 + .012, .5 + q.u * 8); q.t = q.h; if (q.pecah && Math.random() < .4) lahir("ciprat", [q.x, q.y, z0 + .03], [0, 0, .2], .22, .06, { b: .4, a: .7 }); } else { q.z = z0 + .01; q.vz *= -q.m; q.vx *= .6; q.vy *= .6; q.rs *= .5; } } }
      if (q.jejak && (q.jt = (q.jt || 0) - dt) < 0) { q.jt = q.jejak; lahir(q.jj || "asap", [q.x, q.y, q.z], [ac(.1), ac(.1), .1], .8, q.u * 1.2 + .03, { b: .35, c: [.35, .33, .32], a: .4 }); }
    }
    for (let i = riakAir.length; i--;) if ((riakAir[i].t += dt * 1.4) > 1) riakAir.splice(i, 1);
  };
  const gambarPartikel = e => {
    const alfa = [];
    for (const q of pk) {
      const u = q.t / q.h, dx = q.x - e[0], dy = q.y - e[1], dz = q.z - e[2], d2 = dx * dx + dy * dy + dz * dz;
      if (q.j == "bara") { const a = q.a * (1 - u) * (1 - u) * (q.kelip ? .35 + 1.3 * abs(sin(waktu * 31 + q.s * 60)) : 1), l = q.p ?? .035; fx([q.x, q.y, q.z], q.u, [q.x - q.vx * l, q.y - q.vy * l, q.z - q.vz * l], 0, q.c, a * q.n); if (q.n > 2.5) fx([q.x, q.y, q.z], q.u * 9, O3, 1, q.c, a * .30); }
      else if (q.j == "kilau") fx([q.x, q.y, q.z], q.u * sin(PI * min(1, u * 1.1)), [q.r, 0, 0], 13, q.c, q.a * q.n);
      else if (q.j == "kilat") fx([q.x, q.y, q.z], q.u, O3, 1, q.c, q.a * q.n * (1 - u) * (1 - u));
      else if (q.j == "debuC") fx([q.x, q.y, q.z], q.u, O3, 3, q.c, q.a * sin(PI * u));
      else alfa.push([d2, q, u]);
    }
    alfa.sort((a, b) => b[0] - a[0]);
    for (const [d2, q, u] of alfa) {
      const p = [q.x, q.y, q.z], muncul = min(1, u * 9), dekat = halus(.15, .9, sqrt(d2) - q.u * .4);
      if (q.j == "api") fx(p, q.u, [q.r, 0, 0], 8, q.c, q.a * muncul * (1 - u * u) * dekat, [q.s, u, q.n]);
      else if (q.j == "asap") fx(p, q.u, [q.r, 0, 0], 9, q.c, q.a * muncul * (1 - u) * dekat, [q.s, u]);
      else if (q.j == "ciprat") fx(p, q.u, [q.r, 0, 0], 12, [.92, .97, 1], q.a * dekat, [q.s, .28 + u * .6]);
      else if (q.j == "air") fx(p, q.u, [q.vx, q.vy, q.vz], 10, [.62, .82, .95], q.a * (1 - u * .4) * dekat, [q.l * 14]);
      else fx(p, q.u, [q.r, q.r * 2.3, 0], 4, q.c, q.a * (u > .8 ? (1 - u) * 5 : 1));
    }
    for (const r of riakAir) fx([r.x, r.y, r.z], (.03 + r.t * .3) * min(2, r.k + .4), O3, 7, [.75, .9, 1], .38 * (1 - r.t) * (1 - r.t), [.10]);
  };

  /* ---------- guncangan kamera, gerak tangan, gelombang kejut, udara panas, air di lensa ---------- */
  let trauma = 0, gemuruh = 0, dorong = 0, basah = 0, larik = 0; const kejut = [], panas = [], lampu = [];
  const der = (t, s) => { const i = floor(t), f = t - i, u = f * f * (3 - 2 * f), h = n => { const q = sin(n * 127.1 + s * 311.7) * 43758.5453; return (q - floor(q)) * 2 - 1; }; return h(i) * (1 - u) + h(i + 1) * u; };
  const jauh = p => p ? hypot(p[0] - X.mata[0], p[1] - X.mata[1], p[2] - X.mata[2]) : 0;
  const goyang = (k, p, r = 22) => { trauma = min(1, trauma + k * max(0, 1 - jauh(p) / r)); };
  const gelombang = (p, k = 1, laju = 1.5) => { if (!X.tenang) { kejut.push({ p, k, laju, t: 0 }); if (kejut.length > 4) kejut.shift(); } };
  /* e: mata, t: sasaran -> kamera yang sudah bergerak */
  const kamera = (e, t, dt, mode) => {
    trauma = max(0, trauma - dt * 1.05); dorong *= exp(-dt * 5); gemuruh *= exp(-dt * 3); const P = X.P, lari = mode == "main" ? jepit((P.v - 2.6) / 1.9, 0, 1) : 0; larik += (lari - larik) * min(1, dt * 4);
    if (X.tenang || !guncang) return { e, t, u: [0, 0, 1], fov: 0 };
    const f = V.sub(t, e), l = V.len(f), s = V.norm(V.cross(f, [0, 0, 1])), a = V.norm(V.cross(s, f)), w = waktu, g = min(1, trauma + gemuruh) ** 2 * guncang * (mode == "main" || mode == "tamat" ? 1 : .35), h = (mode == "main" ? .55 + .45 * jepit(P.v, 0, 1) : .5) * guncang, jln = mode == "main" ? jepit(P.v / 2.45, 0, 1.3) * guncang : 0, ay = sin(P.fase), an = abs(cos(P.fase));
    const yaw = g * .050 * der(w * 17, 1) + h * .0042 * (der(w * .55, 4) + .4 * der(w * 1.7, 5)) + jln * .0022 * ay, pit = g * .050 * der(w * 19, 2) + h * .0036 * (der(w * .6, 6) + .4 * der(w * 1.9, 7)), rol = g * .045 * der(w * 15, 3) + h * .0040 * der(w * .42, 8) + jln * .0032 * ay * (1 + larik), nx = g * .07 * der(w * 21, 9) + h * .006 * der(w * .5, 10) + jln * .007 * ay, nz = g * .06 * der(w * 23, 11) + h * .005 * der(w * .47, 12) + jln * (.010 + .016 * larik) * (an - .6);
    const e2 = V.add(e, V.add(V.mul(s, nx), V.mul(a, nz))), t2 = V.add(t, V.add(V.mul(s, nx + yaw * l), V.mul(a, nz + pit * l))); return { e: e2, t: t2, u: V.add([0, 0, 1], V.mul(s, rol)), fov: larik * .075 + dorong * guncang };
  };
  const pasca = (VP, V3, as, zk, nyala) => {
    const C = new Float32Array(16), Hz = new Float32Array(12), lay = p => { const q = M.klip(VP, p); return [q[0] * .5 + .5, q[1] * .5 + .5, q[2]]; };
    kejut.forEach((k, i) => { const q = lay(k.p); if (q[2] > .2) C.set([q[0], q[1], k.t * k.laju / max(1, q[2] * .22), .045 * k.k * (1 - k.t) ** 2 * min(1, k.t * 14) / max(1, q[2] * .09)], i * 4); });
    if (!X.tenang) panas.sort((a, b) => jauh(a[0]) - jauh(b[0])).slice(0, 3).forEach(([p, r, k], i) => { const q = lay(p); if (q[2] > .3) Hz.set([q[0], q[1], r / q[2], .010 * k * halus(24, 5, q[2])], i * 4); }); panas.length = 0;
    const S = R.sun, z = V3[2] * S[0] + V3[6] * S[1] + V3[10] * S[2], q = lay(V.add(X.mata, V.mul(S, 100))), t = z < 0 ? halus(1.1, .45, max(abs(q[0] - .5), abs(q[1] - .5))) * halus(0, .35, -z) : 0;
    return { C, Hz, R: [as, X.tenang ? 0 : .0045 + .02 * min(1, trauma) * guncang, X.tenang ? 0 : basah, nyala && zk.luar ? 1 : 0], Mt: [q[0], q[1], t * (1 - X.malam), waktu % 600] };
  };

  /* ---------- fisika benda tegar: kubus kayu dan bola, kontak titik dengan impuls berurutan ---------- */
  const H = .24, G0 = 9.8, bd = [], stat = [], BT = [-4.5, 17.3, 28, 33.3]; let fisikaJaga = 0;
  const badan = (j, x, y, z, r, m, o) => { const b = { j, x, y, z, r, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, q: [0, 0, 0, 1], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], im: 1 / m, ii: 1 / (m * (j ? .5 : 2 / 3) * r * r), diam: 0, tidur: 1, asal: [x, y, z], ...o }; bd.push(b); return b; };
  const putarR = b => { const [x, y, z, w] = b.q; b.R = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; };
  const TK = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (abs(x) + abs(y) + abs(z) > 1) TK.push([x * H, y * H, z * H]);
  const bangun = b => { b.tidur = 0; b.diam = 0; };
  const tumbuk = (v, p) => { if (v < 1.1 || fisikaJaga > waktu) return; fisikaJaga = waktu + .05; const k = min(1, v / 9) * max(0, 1 - jauh(p) / 24); if (k > .02) { bunyi.nada(95 + ac(18), .09, .13 * k, 0, "triangle", 48); bunyi.derau(900, 260, .07, .16 * k); } if (v > 3) sebar(v * .8, () => lahir("asap", [p[0] + ac(.1), p[1] + ac(.1), .05 + max(0, p[2] - .1)], [ac(.6), ac(.6), ac(.1, .5)], ac(.5, 1), .07, { b: .4, k: 2, c: [.62, .54, .46], a: .20 })); };
  const langkahFisika = dt => {
    const K = [], tambah = (a, b, p, n, d) => { const ra = [p[0] - a.x, p[1] - a.y, p[2] - a.z], rb = b && [p[0] - b.x, p[1] - b.y, p[2] - b.z]; K.push({ a, b, n, d, ra, rb, jn: 0, jt: O3 }); };
    for (const b of bd) if (!b.tidur) { b.vz -= G0 * dt; const f = exp(-dt * (b.j ? b.z > .2 ? 0 : .35 : .05)), w = exp(-dt * (b.j ? .5 : .35)); b.vx *= f; b.vy *= f; b.vz *= f; b.wx *= w; b.wy *= w; b.wz *= w; b.T = b.j ? null : TK.map(q => { const R = b.R; return [b.x + R[0] * q[0] + R[3] * q[1] + R[6] * q[2], b.y + R[1] * q[0] + R[4] * q[1] + R[7] * q[2], b.z + R[2] * q[0] + R[5] * q[1] + R[8] * q[2]]; }); } else if (!b.j && !b.T) b.T = TK.map(q => [b.x + q[0], b.y + q[1], b.z + q[2]]);
    for (let i = 0; i < bd.length; i++) {
      const a = bd[i];
      if (!a.tidur) {
        if (a.j) { if (a.z < a.r) tambah(a, null, [a.x, a.y, 0], [0, 0, 1], a.r - a.z); } else for (const p of a.T) if (p[2] < 0) tambah(a, null, p, [0, 0, 1], -p[2]);
        const rr = a.j ? a.r : H * 1.15; if (a.x < BT[0] + rr) tambah(a, null, [BT[0], a.y, a.z], [1, 0, 0], BT[0] + rr - a.x); if (a.x > BT[2] - rr) tambah(a, null, [BT[2], a.y, a.z], [-1, 0, 0], a.x - BT[2] + rr); if (a.y < BT[1] + rr) tambah(a, null, [a.x, BT[1], a.z], [0, 1, 0], BT[1] + rr - a.y); if (a.y > BT[3] - rr) tambah(a, null, [a.x, BT[3], a.z], [0, -1, 0], a.y - BT[3] + rr);
        for (const s of stat) { const p = [jepit(a.x, s[0], s[2]), jepit(a.y, s[1], s[3]), jepit(a.z, s[4], s[5])], d = [a.x - p[0], a.y - p[1], a.z - p[2]], l = V.len(d); if (l < rr && l > 1e-4) tambah(a, null, p, V.mul(d, 1 / l), rr - l); }
        if (a.j) for (const r of a.z > 2.6 ? D.ring : []) { const dx = a.x - r[0], dy = a.y - r[1], l = hypot(dx, dy) || 1e-4, p = [r[0] + dx / l * .23, r[1] + dy / l * .23, r[2]], d = [a.x - p[0], a.y - p[1], a.z - p[2]], q = V.len(d); if (q < a.r + .014 && q > 1e-4) tambah(a, null, p, V.mul(d, 1 / q), a.r + .014 - q); }
        for (const o of [X.P, ...X.orang]) { if (abs(o.z) > 1 || abs(o.x - a.x) > 1 || abs(o.y - a.y) > 1) continue; const dx = a.x - o.x, dy = a.y - o.y, l = hypot(dx, dy) || 1e-4, d = .24 + rr - l; if (d > 0 && a.z - rr < 1.5) { const n = [dx / l, dy / l, 0], v = o === X.P ? max(0, sin(P0.h) * n[0] + cos(P0.h) * n[1]) * P0.v * (a.j ? 1.35 : 1) : (o.v || 0), vn = a.vx * n[0] + a.vy * n[1]; if (vn < v) { const j = min(v - vn, a.j ? 9 : 40 * dt); a.vx += n[0] * j; a.vy += n[1] * j; } a.x += n[0] * d * .3; a.y += n[1] * d * .3; } }
      }
      for (let k = i + 1; k < bd.length; k++) {
        const b = bd[k]; if (a.tidur && b.tidur) continue; const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, ja = (a.j ? a.r : H * 1.74) + (b.j ? b.r : H * 1.74), d2 = dx * dx + dy * dy + dz * dz; if (d2 > ja * ja) continue; const n0 = K.length;
        if (a.j && b.j) { const l = sqrt(d2) || 1e-4, n = [dx / l, dy / l, dz / l]; tambah(a, b, [b.x + n[0] * b.r, b.y + n[1] * b.r, b.z + n[2] * b.r], n, ja - l); }
        else if (a.j || b.j) { const s = a.j ? a : b, c = a.j ? b : a, R = c.R, d = [s.x - c.x, s.y - c.y, s.z - c.z], l = [0, 1, 2].map(i => d[0] * R[i * 3] + d[1] * R[i * 3 + 1] + d[2] * R[i * 3 + 2]), t = l.map(v => jepit(v, -H, H)), q = V.sub(l, t), m = V.len(q); if (m < s.r && m > 1e-4) { const w = v => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]], n = V.mul(w(q), 1 / m); tambah(s, c, V.add([c.x, c.y, c.z], w(t)), n, s.r - m); } }
        else for (const [u, w] of [[a, b], [b, a]]) for (const p of u.T) { const R = w.R, d = [p[0] - w.x, p[1] - w.y, p[2] - w.z]; let m = 1, mi = -1, ms = 1; for (let i = 0; i < 3; i++) { const l = d[0] * R[i * 3] + d[1] * R[i * 3 + 1] + d[2] * R[i * 3 + 2], g = H - abs(l); if (g <= 0) { mi = -1; break; } if (g < m) { m = g; mi = i; ms = l > 0 ? 1 : -1; } } if (mi >= 0) tambah(u, w, p, [R[mi * 3] * ms, R[mi * 3 + 1] * ms, R[mi * 3 + 2] * ms], m); }
        if (K.length > n0) { const g = hypot(a.vx - b.vx, a.vy - b.vy, a.vz - b.vz); if (a.tidur && (g > .25 || b.dorong)) bangun(a); else if (b.tidur && (g > .25 || a.dorong)) bangun(b); }
      }
    }
    const vt = (b, r) => [b.vx + b.wy * r[2] - b.wz * r[1], b.vy + b.wz * r[0] - b.wx * r[2], b.vz + b.wx * r[1] - b.wy * r[0]], beri = (b, r, j, s) => { if (b.tidur) return; b.vx += j[0] * s * b.im; b.vy += j[1] * s * b.im; b.vz += j[2] * s * b.im; const w = V.cross(r, j); b.wx += w[0] * s * b.ii; b.wy += w[1] * s * b.ii; b.wz += w[2] * s * b.ii; };
    for (const c of K) { const { a, b, n, ra, rb } = c, ma = a.tidur ? 0 : a.im, mb = b && !b.tidur ? b.im : 0, ca = V.cross(ra, n), cb = b ? V.cross(rb, n) : O3; c.kn = 1 / (ma + mb + (ma ? V.dot(ca, ca) * a.ii : 0) + (mb ? V.dot(cb, cb) * b.ii : 0) + 1e-9); const va = vt(a, ra), v = b ? V.sub(va, vt(b, rb)) : va, vn = V.dot(v, n), e = a.j || b && b.j ? (a.e || b && b.e || .72) : .12; c.bias = max(vn < -.7 ? -vn * e : 0, min(2, .14 * max(0, c.d - .004) / dt)); if (vn < -1) tumbuk(-vn, [a.x + ra[0], a.y + ra[1], a.z + ra[2]]); }
    for (let i = 0; i < 12; i++) for (const c of K) {
      const { a, b, n, ra, rb } = c, va = vt(a, ra); let v = b ? V.sub(va, vt(b, rb)) : va; const j0 = c.jn; c.jn = max(0, j0 + (c.bias - V.dot(v, n)) * c.kn); const j = V.mul(n, c.jn - j0); beri(a, ra, j, 1); if (b) beri(b, rb, j, -1);
      const w = vt(a, ra); v = b ? V.sub(w, vt(b, rb)) : w; const g = V.sub(v, V.mul(n, V.dot(v, n))); let t = V.sub(c.jt, V.mul(g, c.kn * .8)); const l = V.len(t), mx = .55 * c.jn; if (l > mx) t = V.mul(t, mx / (l || 1)); const dj = V.sub(t, c.jt); c.jt = t; beri(a, ra, dj, 1); if (b) beri(b, rb, dj, -1);
    }
    for (const b of bd) if (!b.tidur) {
      const l = hypot(b.vx, b.vy, b.vz); if (l > 16) { b.vx *= 16 / l; b.vy *= 16 / l; b.vz *= 16 / l; } const z0 = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const [x, y, z, w] = b.q, h = dt * .5, q = [x + h * (b.wx * w + b.wy * z - b.wz * y), y + h * (b.wy * w + b.wz * x - b.wx * z), z + h * (b.wz * w + b.wx * y - b.wy * x), w - h * (b.wx * x + b.wy * y + b.wz * z)], m = hypot(...q); b.q = q.map(v => v / m); putarR(b);
      if (b.j) for (const r of D.ring) if (z0 >= r[2] - .02 && b.z < r[2] - .02 && hypot(b.x - r[0], b.y - r[1]) < .17) masukRing(r);
      const e = b.vx ** 2 + b.vy ** 2 + b.vz ** 2 + (b.wx ** 2 + b.wy ** 2 + b.wz ** 2) * .05; b.diam = e < .035 ? b.diam + dt : 0; if (b.diam > .55) { b.tidur = 1; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; } b.dorong = 0;
    }
  };
  const ledakFisika = (p, k, r) => { for (const b of bd) { const d = [b.x - p[0], b.y - p[1], b.z - p[2]], l = V.len(d) || .01; if (l > r) continue; const f = k * (1 - l / r) * min(1.5, .75 + b.im * .8) * (b.berat ? .35 : 1); bangun(b); b.dorong = 1; b.vx += d[0] / l * f; b.vy += d[1] / l * f; b.vz += d[2] / l * f * .6 + f * .5; b.wx += ac(f); b.wy += ac(f); b.wz += ac(f); } };

  /* ---------- resep efek ---------- */
  const ledakan = (p, k = 1, o = {}) => {
    const z0 = o.z0 ?? 0; lampu.push({ p: V.add(p, [0, 0, .5]), c: [1, .5, .18], k: 26 * k, t: 0, h: .7 }); lahir("kilat", p, O3, .13, 2.2 * k, { c: [1, .72, .38], n: 5 }); gelombang(p, k); goyang(.85 * k, p, 30); dorong = min(.12, dorong + .10 * k * max(0, 1 - jauh(p) / 20)); if (!X.tenang) fx;
    sebar(22 * k, () => { const d = arah(), v = ac(1.2, 5) * k; lahir("api", V.add(p, V.mul(d, .15 * k)), [d[0] * v, d[1] * v, abs(d[2]) * v * .9 + .8], ac(.8, 1.9), ac(.20, .40) * k, { b: .72 * k, k: 3, g: -1.1, c: [.10, .092, .088], a: .95, n: ac(1.5, 3.2) }); });
    sebar(16 * k, () => { const d = arah(); lahir("asap", V.add(p, V.mul(d, .3 * k)), [d[0] * 1.6 * k, d[1] * 1.6 * k, abs(d[2]) * 1.4 + 1], ac(1.8, 3.6), .4 * k, { b: .42 * k, k: 1.5, g: -.35, c: [.24, .225, .21], a: .5 }); });
    sebar(80 * k, () => { const d = arah(), v = ac(3, 11) * sqrt(k); lahir("bara", p, [d[0] * v, d[1] * v, abs(d[2]) * v + 1.5], ac(.5, 1.7), ac(.006, .014), { g: 8, k: .8, c: [1, ac(.35, .65), .12], n: ac(3, 9), m: .35, z0 }); });
    sebar(24 * k, () => { const d = arah(), v = ac(2, 7), w = ac(.05, .16); lahir("puing", p, [d[0] * v, d[1] * v, abs(d[2]) * v + 2], ac(1.4, 2.6), ac(.012, .04), { g: 9.8, k: .2, c: o.puing || [w, w * .9, w * .8], m: .4, rs: ac(14), z0 }); });
    if (p[2] - z0 < 1.6) sebar(22 * k, i => { const a = i / 22 * TAU * (ponsel ? 1.8 : 1) + ac(.1); lahir("asap", [p[0] + cos(a) * .3, p[1] + sin(a) * .3, z0 + .12], [cos(a) * 5 * k, sin(a) * 5 * k, .25], ac(.8, 1.5), .2, { b: .7, k: 2.6, c: [.66, .6, .52], a: .32 }); });
    const j = max(.06, 1 - jauh(p) / 60); nanti(jauh(p) / 340, () => { bunyi.nada(74, 1.1, .5 * j, 0, "sine", 26); bunyi.derau(1900, 90, 1.5, .55 * j); bunyi.derau(5200, 900, .16, .28 * j); }); ledakFisika(p, 7 * k, 4.2 * k);
  };
  const cipratan = (p, k = 1, z0 = p[2]) => {
    sebar(34 * k, () => { const a = ac(PI), v = ac(.5, 2.2) * sqrt(k); lahir("air", [p[0] + cos(a) * .05, p[1] + sin(a) * .05, z0 + .03], [cos(a) * v, sin(a) * v, ac(1.4, 4.2) * sqrt(k)], 1.6, ac(.012, .034), { g: 9.8, m: -1, z0, a: .95 }); });
    sebar(9 * k, () => { const a = ac(PI); lahir("ciprat", [p[0] + cos(a) * .12 * k, p[1] + sin(a) * .12 * k, z0 + .1], [cos(a) * .9, sin(a) * .9, ac(.8, 1.9)], ac(.3, .55), .13 * sqrt(k), { b: .75, g: 5, rs: 0, r: ac(.4) }); }); for (let i = 0; i < 3; i++) nanti(i * .13, () => riakDi(p[0], p[1], z0 + .012, 1.4 * k));
    const j = .3 * k * max(0, 1 - jauh(p) / 18); if (j > .01) { bunyi.derau(2600, 500, .4, j, 0, "bandpass"); bunyi.nada(420, .14, j * .3, .03, "sine", 900); } basah = min(1, basah + .55 * k * max(0, 1 - jauh(p) / 3.4));
  };
  const kilauan = (p, n = 16, c = [.55, .85, 1], r = .5) => sebar(n, () => { const d = arah(); lahir("kilau", V.add(p, V.mul(d, r * ac(.3, 1))), V.mul(d, ac(.1, .7)), ac(.5, 1.5), ac(.03, .11), { c, k: 1.4, n: ac(1.4, 4), rs: ac(2), g: -.15 }); });
  const mekar = P => { const p = [P.x, P.y, P.z + 1.25]; gelombang(p, 1.3, 1.1); goyang(.42); dorong = .07; kilauan(p, 34, [.45, .85, 1], .55); sebar(46, i => { const a = i / 46 * TAU; lahir("bara", [P.x, P.y, P.z + .1], [cos(a) * ac(3, 6), sin(a) * ac(3, 6), ac(.1, 1.6)], ac(.5, 1.1), .006, { c: [.35, .82, 1], k: 2.6, n: ac(1.5, 3.5), kelip: 1 }); }); };
  const benar = p => { kilauan(V.add(p, [0, 0, 1.7]), 26, [1, .72, .35], .7); sebar(30, () => lahir("puing", V.add(p, [0, 0, 1.6]), [ac(1.6), ac(1.6), ac(1.5, 3.4)], ac(1.4, 2.2), .02, { g: 3.4, k: 1.4, c: [[1, .5, .15], [.3, .75, 1], [1, .9, .7]][Math.random() * 3 | 0], rs: ac(9), z0: p[2], m: .1 })); };
  /* kembang api: roket berekor, pecah menjadi bunga cahaya berlapis yang jatuh perlahan */
  const WK = [[1, .42, .14], [.25, .72, 1], [1, .22, .42], [.45, 1, .5], [1, .82, .35], [.72, .45, 1]];
  const bunga = (p, c, j) => { lahir("kilat", p, O3, .35, 9, { c, n: 1.6 }); lampu.push({ p, c, k: 60, t: 0, h: 1.1 }); goyang(.16, p, 60); const d0 = arah(); sebar(j == 2 ? 110 : 150, i => { let d = arah(), v = j == 1 ? 7.2 : ac(5.5, 7.6); if (j == 2) { const a = i / 110 * TAU * (ponsel ? 1.8 : 1), u = V.norm(V.cross(d0, [0, 0, 1])), w = V.cross(u, d0); d = V.add(V.mul(u, cos(a)), V.mul(w, sin(a))); v = ac(6.4, 7.4); } lahir("bara", p, V.mul(d, v), ac(1.5, 2.6), .03, { g: 1.5, k: 1.15, c: j == 3 && i % 2 ? WK[4] : c, n: ac(2.6, 5), p: j == 2 ? .07 : .16, kelip: i % 3 == 0 }); }); const l = jauh(p); nanti(min(.5, l / 340), () => { bunyi.nada(88, .7, .22, 0, "sine", 34); bunyi.derau(1500, 160, .9, .24); bunyi.derau(6500, 3000, .8, .05, .35); }); };
  const kembangApi = (n = 8, x = 16, y = 25) => { for (let i = 0; i < n; i++) nanti(i * .62 + ac(.15), () => { const p = [x + ac(6), y + ac(3), .3], h = ac(9.5, 14), T = 1.15, c = WK[Math.random() * 6 | 0], vx = ac(1.1), vy = ac(1.1); bunyi.nada(500, 1, .05, 0, "sine", 1900); lahir("bara", p, [vx, vy, h / T + 2.4], T, .03, { g: 4.2, c: [1, .75, .4], n: 5, p: .1, a: 3 }); for (let k = 0; k < 24; k++) nanti(k * T / 24, () => { const t = k * T / 24; lahir("bara", [p[0] + vx * t, p[1] + vy * t, p[2] + (h / T + 2.4) * t - 2.1 * t * t], [ac(.4), ac(.4), -ac(.4, 1.4)], .6, .012, { g: 2, c: [1, .6, .25], n: 2.2 }); }); nanti(T, () => bunga([p[0] + vx * T, p[1] + vy * T, p[2] + (h / T + 2.4) * T - 2.1 * T * T], c, Math.random() * 4 | 0)); }); };

  /* ---------- Lapangan Sains: benda dan geometri ---------- */
  const GA = [3.5, 22.3], AU = [3.3, 28], MR = [21.4, 21.7], KT = [21.4, 27.3], RK = [26.7, 22.6], KAYU = [.45, .27, .13], LOG = [.72, .74, .77];
  const tg = new Bentuk(), kt = (x, y, r) => { D.kotak.push([x - r, y - r, x + r, y + r, 0, 1.2]); stat.push([x - r, y - r, x + r, y + r, 0, 1.1]); };
  const alasK = (x, y, r) => tg.tabung([[x, y, -.02, r, r], [x, y, .055, r, r]], { c: [.34, .36, .37], g: .25, m: 27, nu: 36, nv: 1, cap: 0 }).jala(36, 2, (u, v) => [x + cos(u * TAU) * r * v, y + sin(u * TAU) * r * v, .056], { c: [.34, .36, .37], g: .25, m: 27 });
  alasK(...GA, 1.55); alasK(...AU, 1.0); alasK(...RK, .8);
  /* gunung api: kerucut bergerigi dengan kawah dan retakan lava yang menyala */
  const gn = new Bentuk(), r1 = LM.acak(5), fz = Array.from({ length: 6 }, () => r1() * TAU), jg = (a, v) => 1 + .10 * sin(a * 5 + fz[0]) * (1 - v) + .07 * sin(a * 9 + fz[1] + v * 4) + .04 * sin(a * 17 + fz[2] + v * 9);
  gn.jala(72, 26, (u, v) => { const a = u * TAU, r = (.21 + 1.09 * (1 - v) ** 1.55) * jg(a, v); return [GA[0] + cos(a) * r, GA[1] + sin(a) * r, .05 + 1.28 * v + .03 * sin(a * 3 + 1) * v]; }, { c: [.2, .2, .2], g: .2, m: 35 });
  gn.jala(40, 6, (u, v) => { const a = u * TAU, r = (.21 * (1 - v * .75)) * jg(a, 1); return [GA[0] + cos(a) * r, GA[1] + sin(a) * r, 1.33 + .03 * sin(a * 3 + 1) * (1 - v) - .22 * v]; }, { c: [.2, .2, .2], g: .97, m: 35 });
  D.kotak.push([GA[0] - 1.05, GA[1] - 1.05, GA[0] + 1.05, GA[1] + 1.05, 0, 1.3]); stat.push([GA[0] - .75, GA[1] - .75, GA[0] + .75, GA[1] + .75, 0, .9]);
  /* api unggun: lingkar batu dan kayu yang membara */
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, s = .13 + r1() * .05, w = .16 + r1() * .12; tg.ell([AU[0] + cos(a) * .62, AU[1] + sin(a) * .62, .12], [s * 1.25, s, s * .95], { c: [w, w * .96, w * .9], g: .15, m: 27, nu: 12, nv: 8, f: (d, p, q) => V.mul(d, .9 + .13 * sin(p * 3 + i) * sin(q * 2 + i)) }); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, r = .42; tg.tabung([[AU[0] + cos(a) * r, AU[1] + sin(a) * r, .10, .05], [AU[0] - cos(a + .3) * .05, AU[1] - sin(a + .3) * .05, .50 + .03 * (i % 3), .042]], { c: [.2, .2, .2], g: .1, m: 36, e: 3 + (i % 3) * 2, nu: 10, nv: 6, cap: .06 }); }
  tg.jala(20, 3, (u, v) => [AU[0] + cos(u * TAU) * .5 * v, AU[1] + sin(u * TAU) * .5 * v, .07 + .05 * (1 - v)], { c: [.1, .1, .1], g: .1, m: 36, e: 10 }); kt(...AU, .66);
  /* meriam udara */
  { const [x, y] = MR, c = cos(.2), s = sin(.2), q = (l, r) => [x, y + l * c, .72 + l * s, r]; tg.tabung([q(-.5, .20), q(-.35, .235), q(.1, .235), q(.16, .16), q(.95, .155)], { c: [.16, .34, .46], g: .78, m: 37, nu: 28, nv: 18, cap: .04 }).tabung([q(.93, .185), q(1.03, .185)], { c: LOG, g: .85, m: 37, nu: 28, nv: 2, cap: .1 }).tabung([q(1.0, .14), q(1.045, .14)], { c: [.01, .01, .012], g: .05, nu: 20, nv: 1, cap: .3 }); for (const e of [-1, 1]) { tg.tabung([[x + e * .30, y, .34, .34], [x + e * .38, y, .34, .34]], { c: [.03, .032, .036], g: .3, m: 22, nu: 32, nv: 1, cap: .2, acu: [0, 0, 1] }).tabung([[x + e * .285, y, .34, .2], [x + e * .395, y, .34, .2]], { c: LOG, g: .82, m: 37, nu: 24, nv: 1, cap: .1, acu: [0, 0, 1] }).kotak(x + e * .25, y - .1, .55, .05, .5, .42, { c: KAYU, g: .3, m: 1, r: .015 }); } tg.tabung([[x, y - .3, .4, .045], [x, y - 1.0, .06, .045]], { c: LOG, g: .8, m: 37, nu: 12, nv: 2 }); D.kotak.push([x - .4, y - .9, x + .4, y + .75, 0, 1.1]); stat.push([x - .4, y - .6, x + .4, y + .4, 0, .9]); }
  /* peluncur roket air */
  { const [x, y] = RK; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; tg.tabung([[x + cos(a) * .42, y + sin(a) * .42, .06, .018], [x + cos(a) * .12, y + sin(a) * .12, .42, .018]], { c: LOG, g: .85, m: 37, nu: 10, nv: 1 }); } tg.tabung(Array.from({ length: 21 }, (_, i) => [x + cos(i / 20 * TAU) * .13, y + sin(i / 20 * TAU) * .13, .42, .016]), { c: LOG, g: .85, m: 37, nu: 8, nv: 40, cap: 0, acu: [0, 0, 1] }); D.kotak.push([x - .35, y - .35, x + .35, y + .35, 0, 1.2]); stat.push([x - .3, y - .3, x + .3, y + .3, 0, .9]); }
  /* pembakar bunsen di Lab Kimia untuk uji nyala */
  const BU = [15.62, 5.74, .885], kim = D.zonaDi(18, 8, 0).i, bs = new Bentuk(); bs.tabung([[BU[0], BU[1], BU[2], .055], [BU[0], BU[1], BU[2] + .022, .05]], { c: [.12, .13, .15], g: .6, m: 37, nu: 24, nv: 1, cap: .15 }).tabung([[BU[0], BU[1], BU[2] + .02, .013], [BU[0], BU[1], BU[2] + .17, .013]], { c: LOG, g: .9, m: 37, nu: 16, nv: 1 }).tabung([[BU[0], BU[1], BU[2] + .045, .02], [BU[0], BU[1], BU[2] + .07, .02]], { c: [.7, .5, .2], g: .85, m: 37, nu: 16, nv: 1 });
  const mTg = D.tambah(tg, 0, { zona: 1, diam: true }), mGn = D.tambah(gn, 0, { zona: 1, diam: true, pudar: 0 }), mBs = D.tambah(bs, 0, { zona: kim, diam: true });
  for (const k of D.kotak) if (k[2] > BT[0] && k[0] < BT[2] && k[3] > BT[1] && k[1] < BT[3] && (k[4] ?? 0) < 1 && k[2] - k[0] < 12 && !stat.some(s => abs((s[0] + s[2] - k[0] - k[2]) / 2) < .5 && abs((s[1] + s[3] - k[1] - k[3]) / 2) < .5)) stat.push([k[0], k[1], k[2], k[3], k[4] ?? 0, k[5] ?? 3.9]);
  for (const s of [-1, 1]) stat.push([16 + s * 7.8 - .02, 25.3 - .9, 16 + s * 7.8 + .02, 25.3 + .9, 2.95, 4.05]);
  /* badan fisika dan jala bertulangnya: satu gambar untuk semua kotak, satu untuk semua bola */
  for (let l = 0; l < 5; l++) for (let i = 0; i < 5 - l; i++) badan(0, KT[0] + (i - (4 - l) / 2) * .505, KT[1], H + l * H * 2, H, 3);
  const bk = new Bentuk(); for (let i = 0; i < 15; i++) bk.kotak(0, 0, 0, H * 2, H * 2, H * 2, { c: KAYU, g: .3, m: 33, b: [i, i, 0], e: 1 + i * .9 });
  const BL = [[18.4, 23.1], [13.6, 22.2], [19.6, 25.2], [11.4, 28.6], [9, 22.6]].map(([x, y]) => badan(1, x, y, .123, .123, .6, { e: .78 })), pel = badan(1, MR[0], MR[1] + .5, -5, .13, 11, { e: .2, berat: 1 });
  const bb = new Bentuk(); [...BL, pel].forEach((b, i) => bb.ell(O3, [b.r, b.r, b.r], { c: b === pel ? [.05, .055, .06] : i == 2 ? [.12, .34, .62] : i == 4 ? [.75, .72, .66] : [.72, .235, .05], g: .4, m: 34, b: [i, i, 0], e: b === pel ? 4 : 0, nu: ponsel ? 20 : 32, nv: ponsel ? 12 : 20 }));
  const rb = new Bentuk(); rb.tabung([[0, 0, 0, .03], [0, 0, .05, .035], [0, 0, .10, .075], [0, 0, .42, .078], [0, 0, .54, .03]], { c: [.80, .84, .86], g: .82, nu: 24, nv: 16, cap: .05 }).tabung([[0, 0, .30, .0795], [0, 0, .38, .0795]], { c: [.95, .32, .06], g: .5, nu: 24, nv: 1, cap: .02 }).tabung([[0, 0, .50, .046], [0, 0, .66, .004]], { c: [.95, .32, .06], g: .5, nu: 20, nv: 3, cap: .05 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, c = cos(a), s = sin(a); for (const e of [1, -1]) rb.segi([c * .07, s * .07, .2], [c * .11, s * .11, -.18], [0, 0, -.13], { c: [.10, .42, .62], g: .4, balik: e < 0 }); }
  const b16 = () => { const a = new Float32Array(256); for (let i = 0; i < 16; i++) a[i * 16] = a[i * 16 + 5] = a[i * 16 + 10] = a[i * 16 + 15] = 1; return a; }, KD = [BT[0], BT[1], 0, BT[2], BT[3], 9];
  const mKt = D.tambah(bk, 0, { zona: 1, b: b16(), kd: KD }), mBl = D.tambah(bb, 0, { zona: 1, b: b16(), kd: KD }), mRk = D.tambah(rb, 0, { zona: 1, b: b16(), kd: [20, 17, 0, 33, 30, 30] });
  const tulang = (m, i, b) => { const R = b.R, o = i * 16, a = m.b; a[o] = R[0]; a[o + 1] = R[1]; a[o + 2] = R[2]; a[o + 4] = R[3]; a[o + 5] = R[4]; a[o + 6] = R[5]; a[o + 8] = R[6]; a[o + 9] = R[7]; a[o + 10] = R[8]; a[o + 12] = b.x; a[o + 13] = b.y; a[o + 14] = b.z; };
  const susunUlang = () => { bd.forEach(b => { if (!b.j) { [b.x, b.y, b.z] = b.asal; b.q = [0, 0, 0, 1]; putarR(b); b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.tidur = 1; b.T = null; } }); [pel.x, pel.y, pel.z] = pel.asal; pel.tidur = 1; kilauan([KT[0], KT[1], 1], 26, [.6, .85, 1], 1.2); bunyi.pilih(); }, runtuh = () => bd.some(b => !b.j && hypot(b.x - b.asal[0], b.y - b.asal[1], b.z - b.asal[2]) > .1);

  /* ---------- tombol di Lapangan Sains ---------- */
  let letus = -1, rok = null, skor = 0, uji = 0, ujiT = 0, umum = { kartu() {}, petunjuk() {} }; const P0 = { h: 0, v: 0 };
  const UJI = [["Gas saja", [.12, .42, 1.3], "Nyala biru berarti gas terbakar sempurna, dengan cukup oksigen."], ["Garam dapur (natrium)", [1.5, .78, .06], "Natrium memancarkan cahaya kuning terang, sama seperti lampu jalan."], ["Tembaga", [.08, 1.2, .45], "Tembaga memberi nyala hijau. Warna ini dipakai pada kembang api."], ["Stronsium", [1.6, .10, .08], "Stronsium memberi nyala merah tua."], ["Kalium", [.85, .38, 1.35], "Kalium memberi nyala ungu muda."]];
  const masukRing = r => { skor++; kilauan(r, 30, [1, .7, .3], .5); benar([r[0], r[1], r[2] - 1.6]); bunyi.benar(); goyang(.18, r); umum.petunjuk(`Masuk! Skormu ${skor}.`, 3); };
  const letuskan = () => { letus = 0; bunyi.nada(38, 1.6, .35, 0, "sawtooth", 52); bunyi.derau(180, 70, 1.6, .5); umum.kartu("Gunung api hologram", "Gas di dalam magma mengembang saat tekanannya turun, seperti botol soda yang dikocok lalu dibuka.", 8); };
  const tembak = () => { const c = cos(.2), s = sin(.2), p = [MR[0], MR[1] + 1.1 * c, .72 + 1.1 * s]; pel.x = p[0]; pel.y = p[1]; pel.z = p[2]; bangun(pel); pel.dorong = 1; pel.vx = ac(.25); pel.vy = 15.5 * c; pel.vz = .6; pel.wx = -20; pel.wy = pel.wz = 0; goyang(.6, p); gelombang(p, .7, 2); dorong = .05; lampu.push({ p, c: [.8, .9, 1], k: 5, t: 0, h: .2 }); sebar(20, () => { const v = ac(1, 7); lahir("asap", p, [ac(.7), v * c, v * s + ac(.6)], ac(.6, 1.6), ac(.08, .16), { b: .7, k: 3, c: [.9, .93, .96], a: .5 }); }); sebar(16, i => { const a = i / 16 * TAU * (ponsel ? 1.8 : 1); lahir("asap", V.add(p, [cos(a) * .12, 0, sin(a) * .12]), [cos(a) * 2.4, 2.2, sin(a) * 2.4], .9, .07, { b: .4, k: 2.4, c: [.95, .97, 1], a: .5 }); }); bunyi.nada(120, .35, .4, 0, "sine", 38); bunyi.derau(3200, 240, .4, .5); umum.kartu("Meriam udara", "Udara bertekanan mendorong bola. Momentum bola berpindah ke kotak yang ditabraknya.", 6); };
  const ledakKotak = () => { ledakan([KT[0], KT[1] - .1, .35], 1, { puing: [.30, .17, .08] }); umum.kartu("Simulasi ledakan", "Gelombang kejut adalah udara yang termampatkan lalu menjalar ke segala arah. Ini hologram, jadi aman.", 7); };
  const luncur = () => { rok = { t: 0, x: RK[0], y: RK[1], z: .42, vx: ac(.35) - .3, vy: ac(.4) + .35, vz: 0, r: 0 }; goyang(.5, [RK[0], RK[1], 1]); gelombang([RK[0], RK[1], .5], .5, 1.4); cipratan([RK[0], RK[1], .06], 2.2); bunyi.derau(5200, 900, 1.2, .5); bunyi.nada(170, .9, .2, 0, "triangle", 620); umum.kartu("Roket air", "Air didorong ke bawah, roket terdorong ke atas. Itulah hukum ketiga Newton: aksi dan reaksi.", 7); };
  const lempar = b => { bangun(b); b.dorong = 1; const P = X.P, r = D.ring.map(r => [hypot(r[0] - P.x, r[1] - P.y), r]).sort((a, b) => a[0] - b[0])[0]; let a = atan2(r[1][0] - P.x, r[1][1] - P.y) - P0.h; a = abs(atan2(sin(a), cos(a))); if (r[0] > 1.6 && r[0] < 9.5 && a < 1.1) { b.x = P.x + sin(P0.h) * .3; b.y = P.y + cos(P0.h) * .3; b.z = 1.78; const dx = r[1][0] - b.x, dy = r[1][1] - b.y, d = hypot(dx, dy), th = max(1.12, atan2(r[1][2] - b.z, d) + .5), v = sqrt(9.8 * d * d / (2 * cos(th) ** 2 * (d * Math.tan(th) - r[1][2] + b.z))) * ac(.996, 1.006); b.vx = dx / d * v * cos(th); b.vy = dy / d * v * cos(th); b.vz = v * sin(th); b.wx = -dy; b.wy = dx; b.wz = 0; bunyi.derau(900, 400, .15, .1); } else { const v = ac(6.5, 8); b.vx = sin(P0.h) * v; b.vy = cos(P0.h) * v; b.vz = ac(2.4, 3.8); b.wx = -cos(P0.h) * 20; b.wy = sin(P0.h) * 20; goyang(.16); bunyi.nada(130, .12, .25, 0, "triangle", 60); sebar(6, () => lahir("asap", [b.x, b.y, .05], [ac(.5), ac(.5), .3], .7, .06, { b: .4, k: 2, c: [.66, .6, .52], a: .25 })); } };
  const dekatRing = () => { const P = X.P, r = D.ring.map(r => [hypot(r[0] - P.x, r[1] - P.y), r]).sort((a, b) => a[0] - b[0])[0]; let a = atan2(r[1][0] - P.x, r[1][1] - P.y) - P0.h; return r[0] > 1.6 && r[0] < 9.5 && abs(atan2(sin(a), cos(a))) < 1.1; };
  const calon = (t, S) => {
    const P = X.P, dk = (a, b, r) => [jepit(P.x, a - r, a + r), jepit(P.y, b - r, b + r)];
    if (P.z < 1 && P.y > 16 && P.y < 34) {
      if (S.mr) { if (letus < 0) t("gunung", [...dk(...GA, .8), 1.1], 1.3, "Letuskan gunung api", letuskan, -.1); } else t("lihat", [...dk(...GA, .8), 1.1], 1.3, "Lihat gunung api dengan LUMORA", S.pakai, -.1);
      t("unggun", [...dk(...AU, .5), .8], 1.2, "Besarkan api unggun", () => { apiB = min(2.2, apiB + .9); bunyi.derau(1200, 300, .8, .25); sebar(40, () => lahir("bara", [AU[0] + ac(.2), AU[1] + ac(.2), .5], [ac(.8), ac(.8), ac(1.5, 4)], ac(1, 2.2), .007, { g: -.4, k: .9, c: [1, .5, .15], n: ac(3, 7) })); umum.kartu("Segitiga api", "Api butuh panas, bahan bakar, dan oksigen. Hilangkan salah satunya dan api padam.", 6); });
      const j = hypot(P.x - KT[0], P.y - KT[1]); if (P.y < KT[1]) t("meriam", [...dk(MR[0], MR[1], .4), 1], 1.25, "Tembakkan meriam udara", tembak, -.05); if (j < 3.6) { if (runtuh() && !bd.some(b => !b.j && !b.tidur)) t("susun", [P.x + sin(P0.h), P.y + cos(P0.h), .8], 1.6, "Susun ulang kotak", susunUlang, -.1); else if (S.mr && !runtuh()) t("ledak", [...dk(KT[0], KT[1], 1), 1], 2.4, "Simulasi ledakan", ledakKotak); }
      if (!rok) t("roket", [...dk(...RK, .3), 1], 1.3, "Luncurkan roket air", luncur);
      let b = null, d = 1.1; for (const q of BL) { const l = hypot(q.x - P.x, q.y - P.y); if (l < d && q.z < 1.6) { d = l; b = q; } } if (b) t("bola", [b.x, b.y, max(.3, b.z)], 1.15, dekatRing() ? "Lempar bola ke ring" : "Tendang bola", () => lempar(b), -.25);
    }
    if (P.z < 1 && P.y < 13) t("bunsen", [BU[0], BU[1], 1.1], 1.25, "Uji nyala: " + UJI[(uji + 1) % 5][0], () => { uji = (uji + 1) % 5; ujiT = waktu; const p = [BU[0], BU[1], BU[2] + .22], c = UJI[uji][1]; sebar(26, () => lahir("bara", p, [ac(.35), ac(.35), ac(.4, 1.3)], ac(.4, .9), .003, { g: 1.2, k: 1, c, n: ac(1.5, 4) })); kilauan(p, 5, c, .1); bunyi.derau(2600, 900, .35, .22); umum.kartu("Uji nyala: " + UJI[uji][0], UJI[uji][2], 6); }, -.15);
    if (P.z > 2.6) t("kembang", [jepit(P.x, 6, 12), 38.2, LM.ZA + 1.2], 1.8, "Nyalakan kembang api", () => { S.tengok(); kembangApi(ponsel ? 6 : 10, 10, 22); umum.kartu("Kembang api", "Warnanya berasal dari logam: stronsium merah, tembaga biru kehijauan, dan natrium kuning.", 7); });
  };

  /* ---------- putaran ---------- */
  let apiB = 1, tApi = 0, tAsap = 0, tKolam = 0, tDebu = 0, fase0 = 0, sisa = 0, tDerak = 0, nyalaG = 0;
  const maju = (dt, ctx) => {
    waktu += dt; X = ctx; P0.h = ctx.P.h; P0.v = ctx.P.v; for (let i = antre.length; i--;) if (antre[i][0] <= waktu) antre.splice(i, 1)[0][1]();
    const P = X.P, L = X.luar, dekatL = P.z < 1 && P.x > -9 && P.y > 9 || X.mata[2] > 4; basah = max(0, basah - dt * .22); for (const k of [kejut, lampu]) for (let i = k.length; i--;) if ((k[i].t += dt * (k === kejut ? 1.25 : 1 / k[i].h)) > 1) k.splice(i, 1);
    // jejak kaki: debu di halaman, cipratan di genangan
    if (floor(fase0 / PI) != floor(P.fase / PI) && P.v > .5 && L) { const lr = P.v > 3, z = P.z + .03, h = P0.h; sebar(lr ? 5 : 1.4, () => lahir("asap", [P.x - sin(h) * .15 + ac(.07), P.y - cos(h) * .15 + ac(.07), z], [-sin(h) * ac(.2, .8) + ac(.2), -cos(h) * ac(.2, .8) + ac(.2), ac(.1, .4)], ac(.5, 1), .045, { b: .28, k: 2, c: [.70, .64, .55], a: lr ? .26 : .13 })); } fase0 = P.fase;
    if (dekatL) {
      // api unggun
      const ja = hypot(X.mata[0] - AU[0], X.mata[1] - AU[1]); apiB += (1 - apiB) * dt * .22;
      if (ja < 40) { tApi += dt * apiB; while (tApi > .055) { tApi -= .055; if (Math.random() < .5) lahir("bara", [AU[0] + ac(.2), AU[1] + ac(.2), .3 + ac(0, .5)], [ac(.35), ac(.35), ac(.7, 2.2)], ac(.8, 2.1), ac(.003, .007), { g: -.5, k: .7, c: [1, ac(.35, .6), .12], n: ac(2, 6), rs: 0 }); if (Math.random() < .55) lahir("api", [AU[0] + ac(.16), AU[1] + ac(.16), .28], [ac(.12), ac(.12), ac(.9, 1.7) * apiB ** .5], ac(.45, .85), ac(.13, .22) * apiB ** .4, { b: -.12, k: .4, g: -.8, c: [.12, .11, .10], a: .55, n: 1.25 }); } tAsap += dt; if (tAsap > .17) { tAsap = 0; lahir("asap", [AU[0] + ac(.12), AU[1] + ac(.12), 1.25 + .3 * apiB], [ac(.12) + .12, ac(.12), ac(.7, 1.1)], ac(2.6, 4), .16, { b: .24, k: .3, c: [.42, .41, .40], a: .20 }); } if ((tDerak -= dt) < 0 && ja < 12) { tDerak = ac(.05, .5); const k = .07 * (1 - ja / 12); bunyi.derau(ac(1500, 4200), 700, .03, k); } }
      // gunung api
      if (letus >= 0) { const t0 = letus; letus += dt; const c = [GA[0], GA[1], 1.32], T = letus; if (T < 1.3) { gemuruh = max(gemuruh, (.25 + .33 * T) * max(0, 1 - jauh(c) / 26)); sebar(dt * 26, () => lahir("asap", V.add(c, [ac(.1), ac(.1), 0]), [ac(.3), ac(.3), ac(1, 2)], ac(1.2, 2), .1, { b: .3, c: [.3, .28, .27], a: .4 })); }
        if (t0 < 1.3 && T >= 1.3) { ledakan(V.add(c, [0, 0, .25]), .95); ledakFisika(c, 3, 9); }
        if (T > 1.3 && T < 5.2) { const k = min(1, (5.2 - T) / 1.6); gemuruh = max(gemuruh, .34 * k * max(0, 1 - jauh(c) / 26)); sebar(dt * 130 * k, () => { const a = ac(PI), v = ac(.3, 2); lahir("bara", c, [cos(a) * v, sin(a) * v, ac(4, 7.6) * k ** .4], ac(1.1, 2.1), ac(.010, .022), { g: 8.5, c: [1, ac(.26, .48), .06], n: ac(3, 7), m: .2, p: .06 }); }); sebar(dt * 26 * k, () => lahir("api", V.add(c, [ac(.06), ac(.06), .05]), [ac(.4), ac(.4), ac(2, 4.6)], ac(.6, 1.2), .15, { b: .4, k: 1, c: [.12, .11, .10], a: .85, n: 1.3 })); sebar(dt * 15, () => lahir("asap", V.add(c, [ac(.15), ac(.15), 1.4]), [ac(.4) + .3, ac(.4), ac(1.4, 2.4)], ac(2.6, 4.4), .32, { b: .55, k: .4, c: [.17, .16, .155], a: .5 })); if (Math.random() < dt * 5) bunyi.derau(300, 80, .5, .22 * k); }
        if (T > 9) letus = -1; }
      nyalaG += ((X.mr ? letus > 0 && letus < 7 ? 1 : .22 : 0) - nyalaG) * min(1, dt * 1.6); mGn.pudar = nyalaG; if (nyalaG > .1 && letus < 0) sebar(dt * 5, () => lahir("asap", [GA[0] + ac(.08), GA[1] + ac(.08), 1.32], [ac(.08) + .06, ac(.08), ac(.35, .6)], ac(1.8, 3), .08, { b: .17, c: [.62, .60, .58], a: .24 * X.mr }));
      // roket air
      if (rok) { const r = rok; r.t += dt; if (r.t < 40) { if (r.darat === undefined) { const n = r.t < .75; r.vz += (n ? 24 : -9.8) * dt; if (!n) r.vz *= exp(-dt * .12); r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.r = r.vz > 0 ? min(.12, r.t * .1) : r.r + (2.6 - r.r) * min(1, dt * 1.4);
          if (n) sebar(dt * 420, () => { const a = ac(PI), v = ac(0, .9); lahir("air", [r.x, r.y, r.z], [cos(a) * v, sin(a) * v, r.vz * .4 - ac(3, 7)], 1.8, ac(.014, .036), { g: 9.8, m: -1, z0: .01, a: 1, pecah: 1 }); }); if (n) sebar(dt * 40, () => lahir("asap", [r.x, r.y, max(.2, r.z - .2)], [ac(.9), ac(.9), -ac(.5, 2)], ac(.6, 1.2), .12, { b: .7, k: 1.5, c: [.92, .97, 1], a: .5 })); if (r.t < .5) basah = min(1, basah + dt * 1.6 * max(0, 1 - hypot(X.mata[0] - RK[0], X.mata[1] - RK[1]) / 5));
          if (r.z < .08) { r.z = .08; r.darat = r.t; r.r = PI / 2; goyang(.3, [r.x, r.y, 0]); cipratan([r.x, r.y, .01], .8); bunyi.nada(160, .2, .2, 0, "triangle", 70); } } else if (r.t - r.darat > 2.4) { kilauan([r.x, r.y, .2], 10); rok = null; kilauan([RK[0], RK[1], .7], 14); } } }
      // fisika
      sisa = min(.05, sisa + dt); while (sisa >= 1 / 120) { sisa -= 1 / 120; if (bd.some(b => !b.tidur)) langkahFisika(1 / 120); else break; }
      for (const b of bd) if (b.tidur && b !== pel && P.z < 1) { const r = (b.j ? b.r : H * 1.05) + .23; if (b.z < 1.4 && (b.x - P.x) ** 2 + (b.y - P.y) ** 2 < r * r && P.v > .2) bangun(b); if (b.j && b.tidur) for (const o of X.orang) if (o.v > .1 && (b.x - o.x) ** 2 + (b.y - o.y) ** 2 < r * r) bangun(b); }
      if (P.z < 1) for (const b of bd) if (!b.j && b.z < 1.4) { const dx = P.x - b.x, dy = P.y - b.y, l = hypot(dx, dy) || .01, o = .21 + H - l; if (o > 0) { P.x += dx / l * o * .45; P.y += dy / l * o * .45; } }
    }
    // pancuran di kolam taman
    if (P.x < -3 && P.z < 1 || X.mata[2] > 4) { const K = D.kolam; tKolam += dt; while (tKolam > (ponsel ? .035 : .014)) { tKolam -= ponsel ? .035 : .014; const i = Math.random() * 6 | 0, a = i / 6 * TAU + .35, r = K.r(a) * .93, x = K.x + cos(a) * r * 1.12, y = K.y + sin(a) * r, v = 1.05 + ac(.05); lahir("air", [x, y, .10], [-cos(a) * v * 1.12 + ac(.05), -sin(a) * v + ac(.05), 4.1 + ac(.12)], 1.4, ac(.014, .03), { g: 9.8, m: -1, z0: -.13, a: 1, pecah: 1 }); if (Math.random() < .10) lahir("asap", [x - cos(a) * .5, y - sin(a) * .5, .55], [-cos(a) * .5, -sin(a) * .5, -.2], .9, .07, { b: .2, c: [.95, .98, 1], a: .16 }); if (Math.random() < .05) lahir("ciprat", [x - cos(a) * .85, y - sin(a) * .77, -.06], [0, 0, .5], .35, .08, { b: .35, a: .6 }); } }
    // debu yang berkilau di ruang bercahaya
    if (!X.tenang && (tDebu += dt) > .09 && X.siang > .4 && X.malam < .3) { tDebu = 0; const e = X.mata, h = X.arah; lahir("debuC", [e[0] + sin(h) * ac(1, 5) + ac(2), e[1] + cos(h) * ac(1, 5) + ac(2), P.z + ac(.4, 2.4)], [ac(.06), ac(.06), ac(.04)], ac(2.5, 5), ac(.004, .009), { c: L ? [.9, .8, .55] : [1, .9, .7], a: .5 * X.siang }); }
    majuPartikel(dt);
  };
  const gambar = st => {
    const e = X.mata, P = X.P, li = [];
    for (let i = 0; i < 15; i++) tulang(mKt, i, bd[i]); [...BL, pel].forEach((b, i) => tulang(mBl, i, b));
    { const r = rok || { x: RK[0], y: RK[1], z: .42, r: 0 }, m = M.kali(M.T(r.x, r.y, r.z), M.Y(r.r)); mRk.b.set(m, 0); }
    if (st.tampak(1)) {
      for (const b of bd) if (b.z < 1.2 && b.z > 0) fx([b.x, b.y, .014], 0, [b.r * 1.5, b.r * 1.5, 0], 5, O3, .42 * (1 - b.z / 1.2), [.1]);
      const ja = hypot(e[0] - AU[0], e[1] - AU[1], e[2] - .8); if (ja < 45) { const k = apiB ** .5; for (let i = 0; i < 4; i++) { const a = i * 2.4; fx([AU[0] + cos(a) * .15, AU[1] + sin(a) * .15, .14], (.36 - i * .03) * k, [(1.35 - i * .2) * k, .10 * sin(waktu * .7 + i), .06], 15, [1, 1, 1], .82, [i * .37 + .1, 0, 1]); } fx([AU[0], AU[1], .7], 1.6 * k, O3, 1, [1, .42, .10], .34 + .05 * der(waktu * 9, 2)); panas.push([[AU[0], AU[1], 1.35], .8 * k, 1.1]); li.push([[AU[0], AU[1], .95], [1, .43, .12], (2.7 + .7 * der(waktu * 11, 1) + .5 * der(waktu * 5, 3)) * k, ja]); }
      if (nyalaG > .15 && X.mr) { const k = nyalaG; fx([GA[0], GA[1], 1.4], .9, O3, 1, [1, .34, .07], .55 * k); panas.push([[GA[0], GA[1], 1.9], .9, k * 1.2]); li.push([[GA[0], GA[1], 2], [1, .35, .08], 5 * k * k, hypot(e[0] - GA[0], e[1] - GA[1])]); }
    }
    if (st.tampak(1) && hypot(e[0] - D.kolam.x, e[1] - D.kolam.y) < 26) { const K = D.kolam; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .35, r = K.r(a) * .93, q = t => [K.x + cos(a) * (r - 1.05 * t) * 1.12, K.y + sin(a) * (r - 1.05 * t), .10 + 4.1 * t - 4.9 * t * t]; for (let j = 0; j < 9; j++) { const t0 = j * .099, u = j / 9; fx(q(t0), .011 + .006 * u, q(t0 + .099), 0, [.80, .92, 1], .85 - .55 * u, [6, 9, 0, 0]); } } }
    if (st.tampak(kim)) { const p = [BU[0], BU[1], BU[2] + .165], c = UJI[uji][1], j = hypot(e[0] - p[0], e[1] - p[1]), b = 1 + .5 * exp(-(waktu - ujiT) * 2); if (j < 14) { fx(p, .045 * b, [.20 * b, 0, 0], 15, c, 1, [.3, 1, 2.2]); fx([p[0], p[1], p[2] + .07], .20, O3, 1, c, .30 * b); panas.push([[p[0], p[1], p[2] + .2], .10, .5]); li.push([[p[0], p[1], p[2] + .16], c, .32 * b, j]); } }
    // kilau: Matahari hologram dan tepi kacamata
    if (X.mr && st.tampak(0) && D.planet[0]) { const q = D.planet[0].pos; if (st.R > hypot(q[0] - e[0], q[1] - e[1]) * .3) { fx(q, .62 + .03 * sin(waktu * 1.7), [waktu * .05, 0, 0], 13, [1, .62, .25], .55); if (Math.random() < .25 && !X.tenang) { const d = arah(); lahir("bara", V.add(q, V.mul(d, .17)), V.add(V.mul(d, .16), V.mul(V.cross(d, [0, 0, 1]), .12)), ac(.6, 1.3), .003, { c: [1, .55, .15], n: 2, k: .6 }); } } }
    for (const l of lampu) li.push([l.p, l.c, l.k * (1 - l.t) ** 2, jauh(l.p) * .4]);
    li.sort((a, b) => a[3] - b[3]).slice(0, 2).forEach(l => { if (l[3] < 24) st.lampu(l[0], l[1], l[2]); }); gambarPartikel(e);
  };
  return { maju, gambar, kamera, pasca, calon, goyang, gelombang, ledakan, cipratan, kilauan, mekar, benar, kembangApi, letuskan, tembak, luncur, ledakKotak, susunUlang, bd, BL, pk, KT, GA, AU, RK, MR, BU,
    pasang(o) { umum = ponsel ? { ...o, kartu: (...a) => nanti(2.8, () => o.kartu(...a)) } : o; }, get guncang() { return guncang; }, setGuncang(v) { guncang = v; try { localStorage.setItem(KUNCI, v); } catch (e) {} if (v) goyang(.55 * v); }, get trauma() { return trauma; } };
};
})();
