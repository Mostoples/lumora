// Studio adegan: susun hologram 3D, seret untuk memindah, bagikan lewat tautan.
window.STUDIO = (() => {
  const JENIS = { bola: "Bola", bintang: "Bintang", planet: "Planet bercincin", orbit: "Garis orbit", balok: "Kubus", limas: "Piramida", panah: "Panah", teks: "Tulisan" };
  const WARNA = ["#9fd8ec", "#5db4e6", "#ffb870", "#ff7a66", "#9ff0c4", "#c7b5ff", "#f3f8fb", "#e0b27a"], GERAK = { diam: "Diam", putar: "Berputar", orbit: "Mengorbit" };
  const o = (t, x, y, z, s, w, g = "diam", n = "") => ({ t, x, y, z, s, w, g, n });
  const CONTOH = {
    kosong: ["Adegan kosong", []],
    surya: ["Tata surya mini", [o("bintang", 0, .7, 0, 1, "#ffb870"), o("orbit", 0, .7, 0, 2, "#9fd8ec"), o("orbit", 0, .7, 0, 3.1, "#9fd8ec"), o("bola", 1, .7, 0, .42, "#5db4e6", "orbit", "Bumi"), o("planet", -1.1, .7, 1.1, .6, "#e0b27a", "orbit", "Saturnus")]],
    gaya: ["Gaya pada balok", [o("balok", 0, .5, 0, 1, "#5db4e6"), o("panah", 1.35, .5, 0, 1, "#ffb870", "diam", "F"), o("teks", 0, 1.5, 0, .8, "#f3f8fb", "diam", "F = m · a")]]
  };
  const posisi = (q, t) => { if (q.g !== "orbit") return [q.x, q.y, q.z]; const r = Math.hypot(q.x, q.z), a = Math.atan2(q.z, q.x) + t * .9 / Math.max(.45, r) ** 1.5; return [Math.cos(a) * r, q.y, Math.sin(a) * r]; };
  function lukis(c, w, h, t, d, k, pilih, polos) {
    const K = R3.kamera(k.az, k.el, k.d, w, h, [0, .55, 0]), A = R3.adegan(c, K);
    if (!polos) { for (let i = -3; i <= 3; i++) { A.garis([i, 0, -3], [i, 0, 3], "#9fd8ec", .006, i ? .16 : .34); A.garis([-3, 0, i], [3, 0, i], "#9fd8ec", .006, i ? .16 : .34); } }
    for (const q of d) {
      const p = posisi(q, t), a = q.g === "putar" ? t * .8 : 0, r = q.s * .5; if (q.t !== "orbit" && q.t !== "teks") A.bayang(p, r * .8);
      if (q.t === "bola") A.bola(p, r, q.w); if (q.t === "bintang") A.bola(p, r, q.w, true); if (q.t === "planet") { A.bola(p, r * .62, q.w); A.cincin(p, r * .95, "#f0dcb8", .42, .035, a); A.cincin(p, r * 1.12, "#d9c096", .42, .025, a); }
      if (q.t === "orbit") A.cincin(p, r, q.w, 0, .016); if (q.t === "balok") A.balok(p, q.s, q.w, a); if (q.t === "limas") A.limas(p, q.s, q.w, a);
      if (q.t === "panah") { const C = Math.cos(a), S = Math.sin(a), P = u => [p[0] + C * u, p[1], p[2] + S * u]; A.garis(P(-r), P(r), q.w, .09, 1); for (const v of [.16, -.16]) A.garis(P(r), [P(r - .22)[0], p[1] + v * Math.min(1.4, q.s), P(r - .22)[2]], q.w, .09, 1); }
      if (q.t === "teks") A.teks(p, q.n || "Tulisan", q.s * .42, q.w); else if (q.n) A.teks([p[0], p[1] + r + .2, p[2]], q.n, .2);
      if (q === pilih) A.cincin([p[0], Math.max(.01, p[1] - (q.t === "orbit" ? 0 : r)), p[2]], Math.max(.3, r * 1.3), "#ffffff", 0, .02);
    }
    A.gambar(); return K;
  }
  return { JENIS, WARNA, GERAK, CONTOH, posisi, lukis, baru: (t, n) => o(t, ((n * .7) % 2.8) - 1.4, t === "teks" ? 1.3 : .6, ((n * 1.1) % 2) - 1, t === "orbit" ? 2.4 : .8, WARNA[n % WARNA.length], "diam", t === "teks" ? "Tulisan" : "") };
})();
