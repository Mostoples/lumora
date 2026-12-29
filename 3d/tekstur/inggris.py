"""Versi Inggris tekstur layar kelas, untuk film. python 3d/tekstur/inggris.py"""
import pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
D = pathlib.Path(__file__).parent.resolve(); F = (D.parents[1] / "assets/familjen-grotesk.woff2").as_uri()
# (x, y, lebar, tinggi) ditutup warna sekitarnya, lalu teks baru: (x, garis tengah y, ukuran, tebal, warna, rata, isi)
G = {"depan": ([(1122, 190, 260, 150)], [(1129, 229, 62, 600, "#14303c", "l", "Concave"), (1129, 298, 62, 600, "#14303c", "l", "mirror")]),
     "kanan": ([(150, 478, 170, 48), (480, 478, 160, 48), (487, 336, 144, 48), (800, 478, 180, 48), (60, 604, 380, 220)], [(229, 500, 31, 400, "#b9cbd4", "c", "Pulse"), (559, 500, 31, 400, "#b9cbd4", "c", "State"), (559, 360, 48, 600, "#eef6fa", "c", "Focus"), (889, 500, 31, 400, "#b9cbd4", "c", "Lesson"), (70, 635, 45, 600, "#eef6fa", "l", "Geometric optics"), (70, 700, 33, 400, "#b9cbd4", "l", "1. Concave mirror"), (70, 752, 33, 400, "#b9cbd4", "l", "2. Refraction"), (70, 804, 33, 400, "#b9cbd4", "l", "3. Virtual image")]),
     "kios": ([(30, 360, 230, 80)], [(41, 394, 52, 600, "#eef6fa", "l", "Calm")])}
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for n, (tutup, teks) in G.items():
        im = Image.open(D / f"{n}.png").convert("RGB"); w, h = im.size; t = "".join(f"<i style='left:{x}px;top:{y}px;width:{a}px;height:{c}px;background:rgb{im.getpixel((x + a // 2, y))}'></i>" for x, y, a, c in tutup)
        t += "".join(f"<b style='left:{x}px;top:{y}px;font-size:{s}px;font-weight:{q};color:{c};transform:translate({'-50%' if r == 'c' else 0},-50%)'>{k}</b>" for x, y, s, q, c, r, k in teks)
        f = D / f"_{n}.html"; f.write_text(f"<meta charset=utf8><style>@font-face{{font-family:F;src:url({F});font-weight:400 700}}*{{margin:0}}body{{width:{w}px;height:{h}px;background:url({n}.png);font-family:F;position:relative;overflow:hidden}}i,b{{position:absolute;white-space:nowrap;line-height:1}}</style>{t}", encoding="utf8")
        g = b.new_page(viewport={"width": w, "height": h}); g.goto(f.as_uri()); g.evaluate("document.fonts.ready"); g.wait_for_timeout(200); g.screenshot(path=str(D / f"{n}-en.png")); g.close(); f.unlink()
