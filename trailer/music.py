"""Original synthwave-chiptune score for the Crucible trailer. 120 BPM, A minor, 43 s."""
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve
from scipy.io import wavfile

SR = 44100
DUR = 43.0
N = int(SR * DUR)
BEAT = 0.5
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N)

def idx(t): return int(round(t * SR))
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): b, a = butter(o, min(0.99, f / (SR / 2)), "low"); return lfilter(b, a, x)
def hp(x, f, o=2): b, a = butter(o, min(0.99, f / (SR / 2)), "high"); return lfilter(b, a, x)
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), min(0.99, hi / (SR / 2))], "band"); return lfilter(b, a, x)
def saw(f, n, ph=0.0): t = np.arange(n) / SR; x = t * f + ph; return 2 * (x - np.floor(x + 0.5))
def sq(f, n, duty=0.5): t = np.arange(n) / SR; return np.where((t * f) % 1 < duty, 1.0, -1.0)
def env(n, a=0.005, d=0.2, s=0.0, r=0.05, hold=None):
    t = np.arange(n) / SR; e = np.ones(n)
    e = np.minimum(1, t / max(a, 1e-4))
    dec = s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4) * 3)
    e = np.where(t < a, e, dec)
    if r: e[-int(r * SR):] *= np.linspace(1, 0, int(r * SR))
    return e
def add(sig, t, gl=1.0, gr=None):
    i = idx(t); j = min(N, i + len(sig))
    if j <= i: return
    L[i:j] += sig[: j - i] * gl; R[i:j] += sig[: j - i] * (gl if gr is None else gr)

# ---------- buses so reverb can be applied ----------
wetL = np.zeros(N); wetR = np.zeros(N)
def addwet(sig, t, gl=1.0, gr=None):
    i = idx(t); j = min(N, i + len(sig))
    if j <= i: return
    wetL[i:j] += sig[: j - i] * gl; wetR[i:j] += sig[: j - i] * (gl if gr is None else gr)

# ---------- instruments ----------
def kick(t, g=1.0):
    n = idx(0.45); tt = np.arange(n) / SR
    f = 45 + 110 * np.exp(-tt * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt * 7) + 0.3 * np.exp(-tt * 200) * rng.standard_normal(n) * 0.3
    add(s * 0.9 * g, t)
def clap(t, g=1.0):
    n = idx(0.3); tt = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 900, 5000)
    e = np.exp(-tt * 22) + 0.6 * np.exp(-((tt - 0.012) ** 2) / 1e-5) + 0.5 * np.exp(-((tt - 0.024) ** 2) / 1e-5)
    s = nz * e * 0.5 * g
    add(s, t); addwet(s * 0.6, t)
def hat(t, g=1.0, open_=False):
    n = idx(0.25 if open_ else 0.06); tt = np.arange(n) / SR
    s = hp(rng.standard_normal(n), 7000) * np.exp(-tt * (12 if open_ else 70)) * 0.22 * g
    add(s, t, 0.8, 1.0)
def crash(t, g=1.0):
    n = idx(2.2); tt = np.arange(n) / SR
    s = hp(rng.standard_normal(n), 4000) * np.exp(-tt * 2.2) * 0.3 * g
    add(s, t, 1.0, 0.85); addwet(s * 0.5, t)
def impact(t, g=1.0):
    n = idx(2.4); tt = np.arange(n) / SR
    f = 32 + 90 * np.exp(-tt * 9); ph = 2 * np.pi * np.cumsum(f) / SR
    boom = np.sin(ph) * np.exp(-tt * 1.6)
    noise = lp(rng.standard_normal(n), 1800) * np.exp(-tt * 4) * 0.6
    s = (boom + noise) * 0.95 * g
    add(s, t); addwet(s * 0.4, t)
def riser(t0, t1, g=1.0):
    n = idx(t1 - t0); tt = np.arange(n) / SR; q = tt / tt[-1]
    nz = rng.standard_normal(n)
    out = np.zeros(n); seg = n // 24
    for k in range(24):
        a, b = k * seg, n if k == 23 else (k + 1) * seg
        c = 300 + 6000 * (k / 23) ** 2
        out[a:b] = bp(nz[a:b], c * 0.7, c * 1.3)
    f = 110 * 2 ** (q * 3); ph = 2 * np.pi * np.cumsum(f) / SR
    s = (out * 0.8 + 0.15 * np.sign(np.sin(ph))) * q ** 2 * 0.35 * g
    add(s, t0, 0.9, 1.0); addwet(s * 0.5, t0)
def blip(t, m, g=1.0):
    n = idx(0.12); tt = np.arange(n) / SR
    s = sq(hz(m), n, 0.25) * np.exp(-tt * 30) * 0.12 * g
    add(s, t, 1.0, 0.7); addwet(s * 0.5, t)
def whoosh(t, g=1.0):
    n = idx(0.6); tt = np.arange(n) / SR; q = tt / tt[-1]
    s = bp(rng.standard_normal(n), 600, 6000) * np.sin(np.pi * q) ** 2 * 0.3 * g
    add(s, t - 0.5); addwet(s * 0.5, t - 0.5)
def pad(t, notes, dur, g=1.0, cut=1600):
    n = idx(dur)
    s = sum(saw(hz(m), n, 0.0) + saw(hz(m) * 1.004, n, 0.3) for m in notes) / len(notes)
    s2 = sum(saw(hz(m) * 0.996, n, 0.6) + saw(hz(m) * 1.002, n, 0.1) for m in notes) / len(notes)
    e = env(n, a=min(0.4, dur * 0.4), d=dur, s=0.85, r=min(0.4, dur * 0.3))
    a = lp(s, cut) * e * 0.12 * g; b = lp(s2, cut) * e * 0.12 * g
    add(a, t, 1.0, 0.0); add(b, t, 0.0, 1.0); addwet((a + b) * 0.5, t)
def bassnote(t, m, dur, g=1.0):
    n = idx(dur); tt = np.arange(n) / SR
    s = lp(saw(hz(m), n) + 0.5 * sq(hz(m) / 2, n), 380 + 900 * np.exp(-0.0) ) * env(n, 0.003, dur * 0.8, 0.5, 0.02)
    add(s * 0.32 * g, t)
def arpnote(t, m, g=1.0, pan=0.5):
    n = idx(0.12); s = sq(hz(m), n, 0.3) * env(n, 0.002, 0.08, 0.0, 0.01) * 0.075 * g
    add(s, t, 1 - pan * 0.6, 0.4 + pan * 0.6); addwet(s * 0.7, t)

# ---------- arrangement ----------
CH = {"Am": [57, 60, 64], "F": [53, 57, 60], "C": [52, 55, 60], "G": [55, 59, 62]}
ROOT = {"Am": 45, "F": 41, "C": 48, "G": 43}
PROG = ["Am", "F", "C", "G"]

# intro: swelling pad, title hit, riser into the first downbeat
pad(0.0, [45, 57, 60, 64], 4.2, 0.9, cut=900)
impact(1.0, 0.55)
blip(1.0, 81, 1.2)
riser(2.0, 4.0, 0.8)

for bar in range(17):  # 4 s .. 38 s
    t0 = 4.0 + bar * 2.0
    ch = PROG[bar % 4]
    pad(t0, CH[ch], 2.05, 0.7 if bar < 3 else 0.55, cut=1300 + (bar % 4) * 150)
    breakbar = 11 <= bar <= 11  # 26-28 s build
    for b in range(4):
        tb = t0 + b * BEAT
        if not breakbar or b < 2: kick(tb, 0.95)
        if b in (1, 3) and not breakbar: clap(tb, 0.8)
    for e8 in range(8):
        te = t0 + e8 * BEAT / 2
        if not breakbar: hat(te, 0.7 if e8 % 2 else 1.0, open_=(e8 % 4 == 2 and bar >= 6))
        bassnote(te, ROOT[ch] + (12 if e8 % 2 else 0), BEAT / 2 * 0.9, 0.8 if breakbar else 1.0)
    if bar >= 6 and not breakbar:
        for s16 in range(16):
            ts = t0 + s16 * BEAT / 4
            hat(ts, 0.35)
    if bar >= 3:
        tones = CH[ch] + [CH[ch][0] + 12]
        pat = [0, 1, 2, 3, 2, 1, 0, 2]
        for s16 in range(16):
            ts = t0 + s16 * BEAT / 4
            arpnote(ts, tones[pat[s16 % 8]] + 12, 0.85 if bar < 6 else 1.0, pan=(s16 % 4) / 3)

# hits that land on picture
impact(6.0, 1.0); crash(6.0, 1.0)
for tc in (10.0, 16.0, 22.0, 34.0): crash(tc, 0.8)
for k, tc in enumerate((11.5, 13.0, 14.5)): whoosh(tc, 0.8); blip(tc, 76 + k * 2, 0.8)
for k in range(6): blip(19.0 + k * 0.25, 72 + [0, 3, 7, 10, 12, 15][k], 1.1)
riser(26.0, 28.0, 1.0); impact(28.0, 0.8); crash(28.0, 1.0)
for k, tc in enumerate((29.5, 31.0, 32.5)): whoosh(tc, 0.9); impact(tc, 0.35 + k * 0.12); blip(tc, 79 + k * 3, 1.0)
for k, tc in enumerate((35.0, 36.0, 37.0)): impact(tc, 0.3); blip(tc, 84 - k * 2, 0.9)
riser(36.0, 38.0, 0.7)

# end card: big hit and a held chord that fades
impact(38.0, 1.1); crash(38.0, 1.2)
pad(38.0, [45, 57, 60, 64, 69], 5.0, 1.0, cut=1100)
bassnote(38.0, 33, 4.5, 1.0)
for k in range(8): arpnote(38.0 + k * 0.25, [69, 72, 76, 81][k % 4] + 12, 0.7 * (1 - k / 8), pan=k % 2)

# ---------- reverb, master ----------
irn = idx(2.2); tt = np.arange(irn) / SR
ir = rng.standard_normal(irn) * np.exp(-tt * 2.6); ir = lp(ir, 5000); ir /= np.abs(ir).sum() / 40
L += fftconvolve(wetL, ir)[:N] * 0.35
R += fftconvolve(wetR, ir[::-1].copy() * 0 + np.roll(ir, 37))[:N] * 0.35
fade = np.ones(N); fs = idx(DUR - 2.2); fade[fs:] = np.linspace(1, 0, N - fs) ** 1.5
fade[: idx(0.05)] = np.linspace(0, 1, idx(0.05))
mix = np.stack([L, R], 1) * fade[:, None]
mix = np.tanh(mix * 1.15)
mix /= np.max(np.abs(mix)) / 0.89
import os
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"), exist_ok=True)
wavfile.write(os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", "score.wav"), SR, (mix * 32767).astype(np.int16))
print("score written", DUR, "s")
