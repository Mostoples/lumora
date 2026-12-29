"""Simulasi sinar optik LUMORA: OLED -> kaca 50/50 miring 45 derajat -> cermin cekung semi-tembus -> mata.
Kaca datar hanya membelokkan cahaya, jadi jalurnya dibentangkan lurus. Satuan mm.  python 3d/optik.py"""
import numpy as np

def trace(R, panel, eye, w, h, px, pupil=4.0):
    """Sinar dirunut mundur dari pupil ke cermin (z=0), lalu ke panel di z=panel."""
    def hit(ang_x, ang_y, dx, dy):
        d = np.array([np.tan(ang_x), np.tan(ang_y), -1.0]); d /= np.linalg.norm(d)
        o = np.array([dx, dy, eye]); c = np.array([0, 0, R])         # pusat bola di sisi mata
        oc = o - c; b = oc @ d; t = -b + np.sqrt(b * b - oc @ oc + R * R)
        p = o + d * t; n = (c - p) / R; r = d - 2 * (d @ n) * n
        q = p + r * (panel - p[2]) / r[2]
        return q[:2], p[:2]
    f = R / 2
    def ang(target, axis):                                            # sudut pandang yang jatuh di tepi panel
        lo, hi = 0, np.radians(40)
        for _ in range(50):
            m = (lo + hi) / 2; q = hit(*((m, 0) if axis == 0 else (0, m)), 0, 0)[0]
            lo, hi = (m, hi) if abs(q[axis]) < target else (lo, m)
        return lo
    ax, ay = ang(w / 2, 0), ang(h / 2, 1)
    pts = [(a, b) for a in np.linspace(-pupil / 2, pupil / 2, 9) for b in np.linspace(-pupil / 2, pupil / 2, 9) if a * a + b * b <= pupil ** 2 / 4]
    blur = {}
    for k, (u, v) in dict(tengah=(0, 0), separuh=(.5, .5), sudut=(1, 1)).items():
        s = np.array([hit(ax * u, ay * v, *p)[0] for p in pts]); blur[k] = 2 * np.sqrt(((s - s.mean(0)) ** 2).sum(1).mean()) / (w / px)
    m = max(abs(hit(ax, 0, pupil / 2, 0)[1][0]), 0), abs(hit(0, ay, 0, pupil / 2)[1][1])
    img = 1 / (1 / panel - 1 / f) / 1000 if panel < f else float("inf")
    return dict(f=f, fov=(2 * np.degrees(ax), 2 * np.degrees(ay)), jarak_gambar_m=img, px_per_derajat=px / (2 * np.degrees(ax)),
                blur_px={k: round(float(x), 2) for k, x in blur.items()}, cermin_min_mm=(2 * m[0], 2 * m[1]))

for name, a in {
    'AMOLED 1.64" f=40': dict(R=80, panel=39.0, eye=49, w=35.5, h=21.8, px=456),
    'AMOLED 1.64" f=50': dict(R=100, panel=48.5, eye=54, w=35.5, h=21.8, px=456),
    'Micro OLED 0.39" f=18': dict(R=36, panel=17.8, eye=32, w=7.9, h=5.95, px=1024),
}.items():
    r = trace(**a)
    print(f"{name}: FOV {r['fov'][0]:.0f}x{r['fov'][1]:.0f} deg | gambar di {r['jarak_gambar_m']:.1f} m | {r['px_per_derajat']:.0f} px/deg | blur(px) {r['blur_px']} | cermin >= {r['cermin_min_mm'][0]:.0f}x{r['cermin_min_mm'][1]:.0f} mm")
nit = 350 * .5 * .5 * .5
print(f"terang ke mata: 350 -> {nit:.0f} cd/m2 | ruangan terlihat {0.5 * 0.5:.0%}")
