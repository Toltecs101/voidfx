/* ============================================================
   Genesis: seeds → creations. A seed string always grows the same
   creation (generator v1), on any device.
   ============================================================ */
const one = (x) => x.kind === "oneshot";
const spr = (r, x) => r.pick(x.sprites);
const F = (o) => newLayer("form", o), E = (o) => newLayer("emitter", o), St = (o) => newLayer("strands", o), Au = (o) => newLayer("aura", o);

/* Layer templates. Each returns a fresh layer with seeded parameters. */
const TPL = {
  orb: (r, x) => F({ name: "Core", shape: "orb", radius: r.range(5, 12), shade: r.pick(["bevel", "rim", "banded"]), glow: r.range(0.6, 1.4), emissive: r.range(0.2, 0.6), pulse: r.range(0.03, 0.15), pulseF: r.range(0.5, 2), grow: one(x) ? "burst" : "breathe", growT: one(x) ? r.range(0.2, 0.5) : r.range(0.5, 1.2), tex: r.chance(0.45) ? r.pick(["fbm", "ridged", "cells", "scales"]) : "none", texAmt: r.range(0.3, 0.7), texScale: r.range(0.1, 0.3), outline: r.chance(0.4) }),
  ring: (r, x) => F({ name: "Ring", shape: "ring", radius: r.range(14, 30), thick: r.range(0.08, 0.3), tilt: r.chance(0.5) ? r.range(0.45, 0.75) : 0, anchor: r.pick(["body", "ground"]), grow: one(x) ? "expand" : "breathe", growT: r.range(0.3, 0.8), glow: r.range(0.3, 1), shade: r.pick(["banded", "rim"]), tex: r.chance(0.5) ? r.pick(["stripes", "dots", "circuit", "cells"]) : "none", texAmt: 0.5, spin: r.range(-1, 1), z: "back" }),
  star: (r, x) => F({ name: "Star", shape: "star", radius: r.range(10, 20), points: r.int(4, 8), inner: r.range(0.22, 0.5), sharp: r.range(1, 3), shade: r.pick(["facet", "bevel", "banded"]), spin: r.sign() * r.range(0.2, 1.2), glow: r.range(0.4, 1), emissive: 0.3, outline: r.chance(0.6), grow: one(x) ? "expand" : "none", growT: r.range(0.25, 0.5) }),
  poly: (r, x) => F({ name: "Polygon", shape: "poly", radius: r.range(10, 22), points: r.int(3, 8), shade: r.pick(["hollow", "rim", "facet"]), thick: r.range(0.15, 0.4), spin: r.sign() * r.range(0.2, 1.5), glow: r.range(0.3, 0.9), outline: r.chance(0.5), tilt: r.chance(0.3) ? r.range(0.5, 0.7) : 0, grow: one(x) ? r.pick(["expand", "burst"]) : "none" }),
  rays: (r, x) => F({ name: "Rays", shape: "rays", radius: r.range(18, 34), points: r.int(6, 20), sharp: r.range(0.5, 2.5), inner: r.range(0.3, 0.6), glow: r.range(0.7, 1.4), emissive: 0.4, spin: r.sign() * r.range(0.05, 0.4), blend: r.chance(0.4) ? "add" : "normal", z: r.chance(0.6) ? "back" : "front", grow: one(x) ? "burst" : "breathe", growT: r.range(0.2, 0.6) }),
  spiral: (r, x) => F({ name: "Spiral", shape: "spiral", radius: r.range(16, 32), points: r.int(2, 5), sharp: r.range(0.6, 2), spin: r.sign() * r.range(1, 3), tex: r.chance(0.3) ? "fbm" : "none", texAmt: 0.5, glow: r.range(0.4, 1), tilt: r.chance(0.3) ? r.range(0.3, 0.6) : 0, grow: one(x) ? "expand" : "none" }),
  mandala: (r, x) => F({ name: "Mandala", shape: "mandala", radius: r.range(16, 28), points: r.int(5, 10), thick: r.range(0.2, 0.6), spin: r.sign() * r.range(0.1, 0.6), glow: r.range(0.3, 0.9), emissive: 0.3, shade: r.pick(["banded", "rim"]), grow: one(x) ? "expand" : "none" }),
  lattice: (r, x) => F({ name: "Lattice", shape: "lattice", radius: r.range(18, 30), points: r.pick([4, 6]), cell: r.range(4, 8), thick: r.range(0.15, 0.35), spin: r.range(-0.2, 0.2), tilt: r.chance(0.4) ? r.range(0.5, 0.7) : 0, anchor: r.pick(["body", "ground"]), glow: r.range(0.3, 0.8), z: "back", grow: one(x) ? "expand" : "breathe" }),
  cells: (r, x) => F({ name: "Crystal cluster", shape: "cells", radius: r.range(10, 20), cell: r.range(3, 6), thick: r.range(0.3, 0.6), shade: "facet", outline: true, glow: r.range(0.4, 1), emissive: 0.35, grow: one(x) ? "expand" : "none", growT: r.range(0.3, 0.6), lightAng: r.range(-170, -100) }),
  cellsSoft: (r, x) => F({ name: "Cell mass", shape: "cells", radius: r.range(12, 22), cell: r.range(4, 8), thick: r.range(0.2, 0.4), shade: "banded", warp: "wobble", warpAmt: r.range(0.4, 0.9), glow: 0.5, grow: one(x) ? "expand" : "breathe" }),
  crack: (r, x) => F({ name: "Fracture", shape: "crack", radius: r.range(18, 34), anchor: "ground", tilt: 0.75, cell: r.range(4, 8), thick: r.range(0.5, 1), glow: 0.9, emissive: 0.5, grow: one(x) ? "expand" : "breathe", growT: r.range(0.25, 0.6), z: "back" }),
  vortex: (r, x) => F({ name: "Vortex", shape: "vortex", radius: r.range(12, 24), points: r.int(2, 5), inner: r.range(0.3, 0.6), spin: r.sign() * r.range(1, 3), warp: "swirl", warpAmt: r.range(0.3, 0.8), tilt: r.chance(0.35) ? r.range(0.3, 0.55) : 0, glow: r.range(0.5, 1), grow: one(x) ? "expand" : "none" }),
  aurora: (r) => F({ name: "Aurora", shape: "aurora", radius: r.range(28, 40), anchor: "head", dy: -6, glow: 0.4, emissive: 0.3, blend: r.chance(0.5) ? "add" : "normal", z: "back", cut: 0.08 }),
  waves: (r, x) => F({ name: "Waves", shape: "waves", radius: r.range(20, 36), sharp: r.range(0.5, 2), anchor: r.pick(["ground", "body"]), tilt: 0.72, glow: 0.4, z: "back", grow: one(x) ? "expand" : "none" }),
  eye: (r) => F({ name: "Eye", shape: "eye", radius: r.range(10, 18), anchor: r.pick(["body", "head"]), dy: -6, outline: true, glow: r.range(0.4, 0.9), emissive: 0.3 }),
  flower: (r, x) => F({ name: "Bloom", shape: "flower", radius: r.range(10, 18), points: r.int(4, 8), sharp: r.range(0.5, 2), spin: r.sign() * r.range(0.1, 0.5), outline: r.chance(0.5), shade: r.pick(["banded", "bevel"]), glow: 0.5, grow: one(x) ? "expand" : "breathe" }),
  nebula: (r) => F({ name: "Nebula", shape: "nebula", radius: r.range(22, 38), sharp: r.range(0.5, 2), glow: 0.4, z: "back", contrast: r.range(0.8, 1.3), spin: r.range(-0.15, 0.15) }),
  blob: (r, x) => F({ name: "Blob", shape: "blob", radius: r.range(12, 22), points: r.int(3, 6), shade: "bevel", outline: true, glow: 0.5, grow: one(x) ? "expand" : "none" }),
  sigil: (r, x) => F({ name: "Sigil", shape: "sigil", radius: r.range(16, 28), points: r.int(5, 8), anchor: "ground", tilt: r.range(0.6, 0.75), spin: r.sign() * r.range(0.3, 0.8), thick: 0.2, glow: 0.7, emissive: 0.5, z: "back", grow: one(x) ? "expand" : "none" }),
  pillar: (r, x) => F({ name: "Pillar", shape: "pillar", radius: r.range(14, 24), thick: r.range(0.15, 0.35), anchor: "ground", glow: 1, emissive: 0.6, blend: r.chance(0.4) ? "add" : "normal", grow: one(x) ? "burst" : "flicker", growT: 0.3 }),
  dome: (r) => F({ name: "Shield", shape: "dome", radius: r.range(18, 28), anchor: "ground", thick: 0.3, cell: r.range(4, 6), blend: "screen", glow: 0.5 }),
  auraF: (r) => F({ name: "Body aura", shape: "aura", radius: r.range(10, 18), thick: r.range(0.5, 1), z: "back", glow: 0.6, cut: 0.02 }),
  halo: (r) => F({ name: "Halo", shape: "ring", radius: r.range(6, 9), thick: 0.16, anchor: "head", dy: -6, tilt: 0.72, glow: 0.8, emissive: 0.5, spin: 0.5 }),

  burst: (r, x) => E({ name: "Burst", shape: r.pick(["point", "ring", "point"]), radius: r.range(2, 8), pattern: "burst", count: r.int(30, 90), interval: r.range(0.7, 1.6), dir: "out", speed: r.range(60, 150), drag: r.range(2, 4), plife: r.range(0.5, 1.2), sprite: spr(r, x), size: r.range(1.2, 3), sizeEnd: r.range(0.2, 0.6), cEnd: r.range(3, 5), glow: r.range(0.4, 1), trail: r.chance(0.4) ? r.int(2, 5) : 0, gravity: r.chance(0.4) ? r.range(60, 180) : 0, spin: r.range(-8, 8) }),
  fountain: (r, x) => E({ name: "Fountain", shape: "point", anchor: "ground", pattern: one(x) ? "burst" : "stream", rate: r.range(30, 70), count: r.int(40, 80), dir: "angle", angle: -90, spread: r.range(30, 70), speed: r.range(90, 160), gravity: r.range(160, 260), bounce: r.chance(0.4) ? r.range(0.2, 0.5) : 0, plife: r.range(1, 1.6), sprite: spr(r, x), size: r.range(1.2, 2.6), cEnd: r.range(3, 5), glow: 0.5, drag: 0.4 }),
  rise: (r, x) => E({ name: "Rising", shape: r.pick(["line", "ground"]), radius: r.range(10, 24), anchor: "ground", pattern: "stream", rate: r.range(20, 60), dir: "up", spread: 20, speed: r.range(15, 45), drag: 0.5, noise: r.range(40, 120), plife: r.range(1, 2), gravity: -r.range(10, 40), sprite: spr(r, x), size: r.range(1, 2.4), cStart: r.range(0, 1), cEnd: r.range(3, 5), glow: r.range(0.4, 0.9), flicker: r.chance(0.4) ? 0.4 : 0 }),
  implode: (r, x) => E({ name: "Inflow", shape: "ring", radius: r.range(24, 40), pattern: "implode", rate: r.range(30, 80), plife: r.range(0.5, 0.9), sprite: r.pick(["streak", "dot", spr(r, x)]), size: r.range(1, 2), sizeEnd: 0.6, cStart: 3, cEnd: 0, trail: r.int(0, 4), glow: 0.6, squash: r.range(0.5, 1) }),
  orbit: (r, x) => E({ name: "Orbiters", shape: "ring", radius: r.range(10, 22), pattern: "stream", rate: r.range(8, 20), plife: r.range(2, 3.5), orbit: true, orbitSpeed: r.sign() * r.range(1.5, 3.5), squash: r.range(0.4, 0.75), speed: 0, sprite: r.pick(["glint", "rune", "star", spr(r, x)]), size: r.range(1.4, 3), sizeEnd: 0.8, cStart: 0, cEnd: 2, glow: 0.8, fade: "shrink" }),
  galaxy: (r, x) => E({ name: "Galaxy", shape: "disc", radius: r.range(10, 24), pattern: "stream", rate: r.range(40, 90), dir: "tangent", swirl: r.sign() * r.range(3, 7), attract: r.range(20, 60), speed: r.range(20, 50), plife: r.range(1.2, 2.4), squash: r.range(0.45, 0.7), sprite: r.pick(["dot", "glint", "dot"]), size: r.range(1, 1.8), colorMode: "random", glow: 0.5, drag: 0.6 }),
  rain: (r) => E({ name: "Downpour", shape: "sky", pattern: "stream", rate: r.range(20, 60), dir: "down", spread: 6, speed: r.range(120, 200), plife: 0.9, sprite: "streak", size: 1.4, gravity: 200, cStart: 1, cEnd: 3, glow: 0.2, drag: 0 }),
  spray: (r, x) => E({ name: "Spray", shape: "arc", radius: 4, pattern: "burst", count: r.int(30, 70), interval: r.range(0.6, 1.4), dir: "angle", angle: -90 + r.range(-60, 60), spread: r.range(40, 110), speed: r.range(80, 200), gravity: r.range(80, 200), drag: r.range(1, 2), plife: r.range(0.6, 1.1), sprite: spr(r, x), size: r.range(1, 2.4), cEnd: 4, glow: 0.5 }),
  drift: (r, x) => E({ name: "Drift", shape: "disc", radius: r.range(14, 30), pattern: "stream", rate: r.range(10, 30), dir: "random", speed: r.range(4, 14), noise: r.range(40, 90), plife: r.range(2, 4), sprite: spr(r, x), size: r.range(1.6, 3), sizeEnd: 0.6, waveAmp: r.chance(0.5) ? r.range(1, 4) : 0, gravity: r.range(-8, 8), spin: r.range(-4, 4), glow: 0.4, cStart: 0.5, cEnd: 3.5, drag: 0.5 }),
  sprinkler: (r, x) => E({ name: "Sprinkler", shape: "point", pattern: "wave", rate: r.range(40, 100), dir: "angle", spread: r.range(10, 30), speed: r.range(50, 110), drag: r.range(1, 2), plife: r.range(0.7, 1.2), sprite: spr(r, x), size: r.range(1, 2), glow: 0.5, cEnd: 4 }),
  gridpulse: (r, x) => E({ name: "Grid pulse", shape: "grid", radius: r.range(15, 25), pattern: "pulse", count: r.int(10, 30), interval: r.range(0.3, 0.7), dir: "out", speed: r.range(0, 20), plife: r.range(0.3, 0.6), sprite: r.pick(["square", "cross", spr(r, x)]), size: r.range(1.5, 3), sizeEnd: 1, fade: "pop", glow: 0.4, cStart: 0, cEnd: 3 }),
  swarm: (r, x) => E({ name: "Swarm", shape: "disc", radius: r.range(12, 20), pattern: "stream", rate: r.range(15, 30), swarm: true, plife: r.range(2, 3), speed: 10, sprite: spr(r, x), size: r.range(1.2, 2.4), sizeEnd: 0.8, glow: 0.5, colorMode: "random", drag: 2 }),
  silrise: (r, x) => E({ name: "Soul smoke", shape: "silhouette", pattern: "stream", rate: r.range(20, 50), dir: "up", speed: r.range(10, 25), noise: r.range(30, 70), plife: r.range(0.8, 1.4), sprite: r.pick(["puff", "dot", spr(r, x)]), size: r.range(1.2, 2.4), sizeEnd: 0.3, gravity: -20, glow: 0.6, cStart: 0.5, cEnd: 4 }),
  comet: (r) => E({ name: "Comets", shape: "sky", pattern: "stream", rate: r.range(2, 5), dir: "angle", angle: r.range(55, 80), spread: 8, speed: r.range(120, 180), plife: 1, trail: r.int(8, 12), sprite: "disc", size: r.range(2, 3), sizeEnd: 0.8, outline: true, glow: 1, drag: 0, cStart: 0, cEnd: 2 }),

  lightning: (r) => St({ name: "Lightning", style: "lightning", from: r.pick(["center", "sky", "ring"]), count: r.int(2, 6), length: r.range(20, 50), regen: r.range(0.06, 0.2), jag: r.range(0.4, 0.8), branch: r.range(0.2, 0.6), thick: r.range(1, 2.5), glow: 0.8, dir: r.pick(["out", "down", "out"]), radius: r.range(4, 10), spread: 360, angle: 90 }),
  tendrils: (r, x) => St({ name: "Tendrils", style: "tendril", from: r.pick(["ground", "center", "ring"]), count: r.int(3, 8), length: r.range(18, 40), curl: r.sign() * r.range(1, 3), wiggle: r.range(0.3, 1), freq: r.range(0.5, 2), speed: r.range(0.6, 1.6), thick: r.range(1.5, 3), taper: 0.85, dir: r.pick(["up", "out"]), spread: r.range(90, 360), angle: -90, radius: r.range(6, 16), grow: one(x) ? r.range(0.3, 0.7) : 0.6, glow: 0.4 }),
  vines: (r, x) => St({ name: "Vines", style: "vine", from: "ground", count: r.int(3, 7), length: r.range(20, 44), dir: "up", spread: r.range(80, 140), curl: r.sign() * r.range(0.5, 2), wiggle: r.range(0.3, 0.8), leaves: true, thick: r.range(1, 2), radius: r.range(8, 20), grow: one(x) ? r.range(0.3, 0.8) : 0.9, branch: r.range(0.2, 0.6), glow: 0.2 }),
  roots: (r) => St({ name: "Roots", style: "root", from: "ground", count: r.int(4, 8), length: r.range(10, 20), dir: "down", spread: 170, curl: r.range(-1, 1), wiggle: 0.5, thick: r.range(1, 1.8), radius: r.range(10, 22), branch: 0.6, glow: 0.3, z: "back" }),
  ribbons: (r) => St({ name: "Ribbons", style: "ribbon", from: r.pick(["center", "ground"]), count: r.int(2, 4), length: r.range(30, 60), dir: r.pick(["up", "out"]), angle: -90, spread: r.range(60, 200), thick: r.range(1.5, 3), wiggle: r.range(0.3, 0.8), freq: r.range(0.5, 1.5), speed: r.range(0.8, 1.5), curl: r.range(-1.5, 1.5), glow: 0.4 }),
  orbits: (r) => St({ name: "Orbit rings", style: "orbit", count: r.int(1, 3), radius: r.range(10, 20), tilt: r.range(0.6, 0.85), beads: r.int(1, 4), thick: r.range(1.2, 2), speed: r.range(0.7, 1.6), glow: 0.6, outline: true }),
  chains: (r) => St({ name: "Chains", style: "chain", count: r.int(1, 2), radius: r.range(14, 22), tilt: 0.7, beads: r.int(0, 2), thick: 1.6, speed: r.range(0.6, 1.2), glow: 0.3 }),
  web: (r) => St({ name: "Web", style: "web", count: r.int(5, 8), length: r.range(20, 34), branch: r.range(0.3, 0.6), tilt: r.range(0, 0.5), speed: 0.5, glow: 0.4, z: "back" }),

  fog: (r) => Au({ name: "Fog", style: "fog", density: r.range(0.4, 0.7), cIdx: r.range(3, 4), speed: r.range(0.5, 1.5) }),
  stars: (r) => Au({ name: "Starfield", style: "stars", density: r.range(0.4, 0.9), cIdx: 1, glow: 0.4 }),
  motes: (r) => Au({ name: "Motes", style: "motes", density: r.range(0.3, 0.7), cIdx: r.range(1, 2), glow: 0.5, size: r.range(1, 2) }),
  rainA: (r) => Au({ name: "Rain", style: "rain", density: r.range(0.4, 0.8), angle: r.range(-15, 15), cIdx: 2 }),
  snow: (r) => Au({ name: "Snow", style: "snow", density: r.range(0.4, 0.8), cIdx: 0.5, size: 1.5 }),
  beams: (r) => Au({ name: "Light beams", style: "beams", density: r.range(0.5, 1), angle: r.range(-20, 20), glow: 0.6, cIdx: 1 }),
  gridfloor: () => Au({ name: "Grid floor", style: "gridfloor", cIdx: 2.5, glow: 0.4, anchor: "ground" }),
  vignette: (r) => Au({ name: "Vignette", style: "vignette", density: r.range(0.4, 0.7), blend: "shadow" }),
  groundglow: (r) => Au({ name: "Ground glow", style: "groundglow", density: r.range(0.3, 0.6), cIdx: 1.5, glow: 0.7, anchor: "ground" }),
  embers: (r) => Au({ name: "Embers", style: "embers", density: r.range(0.4, 0.8), cIdx: 1, glow: 0.5, size: 1.5 }),
};
const TPL_IDS = Object.keys(TPL);

/* Visual identities. Each has its own colour range, particle vocabulary and layer grammar. */
const ARCHS = {
  organic: { label: "Organic", w: 10, pts: 0, tags: ["nature"], hue: [[85, 150]], chroma: [0.1, 0.17], styles: [["natural", 5], ["analog", 3], ["pastel", 1], ["bio", 1]], sprites: ["petal", "puff", "dot", "bubble", "disc"], loop: 0.6,
    core: [["flower", 3], ["blob", 2], ["vines", 3], ["cellsSoft", 1]], body: [["drift", 3], ["burst", 2], ["rise", 2], ["fountain", 1]], extra: [["fog", 2], ["roots", 2], ["groundglow", 1], ["motes", 2], ["tendrils", 1]],
    post: (r, g) => { if (r.chance(0.15)) g.feedback = r.range(0.5, 0.7); },
    adj: ["Verdant", "Mossbound", "Blooming", "Thornlit", "Wild", "Sapsworn", "Feral", "Lush", "Rootborn"], noun: ["Bloom", "Grove", "Briar", "Seedheart", "Canopy", "Mycelium", "Thicket", "Pollen", "Sprout"] },
  cosmic: { label: "Cosmic", w: 10, pts: 0, tags: ["cosmic"], hue: [[220, 300]], chroma: [0.12, 0.2], styles: [["natural", 5], ["iridescent", 1], ["eclipse", 1], ["analog", 2]], sprites: ["glint", "star", "dot", "streak"], loop: 0.7,
    core: [["nebula", 3], ["spiral", 3], ["vortex", 1], ["ring", 1]], body: [["galaxy", 3], ["orbit", 2], ["implode", 2], ["burst", 1], ["comet", 1]], extra: [["stars", 3], ["orbits", 2], ["halo", 1], ["motes", 1]],
    post: (r, g) => { if (r.chance(0.2)) { g.warp = "lens"; g.warpAmt = r.range(0.5, 1); } if (r.chance(0.15)) g.feedback = r.range(0.55, 0.75); },
    adj: ["Astral", "Starforged", "Orbital", "Nebular", "Distant", "Celestial", "Lightyear", "Comet-Tailed"], noun: ["Nebula", "Orrery", "Starwell", "Galaxy", "Pulsar", "Quasar", "Meridian", "Zenith"] },
  crystalline: { label: "Crystalline", w: 9, pts: 0, tags: ["crystal"], hue: [[0, 360]], chroma: [0.07, 0.14], styles: [["natural", 4], ["analog", 2], ["iridescent", 1], ["pastel", 1]], sprites: ["shard", "glint", "square", "star"], loop: 0.5,
    core: [["cells", 4], ["star", 3], ["poly", 2], ["lattice", 1]], body: [["burst", 3], ["orbit", 1], ["spray", 2], ["fountain", 1]], extra: [["lightning", 1], ["ring", 2], ["stars", 1], ["groundglow", 1], ["halo", 1]],
    tweak: (l, r) => { if (l.type === "form") { if (l.shade === "banded") l.shade = r.pick(["facet", "bevel"]); l.outline = true; if (r.chance(0.4)) l.dither = "hard"; } if (l.type === "emitter" && r.chance(0.6)) { l.sprite = "shard"; l.spin = r.range(-12, 12); } },
    post: (r, g) => { if (r.chance(0.4)) g.posterize = true; },
    adj: ["Prismatic", "Faceted", "Glasswrought", "Quartz", "Gleaming", "Lucent", "Shardborn"], noun: ["Geode", "Prism", "Spire", "Shardheart", "Lattice", "Facet", "Crown"] },
  chaotic: { label: "Chaotic", w: 5, pts: 1, tags: ["chaos"], hue: [[0, 360]], chroma: [0.14, 0.24], styles: [["acid", 4], ["natural", 2], ["bloodmoon", 1]], sprites: ["square", "streak", "cross", "rune", "dot"], loop: 0.55,
    core: [["crack", 2], ["rays", 2], ["star", 1], ["blob", 1], ["spiral", 1]], body: [["burst", 2], ["spray", 2], ["sprinkler", 2], ["gridpulse", 1]], extra: [["lightning", 3], ["vignette", 1], ["motes", 1]],
    tweak: (l, r) => { if (l.type === "form" && r.chance(0.6)) { l.warp = r.pick(["glitch", "twist", "wobble"]); l.warpAmt = r.range(0.6, 1.6); } if (l.type === "emitter") l.jitter = r.range(0.5, 2); },
    post: (r, g) => { if (r.chance(0.5)) g.chroma = r.int(1, 2); if (r.chance(0.3)) { g.warp = "shake"; g.warpAmt = r.range(0.4, 1); } },
    adj: ["Fractured", "Unbound", "Howling", "Crooked", "Static", "Broken", "Feverish"], noun: ["Rupture", "Maelstrom", "Static", "Discord", "Anomaly", "Riot", "Tantrum"] },
  fluid: { label: "Fluid", w: 9, pts: 0, tags: ["water"], hue: [[175, 225]], chroma: [0.09, 0.16], styles: [["natural", 5], ["analog", 3], ["pastel", 1]], sprites: ["bubble", "disc", "dot", "puff"], loop: 0.6,
    core: [["waves", 3], ["blob", 3], ["ring", 2], ["spiral", 1]], body: [["fountain", 3], ["drift", 2], ["burst", 2], ["sprinkler", 1]], extra: [["ribbons", 3], ["rainA", 1], ["groundglow", 1], ["fog", 1]],
    tweak: (l, r) => { if (l.type === "form" && l.warp === "none" && r.chance(0.5)) { l.warp = r.pick(["ripple", "wobble"]); l.warpAmt = r.range(0.4, 1); } },
    post: (r, g) => { if (r.chance(0.25)) { g.warp = "ripple"; g.warpAmt = r.range(0.4, 0.9); } },
    adj: ["Tidal", "Brimming", "Undertow", "Glassy", "Rippling", "Brackish", "Deepwater"], noun: ["Tide", "Wellspring", "Current", "Droplet", "Fathom", "Spillway", "Rapids"] },
  geometric: { label: "Geometric", w: 8, pts: 0, tags: ["order"], hue: [[0, 360]], chroma: [0.08, 0.17], styles: [["natural", 4], ["mono", 2], ["pastel", 1], ["analog", 1]], sprites: ["square", "ring", "cross", "dot"], loop: 0.65,
    core: [["poly", 3], ["sigil", 2], ["lattice", 2], ["mandala", 2], ["star", 1]], body: [["gridpulse", 3], ["orbit", 2], ["sprinkler", 2], ["burst", 1]], extra: [["orbits", 2], ["ring", 2], ["gridfloor", 1], ["web", 1]],
    tweak: (l, r) => { if (l.type === "form") { if (r.chance(0.3)) { l.warp = "kaleido"; l.folds = r.int(4, 8); } if (r.chance(0.5)) l.dither = "hard"; } },
    post: (r, g) => { if (r.chance(0.5)) g.posterize = true; if (r.chance(0.15)) g.pixel = 2; },
    adj: ["Perfect", "Tessellated", "Platonic", "Measured", "Isometric", "Squared", "Euclid's"], noun: ["Theorem", "Polytope", "Axiom", "Grid", "Tesseract", "Proof", "Vertex"] },
  alien: { label: "Alien", w: 3, pts: 2, tags: ["alien"], hue: [[85, 130], [290, 335]], chroma: [0.15, 0.24], styles: [["acid", 3], ["bio", 3], ["natural", 2]], sprites: ["bubble", "rune", "disc", "ring", "petal"], loop: 0.65,
    core: [["eye", 3], ["blob", 3], ["flower", 1], ["cellsSoft", 1]], body: [["drift", 2], ["orbit", 2], ["swarm", 3], ["rise", 1]], extra: [["tendrils", 3], ["fog", 1], ["motes", 1], ["web", 1]],
    tweak: (l, r) => { if (l.type === "form" && r.chance(0.5)) { l.warp = "wobble"; l.warpAmt = r.range(0.5, 1.2); } },
    post: (r, g) => { if (r.chance(0.3)) { g.warp = "ripple"; g.warpAmt = 0.6; } if (r.chance(0.25)) g.chroma = 1; },
    adj: ["Xenic", "Unblinking", "Otherworld", "Spawning", "Hivebound", "Unknowable", "Abducted"], noun: ["Spawn", "Gaze", "Hive", "Specimen", "Visitor", "Brood", "Signal"] },
  infernal: { label: "Infernal", w: 9, pts: 0, tags: ["fire"], hue: [[0, 45]], chroma: [0.15, 0.22], styles: [["ember", 3], ["bloodmoon", 2], ["natural", 2]], sprites: ["ember", "streak", "puff", "dot"], loop: 0.5,
    core: [["rays", 2], ["crack", 2], ["pillar", 2], ["orb", 1], ["vortex", 1]], body: [["rise", 3], ["fountain", 2], ["burst", 2], ["comet", 1]], extra: [["embers", 3], ["lightning", 1], ["groundglow", 2], ["tendrils", 1]],
    post: (r, g) => { if (r.chance(0.45)) { g.warp = "shimmer"; g.warpAmt = r.range(0.6, 1.2); } },
    adj: ["Molten", "Hellbound", "Searing", "Cinder", "Brimstone", "Scorched", "Pyre"], noun: ["Inferno", "Furnace", "Hellmouth", "Pyre", "Cinderfall", "Magma", "Wildfire"] },
  spectral: { label: "Spectral", w: 7, pts: 0, tags: ["spirit"], hue: [[140, 210]], chroma: [0.05, 0.11], styles: [["natural", 5], ["pastel", 2], ["mono", 1]], sprites: ["puff", "dot", "ring", "glint"], loop: 0.6, actor: 0.85,
    core: [["auraF", 3], ["nebula", 2], ["orb", 1], ["eye", 1]], body: [["silrise", 3], ["drift", 2], ["rise", 2]], extra: [["ribbons", 2], ["fog", 2], ["motes", 2]],
    post: (r, g) => { if (r.chance(0.55)) { g.feedback = r.range(0.6, 0.82); g.fbRise = -r.range(0.3, 1); } },
    adj: ["Haunting", "Hollow", "Restless", "Wailing", "Pale", "Lingering", "Forgotten"], noun: ["Wraith", "Lantern", "Requiem", "Shade", "Echo", "Vigil", "Wisp"] },
  storm: { label: "Storm", w: 7, pts: 0, tags: ["storm"], hue: [[200, 250]], chroma: [0.1, 0.17], styles: [["natural", 5], ["analog", 1]], sprites: ["streak", "dot", "glint"], loop: 0.55,
    core: [["nebula", 2], ["ring", 1], ["orb", 1], ["spiral", 1]], body: [["rain", 1], ["spray", 2], ["burst", 2], ["implode", 1]], extra: [["lightning", 4], ["rainA", 2], ["beams", 1]],
    tweak: (l) => { if (l.type === "strands") l.pal = "accent"; },
    post: (r, g) => { if (r.chance(0.3)) { g.warp = "shake"; g.warpAmt = 0.5; } },
    adj: ["Thundering", "Gale", "Overcast", "Voltaic", "Tempest", "Squall", "Charged"], noun: ["Tempest", "Thunderhead", "Squall", "Stormeye", "Downburst", "Galvanic", "Cyclone"] },
  abyssal: { label: "Abyssal", w: 4, pts: 1, tags: ["void"], hue: [[245, 300]], chroma: [0.1, 0.17], styles: [["natural", 3], ["eclipse", 2], ["bloodmoon", 1]], sprites: ["streak", "dot", "shard"], loop: 0.65,
    core: [["vortex", 4], ["eye", 1], ["spiral", 2]], body: [["implode", 4], ["orbit", 1], ["galaxy", 1]], extra: [["tendrils", 3], ["vignette", 2], ["stars", 1]],
    post: (r, g) => { if (r.chance(0.35)) { g.warp = "lens"; g.warpAmt = r.range(0.7, 1.3); } if (r.chance(0.3)) { g.feedback = r.range(0.6, 0.8); g.fbZoom = 0.97; } },
    adj: ["Bottomless", "Lightless", "Drowned", "Devouring", "Silent", "Endless", "Null"], noun: ["Abyss", "Maw", "Undertow", "Void", "Hollow", "Rift", "Deep"] },
  arcane: { label: "Arcane", w: 9, pts: 0, tags: ["arcane"], hue: [[260, 330]], chroma: [0.12, 0.2], styles: [["natural", 5], ["analog", 2], ["iridescent", 1]], sprites: ["rune", "glint", "star", "dot"], loop: 0.6,
    core: [["sigil", 4], ["mandala", 2], ["star", 1], ["ring", 1]], body: [["rise", 2], ["orbit", 3], ["implode", 1], ["sprinkler", 1]], extra: [["chains", 2], ["pillar", 2], ["motes", 2], ["orbits", 1]],
    adj: ["Eldritch", "Runic", "Sigiled", "Warded", "Hexed", "Conjured", "Mystic"], noun: ["Grimoire", "Ward", "Sigil", "Conjuring", "Circle", "Incantation", "Hex"] },
  mechanical: { label: "Mechanical", w: 6, pts: 0, tags: ["tech"], hue: [[170, 200], [25, 45]], chroma: [0.08, 0.15], styles: [["natural", 4], ["mono", 2]], sprites: ["square", "cross", "streak", "dot"], loop: 0.6,
    core: [["lattice", 3], ["poly", 2], ["ring", 2], ["cells", 1]], body: [["gridpulse", 3], ["spray", 2], ["orbit", 1], ["burst", 1]], extra: [["chains", 2], ["web", 1], ["gridfloor", 2], ["beams", 1]],
    tweak: (l, r) => { if (l.type === "form" && r.chance(0.6)) { l.tex = "circuit"; l.texAmt = r.range(0.4, 0.8); l.texScale = r.range(0.12, 0.25); } },
    post: (r, g) => { if (r.chance(0.5)) g.scan = true; if (r.chance(0.4)) g.posterize = true; },
    adj: ["Clockwork", "Servo", "Overclocked", "Riveted", "Ferrous", "Calibrated", "Humming"], noun: ["Engine", "Reactor", "Dynamo", "Gearwork", "Core", "Relay", "Turbine"] },
  solar: { label: "Solar", w: 7, pts: 0, tags: ["light"], hue: [[30, 65]], chroma: [0.12, 0.19], styles: [["natural", 4], ["ember", 2], ["eclipse", 1]], sprites: ["glint", "star", "ember", "dot"], loop: 0.55,
    core: [["rays", 3], ["orb", 2], ["flower", 1], ["mandala", 1]], body: [["burst", 2], ["orbit", 2], ["rise", 2]], extra: [["beams", 3], ["ring", 2], ["motes", 1], ["halo", 1]],
    adj: ["Radiant", "Dawnlit", "Gilded", "Blazing", "Haloed", "Noonday", "Sunforged"], noun: ["Corona", "Dawn", "Sunburst", "Solstice", "Aureole", "Daybreak", "Helion"] },
};
const ARCH_IDS = Object.keys(ARCHS);
const PLACES = ["the Hollow Moon", "Nine Tides", "the Ashen Spires", "the Last Lantern", "Glass Wells", "the Quiet Engine", "the Seventh Dusk", "the Drowned Choir", "Ember Vale", "the Null Garden", "the Far Shore", "Old Static"];
const SYLL = ["vel", "thar", "oon", "kri", "zza", "mor", "eth", "qua", "lys", "vex", "ny", "or", "sha", "dra", "ul", "xi", "ae", "ro", "kai", "thu", "zel", "ix"];

/* Rare traits. tier → rarity points: 1→1, 2→2, 3→4, 4→7, 5→14. */
const TIER_PTS = [0, 1, 2, 4, 7, 14];
const TIER_NAME = ["", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"];
const firstForm = (g) => g.layers.find((l) => l.type === "form" && l.shape !== "aura");
const emitters = (g) => g.layers.filter((l) => l.type === "emitter");
const ANOMS = [
  { id: "starborn", name: "Starborn", tier: 1, p: 1 / 17, desc: "Born under a field of stars.", apply: (g, r) => { if (!g.layers.some((l) => l.style === "stars")) g.layers.unshift(TPL.stars(r)); } },
  { id: "heartbeat", name: "Heartbeat", tier: 1, p: 1 / 19, desc: "Throbs with a double pulse.", apply: (g) => { g.heartbeat = true; } },
  { id: "chromatic", name: "Chromatic Split", tier: 1, p: 1 / 19, desc: "Its colour channels drift apart.", apply: (g, r) => { g.chroma = Math.max(g.chroma, r.int(1, 2)); } },
  { id: "haloed", name: "Haloed", tier: 1, p: 1 / 19, desc: "Crowned with a thin halo.", apply: (g, r) => { g.layers.push(TPL.halo(r)); g.actor = true; } },
  { id: "afterimage", name: "Afterimage", tier: 2, p: 1 / 18, desc: "Leaves glowing trails of its past frames.", apply: (g, r) => { g.feedback = r.range(0.62, 0.84); g.fbZoom = r.pick([1.02, 1.035, 0.98, 1]); g.fbRot = r.range(-0.04, 0.04); g.fbRise = r.range(-1, 0.6); } },
  { id: "mirrorborn", name: "Mirrorborn", tier: 2, p: 1 / 20, aff: { geometric: 3, crystalline: 2, arcane: 2 }, desc: "Folded into kaleidoscope symmetry.", apply: (g, r) => { const k = r.int(5, 9); let hit = 0; for (const l of g.layers) if (l.type === "form" && l.shape !== "aura" && l.shape !== "aurora") { l.warp = "kaleido"; l.folds = k; hit++; } if (!hit) g.layers.push(F({ name: "Mirror mandala", shape: "mandala", radius: r.range(16, 24), points: k, warp: "kaleido", folds: k, glow: 0.6, z: "back" })); } },
  { id: "living", name: "Living Swarm", tier: 2, p: 1 / 22, aff: { alien: 3, organic: 2 }, desc: "Its particles move like a flock.", apply: (g, r) => { const e = emitters(g); if (!e.length) g.layers.push(TPL.swarm(r, { sprites: ["dot", "bubble"], kind: g.kind })); else for (const l of e) { l.swarm = true; l.drag = Math.max(l.drag, 1.5); } } },
  { id: "glitch", name: "Corrupted Signal", tier: 2, p: 1 / 20, aff: { chaotic: 3, mechanical: 3 }, desc: "Torn by glitches and colour split.", apply: (g, r) => { g.chroma = Math.max(1, g.chroma); const f = firstForm(g); if (f) { f.warp = "glitch"; f.warpAmt = r.range(0.7, 1.4); } else g.pixel = 2; } },
  { id: "runic", name: "Runebound", tier: 2, p: 1 / 24, aff: { arcane: 3 }, desc: "Carries runes and a sigil.", apply: (g, r) => { for (const l of emitters(g)) l.sprite = "rune"; g.layers.unshift(TPL.sigil(r, { kind: g.kind })); } },
  { id: "tidal", name: "Tidal Lock", tier: 2, p: 1 / 26, aff: { fluid: 3, cosmic: 2 }, desc: "Everything sways with the tide.", apply: (g, r) => { for (const l of g.layers) { if (l.type === "form") { l.pulse = Math.max(l.pulse, 0.18); l.pulseF = 0.45; l.drift = Math.max(l.drift, 5); } if (l.type === "emitter" && r.chance(0.6)) { l.orbit = true; l.orbitSpeed = r.sign() * 1.6; } } } },
  { id: "overgrowth", name: "Overgrowth", tier: 2, p: 1 / 28, aff: { organic: 3, alien: 2 }, desc: "Vines claim everything.", apply: (g, r) => { g.layers.push(TPL.vines(r, { kind: g.kind })); } },
  { id: "stormcalled", name: "Stormcalled", tier: 2, p: 1 / 26, aff: { storm: 3, infernal: 1.5 }, desc: "Lightning answers it.", apply: (g, r) => { const l = TPL.lightning(r); l.pal = "accent"; g.layers.push(l); } },
  { id: "ancient", name: "Ancient", tier: 2, p: 1 / 32, aff: { crystalline: 2, geometric: 2 }, desc: "Faded and sepia, carved from old stone.", apply: (g) => { g.palette = g.palette.map((h) => mixHex(h, "#c9a77a", 0.45)); g.accent = g.accent.map((h) => mixHex(h, "#8a6a4a", 0.45)); g.posterize = true; for (const l of g.layers) if (l.type === "form" && l.tex === "none") { l.tex = "grain"; l.texAmt = 0.35; } } },
  { id: "prismatic", name: "Prismatic Drift", tier: 3, p: 1 / 42, desc: "Its colours slowly travel around the wheel.", apply: (g, r) => { g.hueCycle = r.range(0.3, 1.1); } },
  { id: "twin", name: "Twin Core", tier: 3, p: 1 / 38, desc: "Two hearts circling each other.", apply: (g, r) => { g.twin = r.range(8, 18); } },
  { id: "negative", name: "Negative Space", tier: 3, p: 1 / 48, desc: "Light and dark swap places.", apply: () => {} },
  { id: "fractal", name: "Fractal Bloom", tier: 3, p: 1 / 50, desc: "A smaller copy of itself blooms inside.", apply: (g, r) => { const f = firstForm(g); if (!f) return; const c = clone(f); c.name = "Inner bloom"; c.radius = f.radius * 0.5; c.spin = -f.spin * 1.6 || 1; c.warp = "kaleido"; c.folds = r.int(5, 8); c.pal = f.pal === "main" ? "accent" : "main"; c.z = "front"; c.tex = "ridged"; c.texAmt = 0.4; g.layers.push(c); } },
  { id: "gravity", name: "Gravity Well", tier: 3, p: 1 / 46, aff: { abyssal: 2, cosmic: 2 }, desc: "Bends the picture around its centre.", apply: (g, r) => { g.warp = "lens"; g.warpAmt = r.range(0.8, 1.5); for (const l of emitters(g)) l.attract += 60; } },
  { id: "hunger", name: "Hunger", tier: 3, p: 1 / 55, aff: { abyssal: 3 }, desc: "A dark core that swallows light.", apply: (g, r) => { g.layers.push(F({ name: "Hungry core", shape: "vortex", radius: r.range(7, 11), inner: 0.95, spin: 2, blend: "shadow", glow: 0 })); const e = emitters(g)[0]; if (e) { e.pattern = "implode"; e.radius = Math.max(e.radius, 26); } } },
  { id: "onebit", name: "One-Bit", tier: 3, p: 1 / 60, desc: "Two colours, nothing in between.", apply: (g) => { g.palette = [g.palette[0], g.palette[g.palette.length - 1]]; g.accent = [g.accent[0], g.accent[g.accent.length - 1]]; g.posterize = true; } },
  { id: "horizon", name: "Event Horizon", tier: 4, p: 1 / 130, aff: { abyssal: 3, cosmic: 2 }, desc: "A black hole: light bends and falls in.", apply: (g, r) => { g.layers.push(F({ name: "Event horizon", shape: "vortex", radius: r.range(12, 18), inner: 0.7, points: r.int(2, 3), spin: 2.4, warp: "swirl", warpAmt: 0.9, tilt: 0.45, glow: 1, emissive: 0.5 })); g.layers.push(E({ name: "Infall", shape: "ring", radius: 42, pattern: "implode", rate: 70, plife: 0.8, sprite: "streak", size: 1.2, trail: 3, glow: 0.6, cStart: 3, cEnd: 0, squash: 0.5 })); g.warp = "lens"; g.warpAmt = 1.1; g.feedback = Math.max(g.feedback, 0.55); g.fbZoom = 0.97; } },
  { id: "singularity", name: "Singularity", tier: 5, p: 0, desc: "One seed in four thousand. Every rule bends at once.", apply: (g, r) => { anom("horizon").apply(g, r); anom("prismatic").apply(g, r); anom("mirrorborn").apply(g, r); g.feedback = 0.86; g.fbZoom = 0.96; g.fbRot = 0.05; } },
];
const ANOM_IDS = ANOMS.map((a) => a.id);
const anom = (id) => ANOMS.find((a) => a.id === id);

/* ---------- rarity ---------- */
const RARITY = [
  { id: "common", name: "Common", min: 0, col: "#a39cb5" },
  { id: "uncommon", name: "Uncommon", min: 2, col: "#7fe07a" },
  { id: "rare", name: "Rare", min: 5, col: "#4fb8ff" },
  { id: "epic", name: "Epic", min: 8, col: "#c98cff" },
  { id: "legendary", name: "Legendary", min: 12, col: "#ffb347" },
  { id: "mythic", name: "Mythic", min: 17, col: "#ff5d8f" },
];
function rarityScore(g) {
  let s = ARCHS[g.arch]?.pts ?? 0;
  s += RARE_PAL[g.palStyle] ?? 0;
  for (const t of g.traits) s += TIER_PTS[anom(t)?.tier ?? 0];
  if (g.layers.length >= 6) s += 1;
  s += (g.stage - 1) * 2;
  if (g.recipe) s += 2;
  return s;
}
function rarityOf(g) { const s = rarityScore(g); let r = RARITY[0]; for (const t of RARITY) if (s >= t.min) r = t; if (g.traits.includes("singularity")) r = RARITY[5]; return r; }

/* ---------- tags: elements a creation carries into combinations ---------- */
function deriveTags(g) {
  const t = new Set(ARCHS[g.arch]?.tags ?? []);
  for (const l of g.layers) {
    if (!l.on) continue;
    if (l.type === "strands" && l.style === "lightning") t.add("storm");
    if (l.type === "strands" && (l.style === "vine" || l.style === "root")) t.add("nature");
    if (l.type === "emitter" && l.sprite === "ember") t.add("fire");
    if (l.type === "emitter" && l.sprite === "bubble") t.add("water");
    if (l.type === "emitter" && l.sprite === "rune") t.add("arcane");
    if (l.type === "emitter" && l.sprite === "shard") t.add("crystal");
    if (l.type === "form" && l.shape === "vortex") t.add("void");
    if (l.type === "form" && (l.shape === "cells" && l.shade === "facet")) t.add("crystal");
    if (l.type === "form" && l.shape === "sigil") t.add("arcane");
    if (l.type === "form" && l.shape === "aura") t.add("spirit");
    if (l.type === "aura" && l.style === "stars") t.add("cosmic");
    if (l.type === "echo") for (const x of BUILTIN_ESS[l.fx]?.tags ?? []) t.add(x);
  }
  return [...t].slice(0, 6);
}

/* ---------- names ---------- */
function makeName(r, A, g) {
  const tier = RARITY.indexOf(rarityOf(g));
  if (g.traits.includes("singularity")) return "Singularity of " + r.pick(PLACES).replace(/^the /, "");
  const pat = r.weighted([["adj", 5], ["of", 2], ["alien", 1 + (tier >= 3 ? 3 : 0)], ["the", 1]]);
  const noun = r.pick(A.noun), adjs = A.adj.filter((a) => a.slice(0, 4).toLowerCase() !== noun.slice(0, 4).toLowerCase()), adj = r.pick(adjs.length ? adjs : A.adj);
  if (pat === "of") return `${noun} of ${r.pick(PLACES)}`;
  if (pat === "alien") { let s = ""; for (let i = 0, n = r.int(2, 3); i < n; i++) s += r.pick(SYLL); if (r.chance(0.4)) s = s.slice(0, 3) + "'" + s.slice(3); return s[0].toUpperCase() + s.slice(1) + " " + noun; }
  if (pat === "the") return `The ${adj} ${noun}`;
  return `${adj} ${noun}`;
}

/* ---------- seeds ---------- */
const SEED_ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function randomSeed() {
  const a = new Uint32Array(2);
  try { crypto.getRandomValues(a); } catch { a[0] = (Math.random() * 2 ** 32) >>> 0; a[1] = (Math.random() * 2 ** 32) >>> 0; }
  let s = "";
  for (let i = 0; i < 8; i++) s += SEED_ABC[(a[i >> 2] >>> ((i & 3) * 8)) & 31];
  return s.slice(0, 4) + "-" + s.slice(4);
}
const normSeed = (s) => String(s ?? "").trim().replace(/\s+/g, " ").toUpperCase().slice(0, 40);

function generate(seedIn) {
  const seed = normSeed(seedIn) || randomSeed();
  const h = hashStr("vfx1:" + seed);
  const r = new Rng(h);
  const archId = r.weighted(ARCH_IDS.map((k) => [k, ARCHS[k].w]));
  const A = ARCHS[archId];
  const hr = r.pick(A.hue);
  const hue = (r.range(hr[0], hr[1]) + 360) % 360;
  const style = r.weighted(A.styles);
  const steps = r.weighted([[5, 2], [6, 4], [7, 3]]);
  const pal = makePalette(r.fork("pal"), hue, r.range(A.chroma[0], A.chroma[1]), steps, style);
  const kind = r.chance(A.loop ?? 0.55) ? "loop" : "oneshot";
  const x = { kind, sprites: A.sprites, arch: archId };
  const used = new Set();
  const take = (pool) => { for (let i = 0; i < 6; i++) { const id = r.weighted(pool); if (!used.has(id)) { used.add(id); return TPL[id](r, x); } } return null; };
  const core = take(A.core), bodies = [], extras = [];
  for (let i = 0, n = r.weighted([[1, 4], [2, 4]]); i < n; i++) { const l = take(A.body); if (l) bodies.push(l); }
  for (let i = 0, n = r.weighted([[0, 1], [1, 5], [2, 4]]); i < n; i++) { const l = take(A.extra); if (l) extras.push(l); }
  let layers = [core, ...bodies, ...extras].filter(Boolean);
  for (const l of layers) { A.tweak?.(l, r); if (l !== core && l.type !== "aura" && r.chance(0.3)) l.pal = "accent"; }
  const order = { aura: 0, form: 1, strands: 2, echo: 1, emitter: 3 };
  layers.sort((a, b) => order[a.type] - order[b.type] || (a.z === "back" ? -1 : 1));
  const g = {
    v: 1, name: "", seed, arch: archId, kind, palette: pal.main, accent: pal.accent, palStyle: style,
    dur: kind === "oneshot" ? round(r.range(1.3, 2.8)) : 2.4, layers, traits: [], tags: [], stage: 1, gen: 0, parents: [],
    actor: r.chance(A.actor ?? 0.35) || layers.some((l) => l.shape === "aura" || l.shape === "silhouette" || l.from === "silhouette"),
  };
  for (const p of GENOME_P) if (g[p.k] === undefined) g[p.k] = p.def;
  if (kind === "oneshot") timeOneshot(g, r, core);
  else for (const l of layers) { if (l.type !== "emitter") { l.enter = r.pick(["dissolve", "pop", "iris", "none"]); l.tin = r.range(0.2, 0.5); } }
  A.post?.(r, g);
  // rare traits
  const ar = r.fork("anomaly");
  for (const a of ANOMS) { if (!a.p) continue; const p = a.p * (a.aff?.[archId] ?? 1); if (ar.next() < p) { g.traits.push(a.id); a.apply(g, ar); } }
  if ((h & 0xfff) === 0x7a1) { g.traits.push("singularity"); anom("singularity").apply(g, ar); }
  const out = cleanGenome(g);
  out.tags = deriveTags(out);
  out.name = makeName(r.fork("name"), A, out);
  return out;
}
function timeOneshot(g, r, core) {
  for (const l of g.layers) {
    if (l === core) { l.t0 = 0; l.enter = r.pick(["pop", "iris", "dissolve", "none", "wipe"]); l.tin = r.range(0.12, 0.35); l.exit = r.pick(["dissolve", "iris", "glitch", "pop", "dissolve"]); l.tout = r.range(0.3, 0.6); continue; }
    if (l.type === "emitter") { l.t0 = round(r.range(0, 0.3)); if (l.pattern !== "burst") l.life = round(r.range(0.5, Math.max(0.6, g.dur - l.t0 - 0.3))); continue; }
    if (l.type === "aura") { l.enter = "dissolve"; l.tin = 0.4; l.exit = "dissolve"; l.tout = 0.5; continue; }
    l.t0 = round(r.range(0.05, 0.6));
    l.life = round(r.range(0.6, Math.max(0.7, g.dur - l.t0)));
    l.enter = r.pick(["pop", "dissolve", "iris", "glitch", "wipe"]); l.tin = r.range(0.1, 0.35);
    l.exit = r.pick(["dissolve", "pop", "glitch"]); l.tout = r.range(0.2, 0.5);
  }
}
