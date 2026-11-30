// Trailer composer: 960x540 pixel frames (upscaled 2x to 1080p). 120 BPM = 15 frames per beat.
(() => {
  const C = window.__crucible, M = window.__voidfx.Mr;
  const FW = 960, FH = 540, DT = 1 / 30;
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = false; return [c, x]; };
  const [main, ctx] = mk(FW, FH);
  const [out, octx] = mk(FW, FH);
  const TF = M.createFrame(FW, FH), tpx = new M.Px(TF, TF.color);
  const [tcv, tctx] = mk(FW, FH), timg = tctx.createImageData(FW, FH);
  const R = { o: ["#fff6d8", "#ffd27a", "#ffb347", "#e0782a", "#8a3a1e"], w: ["#ffffff", "#ece8f4", "#d4cce6", "#a39cb5", "#6b6380"], m: ["#b8b0cc", "#a39cb5", "#8a83a0", "#6b6380", "#4a4458"], k: ["#0b0912", "#0b0912", "#0b0912", "#0b0912", "#0b0912"] };
  const solid = (c) => [c, c, c, c, c];
  const rampOf = (r) => (Array.isArray(r) ? r : R[r] || solid(r));
  let texts = [];
  const text = (s, x, y, sc = 4, r = "w", align = "center", a = 1) => texts.push([String(s).toUpperCase().replace(/'/g, " "), x, y, sc, rampOf(r), align, a]);
  function flushText() {
    if (!texts.length) return;
    M.clearFrame(TF);
    for (const [s, x, y, sc, ramp, align, a] of texts) {
      const w = M.textWidth(s, sc);
      const xx = Math.round(align === "center" ? x - w / 2 : align === "right" ? x - w : x);
      M.drawText(tpx, s, xx, Math.round(y), sc, (row) => M.hex(ramp[Math.min(ramp.length - 1, row)]), M.hex("#0b0912"), a);
    }
    M.composite(TF, timg.data, null); tctx.putImageData(timg, 0, 0); ctx.drawImage(tcv, 0, 0); texts = [];
  }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const easeIn = (t) => clamp(t) ** 3;
  const bay = (x, y) => M.bayer(x, y);
  const bg = (c = "#0e0c14") => { ctx.fillStyle = c; ctx.fillRect(0, 0, FW, FH); };
  const box = (x, y, w, h, col = "#2b2638", lw = 2) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.strokeRect(Math.round(x) - lw / 2, Math.round(y) - lw / 2, w + lw, h + lw); };
  const fill = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  // stages: a Stage per creation, ticked once per frame it is shown
  const stages = new Map();
  function st(key, make, warm = 1.7, bgName = "dusk") {
    if (!stages.has(key)) { const cv = document.createElement("canvas"); const s = new C.Stage(cv); s.bg = bgName; const g = make(); s.set(g); if (warm) s.warm(warm); stages.set(key, s); }
    return stages.get(key);
  }
  const tick = (s) => { if (s._f !== frameNo) { s.tick(DT); s._f = frameNo; } return s; };
  // draw a stage: k = scale, cx/cy = art point placed at screen centre
  function hero(s, k = 6, cx = 80, cy = 55, ox = 0, oy = 0, a = 1) {
    tick(s); ctx.globalAlpha = a;
    ctx.drawImage(s.canvas, Math.round(FW / 2 - cx * k + ox), Math.round(FH / 2 - cy * k + oy), 160 * k, 100 * k);
    ctx.globalAlpha = 1;
  }
  function panel(s, x, y, k = 2, a = 1) { tick(s); ctx.globalAlpha = a; ctx.drawImage(s.canvas, Math.round(x), Math.round(y), 160 * k, 100 * k); ctx.globalAlpha = 1; }
  // slice of a stage into a screen rect (for triptychs and splits)
  function slice(s, rx, ry, rw, rh, k = 4, cx = 80, cy = 55) {
    tick(s); ctx.save(); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.clip();
    ctx.drawImage(s.canvas, Math.round(rx + rw / 2 - cx * k), Math.round(ry + rh / 2 - cy * k), 160 * k, 100 * k); ctx.restore();
  }
  // dithered black (or colour) cover: p 0 = none, 1 = full; 6px cells keep it chunky
  function dither(p, c = "#07060b", cell = 6) {
    if (p <= 0) return; if (p >= 1) { bg(c); return; }
    ctx.fillStyle = c;
    for (let y = 0; y < FH / cell; y++) for (let x = 0; x < FW / cell; x++) if (bay(x, y) < p) ctx.fillRect(x * cell, y * cell, cell, cell);
  }
  const letterbox = (h = 54) => { fill(0, 0, FW, h, "#000"); fill(0, FH - h, FW, h, "#000"); };
  const flash = (a, c = "255,255,255") => { if (a <= 0) return; ctx.fillStyle = `rgba(${c},${Math.min(1, a)})`; ctx.fillRect(0, 0, FW, FH); };
  // vignette, dithered so it stays pixel art
  const [vig, vctx] = mk(FW, FH);
  vctx.fillStyle = "#05040a";
  for (let y = 0; y < FH / 3; y++) for (let x = 0; x < FW / 3; x++) { const dx = (x * 3 - FW / 2) / (FW / 2), dy = (y * 3 - FH / 2) / (FH / 2), d = Math.hypot(dx, dy * 0.92); if ((d - 0.86) * 2.6 > bay(x, y)) vctx.fillRect(x * 3, y * 3, 3, 3); }

  // shake / glitch, applied when copying main → out
  let shake = 0, glitch = 0, chroma = 0;
  function finish() {
    ctx.drawImage(vig, 0, 0);
    octx.fillStyle = "#07060b"; octx.fillRect(0, 0, FW, FH);
    const sx = shake ? Math.round((hash(frameNo, 1) - 0.5) * shake * 2) * 2 : 0, sy = shake ? Math.round((hash(frameNo, 2) - 0.5) * shake * 2) * 2 : 0;
    octx.drawImage(main, sx, sy);
    if (glitch > 0 || chroma > 0) {
      const im = octx.getImageData(0, 0, FW, FH), d = im.data, src = d.slice();
      const ch = Math.round(chroma) * 2;
      for (let y = 0; y < FH; y++) {
        const band = Math.floor(y / 12), off = glitch > 0 && hash(band, frameNo >> 1) < glitch * 0.35 ? Math.round((hash(band, 7 + frameNo) - 0.5) * 80 * glitch) * 2 : 0;
        for (let x = 0; x < FW; x++) {
          const i = (y * FW + x) * 4;
          const xr = Math.min(FW - 1, Math.max(0, x - off - ch)), xg = Math.min(FW - 1, Math.max(0, x - off)), xb = Math.min(FW - 1, Math.max(0, x - off + ch));
          d[i] = src[(y * FW + xr) * 4]; d[i + 1] = src[(y * FW + xg) * 4 + 1]; d[i + 2] = src[(y * FW + xb) * 4 + 2];
        }
      }
      octx.putImageData(im, 0, 0);
    }
    shake = 0; glitch = 0; chroma = 0;
  }
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const hit = (lf, strength = 1) => { if (lf < 10) { shake = (10 - lf) * 0.9 * strength; } if (lf < 4) { chroma = (4 - lf) * strength; } };

  // ---------- content ----------
  const B = (id) => () => C.ingFromBuiltin(id).g;
  const SEED = (s) => () => C.generate(s);
  const APEX = (s) => () => { let g = C.generate(s); for (let i = 0; i < 3; i++) g = C.evolve(g).g; return g; };
  const FUSE = (ids, v = 0) => () => C.combine(ids.map((x) => (x.startsWith("seed:") ? C.ingFromGenome(C.generate(x.slice(5))) : C.ingFromBuiltin(x))), v).g;
  const rcol = (g) => solid(C.rarityOf(g).col);

  // the creation built by hand in the SHAPE chapter
  function handmade() {
    const g = C.generate("XENON");
    const L = [
      { type: "aura", name: "Aurora sky", style: "stars", density: 0.7, cIdx: 1, glow: 0.4, on: false },
      { type: "form", name: "Aurora", shape: "aurora", radius: 36, anchor: "head", dy: -8, glow: 0.5, emissive: 0.3, blend: "add", z: "back", on: false, pal: "accent" },
      { type: "form", name: "Crystal core", shape: "cells", radius: 15, cell: 4, thick: 0.45, shade: "facet", outline: true, glow: 0.9, emissive: 0.4, anchor: "body", warp: "kaleido", folds: 3, spin: 0.35 },
      { type: "strands", name: "Orbit rings", style: "orbit", count: 2, radius: 15, tilt: 0.75, beads: 3, thick: 1.6, speed: 1.2, glow: 0.7, on: false, pal: "accent" },
      { type: "emitter", name: "Shards", shape: "ring", radius: 6, pattern: "pulse", count: 26, interval: 0.5, dir: "out", speed: 110, drag: 2.6, plife: 0.9, sprite: "shard", size: 2.4, sizeEnd: 0.4, spin: 10, outline: true, glow: 0.8, on: false },
      { type: "strands", name: "Lightning", style: "lightning", from: "ring", radius: 10, count: 4, length: 40, regen: 0.09, jag: 0.6, branch: 0.5, thick: 1.6, glow: 1, dir: "out", spread: 360, on: false },
      { type: "aura", name: "Ground glow", style: "groundglow", density: 0.6, cIdx: 1, glow: 0.8, anchor: "ground", on: false },
    ];
    g.layers = L; g.kind = "loop"; g.actor = false; g.traits = []; g.feedback = 0; g.warp = "none"; g.chroma = 0; g.posterize = false; g.scan = false; g.hueCycle = 0; g.twin = 0;
    const p = { main: ["#ffffff", "#dff7ff", "#9fe3ff", "#4fa8e8", "#3159b8", "#24307a", "#151842"], accent: ["#ffffff", "#ffe0f4", "#ff9ad8", "#d84fb0", "#8a2a78", "#4a1446", "#220a24"] };
    g.palette = p.main; g.accent = p.accent; g.name = "Built by hand";
    return C.cleanGenome(JSON.parse(JSON.stringify(g)));
  }

  // ---------- timeline ----------
  const SHOTS = []; // [start, end, fn(lf, f)]
  const at = (a, b, fn) => SHOTS.push([a, b, fn]);

  // COLD OPEN 0–150
  at(0, 90, (lf) => {
    bg("#07060b");
    const s = st("motes", () => { const g = C.generate("ASH"); g.layers = [{ type: "aura", style: "motes", density: 0.35, cIdx: 1, glow: 0.6 }, { type: "aura", style: "fog", density: 0.35, cIdx: 3, speed: 0.6 }]; g.traits = []; g.feedback = 0; g.warp = "none"; g.palette = ["#ffffff", "#ffe2b8", "#ffb347", "#a8542a", "#4a2418", "#1e0e12"]; return C.cleanGenome(g); }, 1, "void");
    hero(s, 6, 80, 55, 0, 0, 0.9);
    const t = lf / 30;
    const l1 = "EVERY EFFECT IN THIS TRAILER", l2 = "WAS BORN IN THE CRUCIBLE";
    text(l1.slice(0, Math.floor(t * 26)), 480, 236, 4, "w");
    if (t > 1.5) text(l2.slice(0, Math.floor((t - 1.5) * 26)), 480, 276, 4, "o");
    flushText(); letterbox();
    dither(1 - lf / 10); if (lf > 80) dither((lf - 80) / 10);
  });
  at(90, 150, (lf) => {
    bg("#07060b");
    const a = st("lvl", B("level-up"), 0.5), b = st("thr", B("thruster"), 1.0);
    const k = lf < 40 ? 0 : easeIn((lf - 40) / 20);
    const w = 480 - k * 480;
    slice(a, 0 - (1 - ease(lf / 12)) * 480 + k * 240, 54, Math.max(1, w), 432, 4, 80, 52);
    slice(b, 480 + (1 - ease(lf / 12)) * 480, 54, Math.max(1, w), 432, 4, 80, 52);
    fill(478, 54, 4, 432, "#ffb347");
    if (lf > 6 && lf < 44) { text("LEVEL UP", 240, 440, 3, "w"); text("THRUSTER", 720, 440, 3, "w"); }
    flushText(); letterbox();
  });
  // SLAM 150 → Lucid Halo
  at(150, 180, (lf) => {
    bg("#07060b");
    const s = st("thrusup", FUSE(["level-up", "thruster"]), 1.6);
    hero(s, 6 + (lf < 6 ? 2 : 0), 80, 52);
    if (lf > 8) text(s.g.name, 480, 448, 5, "o");
    flushText(); letterbox(); hit(lf, 1.3); flash((6 - lf) / 6);
  });
  // LOGO 180–240
  at(180, 240, (lf) => {
    bg("#07060b");
    hero(st("logo", APEX("FERN"), 1.8, "void"), 6, 80, 50, 0, 0, 0.6);
    dither(0.35, "#07060b", 6);
    const k = ease(lf / 8);
    text("VOIDFX", 480, 150, 8, "w", "center", k);
    text("CRUCIBLE", 480, 210, 18, "o", "center", k);
    if (lf > 16) text("WHERE NEW EFFECTS ARE BORN", 480, 330, 3, "m");
    flushText(); hit(lf, 1.6); flash((5 - lf) / 5);
  });

  // FUSE 240–480
  const word = (w, sub) => (lf) => { bg("#07060b"); const k = ease(lf / 4); text(w, 480, 200 - (1 - k) * 30, 26, "w", "center", k); if (sub) text(sub, 480, 360, 3, "o"); flushText(); hit(lf, 1); };
  at(240, 255, word("FUSE", "ANY TWO EFFECTS"));
  const fusions = [
    ["storm", FUSE(["whirlwind", "crown-splash"]), ["whirlwind", "crown-splash"], "WHIRLWIND + CROWN SPLASH"],
    ["orbital", FUSE(["stun-stars", "charge-cannon"]), ["stun-stars", "charge-cannon"], "STUN STARS + CHARGE CANNON"],
    ["thunder", FUSE(["phoenix-rise", "seed:NEBULA"]), ["phoenix-rise", "seed:NEBULA"], "PHOENIX RISE + SEED NEBULA"],
  ];
  fusions.forEach(([key, make, ings, label], i) => {
    const s0 = 255 + i * 75;
    at(s0, s0 + 30, (lf) => {
      bg();
      const k = easeIn(lf / 30);
      const WARM = { whirlwind: 1.0, "crown-splash": 0.5, "stun-stars": 1.0, "charge-cannon": 1.3, "phoenix-rise": 0.9 };
      const mkIng = (id) => (id.startsWith("seed:") ? SEED(id.slice(5)) : B(id));
      const a = st(key + "a", mkIng(ings[0]), WARM[ings[0]] ?? 1.2), b = st(key + "b", mkIng(ings[1]), WARM[ings[1]] ?? 1.2);
      panel(a, 120 + k * 200, 170, 2, 1 - k * 0.6); panel(b, 520 - k * 200, 170, 2, 1 - k * 0.6);
      box(120 + k * 200, 170, 320, 200); box(520 - k * 200, 170, 320, 200);
      text(label, 480, 410, 3, "m"); text("+", 480, 252, 6, "o", "center", 1 - k);
      flushText();
    });
    at(s0 + 30, s0 + 75, (lf) => {
      bg();
      const s = st(key, make, 1.7);
      hero(s, lf < 3 ? 8 : 6, 80, 54);
      text(s.g.name, 480, 456, 6, "o");
      text(label, 480, 504, 2, "m");
      text(C.rarityOf(s.g).name, 900, 30, 3, rcol(s.g), "right");
      flushText(); hit(lf, 1.1); flash((5 - lf) / 6);
    });
  });

  // GROW 480–660
  at(480, 495, word("GROW", "ANYTHING FROM A SEED"));
  ["WRAITH", "RUNE", "FERN", "S238", "S150", "S221", "S201"].forEach((seed, i) => {
    const s0 = 495 + i * 15;
    at(s0, s0 + 15, (lf) => {
      bg();
      const s = st("seed" + seed, SEED(seed), 1.6);
      hero(s, 6, 80, 54);
      fill(330, 30, 300, 48, "#0e0c14"); box(330, 30, 300, 48, "#ffb347");
      text(seed.slice(0, Math.min(seed.length, 1 + Math.floor(lf / 2))), 480, 44, 4, "w");
      text(s.g.name, 480, 470, 4, "w");
      text(C.rarityOf(s.g).name, 480, 506, 3, rcol(s.g));
      flushText(); if (lf < 2) flash(0.35);
    });
  });
  const TIERS = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"], TC = ["#a39cb5", "#7fe07a", "#4fb8ff", "#c98cff", "#ffb347", "#ff5d8f"];
  at(600, 630, (lf) => {
    bg("#07060b");
    const i = Math.floor(lf / (lf < 20 ? 2 : 3)) % 6;
    text("SEED S27", 480, 150, 4, "m");
    text(TIERS[i], 480, 240, 12, solid(TC[i]));
    flushText(); if (lf % 4 === 0) glitch = 0.2;
  });
  at(630, 660, (lf) => {
    bg();
    const s = st("legend", SEED("S27"), 1.9);
    hero(s, lf < 4 ? 8 : 6, 80, 54);
    text("LEGENDARY", 480, 40, 10, solid("#ffb347"));
    text(s.g.name, 480, 462, 4, "w");
    text("ABOUT 1 IN 180 SEEDS", 480, 500, 2, "m");
    flushText(); hit(lf, 1.4); flash((6 - lf) / 6, "255,214,140");
  });

  // SHAPE 660–840
  at(660, 675, word("SHAPE", "OR BUILD IT LAYER BY LAYER"));
  const STEPS = [[2, "CRYSTAL CORE"], [3, "ORBIT RINGS"], [4, "SHARD BURST"], [5, "LIGHTNING"], [1, "AURORA"], [0, "STARFIELD"], [6, "GROUND GLOW"]];
  at(675, 780, (lf) => {
    bg();
    const s = st("hand", handmade, 0.6);
    const n = Math.min(STEPS.length, 1 + Math.floor(lf / 15));
    for (let i = 0; i < n; i++) s.g.layers[STEPS[i][0]].on = true;
    hero(s, 5, 80, 52, 120, 0);
    fill(0, 0, 250, FH, "#0b0912");
    text("LAYERS", 125, 40, 3, "m");
    STEPS.forEach(([, name], i) => {
      const on = i < n, y = 86 + i * 58, cur = i === n - 1;
      fill(18, y - 14, 214, 44, on ? (cur ? "#2a2016" : "#1d1826") : "#110e17");
      box(18, y - 14, 214, 44, on ? (cur ? "#ffb347" : "#3a3248") : "#1d1926");
      text((on ? "+ " : "") + name, 30, y, 2, on ? (cur ? "o" : "w") : "m", "left", on ? 1 : 0.35);
    });
    flushText(); if (lf % 15 < 3) shake = 2;
  });
  at(780, 840, (lf) => {
    bg();
    const s = st("hand", handmade, 0.6);
    for (const l of s.g.layers) l.on = true;
    const core = s.g.layers[2];
    const first = lf < 30, q = first ? lf / 29 : (lf - 30) / 29;
    if (first) core.folds = Math.round(3 + q * 9); else { core.folds = 12; s.g.hueCycle = 0; s.fx && (s.fx.env.hue = q * 300); }
    hero(s, 5, 80, 52, 120, 0);
    fill(0, 0, 250, FH, "#0b0912");
    const label = first ? "KALEIDO FOLDS" : "HUE SHIFT", val = first ? String(core.folds) : Math.round(q * 300) + " DEG";
    text("LIVE SLIDERS", 125, 40, 3, "m");
    text(label, 30, 150, 2, "w", "left"); text(val, 222, 150, 2, "o", "right");
    fill(30, 186, 190, 6, "#2b2638"); fill(30, 186, 190 * q, 6, "#ffb347"); fill(30 + 190 * q - 7, 180, 14, 18, "#ffd27a");
    text("EVERY LAYER", 30, 260, 2, "m", "left"); text("EVERY SETTING", 30, 290, 2, "m", "left"); text("REAL TIME", 30, 320, 2, "o", "left");
    flushText();
  });

  // EVOLVE 840–960
  const EV = ["SPARK", "AWAKENED", "ASCENDANT", "APEX"];
  for (let i = 0; i < 4; i++) at(840 + i * 30, 870 + i * 30, (lf) => {
    bg();
    const s = st("evo" + i, () => { let g = C.generate("OBELISK"); for (let k = 0; k < i; k++) g = C.evolve(g).g; return g; }, 1.3);
    hero(s, i === 3 && lf < 4 ? 8 : 6, 80, 54);
    text("EVOLVE", 480, 26, 4, "w");
    for (let k = 0; k < 4; k++) fill(396 + k * 44, 70, 36, 8, k <= i ? "#ffb347" : "#2b2638");
    ctx.fillStyle = "rgba(7,6,11,0.7)"; ctx.fillRect(0, 436, FW, 84);
    text(EV[i], 480, 450, i === 3 ? 10 : 7, i === 3 ? "o" : "w");
    flushText(); hit(lf, 0.6 + i * 0.3); flash((5 - lf) / 6, "255,214,140");
  });

  // DROP MONTAGE 960–1200: a cut on every beat
  const MONT = [
    ["m1", APEX("XENON")], ["m2", FUSE(["firework-burst", "seed:KOI"])], ["m3", APEX("NIGHTJAR")], ["tri1", null],
    ["m4", APEX("QUILL")], ["m5", FUSE(["sonic-roar", "level-up", "meteor-shower"])], ["m6", SEED("S127")], ["tri2", null],
    ["m7", APEX("ICARUS")], ["m8", FUSE(["whirlwind", "petrify"])], ["m9", APEX("MONOLITH")], ["tri3", null],
    ["m10", APEX("NOVA")], ["m12", APEX("TIDE")], ["m11", FUSE(["warp-gate", "seed:EMBER"])], ["m13", FUSE(["sleepy-zzz", "charge-cannon"])],
  ];
  const TRI = { tri1: [["t1a", SEED("S208")], ["t1b", FUSE(["soul-release", "seed:HYDRA"])], ["t1c", APEX("YARROW")]], tri2: [["t2a", SEED("MIRAGE")], ["t2b", FUSE(["sonic-roar", "sleepy-zzz", "blade-storm"])], ["t2c", APEX("RUNE")]], tri3: [["t3a", SEED("S256")], ["t3b", FUSE(["blade-storm", "sleepy-zzz", "meteor-shower"])], ["t3c", APEX("WRAITH")]] };
  MONT.forEach(([key, make], i) => {
    const s0 = 960 + i * 15;
    at(s0, s0 + 15, (lf) => {
      bg();
      if (TRI[key]) {
        TRI[key].forEach(([k2, mk2], j) => slice(st(k2, mk2, 1.7), j * 320, 0, 320, FH, 5, 80, 54));
        fill(318, 0, 4, FH, "#07060b"); fill(638, 0, 4, FH, "#07060b");
        TRI[key].forEach(([k2], j) => { const g = stages.get(k2).g; text(g.name.split(" · ")[0], j * 320 + 160, 500, 2, "w"); text(C.rarityOf(g).name, j * 320 + 160, 520, 1, rcol(g)); });
      } else {
        const s = st(key, make, 1.7);
        const punch = i % 2 === 1;
        hero(s, punch ? 8 : 6, 80, punch ? 56 : 54, (i % 4 === 2 ? -1 : 1) * lf * 2, 0);
        text(s.g.name.replace(" · Apex", ""), 40, 486, 3, "w", "left");
        text(C.rarityOf(s.g).name + (s.g.stage === 4 ? " · APEX" : ""), 40, 516, 2, rcol(s.g), "left");
      }
      flushText();
      if (lf < 2) flash(lf === 0 ? 0.45 : 0.2);
      if (i % 4 === 3 && lf < 5) glitch = 0.6;
      hit(lf, 0.7);
    });
  });

  // DISCOVER 1200–1320: the codex fills in
  const NAMES = ["STEAM WRAITH", "MAGMA HEART", "STORMFRONT", "TOTAL ECLIPSE", "PARADOX LOOP", "SPIRIT GROVE", "VENOM TIDE", "CLOCKWORK ENGINE", "RESONANT GEODE", "STARFALL CARNIVAL", "ASTRAL SIGIL", "PHANTOM SIGNAL", "HELLMOUTH", "FIRESTORM VORTEX", "FOSSIL DIAL", "RADIANT EDGE", "NIGHTMARE BLOOM", "BUBBLE GALA", "DUST COLOSSUS", "ORBITAL ARRAY", "CRIMSON EDGE", "LUCID HALO", "HOLLOW CHOIR", "DRUIDIC BLOOM", "PRISM CATHEDRAL", "STRANGE ATTRACTOR", "XENOFLORA", "LIGHTNING ROD", "RAINBOW MIST", "HIVEMIND", "ENTROPY ENGINE", "GRAVEWARDEN"];
  const order = NAMES.map((_, i) => i).sort((a, b) => hash(a, 99) - hash(b, 99));
  at(1200, 1320, (lf) => {
    bg("#0b0912");
    const shown = Math.min(32, Math.floor(lf / 2.2));
    text("DISCOVER", 480, 18, 5, "w");
    for (let i = 0; i < 32; i++) {
      const c = i % 4, r = Math.floor(i / 4), x = 40 + c * 224, y = 78 + r * 48;
      const open = order.indexOf(i) < shown;
      fill(x, y, 208, 38, open ? "#241a12" : "#14111b"); box(x, y, 208, 38, open ? "#ffb347" : "#2b2638");
      text(open ? NAMES[i] : "???", x + 104, y + 14, open ? 2 : 2, open ? "o" : "m");
    }
    if (lf > 76) { text("32 HIDDEN RECIPES   22 RARE TRAITS", 480, 476, 3, "w"); text("SIX TIERS OF RARITY", 480, 510, 2, "m"); }
    flushText();
    if (lf < 72 && lf % 2 === 0) shake = 1;
  });

  // END 1320–1500
  at(1320, 1500, (lf) => {
    bg("#07060b");
    hero(st("endbg", APEX("MIRAGE"), 2.2, "void"), 6, 80, 50, 0, 0, 0.8);
    dither(0.18, "#07060b");
    const k = ease(lf / 10);
    text("VOIDFX", 480, 118, 8, "w", "center", k);
    text("CRUCIBLE", 480, 178, 18, "o", "center", k);
    if (lf > 24) { ctx.fillStyle = "rgba(7,6,11,0.82)"; ctx.fillRect(0, 300, FW, 104); text("COMBINE   CREATE   EVOLVE   DISCOVER", 480, 320, 3, "w"); }
    if (lf > 48) text("NEW IN THE VOIDFX EFFECT LAB", 480, 372, 3, "m");
    flushText(); letterbox();
    hit(lf, 1.8); flash((6 - lf) / 6);
    if (lf > 130) dither((lf - 130) / 40);
  });

  let frameNo = 0;
  function render(f) {
    frameNo = f;
    const sh = SHOTS.find(([a, b]) => f >= a && f < b);
    if (sh) sh[2](f - sh[0], f); else bg("#000");
    finish();
    return out.toDataURL("image/png");
  }
  window.__t2 = {
    total: 1500,
    frames(a, n) { const r = []; for (let f = a; f < a + n; f++) r.push(render(f)); return r; },
    // warm-up path for stills: render every frame up to f but only return f
    still(f) { let d; for (let i = Math.max(0, f - 40); i <= f; i++) d = render(i); return d; },
  };
})();
