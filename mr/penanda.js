// Pelacak penanda LUMORA: kotak hitam berisi kode 4 x 4. Menghasilkan posisi dan arah penanda terhadap kamera (6 derajat bebas).
// Berjalan di Worker supaya gambar tetap mulus. Koordinat: x kanan, y atas, z menghadap pembaca; ukuran dalam meter.
const Penanda = (() => {
  const KODE = [21222, 35119, 10810], bit = (a, b) => { let x = a ^ b, n = 0; while (x) { x &= x - 1; n++; } return n; }, putar = c => { let o = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (c >> (15 - (y * 4 + x)) & 1) o |= 1 << (15 - (x * 4 + 3 - y)); return o; };   // searah jarum jam
  let I, B, C;
  const ambil = (g, w, h, x, y) => { if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return -1; const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * w + i; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + w] * (1 - u) + g[k + w + 1] * u) * v; };
  function homografi(s) {   // persegi satuan (0..1, y ke bawah) ke empat sudut
    const [[a, b], [c, d], [e, f], [g, h]] = s, X = a - c + e - g, Y = b - d + f - h, x1 = c - e, x2 = g - e, y1 = d - f, y2 = h - f, D = x1 * y2 - x2 * y1, p = (X * y2 - x2 * Y) / D, q = (x1 * Y - X * y1) / D;
    return [c - a + p * c, g - a + q * g, a, d - b + p * d, h - b + q * h, b, p, q, 1];
  }
  const kena = (H, u, v) => { const z = H[6] * u + H[7] * v + 1; return [(H[0] * u + H[1] * v + H[2]) / z, (H[3] * u + H[4] * v + H[5]) / z]; };
  function halus(g, w, h, s) {   // tepi subpiksel: cari gradien terkuat tegak lurus sisi, cocokkan garis, potongkan
    const G = []; for (let i = 0; i < 4; i++) {
      const a = s[i], b = s[(i + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L, R = Math.min(4, Math.max(2, L * .05)), P = [];
      for (let k = 1; k < 20; k++) { const t = .06 + .88 * k / 20, x = a[0] + dx * t, y = a[1] + dy * t; let m = 0, r0 = 0, e = []; for (let r = -R; r <= R; r += .5) { const p = ambil(g, w, h, x + nx * (r + .7), y + ny * (r + .7)), q = ambil(g, w, h, x + nx * (r - .7), y + ny * (r - .7)), d = p < 0 || q < 0 ? 0 : Math.abs(p - q); e.push(d); if (d > m) { m = d; r0 = e.length - 1; } } if (m < 12) continue; const l = e[r0 - 1] ?? 0, n = e[r0 + 1] ?? 0, u = l - 2 * m + n, r = -R + .5 * (r0 + (u ? .5 * (l - n) / u : 0)); P.push([x + nx * r, y + ny * r]); }
      if (P.length < 8) return s; let A; for (let ulang = 0, Q = P; ulang < 2; ulang++) { let mx = 0, my = 0, xx = 0, xy = 0, yy = 0; for (const [x, y] of Q) { mx += x / Q.length; my += y / Q.length; } for (const [x, y] of Q) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; } const th = .5 * Math.atan2(2 * xy, xx - yy); A = [-Math.sin(th), Math.cos(th), 0]; A[2] = A[0] * mx + A[1] * my; Q = P.filter(p => Math.abs(A[0] * p[0] + A[1] * p[1] - A[2]) < .6); if (Q.length < 6) break; } G.push(A);
    }
    return s.map((p, i) => { const a = G[(i + 3) % 4], b = G[i], D = a[0] * b[1] - a[1] * b[0]; if (Math.abs(D) < .05) return p; const q = [(a[2] * b[1] - a[1] * b[2]) / D, (a[0] * b[2] - a[2] * b[0]) / D]; return Math.hypot(q[0] - p[0], q[1] - p[1]) < 6 ? q : p; });
  }
  function deteksi(g, w, h) {
    const n = w * h; if (I?.length !== (w + 1) * (h + 1)) { I = new Uint32Array((w + 1) * (h + 1)); B = new Uint8Array(n); C = new Int32Array(8192); } const W = w + 1;
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s; } }
    const r = Math.max(8, w >> 4); for (let y = 0; y < h; y++) { const a = Math.max(0, y - r), b = Math.min(h, y + r + 1); for (let x = 0; x < w; x++) { const c = Math.max(0, x - r), d = Math.min(w, x + r + 1); B[y * w + x] = (g[y * w + x] + 6) * (b - a) * (d - c) < I[b * W + d] - I[a * W + d] - I[b * W + c] + I[a * W + c] ? 1 : 0; } }
    for (let x = 0; x < w; x++) B[x] = B[n - 1 - x] = 0; for (let y = 0; y < h; y++) B[y * w] = B[y * w + w - 1] = 0; const D = [1, 1 + w, w, w - 1, -1, -1 - w, -w, 1 - w], ada = [];
    for (let i = w + 1; i < n - w; i++) {
      if (B[i] !== 1 || B[i - 1]) continue; let p = i, d = 7, k = 0; do { C[k++] = p; B[p] = 2; let j = 0, e; for (; j < 8; j++) { e = (d + 6 + j) % 8; if (B[p + D[e]]) break; } if (j === 8) break; p += D[e]; d = e; } while (p !== i && k < 8192); if (k < 56 || k >= 8192) continue;
      const X = j => C[j] % w, Y = j => (C[j] / w) | 0; let mx = 0, my = 0; for (let j = 0; j < k; j++) { mx += X(j); my += Y(j); } mx /= k; my /= k; let a = 0, m = -1; for (let j = 0; j < k; j++) { const q = (X(j) - mx) ** 2 + (Y(j) - my) ** 2; if (q > m) { m = q; a = j; } } let c = 0; m = -1; for (let j = 0; j < k; j++) { const q = (X(j) - X(a)) ** 2 + (Y(j) - Y(a)) ** 2; if (q > m) { m = q; c = j; } }
      const jauh = (u, v) => { const x = X(u), y = Y(u), dx = X(v) - x, dy = Y(v) - y, L = Math.hypot(dx, dy) || 1; let m = -1, o = u; for (let j = u; j !== v; j = (j + 1) % k) { const q = Math.abs((X(j) - x) * dy - (Y(j) - y) * dx) / L; if (q > m) { m = q; o = j; } } return [o, m]; };
      const [b] = jauh(a, c), [e] = jauh(c, a), S = [a, b, c, e]; if (new Set(S).size < 4) continue; const tol = 1.8 + k * .006; if (S.some((u, j) => jauh(u, S[(j + 1) % 4])[1] > tol)) continue;
      let s = S.map(j => [X(j), Y(j)]), L = 0; s.forEach((u, j) => { const v = s[(j + 1) % 4]; L += u[0] * v[1] - v[0] * u[1]; }); if (Math.abs(L) < 360) continue; if (L < 0) s = [s[0], s[3], s[2], s[1]];
      s = halus(g, w, h, s); const H = homografi(s), v = []; let lo = 255, hi = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { let q = 0; for (const [ox, oy] of [[0, 0], [.2, .2], [-.2, .2], [.2, -.2], [-.2, -.2]]) { const u = kena(H, (x + .5 + ox) / 6, (y + .5 + oy) / 6); q += Math.max(0, ambil(g, w, h, u[0], u[1])) / 5; } v.push(q); lo = Math.min(lo, q); hi = Math.max(hi, q); }
      if (hi - lo < 34) continue; const t = (lo + hi) / 2; let salah = 0, z = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const p = v[y * 6 + x] > t; if (!x || !y || x === 5 || y === 5) salah += p; else z = z << 1 | p; } if (salah > 1) continue;
      let best = null; for (let id = 0; id < KODE.length; id++) { let q = KODE[id]; for (let o = 0; o < 4; o++) { const e2 = bit(q, z); if (e2 <= 1 && (!best || e2 < best.e)) best = { id, o, e: e2 }; q = putar(q); } } if (!best) continue;
      ada.push({ id: best.id, luas: Math.abs(L) / 2, sudut: [0, 1, 2, 3].map(j => s[(j + best.o) % 4]) });   // kiri atas, kanan atas, kanan bawah, kiri bawah menurut penanda
    }
    return ada.sort((a, b) => b.luas - a.luas);
  }
  /* pose dari empat sudut: tebakan homografi, lalu Gauss-Newton; kedua kemungkinan arah dibandingkan */
  const X3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], N3 = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, D3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const eksp = (r, R) => { const a = Math.hypot(...r); if (a < 1e-9) return R; const k = r.map(v => v / a), c = Math.cos(a), s = Math.sin(a); return R.map(v => { const x = X3(k, v), d = D3(k, v) * (1 - c); return v.map((q, i) => q * c + x[i] * s + k[i] * d); }); };   // R disimpan sebagai tiga kolom
  function sesuaikan(R, t, P, Q) {
    const sisa = (R, t) => { const e = []; P.forEach(([x, y], i) => { const X = [0, 1, 2].map(j => R[0][j] * x + R[1][j] * y + t[j]), d = Math.max(1e-3, -X[2]); e.push(X[0] / d - Q[i][0], X[1] / d - Q[i][1]); }); return e; }; let e = sisa(R, t), E = e.reduce((a, v) => a + v * v, 0), la = 1e-6;
    for (let it = 0; it < 14; it++) { const J = [], h = 1e-5; for (let k = 0; k < 6; k++) { const r = [0, 0, 0], u = [...t]; k < 3 ? r[k] = h : u[k - 3] += h; const f = sisa(k < 3 ? eksp(r, R) : R, u); J.push(f.map((v, i) => (v - e[i]) / h)); }
      const A = J.map((a, i) => [...J.map((b, j) => a.reduce((s, v, q) => s + v * b[q], 0) + (i === j ? la : 0)), -a.reduce((s, v, q) => s + v * e[q], 0)]); for (let i = 0; i < 6; i++) { let p = i; for (let j = i + 1; j < 6; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;[A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-14) return { R, t, E }; for (let j = 0; j < 6; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let q = i; q < 7; q++) A[j][q] -= f * A[i][q]; } }
      const d = A.map((a, i) => a[6] / a[i]), R2 = eksp(d.slice(0, 3), R), t2 = t.map((v, i) => v + d[3 + i]), e2 = sisa(R2, t2), E2 = e2.reduce((a, v) => a + v * v, 0); if (E2 < E) { const selesai = E - E2 < 1e-14; R = R2; t = t2; e = e2; E = E2; la *= .3; if (selesai) break; } else la = la * 10 + 1e-7; } return { R, t, E };
  }
  function pose(sudut, fx, fy, cx, cy, sisi) {
    const Q = sudut.map(([u, v]) => [(u - cx) / fx, -(v - cy) / fy]), s = sisi / 2, P = [[-s, s], [s, s], [s, -s], [-s, -s]], H = homografi(Q), a = 1 / sisi, h1 = [H[0] * a, H[3] * a, H[6] * a], h2 = [-H[1] * a, -H[4] * a, -H[7] * a], c = kena(H, .5, .5), z = H[6] * .5 + H[7] * .5 + 1, h3 = [c[0] * z, c[1] * z, z], l = (Math.hypot(...h1) + Math.hypot(...h2)) / 2 * Math.sign(z), B = v => [v[0] / l, v[1] / l, -v[2] / l];
    const r1 = N3(B(h1)), b2 = B(h2), k = D3(r1, b2), r2 = N3(b2.map((v, i) => v - k * r1[i])), t = B(h3), A = sesuaikan([r1, r2, X3(r1, r2)], t, P, Q), v = N3(A.t), n = A.R[2], m = v.map((q, i) => 2 * D3(n, v) * q - n[i]), as = X3(n, m), sn = Math.hypot(...as);
    let Z = null; if (sn > .02) Z = sesuaikan(eksp(as.map(q => q / sn * Math.atan2(sn, D3(n, m))), A.R), A.t, P, Q); const kandidat = [A, Z].filter(q => q && q.R[2][2] > .05 && q.t[2] < 0).sort((a, b) => a.E - b.E); if (!kandidat.length) return null; const [p, q] = kandidat; return { R: p.R, t: p.t, galat: Math.sqrt(p.E / 8), lain: q && q.E < p.E * 3 + 1e-9 ? { R: q.R, t: q.t } : null };
  }
  return { deteksi, pose, KODE };
})();
if (typeof WorkerGlobalScope !== "undefined") onmessage = ({ data: d }) => { const g = new Uint8Array(d.g), a = Penanda.deteksi(g, d.w, d.h).map(m => ({ id: m.id, sudut: m.sudut, ...Penanda.pose(m.sudut, d.fx, d.fy, d.cx, d.cy, d.sisi) })).filter(m => m.t); postMessage({ a, no: d.no, g: d.g }, [d.g]); };
