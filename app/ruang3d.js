// Perender hologram kecil di atas canvas 2D: bola, balok, piramida, cincin, garis, teks. Dipakai simulasi molekul dan studio Kreasi.
window.R3 = (() => {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sat = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), camp = (h, k, t = 255) => rgb(h).map(v => Math.round(v + (t - v) * k)).join(), rona = (h, a) => `rgba(${rgb(h).join()},${a})`;
  function kamera(az, el, d, w, h, T = [0, .5, 0], F = 1.25) {
    const C = [T[0] + d * Math.cos(el) * Math.sin(az), T[1] + d * Math.sin(el), T[2] + d * Math.cos(el) * Math.cos(az)], f = sat(sub(T, C)), r = sat(cr(f, [0, 1, 0])), u = cr(r, f), k = Math.min(w, h) * F, cx = w / 2, cy = h / 2;
    return { k, p(q) { const v = sub(q, C), z = Math.max(.05, dot(v, f)); return [cx + k * dot(v, r) / z, cy - k * dot(v, u) / z, k / z, z]; },
      lantai(x, y, h0) { const D = [0, 1, 2].map(i => f[i] + r[i] * (x - cx) / k - u[i] * (y - cy) / k); if (Math.abs(D[1]) < 1e-4) return null; const t = (h0 - C[1]) / D[1]; return t > 0 && t < 60 ? [C[0] + D[0] * t, h0, C[2] + D[2] * t] : null; } };
  }
  function adegan(c, K) {
    const L = [], tambah = (z, g) => L.push([z, g]), jalur = P => { c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
    const A = {
      bola(q, r, w, terang) { const [x, y, s, z] = K.p(q), R = Math.max(1, r * s); tambah(z, () => {
        if (terang) { const g = c.createRadialGradient(x, y, R * .6, x, y, R * 2.6); g.addColorStop(0, rona(w, .55)); g.addColorStop(1, rona(w, 0)); c.fillStyle = g; c.fillRect(x - R * 2.6, y - R * 2.6, R * 5.2, R * 5.2); }
        const g = c.createRadialGradient(x - R * .38, y - R * .42, R * .06, x, y, R); g.addColorStop(0, `rgb(${camp(w, terang ? .85 : .65)})`); g.addColorStop(.5, w); g.addColorStop(1, `rgb(${camp(w, terang ? .1 : .62, 8)})`); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.strokeStyle = `rgba(${camp(w, .6)},.55)`; c.lineWidth = 1; c.stroke(); }); },
      garis(a, b, w, t = .02, al = .9) { const p = K.p(a), q = K.p(b); tambah((p[3] + q[3]) / 2, () => { c.strokeStyle = rona(w, al); c.lineWidth = Math.max(1, t * (p[2] + q[2]) / 2); c.lineCap = "round"; jalur([p, q]); c.stroke(); }); },
      muka(P, w) { const Q = P.map(K.p), n = sat(cr(sub(P[1], P[0]), sub(P[2], P[0]))), k = .25 + .5 * Math.abs(dot(n, [.36, .8, .48])); tambah(Q.reduce((s, q) => s + q[3], 0) / Q.length, () => { jalur(Q); c.closePath(); c.fillStyle = rona(w, k * .72); c.fill(); c.strokeStyle = `rgba(${camp(w, .55)},.9)`; c.lineWidth = 1.4; c.lineJoin = "round"; c.stroke(); }); },
      cincin(q, r, w, miring = 0, t = .02, putar = 0) { const N = 56, P = Array.from({ length: N + 1 }, (_, i) => { const a = i / N * 6.2832 + putar, x = Math.cos(a) * r, z = Math.sin(a) * r; return [q[0] + x, q[1] + z * Math.sin(miring), q[2] + z * Math.cos(miring)]; }); for (let i = 0; i < N; i++) A.garis(P[i], P[i + 1], w, t); },
      balok(q, s, w, a = 0) { const C = Math.cos(a) * s, S = Math.sin(a) * s, X = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [q[0] + (x * C - z * S) / 2, q[2] + (x * S + z * C) / 2]), B = X.map(v => [v[0], q[1] - s / 2, v[1]]), T = X.map(v => [v[0], q[1] + s / 2, v[1]]); A.muka(T, w); A.muka(B, w); for (let i = 0; i < 4; i++) A.muka([B[i], B[(i + 1) % 4], T[(i + 1) % 4], T[i]], w); },
      limas(q, s, w, a = 0) { const C = Math.cos(a) * s, S = Math.sin(a) * s, B = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [q[0] + (x * C - z * S) / 2, q[1] - s / 2, q[2] + (x * S + z * C) / 2]), T = [q[0], q[1] + s / 2, q[2]]; A.muka(B, w); for (let i = 0; i < 4; i++) A.muka([B[i], B[(i + 1) % 4], T], w); },
      teks(q, t, s, w = "#ffffff", dekat = .05) { const [x, y, k, z] = K.p(q); tambah(z - dekat, () => { c.font = `600 ${Math.max(11, Math.min(90, s * k))}px Familjen,system-ui`; c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = "rgba(5,12,18,.8)"; c.shadowBlur = 8; c.fillStyle = w; c.fillText(t, x, y); c.shadowBlur = 0; }); },
      bayang(q, r) { const [x, y, s, z] = K.p([q[0], 0, q[2]]), [, y2] = K.p([q[0], 0, q[2] + r]); tambah(z + 50, () => { c.fillStyle = "rgba(2,8,12,.34)"; c.beginPath(); c.ellipse(x, y, r * s, Math.max(1, Math.abs(y2 - y)), 0, 0, 7); c.fill(); }); },
      gambar() { L.sort((a, b) => b[0] - a[0]); for (const l of L) l[1](); }
    };
    return A;
  }
  return { kamera, adegan, rona };
})();
