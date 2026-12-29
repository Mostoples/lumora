"""Poster dan brosur menjadi PDF siap cetak dan PNG pratinjau. Gambar diambil dari render Blender di cetak/gambar/."""
import pathlib, segno
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).parent.resolve(); segno.make("https://lumora-id.web.app", error="m").save(str(A / "gambar/qr.svg"), border=0, dark="#14222b", scale=4)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for n, w, h, k in (("poster", 420, 594, 1), ("brosur", 297, 210, 2)):
        g = b.new_page(viewport={"width": round(w * 96 / 25.4), "height": round(h * k * 96 / 25.4)}); g.goto((A / f"{n}.html").as_uri()); g.evaluate("document.fonts.ready"); g.wait_for_timeout(800)
        print(n, "teks keluar panel:", g.evaluate("[...document.querySelectorAll('.p')].filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).map(e=>e.innerText.slice(0,30))")); g.screenshot(path=str(A / f"{n}.png")); g.pdf(path=str(A / f"{n}.pdf"), prefer_css_page_size=True, print_background=True)
