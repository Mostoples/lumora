"""Render kelas menjadi gambar web ringan + peta kedalaman lossless. python alat/pelat.py <folder render>"""
import sys, os, pathlib
from PIL import Image, ImageFilter
R, A = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parents[1]
for n, q in (("web", 82), ("hp", 80)):
    i = Image.open(R / f"{n}.png").convert("RGB"); i = i if n == "hp" else i.resize((2200, 1238), 3); i.save(A / f"assets/kelas-{n}.webp", quality=q, method=6)
    r, g, b = Image.open(R / f"{n}-peta.png").convert("RGB").split(); r = r.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(2.2)); g = g.filter(ImageFilter.GaussianBlur(.8)); Image.merge("RGB", (r, g, b)).save(A / f"assets/kelas-{n}-peta.webp", lossless=True, method=6)
    print(n, [os.path.getsize(A / f"assets/kelas-{n}{s}.webp") // 1024 for s in ("", "-peta")], "KB")
h = Image.open(R / "hp.png").convert("RGB"); h.resize((720, 1466), 3).save(A / "app/latar.webp", quality=78, method=6); h.resize((540, 1100)).filter(ImageFilter.GaussianBlur(16)).save(A / "app/kabur.webp", quality=70)
Image.open(R / "web.png").convert("RGB").resize((1200, 675), 3).crop((0, 22, 1200, 652)).save(A / "assets/bagikan.jpg", quality=84)
