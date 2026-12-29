"""Menggabungkan lima adegan Blender, teks, dan suara menjadi iklan 15 detik. python film/gabung.py <folder render>"""
import sys, subprocess, pathlib, tempfile
from playwright.sync_api import sync_playwright
R, A = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(__file__).parent.resolve(); X = pathlib.Path(tempfile.mkdtemp()); font = (A.parent / "assets/familjen-grotesk.woff2").as_uri()
TEKS = [(.7, 3.6, "<h1>Kelas yang sama.</h1>"), (4.4, 6.7, "<h1>LUMORA</h1><p>Kacamata mixed reality</p>"), (8.0, 9.85, "<h1>Masuk ke<br>dalam materi.</h1>"), (10.3, 12.8, "<h1>Menyesuaikan<br>saat Anda lelah.</h1>"), (13.7, 15.0, "<div class=c><h1>LUMORA</h1><p>lumora-id.web.app</p></div>")]
with sync_playwright() as p:
    g = p.chromium.launch(channel="chrome").new_page(viewport={"width": 1920, "height": 1080})
    for i, (_, _, h) in enumerate(TEKS):
        bg = "background:radial-gradient(75% 80% at 0% 100%,rgb(10 16 23/.72),transparent)" if i < 4 else "background:linear-gradient(to top,rgb(10 16 23/.8),transparent 52%)"
        (X / f"{i}.html").write_text(f"<meta charset=utf8><style>@font-face{{font-family:F;src:url({font});font-weight:400 700}}*{{margin:0}}body{{height:1080px;{bg};color:#fff;font-family:F;position:relative}}body>*{{position:absolute}}.t,.c{{left:84px;bottom:76px}}h1{{font-weight:500;font-size:104px;line-height:1;letter-spacing:-.035em}}p{{font-size:38px;margin-top:18px}}.c{{left:0;right:0;bottom:120px;text-align:center}}</style>" + (h if "class=c" in h else f"<div class=t>{h}</div>"), encoding="utf8"); g.goto((X / f"{i}.html").as_uri()); g.evaluate("document.fonts.ready"); g.wait_for_timeout(200); g.screenshot(path=str(X / f"{i}.png"), omit_background=True)
subprocess.run([sys.executable, str(A / "suara.py")], check=True); I, f = [], []
for k in range(1, 6): I += ["-framerate", "24", "-i", str(R / f"s{k}" / "%04d.png")]
for i in range(5): I += ["-loop", "1", "-framerate", "24", "-t", "15", "-i", str(X / f"{i}.png")]
f.append("".join(f"[{k}:v]setsar=1,format=yuv444p[v{k}];" for k in range(5)) + "[v0][v1][v2][v3][v4]concat=n=5:v=1,noise=alls=3:allf=t[b0]")
for i, (a, z, _) in enumerate(TEKS): f.append(f"[{5 + i}:v]format=rgba,fade=in:st={a}:d=0.45:alpha=1" + (f",fade=out:st={z - .35:.2f}:d=0.35:alpha=1" if z < 15 else "") + f"[t{i}];[b{i}][t{i}]overlay=enable='between(t,{a},{z})'[b{i + 1}]")
f.append("[b5]fade=in:d=0.35[v]")
subprocess.run(["ffmpeg", "-y", "-v", "error", *I, "-i", str(A / "suara.wav"), "-filter_complex", ";".join(f), "-map", "[v]", "-map", "10:a", "-t", "15", "-r", "24", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "48000", "-movflags", "+faststart", str(A / "lumora-iklan-15-detik.mp4")], check=True)
