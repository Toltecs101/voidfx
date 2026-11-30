"""Score for trailer v2. 120 BPM, A minor, 50 s. Cold open, half-time groove, breakdown,
snare-roll build, supersaw drop with a lead hook, and a final hit."""
import os
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve
from scipy.io import wavfile

SR = 44100; DUR = 50.0; N = int(SR * DUR); BEAT = 0.5
rng = np.random.default_rng(11)
def idx(t): return int(round(t * SR))
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): b, a = butter(o, min(0.99, f / (SR / 2)), "low"); return lfilter(b, a, x)
def hp(x, f, o=2): b, a = butter(o, min(0.99, f / (SR / 2)), "high"); return lfilter(b, a, x)
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), min(0.99, hi / (SR / 2))], "band"); return lfilter(b, a, x)
def saw(f, n, ph=0.0): t = np.arange(n) / SR; x = t * f + ph; return 2 * (x - np.floor(x + 0.5))
def sq(f, n, duty=0.5): t = np.arange(n) / SR; return np.where((t * f) % 1 < duty, 1.0, -1.0)
def adsr(n, a=0.005, d=0.2, s=0.0, r=0.05):
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4) * 3))
    rr = min(n, int(r * SR))
    if rr: e[-rr:] *= np.linspace(1, 0, rr)
    return e

class Bus:
    def __init__(self): self.L = np.zeros(N); self.R = np.zeros(N)
    def add(self, sig, t, pan=0.0, g=1.0):
        i = idx(t); j = min(N, i + len(sig))
        if j <= i or i < 0: return
        s = sig[: j - i] * g
        self.L[i:j] += s * np.sqrt(0.5 * (1 - pan)); self.R[i:j] += s * np.sqrt(0.5 * (1 + pan))
drums, bass, pad, lead, fx, wet = Bus(), Bus(), Bus(), Bus(), Bus(), Bus()
kicks = []

# ---------- instruments ----------
def kick(t, g=1.0, lpf=None):
    n = idx(0.5); tt = np.arange(n) / SR
    f = 44 + 120 * np.exp(-tt * 30); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt * 6.5) + 0.25 * np.exp(-tt * 300) * rng.standard_normal(n)
    if lpf: s = lp(s, lpf)
    drums.add(s * g, t); kicks.append(t)
def clap(t, g=1.0):
    n = idx(0.35); tt = np.arange(n) / SR
    e = np.exp(-tt * 20) + 0.6 * np.exp(-((tt - 0.011) ** 2) / 8e-6) + 0.5 * np.exp(-((tt - 0.023) ** 2) / 8e-6)
    s = bp(rng.standard_normal(n), 900, 6000) * e * 0.55 * g
    drums.add(s, t); wet.add(s * 0.5, t)
def snare(t, g=1.0):
    n = idx(0.25); tt = np.arange(n) / SR
    s = (bp(rng.standard_normal(n), 1200, 8000) * np.exp(-tt * 26) * 0.5 + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 30) * 0.4) * g
    drums.add(s, t); wet.add(s * 0.3, t)
def hat(t, g=1.0, open_=False, pan=0.25):
    n = idx(0.28 if open_ else 0.05); tt = np.arange(n) / SR
    drums.add(hp(rng.standard_normal(n), 7500) * np.exp(-tt * (11 if open_ else 80)) * 0.2 * g, t, pan)
def crash(t, g=1.0):
    n = idx(2.5); tt = np.arange(n) / SR
    s = hp(rng.standard_normal(n), 3800) * np.exp(-tt * 1.9) * 0.28 * g
    drums.add(s, t, -0.2); wet.add(s * 0.4, t)
def impact(t, g=1.0, tail=2.6):
    n = idx(tail); tt = np.arange(n) / SR
    f = 30 + 95 * np.exp(-tt * 8); ph = 2 * np.pi * np.cumsum(f) / SR
    s = (np.sin(ph) * np.exp(-tt * 1.4) + lp(rng.standard_normal(n), 1500) * np.exp(-tt * 3.5) * 0.55) * g
    fx.add(s, t); wet.add(s * 0.35, t)
def riser(t0, t1, g=1.0):
    n = idx(t1 - t0); tt = np.arange(n) / SR; q = tt / tt[-1]
    nz = rng.standard_normal(n); out = np.zeros(n); k = 28; seg = n // k
    for i in range(k):
        a, b = i * seg, n if i == k - 1 else (i + 1) * seg; c = 250 + 7000 * (i / (k - 1)) ** 2
        out[a:b] = bp(nz[a:b], c * 0.7, c * 1.3)
    f = 90 * 2 ** (q * 3.3); ph = 2 * np.pi * np.cumsum(f) / SR
    s = (out * 0.85 + 0.12 * np.sign(np.sin(ph))) * q ** 2.2 * 0.38 * g
    fx.add(s, t0, 0.1); wet.add(s * 0.5, t0)
def whoosh(t_peak, dur=0.6, g=1.0):
    n = idx(dur); q = np.arange(n) / n
    s = bp(rng.standard_normal(n), 500, 6500) * np.sin(np.pi * q) ** 2 * 0.32 * g
    fx.add(s, t_peak - dur * 0.6, -0.3); wet.add(s * 0.4, t_peak - dur * 0.6)
def blip(t, m, g=1.0, pan=0.0, dur=0.12):
    n = idx(dur); tt = np.arange(n) / SR
    s = sq(hz(m), n, 0.25) * np.exp(-tt * 28) * 0.11 * g
    fx.add(s, t, pan); wet.add(s * 0.5, t)
def tick(t, g=1.0):
    n = idx(0.015); fx.add(hp(rng.standard_normal(n), 3000) * np.linspace(1, 0, n) * 0.12 * g, t, rng.uniform(-0.4, 0.4))
def stutter(t, g=1.0):
    n = idx(0.25); tt = np.arange(n) / SR
    gate = (np.floor(tt / 0.031) % 2 == 0).astype(float)
    s = np.round(bp(rng.standard_normal(n), 300, 5000) * 6) / 6 * gate * np.exp(-tt * 6) * 0.3 * g
    fx.add(s, t, rng.uniform(-0.5, 0.5))
def padchord(t, notes, dur, g=1.0, cut=1500, att=0.3):
    n = idx(dur)
    for k, m in enumerate(notes):
        for d, pan in ((-0.07, -0.7), (0.07, 0.7), (0.0, 0.0)):
            s = lp(saw(hz(m + d), n, rng.random()), cut) * adsr(n, min(att, dur * 0.4), dur, 0.85, min(0.5, dur * 0.3)) * 0.05 * g
            pad.add(s, t, pan); wet.add(s * 0.6, t, pan)
def bassnote(t, m, dur, g=1.0, cut=700):
    n = idx(dur)
    s = lp(saw(hz(m), n) * 0.7 + sq(hz(m) / 2, n) * 0.5, cut) * adsr(n, 0.003, dur * 0.7, 0.6, 0.02)
    bass.add(s * 0.3 * g, t)
def pluck(t, m, g=1.0, pan=0.0):
    n = idx(0.3); tt = np.arange(n) / SR
    s = lp(sq(hz(m), n, 0.3), 2400) * np.exp(-tt * 14) * 0.09 * g
    lead.add(s, t, pan); wet.add(s * 0.6, t, pan)
def supersaw(t, m, dur, g=1.0):
    n = idx(dur); tt = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * tt) * np.minimum(1, tt / 0.25)
    acc = np.zeros(n)
    for k, d in enumerate((-0.19, -0.11, -0.05, 0, 0.05, 0.11, 0.19)):
        f = hz(m + d) * vib; ph = np.cumsum(f) / SR + rng.random()
        acc += 2 * (ph - np.floor(ph + 0.5))
    s = lp(acc / 7, 5200) * adsr(n, 0.008, dur, 0.8, min(0.12, dur * 0.3)) * 0.2 * g
    lead.add(s, t, 0.0)

# ---------- harmony ----------
CH = {"Am": [57, 60, 64], "F": [53, 57, 60], "C": [55, 60, 64], "G": [55, 59, 62], "Em": [52, 55, 59], "Dm": [50, 53, 57]}
RT = {"Am": 33, "F": 29, "C": 36, "G": 31, "Em": 28, "Dm": 26}
PROG = ["Am", "F", "C", "G"]
def bar_chord(t): return PROG[int(max(0, t - 8) // 2) % 4]

# ---------- 0–8: cold open, slam, logo ----------
n = idx(5.2); bass.add(lp(saw(hz(33), n) + saw(hz(33.05), n), 160) * adsr(n, 1.5, 6, 0.9, 0.3) * 0.25, 0.0)
for t in (0.0, 1.0, 2.0, 3.0, 4.0):
    kick(t, 0.45, lpf=220); kick(t + 0.22, 0.3, lpf=220)
for k in range(28): tick(0.0 + k / 26, 0.8)
for k in range(24): tick(1.5 + k / 26, 0.8)
padchord(0.0, [45, 52, 57], 5.0, 0.7, cut=700, att=2.0)
whoosh(3.0, 0.8, 0.9)
riser(3.7, 5.0, 1.0)
impact(5.0, 1.0); crash(5.0, 0.9); padchord(5.0, [57, 60, 64, 69], 1.0, 1.0, cut=2400, att=0.01)
impact(6.0, 1.3, 3.0); crash(6.0, 1.1)
padchord(6.0, [45, 57, 60, 64, 69], 2.2, 1.1, cut=1800, att=0.05)
for k, m in enumerate([81, 76, 72, 69]): blip(6.0 + k * 0.125, m, 0.9, (-1) ** k * 0.4)
riser(7.0, 8.0, 0.7)

# ---------- 8–16: FUSE, half-time groove ----------
impact(8.0, 0.7); crash(8.0, 0.7)
for b in range(16):
    t = 8.0 + b * BEAT
    if b % 4 == 0: kick(t, 0.95)
    if b % 4 == 2: snare(t, 0.9)
    if b % 8 == 7: kick(t + 0.25, 0.6)
    hat(t, 0.8); hat(t + 0.25, 0.5)
for bar in range(4):
    t0 = 8.0 + bar * 2; ch = PROG[bar % 4]
    padchord(t0, CH[ch], 2.05, 0.8, cut=1300)
    for e in range(8): bassnote(t0 + e * 0.25, RT[ch] + (12 if e % 2 else 0), 0.22, 1.0)
for tr in (9.5, 12.0, 14.5):
    whoosh(tr, 0.9, 0.9); riser(tr - 1.0, tr, 0.5)
    impact(tr, 0.75); crash(tr, 0.6); blip(tr, 76, 1.0); blip(tr + 0.125, 81, 0.8)

# ---------- 16–22: GROW, hats and arp ----------
impact(16.0, 0.7); crash(16.0, 0.6)
for b in range(12):
    t = 16.0 + b * BEAT
    if b % 2 == 0: kick(t, 0.95)
    if b % 4 == 2: clap(t, 0.85)
    for s16 in range(4): hat(t + s16 * 0.125, 0.55 if s16 % 2 else 0.8, pan=0.3 * (-1) ** s16)
for bar in range(3):
    t0 = 16.0 + bar * 2; ch = PROG[bar % 4]
    padchord(t0, CH[ch], 2.05, 0.7, cut=1500)
    tones = CH[ch] + [CH[ch][0] + 12]
    for s16 in range(16): pluck(t0 + s16 * 0.125, tones[[0, 1, 2, 3, 2, 1, 2, 3][s16 % 8]] + 12, 0.8, (s16 % 4 - 1.5) / 2)
    for e in range(8): bassnote(t0 + e * 0.25, RT[ch] + (12 if e % 2 else 0), 0.22, 0.95)
for k in range(7): blip(16.5 + k * 0.5, [69, 72, 74, 76, 79, 81, 84][k], 1.1, (k - 3) / 4)
for k in range(16): blip(20.0 + k * 0.0625, 72 + k, 0.7, (-1) ** k * 0.5, dur=0.06)
riser(20.0, 21.0, 0.7)
impact(21.0, 1.1); crash(21.0, 1.0); padchord(21.0, [69, 72, 76, 81], 1.0, 0.8, cut=4000, att=0.01)
for k in range(8): blip(21.0 + k * 0.0625, [93, 88, 84, 81, 88, 84, 81, 76][k], 0.6, (-1) ** k * 0.6)

# ---------- 22–28: SHAPE breakdown ----------
impact(22.0, 0.6)
for bar in range(3):
    t0 = 22.0 + bar * 2; ch = ["F", "C", "G"][bar]
    padchord(t0, CH[ch] + [CH[ch][0] + 12], 2.05, 0.9, cut=900 + bar * 400)
    for b in range(4): kick(t0 + b * BEAT, 0.6, lpf=300)
    for e in range(8): bassnote(t0 + e * 0.25, RT[ch], 0.2, 0.7, cut=400)
for k in range(7): pluck(22.5 + k * 0.5, [69, 72, 76, 79, 81, 84, 88][k], 1.2, (k - 3) / 4); blip(22.5 + k * 0.5, [81, 84, 88, 91, 93, 96, 100][k], 0.5)
# slider sweeps: resonant saw, filter up then a hue wobble
n = idx(1.0); s = np.zeros(n); x = saw(hz(57), n) + saw(hz(64), n) * 0.7
for i in range(20):
    a, b = i * n // 20, (i + 1) * n // 20; s[a:b] = bp(x[a:b], 300 + i * 220, 600 + i * 380)
fx.add(s * 0.25, 26.0); wet.add(s * 0.2, 26.0)
n = idx(1.0); x = saw(hz(60), n) * (0.6 + 0.4 * np.sin(2 * np.pi * 6 * np.arange(n) / SR)); fx.add(lp(x, 2600) * adsr(n, 0.05, 1, 0.8, 0.2) * 0.2, 27.0, 0.3)
riser(26.5, 28.0, 0.8)

# ---------- 28–32: EVOLVE build ----------
for k, t in enumerate((28.0, 29.0, 30.0, 31.0)):
    impact(t, 0.5 + k * 0.15); blip(t, [76, 79, 83, 88][k], 1.1); whoosh(t, 0.5, 0.7)
    padchord(t, [m + k * 2 for m in [57, 60, 64]], 1.0, 0.8, cut=1400 + k * 500, att=0.02)
    bassnote(t, 33 + k * 2, 0.9, 0.9)
t = 28.0
for step, cnt in ((0.25, 8), (0.125, 8), (0.0625, 16), (0.03125, 16)):
    for i in range(cnt): snare(t, 0.35 + 0.5 * (t - 28) / 4); t += step
riser(29.5, 32.0, 1.2)

# ---------- 32–40: DROP ----------
impact(32.0, 1.4, 3.0); crash(32.0, 1.2); crash(36.0, 0.9)
for b in range(16):
    t = 32.0 + b * BEAT
    kick(t, 1.0)
    if b % 2 == 1: clap(t, 0.95)
    hat(t + 0.25, 0.9, open_=True, pan=0.35)
    for s16 in (0.125, 0.375): hat(t + s16, 0.45, pan=-0.3)
for bar in range(4):
    t0 = 32.0 + bar * 2; ch = PROG[bar % 4]
    padchord(t0, CH[ch] + [CH[ch][0] + 12], 2.05, 1.0, cut=2400)
    for s16 in range(16): bassnote(t0 + s16 * 0.125, RT[ch] + (12 if s16 % 4 == 2 else 0), 0.11, 1.0, cut=900)
HOOK = [  # (beat offset, midi, beats)
    (0, 69, 1), (1, 72, 0.5), (1.5, 76, 0.5), (2, 81, 1), (3, 79, 0.5), (3.5, 76, 0.5),
    (4, 77, 1), (5, 76, 0.5), (5.5, 72, 0.5), (6, 69, 1), (7, 72, 1),
    (8, 79, 1), (9, 76, 0.5), (9.5, 72, 0.5), (10, 76, 1), (11, 79, 0.5), (11.5, 81, 0.5),
    (12, 83, 1.5), (13.5, 81, 0.5), (14, 79, 1), (15, 74, 1)]
for o, m, d in HOOK:
    t = 32.0 + o * BEAT
    supersaw(t, m, d * BEAT * 0.95, 1.0)
    supersaw(t, m - 12, d * BEAT * 0.95, 0.45)
for t in (33.5, 35.5, 37.5): stutter(t, 1.0)

# ---------- 40–44: DISCOVER ----------
for b in range(8):
    t = 40.0 + b * BEAT
    kick(t, 0.85, lpf=900)
    hat(t + 0.25, 0.6, pan=0.3)
for bar in range(2):
    t0 = 40.0 + bar * 2; ch = PROG[bar % 4]
    padchord(t0, CH[ch], 2.05, 0.8, cut=1100)
    for e in range(8): bassnote(t0 + e * 0.25, RT[ch] + (12 if e % 2 else 0), 0.22, 0.85, cut=600)
PENTA = [69, 72, 74, 76, 79, 81, 84, 86, 88]
for k in range(32): blip(40.0 + k * 2.2 / 30, PENTA[int(rng.integers(0, len(PENTA)))], 0.55, rng.uniform(-0.6, 0.6), dur=0.07)
riser(42.5, 44.0, 1.0)

# ---------- 44–50: END ----------
impact(44.0, 1.5, 4.0); crash(44.0, 1.3)
padchord(44.0, [45, 57, 60, 64, 69, 76], 6.0, 1.2, cut=1700, att=0.02)
for m in (69, 57): supersaw(44.0, m, 3.6, 0.6)
supersaw(45.0, 76, 1.0, 0.5); supersaw(46.0, 81, 2.5, 0.55)
n = idx(5.5); bass.add(lp(saw(hz(33), n) + sq(hz(33) / 2, n) * 0.5, 300) * adsr(n, 0.01, 5, 0.7, 2.0) * 0.32, 44.0)

# ---------- mix ----------
sc = np.ones(N)
for t in kicks:
    if t < 8.0: continue
    i = idx(t); j = min(N, i + idx(0.35)); tt = np.arange(j - i) / SR
    sc[i:j] = np.minimum(sc[i:j], 1 - 0.6 * np.exp(-tt / 0.09))
for bus in (bass, pad): bus.L *= sc; bus.R *= sc
# lead delay (dotted eighth ping-pong)
dl = idx(0.375); dL = np.zeros(N); dR = np.zeros(N)
for k in range(1, 5):
    g = 0.34 ** k; sh = dl * k
    if k % 2: dR[sh:] += lead.L[:-sh] * g
    else: dL[sh:] += lead.R[:-sh] * g
lead.L += dL; lead.R += dR; wet.L += lead.L * 0.25; wet.R += lead.R * 0.25
irn = idx(2.4); tt = np.arange(irn) / SR
ir1 = lp(rng.standard_normal(irn) * np.exp(-tt * 2.4), 5500); ir2 = lp(rng.standard_normal(irn) * np.exp(-tt * 2.4), 5500)
ir1 /= np.abs(ir1).sum() / 30; ir2 /= np.abs(ir2).sum() / 30
L = drums.L + bass.L + pad.L + lead.L + fx.L + fftconvolve(wet.L, ir1)[:N] * 0.3
R = drums.R + bass.R + pad.R + lead.R + fx.R + fftconvolve(wet.R, ir2)[:N] * 0.3
L = hp(L, 25); R = hp(R, 25)
fade = np.ones(N); fs = idx(47.2); fade[fs:] = np.linspace(1, 0, N - fs) ** 1.6
fade[: idx(0.04)] = np.linspace(0, 1, idx(0.04))
mix = np.stack([L, R], 1) * fade[:, None]
mix = np.tanh(mix * 1.25) / np.tanh(1.25)
mix /= np.max(np.abs(mix)) / 0.89
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(here, "out"), exist_ok=True)
wavfile.write(os.path.join(here, "out", "score.wav"), SR, (mix * 32767).astype(np.int16))
print("score written")
