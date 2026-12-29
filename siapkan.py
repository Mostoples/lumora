"""Menyalin hanya file situs ke folder publik/ sebelum `firebase deploy --only hosting`."""
import shutil, pathlib
A = pathlib.Path(__file__).parent; P = A / "publik"
F = ["index.html", "style.css", "main.js", "isi.js", *[f"assets/{n}" for n in ("kelas-tanpa.webp", "kelas-dengan.webp", "game.webp", "film.mp4", "profil.mp4", "profil.webp")], *[f"assets/urai/{i:02d}.webp" for i in range(40)], "brand/logo-a-pantul-teks.svg", "assets/familjen-grotesk.woff2", "assets/bagikan.jpg", "assets/kelas-gerak.mp4", *[f"assets/kelas-{n}{s}.webp" for n in ("web", "hp") for s in ("", "-peta")],
     "brand/logo-a-pantul.svg", *[f"game/{n}" for n in ("index.html", "game.css", "mesin.js", "dunia.js", "orang.js", "cerita.js", "game.js", "efek.js", "pelajaran.js", "sekolah.js")], *[f"mr/{n}" for n in ("index.html", "mr.css", "mr.js", "penanda.js")], *[f"assets/hud/{n}.mp3" for n in ("nyala", "simak", "henti", "saran", "pilih", "masuk", "lelah", "mati")], *[f"assets/cahaya-{n}.webp" for n in ("denyut", "baterai", "lelah")], "assets/mr-1.webp", "assets/mr-2.webp", "assets/contoh-suara.mp3", "brand/logo-a-pantul-teks-putih.svg", *[f"app/{n}" for n in ("index.html", "app.css", "app.js", "data.js", "ruang3d.js", "sim.js", "studio.js", "ruang.webp", "latar.webp", "latar.mp4", "kabur.webp")], *[f"app/klip/{n}.{x}" for n in ("t1", "t2", "c1", "c2", "c3", "c4", "b1", "b2", "b3") for x in ("mp4", "webp")]]
if P.exists(): shutil.rmtree(P)
for f in F: (P / f).parent.mkdir(parents=True, exist_ok=True); shutil.copy2(A / f, P / f)
print(len(F), "file,", sum((P / f).stat().st_size for f in F) // 1024, "KB")

(P / "unduh").mkdir(exist_ok=True)
for a, b in (("poster", "lumora-poster-a2"), ("brosur", "lumora-brosur"), ("penanda", "lumora-penanda")): shutil.copy2(A / f"cetak/{a}.pdf", P / f"unduh/{b}.pdf")
shutil.copy2(A / "cetak3d/LUMORA-cetak-3D-A1-mini.zip", P / "unduh/LUMORA-cetak-3D-A1-mini.zip")
