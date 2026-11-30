/* ============================================================
   Layer runtimes. Each one draws into a private layer frame;
   forge() merges the layers with blend modes and transitions.
   ============================================================ */
function anchorPos(ly, env) {
  let x = env.x, y;
  switch (ly.anchor) {
    case "ground": y = env.G; break;
    case "head": y = env.G - 30; break;
    case "sky": y = 14; break;
    case "screen": x = W / 2; y = H / 2; break;
    default: y = env.G - 16;
  }
  return [x + ly.dx + env.ox, y + ly.dy + env.oy];
}

const RUNES = ["01110100010101010001", "10001010100010001010", "11111001000100010001", "01010111110101001010", "00100011101101101110", "10101010101110100100", "11011100011001111011", "01110010000111001110"];

/* ---------------- particles ---------------- */
function rtEmitter(ly, env, idx) {
  const R = new Rng((env.seed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0);
  const ps = [];
  let acc = 0, fired = false, nextPulse = 0, seq = 0, waveA = 0, uid = 0;
  const MAXP = 700;
  const seed = (env.seed + idx * 131) | 0;
  function spawn(n, lt) {
    const [cx, cy] = anchorPos(ly, env);
    const S = env.S, rad = ly.radius * S, sq = ly.squash, implode = ly.pattern === "implode";
    for (let k = 0; k < n && ps.length < MAXP; k++) {
      let px = cx, py = cy, a = R.next() * TAU;
      const shape = implode && (ly.shape === "point" || ly.shape === "disc") ? "ring" : ly.shape;
      const rr = implode && rad < 4 ? 30 * S : rad;
      switch (shape) {
        case "ring": px += Math.cos(a) * rr; py += Math.sin(a) * rr * sq; break;
        case "disc": { const d = rr * Math.sqrt(R.next()); px += Math.cos(a) * d; py += Math.sin(a) * d * sq; break; }
        case "line": px += R.range(-rr, rr); break;
        case "arc": { a = ly.angle * DEG + R.range(-0.5, 0.5) * ly.spread * DEG; px += Math.cos(a) * rr; py += Math.sin(a) * rr * sq; break; }
        case "spiral": { seq++; a = seq * 2.39996 + waveA; const d = rr * Math.sqrt((seq % 48) / 48); px += Math.cos(a) * d; py += Math.sin(a) * d * sq; break; }
        case "star": {
          const pts = 5, u = R.next() * pts * 2, i = Math.floor(u), f = u - i;
          const ra = (i % 2 ? 0.42 : 1) * rr, rb = (i % 2 ? 1 : 0.42) * rr;
          const a0 = (i / (pts * 2)) * TAU - Math.PI / 2, a1 = ((i + 1) / (pts * 2)) * TAU - Math.PI / 2;
          px += lerp(Math.cos(a0) * ra, Math.cos(a1) * rb, f); py += lerp(Math.sin(a0) * ra, Math.sin(a1) * rb, f) * sq; break;
        }
        case "grid": { const cell = Math.max(3, rr / 3); px += Math.round(R.range(-3, 3)) * cell; py += Math.round(R.range(-3, 3)) * cell * sq; break; }
        case "ground": px += R.range(-Math.max(rr, 2), Math.max(rr, 2)); py = env.G; break;
        case "sky": px = R.range(-12, W + 12); py = -4; break;
        case "silhouette": if (env.body && env.body.count) { const b = env.body.random(R); px = b[0]; py = b[1]; } break;
        default: px += R.range(-1, 1); py += R.range(-1, 1);
      }
      const radial = Math.hypot(px - cx, py - cy) > 0.5 ? Math.atan2(py - cy, px - cx) : a;
      const spr = ly.spread * DEG, base = ly.angle * DEG;
      let dir;
      const mode = implode ? "in" : ly.dir;
      switch (mode) {
        case "in": dir = radial + Math.PI + R.range(-0.08, 0.08); break;
        case "up": dir = -Math.PI / 2 + R.range(-0.5, 0.5) * Math.min(spr, Math.PI); break;
        case "down": dir = Math.PI / 2 + R.range(-0.5, 0.5) * Math.min(spr, Math.PI); break;
        case "tangent": dir = radial + (ly.swirl < 0 ? -1 : 1) * Math.PI / 2 + R.range(-0.1, 0.1); break;
        case "angle": dir = base + (ly.pattern === "wave" ? waveA : 0) + R.range(-0.5, 0.5) * spr; break;
        case "random": dir = R.next() * TAU; break;
        default: dir = shape === "point" || shape === "ground" || shape === "line" || shape === "sky" ? base + (ly.pattern === "wave" ? waveA : 0) + R.range(-0.5, 0.5) * spr : radial + R.range(-0.5, 0.5) * Math.min(spr, 0.6);
      }
      let life = ly.plife * (1 + ly.plifeVar * R.range(-1, 1));
      let sp = ly.speed * S * (1 + ly.speedVar * R.range(-1, 1));
      if (implode) { const d = Math.hypot(px - cx, py - cy); life = Math.max(0.1, ly.plife); sp = d / life * 1.05; }
      const p = { x: px, y: py, vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp, age: 0, life: Math.max(0.05, life), s: 1 + ly.sizeVar * R.range(-0.6, 0.6), c: R.range(0, 6), rot: R.next() * TAU, ph: R.next(), id: uid++, oa: Math.atan2((py - cy) / (sq || 1), px - cx), or: Math.hypot(px - cx, (py - cy) / (sq || 1)), hist: null };
      if (ly.trail > 0) p.hist = [];
      ps.push(p);
    }
  }
  return {
    ps,
    idle: () => ps.length === 0,
    update(dt, c) {
      const active = c.active, lt = c.lt;
      if (active) {
        const N = env.N;
        if (ly.pattern === "burst") {
          if (!fired) { fired = true; spawn(Math.round(ly.count * N), lt); nextPulse = lt + Math.max(0.3, ly.interval); }
          else if (env.g.kind === "loop" && lt >= nextPulse) { spawn(Math.round(ly.count * N), lt); nextPulse = lt + Math.max(0.3, ly.interval); }
        } else if (ly.pattern === "pulse") {
          if (lt >= nextPulse) { spawn(Math.round(ly.count * N), lt); nextPulse = lt + ly.interval; }
        } else {
          if (ly.pattern === "wave") waveA += dt * 3.2;
          acc += ly.rate * N * dt;
          let guard = 0;
          while (acc >= 1 && guard++ < 60) { acc--; spawn(1, lt); }
        }
      }
      const [cx, cy] = anchorPos(ly, env);
      const g = ly.gravity, dr = ly.drag, sw = ly.swirl, at = ly.attract, nz = ly.noise, ns = ly.noiseScale, sq = ly.squash || 1;
      const T = env.T, rad = Math.max(8, ly.radius * env.S);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.age += dt;
        if (p.age >= p.life) { ps.splice(i, 1); continue; }
        p.rot += ly.spin * dt;
        if (ly.orbit) {
          p.oa += ly.orbitSpeed * dt * (0.75 + p.ph * 0.5);
          p.or += (p.vx * Math.cos(p.oa) + p.vy * Math.sin(p.oa)) * dt * 0.15 - at * dt * 0.05;
          p.x = cx + Math.cos(p.oa) * p.or; p.y = cy + Math.sin(p.oa) * p.or * sq + g * 0.002 * p.age * p.age * 60;
        } else {
          const dx = p.x - cx, dy = p.y - cy, r = Math.hypot(dx, dy) + 0.001;
          let ax = 0, ay = g;
          if (sw) { const k = sw * 30 * Math.min(1, 24 / r + 0.2); ax += (-dy / r) * k; ay += (dx / r) * k; }
          if (at) { ax -= (dx / r) * at; ay -= (dy / r) * at; }
          if (nz) { const a = vnoise(p.x * ns + 9.1, p.y * ns + T * 0.35, seed) * TAU * 2; ax += Math.cos(a) * nz; ay += Math.sin(a) * nz; }
          if (ly.swarm) {
            const tx = cx + Math.sin(T * 1.1 + p.ph * 4) * rad * 1.2 + Math.sin(T * 2.3 + p.ph * 11) * rad * 0.3;
            const ty = cy + Math.sin(T * 1.7 + p.ph * 7) * rad * 0.5 * sq;
            ax += (tx - p.x) * 5; ay += (ty - p.y) * 5;
          }
          p.vx += ax * dt; p.vy += ay * dt;
          const k = Math.max(0, 1 - dr * dt); p.vx *= k; p.vy *= k;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (ly.bounce > 0 && p.y > env.G && p.vy > 0) { p.y = env.G; p.vy *= -ly.bounce; p.vx *= 0.8; }
          if (ly.pattern === "implode" && r < 2.5) p.age = Math.max(p.age, p.life - 0.05);
        }
        if (p.x < -50 || p.x > W + 50 || p.y < -70 || p.y > H + 50) { ps.splice(i, 1); continue; }
        if (p.hist) { p.hist.unshift(p.x, p.y); const tl = Math.round(ly.trail) * 2; if (p.hist.length > tl) p.hist.length = tl; }
      }
    },
    draw(buf, light, c) {
      const C = c.C, n = C.length - 1, ox = env.ox, oy = env.oy, S = env.S * c.pop;
      const fr = env.frame, many = ps.length > 140, glowEvery = many ? Math.ceil(ps.length / 140) : 1;
      const glowC = C[Math.min(n, 2)], gl = ly.glow * 0.22 * env.L * (many ? Math.min(2.2, glowEvery * 0.8) : 1);
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i], u = p.age / p.life;
        let x = p.x + ox, y = p.y + oy;
        if (ly.waveAmp) x += Math.sin(p.age * ly.waveFreq + p.ph * TAU) * ly.waveAmp * env.S;
        if (ly.jitter) { x += (ih(p.id, fr, 1) - 0.5) * ly.jitter * 2; y += (ih(p.id, fr, 2) - 0.5) * ly.jitter * 2; }
        if (ly.fade === "dither" && u > 0.7 && (1 - u) / 0.3 < bay(x | 0, y | 0)) continue;
        let sz = lerp(ly.size, ly.size * ly.sizeEnd, u) * p.s * S;
        if (ly.fade === "shrink") sz *= Math.min(1, (1 - u) * 3);
        if (ly.fade === "pop" && u > 0.92) sz *= 1.6;
        let v;
        switch (ly.colorMode) {
          case "random": v = p.c; break;
          case "speed": v = (1 - clamp(Math.hypot(p.vx, p.vy) / (ly.speed * env.S + 1))) * n; break;
          case "height": v = clamp((y - (env.G - 64)) / 66) * n; break;
          default: v = lerp(ly.cStart, ly.cEnd, u);
        }
        v += ly.bright;
        if (ly.flicker && ih(p.id, fr >> 1, 5) < ly.flicker * 0.45) v -= 1.6;
        const col = dpick(C, v, x | 0, y | 0, 0);
        if (p.hist && p.hist.length > 2) {
          let lx = x, lyy = y;
          const len = p.hist.length / 2;
          for (let k = 0; k < len; k++) {
            const hx = p.hist[k * 2] + ox, hy = p.hist[k * 2 + 1] + oy;
            buf.line(lx, lyy, hx, hy, dpick(C, v + 0.8 + (k / len) * 2.4, hx | 0, hy | 0, 0), 1.2 - k / len);
            lx = hx; lyy = hy;
          }
        }
        drawSprite(buf, light, ly.sprite, x, y, sz, col, C, v, p, ly, env);
        if (gl > 0 && i % glowEvery === 0) light.glow(x, y, sz * 2.2 + 3, glowC, gl * (1 - u * 0.5));
      }
    },
  };
}

function drawSprite(buf, light, type, x, y, sz, col, C, v, p, ly, env) {
  const n = C.length - 1;
  switch (type) {
    case "square": { const s = Math.max(1, Math.round(sz)); if (ly.outline) buf.rect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2, C[n]); buf.rect(x - s / 2, y - s / 2, s, s, col); if (s > 2) buf.set(x - s / 2, y - s / 2, pidx(C, v - 1.5)); break; }
    case "disc": { const r = Math.max(0.6, sz * 0.6); if (ly.outline) buf.disc(x, y, r + 1, C[n]); buf.disc(x, y, r, col); if (r > 1.4) buf.set(x - r * 0.4, y - r * 0.4, pidx(C, v - 2)); break; }
    case "glint": M.glint(buf, light, x, y, Math.max(0.4, sz * 0.8), col, C[0], 0.25 * ly.glow * env.L); break;
    case "star": {
      const s = Math.max(1, Math.round(sz));
      buf.set(x, y, C[0]);
      for (let i = 1; i <= s; i++) { const cc = i > s * 0.6 ? pidx(C, v + 1) : col; buf.set(x + i, y, cc); buf.set(x - i, y, cc); buf.set(x, y + i, cc); buf.set(x, y - i, cc); }
      if (s >= 3) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) buf.set(x + a, y + b, pidx(C, v + 1));
      break;
    }
    case "shard": case "petal": {
      const lx = Math.max(1, sz * (type === "shard" ? 1.25 : 1)), lw = Math.max(0.7, sz * (type === "shard" ? 0.45 : 0.55));
      const ca = Math.cos(p.rot), sa = Math.sin(p.rot), rb = Math.ceil(lx) + 1;
      const hi = pidx(C, v - 1.2), lo = pidx(C, v + 1.2);
      for (let yy = Math.floor(y - rb); yy <= Math.ceil(y + rb); yy++) for (let xx = Math.floor(x - rb); xx <= Math.ceil(x + rb); xx++) {
        const dx = xx + 0.5 - x, dy = yy + 0.5 - y, u = dx * ca + dy * sa, w = -dx * sa + dy * ca;
        const q = type === "shard" ? Math.abs(u) / lx + Math.abs(w) / lw : (u / lx) ** 2 + (w / lw) ** 2;
        if (q > 1) continue;
        buf.set(xx, yy, ly.outline && q > 0.78 ? C[n] : type === "shard" ? ((u > 0) !== (w > 0) ? hi : lo) : w < 0 ? hi : col);
      }
      break;
    }
    case "ring": { const r = Math.max(1.5, sz); buf.arc(x, y, r, r, 1, col, 1); break; }
    case "streak": {
      const sp = Math.hypot(p.vx, p.vy) || 1, nx = p.vx / sp, ny = p.vy / sp, len = sz * 1.5 + Math.min(14, sp * 0.05);
      buf.line(x - nx * len, y - ny * len, x - nx * len * 0.4, y - ny * len * 0.4, pidx(C, v + 1.5), 1);
      buf.line(x - nx * len * 0.4, y - ny * len * 0.4, x, y, col, 1);
      buf.set(x, y, C[0]);
      break;
    }
    case "rune": {
      const g = RUNES[p.id % RUNES.length], s = sz > 3.2 ? 2 : 1;
      for (let i = 0; i < 20; i++) if (g[i] === "1") { const gx = i % 4, gy = (i / 4) | 0; buf.rect(x - 2 * s + gx * s, y - 2.5 * s + gy * s, s, s, col); }
      break;
    }
    case "cross": { const s = Math.max(1, Math.round(sz)); for (let i = -s; i <= s; i++) { buf.set(x + i, y, col); buf.set(x, y + i, col); } buf.set(x, y, C[0]); break; }
    case "puff": M.puff(buf, x, y, Math.max(1, sz * 1.3), col, pidx(C, v - 1.5), 0.85 * (1 - (p.age / p.life) * 0.5)); break;
    case "bubble": { const r = Math.max(1.5, sz * 0.9); buf.arc(x, y, r, r, 1, col, 1); buf.set(x - r * 0.45, y - r * 0.45, C[0]); if (r > 2.5) buf.dot(x, y, pidx(C, v + 1.5), 0.35); break; }
    case "ember": { buf.set(x, y, col); if (sz > 1.6) { buf.set(x, y - 1, pidx(C, v + 1)); buf.set(x + 1, y, pidx(C, v + 0.6)); } break; }
    default: if (sz < 1.6) buf.set(x, y, col); else { if (ly.outline) buf.disc(x, y, sz * 0.5 + 1, C[n]); buf.disc(x, y, sz * 0.5, col); }
  }
}

/* ---------------- procedural shapes (per-pixel fields) ---------------- */
const FULL_SHAPES = { aurora: 1 };
function rtForm(ly, env, idx) {
  const seed = (env.seed + idx * 7919) | 0;
  let FH = 0, HOLE = false;
  const balls = [];
  return {
    idle: () => true,
    update() {},
    draw(buf, light, c) {
      const C = c.C, n = C.length - 1, T = env.T, lt = c.lt;
      let [cx, cy] = anchorPos(ly, env);
      if (ly.drift) { cx += (vnoise(T * 0.45, 0.5, seed) - 0.5) * 2 * ly.drift; cy += (vnoise(0.5, T * 0.45, seed + 3) - 0.5) * 1.2 * ly.drift; }
      let gr = 1;
      switch (ly.grow) {
        case "expand": gr = outBack(lt / ly.growT); break;
        case "burst": gr = outExpo(lt / ly.growT) * (1 + 0.25 * outCubic(lt / (ly.growT * 4))); break;
        case "collapse": gr = Number.isFinite(c.u) ? 1 - inQuad(c.u) * 0.97 : 1 - inQuad(fract(lt / Math.max(0.2, ly.growT * 3))) * 0.9; break;
        case "breathe": gr = 0.86 + 0.14 * Math.sin(T * (TAU / Math.max(0.2, ly.growT * 4))); break;
        case "flicker": gr = 0.88 + 0.22 * ih(Math.floor(T * 14), 0, seed); break;
      }
      const pulse = 1 + ly.pulse * Math.sin(T * ly.pulseF * TAU) + env.beat * 0.14;
      const R = Math.max(0.5, ly.radius * env.S * gr * pulse * c.pop);
      const sq = 1 - ly.tilt;
      const rot = ly.rot0 * DEG + ly.spin * T;
      const cr = Math.cos(-rot), sr = Math.sin(-rot);
      const la = ly.lightAng * DEG, lx3 = Math.cos(la), ly3 = Math.sin(la);
      const shape = ly.shape, pts = Math.round(ly.points), cut = ly.cut, dmode = ly.dither === "noise" ? 1 : ly.dither === "hard" ? 2 : 0;
      const warp = ly.warp, wa = ly.warpAmt, folds = Math.max(2, Math.round(ly.folds));
      const tex = ly.tex, ts = ly.texScale, tsp = ly.texSpeed * T, tAmt = ly.texAmt;
      const th = ly.thick, inner = ly.inner, sharp = ly.sharp, cell = Math.max(2, ly.cell * env.S);
      const flickT = Math.floor(T * 9);
      if (shape === "blob") {
        balls.length = 0;
        const k = Math.max(2, Math.min(7, pts));
        for (let i = 0; i < k; i++) { const w = 0.6 + ih(i, 1, seed) * 1.1, ph = ih(i, 2, seed) * TAU; balls.push([Math.cos(T * w + ph) * R * 0.48, Math.sin(T * w * 1.31 + ph) * R * 0.36, R * (0.26 + 0.14 * ih(i, 3, seed))]); }
      }
      let body = null;
      if (shape === "aura") { body = env.body; if (!body || !body.count) return; }
      let x0, x1, y0, y1;
      if (FULL_SHAPES[shape]) { x0 = Math.max(0, Math.floor(cx - R * 2)); x1 = Math.min(W - 1, Math.ceil(cx + R * 2)); y0 = 0; y1 = Math.min(H - 1, Math.ceil(cy + R)); }
      else if (shape === "pillar") { const w = R * th + 4; x0 = Math.max(0, Math.floor(cx - w * 1.6)); x1 = Math.min(W - 1, Math.ceil(cx + w * 1.6)); y0 = Math.max(0, Math.floor(cy - R * 3)); y1 = Math.min(H - 1, Math.ceil(cy + 1)); }
      else if (shape === "aura") { const m = R * 0.4 + 4; x0 = Math.max(0, Math.floor(body.left - m)); x1 = Math.min(W - 1, Math.ceil(body.right + m)); y0 = Math.max(0, Math.floor(body.top - m * 1.6)); y1 = Math.min(H - 1, body.bottom); }
      else { const m = R * (1.3 + (warp === "ripple" || warp === "wobble" ? wa * 0.25 : 0)) + 2; x0 = Math.max(0, Math.floor(cx - m)); x1 = Math.min(W - 1, Math.ceil(cx + m)); y0 = Math.max(0, Math.floor(cy - m * sq)); y1 = Math.min(H - 1, Math.ceil(cy + m * sq)); }
      const emis = ly.emissive * 0.3 * env.L, glowC = C[Math.min(n, 1)], needFH = ly.shade === "bevel" || ly.shade === "facet";
      for (let py = y0; py <= y1; py++) {
        let rowShift = 0;
        if (warp === "glitch" && ih(py >> 1, flickT, seed) < wa * 0.22) rowShift = (ih(py, flickT, seed + 1) - 0.5) * 22 * wa;
        for (let px = x0; px <= x1; px++) {
          let dx = px + 0.5 - cx + rowShift, dy = (py + 0.5 - cy) / sq;
          if (warp === "shear") dx += dy * wa * 0.6;
          let lx = dx * cr - dy * sr, lyy = dx * sr + dy * cr;
          let r = Math.hypot(lx, lyy), a = Math.atan2(lyy, lx);
          if (warp !== "none" && warp !== "shear" && warp !== "glitch") {
            if (warp === "swirl") { const q = 1 - Math.min(1, r / (R * 1.3)); a += wa * 2.6 * q * q; }
            else if (warp === "ripple") r += Math.sin(r * 0.32 * (folds / 5 + 0.4) - T * 6) * wa * 1.6;
            else if (warp === "wobble") r += (vnoise(Math.cos(a) * 1.8 + T * 0.6, Math.sin(a) * 1.8, seed) - 0.5) * wa * R * 0.42;
            else if (warp === "kaleido") { const s = TAU / folds; a = ((a % s) + s) % s; if (a > s / 2) a = s - a; }
            else if (warp === "twist") a += r * wa * 0.06;
            lx = r * Math.cos(a); lyy = r * Math.sin(a);
          }
          HOLE = false; FH = 0;
          let f = 0;
          switch (shape) {
            case "orb": { f = 1 - r / R; if (f > 0) { const nz = Math.sqrt(Math.max(0, 1 - (r / R) ** 2)); FH = (lx / R) * lx3 + (lyy / R) * ly3 + nz * 0.5; } break; }
            case "ring": { const rr = R * (1 - th * 0.5), w = R * th * 0.5 + 0.6; f = 1 - Math.abs(r - rr) / w; FH = (r - rr) / w; break; }
            case "star": { const rb = R * (inner + (1 - inner) * Math.pow(Math.abs(Math.cos((pts * a) / 2)), sharp)); f = 1 - r / rb; FH = Math.sin(pts * a) * 0.9; break; }
            case "poly": { const s = TAU / pts, aa = ((a % s) + s) % s - s / 2, rb = (R * Math.cos(s / 2)) / Math.cos(aa); f = 1 - r / rb; const fc = (Math.floor(((a % TAU) + TAU) / s) + 0.5) * s; FH = f < 0.35 ? Math.cos(fc - la) : 0.6; break; }
            case "rays": {
              const k = Math.round(((a + Math.PI) / TAU) * pts) % pts, len = 0.55 + 0.45 * ih(k, flickT >> 1, seed);
              f = Math.pow(Math.abs(Math.cos((pts * a) / 2)), sharp * 3 + 1) * (1 - r / (R * len));
              const core = 1 - r / (R * inner * 0.6 + 1.5); if (core > f) f = core;
              FH = core; break;
            }
            case "spiral": { const s = Math.cos(pts * a + sharp * 2.2 * Math.log(r + 1) * 1.6 - T * 2); f = Math.pow(0.5 + 0.5 * s, 1.4) * (1 - r / R) * 1.35; const core = 1 - r / (R * 0.16 + 1); if (core > f) f = core; FH = s; break; }
            case "mandala": {
              const pr = R * (0.44 + 0.2 * Math.abs(Math.cos((pts * a) / 2)));
              const petal = 1 - Math.abs(r - pr) / (R * 0.11 * (th * 2 + 0.4) + 0.6);
              const ro = 1 - Math.abs(r - R * 0.92) / (R * 0.04 + 0.7), ri = 1 - Math.abs(r - R * 0.22) / (R * 0.05 + 0.7);
              const ds = TAU / (pts * 2), da = ((((a + ds / 2) % ds) + ds) % ds) - ds / 2, dd = Math.hypot(da * R * 0.7, r - R * 0.72);
              const dot = 1 - dd / (R * 0.06 + 0.9);
              f = Math.max(petal, ro, ri, dot); FH = f === petal ? 0.2 : f === dot ? 1 : -0.4; break;
            }
            case "lattice": {
              let d;
              if (pts <= 4) { const gx = Math.abs(fract(lx / cell) - 0.5), gy = Math.abs(fract(lyy / cell) - 0.5); d = 0.5 - Math.max(gx, gy); }
              else { const d1 = Math.abs(fract(lx / cell) - 0.5), d2 = Math.abs(fract((lx * 0.5 + lyy * 0.866) / cell) - 0.5), d3 = Math.abs(fract((lx * 0.5 - lyy * 0.866) / cell) - 0.5); d = 0.5 - Math.max(d1, d2, d3); }
              const line = 1 - d / (th * 0.45 + 0.04);
              f = line > 0 ? line * (1 - Math.pow(r / R, 2)) : 0; FH = line; break;
            }
            case "cells": {
              worley(lx / cell + T * 0.05, lyy / cell, seed);
              const m = 1 - r / R + (WID - 0.5) * 0.55;
              if (m > 0) { f = 0.35 + m * 0.8; FH = Math.cos(WID * TAU * 3 - la); if (WF2 - WF1 < th * 0.25) { f = 1; FH = 1.2; } }
              break;
            }
            case "crack": { worley(lx / cell, lyy / cell, seed); const e = WF2 - WF1; if (e < th * 0.22) f = (1 - r / R) * (1.2 - e / (th * 0.22)); FH = 1 - e; break; }
            case "vortex": {
              const core = R * inner * 0.45;
              if (r < core) { HOLE = true; f = 1; }
              else { f = Math.pow(Math.max(0, 1 - r / R), 0.7) * (0.55 + 0.45 * Math.cos(pts * a + 7 * Math.log(r + 1) - T * 3)); if (r < core + 1.6) f = 1.2; FH = f; }
              break;
            }
            case "aurora": {
              const yb = -R * 0.15 + (vnoise(lx * 0.035 + T * 0.15, 1.5, seed) - 0.5) * R * 0.9;
              const hh = R * (0.55 + 0.45 * vnoise(lx * 0.05 - T * 0.1, 5.5, seed));
              if (lyy < yb && lyy > yb - hh) { const q = (yb - lyy) / hh; f = Math.pow(1 - q, 1.4) * (0.45 + 0.55 * vnoise(lx * 0.42, T * 1.4, seed + 9)) * (1 - Math.pow(Math.min(1, Math.abs(lx) / (R * 1.8)), 4)) * 1.3; FH = q; }
              break;
            }
            case "waves": { const s = 0.5 + 0.5 * Math.cos(r * (0.22 + sharp * 0.1) - T * 4.5); f = Math.pow(s, 2) * (1 - r / R) * 1.4; FH = s; break; }
            case "eye": {
              const open = 1 - Math.pow(Math.max(0, Math.sin(T * 0.8 + seed)), 60), ap = R * 0.55 * open, ey = ap * (1 - (lx / R) ** 2);
              if (Math.abs(lx) < R && Math.abs(lyy) < ey) {
                const ir = R * 0.42, irr = Math.hypot(lx - Math.sin(T * 0.9) * R * 0.1, lyy);
                if (irr < ir) { if (Math.abs(lx - Math.sin(T * 0.9) * R * 0.1) < ir * 0.16 + 0.6 && irr < ir * 0.88) { HOLE = true; f = 1; } else { f = 0.62 + 0.3 * Math.cos(Math.atan2(lyy, lx) * 14) * (irr / ir); FH = 1 - irr / ir; } }
                else { f = Math.abs(lyy) > ey - 1.2 ? 0.08 : 0.3; FH = -0.5; }
              }
              break;
            }
            case "flower": { const rb = R * Math.pow(Math.abs(Math.cos((pts * a) / 2)), 1 / (sharp + 0.3)) + 0.5; f = 1 - r / rb; if (r < R * 0.16) { f = 1; FH = 1; } else FH = -Math.cos(pts * a) * 0.5; break; }
            case "nebula": { if (r > R) break; const sc = 0.035 + sharp * 0.008; f = (fbm(lx * sc + T * 0.05, lyy * sc, seed, 3) - 0.38) * 2.4 * (1 - (r / R) ** 2); if (needFH && f > cut) FH = fbm(lx * sc * 2, lyy * sc * 2 - T * 0.1, seed + 4, 2) * 2 - 1; break; }
            case "blob": { let fld = 0; for (const b of balls) { const ddx = lx - b[0], ddy = lyy - b[1]; fld += (b[2] * b[2]) / (ddx * ddx + ddy * ddy + 1); } if (fld > 1) { f = clamp(0.3 + (fld - 1) * 0.45, 0, 1); FH = (-lyy / R) * 0.8; } break; }
            case "sigil": {
              const t2 = Math.max(0.7, R * th * 0.06 + 0.6);
              const d1 = Math.abs(r - R), d2 = Math.abs(r - R * 0.82), d4 = Math.abs(r - R * 0.3);
              const rb = R * 0.8 * (0.38 + 0.62 * Math.pow(Math.abs(Math.cos((pts * a) / 2)), 1)), d3 = Math.abs(r - rb);
              let on = Math.min(d1, d2, d3, d4) < t2;
              if (!on && r > R * 0.84 && r < R * 0.98 && fract(((a + T * 0.4) * pts * 3) / TAU) < 0.18) on = true;
              if (on) { f = 1 - Math.min(d1, d2, d3, d4) / (t2 * 2.4); FH = d3 < t2 ? 0 : 1; if (f < 0.3) f = 0.6; }
              break;
            }
            case "pillar": {
              if (lyy <= 0 && lyy > -R * 2.9) { const w = (R * th + 1.2) * (1 + 0.14 * Math.sin(lyy * 0.4 + T * 18)); f = (1 - Math.abs(lx) / w) * smooth(0, 0.3, (lyy + R * 2.9) / (R * 2.9)); FH = f; }
              break;
            }
            case "dome": {
              if (lyy <= 0.5) { const e = r / R; const rim = 1 - Math.abs(e - 1) * R / (R * th * 0.3 + 0.9); if (e < 1) { const hx = Math.abs(fract(lx / cell + (Math.floor(lyy / cell) & 1) * 0.5) - 0.5), hy = Math.abs(fract(lyy / cell) - 0.5); f = Math.max(rim, (Math.max(hx, hy) > 0.42 ? 0.5 : 0.12) * (0.6 + 0.4 * Math.sin(T * 3 + lx * 0.2))); } else f = rim; FH = rim; }
              break;
            }
            case "aura": {
              const bx = px - body.x0, by = py - body.y0;
              if (bx < 0 || by < 0 || bx >= body.W || by >= body.H) break;
              const k = by * body.W + bx;
              if (body.mask[k]) break;
              const d = body.dist[k] / 3, up = Math.max(0, body.bottom - py) / 24;
              const fl = (R * th * 0.35 + 1.2) * (0.6 + 0.9 * vnoise(px * 0.22, py * 0.14 + T * 3.2, seed)) * (0.7 + up);
              f = 1 - d / fl; FH = f; break;
            }
          }
          if (!(f > cut)) continue;
          if (tex !== "none" && !HOLE) {
            const tx = lx * ts + tsp, ty = lyy * ts;
            let tv = 0.5;
            switch (tex) {
              case "fbm": tv = fbm(tx, ty, seed + 5, 3); break;
              case "ridged": tv = ridged(tx, ty, seed + 5, 3); break;
              case "cells": worley(tx * 1.5, ty * 1.5, seed + 2); tv = clamp((WF2 - WF1) * 2.2); break;
              case "stripes": tv = 0.5 + 0.5 * Math.sin((tx + ty) * 6); break;
              case "checker": tv = (Math.floor(tx * 3) + Math.floor(ty * 3)) & 1 ? 1 : 0.2; break;
              case "dots": tv = 1 - Math.hypot(fract(tx * 3) - 0.5, fract(ty * 3) - 0.5) * 2; break;
              case "scales": { const row = Math.floor(ty * 3), xo = tx * 3 + (row & 1) * 0.5; tv = clamp(1.2 - Math.hypot(fract(xo) - 0.5, (fract(ty * 3) - 0.1) * 0.9) * 1.8); break; }
              case "circuit": { const gx = Math.floor(tx * 2), gy = Math.floor(ty * 2), hh = ih(gx, gy, seed), u = fract(tx * 2), w = fract(ty * 2); tv = (hh < 0.5 ? Math.abs(w - 0.5) < 0.12 : Math.abs(u - 0.5) < 0.12) || Math.hypot(u - 0.5, w - 0.5) < 0.2 && hh > 0.8 ? 1 : 0.25; break; }
              case "grain": tv = ih(px, py, env.frame >> 2); break;
            }
            f *= lerp(1, 0.2 + tv * 1.15, tAmt);
            if (!(f > cut)) continue;
          }
          let v;
          if (HOLE) v = n + 0.5;
          else switch (ly.shade) {
            case "rim": { const e = clamp((f - cut) / 0.28); v = e < 0.22 ? 0.4 : lerp(1.6, n - 0.6, clamp((e - 0.22) / 0.78)); break; }
            case "bevel": v = (1 - clamp(f * ly.contrast)) * n * 0.6 + (0.5 - FH * 0.5) * n * 0.55; break;
            case "facet": v = 0.6 + (0.5 - clamp(FH, -1, 1) * 0.5) * (n - 1) * ly.contrast; break;
            case "hollow": if (f > cut + 0.12 + th * 0.25) continue; v = 1; break;
            case "flat": v = ly.cFlat; break;
            default: v = (1 - clamp(f * ly.contrast)) * n;
          }
          let col;
          if (HOLE) col = M.scale(C[n], 0.45);
          else if (ly.outline && f < cut + 0.07) col = C[n];
          else col = dpick(C, v + ly.bright, px, py, dmode);
          buf.set(px, py, col);
          if (emis > 0 && !HOLE && v < 1.6) light.add(px, py, glowC, emis);
        }
      }
      if (ly.glow > 0 && shape !== "aura") light.glow(cx, shape === "pillar" ? cy - R : cy, Math.min(80, R * 1.4 + 6), C[Math.min(n, 2)], ly.glow * 0.32 * env.L);
      else if (ly.glow > 0 && body) light.glow((body.left + body.right) / 2, (body.top + body.bottom) / 2, 26, C[Math.min(n, 2)], ly.glow * 0.3 * env.L);
    },
  };
}

/* ---------------- strands: lightning, tendrils, vines, ribbons, orbits ---------------- */
function rtStrands(ly, env, idx) {
  const seed = (env.seed + idx * 104729) | 0;
  const R0 = new Rng(seed >>> 0);
  const strands = [];
  const cnt = Math.round(ly.count);
  for (let i = 0; i < cnt; i++) strands.push({ j: R0.range(-1, 1), ph: R0.next() * TAU, lm: 0.7 + R0.next() * 0.6, k: R0.next(), sx: null, sy: null });
  const wraps = ly.style === "orbit" || ly.style === "chain";
  const pts = [];
  function startOf(s, i, cx, cy) {
    const spr = ly.spread * DEG, base = ly.angle * DEG;
    const ang = ly.dir === "out" ? (cnt === 1 ? base : base - spr / 2 + (spr * (i + 0.5)) / cnt) + s.j * 0.15
      : ly.dir === "up" ? -Math.PI / 2 + s.j * Math.min(spr, Math.PI) * 0.4
      : ly.dir === "down" ? Math.PI / 2 + s.j * Math.min(spr, Math.PI) * 0.4
      : ly.dir === "angle" ? base + s.j * spr * 0.5
      : ly.dir === "random" ? s.k * TAU : 0;
    let x = cx, y = cy;
    switch (ly.from) {
      case "ground": x = cx + s.j * ly.radius * env.S; y = env.G; break;
      case "sky": x = cx + s.j * 60; y = -2; break;
      case "ring": { const a = (i / cnt) * TAU + s.j * 0.2; x = cx + Math.cos(a) * ly.radius * env.S; y = cy + Math.sin(a) * ly.radius * env.S * (1 - ly.tilt * 0.6); if (ly.dir === "out") return [x, y, a]; break; }
      case "silhouette": if (env.body && env.body.count) { if (s.sx === null) { const b = env.body.random(new Rng(seed + i)); s.sx = b[0] - env.x; s.sy = b[1] - env.G; } x = env.x + s.sx + env.ox; y = env.G + s.sy + env.oy; } break;
    }
    if (ly.dir === "in") return [x + Math.cos(s.k * TAU) * ly.length * env.S, y + Math.sin(s.k * TAU) * ly.length * env.S, s.k * TAU + Math.PI];
    return [x, y, ang];
  }
  return {
    wraps,
    idle: () => true,
    update() {},
    draw(buf, light, c) {
      const C = c.C, n = C.length - 1, T = env.T * ly.speed, lt = c.lt;
      const [cx, cy] = anchorPos(ly, env);
      const grow = ly.grow > 0 ? outCubic(lt / ly.grow) : 1;
      const S = env.S * c.pop, gl = ly.glow * env.L;
      const core = ly.cCore + ly.bright;
      if (ly.style === "orbit" || ly.style === "chain") {
        for (let i = 0; i < cnt; i++) {
          const s = strands[i], rr = ly.radius * S * (1 + i * 0.32) * grow, tl = 1 - ly.tilt, ea = s.j * 0.5 + i * (Math.PI / Math.max(1, cnt)) * 0.6;
          const ce = Math.cos(ea), se = Math.sin(ea), steps = Math.ceil(rr * TAU * 1.4) + 8;
          for (let k = 0; k < steps; k++) {
            const ph = (k / steps) * TAU, depth = Math.sin(ph);
            if ((depth < 0 && c.pass === "front") || (depth >= 0 && c.pass === "back")) continue;
            const ox = Math.cos(ph) * rr, oy = depth * rr * tl, x = cx + ox * ce - oy * se, y = cy + ox * se + oy * ce;
            if (ly.style === "chain") { const seg = Math.floor(((ph + T * 0.8) / TAU) * steps * 0.33); if (seg % 2) buf.set(x, y, depth > 0 ? pidx(C, core + 1) : pidx(C, core + 3)); }
            else buf.dot(x, y, depth > 0 ? dpick(C, core + 1.5, x | 0, y | 0, 0) : pidx(C, core + 3.5), depth > 0 ? 1 : 0.7);
          }
          for (let b = 0; b < ly.beads; b++) {
            const ph = T * (1.4 + s.k) + (b / ly.beads) * TAU + s.ph, depth = Math.sin(ph);
            if ((depth < 0 && c.pass === "front") || (depth >= 0 && c.pass === "back")) continue;
            const ox = Math.cos(ph) * rr, oy = depth * rr * tl, x = cx + ox * ce - oy * se, y = cy + ox * se + oy * ce;
            const r = Math.max(0.8, ly.thick * 0.7 * S * (depth > 0 ? 1 : 0.7));
            if (ly.outline) buf.disc(x, y, r + 1, C[n]);
            buf.disc(x, y, r, pidx(C, core + (depth > 0 ? 0 : 2)));
            if (gl > 0) light.glow(x, y, 6 + r * 2, C[Math.min(n, 2)], gl * 0.25);
          }
        }
        return;
      }
      if (ly.style === "web") {
        const Rw = ly.length * S * grow, rings = 4 + Math.round(ly.branch * 4), lines = [];
        for (let i = 0; i < cnt + 3; i++) { const a = (i / (cnt + 3)) * TAU + strands[i % cnt].j * 0.15 + T * 0.1; lines.push([Math.cos(a), Math.sin(a) * (1 - ly.tilt * 0.6)]); }
        for (const [ux, uy] of lines) buf.line(cx, cy, cx + ux * Rw, cy + uy * Rw, pidx(C, core + 2), 1);
        for (let k = 1; k <= rings; k++) {
          const rk = (Rw * k) / rings, sag = 0.88 + 0.06 * Math.sin(T * 2 + k);
          for (let i = 0; i < lines.length; i++) {
            const [ax, ay] = lines[i], [bx, by] = lines[(i + 1) % lines.length], mx = (ax + bx) / 2 * sag, my = (ay + by) / 2 * sag;
            buf.line(cx + ax * rk, cy + ay * rk, cx + mx * rk, cy + my * rk, pidx(C, core + 1), 1);
            buf.line(cx + mx * rk, cy + my * rk, cx + bx * rk, cy + by * rk, pidx(C, core + 1), 1);
            if (ih(i, k + Math.floor(T * 4), seed) > 0.93) { buf.set(cx + ax * rk, cy + ay * rk, C[0]); if (gl) light.glow(cx + ax * rk, cy + ay * rk, 5, C[1], gl * 0.4); }
          }
        }
        if (gl) light.glow(cx, cy, Rw, C[Math.min(n, 3)], gl * 0.15);
        return;
      }
      for (let i = 0; i < cnt; i++) {
        const s = strands[i];
        let [x, y, ang] = startOf(s, i, cx, cy);
        const len = ly.length * S * s.lm * grow;
        if (len < 1) continue;
        if (ly.style === "lightning") {
          const tick = Math.floor(env.T / ly.regen);
          if (ih(tick, i, seed) < 0.14) continue;
          const r = new Rng((seed + tick * 977 + i * 31) >>> 0);
          const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
          bolt(buf, light, r, x, y, ex, ey, len * ly.jag * 0.32, 5, C, core, gl, ly.thick * S, n);
          if (r.chance(ly.branch)) { const m = r.range(0.3, 0.7), bx = lerp(x, ex, m), by = lerp(y, ey, m), ba = ang + r.sign() * r.range(0.4, 1); bolt(buf, light, r, bx, by, bx + Math.cos(ba) * len * 0.45, by + Math.sin(ba) * len * 0.45, len * ly.jag * 0.15, 4, C, core + 1, gl * 0.6, ly.thick * S * 0.7, n); }
          continue;
        }
        pts.length = 0;
        let a = ang;
        const steps = Math.ceil(len);
        for (let k = 0; k <= steps; k++) {
          const q = k / steps;
          pts.push(x, y, a);
          a += (ly.curl * q * 0.1 + ly.wiggle * 0.14 * Math.sin(ly.freq * 0.25 * k - T * 2.4 + s.ph)) * (ly.style === "root" ? 0.6 : 1);
          if (ly.style === "root") a = lerp(a, Math.PI / 2, 0.03);
          x += Math.cos(a); y += Math.sin(a);
        }
        const thAt = (q) => Math.max(0.5, ly.thick * S * (1 - ly.taper * q));
        if (ly.style === "ribbon") {
          const wid = ly.thick * S * 2.2;
          for (let k = 0; k < pts.length / 3; k++) {
            const q = k / (pts.length / 3), px = pts[k * 3], py = pts[k * 3 + 1], pa = pts[k * 3 + 2];
            const tw = Math.cos(k * 0.16 * (ly.freq + 0.3) - T * 2 + s.ph), hw = wid * (1 - ly.taper * q * 0.8) * (0.25 + 0.75 * Math.abs(tw));
            const nx = -Math.sin(pa), ny = Math.cos(pa), face = tw > 0;
            for (let w = -hw; w <= hw; w += 0.6) {
              const e = Math.abs(w) > hw - 0.8;
              buf.set(px + nx * w, py + ny * w, e && ly.outline ? C[n] : pidx(C, core + (face ? 0.5 + (w / hw + 1) * 0.6 : 2.4 + (w / hw + 1) * 0.6) + q));
            }
            if (gl && k % 5 === 0) light.glow(px, py, hw + 4, C[Math.min(n, 2)], gl * 0.14);
          }
          continue;
        }
        if (ly.outline) for (let k = 0; k < pts.length / 3; k++) buf.disc(pts[k * 3], pts[k * 3 + 1], thAt(k / (pts.length / 3)) + 0.9, C[n]);
        for (let k = 0; k < pts.length / 3; k++) {
          const q = k / (pts.length / 3), px = pts[k * 3], py = pts[k * 3 + 1], r = thAt(q);
          buf.disc(px, py, r, dpick(C, core + 2 + q * 1.5, px | 0, py | 0, 0));
          if (r > 1.1) buf.set(px - r * 0.35, py - r * 0.45, pidx(C, core + 0.8 + q));
          if (ly.leaves && k > 3 && k % 6 === 0) { const pa = pts[k * 3 + 2] + (k % 12 ? 1 : -1) * 1.1, lx = px + Math.cos(pa) * 2.2, lyy = py + Math.sin(pa) * 2.2; drawSprite(buf, light, ly.style === "vine" ? "petal" : "shard", lx, lyy, 2.2 * S, pidx(C, core + 1), C, core + 1, { rot: pa, vx: 0, vy: 0, id: k, age: 0, life: 1 }, { outline: ly.outline }, env); }
          if (gl && k % 6 === 0) light.glow(px, py, r * 2 + 4, C[Math.min(n, 2)], gl * 0.12);
        }
        const tip = pts.length - 3;
        if (tip >= 0 && gl) { buf.set(pts[tip], pts[tip + 1], C[0]); light.glow(pts[tip], pts[tip + 1], 6, C[1], gl * 0.35); }
        if (ly.branch > 0 && (ly.style === "root" || ly.style === "tendril" || ly.style === "vine") && s.k < ly.branch) {
          const bk = Math.floor((pts.length / 3) * (0.35 + s.k * 0.4)) * 3;
          let bx = pts[bk], by = pts[bk + 1], ba = pts[bk + 2] + (s.j > 0 ? 0.8 : -0.8);
          const bl = len * 0.4;
          for (let k = 0; k < bl; k++) { const q = k / bl; ba += ly.curl * 0.08 * q + ly.wiggle * 0.1 * Math.sin(k * 0.3 - T * 2 + s.ph); bx += Math.cos(ba); by += Math.sin(ba); buf.disc(bx, by, Math.max(0.5, thAt(0.5 + q * 0.5) * 0.7), pidx(C, core + 2.5)); }
        }
      }
    },
  };
}
function bolt(buf, light, r, x0, y0, x1, y1, disp, depth, C, core, gl, th, n) {
  let path = [x0, y0, x1, y1];
  let d = disp;
  for (let k = 0; k < depth; k++) {
    const np = [path[0], path[1]];
    for (let i = 0; i < path.length - 2; i += 2) {
      const ax = path[i], ay = path[i + 1], bx = path[i + 2], by = path[i + 3], L = Math.hypot(bx - ax, by - ay) || 1, o = r.range(-d, d);
      np.push((ax + bx) / 2 + (-(by - ay) / L) * o, (ay + by) / 2 + ((bx - ax) / L) * o, bx, by);
    }
    path = np; d *= 0.55;
  }
  const halo = pidx(C, core + 2), mid = pidx(C, core + 1), hot = pidx(C, core);
  for (let i = 0; i < path.length - 2; i += 2) {
    if (th > 1.6) { buf.line(path[i] + 1, path[i + 1], path[i + 2] + 1, path[i + 3], halo, 1); buf.line(path[i] - 1, path[i + 1], path[i + 2] - 1, path[i + 3], halo, 1); }
    if (th > 0.9) buf.line(path[i], path[i + 1] + 1, path[i + 2], path[i + 3] + 1, mid, 1);
    buf.line(path[i], path[i + 1], path[i + 2], path[i + 3], hot, 1);
    if (gl && i % 8 === 0) light.glow(path[i], path[i + 1], 7 + th * 2, C[Math.min(n, 2)], gl * 0.3);
  }
}

/* ---------------- atmosphere ---------------- */
function rtAura(ly, env, idx) {
  const seed = (env.seed + idx * 3301) | 0;
  const R = new Rng(seed >>> 0);
  const items = [];
  const cnt = Math.round((ly.style === "stars" ? 130 : ly.style === "rain" ? 110 : ly.style === "snow" ? 70 : ly.style === "beams" ? 7 : 60) * ly.density) + 1;
  for (let i = 0; i < cnt; i++) items.push({ x: R.range(0, W), y: R.range(0, H), k: R.next(), ph: R.next() * TAU, s: R.range(0.6, 1.4) });
  return {
    idle: () => true,
    update() {},
    draw(buf, light, c) {
      const C = c.C, n = C.length - 1, T = env.T * ly.speed, G = env.G, ci = ly.cIdx + ly.bright, gl = ly.glow * env.L;
      const [cx, cy] = anchorPos(ly, env);
      switch (ly.style) {
        case "fog": {
          const thr = 1 - ly.density * 0.75, top = Math.max(0, G - 58);
          for (let y = top; y < H; y += 2) for (let x = 0; x < W; x += 2) {
            const v = fbm(x * 0.028 + T * 0.09, y * 0.055 - T * 0.02, seed, 3);
            if (v <= thr) continue;
            const a = Math.min(0.85, (v - thr) * 4.2) * (1 - Math.max(0, (G - 10 - y) / 50));
            const col = pidx(C, ci + 1.4 - (v - thr) * 3.5);
            buf.dot(x, y, col, a); buf.dot(x + 1, y, col, a); buf.dot(x, y + 1, col, a); buf.dot(x + 1, y + 1, col, a);
          }
          break;
        }
        case "stars": {
          for (const s of items) {
            if (s.y > G - 4) continue;
            const tw = 0.5 + 0.5 * Math.sin(T * (1 + s.k * 3) + s.ph);
            if (tw < 0.25) continue;
            const col = pidx(C, ci - 1 + (1 - tw) * 3 + s.k);
            buf.set(s.x, s.y, col);
            if (s.k > 0.9 && tw > 0.8) { buf.set(s.x + 1, s.y, pidx(C, ci + 1)); buf.set(s.x - 1, s.y, pidx(C, ci + 1)); buf.set(s.x, s.y + 1, pidx(C, ci + 1)); buf.set(s.x, s.y - 1, pidx(C, ci + 1)); if (gl) light.glow(s.x, s.y, 5, C[1], gl * 0.3); }
          }
          const sh = fract(T / 3.1);
          if (sh < 0.12) { const k = Math.floor(T / 3.1), sx = ih(k, 1, seed) * W, sy = ih(k, 2, seed) * 30, q = sh / 0.12; buf.line(sx + q * 40, sy + q * 14, sx + q * 40 - 7, sy + q * 14 - 2.4, pidx(C, ci), 1); buf.set(sx + q * 40, sy + q * 14, C[0]); }
          break;
        }
        case "motes": case "embers": {
          for (const s of items) {
            const rise = ly.style === "embers" ? 14 : 4;
            const x = ((s.x + Math.sin(T * 0.7 + s.ph) * 8 + T * 3 * (s.k - 0.5)) % W + W) % W;
            const y = ly.style === "embers" ? G - fract(s.k + T * 0.12 * s.s) * 70 : ((s.y - T * rise * s.s) % (G - 4) + (G - 4)) % (G - 4);
            const tw = 0.5 + 0.5 * Math.sin(T * 3 * s.s + s.ph);
            const col = pidx(C, ci - 0.5 + (1 - tw) * 2);
            buf.set(x, y, col);
            if (ly.size > 1.4 && s.k > 0.5) buf.set(x, y - 1, pidx(C, ci + 1));
            if (gl && s.k > 0.35) light.glow(x, y, 4 + ly.size * 2, C[Math.min(n, 2)], gl * 0.22 * tw);
          }
          break;
        }
        case "rain": {
          const sl = Math.tan(ly.angle * DEG);
          for (const s of items) {
            const fall = 120 * s.s * ly.speed, yy = ((s.y + env.T * fall) % (G + 10)) - 8, xx = (s.x + yy * sl + W) % W;
            const len = 3 + s.k * 3 * ly.size;
            buf.line(xx - sl * len, yy - len, xx, yy, pidx(C, ci + 1), 1);
            buf.set(xx, yy, pidx(C, ci));
            if (yy > G - 3) { buf.set(xx - 1, G - 1, pidx(C, ci)); buf.set(xx + 1, G - 1, pidx(C, ci)); }
          }
          break;
        }
        case "snow": {
          for (const s of items) {
            const yy = ((s.y + env.T * 12 * s.s * ly.speed) % (G + 6)) - 4, xx = ((s.x + Math.sin(env.T * 1.3 + s.ph) * 5 + yy * Math.tan(ly.angle * DEG)) % W + W) % W;
            buf.set(xx, yy, pidx(C, ci - 1 + s.k));
            if (s.k > 0.7 && ly.size > 1) { buf.set(xx + 1, yy, pidx(C, ci)); buf.set(xx, yy + 1, pidx(C, ci)); }
          }
          break;
        }
        case "beams": {
          const sl = Math.tan(ly.angle * DEG);
          for (const s of items) {
            const w = 3 + s.k * 7 * ly.size, x0 = s.x, on = 0.5 + 0.5 * Math.sin(T * (0.6 + s.k) + s.ph);
            if (on < 0.2) continue;
            for (let y = 0; y < G; y++) {
              const xc = x0 + y * sl, fade = (1 - y / G) * on;
              for (let x = Math.floor(xc - w); x <= xc + w; x++) {
                const q = 1 - Math.abs(x - xc) / w;
                if (q <= 0) continue;
                light.add(x, y, C[Math.min(n, 1 + (s.k * 2) | 0)], q * fade * 0.18 * (gl + 0.4));
                if (q > 0.6 && ih(x, y, Math.floor(T * 4)) < fade * 0.05) buf.set(x, y, pidx(C, ci));
              }
            }
          }
          break;
        }
        case "gridfloor": {
          const hor = G, vx = cx;
          for (let k = 0; k < 9; k++) { const q = fract(k / 9 + T * 0.18), y = hor + Math.round(q * q * (H - hor)); for (let x = 0; x < W; x++) buf.set(x, y, pidx(C, ci + (1 - q) * 2.5)); }
          for (let k = -12; k <= 12; k++) buf.line(vx + k * 3, hor, vx + k * 26, H, pidx(C, ci + 1.5), 1);
          if (gl) light.glow(vx, hor, 70, C[Math.min(n, 2)], gl * 0.25);
          break;
        }
        case "vignette": {
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2), d = Math.hypot(dx, dy * 0.9);
            const q = (d - (1 - ly.density * 0.7)) * 2.2;
            if (q > bay(x, y)) buf.set(x, y, M.scale(C[n], 0.5));
          }
          break;
        }
        case "groundglow": {
          const rx = 18 + ly.density * 40, pul = 0.75 + 0.25 * Math.sin(T * 2.4);
          for (let y = G - 2; y <= G + 4 && y < H; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
            const q = 1 - Math.hypot((x - cx) / rx, (y - G - 0.5) / 3.2);
            if (q > bay(x, y) * 0.9) buf.set(x, y, dpick(C, ci + (1 - q) * 3 / pul, x, y, 0));
          }
          if (gl) light.glow(cx, G, rx * 1.2, C[Math.min(n, 2)], gl * 0.45 * pul);
          break;
        }
      }
    },
  };
}

/* ---------------- echo: a built-in effect, transformed ---------------- */
function rtEcho(ly, env, idx) {
  const entry = VFX.Rn.find((e) => e.meta.id === ly.fx) || VFX.Rn[0];
  const off = M.createFrame(W, H);
  let inst = null, wait = 0;
  const make = () => {
    const m = entry.meta, ax = m.demo.actorX ?? m.demo.x ?? 80;
    const actor = { feet: () => [ax, m.ground], silhouette: () => M.stockSilhouette(ax, m.ground) };
    try { inst = entry.make({ ...m.demo, seed: Math.round(ly.eseed), size: ly.esize, count: ly.ecount, palette: ly.recolor ? env.hexPal(ly) : undefined, actor }); } catch (e) { inst = null; }
  };
  make();
  const scx = entry.meta.demo.x ?? 80, scy = entry.meta.ground - 18;
  const map = new Int32Array(W * H);
  let mapKey = null;
  return {
    idle: () => true,
    update(dt) {
      if (!inst) return;
      inst.update(dt * ly.espeed);
      if (inst.done()) { wait += dt; if (wait > 0.35) { wait = 0; make(); } }
    },
    draw(buf, light, c) {
      if (!inst) return;
      M.clearFrame(off);
      inst.draw(off, "back"); inst.draw(off, "front");
      const [cx, cy] = anchorPos(ly, env);
      const dcy = ly.anchor === "ground" ? cy - 18 : cy;
      const simple = ly.mirror === "none" && !ly.swirl && !ly.ripple && ly.zoom === 1 && !ly.spin && c.pop === 1;
      const T = env.T, dst = buf.data, dstL = light.data, src = off.color, srcL = off.light;
      const timed = !!ly.ripple || !!ly.spin || c.pop !== 1;
      const key = [cx, dcy, ly.mirror, ly.folds, ly.swirl, ly.zoom].join("|");
      if (timed || key !== mapKey) {
        mapKey = timed ? "" : key;
        const zoom = ly.zoom * c.pop, folds = Math.round(ly.folds), rot = ly.spin * T;
        for (let y = 0, di = 0; y < H; y++) for (let x = 0; x < W; x++, di++) {
          let sx, sy;
          if (simple) { sx = x - (cx - scx); sy = y - (dcy - scy); }
          else {
            let dx = (x + 0.5 - cx) / zoom, dy = (y + 0.5 - dcy) / zoom;
            if (ly.mirror === "x" || ly.mirror === "quad") dx = -Math.abs(dx);
            if (ly.mirror === "y" || ly.mirror === "quad") dy = -Math.abs(dy);
            let r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - rot;
            if (ly.mirror === "kaleido") { const s = TAU / folds; a = ((a % s) + s) % s; if (a > s / 2) a = s - a; a -= Math.PI / 2 + s / 2; }
            if (ly.swirl) a += ly.swirl * Math.max(0, 1 - r / 60) ** 2;
            if (ly.ripple) r += Math.sin(r * 0.35 - T * 6) * ly.ripple;
            sx = scx + Math.cos(a) * r; sy = scy + Math.sin(a) * r;
          }
          sx = Math.floor(sx); sy = Math.floor(sy);
          map[di] = sx < 0 || sy < 0 || sx >= W || sy >= H ? -1 : sy * W + sx;
        }
      }
      for (let di = 0; di < W * H; di++) {
        const si = map[di];
        if (si < 0) continue;
        if (src[si] >>> 24) dst[di] = src[si];
        if (srcL[si]) dstL[di] = srcL[si];
      }
    },
  };
}
const RT = { emitter: rtEmitter, form: rtForm, strands: rtStrands, aura: rtAura, echo: rtEcho };
