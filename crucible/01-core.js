/* ============================================================
   voidfx CRUCIBLE — combine, create and discover new effects.
   Built on the Effect Lab's own toolkit (frames, painters, glints,
   puffs, bodies, the stock silhouette) through window.__voidfx.
   ============================================================ */
const VFX = window.__voidfx;
const M = VFX.Mr;
const W = 160, H = 100, TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (v) => v - Math.floor(v);
const outBack = (t, s = 1.7) => { t = clamp(t) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };
const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t)));
const outCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
const inQuad = (t) => clamp(t) * clamp(t);
const bay = M.bayer;
const clone = (o) => JSON.parse(JSON.stringify(o));
const round = (v, d = 2) => { const k = 10 ** d; return Math.round(v * k) / k; };

/* ---------- hashing and seeded randomness (reproducible everywhere) ---------- */
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}
class Rng {
  constructor(seed) { this.a = (seed >>> 0) || 0x9e3779b9; }
  next() {
    let t = (this.a = (this.a + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  weighted(list) {
    let tot = 0; for (const e of list) tot += e[1];
    let r = this.next() * tot;
    for (const e of list) { if ((r -= e[1]) <= 0) return e[0]; }
    return list[list.length - 1][0];
  }
  shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  fork(salt) { return new Rng(hashStr(this.a + ":" + salt)); }
}

/* ---------- noise: value noise, fbm, ridged, worley ---------- */
function ih(x, y, s) {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = ih(xi, yi, s), b = ih(xi + 1, yi, s), c = ih(xi, yi + 1, s), d = ih(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, o = 3) {
  let f = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) { f += a * vnoise(x, y, s + i * 17); n += a; x = x * 2.03 + 1.7; y = y * 2.03 - 3.1; a *= 0.5; }
  return f / n;
}
function ridged(x, y, s, o = 3) {
  let f = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) { f += a * (1 - Math.abs(vnoise(x, y, s + i * 31) * 2 - 1)); n += a; x = x * 2.1 + 5.3; y = y * 2.1 + 1.1; a *= 0.5; }
  return f / n;
}
let WF1 = 0, WF2 = 0, WID = 0;
function worley(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const px = cx + ih(cx, cy, s), py = cy + ih(cx, cy, s + 7);
    const dx = px - x, dy = py - y, d = dx * dx + dy * dy;
    if (d < f1) { f2 = f1; f1 = d; id = ih(cx, cy, s + 13); } else if (d < f2) f2 = d;
  }
  WF1 = Math.sqrt(f1); WF2 = Math.sqrt(f2); WID = id;
}

/* ---------- colour: hex, packed ABGR, OKLCH ramps ---------- */
const hexRgb = (h) => {
  h = String(h).replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
const pack = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
const isHex = (s) => typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s);

function oklchToRgb(L, C, h) {
  const a = C * Math.cos(h * DEG), b = C * Math.sin(h * DEG);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const f = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);
  return [f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
function oklch(L, C, h) {
  let c = C, rgb = oklchToRgb(L, c, h);
  for (let i = 0; i < 14 && !rgb.every((v) => v >= -0.002 && v <= 1.002); i++) { c *= 0.84; rgb = oklchToRgb(L, c, h); }
  return rgbHex(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255);
}
function hexOklch(hex) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = hexRgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), (Math.atan2(B, A) / DEG + 360) % 360];
}
const hueDiff = (a, b) => ((b - a + 540) % 360) - 180;
const hueToward = (h, target, amt) => { const d = hueDiff(h, target); return h + Math.sign(d) * Math.min(Math.abs(d), amt); };
function shiftHex(hex, dh, dL = 0, cMul = 1) { const [L, C, h] = hexOklch(hex); return oklch(clamp(L + dL, 0, 1), C * cMul, (h + dh + 360) % 360); }
function mixHex(a, b, t) {
  const A = hexOklch(a), B = hexOklch(b);
  const h = A[1] < 0.02 ? B[2] : B[1] < 0.02 ? A[2] : A[2] + hueDiff(A[2], B[2]) * t;
  return oklch(lerp(A[0], B[0], t), lerp(A[1], B[1], t), (h + 360) % 360);
}

/* A pixel-art ramp, light to dark: hue slides warm in the lights and cool in the
   shadows, chroma peaks in the middle, the top step is a tinted near-white. */
function ramp(h, c, n = 6, o = {}) {
  const out = [], Lh = o.Lhi ?? 0.97, Ll = o.Llo ?? 0.16, shift = o.shift ?? 26;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const L = lerp(Lh, Ll, Math.pow(t, o.gamma ?? 0.9));
    let C = o.flat ? c : c * Math.sin(Math.PI * (0.14 + 0.78 * t));
    if (i === 0) C *= o.core ?? 0.3;
    let hh = h + (o.span ?? 0) * t;
    if (!o.span) hh = hueToward(h, t < 0.5 ? (o.warm ?? 80) : (o.cool ?? 280), shift * Math.abs(t - 0.5) * 2);
    out.push(oklch(L, C, (hh + 360) % 360));
  }
  return out;
}

/* Palette styles. Each returns { main, accent, style }. */
const PAL_STYLES = {
  natural: (r, h, c, n) => ({ main: ramp(h, c, n), accent: ramp(h + r.pick([150, 180, 210, 120, -120, 40]), c * 0.9, n) }),
  analog: (r, h, c, n) => ({ main: ramp(h, c, n), accent: ramp(h + r.sign() * r.range(30, 55), c, n) }),
  iridescent: (r, h, c, n) => ({ main: ramp(h, c * 1.1, n, { span: r.sign() * r.range(160, 260), core: 0.5 }), accent: ramp(h + 180, c, n, { span: r.range(90, 160) }) }),
  eclipse: (r, h, c, n) => ({ main: ramp(r.range(60, 85), 0.17, n, { Llo: 0.06, gamma: 0.55, cool: r.range(280, 320), shift: 60 }), accent: ramp(r.range(270, 320), 0.12, n, { Llo: 0.05 }) }),
  acid: (r, h, c, n) => { const a = ramp(h, c * 1.25, n), b = ramp(h + r.range(130, 170), c * 1.25, n); return { main: a.map((v, i) => (i % 2 ? b[i] : v)), accent: b }; },
  mono: (r, h, c, n) => ({ main: ramp(h, 0.02, n, { shift: 0 }), accent: ramp(h, 0.16, n) }),
  pastel: (r, h, c, n) => ({ main: ramp(h, 0.09, n, { Llo: 0.48, Lhi: 0.99 }), accent: ramp(h + r.range(90, 200), 0.1, n, { Llo: 0.5 }) }),
  bio: (r, h, c, n) => { const m = ramp(r.range(185, 215), 0.1, n, { Llo: 0.1 }); m[0] = oklch(0.97, 0.06, r.pick([160, 320])); m[1] = oklch(0.86, 0.2, r.pick([170, 330, 120])); return { main: m, accent: ramp(r.range(300, 340), 0.18, n) }; },
  bloodmoon: (r, h, c, n) => ({ main: ramp(r.range(15, 30), 0.2, n, { Llo: 0.07, warm: 50, cool: 340 }), accent: ramp(r.range(330, 350), 0.15, n, { Llo: 0.08 }) }),
  ember: (r, h, c, n) => ({ main: ramp(r.range(30, 55), 0.2, n, { warm: 95, cool: 5, shift: 40 }), accent: ramp(r.range(0, 20), 0.18, n) }),
};
const RARE_PAL = { iridescent: 4, eclipse: 3, acid: 2, bio: 2, bloodmoon: 2, mono: 1, pastel: 1, natural: 0, analog: 0, ember: 0 };
function makePalette(r, h, c, n, style) { const p = (PAL_STYLES[style] || PAL_STYLES.natural)(r, h, c, n); return { main: p.main, accent: p.accent, style }; }

/* ---------- dithered palette picking (crisp pixel art) ---------- */
function dpick(C, v, x, y, mode) {
  const n = C.length - 1;
  if (!(v > 0)) return C[0];
  if (v >= n) return C[n];
  const i = v | 0, f = v - i;
  const th = mode === 1 ? ih(x, y, 77) : mode === 2 ? 0.5 : bay(x, y);
  return f > th ? C[i + 1] : C[i];
}
const pidx = (C, v) => C[Math.max(0, Math.min(C.length - 1, Math.round(v)))];
