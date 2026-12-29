"""Mengubah deret gambar render Blender menjadi klip ringan untuk aplikasi. python alat-kemas.py <folder render> [klip ...]"""
import sys, subprocess, pathlib, os
from PIL import Image, ImageFilter
R, A = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parents[1] / "app"; K = sys.argv[2:] or ["t1", "t2", "c1", "c2", "c3", "c4", "b1", "b2", "b3", "latar", "masuk", "pembuka"]
CRF = dict(latar=30, masuk=29, pembuka=28); JML = dict(latar=144, masuk=30, pembuka=40); POSTER = dict(t1=20, t2=20, c1=66, c2=80, c3=48, c4=78, b1=48, b2=48, b3=66, latar=0, pembuka=39)
for k in K:
    n = len(list((R / k).glob("*.png"))) if (R / k).exists() else 0
    if n < JML.get(k, 96): print(k, "belum lengkap", n); continue
    o = A / (k if k in JML else f"klip/{k}"); o.parent.mkdir(exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-framerate", "24", "-i", str(R / k / "%04d.png"), "-vf", "hqdn3d=1:1:3:3", "-c:v", "libx264", "-preset", "veryslow", "-crf", str(CRF.get(k, 22)), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(o) + ".mp4"], check=True)
    if k in POSTER: Image.open(R / k / f"{POSTER[k]:04d}.png").convert("RGB").save(str(o) + ".webp", quality=78, method=6)
    if k == "c4": Image.open(R / k / "0000.png").convert("RGB").crop((0, 90, 640, 490)).save(A / "ruang.webp", quality=80, method=6)   # kelas tanpa panel untuk pratinjau pandangan
    print(k, os.path.getsize(str(o) + ".mp4") // 1024, "KB")
if (R / "web").exists() and len(list((R / "web").glob("*.png"))) == 144:
    o = A.parent / "assets/kelas-gerak.mp4"; subprocess.run(["ffmpeg", "-y", "-v", "error", "-framerate", "24", "-i", str(R / "web/%04d.png"), "-vf", "hqdn3d=1:1:3:3", "-c:v", "libx264", "-preset", "veryslow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(o)], check=True); print("web", os.path.getsize(o) // 1024, "KB")
