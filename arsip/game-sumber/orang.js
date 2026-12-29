/* LUMORA game, bagian 3: orang prosedural. Satu mesh per orang dengan 16 tulang, kulit lentur di siku dan lutut, lengan memakai IK dua ruas. */
"use strict";
(() => {
const { sin, cos, sqrt, abs, min, max, PI, pow, acos, atan2, hypot } = Math, { V, M, Bentuk, acak, halus, campur, jepit, warna } = LM, TAU = 2 * PI;
// 0 pinggul 1 dada 2 kepala 3/4 lengan kiri 5/6 lengan kanan 7-9 kaki kiri 10-12 kaki kanan 13 kacamata 14 mata 15 mulut
const J = { pinggul: [0, 0, .54], leher: [0, 0, .885], bahu: [.135, 0, .785], siku: [.19, 0, .615], tangan: [.216, .022, .44], paha: [.066, 0, .5], lutut: [.07, 0, .285], mata: [.07, 0, .08] };
const HC = [0, .008, 1.062], HR = [.143, .15, .162];

function badan(o, mutu = .62) { // mutu rendah dipakai untuk tokoh yang jauh
  const b = new Bentuk(), jauh = mutu < .5; b.q = mutu; const kulit = warna(o.kulit), baju = warna(o.baju), celana = warna(o.celana), sepatu = warna(o.sepatu || "#eef1f2"), rb = warna(o.warnaRambut || "#2a1a14"), putih = [.80, .82, .84], hs = o.kepala || 1, gelap = c => V.mul(c, .62);
  const MH = M.kali(M.T(...J.leher), M.S(hs), M.T(0, 0, -J.leher[2])), kain = { m: 7, g: 0 }, dada = p => [0, 1, halus(.50, .62, p[2])];
  /* kepala */
  const bentukKepala = d => { const k = d[2] < 0 ? 1 - .2 * d[2] * d[2] : 1; return [d[0] * k, d[1] * (d[1] > 0 ? k : 1), d[2]]; };
  const muka = (az, el, r = 1) => { const d = bentukKepala([sin(az) * cos(el), cos(az) * cos(el), sin(el)]); return [HC[0] + d[0] * HR[0] * r, HC[1] + d[1] * HR[1] * r, HC[2] + d[2] * HR[2] * r]; };
  const di = (az, el, r) => M.kali(MH, M.T(...muka(az, el, r)), M.Z(-az), M.X(el));
  b.ell(HC, HR, { f: bentukKepala, nu: jauh ? 16 : 32, nv: jauh ? 11 : 22, m: 6, g: .22, b: [2], M: MH, c: (u, v, p) => { let k = 0; for (const s of [-1, 1]) { const q = M.titik(MH, muka(s * .66, -.30)); k = max(k, 1 - V.len(V.sub(p, q)) / (.062 * hs)); } return V.lerp(kulit, [min(1, kulit[0] * 1.12), kulit[1] * .62, kulit[2] * .58], .55 * halus(0, 1, k)); } });
  b.tabung([[0, -.005, .82, .047], [0, 0, .96, .045]], { c: V.mul(kulit, .9), m: 6, g: .15, b: [1, 2, .5], nu: 14, nv: 3, cap: 0 });
  for (const s of [-1, 1]) {
    b.ell([0, 0, 0], [.0215, .0105, .0285], { M: di(s * .40, -.06, .995), c: (u, v) => v > .55 ? [.10, .05, .025] : [.022, .013, .010], m: 0, g: .95, b: [14], nu: 14, nv: 10 }).ell([.006, .0098, .010], [.0062, .003, .0068], { M: di(s * .40, -.06, .995), c: [1, 1, 1], m: 4, e: 1.1, b: [14], nu: 8, nv: 6 }).ell([-.007, .0098, -.011], [.003, .002, .003], { M: di(s * .40, -.06, .995), c: [1, 1, 1], m: 4, e: .7, b: [14], nu: 6, nv: 5 });
    const al = [[.24, .23], [.40, .30], [.57, .24]].map(([a, e], i) => [...muka(s * a, e + (o.alis || 0) * (1 - i), 1.012), i == 1 ? .0062 : .004]); b.tabung(al, { M: MH, c: V.mul(rb, .8), g: 0, b: [2], nu: 7, nv: 6 });
    b.ell([0, 0, 0], [.014, .028, .036], { M: M.kali(MH, M.T(...muka(s * 1.6, -.10, 1.0)), M.Z(s * .35)), c: V.mul(kulit, .93), m: 6, g: .15, b: [2], nu: 12, nv: 10 });
  }
  b.ell([0, 0, 0], [.0145, .015, .0125], { M: di(0, -.20, 1.02), c: V.lerp(kulit, [.8, .3, .2], .12), m: 6, g: .25, b: [2], nu: 12, nv: 8 });
  b.tabung([-.24, -.12, 0, .12, .24].map((a, i) => [...muka(a, -.46 + .09 * abs(i - 2) / 2 * (i % 4 ? .5 : 1.15), 1.004), i % 4 ? .0045 : .003]), { M: MH, c: [.30, .07, .055], g: .2, b: [2], nu: 7, nv: 10 });
  b.ell([0, 0, 0], [.027, .006, .020], { M: di(0, -.475, .995), c: [.22, .03, .03], g: .4, b: [15], nu: 12, nv: 8 });
  /* rambut atau kerudung */
  const helai = { c: (u, v) => V.mul(rb, .8 + .35 * sin(u * 90) * sin(u * 37) + .3 * (1 - v)), g: .42, m: 0, b: [2], M: MH }, r = acak(o.benih || 3);
  const topi = (dp, sp, bl, tb, gl = 0, taj = 1.3) => b.jala(jauh ? 24 : 48, jauh ? 8 : 14, (u, v) => { const p = u * TAU, c = cos(p), batas = c > 0 ? campur(sp, dp + gl * sin(p * 9), pow(c, taj)) : campur(sp, bl, pow(-c, .8)), q = v * batas, t = (1 + tb * sqrt(max(0, 1 - pow(v, 6))) + (v > .985 ? -.05 : 0)) + .010 * sin(p * 22 + v * 3) * v, d = [sin(p) * sin(q), c * sin(q), cos(q)]; return [HC[0] + d[0] * HR[0] * t, HC[1] - .004 + d[1] * HR[1] * t, HC[2] + d[2] * HR[2] * t]; }, { ...helai, balik: true });
  const jambul = (az, el, l, ar, w = .02) => { const a = muka(az, el, 1.04), d = V.norm(V.sub(a, HC)), e = V.add(V.mul(d, .32), ar); b.tabung([[...a, w], [...V.add(a, V.mul(e, l * .55)), w * .8], [...V.add(a, V.add(V.mul(e, l), V.mul(ar, l * .4))), w * .15]], { ...helai, nu: 9, nv: 7 }); };
  if (o.rambut === "hijab") {
    const k = { c: rb, ...kain, M: MH, b: [2] };
    b.jala(jauh ? 20 : 44, jauh ? 9 : 18, (u, v) => { const p = u * TAU, q = v * (PI - .86 - .10 * cos(p)), t = 1.135 + .012 * sin(p * 3 + v * 9) * v - (v > .94 ? (v - .94) * 1.6 : 0), d = [cos(p) * sin(q), -cos(q), sin(p) * sin(q)]; return [d[0] * HR[0] * t, HC[1] + d[1] * HR[1] * t, HC[2] + d[2] * HR[2] * t - .004]; }, { ...k });
    b.jala(jauh ? 20 : 44, jauh ? 6 : 12, (u, v) => { const p = u * TAU, z = campur(.985, .69 - .05 * cos(p + 1.4), v), w = campur(.088, .186, pow(v, .75)) + .007 * sin(p * 8 + v * 3) * v; return [cos(p) * w * 1.08, sin(p) * w * .86 + .004, z]; }, { c: rb, ...kain, b: p => [1, 2, halus(.86, .97, p[2])], balik: true });
  } else if (o.rambut === "bob") { topi(1.17, 2.32, 2.45, .13, .035, 3.2); }
  else if (o.rambut === "keriting") { topi(1.05, 1.7, 2.05, .06); const nk = jauh ? 60 : 125; for (let i = 0; i < nk; i++) { const z = 1 - i / nk * 1.45, a = i * 2.39996, q = sqrt(1 - z * z), d = [cos(a) * q, sin(a) * q, z]; if (d[1] > .30 && z < .50 || d[1] > -.25 && z < .1) continue; const t = 1.10 + r() * .06, w = .027 + r() * .009; b.ell([HC[0] + d[0] * HR[0] * t, HC[1] + d[1] * HR[1] * t, HC[2] + d[2] * HR[2] * t], [w, w, w], { ...helai, c: V.mul(rb, .75 + r() * .5), nu: 9, nv: 7, g: .12 }); } }
  else if (o.rambut === "cepol") { topi(1.02, 1.62, 2.12, .075); b.ell([0, -.165, HC[2] + .075], [.062, .055, .06], { ...helai, nu: 20, nv: 14 }); }
  else if (o.rambut === "kuncir") { topi(1.0, 1.62, 2.1, .07); b.tabung([[0, -.14, HC[2] + .07, .03], [0, -.215, HC[2] + .055, .045], [.005, -.235, HC[2] - .05, .042], [0, -.21, HC[2] - .15, .012]], { ...helai, nu: 14, nv: 14 }).ell([0, -.158, HC[2] + .068], [.03, .018, .03], { ...helai, c: warna("#ffb870") }); }
  else { topi(1.06, 1.60, 2.15, .085, .02); const n = o.rambut === "acak" ? 26 : 12; for (let i = 0; i < n; i++) { const f = i < 9, a = f ? -.62 + i * .155 : r() * TAU, e = f ? .66 + .05 * sin(i * 2) : .75 + r() * .55; const q = o.belah ? 1 : -1; jambul(a, e, f ? .085 : .07 + r() * .03, f ? [.55 * q, .30, -.30] : [.45 * cos(e) * q, .35 - r() * .7, -.05], f ? .03 : .034); } }
  /* badan */
  const hood = o.tipe === "hoodie", guru = o.tipe === "guru", pend = o.tipe === "kemeja", lb = guru ? 1.03 : 1;
  const prof = [[0, 0, guru ? .40 : .435, .137, .110], [0, 0, .50, .137, .110], [0, .002, .60, .126, .102], [0, .003, .70, .134, .104], [0, 0, .785, .128, .088], [0, -.002, .845, .078, .066], [0, 0, .872, .052, .05]].map(q => [q[0], q[1], q[2], q[3] * lb, q[4] * lb]);
  b.tabung(prof, { nu: jauh ? 20 : o.rompi || guru ? 72 : 32, nv: jauh ? 10 : o.rompi || guru ? 34 : 20, cap: .05, tumpul: .15, ...kain, b: dada, c: (u, v, p) => o.rompi && (p[2] > .8 || abs(p[0]) < .012 + max(0, p[2] - .66) * .42 && p[1] > 0 && p[2] > .66) ? [.80, .82, .84] : guru && abs(p[0]) < .014 + max(0, p[2] - .52) * .16 && p[1] > 0 ? warna("#f3ead9") : baju });
  if (hood) { b.jala(jauh ? 16 : 34, jauh ? 6 : 12, (u, v) => { const p = u * TAU, q = v * TAU, k = .5 - .5 * sin(p), w = .021 + .021 * k; return [cos(p) * (.078 + .012 * k + cos(q) * w), sin(p) * (.066 + .02 * k) - .012 - .018 * k + sin(p) * cos(q) * w, .853 + .022 * k + sin(q) * w * (1 + .5 * k)]; }, { c: V.mul(baju, .9), ...kain, b: [1] });
    b.tabung([[0, 0, .430, .138, .112], [0, 0, .466, .140, .113]], { c: gelap(baju), ...kain, b: [0], nu: 28, nv: 2, cap: .2, tumpul: .2 }); b.ell([0, .096, .565], [.078, .022, .042], { c: V.mul(baju, .86), ...kain, b: dada, f: d => [d[0] * (1 - .22 * d[2]), d[1], Math.sign(d[2]) * pow(abs(d[2]), .6)] });
    for (const s of [-1, 1]) b.tabung([[s * .03, .075, .835, .0042], [s * .036, .108, .79, .0042], [s * .034, .113, .735, .0042]], { c: putih, g: .1, b: [1], nu: 6, nv: 6 }); }
  else { for (const s of [-1, 1]) b.ell([0, 0, 0], [.036, .007, .023], { M: M.kali(M.T(s * .034, .062, .853), M.Z(-s * .5), M.Y(s * .55), M.X(-.5)), c: guru ? baju : putih, ...kain, b: [1], nu: 12, nv: 8 }); if (!guru) for (let i = 0; i < 4; i++) b.ell([0, .1035 - i * .001, .75 - i * .065], [.0055, .003, .0055], { c: [.9, .9, .88], g: .4, b: dada, nu: 8, nv: 6 }); }
  if (o.dasi) b.tabung([[0, .072, .85, .012, .006], [0, .103, .80, .012, .005], [0, .110, .70, .019, .005], [0, .108, .62, .004, .004]], { c: warna(o.dasi), ...kain, b: [1], nu: 8, nv: 8, acu: [0, 1, .01] });
  for (const s of [-1, 1]) {
    const k = s < 0 ? 3 : 5, l = s < 0 ? 7 : 10, len = [[.120, 0, .805, .050], [.150, 0, .735, .047], [.188, 0, .625, .040], [.203, .010, .54, .037], [.214, .020, .475, .034]].map(q => [q[0] * s, q[1], q[2], q[3]]), bl = p => [k, k + 1, halus(.665, .565, p[2])];
    b.tabung(len, { nu: 16, nv: 16, ...kain, b: bl, cap: .1, c: (u, v, p) => pend && p[2] < .64 ? kulit : baju }); b.ell([s * .128, 0, .79], [.050, .049, .048], { c: baju, ...kain, b: [k, 1, .35], nu: 14, nv: 10 });
    b.tabung([[s * .2115, .018, .492, .0365], [s * .216, .021, .463, .035]], { c: pend ? kulit : gelap(baju), ...kain, b: [k + 1], nu: 14, nv: 2, cap: .25, tumpul: .3 });
    b.ell([s * .2175, .024, .433], [.024, .027, .037], { c: kulit, m: 6, g: .15, b: [k + 1], nu: 14, nv: 10 }).tabung([[s * .204, .036, .452, .011], [s * .198, .053, .428, .010]], { c: kulit, m: 6, g: .15, b: [k + 1], nu: 8, nv: 4 });
    if (!guru) b.tabung([[s * .052, 0, .53, .058, .074], [s * .062, 0, .45, .062, .076], [s * .07, 0, .285, .054, .058], [s * .07, -.002, .13, .050, .054], [s * .07, 0, .075, .049, .055]], { nu: 16, nv: 18, cap: .06, tumpul: .4, c: celana, ...kain, b: p => p[2] > .4 ? [0, l, halus(.56, .43, p[2])] : p[2] > .14 ? [l, l + 1, halus(.335, .235, p[2])] : [l + 1] });
    b.ell([s * .072, .028, .045], [.047, .086, .058], { nu: 20, nv: 14, c: (u, v, p) => p[1] > .068 ? putih : sepatu, g: .3, b: [l + 2], f: d => [d[0], d[1], max(-.55, d[2] * (d[1] > 0 ? 1 - .42 * d[1] : 1))] }).ell([s * .072, .028, .014], [.050, .091, .014], { nu: 20, nv: 8, c: putih, g: .3, b: [l + 2], f: d => [d[0], d[1], Math.sign(d[2]) * pow(abs(d[2]), .4)] });
  }
  if (guru) b.jala(30, 14, (u, v) => { const p = u * TAU, z = campur(.55, .10, v), w = .118 + .032 * v + .006 * sin(p * 7) * v; return [cos(p) * w, sin(p) * w * .86, z]; }, { c: celana, ...kain, b: [0], balik: true });
  /* perlengkapan: peci, topi, celemek, kumis */
  if (o.peci) b.tabung([[0, -.012, HC[2] + .075, .150, .158], [0, -.016, HC[2] + .175, .138, .146]], { c: warna(o.peci), ...kain, M: MH, b: [2], nu: 26, nv: 3, cap: .06, tumpul: .12 });
  if (o.topi) { b.ell([0, -.01, HC[2] + .055], [.160, .168, .125], { c: warna(o.topi), ...kain, M: MH, b: [2], nu: 24, nv: 14, f: d => [d[0], d[1], max(-.1, d[2])] }); if (o.lebar) b.tabung([[0, -.01, HC[2] + .062, .27, .28], [0, -.01, HC[2] + .070, .25, .26]], { c: warna(o.topi), ...kain, M: MH, b: [2], nu: 30, nv: 2, tumpul: .05 }); else b.ell([0, .16, HC[2] + .055], [.105, .10, .014], { c: V.mul(warna(o.topi), .8), ...kain, M: MH, b: [2], nu: 18, nv: 8 }); }
  if (o.kumis) b.tabung([[-.045, HC[1] + HR[1] * .96, HC[2] - .062, .004], [-.02, HC[1] + HR[1] * 1.03, HC[2] - .050, .009], [.02, HC[1] + HR[1] * 1.03, HC[2] - .050, .009], [.045, HC[1] + HR[1] * .96, HC[2] - .062, .004]], { c: V.mul(rb, .9), g: 0, M: MH, b: [2], nu: 8, nv: 10, acu: [0, 0, 1] });
  if (o.celemek) b.jala(20, 12, (u, v) => { const a = (u - .5) * (v < .35 ? 1.3 : 2.3), w = (guru && v > .55 ? .135 + (v - .55) * .05 : .144) * lb; return [sin(a) * w, cos(a) * w * .84 + .012, .80 - v * .46]; }, { c: warna(o.celemek), ...kain, b: p => p[2] > .5 ? dada(p) : [0] });
  /* kacamata LUMORA */
  if (o.kacamata && !jauh) {
    const z0 = HC[2] - .008, rx = .170, ry = .176, k = { b: [13], M: MH }, pw = { c: [.86, .88, .90], g: .62, m: 11, ...k }, at = (a, d = 0, z = 0) => [sin(a) * (rx + d), HC[1] + cos(a) * (ry + d), z0 + z];
    b.tabung(Array.from({ length: 13 }, (_, i) => [...at(-1.36 + i * 2.72 / 12, 0, .052), .0115, .0165]), { ...pw, nu: 16, nv: 36, cap: .02, kotak: 1, acu: [0, 0, 1] });
    for (let i = 0; i < 31; i++) { const a = -1.05 + i * .07; b.kotak(0, 0, 0, .0045, .022, .010, { ...pw, c: [.72, .75, .78], M: M.kali(MH, M.T(...at(a, -.001, .072)), M.Z(-a)) }); }
    b.tabung(Array.from({ length: 9 }, (_, i) => [...at(-1.08 + i * .27, 0, .0675), .009, .003]), { ...k, c: [.05, .06, .07], g: .3, nu: 8, nv: 20, cap: 0, acu: [0, 0, 1] });
    for (const s of [-1, 1]) {
      b.jala(26, 12, (u, v) => { const a = s * (.055 + u * 1.10), w = 2 * u - 1, h = .094 * pow(max(0, 1 - pow(abs(w - .12), w > .12 ? 2.6 : 3.4) * (w > .12 ? 1.38 : .67)), .5); return at(a, .001 - .012 * v * v, .041 - v * h); }, { ...k, c: [.03, .03, .035], g: 1, m: 12, t: 1, balik: s > 0 });
      b.tabung([[...at(s * 1.33, 0, .050), .0115, .0165], [s * .171, -.02, z0 + .047, .0095, .0185], [s * .164, -.095, z0 + .036, .0085, .017], [s * .150, -.142, z0 + .006, .008, .013]], { ...pw, nu: 14, nv: 16, kotak: 1, acu: [0, 0, 1], cap: .06 });
      /* satu garis LED: depan dan gagang kanan berdenyut biru es, gagang kiri putih menunjukkan baterai */
      const es = { ...k, m: 30, g: 0, nu: 6, cap: .3, acu: [0, 0, 1] }, biru = { ...es, c: [.42, .80, 1], e: 2.6 }, bt = s > 0 ? biru : { ...es, c: [.92, .96, 1], g: 1, e: 1.9 }, w = [.0026, .0034];
      b.tabung(Array.from({ length: 8 }, (_, i) => [...at(s * (.29 + i * .145), .0112, .0515), ...w]), { ...biru, nv: 18 });
      b.tabung([[s * .1775, .043, z0 + .050, ...w], [s * .1800, .020, z0 + .049, ...w]], { ...bt, nv: 3 }).tabung([[s * .1765, -.062, z0 + .041, ...w], [s * .1725, -.095, z0 + .036, ...w]], { ...bt, nv: 3 }).tabung([[s * .1722, -.097, z0 + .0355, ...w], [s * .163, -.128, z0 + .015, ...w]], { ...bt, nv: 3, e: s > 0 ? biru.e : .25 });
      b.jala(4, 1, (u, v) => { const y = -.021 + s * (u - .5) * .074; return [s * (.1812 - 1.6 * (y + .015) * (y + .015)), y, z0 + .0565 - v * .019 + (y + .02) * .12]; }, { ...pw, m: 32, e: 1.7, uv: [1482 / 2048, 564 / 1024, 1848 / 2048, 670 / 1024] });
    }
    b.kotak(0, HC[1] + ry + .002, z0 + .026, .030, .014, .032, { ...pw, r: .005 }).kotak(0, HC[1] + ry + .0095, z0 + .028, .018, .002, .012, { ...k, c: [.03, .035, .04], g: .9 });
    b.jala(14, 1, (u, v) => at(.245 - u * .49, .0128, .0645 - v * .025), { ...pw, m: 32, e: 2, uv: [1482 / 2048, 564 / 1024, 1848 / 2048, 670 / 1024] });
  }
  return b;
}

const salin = (s, p) => [p[0] * s, p[1], p[2]], arah = (a, b) => V.norm(V.sub(b, a));
LM.Orang = function (R, o) {
  const ch = { ...o, x: o.x || 0, y: o.y || 0, z: 0, h: o.h || 0, h0: o.h || 0, v: 0, fase: 0, S: o.skala || 1, hs: o.kepala || 1, lihatX: 0, lihatY: 0, kml: o.kacamata ? 1 : 0, kmlT: 0, bicara: 0, sikap: o.sikap || "diam", t0: (o.benih || 1) * 1.7, kedip: 2, tk: null, tn: null, lompat: 0, kepalaPos: [0, 0, 1.3] };
  ch.mesh = R.mesh(badan(o)); ch.mesh.b = new Float32Array(256); ch.mesh2 = R.mesh(badan(o, .36)); ch.mesh2.b = ch.mesh.b; for (const m of [ch.mesh, ch.mesh2]) m.bola = [0, 0, 1, 1.3];
  const eyeZ = J.leher[2] + (HC[2] - .01 - J.leher[2]) * ch.hs, B = Array(16);
  const lengan = (s, T, atas) => { // T: sasaran tangan dalam ruang tubuh
    const S = M.titik(B[1], salin(s, J.bahu)), l1 = V.len(V.sub(J.siku, J.bahu)), l2 = V.len(V.sub(J.tangan, J.siku)); let d = V.sub(T, S), n = jepit(V.len(d), .09, (l1 + l2) * .995); d = V.norm(d); T = V.add(S, V.mul(d, n));
    const a = acos(jepit((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1)), pole = atas ? [s * .9, -.3, -.55] : [s * .55, -.85, -.35], q = V.norm(V.sub(pole, V.mul(d, V.dot(pole, d)))), E = V.add(S, V.add(V.mul(d, l1 * cos(a)), V.mul(q, l1 * sin(a)))), i = s < 0 ? 3 : 5;
    B[i] = M.kali(M.T(...S), M.putar(arah(salin(s, J.bahu), salin(s, J.siku)), arah(S, E)), M.T(...V.mul(salin(s, J.bahu), -1)));
    B[i + 1] = M.kali(M.T(...E), M.putar(arah(salin(s, J.siku), salin(s, J.tangan)), arah(E, T)), M.T(...V.mul(salin(s, J.siku), -1)));
  };
  const sendi = (i, p, m) => { B[i] = M.kali(B[p[0]], M.T(...p[1]), m, M.T(...V.mul(p[1], -1))); };
  ch.perbarui = (t, dt, st = {}) => {
    const w = t + ch.t0, tenang = st.tenang ? .25 : 1, v = jepit(ch.v / 2.4, 0, 1.15), f = ch.fase, ddk = ch.duduk ? 1 : 0;
    let hz = v * (.016 * abs(cos(f)) - .010) + ch.lompat, twist = v * .10 * sin(f), lean = v * .10 + (ch.sikap === "tulis" ? .20 : 0), roll = tenang * .012 * sin(w * .9) * (1 - v);
    if (ddk) hz += .485 / ch.S - .50;
    B[0] = M.kali(M.T(0, 0, hz), M.Z(-twist * .6), M.Y(roll));
    sendi(1, [0, J.pinggul], M.kali(M.X(-lean + tenang * .012 * sin(w * 1.8)), M.Z(twist * 1.6), M.Y(-roll * 1.5)));
    // menoleh
    let lx = 0, ly = 0;
    if (ch.lihat) { const dx = ch.lihat[0] - ch.x, dy = ch.lihat[1] - ch.y; let a = atan2(dx, dy) - ch.h; a = atan2(sin(a), cos(a)); if (abs(a) < 1.9) { lx = jepit(a, -1.15, 1.15); ly = jepit(atan2(ch.lihat[2] - ch.kepalaPos[2], hypot(dx, dy)), -.5, .7); } }
    if (ch.sikap === "tulis" && !ch.bicara) ly = min(ly, -.35);
    const kc = min(1, dt * 5); ch.lihatX += (lx - ch.lihatX) * kc; ch.lihatY += (ly - ch.lihatY) * kc;
    sendi(2, [1, J.leher], M.kali(M.Z(-ch.lihatX), M.X(ch.lihatY + lean * .8 + (ch.bicara ? .035 * sin(w * 5.2) : 0)), M.Y(tenang * .035 * sin(w * .7) + (ch.miring || 0))));
    // tangan
    const D = (x, y, z) => [x, y, z], ay = v * .17, br = tenang * .006 * sin(w * 1.8); let L = D(-.216, .03 - ay * sin(f) * 1, .445 + br + v * .05 + abs(sin(f)) * v * .04), N = D(.216, .03 + ay * sin(f), .445 + br + v * .05 + abs(sin(f)) * v * .04), aL = 0, aN = 0;
    const duduk = ddk ? hz : 0, sk = ch.bicara && !["tulis"].includes(ch.sikap) ? "bicara" : ch.sikap;
    if (ddk) { L = D(-.13, .27, .60 + duduk + .08); N = D(.13, .27, .60 + duduk + .08); }
    if (sk === "tulis") { L = D(-.12, .30, .655 + duduk); N = D(.10 + .03 * sin(w * 1.1), .30 + .008 * sin(w * 9), .66 + duduk + .004 * sin(w * 13)); }
    else if (sk === "bicara") { const g = sin(w * 2.1), h = sin(w * 1.3 + 1); N = D(.20 + .04 * g, .20 + .03 * h, .66 + .06 * g + duduk); if (!ddk) L = D(-.19 - .02 * h, .15 + .04 * max(0, h), .54 + .09 * max(0, h)); }
    else if (sk === "tunjuk") { N = D(.24, .24, .98 + .02 * sin(w * 1.5)); aN = 1; }
    else if (sk === "tepuk") { const c = .022 + .055 * abs(sin(w * 7)); L = D(-c, .24, .78); N = D(c, .24, .78); }
    else if (sk === "dagu") { N = D(.045, .165, .90); L = D(.03, .13, .62); }
    else if (sk === "sapu") { const c = sin(w * 2.4); L = D(-.02 + .05 * c, .22, .80); N = D(.10 + .09 * c, .25, .56); }
    else if (sk === "bola") { const c = abs(sin(w * 4)); L = D(-.17, .10, .52); N = D(.20, .20, .50 + .10 * c); }
    else if (sk === "pinggang") { L = D(-.155, .02, .57); aL = 1; }
    if (ch.lambai > 0) { N = D(.27 + .055 * sin(w * 9), .11, 1.05 + duduk); aN = 1; }
    if (ch.kmlT > 0) { const q = sin(PI * jepit(ch.kmlT, 0, 1)), z = J.leher[2] + (HC[2] - J.leher[2]) * ch.hs + .02 + .10 * (1 - ch.kml); L = V.lerp(L, [-.165, .09, z], halus(0, .7, q)); N = V.lerp(N, [.165, .09, z], halus(0, .7, q)); aL = aN = 1; }
    const kh = min(1, dt * 11); ch.tk = ch.tk ? V.lerp(ch.tk, L, kh) : L; ch.tn = ch.tn ? V.lerp(ch.tn, N, kh) : N;
    lengan(-1, ch.tk, aL); lengan(1, ch.tn, aN);
    // kaki
    for (const s of [-1, 1]) { const i = s < 0 ? 7 : 10, p = f + (s < 0 ? 0 : PI), a = ddk ? 1.48 : v * .60 * sin(p), k = ddk ? -1.42 : -(.06 * v + v * .95 * max(0, cos(p + .25))); sendi(i, [0, salin(s, J.paha)], M.kali(M.X(a), M.Y(ddk ? -s * .08 : 0))); sendi(i + 1, [i, salin(s, J.lutut)], M.X(k)); sendi(i + 2, [i + 1, salin(s, J.mata)], M.X(-(a + k) * .55 + v * .2 * max(0, -sin(p)))); }
    // kacamata naik ke rambut bila tidak dipakai
    const g = 1 - ch.kml, pv = [0, -.02, HC[2] + .02], HM = M.kali(M.T(...J.leher), M.S(ch.hs), M.T(0, 0, -J.leher[2]), M.T(...pv), M.T(0, -.012 * g, .030 * g), M.X(.86 * g), M.S(1 + .05 * g), M.T(...V.mul(pv, -1)), M.T(0, 0, J.leher[2]), M.S(1 / ch.hs), M.T(...V.mul(J.leher, -1))); B[13] = M.kali(B[2], HM);
    ch.kedip -= dt; if (ch.kedip < 0) ch.kedip = 1.6 + ((w * 7.3) % 1) * 3; const kd = ch.kedip < .13 ? .1 : ch.senyum ? .55 : 1; B[14] = M.kali(B[2], M.T(0, 0, eyeZ), M.S(1, 1, kd), M.T(0, 0, -eyeZ));
    const mz = J.leher[2] + (HC[2] + HR[2] * sin(-.475) - J.leher[2]) * ch.hs, mo = ch.bicara ? .22 + .7 * abs(sin(w * 8.3) * sin(w * 5.1 + 1)) : ch.senyum ? .75 : .001; B[15] = M.kali(B[2], M.T(0, 0, mz), M.S(ch.bicara || ch.senyum ? 1 : .01, 1, mo), M.T(0, 0, -mz));
    const root = M.kali(M.T(ch.x, ch.y, ch.z), M.Z(-ch.h), M.S(ch.S)); for (let i = 0; i < 16; i++) ch.mesh.b.set(M.kali(root, B[i]), i * 16); ch.mesh.bola[0] = ch.mesh2.bola[0] = ch.x; ch.mesh.bola[1] = ch.mesh2.bola[1] = ch.y; ch.mesh.bola[2] = ch.mesh2.bola[2] = ch.z + .9;
    ch.kepalaPos = M.titik(ch.mesh.b.subarray(32, 48), [0, 0, J.leher[2] + (HC[2] - J.leher[2]) * ch.hs]);
  };
  return ch;
};
})();
