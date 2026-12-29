// Simulasi langsung untuk kursus. Tiap fungsi menggambar satu bingkai: (c, w, h, t detik, a nilai pengatur, x keadaan)
window.SIM = (() => {
  const ES = "#9fd8ec", AM = "#ffb870", tau = Math.PI * 2, id = (v, n = 0) => v.toLocaleString("id-ID", { maximumFractionDigits: n, minimumFractionDigits: n });
  const tulis = (c, s, x, y, u = 14, w = "#fff", al = "left") => { c.font = `500 ${u}px Familjen,system-ui`; c.fillStyle = w; c.textAlign = al; c.textBaseline = "alphabetic"; c.fillText(s, x, y); };
  const latar = (c, w, h) => { const g = c.createRadialGradient(w / 2, h * .45, 10, w / 2, h * .5, Math.max(w, h) * .75); g.addColorStop(0, "#1f3a4a"); g.addColorStop(1, "#0c151d"); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  const acak = i => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
  const S = {
    bunyi(c, w, h, t, a) {
      const f = a.frek, A = a.amp / 100, n = 1.2 + f / 880 * 5, y1 = h * .36, y2 = h * .72, T = h * .24, kc = w * .86, x0 = w * .07, fase = x => x / kc * n * tau - t * 3.2;
      for (let i = 0; i < 520; i++) { const X = acak(i) * kc, y = y1 + (acak(i + 900) - .5) * T, d = Math.sin(fase(X)) * A * kc / n / tau * .75, r = .5 + .5 * Math.cos(fase(X)) * -A; c.fillStyle = `rgba(159,216,236,${.3 + .6 * r})`; c.beginPath(); c.arc(x0 + X + d, y, 1.7, 0, 7); c.fill(); }
      c.strokeStyle = "rgba(255,255,255,.22)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y2); c.lineTo(x0 + kc, y2); c.stroke();
      c.strokeStyle = AM; c.lineWidth = 3; c.lineJoin = "round"; c.beginPath(); for (let i = 0; i <= 240; i++) { const X = i / 240 * kc; c.lineTo(x0 + X, y2 + Math.cos(fase(X)) * A * h * .12); } c.stroke();
      const L = kc / n, yL = y2 + h * .155; c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, yL); c.lineTo(x0 + L, yL); c.moveTo(x0, yL - 5); c.lineTo(x0, yL + 5); c.moveTo(x0 + L, yL - 5); c.lineTo(x0 + L, yL + 5); c.stroke();
      if (h > 200) { tulis(c, `λ = ${id(343 / f, 2)} m`, x0 + L + 12, yL + 5, 15); tulis(c, "Partikel udara", x0, y1 - T / 2 - 10, 14, "rgba(255,255,255,.75)"); }
    },
    jantung(c, w, h, t, a, x) {
      x.f = (x.f || 0) + Math.min(.05, t - (x.t ?? t)) * a.bpm / 60; x.t = t; const f = x.f % 1, serambi = Math.exp(-(((f - .08) / .07) ** 2)), bilik = Math.exp(-(((f - .3) / .11) ** 2));
      const s = Math.min(w * .62, h * .72), cx = w / 2, cy = h * .4, K = (X, Y) => [cx + X * s, cy + Y * s];
      const ruang = (X, Y, rx, ry, rot, w1, k) => { const [px, py] = K(X, Y), g = c.createRadialGradient(px - rx * s * .3, py - ry * s * .3, 2, px, py, Math.max(rx, ry) * s); g.addColorStop(0, w1[0]); g.addColorStop(1, w1[1]); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, rx * s * (1 - .16 * k), ry * s * (1 - .16 * k), rot, 0, 7); c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1.5; c.stroke(); };
      const B = ["#8fd0ee", "#2b6f9a"], M = ["#ffb9a0", "#c14b3f"], pipa = (P, w1) => { c.strokeStyle = w1; c.lineWidth = s * .085; c.lineCap = "round"; c.beginPath(); c.moveTo(...K(...P[0])); c.bezierCurveTo(...K(...P[1]), ...K(...P[2]), ...K(...P[3])); c.stroke(); };
      const J = [[[[-.13, .12], [-.10, -.2], [-.02, -.42], [.30, -.44]], "#2f7dab", "#bfe8fb"], [[[.10, .10], [.10, -.25], [.02, -.56], [-.30, -.50]], "#c9564a", "#ffd9cc"], [[[-.42, -.46], [-.36, -.36], [-.33, -.3], [-.27, -.16]], "#2f7dab", "#bfe8fb"], [[[.46, -.20], [.40, -.20], [.34, -.18], [.27, -.16]], "#c9564a", "#ffd9cc"]];
      J.slice(2).forEach(j => pipa(j[0], j[1])); ruang(-.23, -.12, .17, .15, .2, B, serambi); ruang(.23, -.12, .16, .14, -.2, M, serambi); ruang(-.13, .19, .17, .25, -.28, B, bilik); ruang(.13, .20, .19, .28, .3, M, bilik); c.globalAlpha = .92; J.slice(0, 2).forEach(j => pipa(j[0], j[1])); c.globalAlpha = 1;
      J.forEach(([P, , w1], j) => { for (let i = 0; i < 7; i++) { const lalu = Math.floor(x.f), e = j < 2 ? Math.min(1, Math.max(0, (f - .2) / .3)) : f, u = ((i / 7) + (lalu + e) * .43) % 1, v = 1 - u, q = [0, 1].map(k => v ** 3 * P[0][k] + 3 * v * v * u * P[1][k] + 3 * v * u * u * P[2][k] + u ** 3 * P[3][k]); c.fillStyle = w1; c.beginPath(); c.arc(...K(...q), s * .013, 0, 7); c.fill(); } });
      if (h > 200) { const u = Math.max(12, s * .042); for (const [n, X, Y] of [["Serambi kanan", -.36, -.02], ["Serambi kiri", .36, -.02], ["Bilik kanan", -.17, .27], ["Bilik kiri", .17, .27]]) { const p = K(X, Y); c.shadowColor = "rgba(0,0,0,.7)"; c.shadowBlur = 6; tulis(c, n, p[0], p[1], u, "#fff", "center"); c.shadowBlur = 0; } }
      const yb = h * .9, ecg = p => { p = ((p % 1) + 1) % 1; const g = (m, l, k) => k * Math.exp(-(((p - m) / l) ** 2)); return g(.08, .03, .16) - g(.195, .012, .16) + g(.22, .013, 1) - g(.25, .013, .26) + g(.45, .045, .26); };
      c.strokeStyle = AM; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i <= 300; i++) { const u = i / 300; c.lineTo(w * (.07 + .86 * u), yb - ecg(x.f - (1 - u) * 4 * a.bpm / 60) * h * .09); } c.stroke();
    },
    molekul(c, w, h, t, a, x) {
      const M = [[["#ff7a66", .42, 0, 0, 0, "O"], ["#f3f8fb", .27, -.76, -.59, 0, "H"], ["#f3f8fb", .27, .76, -.59, 0, "H"]], [["#5b6b78", .40, 0, 0, 0, "C"], ["#ff7a66", .40, -1.16, 0, 0, "O"], ["#ff7a66", .40, 1.16, 0, 0, "O"]], [["#5b6b78", .42, 0, 0, 0, "C"], ...[[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map(v => ["#f3f8fb", .27, ...v.map(q => q * .6), "H"])]][a.mol | 0];
      const K = R3.kamera((x.az || 0) + t * .35, .25 + (x.el || 0), 4.2, w, h, [0, a.mol ? 0 : -.2, 0], 1.3), A = R3.adegan(c, K);
      M.slice(1).forEach(m => { const u = m.slice(2, 5); if (+a.mol === 1) for (const d of [-.09, .09]) A.garis([0, d, 0], [u[0], d, 0], "#dfeaf0", .07); else A.garis([0, 0, 0], u, "#dfeaf0", .13); }); for (const m of M) { A.bola(m.slice(2, 5), m[1], m[0]); A.teks([m[2], m[3], m[4]], m[5], .26, m[0] === "#f3f8fb" ? "#14222b" : "#ffffff", m[1] + .3); }
      A.gambar(); if (h > 200) tulis(c, ["H₂O, 104,5°", "CO₂, 180°", "CH₄, 109,5°"][a.mol | 0], w / 2, h * .93, 17, "#fff", "center");
    },
    parabola(c, w, h, t, a, x) {
      const g = 9.8, th = a.sudut * Math.PI / 180, v = a.laju, R = v * v * Math.sin(2 * th) / g, T = 2 * v * Math.sin(th) / g, m = Math.min(w * .86 / 52, h * .72 / 24), x0 = w * .07, y0 = h * .82, P = s => [x0 + v * Math.cos(th) * s * m, y0 - (v * Math.sin(th) * s - g * s * s / 2) * m];
      c.fillStyle = "rgba(159,216,236,.10)"; c.fillRect(0, y0, w, h - y0); c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y0); c.lineTo(w, y0); c.stroke();
      for (let k = 0; k <= 50; k += 10) { c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(x0 + k * m, y0, 1.5, 6); if (h > 200) tulis(c, k ? k + " m" : "0", x0 + k * m, y0 + 22, 13, "rgba(255,255,255,.75)", "center"); }
      const kena = Math.abs(R - 25) < 1; for (const [r, w1] of [[1.6, kena ? "#9ff0c4" : AM], [.9, "#fff"]]) { c.fillStyle = w1; c.beginPath(); c.ellipse(x0 + 25 * m, y0, r * m, r * m * .32, 0, 0, 7); c.fill(); }
      c.strokeStyle = "rgba(159,216,236,.8)"; c.lineWidth = 2; c.setLineDash([5, 7]); c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(...P(T * i / 60)); c.stroke(); c.setLineDash([]);
      const u = Math.min(T, (t * 1.4) % (T + .9)), b = P(u); c.strokeStyle = AM; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(th) * 3 * m, y0 - Math.sin(th) * 3 * m); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(b[0], b[1] - 4, Math.max(4, m * .55), 0, 7); c.fill();
      if (h > 200) tulis(c, `Jarak ${id(R, 1)} m` + (kena ? ", tepat sasaran" : ""), w * .93, h * .12, 17, kena ? "#9ff0c4" : "#fff", "right");
    },
    bulan(c, w, h, t, a) {
      const k = a.hari / 29.53, s = Math.min(w * .5, h) , cx = w * .28, cy = h * .47, R = s * .30, al = k * tau, terang = (1 - Math.cos(al)) / 2;
      c.fillStyle = "rgba(255,214,140,.16)"; for (let i = 0; i < 6; i++) { const y = cy + (i - 2.5) * R * .5; c.fillRect(w * .015, y, w * .05, 2); }
      const g = c.createLinearGradient(0, 0, w * .1, 0); g.addColorStop(0, "rgba(255,196,110,.75)"); g.addColorStop(1, "rgba(255,196,110,0)"); c.fillStyle = g; c.fillRect(0, cy - R * 1.6, w * .1, R * 3.2);
      c.strokeStyle = "rgba(159,216,236,.6)"; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
      const separuh = (x, y, r, w1, w2) => { c.fillStyle = w2; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = w1; c.beginPath(); c.arc(x, y, r, Math.PI / 2, Math.PI * 1.5); c.fill(); };
      separuh(cx, cy, s * .085, "#5db4e6", "#173a52"); separuh(cx - Math.cos(al) * R, cy + Math.sin(al) * R, s * .038, "#f4efe2", "#4a5058");   // Matahari di kiri; berputar berlawanan jarum jam dilihat dari utara
      const mx = w * .73, my = cy, r = s * .27; c.save(); c.beginPath(); c.arc(mx, my, r, 0, 7); c.clip(); c.fillStyle = "#23292f"; c.fillRect(mx - r, my - r, 2 * r, 2 * r);
      const e = Math.cos(al), kanan = k < .5 ? 1 : -1; c.fillStyle = "#f1ebdc"; c.beginPath(); for (let i = 0; i <= 40; i++) { const b = -Math.PI / 2 + i / 40 * Math.PI; c.lineTo(mx + kanan * r * Math.cos(b), my + r * Math.sin(b)); } for (let i = 40; i >= 0; i--) { const b = -Math.PI / 2 + i / 40 * Math.PI; c.lineTo(mx + kanan * r * Math.cos(b) * e, my + r * Math.sin(b)); } c.fill();
      c.fillStyle = "rgba(70,72,78,.24)"; for (const [X, Y, q] of [[-.3, -.35, .26], [.1, -.45, .17], [.35, -.15, .2], [-.45, .05, .24], [.05, .1, .13], [-.15, .55, .1], [.4, .35, .09]]) { c.beginPath(); c.arc(mx + X * r, my + Y * r, q * r, 0, 7); c.fill(); } c.restore();
      if (h > 200) { const N = ["Bulan baru", "Sabit awal", "Paruh awal", "Cembung awal", "Purnama", "Cembung akhir", "Paruh akhir", "Sabit akhir"][Math.round(k * 8) % 8]; tulis(c, N, mx, my + r + 34, 18, "#fff", "center"); tulis(c, `${id(terang * 100)}% terang`, mx, my + r + 56, 14, "rgba(255,255,255,.75)", "center"); tulis(c, "Bumi", cx, cy + s * .085 + 18, 13, "rgba(255,255,255,.8)", "center"); tulis(c, "Matahari", w * .02, cy + R * 1.6 + 20, 13, AM); }
    }
  };
  const gambar = (cv, nama, a, t, x) => { const d = Math.min(devicePixelRatio, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); latar(c, w, h); S[nama](c, w, h, t, a, x); };
  return { gambar, latar };
})();
