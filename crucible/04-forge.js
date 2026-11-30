/* ============================================================
   forge(genome, options) → an Effect with the Lab's own contract:
   { update(dt), draw(frame, layer), done(), stop() } plus post(rgba).
   ============================================================ */
const BG = { dusk: M.hex("#16121f"), cave: M.hex("#0b0a0f"), meadow: M.hex("#33405a"), void: M.hex("#050409") };
function drawFloor(frame, G, bg) {
  if (bg === "void") return;
  const px = new M.Px(frame, frame.color);
  const a = bg === "meadow" ? M.hex("#4f6b3a") : M.hex("#2b2438"), b = bg === "meadow" ? M.hex("#3a4f2c") : M.hex("#211b2c");
  for (let x = 0; x < W; x++) { px.set(x, G, a); for (let y = G + 1; y < H; y++) px.set(x, y, (x + y) % 9 === 0 ? a : b); }
}

function genomeSeed(g) { return hashStr(JSON.stringify([g.layers, g.palette, g.seed])); }

function forge(g, o = {}) {
  const env = {
    g, x: o.x ?? 80, G: o.ground ?? o.y ?? 78, S: o.size ?? 1, N: o.count ?? 1, L: o.light ?? 1,
    T: 0, frame: 0, ox: 0, oy: 0, beat: 0, hue: 0, actor: o.actor, body: null, stopAt: Infinity,
    seed: genomeSeed(g) ^ hashStr(String(o.seed ?? "")),
  };
  const palCache = new Map();
  env.hexPal = (ly) => { let base = ly.pal === "accent" ? g.accent : g.palette; if (g.traits.includes("negative")) base = base.slice().reverse(); return ly.hue ? base.map((h) => shiftHex(h, ly.hue)) : base; };
  env.palFor = (ly) => {
    const hue = Math.round((ly.hue + env.hue) / 3) * 3;
    const key = ly.pal + "|" + hue;
    let c = palCache.get(key);
    if (!c) {
      let base = ly.pal === "accent" ? g.accent : g.palette;
      if (g.traits.includes("negative")) base = base.slice().reverse();
      c = (hue ? base.map((h) => shiftHex(h, hue)) : base).map((h) => M.hex(h));
      if (palCache.size > 400) palCache.clear();
      palCache.set(key, c);
    }
    return c;
  };
  const needsBody = g.layers.some((l) => l.on && ((l.type === "form" && l.shape === "aura") || (l.type === "emitter" && l.shape === "silhouette") || (l.type === "strands" && l.from === "silhouette")));
  if (needsBody) {
    env.body = new M.Body(48, 64);
    const act = o.actor || { feet: () => [env.x, env.G], silhouette: () => M.stockSilhouette(env.x, env.G) };
    env.bodyActor = act;
  }
  const lf = M.createFrame(W, H), lbuf = new M.Px(lf, lf.color), llight = new M.Px(lf, lf.light);
  const rts = g.layers.map((ly, i) => ({ ly, rt: RT[ly.type](ly, env, i) }));
  const oneshot = g.kind === "oneshot";
  const twinTypes = { form: 1, emitter: 1, strands: 1 };
  let stopping = false;

  function window_(ly) {
    const t = env.T - ly.t0;
    let end = ly.life > 0 ? ly.life : oneshot ? Math.max(0.1, g.dur - ly.t0) : Infinity;
    if (env.stopAt < Infinity) end = Math.min(end, Math.max(0, env.stopAt - ly.t0) + (ly.exit === "none" ? 0 : ly.tout));
    return { t, end };
  }
  function ctxFor(ly) {
    const { t, end } = window_(ly);
    if (t < 0) return null;
    const pin = ly.enter !== "none" && ly.tin > 0 ? clamp(t / ly.tin) : 1;
    const pout = end === Infinity ? 1
      : ly.exit === "none" ? (ly.type === "emitter" || t < end ? 1 : 0)
      : ly.tout > 0 ? clamp((end - t) / ly.tout) : t < end ? 1 : 0;
    let pop = 1;
    if (ly.enter === "pop" && pin < 1) pop *= Math.max(0.02, outBack(pin, 2.2));
    if (ly.exit === "pop" && pout < 1) pop *= Math.max(0, pout * pout);
    return { lt: t, end, u: end === Infinity ? NaN : clamp(t / end), pin, pout, pop, active: t < end, C: env.palFor(ly) };
  }
  function mask(ly, c, x, y) {
    if (c.pin < 1) { if (!passMask(ly.enter, c.pin, x, y)) return false; }
    if (c.pout < 1) { if (!passMask(ly.exit, c.pout, x, y)) return false; }
    return true;
  }
  function passMask(type, p, x, y) {
    switch (type) {
      case "dissolve": return p > (bay(x, y) + ih(x >> 1, y >> 1, 3)) * 0.5;
      case "iris": return Math.hypot(x - env.x, (y - (env.G - 16)) * 1.3) < p * 110;
      case "wipe": return (env.G + 4 - y) / (env.G + 4) < p * 1.05;
      case "glitch": return ih(y >> 1, Math.floor(env.T * 24), 9) < p;
      case "pop": return p > 0.02;
      default: return p > 0;
    }
  }
  function merge(frame, ly, c) {
    const dc = frame.color, dl = frame.light, sc = lf.color, sl = lf.light;
    const op = ly.opacity, mode = ly.blend, needMask = c.pin < 1 || c.pout < 1;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const s = sc[i], l = sl[i];
      if (!s && !l) continue;
      if (op < 1 && op <= bay(x, y)) continue;
      if (needMask && !mask(ly, c, x, y)) continue;
      if (l) {
        if (mode === "shadow") dl[i] = 0;
        else { const d = dl[i]; dl[i] = pack(Math.min(255, (d & 255) + (l & 255)), Math.min(255, ((d >>> 8) & 255) + ((l >>> 8) & 255)), Math.min(255, ((d >>> 16) & 255) + ((l >>> 16) & 255))); }
      }
      if (!(s >>> 24)) continue;
      const d = dc[i];
      switch (mode) {
        case "add":
          if (d >>> 24) dc[i] = pack(Math.min(255, (d & 255) + (s & 255)), Math.min(255, ((d >>> 8) & 255) + ((s >>> 8) & 255)), Math.min(255, ((d >>> 16) & 255) + ((s >>> 16) & 255)));
          else { const q = dl[i]; dl[i] = pack(Math.min(255, (q & 255) + (s & 255)), Math.min(255, ((q >>> 8) & 255) + ((s >>> 8) & 255)), Math.min(255, ((q >>> 16) & 255) + ((s >>> 16) & 255))); }
          break;
        case "screen":
          if (d >>> 24) { const sr = (a, b) => 255 - (((255 - a) * (255 - b)) / 255); dc[i] = pack(sr(d & 255, s & 255), sr((d >>> 8) & 255, (s >>> 8) & 255), sr((d >>> 16) & 255, (s >>> 16) & 255)); }
          else dc[i] = s;
          break;
        case "shadow": dc[i] = s; dl[i] = 0; break;
        case "dither": if ((x + y) & 1) dc[i] = s; break;
        default:
          if ((s >>> 24) >= 250 || !(d >>> 24)) dc[i] = s;
          else { const a = (s >>> 24) / 255, b = 1 - a; dc[i] = pack((s & 255) * a + (d & 255) * b, ((s >>> 8) & 255) * a + ((d >>> 8) & 255) * b, ((s >>> 16) & 255) * a + ((d >>> 16) & 255) * b); }
      }
    }
  }

  // post-processing state
  let prev = null, tmp = null;
  const postPal = [...g.palette, ...g.accent, "#ffffff", "#16121f", "#0b0a0f", "#33405a", "#2b2438", "#211b2c", "#4f6b3a", "#3a4f2c"].map(hexRgb);
  const postCache = new Map();

  const fx = {
    env,
    ownsActor: false,
    update(dt) {
      dt *= g.speed;
      env.T += dt; env.frame++;
      if (g.hueCycle) env.hue = (env.T * g.hueCycle * 60) % 360;
      if (g.heartbeat) { const q = fract(env.T / 1.1); env.beat = Math.exp(-(((q - 0.05) / 0.05) ** 2)) + 0.6 * Math.exp(-(((q - 0.22) / 0.05) ** 2)); }
      if (env.body) env.body.read(env.bodyActor, env.x, env.G), env.body.distance();
      for (const { ly, rt } of rts) {
        if (!ly.on) continue;
        const c = ctxFor(ly);
        if (!c) continue;
        rt.update(dt, c);
      }
    },
    draw(frame, pass) {
      for (const { ly, rt } of rts) {
        if (!ly.on) continue;
        if (pass && !rt.wraps && ly.z !== pass) continue;
        const c = ctxFor(ly);
        if (!c) continue;
        if (c.pout <= 0 && rt.idle()) continue;
        c.pass = pass ?? "front";
        const twins = g.twin > 0 && twinTypes[ly.type] ? 2 : 1;
        M.clearFrame(lf);
        for (let k = 0; k < twins; k++) {
          if (twins > 1) { const a = env.T * 0.9 + k * Math.PI; env.ox = Math.cos(a) * g.twin * env.S; env.oy = Math.sin(a) * g.twin * 0.3 * env.S; }
          try { rt.draw(lbuf, llight, c); } catch (e) { if (!fx.err) { fx.err = e; console.error(e); } }
        }
        env.ox = 0; env.oy = 0;
        merge(frame, ly, c);
      }
    },
    done() {
      if (!oneshot && env.stopAt === Infinity) return false;
      const end = oneshot ? Math.max(g.dur, ...g.layers.map((l) => (l.on ? l.t0 + (l.life || 0) : 0))) : env.stopAt + Math.max(0, ...g.layers.map((l) => (l.exit === "none" ? 0 : l.tout)));
      if (env.T < end + 0.45) return false;
      return rts.every(({ ly, rt }) => !ly.on || rt.idle());
    },
    stop() { if (!stopping) { stopping = true; env.stopAt = env.T; } },
    post(img) {
      const fb = g.feedback, wp = g.warp, ch = g.chroma, pz = g.posterize, pxs = g.pixel, sc = g.scan;
      if (!fb && wp === "none" && !ch && !pz && pxs <= 1 && !sc) return;
      const T = env.T, cx = env.x, cy = env.G - 18;
      if (!tmp) tmp = new Uint8ClampedArray(img.length);
      if (fb > 0) {
        if (prev) {
          const z = g.fbZoom, rt = g.fbRot, ca = Math.cos(rt), sa = Math.sin(rt), rise = g.fbRise;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = (x - cx) / z, dy = (y - cy) / z;
            const sx = Math.round(cx + dx * ca - dy * sa), sy = Math.round(cy + dx * sa + dy * ca + rise);
            if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
            const si = (sy * W + sx) * 4, di = (y * W + x) * 4;
            const k = fb * (bay(x, y) > 0.5 ? 1 : 0.94);
            const r = prev[si] * k, gg = prev[si + 1] * k, b = prev[si + 2] * k;
            if (r + gg + b > img[di] + img[di + 1] + img[di + 2] + 18) { img[di] = r; img[di + 1] = gg; img[di + 2] = b; }
          }
        } else prev = new Uint8ClampedArray(img.length);
      }
      if (wp !== "none") {
        tmp.set(img);
        const amt = g.warpAmt;
        let shx = 0, shy = 0;
        if (wp === "shake") { shx = Math.round((ih(env.frame >> 1, 1, 3) - 0.5) * 4 * amt); shy = Math.round((ih(env.frame >> 1, 2, 3) - 0.5) * 3 * amt); }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          let sx = x, sy = y;
          const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) + 0.001;
          switch (wp) {
            case "shimmer": sx = x + Math.round(Math.sin(y * 0.55 + T * 9) * amt * (y < env.G ? 1 : 0.3)); break;
            case "lens": { const Rl = 34 * amt + 10; if (r < Rl) { const k = Math.pow(r / Rl, 0.35 + 0.25 / amt); sx = Math.round(cx + dx * k); sy = Math.round(cy + dy * k); } break; }
            case "ripple": { const o = Math.sin(r * 0.42 - T * 9) * amt * 1.6 * Math.max(0, 1 - r / 90); sx = Math.round(x + (dx / r) * o); sy = Math.round(y + (dy / r) * o); break; }
            case "swirl": { const Rl = 46; if (r < Rl) { const a = Math.atan2(dy, dx) + amt * 1.2 * (1 - r / Rl) ** 2 * Math.sin(T * 0.8); sx = Math.round(cx + Math.cos(a) * r); sy = Math.round(cy + Math.sin(a) * r); } break; }
            case "shake": sx = x - shx; sy = y - shy; break;
          }
          if (sx === x && sy === y) continue;
          sx = clamp(sx, 0, W - 1); sy = clamp(sy, 0, H - 1);
          const si = (sy * W + sx) * 4, di = (y * W + x) * 4;
          img[di] = tmp[si]; img[di + 1] = tmp[si + 1]; img[di + 2] = tmp[si + 2];
        }
      }
      if (pxs > 1) {
        for (let y = 0; y < H; y += pxs) for (let x = 0; x < W; x += pxs) {
          const si = (Math.min(H - 1, y + (pxs >> 1)) * W + Math.min(W - 1, x + (pxs >> 1))) * 4;
          const r = img[si], gg = img[si + 1], b = img[si + 2];
          for (let yy = y; yy < Math.min(H, y + pxs); yy++) for (let xx = x; xx < Math.min(W, x + pxs); xx++) { const di = (yy * W + xx) * 4; img[di] = r; img[di + 1] = gg; img[di + 2] = b; }
        }
      }
      if (ch > 0) {
        tmp.set(img);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const di = (y * W + x) * 4, l = (y * W + Math.max(0, x - ch)) * 4, r = (y * W + Math.min(W - 1, x + ch)) * 4;
          img[di] = Math.max(tmp[l], tmp[di] * 0.6); img[di + 2] = Math.max(tmp[r + 2], tmp[di + 2] * 0.6);
        }
      }
      if (pz) {
        for (let i = 0; i < img.length; i += 4) {
          const key = (img[i] << 16) | (img[i + 1] << 8) | img[i + 2];
          let c = postCache.get(key);
          if (!c) {
            let best = 1e9;
            for (const p of postPal) { const d = (p[0] - img[i]) ** 2 * 0.3 + (p[1] - img[i + 1]) ** 2 * 0.59 + (p[2] - img[i + 2]) ** 2 * 0.11; if (d < best) { best = d; c = p; } }
            if (postCache.size > 20000) postCache.clear();
            postCache.set(key, c);
          }
          img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2];
        }
      }
      if (sc) for (let y = 1; y < H; y += 2) for (let x = 0; x < W; x++) { const di = (y * W + x) * 4; img[di] *= 0.8; img[di + 1] *= 0.8; img[di + 2] *= 0.8; }
      if (fb > 0) prev.set(img);
    },
  };
  return fx;
}

/* A live preview: same frame size, floor and character as the Lab's bench. */
class Stage {
  constructor(canvas) {
    canvas.width = W; canvas.height = H;
    this.canvas = canvas; this.ctx = canvas.getContext("2d");
    this.img = this.ctx.createImageData(W, H);
    this.frame = M.createFrame(W, H);
    this.bg = "dusk"; this.speed = 1; this.paused = false; this.g = null; this.fx = null; this.wait = 0; this.err = null; this.onError = null;
  }
  set(g) { this.g = g; this.restart(); }
  restart() {
    this.wait = 0; this.err = null;
    if (!this.g) { this.fx = null; return; }
    const actor = { feet: () => [80, 78], silhouette: () => M.stockSilhouette(80, 78) };
    try { this.fx = forge(this.g, { x: 80, ground: 78, actor }); } catch (e) { this.fx = null; this.err = e; console.error(e); this.onError?.(e); }
  }
  tick(dt) {
    if (this.paused) dt = 0;
    const f = this.frame;
    M.clearFrame(f);
    drawFloor(f, 78, this.bg);
    const fx = this.fx;
    if (fx) {
      try {
        if (dt > 0) {
          fx.update(dt * this.speed);
          if (fx.done()) { this.wait += dt; if (this.wait > 0.6) this.restart(); }
        }
        fx.draw(f, "back");
        if (this.g.actor) M.drawSilhouette(f, M.stockSilhouette(80, 78));
        fx.draw(f, "front");
      } catch (e) { this.fx = null; this.err = e; console.error(e); this.onError?.(e); }
    }
    M.composite(f, this.img.data, BG[this.bg] ?? BG.dusk);
    if (fx && this.fx) { try { fx.post(this.img.data); } catch (e) { console.error(e); } }
    this.ctx.putImageData(this.img, 0, 0);
  }
  warm(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) this.tick(step); }
}
