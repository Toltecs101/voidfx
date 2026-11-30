/* ---------- parameter schemas: drive defaults, sanitising and the editor ---------- */
const N_ = (k, label, min, max, step, def, grp, rs) => ({ k, label, t: "n", min, max, step, def, grp, rs });
const S_ = (k, label, opts, def, grp, rs = true) => ({ k, label, t: "s", opts, def, grp, rs });
const B_ = (k, label, def, grp, rs) => ({ k, label, t: "b", def, grp, rs });

const BUILTIN_IDS = VFX.Rn.map((e) => e.meta.id);
const BUILTIN_NAMES = Object.fromEntries(VFX.Rn.map((e) => [e.meta.id, e.meta.name]));

const SPRITES = ["dot", "square", "disc", "glint", "star", "shard", "ring", "streak", "rune", "cross", "puff", "bubble", "petal", "ember"];
const FORM_SHAPES = ["orb", "ring", "star", "poly", "rays", "spiral", "mandala", "lattice", "cells", "crack", "vortex", "aurora", "waves", "eye", "flower", "nebula", "blob", "sigil", "pillar", "dome", "aura"];
const TRANS = ["none", "dissolve", "pop", "iris", "wipe", "glitch"];

const COMMON_P = [
  S_("blend", "Blend", ["normal", "add", "screen", "shadow", "dither"], "normal", "Blend", false),
  N_("opacity", "Opacity", 0, 1, 0.05, 1, "Blend"),
  S_("z", "Depth", ["back", "front"], "front", "Blend", false),
  S_("pal", "Palette", ["main", "accent"], "main", "Colour", false),
  N_("hue", "Hue shift", -180, 180, 1, 0, "Colour", true),
  N_("bright", "Brightness", -3, 3, 0.25, 0, "Colour"),
  S_("anchor", "Anchor", ["ground", "body", "head", "sky", "screen"], "body", "Place", false),
  N_("dx", "Offset x", -80, 80, 1, 0, "Place"),
  N_("dy", "Offset y", -60, 60, 1, 0, "Place"),
  N_("t0", "Delay (s)", 0, 6, 0.05, 0, "Timing"),
  N_("life", "Lasts (s, 0 = whole)", 0, 8, 0.05, 0, "Timing"),
  S_("enter", "Enters with", TRANS, "none", "Timing", false),
  N_("tin", "Enter time", 0, 2, 0.05, 0.25, "Timing"),
  S_("exit", "Leaves with", TRANS, "dissolve", "Timing", false),
  N_("tout", "Exit time", 0, 2, 0.05, 0.35, "Timing"),
];

const TYPE_P = {
  emitter: [
    S_("shape", "Emit from", ["point", "ring", "disc", "line", "arc", "spiral", "star", "grid", "ground", "sky", "silhouette"], "point", "Emission", false),
    N_("radius", "Shape radius", 0, 70, 1, 8, "Emission"),
    N_("squash", "Perspective", 0.15, 1, 0.05, 1, "Emission"),
    S_("pattern", "Pattern", ["burst", "stream", "pulse", "wave", "implode"], "burst", "Emission", false),
    N_("count", "Burst size", 1, 300, 1, 40, "Emission"),
    N_("rate", "Stream rate /s", 0, 300, 1, 40, "Emission"),
    N_("interval", "Pulse gap (s)", 0.05, 3, 0.05, 0.6, "Emission"),
    S_("dir", "Direction", ["out", "in", "up", "down", "tangent", "angle", "random"], "out", "Emission", false),
    N_("angle", "Angle (deg)", -180, 180, 1, -90, "Emission"),
    N_("spread", "Spread (deg)", 0, 360, 1, 360, "Emission"),
    N_("speed", "Speed", 0, 320, 1, 70, "Emission"),
    N_("speedVar", "Speed variety", 0, 1, 0.05, 0.4, "Emission"),
    N_("plife", "Particle life (s)", 0.08, 6, 0.02, 0.9, "Emission"),
    N_("plifeVar", "Life variety", 0, 1, 0.05, 0.35, "Emission"),
    N_("gravity", "Gravity", -400, 400, 2, 0, "Motion"),
    N_("drag", "Drag", 0, 8, 0.05, 1.5, "Motion"),
    N_("swirl", "Swirl", -12, 12, 0.1, 0, "Motion"),
    N_("attract", "Pull to centre", -300, 300, 2, 0, "Motion"),
    N_("noise", "Turbulence", 0, 400, 2, 0, "Motion"),
    N_("noiseScale", "Turbulence size", 0.01, 0.25, 0.005, 0.06, "Motion"),
    N_("waveAmp", "Wave sway", 0, 20, 0.5, 0, "Motion"),
    N_("waveFreq", "Wave speed", 0, 24, 0.5, 6, "Motion"),
    B_("orbit", "Orbit the centre", false, "Motion"),
    N_("orbitSpeed", "Orbit speed", -8, 8, 0.1, 2, "Motion"),
    N_("bounce", "Floor bounce", 0, 1, 0.05, 0, "Motion"),
    B_("swarm", "Swarm (living)", false, "Motion"),
    N_("jitter", "Jitter", 0, 3, 0.1, 0, "Motion"),
    S_("sprite", "Particle", SPRITES, "dot", "Look", false),
    N_("size", "Size", 0.5, 12, 0.1, 2, "Look"),
    N_("sizeEnd", "End size ×", 0, 3, 0.05, 0.4, "Look"),
    N_("sizeVar", "Size variety", 0, 1, 0.05, 0.4, "Look"),
    S_("colorMode", "Colour by", ["life", "random", "speed", "height"], "life", "Look", false),
    N_("cStart", "Colour at birth", 0, 6, 0.25, 0, "Look"),
    N_("cEnd", "Colour at death", 0, 6, 0.25, 4, "Look"),
    N_("trail", "Trail length", 0, 16, 1, 0, "Look"),
    N_("spin", "Spin", -20, 20, 0.5, 0, "Look"),
    N_("flicker", "Flicker", 0, 1, 0.05, 0, "Look"),
    B_("outline", "Dark outline", false, "Look"),
    S_("fade", "Dies by", ["dither", "shrink", "pop"], "dither", "Look", false),
    N_("glow", "Glow", 0, 2, 0.05, 0.6, "Light"),
  ],
  form: [
    S_("shape", "Shape", FORM_SHAPES, "orb", "Shape", false),
    N_("radius", "Radius", 2, 80, 0.5, 18, "Shape"),
    N_("thick", "Thickness", 0.02, 1, 0.01, 0.3, "Shape"),
    N_("points", "Points / arms", 2, 16, 1, 5, "Shape"),
    N_("inner", "Inner size", 0, 1, 0.01, 0.4, "Shape"),
    N_("sharp", "Sharpness", 0.2, 6, 0.05, 1.5, "Shape"),
    N_("cell", "Cell size", 2, 24, 0.5, 7, "Shape"),
    N_("tilt", "Perspective tilt", 0, 0.85, 0.01, 0, "Shape"),
    N_("rot0", "Rotation (deg)", -180, 180, 1, 0, "Motion"),
    N_("spin", "Spin", -6, 6, 0.05, 0, "Motion"),
    N_("pulse", "Pulse", 0, 0.6, 0.01, 0, "Motion"),
    N_("pulseF", "Pulse rate", 0, 6, 0.05, 1, "Motion"),
    S_("grow", "Growth", ["none", "expand", "burst", "collapse", "breathe", "flicker"], "none", "Motion", false),
    N_("growT", "Growth time (s)", 0.05, 3, 0.05, 0.5, "Motion"),
    N_("drift", "Wander", 0, 24, 0.5, 0, "Motion"),
    S_("tex", "Texture", ["none", "fbm", "ridged", "cells", "stripes", "checker", "dots", "scales", "circuit", "grain"], "none", "Texture", false),
    N_("texScale", "Texture scale", 0.02, 0.6, 0.01, 0.15, "Texture"),
    N_("texSpeed", "Texture scroll", -3, 3, 0.05, 0.3, "Texture"),
    N_("texAmt", "Texture amount", 0, 1, 0.05, 0.5, "Texture"),
    S_("warp", "Distortion", ["none", "swirl", "ripple", "wobble", "kaleido", "shear", "glitch", "twist"], "none", "Distort", false),
    N_("warpAmt", "Distortion amount", 0, 3, 0.05, 1, "Distort"),
    N_("folds", "Folds", 2, 12, 1, 6, "Distort"),
    S_("shade", "Shading", ["banded", "rim", "bevel", "facet", "hollow", "flat"], "banded", "Look", false),
    N_("contrast", "Contrast", 0.3, 2, 0.05, 1, "Look"),
    N_("cut", "Edge cut", 0, 0.7, 0.01, 0.05, "Look"),
    B_("outline", "Dark outline", false, "Look"),
    S_("dither", "Dither", ["bayer", "noise", "hard"], "bayer", "Look", false),
    N_("lightAng", "Light angle", -180, 180, 1, -135, "Look"),
    N_("cFlat", "Flat colour", 0, 6, 0.25, 2, "Look"),
    N_("glow", "Glow", 0, 2, 0.05, 0.5, "Light"),
    N_("emissive", "Self-light", 0, 1, 0.05, 0.2, "Light"),
  ],
  strands: [
    S_("style", "Style", ["lightning", "tendril", "vine", "root", "ribbon", "orbit", "chain", "web"], "tendril", "Shape", false),
    N_("count", "Strands", 1, 16, 1, 5, "Shape", true),
    N_("length", "Length", 4, 120, 1, 34, "Shape"),
    S_("from", "Grow from", ["center", "ground", "sky", "ring", "silhouette"], "center", "Shape", false),
    S_("dir", "Direction", ["out", "up", "down", "in", "angle", "random"], "out", "Shape", false),
    N_("angle", "Angle (deg)", -180, 180, 1, -90, "Shape", true),
    N_("spread", "Spread (deg)", 0, 360, 1, 360, "Shape", true),
    N_("radius", "Ring / orbit radius", 0, 60, 1, 14, "Shape"),
    N_("tilt", "Orbit tilt", 0, 0.92, 0.01, 0.6, "Shape"),
    N_("curl", "Curl", -6, 6, 0.05, 0.8, "Motion"),
    N_("wiggle", "Wiggle", 0, 2, 0.02, 0.4, "Motion"),
    N_("freq", "Wiggle waves", 0, 4, 0.05, 1, "Motion"),
    N_("speed", "Motion speed", 0, 6, 0.05, 1, "Motion"),
    N_("regen", "Re-strike (s)", 0.03, 1, 0.01, 0.12, "Motion"),
    N_("grow", "Growth time (s)", 0, 3, 0.05, 0.4, "Motion"),
    N_("jag", "Jaggedness", 0, 1, 0.02, 0.5, "Motion"),
    N_("branch", "Branching", 0, 1, 0.02, 0.3, "Motion"),
    N_("thick", "Thickness", 0.5, 6, 0.1, 1.6, "Look"),
    N_("taper", "Taper", 0, 1, 0.02, 0.8, "Look"),
    N_("beads", "Beads", 0, 12, 1, 3, "Look"),
    B_("leaves", "Leaves and thorns", false, "Look"),
    B_("outline", "Dark outline", true, "Look"),
    N_("cCore", "Core colour", 0, 5, 0.25, 0, "Look"),
    N_("glow", "Glow", 0, 2, 0.05, 0.5, "Light"),
  ],
  aura: [
    S_("style", "Atmosphere", ["fog", "stars", "motes", "rain", "snow", "beams", "gridfloor", "vignette", "groundglow", "embers"], "motes", "Shape", false),
    N_("density", "Density", 0, 1, 0.02, 0.5, "Shape", true),
    N_("speed", "Speed", 0, 3, 0.05, 1, "Motion"),
    N_("size", "Size", 0.5, 4, 0.1, 1, "Look"),
    N_("angle", "Slant (deg)", -60, 60, 1, 0, "Look"),
    N_("cIdx", "Colour", 0, 6, 0.25, 2, "Look"),
    N_("glow", "Glow", 0, 2, 0.05, 0.4, "Light"),
  ],
  echo: [
    S_("fx", "Built-in effect", BUILTIN_IDS, BUILTIN_IDS[0], "Source", true),
    N_("eseed", "Its seed", 1, 999, 1, 1, "Source", true),
    N_("esize", "Its scale", 0.4, 2, 0.05, 1, "Source", true),
    N_("ecount", "Its particles", 0, 3, 0.05, 1, "Source", true),
    N_("espeed", "Its speed", 0.1, 3, 0.05, 1, "Source"),
    B_("recolor", "Use this palette", true, "Source", true),
    S_("mirror", "Mirror", ["none", "x", "y", "quad", "kaleido"], "none", "Distort", false),
    N_("folds", "Kaleido folds", 3, 12, 1, 6, "Distort"),
    N_("swirl", "Swirl", -4, 4, 0.05, 0, "Distort"),
    N_("ripple", "Ripple", 0, 6, 0.1, 0, "Distort"),
    N_("zoom", "Zoom", 0.3, 3, 0.05, 1, "Distort"),
    N_("spin", "Rotate", -3, 3, 0.05, 0, "Distort"),
  ],
};
const TYPE_LABEL = { emitter: "Particles", form: "Shape", strands: "Strands", aura: "Atmosphere", echo: "Echo" };

const GENOME_P = [
  S_("kind", "Playback", ["loop", "oneshot"], "loop", "Creation", true),
  N_("dur", "Length (s)", 0.4, 8, 0.05, 2.4, "Creation", true),
  N_("speed", "Overall speed", 0.2, 3, 0.05, 1, "Creation"),
  B_("actor", "Show the character", false, "Creation", true),
  N_("feedback", "Afterimage", 0, 0.96, 0.01, 0, "Post"),
  N_("fbZoom", "Afterimage zoom", 0.9, 1.12, 0.005, 1.02, "Post"),
  N_("fbRot", "Afterimage turn", -0.12, 0.12, 0.005, 0, "Post"),
  N_("fbRise", "Afterimage rise", -2, 2, 0.05, 0, "Post"),
  S_("warp", "Screen warp", ["none", "shimmer", "lens", "ripple", "swirl", "shake"], "none", "Post", false),
  N_("warpAmt", "Warp amount", 0, 3, 0.05, 1, "Post"),
  N_("chroma", "Colour split", 0, 3, 1, 0, "Post"),
  B_("posterize", "Snap to palette", false, "Post"),
  N_("pixel", "Chunky pixels", 1, 4, 1, 1, "Post"),
  B_("scan", "Scanlines", false, "Post"),
  N_("hueCycle", "Prismatic drift", 0, 2, 0.05, 0, "Post", true),
  B_("heartbeat", "Heartbeat", false, "Post"),
  N_("twin", "Twin core spacing", 0, 40, 1, 0, "Post"),
];

const SCHEMA = { common: COMMON_P, type: TYPE_P, genome: GENOME_P };
const PMAP = {};
for (const t in TYPE_P) { PMAP[t] = {}; for (const p of [...COMMON_P, ...TYPE_P[t]]) PMAP[t][p.k] = p; }
const GMAP = Object.fromEntries(GENOME_P.map((p) => [p.k, p]));

function cleanVal(p, v) {
  if (p.t === "n") { v = Number(v); if (!Number.isFinite(v)) return p.def; return clamp(v, p.min, p.max); }
  if (p.t === "s") return p.opts.includes(v) ? v : p.def;
  return typeof v === "boolean" ? v : !!p.def;
}
function newLayer(type, o = {}) {
  const ly = { type, on: true };
  for (const p of [...COMMON_P, ...TYPE_P[type]]) ly[p.k] = p.def;
  if (type === "aura") { ly.z = "back"; ly.anchor = "screen"; ly.exit = "dissolve"; }
  if (type === "echo") { ly.anchor = "ground"; ly.exit = "none"; }
  if (type === "emitter") ly.exit = "none";
  Object.assign(ly, o);
  return cleanLayer(ly);
}
function cleanLayer(ly) {
  if (!ly || !TYPE_P[ly.type]) return null;
  const out = { type: ly.type, on: ly.on !== false, name: typeof ly.name === "string" ? ly.name.slice(0, 40) : "" };
  for (const p of [...COMMON_P, ...TYPE_P[ly.type]]) out[p.k] = cleanVal(p, ly[p.k] ?? p.def);
  return out;
}
function cleanPal(arr, fb) {
  const a = Array.isArray(arr) ? arr.filter(isHex).slice(0, 9) : [];
  return a.length >= 2 ? a : fb.slice();
}
const DEFAULT_PAL = ["#ffffff", "#f4d8ff", "#c88aff", "#8a4af2", "#5a26b0", "#341660", "#160a28"];
function cleanGenome(g) {
  if (!g || typeof g !== "object") throw new Error("That isn't a creation.");
  const out = { v: 1 };
  for (const p of GENOME_P) out[p.k] = cleanVal(p, g[p.k] ?? p.def);
  out.name = typeof g.name === "string" && g.name.trim() ? g.name.trim().slice(0, 48) : "Untitled creation";
  out.seed = typeof g.seed === "string" ? g.seed.slice(0, 40) : "";
  out.arch = ARCH_IDS.includes(g.arch) ? g.arch : "arcane";
  out.palette = cleanPal(g.palette, DEFAULT_PAL);
  out.accent = cleanPal(g.accent, out.palette);
  out.palStyle = typeof g.palStyle === "string" ? g.palStyle.slice(0, 16) : "natural";
  out.traits = Array.isArray(g.traits) ? g.traits.filter((t) => ANOM_IDS.includes(t)).slice(0, 12) : [];
  out.tags = Array.isArray(g.tags) ? g.tags.filter((t) => typeof t === "string" && /^[a-z]{2,10}$/.test(t)).slice(0, 6) : [];
  out.stage = clamp(Math.round(Number(g.stage) || 1), 1, 4);
  out.gen = clamp(Math.round(Number(g.gen) || 0), 0, 999);
  out.parents = Array.isArray(g.parents) ? g.parents.filter((s) => typeof s === "string").map((s) => s.slice(0, 48)).slice(0, 3) : [];
  out.recipe = typeof g.recipe === "string" ? g.recipe.slice(0, 24) : "";
  out.edited = !!g.edited;
  out.layers = (Array.isArray(g.layers) ? g.layers : []).map(cleanLayer).filter(Boolean).slice(0, 10);
  if (!out.layers.length) out.layers.push(newLayer("form"));
  return out;
}
