"""Suara iklan 15 detik, disintesis sendiri: dengung ruang, denyut lembut, nada pembuka cahaya. Tanpa sampel dari luar."""
import numpy as np, wave, pathlib
sr, T = 48000, 15.0; n = int(sr * T); t = np.arange(n) / sr; rng = np.random.default_rng(3); L = np.zeros(n); R = np.zeros(n)
def lp(x, f): X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / sr); return np.fft.irfft(X / (1 + (q / f) ** 4), len(x))
def tambah(s, at, pan=0, g=1):
    i = int(at * sr); m = min(len(s), n - i); L[i:i + m] += s[:m] * g * np.sqrt((1 - pan) / 2) * 1.414; R[i:i + m] += s[:m] * g * np.sqrt((1 + pan) / 2) * 1.414
air = lp(rng.standard_normal(n), 380); air /= abs(air).max(); L += air * .07; R += np.roll(air, 900) * .07
def akor(at, dur, F, g):
    k = np.arange(int(dur * sr)) / sr; e = np.clip(k / 1.1, 0, 1) ** 1.5 * np.clip((dur - k) / 1.4, 0, 1) ** 1.5
    for j, f in enumerate(F):
        for d, p in ((-.35, -.6), (.35, .6)): tambah((np.sin(2 * np.pi * (f + d) * k) + .22 * np.sin(4 * np.pi * (f + d) * k + j)) * e, at, p, g)
akor(0, 5.2, (110, 164.8, 220, 277.2), .045); akor(3.8, 4.4, (92.5, 138.6, 220, 277.2), .045); akor(6.9, 4.2, (73.4, 146.8, 220, 329.6), .048); akor(9.8, 4.0, (82.4, 164.8, 246.9, 329.6), .045); akor(12.6, 2.4, (110, 220, 277.2, 329.6, 440), .055)
def nada(f, dur=1.6): k = np.arange(int(dur * sr)) / sr; return (np.sin(2 * np.pi * f * k) + .35 * np.sin(2 * np.pi * f * 2.76 * k) * np.exp(-k * 7)) * np.exp(-k * 3.2) * np.clip(k / .006, 0, 1)
def denyut(): k = np.arange(int(.35 * sr)) / sr; return np.sin(2 * np.pi * (52 * k + 1.1 * (1 - np.exp(-k * 24)))) * np.exp(-k * 13) * np.clip(k / .004, 0, 1)
for i, a in enumerate((7.35, 7.75, 8.15)): tambah(nada((659.3, 880, 1108.7)[i]), a, (-.3, 0, .3)[i], .085)
for a in np.arange(10.1, 12.9, .70): tambah(denyut(), a, 0, .5); tambah(denyut(), a + .16, 0, .26)
for i, a in enumerate((13.15, 13.55, 13.80)): tambah(nada((440, 659.3, 1108.7)[i], 2), a, (-.2, .1, 0)[i], .12)
x = np.stack([L, R], 1); d = int(.11 * sr)
for g in (.26, .15, .08): x[d:] += x[:-d][:, ::-1] * g; d = int(d * 1.6)
x *= np.clip(t / .5, 0, 1)[:, None] * np.clip((T - t) / .7, 0, 1)[:, None]; x = np.tanh(x * 1.4); x *= .8 / abs(x).max()
with wave.open(str(pathlib.Path(__file__).parent / "suara.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype("<i2").tobytes())
