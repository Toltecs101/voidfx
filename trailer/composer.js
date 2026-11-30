// Trailer composer: runs inside the built page, draws 480x270 pixel frames.
(() => {
  const C = window.__crucible, M = window.__voidfx.Mr;
  const FW = 480, FH = 270, DT = 1 / 30;
  const main = document.createElement("canvas"); main.width = FW; main.height = FH;
  const ctx = main.getContext("2d"); ctx.imageSmoothingEnabled = false;
  const TF = M.createFrame(FW, FH), tpx = new M.Px(TF, TF.color);
  const tcv = document.createElement("canvas"); tcv.width = FW; tcv.height = FH;
  const tctx = tcv.getContext("2d"), timg = tctx.createImageData(FW, FH);
  const ORANGE = ["#fff6d8", "#ffd27a", "#ffb347", "#e0782a", "#8a3a1e"];
  const WHITE = ["#ffffff", "#ece8f4", "#d4cce6", "#a39cb5", "#6b6380"];
  const MUTED = ["#a39cb5", "#a39cb5", "#8a83a0", "#6b6380", "#4a4458"];
  const ramps = { o: ORANGE, w: WHITE, m: MUTED };
  const rampOf = (r) => (typeof r === "string" ? ramps[r] || [r, r, r, r, r] : r);
  let texts = [];
  const text = (s, x, y, sc = 2, r = "w", align = "center", a = 1) => texts.push([String(s).toUpperCase(), x, y, sc, rampOf(r), align, a]);
  function flushText() {
    if (!texts.length) return;
    M.clearFrame(TF);
    for (const [s, x, y, sc, ramp, align, a] of texts) {
      const w = M.textWidth(s, sc);
      const xx = Math.round(align === "center" ? x - w / 2 : align === "right" ? x - w : x);
      M.drawText(tpx, s, xx, Math.round(y), sc, (row) => M.hex(ramp[Math.min(ramp.length - 1, row)]), M.hex("#0b0912"), a);
    }
    M.composite(TF, timg.data, null);
    tctx.putImageData(timg, 0, 0);
    ctx.drawImage(tcv, 0, 0);
    texts = [];
  }
  const stage = (g, bg = "dusk") => { const cv = document.createElement("canvas"); const s = new C.Stage(cv); s.bg = bg; s.set(g); return s; };
  const draw = (s, x, y, k = 2, alpha = 1) => { ctx.globalAlpha = alpha; ctx.drawImage(s.canvas, Math.round(x), Math.round(y), 160 * k, 100 * k); ctx.globalAlpha = 1; };
  const frameBox = (x, y, w, h, col = "#2b2638") => { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x) - 0.5, Math.round(y) - 0.5, w + 1, h + 1); };
  const bgFill = (c = "#0e0c14") => { ctx.fillStyle = c; ctx.fillRect(0, 0, FW, FH); };
  const flash = (a, c = "255,255,255") => { if (a <= 0) return; ctx.fillStyle = `rgba(${c},${Math.min(1, a)})`; ctx.fillRect(0, 0, FW, FH); };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const fuse = (a, b, v = 0) => C.combine([C.ingFromBuiltin(a), C.ingFromBuiltin(b)], v).g;
  const findTrait = (t, start) => { for (let i = start; i < start + 20000; i++) { const g = C.generate("T" + i); if (g.traits.includes(t)) return g; } return C.generate("VELVET"); };
  const typeOn = (s, t, cps = 14) => s.slice(0, Math.floor(t * cps));
  const blink = (f, n = 8) => Math.floor(f / n) % 2 === 0;

  // ---------------- scenes ----------------
  const S = {};
  S.intro = { len: 120, setup() { this.st = stage(starfield(), "void"); },
    draw(f) {
      const t = f / 30; bgFill("#07060b");
      this.st.tick(DT); draw(this.st, 0, -30, 3);
      text(typeOn("VOIDFX", t - 0.3, 10), 240, 70, 4, "w", "center");
      if (t > 1.0) { const k = ease((t - 1.0) / 0.5); text("THE CRUCIBLE", 240, 112 - (1 - k) * 8, 6, "o", "center", k); }
      if (t > 2.4) text(typeOn("COMBINE.  CREATE.  DISCOVER.", t - 2.4, 26), 240, 168, 2, "m", "center");
      flushText();
      if (t > 1.0 && t < 1.25) flash((1.25 - t) * 3);
      if (f > 108) flash((f - 108) / 12, "7,6,11");
    } };
  function starfield() {
    const g = C.generate("VELVET");
    g.layers = [{ type: "aura", style: "stars", density: 1, cIdx: 1, glow: 0.6 }, { type: "aura", style: "motes", density: 0.5, cIdx: 1.5, glow: 0.6 }];
    g.raw = true; g.traits = []; g.feedback = 0; g.warp = "none";
    return cleanup(g);
  }
  function cleanup(g) { return C.cleanGenome(JSON.parse(JSON.stringify(g))); }

  S.combine = { len: 180, setup() { this.a = stage(C.ingFromBuiltin("warp-gate").g); this.b = stage(C.ingFromBuiltin("phoenix-rise").g); this.r = stage(fuse("warp-gate", "phoenix-rise")); this.a.warm(0.6); this.b.warm(0.2); },
    draw(f) {
      const t = f / 30; bgFill();
      text("COMBINE ANY TWO EFFECTS", 240, 12, 2, "w");
      if (t < 2) {
        const k = t < 1.5 ? 0 : ease((t - 1.5) / 0.5);
        this.a.tick(DT); this.b.tick(DT);
        const ax = 40 + k * 120, bx = 280 - k * 120, y = 80;
        draw(this.a, ax, y, 1, 1 - k * 0.5); draw(this.b, bx, y, 1, 1 - k * 0.5);
        if (k < 0.2) { frameBox(ax, y, 160, 100); frameBox(bx, y, 160, 100); }
        if (k === 0) { text("WARP GATE", 120, 188, 2, "m"); text("PHOENIX RISE", 360, 188, 2, "m"); text("+", 240, 122, 4, "o"); }
      } else {
        this.r.tick(DT);
        const k = ease((t - 2) / 0.4);
        draw(this.r, 80, 40, 2, k);
        frameBox(80, 40, 320, 200);
        if (t > 2.5) text("HELLMOUTH", 240, 248, 3, "o");
        if (t > 3.1 && blink(f, 10)) text("NEW DISCOVERY", 240, 26, 1, "o");
      }
      flushText();
      if (t >= 2 && t < 2.4) flash((2.4 - t) * 3);
    } };

  S.montage = { len: 180, setup() {
      this.items = [
        [fuse("whirlwind", "thruster"), "WHIRLWIND + THRUSTER", "FIRESTORM VORTEX"],
        [fuse("crown-splash", "earth-rift"), "CROWN SPLASH + EARTH RIFT", "STEAM WRAITH"],
        [fuse("charge-cannon", "smoke-bomb"), "CHARGE CANNON + SMOKE BOMB", "TOTAL ECLIPSE"],
        [fuse("warp-gate", "phoenix-rise", 1), "ANOTHER VARIATION", "HOLLOW CHOIR"],
      ].map(([g, p, n]) => { const s = stage(g); s.warm(0.8); return { s, p, n }; });
    },
    draw(f) {
      const i = Math.min(3, Math.floor(f / 45)), lf = f % 45, it = this.items[i];
      bgFill(); it.s.tick(DT);
      draw(it.s, 80, 40, 2); frameBox(80, 40, 320, 200);
      text("A THIRD EFFECT THAT NEVER EXISTED", 240, 12, 2, "w");
      text(it.p, 240, 28, 1, "m");
      text(it.n, 240, 248, 3, "o");
      flushText();
      if (lf < 4) flash((4 - lf) / 5);
    } };

  S.seeds = { len: 180, setup() {
      this.main = stage(C.generate("VELVET")); this.main.warm(1);
      this.picks = ["SOLSTICE", "A2", "CINDER", "LANTERN", "HELIX", "VELVET", "FIREFLY", "PRISM", "AURORA", "THORN", "SPECTRE", "GALAXY"].map((s) => C.generate(s)).filter((g) => g.kind === "loop").slice(0, 6).map((g) => { const st = stage(g); st.warm(1.2); return { g, st, seed: g.seed }; });
      this.spin = Array.from({ length: 12 }, (_, i) => C.generate("SPIN" + i));
    },
    draw(f) {
      const t = f / 30; bgFill();
      if (t < 2.5) {
        text("GROW ANYTHING FROM A SEED", 240, 12, 2, "w");
        const typed = typeOn("VELVET", t, 7);
        ctx.fillStyle = "#17141f"; ctx.fillRect(170, 28, 140, 16); frameBox(170, 28, 140, 16, "#ffb347");
        text(typed + (blink(f, 8) && t < 1 ? "-" : ""), 176, 33, 1, "w", "left");
        if (t > 1) {
          this.main.tick(DT);
          const k = ease((t - 1) / 0.3);
          draw(this.main, 80, 52, 2, k * 1);
          const g = this.main.g, r = C.rarityOf(g);
          text(g.name, 240, 256, 2, "o");
          text(r.name, 384, 58, 1, [r.col, r.col, r.col, r.col, r.col], "right");
        }
      } else {
        text("SAME SEED, SAME CREATION, ANY DEVICE", 240, 12, 2, "w");
        const lt = t - 2.5;
        this.picks.forEach((p, i) => {
          const x = (i % 3) * 160, y = 36 + Math.floor(i / 3) * 112;
          const land = 0.5 + i * 0.25;
          if (lt < land) {
            const sp = this.spin[(Math.floor(f / 3) + i) % this.spin.length];
            ctx.fillStyle = "#16121f"; ctx.fillRect(x + 1, y, 158, 100);
            const pal = sp.palette;
            for (let k = 0; k < pal.length; k++) { ctx.fillStyle = pal[k]; ctx.fillRect(x + 40 + k * 12, y + 44, 10, 10); }
          } else {
            p.st.tick(DT); draw(p.st, x, y, 1);
            const r = C.rarityOf(p.g);
            text(r.name, x + 80, y + 102, 1, [r.col, r.col, r.col, r.col, r.col]);
            if (lt - land < 0.12) { ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillRect(x, y, 160, 100); }
          }
        });
      }
      flushText();
    } };

  S.create = { len: 180, setup() {
      const g = C.generate("LANTERN");
      const L = (o) => o;
      g.name = "Built by hand";
      g.layers = [
        { type: "aura", style: "stars", density: 0.8, cIdx: 1, glow: 0.5, on: false },
        { type: "form", name: "Sigil", shape: "sigil", radius: 30, points: 6, anchor: "ground", tilt: 0.7, spin: 0.5, thick: 0.2, glow: 0.8, emissive: 0.5, z: "back", enter: "iris", tin: 0.4 },
        { type: "emitter", name: "Runes", shape: "ring", radius: 18, pattern: "stream", rate: 16, plife: 2.6, orbit: true, orbitSpeed: 2, squash: 0.5, speed: 0, sprite: "rune", size: 2, sizeEnd: 0.8, glow: 0.8, fade: "shrink", on: false, pal: "accent" },
        { type: "strands", name: "Lightning", style: "lightning", from: "ring", radius: 8, count: 4, length: 34, regen: 0.1, jag: 0.6, branch: 0.5, thick: 1.6, glow: 1, dir: "out", spread: 360, anchor: "body", on: false },
        { type: "form", name: "Core", shape: "orb", radius: 7, shade: "bevel", glow: 1.2, emissive: 0.6, pulse: 0.1, pulseF: 1.5, anchor: "body", on: false, outline: true },
      ];
      g.kind = "loop"; g.actor = false; g.traits = []; g.feedback = 0; g.warp = "none"; g.chroma = 0; g.posterize = false; g.scan = false;
      this.g = cleanup(g);
      this.st = stage(this.g, "dusk");
      this.steps = [["SHAPE", 1], ["PARTICLES", 2], ["STRANDS", 3], ["CORE", 4], ["ATMOSPHERE", 0], ["AFTERIMAGE", -1]];
    },
    draw(f) {
      const t = f / 30; bgFill();
      const n = Math.min(this.steps.length, 1 + Math.floor(t / 1));
      const ly = this.st.fx?.env?.g?.layers || this.g.layers;
      for (let i = 0; i < n; i++) { const idx = this.steps[i][1]; if (idx >= 0 && ly[idx] && !ly[idx].on) ly[idx].on = true; if (idx < 0) this.st.g.feedback = 0.72; }
      this.st.tick(DT);
      draw(this.st, 152, 40, 2); frameBox(152, 40, 320, 200);
      text("OR BUILD ONE FROM SCRATCH", 240, 12, 2, "w");
      this.steps.forEach(([name], i) => {
        const on = i < n, y = 54 + i * 26;
        ctx.fillStyle = on ? "#221b2b" : "#120f18"; ctx.fillRect(8, y - 6, 132, 20);
        frameBox(8, y - 6, 132, 20, on ? (i === n - 1 ? "#ffb347" : "#3a3248") : "#1d1926");
        text((on ? "+ " : "  ") + name, 16, y, 1, on ? (i === n - 1 ? "o" : "w") : "m", "left", on ? 1 : 0.5);
      });
      text("LIVE SLIDERS FOR EVERY LAYER", 240, 252, 1, "m");
      flushText();
    } };

  S.evolve = { len: 180, setup() {
      let g = C.generate("CINDER");
      this.stages = [g];
      for (let i = 0; i < 3; i++) { g = C.evolve(g).g; this.stages.push(g); }
      this.st = this.stages.map((x) => { const s = stage(x); s.warm(1); return s; });
    },
    draw(f) {
      const i = Math.min(3, Math.floor(f / 45)), lf = f % 45, names = ["SPARK", "AWAKENED", "ASCENDANT", "APEX"];
      bgFill(); this.st[i].tick(DT);
      draw(this.st[i], 80, 40, 2); frameBox(80, 40, 320, 200);
      text("EVOLVE IT", 240, 12, 2, "w");
      for (let k = 0; k < 4; k++) { ctx.fillStyle = k <= i ? "#ffb347" : "#2b2638"; ctx.fillRect(196 + k * 24, 28, 18, 4); }
      text(names[i], 240, 248, 3, i === 3 ? "o" : "w");
      flushText();
      if (lf < 5 && i > 0) flash((5 - lf) / 6, "255,214,140");
    } };

  S.traits = { len: 120, setup() {
      this.items = [["horizon", "EVENT HORIZON", 4], ["prismatic", "PRISMATIC DRIFT", 3], ["mirrorborn", "MIRRORBORN", 2], ["afterimage", "AFTERIMAGE", 2]].map(([id, n, tier], k) => { const g = findTrait(id, k * 7000); const s = stage(g); s.warm(1.4); return { s, n, g }; });
    },
    draw(f) {
      const i = Math.min(3, Math.floor(f / 30)), lf = f % 30, it = this.items[i];
      bgFill(); it.s.tick(DT);
      draw(it.s, 80, 40, 2); frameBox(80, 40, 320, 200);
      text("HUNT RARE TRAITS", 240, 12, 2, "w");
      const r = C.rarityOf(it.g);
      text(it.n, 240, 248, 3, [r.col, r.col, r.col, r.col, r.col]);
      text(r.name, 240, 28, 1, [r.col, r.col, r.col, r.col, r.col]);
      flushText();
      if (lf < 4) flash((4 - lf) / 5);
    } };

  S.end = { len: 150, setup() { const g = C.evolve(C.evolve(C.evolve(fuse("warp-gate", "phoenix-rise")).g).g).g; this.st = stage(g, "void"); this.st.warm(1.5); },
    draw(f) {
      const t = f / 30; bgFill("#07060b");
      this.st.tick(DT);
      draw(this.st, 0, -15, 3, 0.45);
      const k = ease(t / 0.6);
      text("VOIDFX", 240, 66, 4, "w", "center", k);
      text("CRUCIBLE", 240, 98, 7, "o", "center", k);
      if (t > 0.9) text("COMBINE   CREATE   EVOLVE   DISCOVER", 240, 160, 2, "m");
      if (t > 1.6) text("NEW IN THE EFFECT LAB", 240, 190, 2, "w");
      flushText();
      if (t < 0.25) flash((0.25 - t) * 4);
      if (f > 126) flash((f - 126) / 24, "0,0,0");
    } };

  const ORDER = ["intro", "combine", "montage", "seeds", "create", "evolve", "traits", "end"];
  let cur = null;
  window.__trailer = {
    ORDER, lens: ORDER.map((k) => S[k].len),
    setup(name) { cur = S[name]; cur.setup(); },
    frames(from, n) { const out = []; for (let f = from; f < from + n; f++) { cur.draw(f); out.push(main.toDataURL("image/png")); } return out; },
    still(name, f) { const sc = S[name]; sc.setup(); for (let i = 0; i <= f; i++) sc.draw(i); return main.toDataURL("image/png"); },
  };
})();
