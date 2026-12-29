/* LUMORA game, bagian 2: kerangka zona, ruang kelas Fisika, dan tiga hologramnya. Tata letak kelas mengikuti 3d/kelas.py dan 3d/holo.py. */
"use strict";
(() => {
const { sin, cos, tan, asin, sqrt, abs, min, max, PI, hypot } = Math, { V, M, Bentuk, acak, halus, campur, jepit } = LM, TAU = 2 * PI;
const W = 4.3, D0 = -2.2, D1 = 13.2, HT = 3.45;
const C = { putih: [.74, .77, .80], kursi: [.60, .64, .68], abu: [.20, .235, .27], gelap: [.035, .05, .065], biru: [.045, .085, .125], dinding: [.46, .51, .56], plafon: [.27, .30, .34], logam: [.55, .58, .62], led: [.34, .70, 1], oranye: [1, .33, .07] };
LM.ES = [.35, .78, 1]; LM.ORANYE = [1, .5, .16];
const MEJA = [[-2.94, .5], [-1.42, .5], [1.42, .5], [2.94, .5], [-2.35, 3], [2.35, 3], [0, 6.2], [-3, 5.3], [3, 5.3], [-3, 7.3], [3, 7.3], [-2.94, 9.3], [-1.42, 9.3], [1.42, 9.3], [2.94, 9.3]];
const STASIUN = { surya: [0, 6.2, 1.64], cermin: [-2.35, 3, 1.06], air: [2.35, 3, 1.13] }, FOKUS = .35, CX = -2.98, INDEKS = 1.33;
const PLANET = [
  { n: "Merkurius", r: .042, R: .47, T: .241, f0: .6, x: "Planet terdekat dengan Matahari. Satu tahunnya hanya 88 hari Bumi." },
  { n: "Venus", r: .074, R: .72, T: .615, f0: 2.5, x: "Planet terpanas, sekitar 465 °C. Udaranya yang tebal memerangkap panas." },
  { n: "Bumi", r: .086, R: 1, T: 1, f0: 5.35, x: "Rumah kita. Sekitar 71 persen permukaannya tertutup laut." },
  { n: "Mars", r: .064, R: 1.3, T: 1.881, f0: 3.55, x: "Punya Olympus Mons, gunung api setinggi kira-kira 22 km." },
  { n: "Jupiter", r: .2, R: 1.75, T: 11.86, f0: .42, x: "Planet terbesar. Badai Bintik Merah Besarnya lebih lebar daripada Bumi." },
  { n: "Saturnus", r: .15, R: 2.3, T: 29.45, f0: 2.62, x: "Cincinnya sebagian besar berupa bongkahan dan butiran es." },
  { n: "Matahari", r: .235, R: 0, T: 1, f0: 0, x: "Sebuah bintang. Massanya sekitar 99,8 persen dari seluruh massa tata surya." }];
LM.PLANET = PLANET; LM.STASIUN = STASIUN; LM.C = C;

LM.Dunia = function (R, ponsel) {
  const D = { mesh: [], kotak: [], bulat: [], kursi: [], zona: [], pintu: [], langit: [] }, rn = acak(5);
  /* Zona: kotak pantulan lo..hi, volume oklusi vo + vs beresolusi n, sisi jendela J = [normal xy, jarak, kuat], luar 0 (dalam), .5 (selasar), 1 (terbuka).
     isi() menumpuk penghalang ke volume, selesai() memburamkan dan mengunggahnya. */
  D.bikinZona = o => {
    const z = Object.assign({ i: D.zona.length, redup: [.30, .36, .47], J: [0, 0, 0, 0], Jr: [0, 0], luar: 0, kabut: .013, sel: .125 }, o), [x0, y0, z0] = z.lo, [x1, y1, z1] = z.hi;
    z.vo = z.vo || [x0 - .2, y0 - .2, z0 - .1]; z.vs = z.vs || [x1 - x0 + .4, y1 - y0 + .4, z1 - z0 + .55]; const n = z.n = z.n || [Math.ceil(z.vs[0] / z.sel), Math.ceil(z.vs[1] / z.sel), Math.ceil(z.vs[2] / z.sel)], [X, Yv, Z] = n, s = z.vs.map((q, i) => q / n[i]), a = new Float32Array(X * Yv * Z), h = o.hangat ? new Float32Array(a.length) : null, id = (x, y, z) => x + X * (y + Yv * z);
    const f = (i, s, o, p, r) => jepit((min(r, o + (i + 1) * s) - max(p, o + i * s)) / s, 0, 1), batas = (p, i) => jepit(Math.floor((p - z.vo[i]) / s[i]), 0, n[i] - 1);
    z.isi = (x0, y0, z0, x1, y1, z1, q = 1) => { if (x1 < z.vo[0] || y1 < z.vo[1] || z1 < z.vo[2] || x0 > z.vo[0] + z.vs[0] || y0 > z.vo[1] + z.vs[1] || z0 > z.vo[2] + z.vs[2]) return; for (let k = batas(z0, 2), k1 = batas(z1, 2); k <= k1; k++) for (let y = batas(y0, 1), y9 = batas(y1, 1); y <= y9; y++) for (let x = batas(x0, 0), x9 = batas(x1, 0); x <= x9; x++) { const w = f(x, s[0], z.vo[0], x0, x1) * f(y, s[1], z.vo[1], y0, y1) * f(k, s[2], z.vo[2], z0, z1); if (w) { const i = id(x, y, k); a[i] = max(a[i], min(1, w * q)); } } };
    const kabur = (s, r) => { const t = new Float32Array(s.length); for (const [n, st, m, d1, k, d2] of [[X, 1, Yv, X, Z, X * Yv], [Yv, X, X, 1, Z, X * Yv], [Z, X * Yv, X, 1, Yv, X]]) { const w = 1 / (2 * r + 1); for (let p = 0; p < m; p++) for (let q = 0; q < k; q++) { const b = p * d1 + q * d2, e = b + (n - 1) * st; let c = s[b] * (r + 1); for (let i = 1; i <= r; i++) c += s[b + min(i, n - 1) * st]; for (let i = 0; i < n; i++) { const j = b + i * st; t[j] = c * w; c += s[min(e, j + (r + 1) * st)] - s[max(b, j - r * st)]; } } s.set(t); } };
    z.selesai = () => { if (h) { o.hangat(h, id, X, Yv, s); kabur(h, 4); kabur(h, 5); } kabur(a, 1); kabur(a, 1); const d = new Uint8Array(a.length * 2); for (let i = 0; i < a.length; i++) { d[i * 2] = jepit(a[i], 0, 1) * 255; if (h) d[i * 2 + 1] = jepit(h[i], 0, 1) * 255; } z.tV = R.voxel(X, Yv, Z, d); };
    D.zona.push(z); return z;
  };
  const ZF = D.bikinZona({ id: "fisika", nama: "Kelas Fisika", lo: [-W, D0, 0], hi: [W, D1, HT], vo: [-4.5, -2.4, -.1], vs: [9, 15.8, 4], n: [72, 126, 32], J: [-1, 0, W, 1], Jr: [-1, 11], papan: 1,
    hangat: (h, id, X, Yv, [sx, sy]) => { for (let y = 0; y < Yv; y++) for (let x = 0; x < X; x++) { const wx = -4.5 + (x + .5) * sx, wy = -2.4 + (y + .5) * sy, t = (wx + W) / .86, z = t * .46, w = wy - t * .27; if (t > 0 && z > .88 && z < 2.7 && w > -1 && w < 11 && abs(((w + 1) % 3) - 1.5) < 1.29) for (let k = 0; k < 2; k++) h[id(x, y, k)] = 3.2; } } });
  D.tambah = (b, i, o) => { const x = Object.assign(R.mesh(b, i), o); D.mesh.push(x); return x; };
  const m = (b, i, o) => D.tambah(b, i, { zona: 0, isi: 1, ...o });
  const mat = (c, g = .2, o) => ({ c: C[c] || c, g, ...o });
  /* ---- cangkang ruang ---- */
  const b = new Bentuk(), L = D1 - D0, Y = (D0 + D1) / 2;
  b.kotak(0, Y, -.05, 2 * W, L, .1, mat([1, 1, 1], .82, { m: 2 })); b.kotak(0, Y, HT + .37, 2 * W, L, .1, mat("plafon", 0, { m: 3 }));
  const din = mat("dinding", 0, { m: 3 }), bir = mat("biru", .12, { m: 3 });
  b.kotak(-1.085, D1 + .05, 1.95, 6.43, .1, 3.9, din).kotak(3.935, D1 + .05, 1.95, .73, .1, 3.9, din).kotak(2.85, D1 + .05, 3.13, 1.44, .1, 1.54, din).kotak(0, D0 - .05, 1.95, 2 * W, .1, 3.9, bir).kotak(W + .05, Y, 1.95, .1, L, 3.9, din);
  for (const s of [-1, 1]) { b.kotak(s * (W - .75), Y, HT - .05, 1.5, L, .16, mat("putih", 0, { m: 3 })); for (let k = 0; k < 5; k++) b.kotak(s * (W - .8), 1.2 + k * 2.6, HT - .135, .5, .16, .02, mat("gelap")); }
  for (let k = 0; k < 6; k++) b.kotak(0, .4 + k * 2.4, HT + .16, 2 * W - 3, .22, .3, mat("abu", 0));
  for (const x of [-1.9, 1.9]) b.kotak(x > 0 ? 2.35 : -2.35, Y, HT - .15, .06, L, .05, mat("gelap"));
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const y = -.4 + k * 2.4; b.kotak(s * 1.78, y, HT - .42, .05, 1.8, .035, mat("led", 0, { m: 16, e: 7 })).kotak(s * 1.78, y, HT - .385, .075, 1.9, .035, mat("putih")).kotak(s * 1.78, y + .9, HT - .02, .012, .012, .74, mat("gelap")); }
  for (let k = 0; k < 6; k++) { const y = .62 + k * 2.4; for (const s of [-1, 1]) { b.kotak(s * .88, y, HT - .42, 1.4, .045, .035, mat("led", 0, { m: 16, e: 7 })); b.tabung([[s * 2.35, y + .5, HT - .22, .055], [s * 2.3, y + .42, HT - .38, .06]], mat("putih", .3, { nu: 10, nv: 2, cap: .2 })); } b.kotak(0, y, HT - .39, 3.6, .06, .03, mat("putih")); }
  b.kotak(0, 4.2, HT - .3, .52, .42, .18, mat("putih", .4, { r: .04 })).kotak(0, 4.2, HT, .05, .05, .6, mat("gelap")).ell([.15, 3.98, HT - .3], [.05, .03, .05], mat("oranye", 0, { m: 4, e: 3 }));
  // dinding jendela kiri
  b.kotak(-W - .06, Y, .4, .14, L, .8, bir).kotak(-W - .06, Y, 3.3, .14, L, 1.2, bir).kotak(-W + .12, Y, .82, .4, L, .05, mat("putih", .4, { r: .012 })).kotak(-W - .06, -1.6, 1.8, .14, 1.2, 2, bir).kotak(-W - .06, 12.1, 1.8, .14, 2.2, 2, bir);
  for (let k = 0; k < 5; k++) { const y = -1 + k * 3; b.kotak(-W, y, HT / 2, .26, .42, HT, mat("biru", .15, { r: .012 })); if (k < 4) { for (let j = 1; j < 6; j++) b.kotak(-W - .02, y + j * .5, 1.78, .045, .035, 1.95, mat("gelap", .3)); for (const z of [1.35, 1.85, 2.35]) b.kotak(-W - .02, y + 1.5, z, .04, 2.9, .035, mat("gelap", .3)); } }
  b.kotak(-W + .1, Y, 2.86, .03, 12.2, .03, mat("logam", .6));
  // dinding depan
  b.kotak(-.15, D1 - .05, 1.72, 3.92, .1, 1.74, mat("biru", .4, { r: .045 })); b.segi([-2.025, D1 - .104, 2.47], [3.75, 0, 0], [0, 0, -1.5], { c: [0, 0, 0], g: .55, m: 5, e: .92, uv: [0, 0, 1400 / 2048, 560 / 1024], balik: true });
  for (let k = 0; k < 30; k++) b.kotak(-W + .2 + k * .062, D1 - .03, HT / 2, .03, .07, HT, mat("abu", .15));
  for (const s of [-1, 1]) b.kotak(2.85 + s * .75, D1 + .05, 1.19, .06, .16, 2.38, mat("abu", .3)); b.kotak(2.85, D1 + .05, 2.39, 1.56, .16, .06, mat("abu", .3));
  b.kotak(-1.1, D1 - .02, .06, 6.4, .05, .12, mat("abu", .3)); D.pintu.push({ x: 2.85, y: D1 + .05, a: 0, k: 0 });
  // dinding kanan
  const lay = (x, y, z, w, h, u) => b.segi([x, y + w / 2, z + h / 2], [0, -w, 0], [0, 0, -h], { c: [0, 0, 0], g: .55, m: 5, e: 1.15, uv: u });
  b.kotak(W - .03, 5.4, 1.75, .06, 9.6, 2.5, bir); b.kotak(W - .09, 3.7, 1.85, .06, 2.5, 1.9, mat("gelap", .5, { r: .02 })); lay(W - .125, 3.7, 1.85, 2.4, 1.8, [1400 / 2048, 0, 1, 486 / 1024]);
  b.kotak(W - .08, 7.9, 2, .05, 1.3, .87, mat("gelap", .5, { r: .02 })); lay(W - .108, 7.9, 2, 1.25, .82, [0, 562 / 1024, 498 / 2048, 888 / 1024]);
  b.kotak(W - .06, 10.6, 1.3, .1, .3, .42, mat("putih", .4, { r: .03 })); for (const z of [1.4, 1.3, 1.2]) b.kotak(W - .115, 10.6, z, .02, .16, .05, mat(z == 1.3 ? "oranye" : "abu", .3, z == 1.3 ? { m: 4, e: 1.6 } : { r: .008 }));
  b.kotak(W - .3, 5.4, .4, .55, 9.4, .06, mat("putih", .4, { r: .015 })).kotak(W - .3, 5.4, .2, .5, 9.3, .36, mat("abu", .2)); for (let k = 0; k < 9; k++) b.kotak(W - .555, 1.25 + k * 1.03, .2, .012, .98, .3, mat([.27, .31, .35], .3));
  const bk = ["#d9834a", "#4d8fa6", "#e8e2d4", "#2f4a63", "#c9a55b", "#7fb7c9"].map(LM.warna);
  for (const y0 of [1.1, 6.4, 9.2]) for (let k = 0, y = y0; k < 11; k++) { const t = .03 + rn() * .03, h = .2 + rn() * .1; b.kotak(W - .26, y, .43 + h / 2, .18, t - .004, h, mat(bk[rn() * 6 | 0], .15, { r: .004 })); y += t; }
  // tanaman di pojok
  for (const [x, y] of [[3.85, 12.7], [-3.7, -1.75], [3.8, -1.75]]) { b.tabung([[x, y, 0, .13], [x, y, .36, .18]], mat("putih", .4, { cap: .06, nu: 18 })); for (let k = 0; k < 17; k++) { const a = k * 2.4, l = .32 + rn() * .3, h = .55 + rn() * .5; b.tabung([[x, y, .3, .008, .006], [x + cos(a) * l * .35, y + sin(a) * l * .35, .3 + h * .65, .055, .008], [x + cos(a) * l * .8, y + sin(a) * l * .8, .3 + h * .95, .06, .008], [x + cos(a) * l * 1.1, y + sin(a) * l * 1.1, .3 + h * .8, .006, .004]], { c: (u, v) => [.05 + .05 * v, .17 + .13 * v, .07 + .03 * v], g: .35, nu: 7, nv: 8, acu: [cos(a + 1.57), sin(a + 1.57), .01] }); } }
  // penanda LUMORA di tiga meja percobaan
  for (const k in STASIUN) { const [x, y] = STASIUN[k]; b.tabung([[x, y, .752, .1], [x, y, .772, .1]], mat("putih", .6, { cap: .15, nu: 28, nv: 3, tumpul: .06 })); b.tabung([[x, y, .772, .066], [x, y, .782, .066]], mat("oranye", 0, { m: 4, e: 1.5, cap: 0, nu: 24, nv: 1 })); b.tabung([[x, y, .775, .058], [x, y, .786, .056]], mat("putih", .6, { cap: .3, nu: 24, nv: 2, tumpul: .04 })); }
  m(b, 0, { diam: 1, isi: 0 });

  /* ---- meja, kursi, tablet, kios ---- */
  const mj = new Bentuk(); mj.kotak(0, 0, .735, 1.5, .58, .032, mat([1, 1, 1], .5, { m: 1, r: .012 })).kotak(0, .02, .685, 1.36, .42, .065, mat("gelap", .3, { r: .012 }));
  for (const s of [-1, 1]) mj.kotak(s * .62, 0, .36, .07, .11, .64, mat("putih", .4, { r: .016 })).kotak(s * .62, 0, .03, .075, .56, .05, mat("putih", .4, { r: .018 }));
  D.geoMeja = mj; const mm = m(mj, MEJA.length, { statis: true, diam: 1 }); MEJA.forEach(([x, y], i) => { mm.inst.set([x, y, 0, 0, 1, i, 1, 0], i * 8); D.kotak.push([x - .75, y - .29, x + .75, y + .29, 0, .76]); }); mm.k = MEJA.length;
  const kr = new Bentuk(); kr.q = .75; const prof = t => t < .45 ? [.19 - .38 * t / .45, .40] : [-.19 - .09 * (t - .45) / .55, .40 + .42 * Math.pow((t - .45) / .55, 1.05)];
  for (const s of [0, 1]) kr.jala(12, 16, (u, v) => { u = 2 * u - 1; const e = min(1, min(v, 1 - v) / .13), w = (.21 + .012 * max(0, v - .45)) * (.72 + .28 * sqrt(max(0, 1 - (1 - e) ** 2))), p = prof(v), lk = v < .45 ? 0 : .05 * (v - .45) / .55, nn = v < .4 ? [0, 1] : v < .5 ? [.7, .7] : [1, .2], q = s * .022 * sqrt(max(0, 1 - u ** 8)); return [u * w, p[0] + lk * u * u - nn[0] * q, p[1] + (v < .45 ? .015 : 0) * u * u - .045 * u ** 6 * (1 - e) * (v > .5) - nn[1] * q]; }, mat("kursi", .3, { balik: !!s }));
  kr.tabung([[0, 0, .08, .025], [0, 0, .39, .022]], mat("logam", .7, { nu: 10, nv: 2 })); kr.ell([0, 0, .375], [.09, .09, .02], mat("gelap", .3, { nu: 12, nv: 6 }));
  for (let k = 0; k < 5; k++) { const a = TAU * k / 5 + .3; kr.tabung([[0, 0, .1, .02, .018], [.25 * cos(a), .25 * sin(a), .07, .014, .012]], mat("gelap", .3, { nu: 8, nv: 2 })); kr.ell([.25 * cos(a), .25 * sin(a), .032], [.03, .03, .032], mat("gelap", .4, { nu: 10, nv: 8 })); }
  D.geoKursi = kr; const sisa = MEJA.filter((_, i) => i < 4 || i > 6), mk = m(kr, sisa.length * 2, { kd: [-W, D0, 0, W, D1, 1] });
  for (const [x, y] of sisa) for (const e of [-.36, .36]) D.kursi.push({ x: x + e, y: y - .5 + rn() * .08 - .04, r: rn() * .3 - .15, x0: x + e, y0: y - .5, vx: 0, vy: 0, vr: 0 });
  mk.k = D.kursi.length;
  const tb = new Bentuk(); tb.kotak(0, 0, .757, .26, .18, .011, mat("gelap", .75, { r: .005 })).segi([-.12, .08, .7631], [.24, 0, 0], [0, -.16, 0], { c: [0, 0, 0], g: .8, m: 5, e: .55, uv: [1160 / 2048, 562 / 1024, 1460 / 2048, 760 / 1024], balik: true });
  const bu = new Bentuk(); bu.kotak(0, 0, .76, .2, .26, .02, mat("#e9efe9" && [.80, .80, .76], .1, { r: .006 })).kotak(0, 0, .7605, .207, .267, .012, mat(bk[1], .3, { r: .004 })).tabung([[.14, -.08, .757, .005], [.15, .07, .757, .005]], mat(bk[0], .4, { nu: 8, nv: 2 }));
  D.geoTablet = tb; D.geoBuku = bu; const mt = m(tb, 40, { statis: true, tanpaBayang: 1 }), mb = m(bu, 40, { statis: true, tanpaBayang: 1 }); mt.k = mb.k = 0; for (const [x, y] of sisa) for (const e of [-.36, .36]) { const g = rn() < .55 ? mt : mb; g.inst.set([x + e, y - .06, 0, rn() * .24 - .12, 1, 0, 1, 0], g.k++ * 8); }
  // kios: kepala segi enam membulat
  const alas = new Bentuk(); D.kios = [-2.62, 2.35].map((x, i) => ({ x, y: 12.05, r: 0, i, t: 0 })); for (const k of D.kios) { alas.tabung([[k.x, k.y, .02, .25], [k.x, k.y, .06, .2]], mat("putih", .4, { nu: 24, cap: .1, tumpul: .1 })).tabung([[k.x, k.y, .05, .05], [k.x, k.y, 1.05, .045]], mat("putih", .4, { nu: 14, nv: 2, cap: 0 })); D.bulat.push([k.x, k.y, .27]); } m(alas, 0, { diam: 1 });
  const kepala = i => { const k = new Bentuk(), rr = a => { const p = 16, x = abs(cos(a)), z = abs(sin(a)); return Math.pow(Math.pow(z / .4, p) + Math.pow((x * .9346 + z * .356) / .325, p), -1 / p); };
    k.jala(48, 14, (u, v) => { const a = u * TAU, t = jepit((v - .1) / .8, 0, 1), th = t * PI, s = v < .1 ? v / .1 * .82 : v > .9 ? (1 - v) / .1 * .82 : .82 + .18 * sin(th), r = rr(a) * s; return [cos(a) * r, -.1 * cos(th), 1.35 + sin(a) * r]; }, mat("putih", .5));
    k.kotak(0, -.095, 1.36, .44, .02, .31, mat("gelap", .8, { r: .009 })).segi([-.21, -.1062, 1.505], [.42, 0, 0], [0, 0, -.29], { c: [0, 0, 0], g: .8, m: 5, e: 1.5, uv: [(520 + i * 320) / 2048, 562 / 1024, (820 + i * 320) / 2048, 769 / 1024], balik: true }); k.tabung([[0, 0, 1.74, .035], [0, 0, 1.8, .03]], mat("gelap", .3, { nu: 12, nv: 2 })).ell([0, 0, 1.835], [.032, .032, .032], mat("oranye", 0, { m: 4, e: 4, nu: 12, nv: 8 })); return m(k, 1, { kd: [-3.1, 11.5, 0, 2.9, 12.6, 2] }); };
  D.kios.forEach((k, i) => k.m = kepala(i));
  // tirai berlipat, dua sisi tiap jendela
  D.tirai = 0; const tr = [1, -1].map(s => { const t = new Bentuk(); t.jala(72, 5, (u, v) => [-4.13 + .035 * sin(u * TAU * 11) + .01 * sin(u * 31 + v * 4), s * u, 2.85 - v * 1.97], { c: [.66, .70, .72], g: 0, m: 13 }); const x = m(t, 4, { statis: true }); for (let k = 0; k < 4; k++) x.inst.set([0, .5 + 3 * k - s * 1.32, 0, 0, 1, 0, 1, 0], k * 8); x.k = 4; x.b = new Float32Array(256); return x; });

  D.kotak.push([-W - .14, D0 - .1, -W + .05, D1 + .1, 0, 9, 1], [-W, D0, -3.95, D1, 0, .85], [3.7, .68, W, 10.12, 0, .45], [W, D0 - .1, W + .1, D1 + .1, 0, 9, 1], [-W, D0 - .1, W, D0, 0, 9, 1], [-W, D1, 2.13, D1 + .1, 0, 9, 1], [3.57, D1, W, D1 + .1, 0, 9, 1], [-W, D1 - .1, 1.9, D1, 0, .5]);
  D.bulat.push([3.85, 12.7, .28], [-3.7, -1.75, .28], [3.8, -1.75, .28]);

  /* ---- volume oklusi: kotak penghalang diburamkan, dipakai sebagai AO, oklusi pantulan, dan pantulan cahaya hangat ---- */
  { const isi = ZF.isi; isi(-5, -3, -1, 5, 14, 0, 1); isi(-5, -3, HT + .05, 5, 14, 5, 1); isi(-5, -3, -1, -W, 14, 5, 1); isi(W, -3, -1, 5, 14, 5, 1); isi(-5, -3, -1, 5, D0, 5, 1); isi(-5, D1, -1, 2.13, 14, 5, 1); isi(3.57, D1, -1, 5, 14, 5, 1); isi(2, D1, 2.4, 4, 14, 5, 1); isi(3.72, .7, 0, W, 10.1, .43, 1); isi(-W, D0, .79, -4, D1, .85, 1);
    for (const [x, y] of MEJA) { isi(x - .75, y - .29, .62, x + .75, y + .29, .75, 1.7); isi(x - .7, y - .24, 0, x + .7, y + .24, .62, .42); } for (const [x, y] of sisa) for (const e of [-.36, .36]) isi(x + e - .2, y - .72, .3, x + e + .2, y - .3, .45, .7); for (const k of D.kios) isi(k.x - .3, k.y - .1, 1, k.x + .3, k.y + .1, 1.75, .9); ZF.selesai(); }

  /* ---- layar: satu kanvas 2048x1024 ---- */
  const kv = document.createElement("canvas"); kv.width = 2048; kv.height = 1024; const g = kv.getContext("2d"), huruf = (s, w = 600) => `${w} ${s}px Familjen, "Segoe UI", sans-serif`;
  const logo = (g, x, y, s, a = "#f4f7f8") => { g.save(); g.translate(x, y); g.scale(s, s); for (const [c, d] of [[a, "M24 10H38V58H52L38 72L24 58Z"], ["#ffc98a", "M56 58H88V72H42Z"], ["#8fcbe0", "M12.5 57.5L38.5 83.5L34 88L8 62Z"]]) { g.fillStyle = c; g.fill(new Path2D(d)); } g.restore(); };
  const tulis = (t, x, y, s, c = "#fff", w = 600, r = "left") => { g.font = huruf(s, w); g.fillStyle = c; g.textAlign = r; g.fillText(t, x, y); }, garis = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const panah = (c, w, a, z) => { garis(c, w, a, z); const t = Math.atan2(z[1] - a[1], z[0] - a[0]), x = (a[0] + z[0]) / 2, y = (a[1] + z[1]) / 2; garis(c, w, [x - 16 * cos(t - .5), y - 16 * sin(t - .5)], [x, y], [x - 16 * cos(t + .5), y - 16 * sin(t + .5)]); };
  const SLIDE = [
    () => { logo(g, 96, 130, 2.5); tulis("Selamat datang di kelas LUMORA", 380, 250, 68); tulis("Hari ini kita belajar sambil masuk ke dalam materi.", 380, 325, 38, "#dff1f6", 400); },
    () => { tulis("Tata surya", 90, 130, 66); tulis("Makin dekat ke Matahari,", 90, 205, 36, "#dff1f6", 400); tulis("makin cepat planet mengorbit.", 90, 250, 36, "#dff1f6", 400); g.fillStyle = "#ffc27a"; g.beginPath(); g.arc(930, 290, 62, 0, 7); g.fill(); [[120, 10, "#d8d2cb"], [175, 17, "#f3cf8a"], [235, 19, "#2c6fc4"], [295, 14, "#d2643a"], [375, 36, "#e7c9a4"]].forEach(([r, s, c], i) => { g.strokeStyle = "#ffffff70"; g.lineWidth = 3; g.beginPath(); g.ellipse(930, 290, r, r * .55, 0, 0, 7); g.stroke(); const a = [.7, 2.6, 5.4, 3.6, .3][i]; g.fillStyle = c; g.beginPath(); g.arc(930 + r * cos(a), 290 + r * .55 * sin(a), s, 0, 7); g.fill(); }); },
    () => { tulis("Cermin cekung", 930, 180, 58); tulis("f = R / 2", 930, 270, 56, "#ffe0b8"); tulis("Sinar sejajar sumbu", 930, 345, 34, "#dff1f6", 400); tulis("berkumpul di titik fokus.", 930, 388, 34, "#dff1f6", 400); const X = h => 780 - h * h / 640; garis("#ffffff80", 3, [120, 290], [840, 290]); g.strokeStyle = "#123442"; g.lineWidth = 12; g.beginPath(); for (let h = -210; h <= 210; h += 10) g.lineTo(X(h), 290 + h); g.stroke(); for (const h of [-165, -85, 85, 165]) { panah("#ffe9d0", 5, [150, 290 + h], [X(h), 290 + h]); panah("#ff8a4c", 5, [X(h), 290 + h], [620, 290]); } g.fillStyle = "#fff"; g.beginPath(); g.arc(620, 290, 10, 0, 7); g.fill(); tulis("F", 606, 345, 40); },
    () => { tulis("Pembiasan cahaya", 90, 130, 60); tulis("n₁ sin θ₁ = n₂ sin θ₂", 90, 220, 48, "#ffe0b8"); tulis("Udara n = 1,00", 90, 300, 34, "#dff1f6", 400); tulis("Air n = 1,33", 90, 346, 34, "#dff1f6", 400); g.fillStyle = "#2f7d9c"; g.fillRect(760, 290, 520, 200); garis("#ffffff90", 3, [1020, 90], [1020, 480]); panah("#ffe9d0", 6, [820, 90], [1020, 290]); const q = asin(.7071 / 1.33); panah("#ff8a4c", 6, [1020, 290], [1020 + 190 * tan(q), 480]); garis("#ffffff50", 3, [1020, 290], [1210, 480]); tulis("θ₁", 960, 185, 34); tulis("θ₂", 1038, 420, 34); }];
  D.gambarLayar = (slide, S) => {
    g.fillStyle = "#0a141c"; g.fillRect(0, 0, 2048, 1024);
    let gr = g.createLinearGradient(0, 0, 900, 560); gr.addColorStop(0, "#4b9cab"); gr.addColorStop(1, "#34798c"); g.fillStyle = gr; g.fillRect(0, 0, 1402, 562); g.save(); g.beginPath(); g.rect(0, 0, 1400, 560); g.clip(); SLIDE[slide](); for (let i = 0; i < 4; i++) { g.fillStyle = i == slide ? "#fff" : "#ffffff55"; g.beginPath(); g.arc(1290 + i * 24, 525, 6, 0, 7); g.fill(); } g.restore();
    // papan kanan: daftar temuan
    logo(g, 1430, 24, .8); tulis("LUMORA", 1520, 82, 46); tulis("Temuan hari ini", 1440, 180, 40, "#ffb870"); [["surya", "Tata surya"], ["cermin", "Titik fokus cermin"], ["air", "Pembiasan cahaya"]].forEach(([k, t], i) => { const y = 250 + i * 74, ok = S && S.t[k] == 2; g.strokeStyle = ok ? "#ffb870" : "#6f8c9c"; g.lineWidth = 5; g.beginPath(); g.arc(1462, y - 13, 19, 0, 7); g.stroke(); if (ok) garis("#ffb870", 6, [1452, y - 13], [1460, y - 4], [1474, y - 22]); tulis(t, 1504, y, 38, ok ? "#fff" : "#c3d3db", ok ? 600 : 400); });
    // layar kecil: jam pelajaran
    tulis("Fisika", 34, 640, 54); tulis("Ruang 7, jam ketiga", 34, 690, 32, "#b9d3de", 400); garis("#ff8a4c", 6, [34, 800], ...Array.from({ length: 60 }, (_, i) => [34 + i * 7, 800 - 42 * sin(i * .42) * Math.exp(-(((i - 30) / 16) ** 2))]));
    for (let i = 0; i < 2; i++) { const x = 520 + i * 320, s = D.kios[i].t > 0; g.fillStyle = "#07161f"; g.fillRect(x, 562, 300, 207); g.fillStyle = "#9fe2f7"; for (const e of [-1, 1]) { g.beginPath(); if (s) { g.arc(x + 150 + e * 62, 652, 24, PI, 0); g.lineWidth = 11; g.strokeStyle = "#9fe2f7"; g.stroke(); } else { g.ellipse(x + 150 + e * 62, 638, 17, 26, 0, 0, 7); g.fill(); } } g.strokeStyle = "#ffb870"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.arc(x + 150, s ? 672 : 662, s ? 38 : 30, .35, PI - .35); g.stroke(); g.lineCap = "butt"; }
    g.fillStyle = "#12313f"; g.fillRect(1158, 562, 304, 200); logo(g, 1265, 600, .9); g.fillStyle = "#000"; g.fillRect(1480, 562, 420, 110); logo(g, 1488, 574, .9, "#fff"); tulis("LUMORA", 1576, 642, 66, "#fff", 700);
    R.unggah("layar", kv);
  };
  D.warnaLayar = [.10, .30, .37];

  /* ---- label: kanvas 1024x1024 ---- */
  const lk = document.createElement("canvas"); lk.width = 1024; lk.height = 2048; const l = lk.getContext("2d"), petak = {}; let nl = 0, kotor = true, jam = 0;
  const label = (kunci, teks = kunci, gaya = "") => { // 102 petak, yang paling lama tidak dipakai diganti
    let p = petak[kunci]; if (!p) { let i = nl; if (nl < 102) nl++; else { let k0 = null; for (const k in petak) if (!k0 || petak[k].w < petak[k0].w) k0 = k; i = petak[k0].i; delete petak[k0]; } p = petak[kunci] = { i, x: (i % 3) * 341, y: (i / 3 | 0) * 60 }; }
    p.w = ++jam; if (p.t !== teks + gaya) { p.t = teks + gaya; l.clearRect(p.x, p.y, 341, 60); l.font = huruf(34); const w = min(336, l.measureText(teks).width + (gaya ? 44 : 14)); if (gaya) { l.fillStyle = gaya == "o" ? "#ffb870" : "#14222ddd"; l.beginPath(); l.roundRect(p.x + 2, p.y + 4, w - 4, 52, 26); l.fill(); } l.fillStyle = gaya == "o" ? "#1d2b38" : "#fff"; l.textAlign = "center"; l.textBaseline = "middle"; if (!gaya) { l.shadowColor = "#06121a"; l.shadowBlur = 7; } l.fillText(teks, p.x + w / 2, p.y + 32, 326); l.shadowBlur = 0; p.uv = [p.x / 1024, p.y / 2048, (p.x + w) / 1024, (p.y + 60) / 2048]; p.a = w / 60; kotor = true; } return p; };
  D.label = (pos, tinggi, kunci, teks, al = 1, gaya) => { const p = label(kunci, teks, gaya); R.fx(pos, tinggi, [p.a, 0, 0], 2, [1, 1, 1], al, p.uv); };
  D.huruf = huruf; D.logo = logo; D.unggahLabel = () => { if (kotor) { R.unggah("label", lk, true); kotor = false; } };

  /* ---- hologram ---- */
  const bola = new Bentuk(); bola.ell([0, 0, 0], [1, 1, 1], { c: [1, 1, 1], g: .2, m: 8, nu: 32, nv: 20 }); D.geoBola = bola; const mp = m(bola, 7, { tanpaBayang: true, prog: "planet", kd: [-4, 2, 0, 4, 10, 3.4] });
  const ci = new Bentuk(); ci.jala(64, 1, (u, v) => [cos(u * TAU) * (1.28 + .87 * v), sin(u * TAU) * (1.28 + .87 * v), 0], { c: [.95, .74, .46], g: 0, m: 9 }); const mc = m(ci, 1, { tanpaBayang: true, b: new Float32Array(256), bebas: 1 });
  const ck = new Bentuk(); ck.jala(48, 12, (u, v) => { const r = v * .25, a = u * TAU; return [r * r / (4 * FOKUS), cos(a) * r, sin(a) * r]; }, { c: [.3, .7, .95], g: 1, m: 14, t: 1 }); const mck = m(ck, 0, { tanpaBayang: true, b: new Float32Array(256) });
  const air = new Bentuk(); air.kotak(0, 0, -.15, .92, .34, .3, { c: [.1, .4, .6], g: 1, m: 15, t: 1 }); const mair = m(air, 0, { tanpaBayang: true, b: new Float32Array(256) });
  const li = new Bentuk(); li.tabung([[0, 0, 0, .017], [0, 0, .075, .016]], { c: [.95, .93, .86], g: .4, nu: 14, nv: 2, cap: .1, e: .35, m: 4 }).ell([0, 0, .105], [.011, .011, .026], { c: [1, .6, .2], g: 0, m: 4, e: 7, nu: 12, nv: 10, f: (d, a, b) => { const k = d[2] > 0 ? 1 - d[2] * .55 : 1; return [d[0] * k, d[1] * k, d[2]]; } }); const mli = m(li, 2, { tanpaBayang: true, bebas: 1 });
  const ko = new Bentuk(); ko.tabung([[0, 0, 0, .034], [0, 0, .012, .034]], { c: [1, .62, .16], g: .9, nu: 24, nv: 1, cap: .2, e: 1.1, m: 4, tumpul: .1 }); const mko = m(ko, 1, { tanpaBayang: true, bebas: 1 });
  const miring = M.kali(M.X(.20), M.Y(-.07)), pusat = STASIUN.surya, butir = Array.from({ length: ponsel ? 130 : 260 }, () => { const a = rn() * TAU, q = .4 + 2.2 * sqrt(rn()); return [q * cos(a), q * sin(a), (rn() + rn() - 1) * .32, .003 + rn() * .006, rn() * 6]; });
  D.planet = PLANET.map(p => ({ ...p, a: p.f0, pos: [0, 0, 0], pilih: 0 }));
  const set = (x, k, a) => x.inst.set(a, k * 8);
  D.hitungCermin = s => { const f = FOKUS, d = abs(s - f) < .004; return { d, s2: d ? Infinity : 1 / (1 / f - 1 / s), m: d ? Infinity : -f / (s - f) }; };
  D.bias = d => asin(sin(d * PI / 180) / INDEKS) * 180 / PI;

  /* Satu bingkai: st = {t, dt, siang, lampu, tirai, gel(radius gelombang), P(posisi), cermin(m), air(derajat), aktif, tenang} */
  D.fisika = st => {
    const { t, dt, R: rad } = st, ES = LM.ES, OR = LM.ORANYE, fx = R.fx;
    D.kursi.forEach((k, i) => set(mk, i, [k.x, k.y, 0, k.r, 1, 0, 1, 0]));
    for (const k of D.kios) { const mau = jepit(Math.atan2(st.P[0] - k.x, -(st.P[1] - k.y)), -.7, .7); k.r += (mau - k.r) * min(1, dt * 3); set(k.m, 0, [k.x, k.y, (st.tenang ? 0 : .012 * sin(t * 1.7 + k.i)), k.r, 1, 0, 1, 0]); k.m.k = 1; }
    const tk = campur(.17, 1, st.tirai); tr.forEach((x, i) => { x.b.set(M.S(1, tk * 1.33, 1)); });
    // berkas cahaya dari jendela
    if (st.siang > .02) for (let k = 0; k < 4; k++) for (const z of [1.2, 1.8, 2.4]) fx([-W + .05, -1 + k * 3 + .25, z], z / .46 * .95, [-W + .05, 1.75 + k * 3, z], 6, [1, .86, .66], .030 * st.siang * (1 - st.mr * .4));
    const mun = p => halus(0, 1.8, rad - hypot(p[0] - st.asal[0], p[1] - st.asal[1])), ms = mun(pusat), mcm = mun(STASIUN.cermin), ma = mun(STASIUN.air); D.muncul = { surya: ms, cermin: mcm, air: ma };
    /* tata surya: laju mengikuti perbandingan periode nyata, ukuran dan jarak tidak berskala */
    mp.k = 0; mc.k = 0; st.Lc.fill(0);
    if (ms > .001) {
      const K = .88 * ms * (ms < 1 ? 1 + .12 * sin(ms * PI) : 1), w = p => { const q = M.titik(miring, p); return [pusat[0] + q[0] * K, pusat[1] + q[1] * K, pusat[2] + q[2] * K]; }, n = ponsel ? 48 : 80;
      D.planet.forEach((p, i) => {
        if (p.T && p.R) p.a += dt * TAU / (46 * p.T) * (st.kartu ? .15 : 1);
        p.pos = w([p.R * cos(p.a), p.R * sin(p.a), 0]); p.pilih += ((st.sorot === i ? 1 : 0) - p.pilih) * min(1, dt * 7); const r = p.r * K * (1 + .28 * p.pilih); p.rr = r;
        set(mp, i, [...p.pos, t * (i == 6 ? .1 : .3), r, i, 1, 0]);
        if (p.R) { let a = null; for (let k = 0; k <= n; k++) { const u = p.a + k / n * TAU, b = w([p.R * cos(u), p.R * sin(u), 0]); if (a) { const e = 1 - k / n; fx(a, .0055, b, 0, [.24, .66, 1], (.30 + .95 * e * e + p.pilih * .5) * ms); } a = b; } }
        if (p.r > .045 || p.pilih > .1) D.label([p.pos[0], p.pos[1], p.pos[2] + r + .085], jepit(hypot(p.pos[0] - st.mata[0], p.pos[1] - st.mata[1]) * .0125, .034, .07), p.n, p.n, ms * (i == 6 ? .0 : .9));
        if (p.pilih > .02) fx(p.pos, r * 1.7, [0, 0, 0], 1, ES, .35 * p.pilih);
        if (i == 5) { mc.b.set(M.kali(M.T(...p.pos), M.X(.42), M.Y(.14), M.S(r))); mc.k = 1; }
      });
      mp.k = 7; fx(pusat, .95 * K, [0, 0, 0], 1, [1, .46, .14], .62); fx(pusat, .42 * K, [0, 0, 0], 1, [1, .7, .35], .55);
      for (const q of butir) { const b = w(q); fx(b, q[3] * (st.tenang ? 1 : .75 + .35 * sin(t * 1.6 + q[4])), [0, 0, 0], 3, [.55, .85, 1], .9 * ms); }
      for (const r of [.16, .24]) fx([pusat[0], pusat[1], .79], r * ms, [0, 0, 0], 7, ES, .7 * ms, [.012, r > .2 ? 24 : 0]); fx([pusat[0], pusat[1], .78], .004, [pusat[0], pusat[1], pusat[2] - .2], 0, ES, .35 * ms);
      st.Lp.set(pusat, 0); st.Lc.set([1.5 * ms, .72 * ms, .28 * ms], 0);
    }
    /* cermin cekung parabola, f = 35 cm: sinar sejajar sumbu tepat berkumpul di F */
    mck.sembunyi = mcm < .01; mli.k = 0;
    if (mcm > .01) {
      const [, y, z] = STASIUN.cermin, k = mcm, X = d => CX + d, hit = h => [X(h * h / (4 * FOKUS)), y, z + h], s = st.cermin, q = D.hitungCermin(s), ak = st.aktif === "cermin" ? 1 : 0; mck.b.set(M.kali(M.T(CX, y, z), M.S(k))); mck.pudar = k;
      fx([X(-.12), y, z], .003, [X(1.36), y, z], 0, [.8, .93, 1], .5 * k, [22, 0]);
      const pj = ak ? .22 : 1; for (const h of [-.2, -.135, -.07, .07, .135, .2]) { const a = hit(h); fx([X(1.36), y, z + h], .0048, a, 0, [.35, .78, 1], .9 * k * pj, [0, 0, 2.2, .8]); const e = V.lerp(a, [X(FOKUS), y, z], 1.45); fx(a, .0048, e, 0, OR, 1.1 * k * pj, [0, 0, 2.2, .8]); }
      fx([X(FOKUS), y, z], .10 + (st.tenang ? 0 : .012 * sin(t * 3)), [0, 0, 0], 1, [1, .62, .25], 1.1 * k); fx([X(FOKUS), y, z], .012, [0, 0, 0], 3, [1, .95, .85], 1.5 * k); fx([X(2 * FOKUS), y, z], .008, [0, 0, 0], 3, [.8, .93, 1], .9 * k);
      const h = .118, o = [X(s), y, z]; mli.k = 1; set(mli, 0, [...o, 0, k, 0, 1, 0]); fx([o[0], y, z + .105], .09, [0, 0, 0], 1, [1, .6, .25], .6 * k);
      if (ak) {
        const U = [o[0], y, z + h], I = q.d ? null : [X(q.s2), y, z + h * q.m]; for (const g0 of [h, 0, -h * .75]) { const a = [CX, y, z + g0], a2 = hit(g0); fx(U, .0042, a2, 0, [1, .93, .8], .9 * k, [0, 0, 2.5, .8]); let d = q.d ? V.norm([FOKUS, 0, -h]) : V.norm(q.s2 > 0 ? V.sub(I, a) : V.sub(a, I)); const pj2 = q.s2 > 0 && !q.d ? min(1.5, V.len(V.sub(I, a)) + .12) : 1.15; fx(a2, .0042, V.add(a, V.mul(d, pj2)), 0, OR, 1.15 * k, [0, 0, 2.5, .8]); if (q.s2 < 0) fx(a, .003, V.lerp(a, I, min(1, .75 / V.len(V.sub(I, a)))), 0, OR, .5 * k, [28, 0]); }
        if (I && abs(q.s2) < 1.45 && abs(q.m) < 4) { mli.k = 2; set(mli, 1, [I[0], y, z, 0, k * q.m, 0, 1, 0]); fx([I[0], y, z + .105 * q.m], .08 * min(2, abs(q.m)), [0, 0, 0], 1, OR, .5 * k); D.label([I[0], y, z + (q.m < 0 ? .06 : -.06)], .036, "bayangan", "bayangan", k, "g"); }
        D.label([o[0], y, z + .20], .036, "benda", "benda", k, "g");
      }
      D.label([X(FOKUS), y, z - .08], .042, "F", "F", k, "g"); D.label([X(2 * FOKUS), y, z - .08], .036, "C", "C", k * .9, "g");
      st.Lp.set([X(FOKUS), y - .1, z + .1], 3); st.Lc.set([.16 * k, .15 * k, .13 * k], 3);
    }
    /* bak air: Snellius, n air = 1,33 */
    mair.sembunyi = ma < .01; mko.k = 0;
    if (ma > .01) {
      const [x, y, z] = STASIUN.air, k = ma, a1 = st.air * PI / 180, a2 = asin(sin(a1) / INDEKS), H = .3, O = [x, y, z]; mair.b.set(M.kali(M.T(x, y, z), M.S(k, k, k))); mair.pudar = k;
      const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * .46 * k, y + b * .17 * k]); s.forEach((p, i) => { const n = s[(i + 1) % 4]; for (const h of [-H + .004, 0, .06]) fx([...p, z + h], h ? .003 : .0045, [...n, z + h], 0, ES, (h ? .5 : .95) * k); fx([...p, z - H], .003, [...p, z + .06], 0, ES, .5 * k); });
      const arah = (a, l) => [x + sin(a) * l, y, z + cos(a) * l], src = arah(-a1, .52); fx([x, y, z - H], .003, [x, y, z + .5], 0, [.85, .95, 1], .6 * k, [24, 0]);
      const L2 = min(H / cos(a2), .45 / max(.001, sin(a2))), uj = arah(PI - a2, L2), L1 = min(H / max(.01, cos(a1)), .45 / max(.001, sin(a1)));
      fx(src, .0085, O, 0, [1, .82, .5], 1.5 * k, [0, 0, 3, 1.1]); fx(O, .0085, uj, 0, OR, 1.7 * k, [0, 0, 3, .83]); fx(O, .004, arah(PI - a1, L1), 0, [.8, .95, 1], .5 * k, [30, 0]); fx(O, .004, arah(a1, .42), 0, [1, .82, .5], .22 * k); fx(src, .07, [0, 0, 0], 1, [1, .8, .5], .9 * k); fx(uj, .08, [0, 0, 0], 1, OR, .9 * k); fx(O, .05, [0, 0, 0], 1, [1, .9, .7], .7 * k); fx(arah(-a1, .56), .016, src, 0, [.8, .9, 1], 2 * k);
      const busur = (a, b, r, c) => { for (let i = 0; i < 10; i++) fx(arah(a + (b - a) * i / 10, r), .0035, arah(a + (b - a) * (i + 1) / 10, r), 0, c, .95 * k); }; if (a1 > .05) { busur(0, -a1, .2, [1, .82, .5]); busur(PI, PI - a2, .15, OR); }
      D.label(arah(-a1 / 2 - (a1 < .5 ? .3 : 0), .275), .045, "#1", Math.round(st.air) + "°", k); D.label(arah(PI - a2 / 2 - (a2 < .4 ? .3 : 0), .215), .045, "#2", D.bias(st.air).toFixed(0) + "°", k); D.label([x + .30, y, z + .13], .034, "udara", "udara n = 1,00", k * .85); D.label([x - .3, y, z - .24], .034, "air", "air n = 1,33", k * .85);
      mko.k = 1; const kx = x + H * tan(PI / 6), kena = abs(D.bias(st.air) - 30) < .9; set(mko, 0, [kx, y, z - H + .004, 0, k, 0, 1, 0]); if (kena) { fx([kx, y, z - H + .02], .17, [0, 0, 0], 1, [1, .78, .35], 1.4 * k); fx([kx, y, z - H + .02], .06 + .05 * (st.tenang ? .5 : (t * .8) % 1), [0, 0, 0], 7, OR, k, [.06, 0]); }
      st.Lp.set([x, y, z + .1], 6); st.Lc.set([.10 * k, .17 * k, .22 * k], 6);
    }
  };
  return D;
};
})();
