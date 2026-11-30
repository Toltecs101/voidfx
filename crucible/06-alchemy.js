/* ============================================================
   Alchemy: combining, recipes, reactions, evolution, mutation.
   Every outcome is deterministic: the same ingredients and the
   same variation number always give the same result.
   ============================================================ */
const BUILTIN_ESS = {
  "earth-rift": { tags: ["earth", "fire", "stone"], arch: "infernal", t: ["crack", "rise"] },
  "thorn-snare": { tags: ["nature", "earth"], arch: "organic", t: ["vines", "burst"] },
  whirlwind: { tags: ["air", "motion"], arch: "storm", t: ["vortex", "galaxy"] },
  "smoke-bomb": { tags: ["void", "air"], arch: "spectral", t: ["nebula", "burst"] },
  "crown-splash": { tags: ["water"], arch: "fluid", t: ["waves", "fountain"] },
  petrify: { tags: ["stone", "earth"], arch: "crystalline", t: ["cells", "auraF"] },
  materialize: { tags: ["tech", "light"], arch: "mechanical", t: ["lattice", "silrise"] },
  "sonic-roar": { tags: ["sound", "air"], arch: "storm", t: ["waves", "spray"] },
  "chrono-stop": { tags: ["time", "arcane"], arch: "geometric", t: ["sigil", "orbit"] },
  "confetti-popper": { tags: ["joy"], arch: "chaotic", t: ["spray", "gridpulse"] },
  "warp-gate": { tags: ["void", "arcane", "cosmic"], arch: "abyssal", t: ["vortex", "implode"] },
  "soul-release": { tags: ["spirit", "light"], arch: "spectral", t: ["auraF", "silrise"] },
  "loot-burst": { tags: ["metal", "joy"], arch: "solar", t: ["star", "fountain"] },
  "level-up": { tags: ["light", "joy"], arch: "solar", t: ["pillar", "rise"] },
  "damage-pop": { tags: ["blood", "sound"], arch: "chaotic", t: ["star", "burst"] },
  "arrow-volley": { tags: ["metal", "motion"], arch: "mechanical", t: ["rain", "crack"] },
  "parry-clash": { tags: ["metal", "light"], arch: "solar", t: ["star", "spray"] },
  "spore-burst": { tags: ["nature", "poison"], arch: "organic", t: ["blob", "drift"] },
  "paint-splat": { tags: ["water", "joy"], arch: "fluid", t: ["blob", "spray"] },
  "summon-circle": { tags: ["arcane", "light"], arch: "arcane", t: ["sigil", "pillar"] },
  "sleepy-zzz": { tags: ["dream"], arch: "spectral", t: ["drift", "motes"] },
  "stun-stars": { tags: ["dream", "cosmic"], arch: "cosmic", t: ["orbits", "orbit"] },
  "firework-burst": { tags: ["fire", "joy", "light"], arch: "solar", t: ["burst", "rays"] },
  thruster: { tags: ["fire", "tech"], arch: "mechanical", t: ["pillar", "rise"] },
  "landing-dust": { tags: ["earth", "air"], arch: "organic", t: ["ring", "spray"] },
  "charge-cannon": { tags: ["light", "tech", "storm"], arch: "cosmic", t: ["implode", "rays"] },
  "phoenix-rise": { tags: ["fire", "spirit"], arch: "infernal", t: ["rays", "fountain"] },
  "meteor-shower": { tags: ["cosmic", "fire", "stone"], arch: "cosmic", t: ["comet", "crack"] },
  "blade-storm": { tags: ["metal", "spirit"], arch: "geometric", t: ["orbit", "star"] },
};

function ingFromBuiltin(id) {
  const e = VFX.Rn.find((x) => x.meta.id === id), m = e.meta, ess = BUILTIN_ESS[id] || { tags: [], arch: "arcane", t: ["burst"] };
  let owns = false;
  try { owns = !!e.make({ ...m.demo, actor: { feet: () => [80, 78], silhouette: () => M.stockSilhouette(80, 78) } }).ownsActor; } catch {}
  const pal = m.palette.slice(), accent = pal.map((h) => shiftHex(h, 150));
  const g = cleanGenome({ name: m.name, arch: ess.arch, kind: m.kind === "loop" ? "loop" : "oneshot", dur: Math.max(1.2, (m.duration || 1) + 0.9), palette: pal, accent, palStyle: "natural",
    layers: [newLayer("echo", { name: m.name, fx: id, recolor: false })], actor: !!m.actor && !owns, tags: ess.tags });
  g.tags = ess.tags.slice();
  const r = new Rng(hashStr("ess:" + id)), x = { kind: g.kind, sprites: ARCHS[ess.arch].sprites, arch: ess.arch };
  const essLayers = ess.t.map((t) => TPL[t](r, x));
  return { kind: "builtin", id, name: m.name, g, ess: essLayers, fp: "B:" + id, builtin: true };
}
function ingFromGenome(g) { return { kind: "creation", name: g.name, g, ess: g.layers.filter((l) => l.on), fp: "G:" + genomeSeed(g), builtin: false }; }

/* ---------- palettes ---------- */
function fusePal(P, Q, mode, r) {
  const n = Math.max(5, Math.min(7, Math.round((P.palette.length + Q.palette.length) / 2)));
  const rs = (arr) => Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / (n - 1))]);
  const a = rs(P.palette), b = rs(Q.palette);
  const mid = (arr) => hexOklch(arr[Math.floor(arr.length / 2)]);
  if (mode === "split") return { main: a.map((h, i) => (i < n / 2 ? h : b[i])), accent: rs(Q.accent) };
  if (mode === "hue") { const [, Cb, hb] = mid(b); return { main: a.map((h) => { const [L] = hexOklch(h); return oklch(L, Math.max(0.03, Cb) * 1.05, hb + r.range(-12, 12)); }), accent: rs(P.accent) }; }
  if (mode === "harmonic") { const [, Ca, ha] = mid(a), [, Cb, hb] = mid(b); const h = (ha + hueDiff(ha, hb) / 2 + 360 + (r.chance(0.3) ? 180 : 0)) % 360; return { main: ramp(h, Math.max(Ca, Cb, 0.08), n), accent: ramp(h + r.pick([150, 180, 210]), Math.max(Ca, Cb, 0.08), n) }; }
  const t = r.range(0.35, 0.65);
  return { main: a.map((h, i) => mixHex(h, b[i], t)), accent: rs(r.chance(0.5) ? P.accent : Q.accent) };
}

/* ---------- layer crossover ---------- */
const SHAPE_TRACE = { lattice: ["tex", "checker"], cells: ["tex", "cells"], crack: ["tex", "cells"], nebula: ["tex", "fbm"], waves: ["warp", "ripple"], spiral: ["warp", "swirl"], vortex: ["warp", "swirl"], rays: ["warp", "kaleido"], star: ["warp", "kaleido"], poly: ["warp", "kaleido"], mandala: ["warp", "kaleido"], flower: ["warp", "kaleido"], blob: ["warp", "wobble"], eye: ["tex", "dots"], sigil: ["tex", "circuit"], ring: ["tex", "stripes"], orb: ["tex", "scales"], dome: ["tex", "scales"], aurora: ["tex", "stripes"], pillar: ["tex", "stripes"], aura: ["tex", "fbm"] };
const FORM_EMIT = { ring: "ring", star: "star", poly: "star", rays: "ring", spiral: "spiral", mandala: "ring", lattice: "grid", cells: "disc", crack: "ground", vortex: "ring", aurora: "line", waves: "ring", eye: "disc", flower: "star", nebula: "disc", blob: "disc", sigil: "ring", pillar: "line", dome: "ring", aura: "silhouette", orb: "disc" };
const GROUP_SRC = { Shape: "a", Emission: "a", Motion: "b", Look: "mix", Texture: "b", Distort: "b", Light: "mix", Colour: "a", Timing: "a", Blend: "a", Place: "a", Source: "a" };

function crossover(a, b, r, rep) {
  const c = clone(a);
  for (const p of TYPE_P[a.type]) {
    const g = GROUP_SRC[p.grp] || "a";
    if (g === "a") continue;
    if (p.t === "n" && g === "mix") c[p.k] = clamp(lerp(a[p.k], b[p.k], r.range(-0.25, 1.25)), p.min, p.max);
    else if (g === "b" || r.chance(0.5)) c[p.k] = b[p.k];
  }
  if (a.type === "form" && a.shape !== b.shape) {
    const [k, v] = SHAPE_TRACE[b.shape] || ["tex", "fbm"];
    if (k === "tex") { c.tex = v; c.texAmt = r.range(0.45, 0.8); c.texScale = r.range(0.1, 0.25); }
    else { c.warp = v; c.warpAmt = v === "kaleido" ? 1 : r.range(0.6, 1.3); }
    c.folds = clamp(a.points + b.points, 3, 12); c.points = clamp(Math.round((a.points + b.points) / 2 + r.int(-1, 2)), 2, 16);
    rep.notes.push(`its ${a.shape} took on the ${b.shape}'s ${k === "tex" ? "pattern" : "motion"}`);
  }
  if (a.type === "emitter" && a.sprite !== b.sprite && r.chance(0.45)) {
    const third = SPRITES.filter((s) => s !== a.sprite && s !== b.sprite);
    c.sprite = third[hashStr(a.sprite + b.sprite) % third.length];
    rep.notes.push(`${a.sprite} and ${b.sprite} particles fused into ${c.sprite}s`);
  }
  if (a.type === "strands" && a.style !== b.style) rep.notes.push(`${a.style} strands borrowed ${b.style} motion`);
  c.name = hybridName(a, b);
  return c;
}
function hybridName(a, b) { const n1 = (a.name || TYPE_LABEL[a.type]).split(" ")[0], n2 = (b.name || TYPE_LABEL[b.type]).split(" ").pop(); return n1 === n2 ? n1 : `${n1} ${n2.toLowerCase()}`; }

function transmute(src, donor, r, rep) {
  if (!donor || src.type === donor.type) return crossover(src, donor || src, r, rep);
  const s = src, d = donor;
  if (s.type === "form" && d.type === "emitter") {
    rep.notes.push(`${d.sprite} particles now pour from the ${s.shape}'s outline`);
    return E({ name: `${cap(s.shape)} spill`, shape: FORM_EMIT[s.shape] || "ring", radius: s.radius * 0.9, squash: 1 - s.tilt, anchor: s.anchor, dx: s.dx, dy: s.dy, pattern: d.pattern, rate: d.rate, count: d.count, interval: d.interval,
      dir: s.spin ? "tangent" : "out", swirl: clamp(s.spin * 1.6 + d.swirl, -12, 12), speed: d.speed * 0.7, gravity: d.gravity * 0.6, drag: d.drag, noise: d.noise, plife: d.plife, sprite: d.sprite, size: d.size, sizeEnd: d.sizeEnd, glow: d.glow, trail: d.trail, pal: r.chance(0.5) ? "accent" : "main" });
  }
  if (s.type === "emitter" && d.type === "form") {
    rep.notes.push(`${s.sprite} particles bent into a ${d.shape} path`);
    return E({ ...s, shape: FORM_EMIT[d.shape] || "ring", radius: d.radius, squash: 1 - d.tilt, swirl: clamp(s.swirl + d.spin * 2, -12, 12), orbit: d.spin !== 0 && r.chance(0.4), orbitSpeed: d.spin * 1.5 || 2, name: `${cap(d.shape)} ${s.sprite}s` });
  }
  if ((s.type === "form" || s.type === "emitter") && d.type === "strands") {
    rep.notes.push(`${d.style} strands grew out of the ${s.type === "form" ? s.shape : "particle cloud"}`);
    return St({ name: `${cap(d.style)} crown`, style: d.style, from: s.type === "form" ? "ring" : s.shape === "ground" ? "ground" : "center", radius: s.type === "form" ? s.radius * 0.55 : s.radius, count: clamp(s.type === "form" ? s.points : Math.round(s.count / 12), 2, 10), length: s.type === "form" ? s.radius * 1.3 : clamp(s.speed * s.plife * 0.4, 10, 70), dir: s.dir === "up" ? "up" : "out", curl: d.curl, wiggle: clamp(d.wiggle + (s.noise || 0) / 300, 0, 2), freq: d.freq, thick: d.thick, glow: d.glow, regen: d.regen, jag: d.jag, branch: d.branch, tilt: s.tilt || d.tilt, leaves: d.leaves, anchor: s.anchor });
  }
  if (s.type === "strands" && d.type !== "strands") {
    const c = clone(s);
    if (d.type === "form") { c.from = "ring"; c.radius = d.radius * 0.5; c.count = clamp(d.points, 2, 12); c.curl = clamp(c.curl + d.spin, -6, 6); }
    else if (d.type === "emitter") { c.wiggle = clamp(c.wiggle + d.noise / 200, 0, 2); c.speed = clamp(d.speed / 50, 0.3, 6); }
    rep.notes.push(`${s.style} strands took on a new rhythm`);
    return c;
  }
  if (s.type === "echo" || d.type === "echo") {
    const e = s.type === "echo" ? clone(s) : clone(d), o = s.type === "echo" ? d : s;
    e.recolor = true;
    if (o.type === "form") { e.mirror = "kaleido"; e.folds = clamp(o.points + 1, 3, 12); e.spin = o.spin * 0.5; }
    else if (o.type === "emitter") { e.swirl = clamp(o.swirl * 0.4 + 0.8, -4, 4); e.ripple = clamp(o.noise / 60, 0, 6); }
    else { e.mirror = "quad"; e.ripple = 1.5; }
    rep.notes.push(`${BUILTIN_NAMES[e.fx]} was folded into something new`);
    return e;
  }
  const c = clone(s); c.hue = clamp(c.hue + r.range(30, 90) * r.sign(), -180, 180); c.pal = c.pal === "main" ? "accent" : "main";
  return c;
}
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
function transformedEcho(ing, r) {
  return newLayer("echo", { name: `${ing.name} echo`, fx: ing.id, recolor: true, mirror: r.pick(["kaleido", "quad", "x", "kaleido"]), folds: r.int(4, 9), swirl: r.chance(0.5) ? r.range(-2, 2) : 0, ripple: r.chance(0.4) ? r.range(0.5, 2.5) : 0, zoom: r.range(0.7, 1.2), spin: r.chance(0.4) ? r.range(-0.6, 0.6) : 0, opacity: r.range(0.6, 1), z: r.pick(["back", "front"]), anchor: "ground" });
}

/* ---------- reactions: the system reads properties and responds ---------- */
const warmth = (g) => { const [, C, h] = hexOklch(g.palette[Math.floor(g.palette.length / 2)]); return C < 0.04 ? 0 : h < 75 || h > 330 ? 1 : h > 170 && h < 285 ? -1 : 0; };
const midL = (g) => hexOklch(g.palette[Math.floor(g.palette.length / 2)])[0];
const gravSign = (I) => { let s = 0; for (const l of I.ess) if (l.type === "emitter") s += Math.sign(l.gravity); return Math.sign(s); };
const has = (I, f) => I.ess.some(f);
const POINTY = { star: 1, poly: 1, flower: 1, mandala: 1, rays: 1, sigil: 1 };
const pointy = (l) => l.type === "form" && POINTY[l.shape];
const tagged = (I, ...t) => t.some((x) => I.g.tags.includes(x));
const REACTIONS = [
  { id: "steam", name: "Steam", test: (P, Q) => warmth(P.g) * warmth(Q.g) === -1, make: (P, Q, r) => [E({ name: "Steam", shape: "disc", radius: 14, pattern: "stream", rate: r.range(16, 30), dir: "up", spread: 40, speed: 18, gravity: -35, noise: 60, plife: 1.6, sprite: "puff", size: 2.6, sizeEnd: 1.6, cStart: 1, cEnd: 3, glow: 0.2, pal: "accent" })] },
  { id: "suspension", name: "Suspension", test: (P, Q) => gravSign(P) * gravSign(Q) === -1, make: (P, Q, r) => [E({ name: "Suspended motes", shape: "ring", radius: r.range(14, 24), pattern: "stream", rate: 14, plife: 3, orbit: true, orbitSpeed: r.sign() * 1.2, squash: 0.5, speed: 0, sprite: r.pick(["glint", "disc", "shard"]), size: 2, sizeEnd: 0.8, glow: 0.7, fade: "shrink" })] },
  { id: "resonance", name: "Resonance", test: (P, Q) => has(P, pointy) && has(Q, pointy), make: (P, Q, r) => { const a = P.ess.find(pointy), b = Q.ess.find(pointy); const k = clamp(a.points + b.points, 4, 12); return [F({ name: "Resonance", shape: "mandala", points: k, radius: r.range(20, 30), warp: "kaleido", folds: k, spin: r.sign() * 0.3, glow: 0.6, z: "back", opacity: 0.85 })]; } },
  { id: "crystallize", name: "Crystallise", test: (P, Q) => (tagged(P, "crystal", "stone") && tagged(Q, "water")) || (tagged(Q, "crystal", "stone") && tagged(P, "water")), make: (P, Q, r) => [F({ name: "Frozen ripple", shape: "cells", radius: r.range(14, 22), cell: 4, thick: 0.4, shade: "facet", outline: true, warp: "ripple", warpAmt: 1.2, folds: 6, glow: 0.6 })] },
  { id: "ignition", name: "Ignition", test: (P, Q) => (tagged(P, "fire") && tagged(Q, "nature", "air", "storm")) || (tagged(Q, "fire") && tagged(P, "nature", "air", "storm")), make: (P, Q, r) => [F({ name: "Flare", shape: "rays", radius: r.range(20, 30), points: r.int(8, 14), sharp: 1.5, inner: 0.4, glow: 1.2, emissive: 0.5, z: "back", grow: "flicker" }), Au({ name: "Embers", style: "embers", density: 0.6, cIdx: 1, glow: 0.5 })] },
  { id: "eclipse", name: "Eclipse", test: (P, Q) => (midL(P.g) < 0.45 && midL(Q.g) > 0.6) || (midL(Q.g) < 0.45 && midL(P.g) > 0.6), make: (P, Q, r) => [F({ name: "Corona", shape: "rays", radius: r.range(18, 24), points: 16, sharp: 0.8, inner: 0.55, glow: 1.2, z: "back" }), F({ name: "Dark disc", shape: "orb", radius: r.range(7, 10), blend: "shadow", shade: "flat", cFlat: 6, glow: 0, emissive: 0 })] },
  { id: "rhythm", name: "Rhythm", test: (P, Q) => P.g.kind !== Q.g.kind, make: (P, Q, r) => [E({ name: "Heartbeat ring", shape: "ring", radius: 4, pattern: "pulse", count: 36, interval: round(clamp(Math.min(P.g.dur, Q.g.dur) / 2, 0.4, 1.4)), dir: "out", speed: 90, drag: 3, plife: 0.6, sprite: "dot", size: 1.4, glow: 0.6, fade: "shrink" })] },
  { id: "entangle", name: "Entanglement", test: (P, Q) => has(P, (l) => l.type === "strands" || (l.type === "emitter" && l.count > 40)) && has(Q, (l) => l.type === "strands" || (l.type === "emitter" && l.count > 40)), make: (P, Q, r) => [St({ name: "Entangled web", style: "web", count: r.int(5, 8), length: r.range(22, 34), branch: 0.5, tilt: 0.3, glow: 0.5, z: "back", opacity: 0.8 })] },
  { id: "shockwave", name: "Shockwave", test: (P, Q) => (P.g.kind === "oneshot" && has(Q, (l) => l.shape === "ring" || l.shape === "waves")) || (Q.g.kind === "oneshot" && has(P, (l) => l.shape === "ring" || l.shape === "waves")), make: (P, Q, r) => [F({ name: "Shockwave", shape: "waves", radius: r.range(26, 36), anchor: "ground", tilt: 0.75, sharp: 1.2, glow: 0.5, z: "back", grow: "expand", growT: 0.5 })] },
  { id: "interference", name: "Interference", test: () => true, make: (P, Q, r) => { const b = Q.ess.find((l) => l.type === "form"); const [k, v] = SHAPE_TRACE[b?.shape] || ["tex", "stripes"]; return [F({ name: "Interference ring", shape: "ring", radius: r.range(16, 26), thick: 0.2, tilt: r.range(0.4, 0.7), [k]: v, texAmt: 0.6, warpAmt: 1, folds: 6, spin: 0.6, glow: 0.5, z: "back", pal: "accent" })]; } },
];

/* ---------- hidden recipes (the codex) ---------- */
const R_ = (id, name, need, arch, hint, make) => ({ id, name, need, arch, hint, make });
const RECIPES = [
  R_("steamwraith", "Steam Wraith", ["fire", "water"], "spectral", "When flame meets the tide, something rises that is neither.", (c, r, g) => { c.push(TPL.silrise(r, { sprites: ["puff"] }), F({ name: "Vapour body", shape: "nebula", radius: 22, sharp: 1, z: "back", glow: 0.4 })); g.feedback = 0.7; g.fbRise = -1; g.actor = true; }),
  R_("magmaheart", "Magma Heart", ["fire", "stone"], "infernal", "Stone remembers the heat it was born in.", (c, r, g) => { c.push(F({ name: "Lava crust", shape: "cells", radius: 16, cell: 5, thick: 0.5, shade: "banded", emissive: 0.8, glow: 1.2, pulse: 0.08, pulseF: 0.6 }), TPL.embers(r)); g.warp = "shimmer"; g.warpAmt = 0.8; }),
  R_("stormfront", "Stormfront", ["water", "air"], "storm", "Wet air, heavy sky. Something is coming.", (c, r) => { c.push(TPL.rainA(r), St({ name: "Sky strikes", style: "lightning", from: "sky", dir: "down", count: 3, length: 70, regen: 0.15, jag: 0.7, branch: 0.5, thick: 1.5, glow: 1, pal: "accent" })); }),
  R_("eclipse", "Total Eclipse", ["void", "light"], "cosmic", "Darkness and light, perfectly aligned.", (c, r, g) => { c.push(F({ name: "Corona", shape: "rays", radius: 26, points: 18, sharp: 0.9, inner: 0.6, glow: 1.4, z: "back", spin: 0.05 }), F({ name: "Moon", shape: "orb", radius: 9, blend: "shadow", shade: "flat", cFlat: 6, glow: 0 })); addTrait(g, "gravity", r); }),
  R_("paradox", "Paradox Loop", ["time", "void"], "abyssal", "A moment that keeps arriving.", (c, r, g) => { c.push(F({ name: "Time spiral", shape: "spiral", radius: 24, points: 3, spin: -1.6, z: "back" }), TPL.sigil(r, {})); addTrait(g, "afterimage", r); g.fbRot = 0.06; }),
  R_("spiritgrove", "Spirit Grove", ["nature", "spirit"], "organic", "Every tree keeps a ghost.", (c, r, g) => { c.push(TPL.vines(r, {}), TPL.silrise(r, { sprites: ["dot"] }), TPL.motes(r)); g.actor = true; }),
  R_("venomtide", "Venom Tide", ["poison", "water"], "alien", "Bright colours are a warning.", (c, r) => { c.push(F({ name: "Toxic pool", shape: "waves", radius: 30, anchor: "ground", tilt: 0.75, sharp: 1, glow: 0.6, z: "back" }), TPL.fountain(r, { sprites: ["bubble"] })); }),
  R_("clockwork", "Clockwork Engine", ["metal", "time"], "mechanical", "Teeth that bite on the second.", (c, r) => { c.push(F({ name: "Gear", shape: "star", points: 12, inner: 0.75, sharp: 0.4, radius: 16, spin: 0.8, shade: "bevel", outline: true, tex: "circuit", texAmt: 0.4 }), TPL.chains(r)); }),
  R_("geode", "Resonant Geode", ["sound", "stone"], "crystalline", "Strike a stone and listen to it sing.", (c, r, g) => { c.push(TPL.cells(r, {}), F({ name: "Song rings", shape: "waves", radius: 30, sharp: 1.5, glow: 0.4, z: "back" })); g.warp = "ripple"; g.warpAmt = 0.6; }),
  R_("carnival", "Starfall Carnival", ["cosmic", "joy"], "cosmic", "The sky throws a party.", (c, r) => { c.push(TPL.comet(r), TPL.stars(r), E({ name: "Star confetti", shape: "sky", pattern: "stream", rate: 30, dir: "down", spread: 30, speed: 30, noise: 40, plife: 2.6, sprite: "star", size: 1.6, colorMode: "random", glow: 0.6 })); }),
  R_("astral", "Astral Sigil", ["arcane", "cosmic"], "arcane", "Draw the circle with starlight.", (c, r) => { c.push(TPL.sigil(r, {}), TPL.galaxy(r, { sprites: ["glint"] }), TPL.stars(r)); }),
  R_("phantom", "Phantom Signal", ["tech", "spirit"], "mechanical", "A ghost in the wires.", (c, r, g) => { c.push(TPL.auraF(r), TPL.silrise(r, { sprites: ["square"] })); g.chroma = 1; g.scan = true; g.actor = true; addTrait(g, "glitch", r); }),
  R_("hellmouth", "Hellmouth", ["fire", "void"], "infernal", "Some doors only open downward.", (c, r, g) => { c.push(F({ name: "Maw", shape: "vortex", radius: 18, inner: 0.5, points: 3, spin: -2.2, tilt: 0.55, anchor: "ground", glow: 1.2 }), TPL.rise(r, { sprites: ["ember"] })); g.warp = "lens"; g.warpAmt = 0.7; }),
  R_("firestorm", "Firestorm Vortex", ["fire", "air"], "infernal", "Wind feeds fire. Fire feeds wind.", (c, r, g) => { c.push(F({ name: "Fire funnel", shape: "spiral", radius: 26, points: 4, spin: 3, sharp: 1.6, glow: 1, tilt: 0.3 }), TPL.galaxy(r, { sprites: ["ember"] })); g.warp = "shimmer"; }),
  R_("fossil", "Fossil Dial", ["stone", "time"], "geometric", "Ages pressed flat into rock.", (c, r, g) => { c.push(TPL.sigil(r, {}), F({ name: "Ammonite", shape: "spiral", radius: 14, points: 1, sharp: 2, spin: 0.2, shade: "bevel", outline: true })); addTrait(g, "ancient", r); }),
  R_("radiant", "Radiant Edge", ["light", "metal"], "solar", "A blade polished until it shines on its own.", (c, r) => { c.push(F({ name: "Edge star", shape: "star", points: 4, inner: 0.12, sharp: 3, radius: 22, shade: "facet", outline: true, glow: 1.2, spin: 0.4 }), TPL.orbit(r, { sprites: ["glint"] })); }),
  R_("nightmare", "Nightmare Bloom", ["dream", "void"], "abyssal", "Sleep deep enough and something blooms back.", (c, r, g) => { c.push(TPL.flower(r, {}), TPL.eye(r)); addTrait(g, "negative", r); }),
  R_("bubblegala", "Bubble Gala", ["joy", "water"], "fluid", "Every pop is a tiny cheer.", (c, r) => { c.push(TPL.fountain(r, { sprites: ["bubble"] }), TPL.drift(r, { sprites: ["bubble"] })); }),
  R_("colossus", "Dust Colossus", ["earth", "air"], "storm", "The ground stands up and walks.", (c, r) => { c.push(F({ name: "Dust column", shape: "vortex", radius: 20, inner: 0.15, points: 3, spin: 2.6, tilt: 0.2, tex: "fbm", texAmt: 0.6 }), TPL.fog(r), TPL.rise(r, { sprites: ["puff"] })); }),
  R_("orbital", "Orbital Array", ["tech", "cosmic"], "mechanical", "Satellites hold their stations.", (c, r) => { c.push(TPL.orbits(r), TPL.lattice(r, {}), TPL.gridfloor(r)); }),
  R_("crimson", "Crimson Edge", ["blood", "metal"], "chaotic", "Sharp enough to draw a colour out.", (c, r, g) => { c.push(TPL.spray(r, { sprites: ["shard"] }), F({ name: "Slash", shape: "star", points: 2, inner: 0.05, sharp: 4, radius: 26, rot0: 35, shade: "facet", outline: true, glow: 1 })); g.palette = ramp(20, 0.2, g.palette.length, { Llo: 0.08 }); }),
  R_("lucid", "Lucid Halo", ["dream", "light"], "spectral", "Awake inside the dream.", (c, r, g) => { c.push(TPL.halo(r), TPL.motes(r), TPL.auraF(r)); g.actor = true; }),
  R_("hollowchoir", "Hollow Choir", ["spirit", "void"], "spectral", "Voices from the space between stars.", (c, r, g) => { c.push(TPL.eye(r), TPL.tendrils(r, {})); addTrait(g, "afterimage", r); }),
  R_("druid", "Druidic Bloom", ["arcane", "nature"], "organic", "The old circle, overgrown.", (c, r) => { c.push(TPL.sigil(r, {}), TPL.vines(r, {}), TPL.flower(r, {})); }),
  R_("cathedral", "Prism Cathedral", ["crystal", "light"], "crystalline", "Light goes in white and comes out singing.", (c, r, g) => { c.push(TPL.cells(r, {}), TPL.pillar(r, {})); addTrait(g, "prismatic", r); }),
  R_("attractor", "Strange Attractor", ["chaos", "order"], "geometric", "Chaos, if you watch long enough, has a shape.", (c, r) => { c.push(F({ name: "Attractor", shape: "spiral", radius: 26, points: 2, sharp: 2.4, spin: 1.2, warp: "kaleido", folds: 5 }), TPL.gridpulse(r, { sprites: ["cross"] })); }),
  R_("xenoflora", "Xenoflora", ["alien", "nature"], "alien", "It grows. It watches. It grows.", (c, r, g) => { c.push(TPL.flower(r, {}), TPL.tendrils(r, {})); const p = makePalette(r, r.range(90, 130), 0.2, g.palette.length, "bio"); g.palette = p.main; g.accent = p.accent; }),
  R_("lightningrod", "Lightning Rod", ["storm", "metal"], "storm", "Raise iron to the sky and wait.", (c, r) => { c.push(TPL.pillar(r, {}), St({ name: "Strikes", style: "lightning", from: "sky", dir: "down", count: 2, length: 66, regen: 0.09, jag: 0.6, branch: 0.6, thick: 2, glow: 1.2 })); }),
  R_("rainbowmist", "Rainbow Mist", ["water", "light"], "fluid", "Sun through spray.", (c, r, g) => { c.push(F({ name: "Arc", shape: "ring", radius: 32, thick: 0.18, dy: 12, glow: 0.6, z: "back", tex: "stripes", texAmt: 0.3 }), TPL.fog(r)); const p = makePalette(r, r.range(0, 360), 0.14, g.palette.length, "iridescent"); g.palette = p.main; }),
  R_("hivemind", "Hivemind", ["alien", "spirit"], "alien", "One thought, a thousand bodies.", (c, r) => { c.push(TPL.swarm(r, { sprites: ["dot"] }), TPL.eye(r)); }),
  R_("entropy", "Entropy Engine", ["chaos", "void"], "chaotic", "Everything falls apart, beautifully.", (c, r, g) => { c.push(TPL.crack(r, {}), TPL.implode(r, { sprites: ["square"] })); addTrait(g, "glitch", r); }),
  R_("gravewarden", "Gravewarden", ["spirit", "stone"], "spectral", "Someone has to keep watch over the old stones.", (c, r, g) => { c.push(TPL.pillar(r, {}), TPL.auraF(r), TPL.crack(r, {})); g.actor = true; }),
];
function addTrait(g, id, r) { if (!g.traits.includes(id)) { g.traits.push(id); anom(id).apply(g, r); } }
function findRecipes(ta, tb) {
  return RECIPES.filter(({ need: [a, b] }) => (ta.includes(a) && tb.includes(b)) || (ta.includes(b) && tb.includes(a)));
}

/* ---------- the fusion itself ---------- */
function combine(ings, variation = 0) {
  if (ings.length > 2) {
    const first = combine(ings.slice(0, 2), variation);
    const second = combine([ingFromGenome(first.g), ings[2]], variation);
    second.rep.chain = first.rep;
    second.g.parents = ings.map((i) => i.name).slice(0, 3);
    return second;
  }
  const [A, B] = ings;
  const fps = [A.fp, B.fp].sort();
  const r = new Rng(hashStr("fuse1:" + fps.join("+") + ":" + variation));
  const [P, Q] = r.chance(0.5) ? [A, B] : [B, A];
  const rep = { reactions: [], recipe: null, notes: [], mutation: null, gained: [] };
  const cands = [...findRecipes(A.g.tags, B.g.tags), null];
  const recipe = cands[variation % cands.length];
  const arch = recipe?.arch || (r.chance(0.5) ? P.g.arch : Q.g.arch);
  const pal = fusePal(P.g, Q.g, r.weighted([["blend", 3], ["split", 2], ["hue", 2], ["harmonic", 2]]), r);
  const pe = P.ess.filter((l) => l.type !== "echo"), qe = Q.ess.filter((l) => l.type !== "echo");
  const lead = (arr) => (arr.length ? r.weighted(arr.map((l) => [l, l.type === "form" ? 3 : l.type === "aura" ? 0.4 : 2])) : null);
  const a = lead(pe) || P.ess[0], b = lead(qe) || Q.ess[0];
  const layers = [];
  layers.push(a.type === b.type ? crossover(a, b, r, rep) : transmute(a, b, r, rep));
  const matched = r.shuffle(REACTIONS.slice(0, -1)).filter((x) => x.test(P, Q)).slice(0, 2);
  if (!matched.length) matched.push(REACTIONS[REACTIONS.length - 1]);
  for (const rx of matched) { layers.push(...rx.make(P, Q, r)); rep.reactions.push(rx.name); }
  const rest = qe.filter((l) => l !== b);
  if (rest.length) layers.push(transmute(r.pick(rest), r.pick(pe.filter((l) => l !== a)) || a, r, rep));
  const bi = [A, B].filter((x) => x.builtin);
  if (bi.length && r.chance(0.55)) { const e = transformedEcho(r.pick(bi), r); layers.push(e); rep.notes.push(`a folded echo of ${e.name.replace(/ echo$/, "")} hums underneath`); }
  const mixed = P.g.kind !== Q.g.kind;
  const g = {
    v: 1, name: "", seed: "", arch, kind: mixed ? "loop" : P.g.kind, dur: round(clamp((P.g.dur + Q.g.dur) / 2 * 1.1, 0.8, 6)), palette: pal.main, accent: pal.accent, palStyle: "natural",
    layers, traits: [], tags: [], stage: 1, gen: Math.max(A.g.gen, B.g.gen) + 1, parents: [A.name, B.name], actor: A.g.actor || B.g.actor, edited: true,
  };
  for (const p of GENOME_P) if (g[p.k] === undefined) g[p.k] = P.g[p.k] ?? p.def;
  for (const k of ["feedback", "fbZoom", "fbRot", "fbRise", "warp", "warpAmt", "chroma", "posterize", "pixel", "scan"]) g[k] = r.chance(0.5) ? P.g[k] : Q.g[k];
  for (const t of [...new Set([...A.g.traits, ...B.g.traits])]) if (t !== "singularity" && r.chance(0.4)) addTrait(g, t, r);
  if (recipe) { recipe.make(g.layers, r, g); rep.recipe = recipe; g.recipe = recipe.id; }
  // mutation: more likely the rarer the parents are
  const mut = 0.12 + 0.03 * (RARITY.indexOf(rarityOf(A.g)) + RARITY.indexOf(rarityOf(B.g)));
  if (r.chance(mut)) {
    const pool = ANOMS.filter((x) => x.p && !g.traits.includes(x.id));
    const pick = r.weighted(pool.map((x) => [x, 1 / x.tier]));
    addTrait(g, pick.id, r); rep.mutation = pick;
  }
  if (g.kind === "oneshot") for (const l of g.layers) if (l.type === "emitter" && l.pattern !== "burst" && !l.life) l.life = round(Math.max(0.5, g.dur - 0.4));
  const out = cleanGenome(g);
  out.tags = [...new Set([...(recipe ? recipe.need : []), ...deriveTags(out), ...A.g.tags.slice(0, 2), ...B.g.tags.slice(0, 2)])].slice(0, 6);
  out.name = recipe ? (variation >= cands.length ? `${recipe.name} ${roman(Math.floor(variation / cands.length) + 1)}` : recipe.name) : fuseName(P.name, Q.name, arch, r);
  rep.gained = out.traits.filter((t) => !A.g.traits.includes(t) && !B.g.traits.includes(t));
  return { g: out, rep };
}
const roman = (n) => ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] || String(n);
function fuseName(a, b, arch, r) {
  const wa = a.replace(/ · .*$/, "").split(/\s+/), wb = b.replace(/ · .*$/, "").split(/\s+/);
  const A = ARCHS[arch] || ARCHS.arcane;
  const pat = r.weighted([["mix", 3], ["arch", 2], ["port", 2]]);
  if (pat === "mix") return `${wa[0]} ${wb[wb.length - 1]}`.replace(/^The /, "");
  if (pat === "arch") return `${r.pick(A.adj)} ${wb[wb.length - 1]}`;
  const x = wa[wa.length - 1], y = wb[wb.length - 1];
  const left = x.slice(0, Math.max(2, Math.ceil(x.length * 0.55))), right = y.slice(Math.floor(y.length * 0.45));
  return `${r.pick(A.adj)} ${cap((left + right).toLowerCase())}`;
}

/* ---------- evolution: Spark → Awakened → Ascendant → Apex ---------- */
const STAGES = ["", "Spark", "Awakened", "Ascendant", "Apex"];
const baseName = (n) => n.replace(/ · (Awakened|Ascendant|Apex)$/, "");
function evolve(g) {
  if (g.stage >= 4) return null;
  const r = new Rng(hashStr("evo1:" + genomeSeed(g) + ":" + g.stage));
  const c = clone(g), A = ARCHS[c.arch] || ARCHS.arcane, x = { kind: c.kind, sprites: A.sprites, arch: c.arch }, notes = [];
  c.stage = g.stage + 1;
  for (const l of c.layers) {
    if (l.type === "emitter") { l.count = Math.min(300, l.count * 1.3); l.rate = Math.min(300, l.rate * 1.3); l.glow = Math.min(2, l.glow + 0.15); }
    if (l.type === "form") { l.radius = Math.min(80, l.radius * 1.12); l.glow = Math.min(2, l.glow + 0.2); l.emissive = Math.min(1, l.emissive + 0.1); }
    if (l.type === "strands") { l.length = Math.min(120, l.length * 1.15); l.glow = Math.min(2, l.glow + 0.2); }
  }
  notes.push("grew stronger and brighter");
  const before = new Set(c.traits);
  if (c.stage === 2) {
    const have = new Set(c.layers.map((l) => l.name));
    const pool = [...A.extra, ...A.body].filter(([id]) => TPL[id]);
    for (let i = 0; i < 6; i++) { const id = r.weighted(pool); const l = TPL[id](r, x); if (!have.has(l.name)) { c.layers.push(l); notes.push(`grew ${l.name.toLowerCase()}`); break; } }
  }
  if (c.stage === 3) {
    const f = firstForm(c);
    if (f) { f.warp = "kaleido"; f.folds = r.int(5, 9); notes.push("found its symmetry"); }
    c.layers.push(r.chance(0.5) ? TPL.halo(r) : TPL.sigil(r, x));
    c.palette = c.palette.slice(); c.palette[0] = "#ffffff"; notes.push("burns white-hot at the core");
    if (r.chance(0.6)) gainTrait(c, r);
  }
  if (c.stage === 4) {
    const shape = r.pick(["mandala", "sigil", "rays", "vortex"]);
    c.layers.unshift(F({ name: "Apex crown", shape, radius: r.range(38, 46), points: r.int(6, 10), tilt: shape === "sigil" ? 0.6 : 0, anchor: shape === "sigil" ? "ground" : "body", spin: r.sign() * 0.2, glow: 0.6, opacity: 0.75, z: "back", inner: 0.5, enter: "iris", tin: 0.6 }));
    if (!c.feedback) { c.feedback = 0.6; c.fbZoom = 1.02; } else if (c.warp === "none") { c.warp = "lens"; c.warpAmt = 0.8; }
    gainTrait(c, r); notes.push("reached its apex form");
  }
  c.name = baseName(g.name) + (c.stage > 1 ? " · " + STAGES[c.stage] : "");
  c.parents = [g.name]; c.edited = true;
  const out = cleanGenome(c);
  out.tags = deriveTags(out);
  return { g: out, notes, gained: out.traits.filter((t) => !before.has(t)) };
}
function gainTrait(c, r) {
  const pool = ANOMS.filter((x) => x.p && !c.traits.includes(x.id));
  if (!pool.length) return;
  const pick = r.weighted(pool.map((x) => [x, 1 / x.tier]));
  addTrait(c, pick.id, r);
}

/* ---------- mutation ---------- */
const MUT_SKIP = { fx: 1 };
function mutate(g, wild, n) {
  const r = new Rng(hashStr("mut1:" + genomeSeed(g) + ":" + n + (wild ? "w" : "s")));
  const c = clone(g), k = wild ? 0.45 : 0.15, notes = [];
  for (const l of c.layers) for (const p of TYPE_P[l.type]) {
    if (MUT_SKIP[p.k]) continue;
    if (p.t === "n" && r.chance(wild ? 0.5 : 0.3)) l[p.k] = clamp(l[p.k] * (1 + r.range(-k, k)) + r.range(-k, k) * (p.max - p.min) * 0.08, p.min, p.max);
    else if (p.t === "s" && wild && r.chance(0.1)) l[p.k] = r.pick(p.opts);
  }
  const dh = wild ? r.range(-120, 120) : r.range(-22, 22);
  c.palette = c.palette.map((h) => shiftHex(h, dh)); c.accent = c.accent.map((h) => shiftHex(h, dh * 0.6));
  notes.push(`hue shifted ${Math.round(dh)}°`);
  const A = ARCHS[c.arch] || ARCHS.arcane, x = { kind: c.kind, sprites: A.sprites, arch: c.arch };
  if (wild && r.chance(0.35)) { const id = r.weighted([...A.body, ...A.extra]); const l = TPL[id](r, x); c.layers.push(l); notes.push(`sprouted ${l.name.toLowerCase()}`); }
  if (wild && c.layers.length > 2 && r.chance(0.2)) { const i = r.int(1, c.layers.length - 1); notes.push(`shed ${(c.layers[i].name || TYPE_LABEL[c.layers[i].type]).toLowerCase()}`); c.layers.splice(i, 1); }
  const before = new Set(c.traits);
  if (r.chance(wild ? 0.22 : 0.06)) gainTrait(c, r);
  if (wild) c.name = makeName(r, A, c);
  c.parents = [g.name]; c.edited = true;
  const out = cleanGenome(c);
  out.tags = deriveTags(out);
  return { g: out, notes, gained: out.traits.filter((t) => !before.has(t)) };
}
