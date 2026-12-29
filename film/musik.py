"""Musik dan suara film company profile (50 detik, 96 BPM, 20 birama). Musik disintesis sendiri; bunyi antarmuka dari assets/hud. Hasil: film/profil.wav"""
import numpy as np, wave, pathlib, subprocess
A = pathlib.Path(__file__).parent; sr, T = 48000, 50.0; n = int(sr * T); t = np.arange(n) / sr; rng = np.random.default_rng(7)
BEAT = .625; BAR = 2.5; kering = np.zeros((n, 2)); gema = np.zeros((n, 2)); drum = np.zeros((n, 2)); suara = np.zeros((n, 2)); hud = np.zeros((n, 2))
def taruh(bus, s, at, pan=0, g=1):
    i = int(at * sr); m = min(len(s), n - i)
    if m <= 0: return
    s = s[:m] * g
    if s.ndim == 1: s = np.stack([s * np.sqrt((1 - pan) / 2), s * np.sqrt((1 + pan) / 2)], 1) * 1.414
    bus[i:i + m] += s
def filt(x, lo=None, hi=None):
    X = np.fft.rfft(x, axis=0); q = np.fft.rfftfreq(len(x), 1 / sr); h = np.ones(len(q))
    if hi: h /= np.sqrt(1 + (q / hi) ** 4)
    if lo: h *= (q / lo) ** 2 / np.sqrt(1 + (q / lo) ** 4)
    return np.fft.irfft(X * (h[:, None] if x.ndim == 2 else h), len(x), axis=0)
def rata(x, w): c = np.cumsum(np.concatenate([np.zeros(w // 2 + 1), x, np.zeros(w - w // 2 - 1)])); return (c[w:] - c[:-w])[:len(x)] / w if len(c) - w >= len(x) else np.pad((c[w:] - c[:-w]) / w, (0, len(x) - len(c) + w))
def baca(p, laju=1.):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"], capture_output=True, check=True).stdout; return np.frombuffer(r, "f4").reshape(-1, 2).astype(float)
f = lambda m: 440 * 2 ** ((m - 69) / 12)
# D mayor yang lapang: Dmaj9, Bm9, Gmaj9, A6sus. Tiap akor dua birama.
AK = [(38, (62, 66, 69, 73, 76)), (35, (62, 66, 69, 73, 74)), (43, (62, 66, 69, 71, 74)), (45, (61, 64, 66, 69, 76))]
URUT = [0, 1, 2, 3, 0, 1, 2, 3, 2, 0]
def dawai(m, d, terang):   # gergaji lembut berlapis, tapis per harmonik
    k = np.arange(int(d * sr)) / sr; s = np.zeros((len(k), 2)); env = np.clip(k / 1.2, 0, 1) ** 1.4 * np.clip((d - k) / 1.6, 0, 1) ** 1.3
    for j, dt in enumerate((-.0032, -.0011, .0014, .0030)):
        fr = f(m) * (1 + dt); x = sum(np.sin(2 * np.pi * fr * h * k + rng.random() * 6.28) / h * np.exp(-(fr * h / terang) ** 2) for h in range(1, 9)); p = (-.8, .5, -.4, .8)[j]; s += np.stack([x * (1 - p), x * (1 + p)], 1) * .25
    return s * env[:, None]
def piano(m, v=1., d=3.):
    k = np.arange(int(d * sr)) / sr; fr = f(m); s = sum(a * np.sin(2 * np.pi * fr * h * (1 + .00035 * h * h) * k) * np.exp(-k * (1.1 + .75 * h) * (fr / 300) ** .35) for h, a in ((1, 1), (2, .42 * v), (3, .20 * v), (4, .10 * v), (5, .05 * v)))
    return (s + .05 * rng.standard_normal(len(k)) * np.exp(-k * 120)) * np.clip(k / .003, 0, 1) * np.clip((d - k) / .3, 0, 1)
INT = np.interp(np.arange(0, 20.01, 1), [0, 2, 4, 8, 9, 12, 15, 16, 17.9, 18, 20], [.35, .5, .75, 1, .55, .6, .8, 1, 1, .7, .5])   # tenaga per birama
for i, c in enumerate(URUT):
    at = i * 2 * BAR; bas, nada = AK[c]; I = INT[2 * i]; d = 2 * BAR + 1.4
    for m in nada[:4]: s = dawai(m, d, 700 + 1900 * I); taruh(gema, s, max(0, at - .25), 0, .034 * (.6 + I)); taruh(kering, s, max(0, at - .25), 0, .016)
    if at >= 5:
        k = np.arange(int((2 * BAR + .2) * sr)) / sr; b = (np.sin(2 * np.pi * f(bas) * k) + .3 * np.sin(4 * np.pi * f(bas) * k)) * np.clip(k / .05, 0, 1) * np.clip((2 * BAR + .2 - k) / .3, 0, 1); taruh(kering, np.tanh(b * 1.3), at, 0, .15 * I)
# arpeggio not perdelapan, menghilang di bagian tenang, memuncak di akhir
POLA = (0, 2, 4, 2, 1, 3, 4, 3)
for e in range(int(T / (BEAT / 2))):
    at = e * BEAT / 2; bar = at / BAR
    if bar < 2 or bar >= 18: continue
    nada = AK[URUT[int(bar // 2)]][1]; I = INT[int(bar)]; m = nada[POLA[e % 8]] + (12 if bar >= 15 and e % 4 == 2 else 0)
    if 9 <= bar < 15 and e % 2: continue
    v = I * (1 if e % 4 == 0 else .72) * rng.uniform(.9, 1.05); s = piano(m, v, 2.2); p = .45 * np.sin(e * .9); taruh(kering, s, at + rng.uniform(0, .006), p, .055 * v); taruh(gema, s, at, -p, .055 * v)
# melodi piano pelan
for bt, m in ((0, 74), (2.5, 78), (4, 81), (8, 76), (12, 78), (14, 74), (16, 78), (20, 81), (24, 83), (28, 81), (32, 78), (40, 76), (48, 74), (52, 78), (56, 76), (60, 78), (64, 83), (66, 81), (68, 86), (70, 85), (72, 81), (74, 86), (76, 90)): s = piano(m, .8, 4.5); taruh(kering, s, bt * BEAT, .1, .075); taruh(gema, s, bt * BEAT, -.1, .12)
# ritme
def tendang(): k = np.arange(int(.42 * sr)) / sr; return np.sin(2 * np.pi * (46 * k + 2.6 * (1 - np.exp(-k * 30)))) * np.exp(-k * 9) * np.clip(k / .002, 0, 1)
def desis(d, g): k = np.arange(int(.12 * sr)) / sr; return filt(rng.standard_normal(len(k)) * np.exp(-k * d), 7000) * g
def tepuk(): k = np.arange(int(.35 * sr)) / sr; return filt(rng.standard_normal(len(k)) * np.exp(-k * 16) * np.clip(k / .004, 0, 1), 900, 6000)
pompa = np.ones(n)
for b in range(int(T / BEAT)):
    at = b * BEAT; bar = at / BAR; penuh = 4 <= bar < 9 or 15 <= bar < 18
    if penuh:
        taruh(drum, tendang(), at, 0, .34); i = int(at * sr); k = np.arange(min(int(.45 * sr), n - i)) / sr; pompa[i:i + len(k)] = np.minimum(pompa[i:i + len(k)], 1 - .38 * np.exp(-k * 8))
        for q in (0, .25, .5, .75): taruh(drum, desis(60 if q != .5 else 28, 1), at + q * BEAT, .3 if q in (.25, .75) else -.2, .028 if q != .5 else .05)
        if b % 2: s = tepuk(); taruh(drum, s, at, 0, .075); taruh(gema, s, at, 0, .07)
for a in np.arange(23.0, 29.0, 60 / 72):   # detak jantung saat garis denyut
    taruh(drum, tendang(), a, 0, .26); taruh(drum, tendang(), a + .19, 0, .13)
def naik(d): k = np.arange(int(d * sr)) / sr; x = filt(rng.standard_normal(len(k)), 1500, 9000); return x * (k / d) ** 3
for at, d in ((8, 2), (35.5, 2)): s = naik(d); taruh(gema, s, at, -.4, .06); taruh(kering, s, at, .4, .05)
for at in (10, 37.5, 45): k = np.arange(int(2.5 * sr)) / sr; s = np.sin(2 * np.pi * (38 * k + 3 * (1 - np.exp(-k * 9)))) * np.exp(-k * 2.2); taruh(drum, s, at, 0, .30); taruh(gema, filt(rng.standard_normal(len(k)) * np.exp(-k * 3), None, 3500), at, 0, .06)
# gema aula: konvolusi derau meluruh
k = np.arange(int(3.2 * sr)) / sr; ir = filt(rng.standard_normal((len(k), 2)) * np.exp(-k * 2.1)[:, None] * np.clip(k / .02, 0, 1)[:, None], 220, 5200); ir /= np.sqrt((ir ** 2).sum(0)); N = 1 << int(np.ceil(np.log2(n + len(k)))); basah = np.fft.irfft(np.fft.rfft(gema, N, axis=0) * np.fft.rfft(ir, N, axis=0), N, axis=0)[:n]
musik = (kering + basah * .9) * pompa[:, None] + drum
# narasi
for nm, at in (("1", 1.2), ("2", 4.75), ("3", 9.85), ("4", 17.25), ("5", 22.85), ("6a", 31.75), ("6b", 34.25), ("6c", 36.85), ("7", 40.15), ("8", 46.4)):
    s = baca(A / f"narasi/{nm}.wav"); s = filt(s, 75); s /= np.sqrt((s[abs(s).max(1) > .02] ** 2).mean()) + 1e-9; taruh(suara, s, at, 0, .115 * (.9 if nm in ("6b", "6c") else 1))
for nm, at, g in (("nyala", 4.05, .5), ("masuk", 9.55, .45), ("pilih", 17.0, .4), ("pilih", 19.5, .4), ("simak", 34.0, .5), ("saran", 36.4, .45), ("masuk", 45.0, .35)): s = baca(A.parent / f"assets/hud/{nm}.mp3"); taruh(hud, s / (abs(s).max() + 1e-9), at, 0, .22 * g)
e = np.abs(suara).max(1); w = int(.12 * sr); e = rata(e, w); w = int(.35 * sr); e = rata(np.clip(e / .05, 0, 1), w); redam = 1 - .74 * e
musik *= (np.clip(t / .8, 0, 1) * np.clip((T - t) / 1.8, 0, 1))[:, None]; musik *= .11 / np.sqrt((musik ** 2).mean())
ruang = suara + .10 * np.fft.irfft(np.fft.rfft(suara, N, axis=0) * np.fft.rfft(ir[:int(.8 * sr)], N, axis=0), N, axis=0)[:n]
x = np.tanh((musik * redam[:, None] * .85 + ruang + hud) * 1.05); x *= .89 / abs(x).max()
m_, s_ = [20 * np.log10(np.sqrt(((v[e > .8]) ** 2).mean())) for v in (musik * redam[:, None] * .85, ruang)]; print(f"narasi di atas musik {s_ - m_:.1f} dB")
with wave.open(str(A / "profil.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype("<i2").tobytes())
