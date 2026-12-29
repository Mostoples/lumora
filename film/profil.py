"""Company profile LUMORA, 50 detik 1080p. python film/profil.py [pratinjau]  (pratinjau: adegan yang belum jadi diganti bidang gelap)"""
import sys, subprocess, pathlib, tempfile
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).parent.resolve(); R = A / "frames"; X = pathlib.Path(tempfile.mkdtemp()); PRA = "pratinjau" in sys.argv; font = (A.parent / "assets/familjen-grotesk.woff2").as_uri(); logo = (A.parent / "brand/logo-a-pantul-teks-putih.svg").as_uri()
ADEGAN = [("s1", 96), ("nyala", 132), ("s3", 72), ("t2", 108), ("c1", 60), ("b2", 72), ("denyut", 156), ("daya", 60), ("teman", 192), ("urai", 132), ("tutup", 120)]
TEKS = [(5.2, 9.2, "<h1>LUMORA</h1><p>Mixed reality smart glasses for learning</p>"), (10.2, 12.4, "<h1>Your classroom<br>becomes the lesson.</h1>"), (17.3, 19.4, "<h2>Concave mirror</h2>"), (19.8, 22.3, "<h2>Refraction</h2>"), (23.4, 28.6, "<h1>Your pulse,<br>in light.</h1>"), (29.3, 31.3, "<h1>Battery,<br>at a glance.</h1>"), (34.3, 36.6, "<q>Lumora, why is the sky blue?</q>"), (36.95, 39.4, "<q>Because air scatters blue light more than the other colors.</q>"), (40.4, 44.7, "<h1>One display.<br>One mirror.</h1>"), (46.0, 50.0, f"<div class=c><img src='{logo}'><h3>Step inside the lesson.</h3><p>lumora-id.web.app</p><small>Concept film. Holograms and sensor readings are simulated.</small></div>")]
with sync_playwright() as p:
    g = p.chromium.launch(channel="chrome").new_page(viewport={"width": 1920, "height": 1080})
    for i, (_, _, h) in enumerate(TEKS):
        c = "class=c" in h; q = h.startswith("<q>"); bg = "linear-gradient(to bottom,rgb(8 13 19/.62),rgb(8 13 19/.4) 45%,transparent 62%)" if c else "linear-gradient(to top,rgb(8 13 19/.84),transparent 38%)" if q else "radial-gradient(78% 82% at 0% 100%,rgb(8 13 19/.86),transparent)"
        (X / f"{i}.html").write_text(f"<meta charset=utf8><style>@font-face{{font-family:F;src:url({font});font-weight:400 700}}*{{margin:0}}body{{height:1080px;background:{bg};color:#fff;font-family:F;position:relative}}.t,.c{{position:absolute;left:96px;bottom:88px}}h1,h2,h3{{font-weight:500;line-height:1;letter-spacing:-.035em}}h1{{font-size:104px}}h2{{font-size:76px}}h3{{font-size:58px;letter-spacing:-.025em}}p{{font-size:38px;margin-top:20px}}.c{{left:0;right:0;bottom:auto;top:130px;text-align:center}}.c img{{height:104px;margin-bottom:30px}}.c p{{font-size:32px;margin-top:16px}}small{{display:block;font-size:22px;color:#c3d0d8;margin-top:30px}}.q{{position:absolute;left:200px;right:200px;bottom:84px;text-align:center;font-size:54px;letter-spacing:-.015em;text-wrap:balance}}q{{quotes:none}}</style>" + (h if c else f"<div class={'q' if q else 't'}>{h}</div>"), encoding="utf8"); g.goto((X / f"{i}.html").as_uri()); g.evaluate("document.fonts.ready"); g.wait_for_timeout(150); g.screenshot(path=str(X / f"{i}.png"), omit_background=True)
if "teks" in sys.argv: print(X); sys.exit()
if not (A / "profil.wav").exists() or (A / "profil.wav").stat().st_mtime < (A / "musik.py").stat().st_mtime: subprocess.run([sys.executable, str(A / "musik.py")], check=True)
I, f = [], []
AWAL = "scale=1920:1080:flags=lanczos,unsharp=5:5:.35:5:5:0,setsar=1,format=yuv444p"
for k, (nm, n) in enumerate(ADEGAN):
    ada = {int(q.stem) for q in (R / nm).glob("*.png")} if (R / nm).exists() else set(); genap = all(i in ada for i in range(0, n, 2))
    if all(i in ada for i in range(n)): I += ["-framerate", "24", "-i", str(R / nm / "%04d.png")]; f.append(f"[{k}:v]trim=end_frame={n},{AWAL}[v{k}]")
    elif genap:   # baru frame genap: sela diisi interpolasi gerak
        (X / f"{nm}.txt").write_text("".join(f"file '{(R / nm).as_posix()}/{i:04d}.png'\nduration {1 / 12}\n" for i in range(0, n, 2))); I += ["-f", "concat", "-safe", "0", "-i", str(X / f"{nm}.txt")]; f.append(f"[{k}:v]fps=12,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,tpad=stop_mode=clone:stop=8,trim=end_frame={n},setpts=N/24/TB,{AWAL}[v{k}]"); print(nm, "interpolasi")
    elif PRA: I += ["-f", "lavfi", "-i", f"color=0x182733:s=1920x1080:r=24:d={n / 24}"]; f.append(f"[{k}:v]{AWAL}[v{k}]"); print(nm, "belum", len(ada), "/", n)
    else: sys.exit(f"{nm}: baru {len(ada)} dari {n} frame")
K = len(ADEGAN); T = sum(n for _, n in ADEGAN) / 24
for i, (a, z, _) in enumerate(TEKS): I += ["-loop", "1", "-framerate", "24", "-t", f"{T}", "-i", str(X / f"{i}.png")]
f.append("".join(f"[v{k}]" for k in range(K)) + f"concat=n={K}:v=1,split[u][w];[w]scale=480:270,gblur=sigma=9,scale=1920:1080,format=gbrp,colorlevels=rimin=.55:gimin=.55:bimin=.55[g];[u]format=gbrp[u1];[u1][g]blend=all_mode=screen:all_opacity=.28,format=yuv444p,noise=alls=3:allf=t[b0]")
for i, (a, z, _) in enumerate(TEKS): f.append(f"[{K + i}:v]format=rgba,fade=in:st={a}:d=0.5:alpha=1" + (f",fade=out:st={z - .35:.2f}:d=0.35:alpha=1" if z < T else "") + f"[t{i}];[b{i}][t{i}]overlay=enable='between(t,{a},{z})'[b{i + 1}]")
f.append(f"[b{len(TEKS)}]fade=in:d=0.6,fade=out:st={T - .6}:d=0.6[v]"); out = A / ("profil-pratinjau.mp4" if PRA else "lumora-company-profile.mp4")
subprocess.run(["ffmpeg", "-y", "-v", "error", *I, "-i", str(A / "profil.wav"), "-filter_complex", ";".join(f), "-map", "[v]", "-map", f"{K + len(TEKS)}:a", "-t", f"{T}", "-r", "24", "-c:v", "libx264", "-preset", "fast" if PRA else "slow", "-crf", "24" if PRA else "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "224k", "-af", "loudnorm=I=-15:TP=-1.5:LRA=11", "-ar", "48000", "-movflags", "+faststart", str(out)], check=True); print(out, T, "detik")
