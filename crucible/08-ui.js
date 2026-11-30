/* ============================================================
   Crucible interface.
   ============================================================ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
let toastTimer = 0;
function toast(msg, kind = "") {
  const t = $("#cr-toast");
  t.textContent = msg; t.className = "toast show " + kind;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = "toast"), 2600);
}
async function copyText(text, btn) {
  const old = btn?.textContent;
  try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = "Copied"; }
  catch { if (btn) btn.textContent = "Select and copy"; }
  if (btn) setTimeout(() => (btn.textContent = old), 1600);
}
const swatch = (pal) => h("span", { class: "sw" }, pal.slice(0, 7).map((c) => h("i", { style: `background:${c}` })));
const rarChip = (g) => { const r = rarityOf(g); return h("span", { class: "rar", style: `--rc:${r.col}`, text: r.name }); };

/* ---------- state ---------- */
const UI = { cur: null, libId: null, slots: [null, null, null], variation: 0, sel: 0, mutN: 0, tab: "combine", visible: false };
const stage = new Stage($("#cr-canvas"));
stage.onError = (e) => status("This creation hit an error: " + (e?.message || e), "err");
function status(msg, kind = "") { const s = $("#cr-status"); s.textContent = msg; s.className = "status " + kind; }

/* mini live previews (slots and seed cards), drawn at a gentler frame rate */
const minis = new Set();
function mini(canvas, g) { const s = new Stage(canvas); s.set(g); s.warm(g.kind === "oneshot" ? Math.min(1.5, g.dur * 0.55) : 0.8); s.tick(0); minis.add(s); return s; }
const minisIO = new IntersectionObserver((es) => es.forEach((e) => { for (const s of minis) if (s.canvas === e.target) s.vis = e.isIntersecting; }));
function track(s) { s.vis = true; minisIO.observe(s.canvas); return s; }
function untrack(s) { if (!s) return; minis.delete(s); minisIO.unobserve(s.canvas); }

/* static thumbnails for the library */
const thumbStage = new Stage(document.createElement("canvas"));
function thumb(canvas, g) {
  canvas.width = W; canvas.height = H;
  try { thumbStage.set(g); thumbStage.warm(Math.min(1.4, g.kind === "oneshot" ? g.dur * 0.4 + 0.3 : 1.4)); thumbStage.tick(0); canvas.getContext("2d").drawImage(thumbStage.canvas, 0, 0); } catch (e) { console.warn(e); }
}

/* ---------- the current creation ---------- */
function setCurrent(g, o = {}) {
  UI.cur = g; UI.libId = o.libId ?? null; UI.sel = 0;
  stage.set(g); stage.paused = false; $("#cr-pause").textContent = "Pause"; $("#cr-pause").setAttribute("aria-pressed", "false");
  status("");
  renderHead();
  if (UI.tab === "create") renderEditor();
  renderReport(o.rep, o.title);
  if (o.discover !== false) discover(g, o.rep);
}
function renderHead() {
  const g = UI.cur;
  $("#cr-name").value = g.name;
  const r = rarityOf(g), chip = $("#cr-rar");
  chip.textContent = r.name; chip.style.setProperty("--rc", r.col);
  const bits = [ARCHS[g.arch]?.label ?? "Custom", g.kind === "loop" ? "Loop" : "One-shot", `${g.layers.length} layer${g.layers.length === 1 ? "" : "s"}`];
  if (g.stage > 1) bits.push(`Stage ${STAGES[g.stage]}`);
  if (g.gen) bits.push(`Generation ${g.gen}`);
  if (g.seed && !g.edited) bits.push(`Seed ${g.seed}`);
  if (g.parents.length) bits.push(`From ${g.parents.join(" + ")}`);
  $("#cr-meta").textContent = bits.join(" · ");
  const tr = $("#cr-traits"); tr.innerHTML = "";
  for (const t of g.traits) { const a = anom(t); if (a) tr.append(h("span", { class: "trait", style: `--rc:${RARITY[Math.min(5, a.tier)].col}`, title: a.desc, text: a.name })); }
  for (const t of g.tags) tr.append(h("span", { class: "tag", text: t }));
  $("#cr-stop").hidden = g.kind !== "loop";
  $("#cr-evolve").disabled = g.stage >= 4;
  $("#cr-evolve").textContent = g.stage >= 4 ? "Fully evolved" : `Evolve to ${STAGES[g.stage + 1]}`;
}
function edited(restart) {
  if (!UI.cur) return;
  UI.cur.edited = true;
  if (restart) restartSoon();
  renderHead();
}
let rsTimer = 0;
function restartSoon() { clearTimeout(rsTimer); rsTimer = setTimeout(() => stage.restart(), 90); }

function renderReport(rep, title) {
  const el = $("#cr-report");
  el.innerHTML = "";
  if (!rep) { el.hidden = true; return; }
  el.hidden = false;
  if (title) el.append(h("p", { class: "rep-title", text: title }));
  if (rep.recipe) el.append(h("div", { class: "discovery" }, h("b", { text: (rep.recipeNew ? "New discovery: " : "Recipe: ") + rep.recipe.name }), h("span", { text: rep.recipe.hint })));
  if (rep.reactions?.length) el.append(h("p", {}, h("b", { text: "Reactions " }), rep.reactions.join(", ")));
  const notes = [...(rep.chain?.notes || []), ...(rep.notes || [])];
  if (notes.length) el.append(h("p", {}, h("b", { text: "What changed " }), notes.slice(0, 5).join("; ") + "."));
  if (rep.mutation) el.append(h("p", { class: "mut" }, h("b", { text: "Mutation! " }), `${rep.mutation.name}: ${rep.mutation.desc}`));
  if (rep.gained?.length && !rep.mutation) el.append(h("p", {}, h("b", { text: "Gained " }), rep.gained.map((t) => anom(t)?.name).join(", ")));
}

/* ---------- codex: what has been found ---------- */
function discover(g, rep) {
  const cx = Store.codex, fresh = [];
  for (const t of g.traits) if (!cx.anoms[t]) { cx.anoms[t] = Date.now(); fresh.push(anom(t).name); }
  if (rep?.recipe) { if (!cx.recipes[rep.recipe.id]) { cx.recipes[rep.recipe.id] = { at: Date.now(), from: g.parents.slice(0, 3) }; rep.recipeNew = true; renderReport(rep, $("#cr-report .rep-title")?.textContent); } }
  const ri = RARITY.indexOf(rarityOf(g));
  if (ri > cx.stats.best) cx.stats.best = ri;
  if (rep?.recipeNew) toast(`New discovery: ${rep.recipe.name}`, "big");
  else if (fresh.length) toast(`Rare trait found: ${fresh.join(", ")}`, "big");
  Store.saveCodex();
  if (UI.tab === "codex") renderCodex();
}

/* ---------- transport and actions ---------- */
$("#cr-replay").onclick = () => { stage.paused = false; $("#cr-pause").textContent = "Pause"; stage.restart(); };
$("#cr-pause").onclick = () => { stage.paused = !stage.paused; $("#cr-pause").textContent = stage.paused ? "Play" : "Pause"; $("#cr-pause").setAttribute("aria-pressed", String(stage.paused)); };
$("#cr-stop").onclick = () => stage.fx?.stop();
$("#cr-bg").onchange = (e) => { stage.bg = e.target.value; };
$("#cr-speed").onchange = (e) => { stage.speed = Number(e.target.value); };
$("#cr-name").oninput = (e) => { if (!UI.cur) return; UI.cur.name = e.target.value.slice(0, 48) || "Untitled creation"; };
$("#cr-save").onclick = async () => {
  const g = UI.cur; if (!g) return;
  const existing = UI.libId && Store.items.find((x) => x.id === UI.libId);
  const it = existing ? { ...existing, name: g.name, genome: clone(g) } : { id: newId(), name: g.name, folder: "", fav: false, created: Date.now(), genome: clone(g) };
  UI.libId = it.id;
  await Store.save(it);
  toast(existing ? "Saved changes" : `Saved to your library${Store.mode === "db" ? "" : " in this browser"}`);
};
$("#cr-dup").onclick = () => { const g = clone(UI.cur); g.name = baseName(g.name) + " copy"; g.edited = true; setCurrent(g, { discover: false }); toast("Duplicated. Save to keep the copy."); };
$("#cr-mut").onclick = () => doMutate(false);
$("#cr-wild").onclick = () => doMutate(true);
function doMutate(wild) {
  const res = mutate(UI.cur, wild, ++UI.mutN);
  Store.codex.stats.mutations++;
  setCurrent(res.g, { rep: { notes: res.notes, gained: res.gained, mutation: res.gained.length ? anom(res.gained[0]) : null }, title: wild ? "Wild mutation" : "Mutation" });
}
$("#cr-evolve").onclick = () => {
  const res = evolve(UI.cur);
  if (!res) return;
  Store.codex.stats.evolutions++;
  setCurrent(res.g, { rep: { notes: res.notes, gained: res.gained }, title: `Evolved to ${STAGES[res.g.stage]}` });
};

/* ---------- tabs ---------- */
function showTab(id) {
  UI.tab = id;
  for (const b of $$(".cr-tabs [role=tab]")) { const on = b.dataset.tab === id; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; }
  for (const p of $$(".pane")) p.hidden = p.id !== "pane-" + id;
  if (id === "create") renderEditor();
  if (id === "codex") renderCodex();
  if (id === "library") renderLibrary();
  if (id === "seeds" && !$("#seed-grid").children.length) rollSix();
}
for (const b of $$(".cr-tabs [role=tab]")) {
  b.onclick = () => showTab(b.dataset.tab);
  b.onkeydown = (e) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; const all = $$(".cr-tabs [role=tab]"), i = all.indexOf(b), n = all[(i + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length]; n.focus(); n.click(); };
}

/* ============================ COMBINE ============================ */
const slotStages = [null, null, null];
function ingName(ing) { return ing ? ing.name : ""; }
function renderSlots() {
  $$(".slot").forEach((el, i) => {
    const ing = UI.slots[i];
    el.classList.toggle("filled", !!ing);
    $(".slot-name", el).textContent = ing ? ing.name : i === 2 ? "Optional third" : "Empty";
    $(".slot-kind", el).textContent = ing ? (ing.builtin ? "Built-in effect" : `${rarityOf(ing.g).name} creation`) : "Choose an ingredient";
    $(".clear", el).hidden = !ing;
    const cv = $("canvas", el);
    untrack(slotStages[i]); slotStages[i] = null;
    if (ing) slotStages[i] = track(mini(cv, ing.g));
    else { const c = cv.getContext("2d"); cv.width = W; cv.height = H; c.fillStyle = "#16121f"; c.fillRect(0, 0, W, H); }
  });
  const ready = UI.slots.filter(Boolean).length >= 2;
  $("#fuse").disabled = !ready; $("#fuse-var").disabled = !ready;
  $("#fuse-var-o").textContent = `Variation ${UI.variation + 1}`;
  const t = UI.slots.filter(Boolean);
  if (t.length >= 2) {
    const known = findRecipes(t[0].g.tags, t[1].g.tags).filter((r) => Store.codex.recipes[r.id]);
    $("#fuse-hint").textContent = `Elements: ${t.map((x) => x.g.tags.join(", ") || "none").join("  +  ")}` + (known.length ? `. Known recipe here: ${known.map((r) => r.name).join(", ")}.` : "");
  } else $("#fuse-hint").textContent = "Pick two or three ingredients. Their elements, palettes, shapes and motion all react with each other.";
}
let pickSlot = 0, pickTab = "builtin";
$$(".slot").forEach((el, i) => {
  $(".pick", el).onclick = () => openPicker(i);
  $("canvas", el).onclick = () => openPicker(i);
  $(".clear", el).onclick = () => { UI.slots[i] = null; UI.variation = 0; renderSlots(); };
});
function openPicker(i) { pickSlot = i; $("#picker").hidden = false; $("#pick-slot").textContent = ["first", "second", "third"][i]; renderPicker(); $("#pick-q").focus(); }
$("#pick-close").onclick = () => ($("#picker").hidden = true);
$("#pick-q").oninput = () => renderPicker();
$$(".pick-tabs button").forEach((b) => (b.onclick = () => { pickTab = b.dataset.pt; $$(".pick-tabs button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); renderPicker(); }));
function choose(ing) { UI.slots[pickSlot] = ing; UI.variation = 0; $("#picker").hidden = true; renderSlots(); }
function renderPicker() {
  const list = $("#pick-list"), q = $("#pick-q").value.trim().toLowerCase();
  list.innerHTML = "";
  const row = (name, sub, pal, fn) => list.append(h("button", { type: "button", class: "pick-row", onclick: fn }, swatch(pal), h("span", { class: "pr-t" }, h("b", { text: name }), h("small", { text: sub }))));
  if (pickTab === "builtin") {
    for (const e of VFX.Rn) { const m = e.meta; if (q && !m.name.toLowerCase().includes(q)) continue; row(m.name, (BUILTIN_ESS[m.id]?.tags || []).join(", "), m.palette, () => choose(ingFromBuiltin(m.id))); }
  } else if (pickTab === "library") {
    const items = Store.items.filter((x) => !q || x.name.toLowerCase().includes(q));
    if (!items.length) list.append(h("p", { class: "note", text: Store.items.length ? "Nothing matches." : "Your library is empty. Save a creation and it shows up here as an ingredient." }));
    for (const it of items) row(it.name, `${rarityOf(it.genome).name} · ${it.genome.tags.join(", ")}`, it.genome.palette, () => choose(ingFromGenome(clone(it.genome))));
  } else if (pickTab === "current") {
    if (UI.cur) row(UI.cur.name, `On the stage now · ${UI.cur.tags.join(", ")}`, UI.cur.palette, () => choose(ingFromGenome(clone(UI.cur))));
  } else {
    const f = h("form", { class: "row", onsubmit: (e) => { e.preventDefault(); const v = $("#pick-seed").value; if (!normSeed(v)) return; choose(ingFromGenome(generate(v))); } },
      h("input", { id: "pick-seed", class: "txt", placeholder: "Any word or seed code", maxlength: "40", "aria-label": "Seed" }), h("button", { type: "submit", class: "primary", text: "Use seed" }),
      h("button", { type: "button", text: "Random", onclick: () => choose(ingFromGenome(generate(randomSeed()))) }));
    list.append(f);
  }
}
async function fuse() {
  const ings = UI.slots.filter(Boolean);
  if (ings.length < 2) return;
  try {
    const res = combine(ings, UI.variation);
    Store.codex.stats.fusions++;
    setCurrent(res.g, { rep: res.rep, title: `${ings.map(ingName).join(" + ")}` });
    if (window.matchMedia("(max-width: 980px)").matches) $("#cr-canvas").scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (e) { console.error(e); status("Fusion failed: " + e.message, "err"); }
}
$("#fuse").onclick = () => fuse();
$("#fuse-var").onclick = () => { UI.variation++; renderSlots(); fuse(); };
$("#fuse-swap").onclick = () => { if (UI.cur) { UI.slots[0] = ingFromGenome(clone(UI.cur)); UI.variation = 0; renderSlots(); toast("The stage creation is now the first ingredient"); } };

/* ============================ CREATE (editor) ============================ */
function control(p, obj, onChange) {
  const id = "ed-" + Math.random().toString(36).slice(2, 8);
  const v = obj[p.k];
  const wrap = h("div", { class: "ctl" });
  if (p.t === "n") {
    const out = h("output", { for: id, text: fmt(v, p.step) });
    const inp = h("input", { type: "range", id, min: p.min, max: p.max, step: p.step, value: v });
    inp.oninput = () => { obj[p.k] = Number(inp.value); out.textContent = fmt(obj[p.k], p.step); onChange(p); };
    wrap.append(h("label", { for: id }, p.label, " ", out), inp);
  } else if (p.t === "s") {
    const sel = h("select", { id }, p.opts.map((o) => h("option", { value: o, selected: o === v, text: p.k === "fx" ? BUILTIN_NAMES[o] : o })));
    sel.onchange = () => { obj[p.k] = sel.value; onChange(p); };
    wrap.append(h("label", { for: id, text: p.label }), sel);
  } else {
    const cb = h("input", { type: "checkbox", id, checked: !!v });
    cb.onchange = () => { obj[p.k] = cb.checked; onChange(p); };
    wrap.append(h("label", { class: "tog", for: id }, cb, " ", p.label));
  }
  return wrap;
}
const fmt = (v, step) => (step >= 1 ? String(Math.round(v)) : Number(v).toFixed(step >= 0.1 ? 1 : 2));
function grouped(params, obj, onChange, openFirst) {
  const groups = new Map();
  for (const p of params) { if (!groups.has(p.grp)) groups.set(p.grp, []); groups.get(p.grp).push(p); }
  const frag = document.createDocumentFragment();
  let i = 0;
  for (const [g, ps] of groups) {
    const d = h("details", { class: "grp", open: openFirst && i++ < 2 }, h("summary", { text: g }));
    const box = h("div", { class: "ctls" });
    for (const p of ps) box.append(control(p, obj, onChange));
    d.append(box); frag.append(d);
  }
  return frag;
}
function renderEditor() {
  const g = UI.cur; if (!g) return;
  const gp = $("#ed-genome"); gp.innerHTML = "";
  const gBox = h("div", { class: "ctls" });
  for (const p of GENOME_P.filter((p) => p.grp === "Creation")) gBox.append(control(p, g, () => edited(true)));
  gp.append(gBox);
  const pp = $("#ed-post"); pp.innerHTML = "";
  const postBox = h("div", { class: "ctls" });
  for (const p of GENOME_P.filter((p) => p.grp === "Post")) postBox.append(control(p, g, (q) => edited(q.rs)));
  pp.append(postBox);
  renderPalette(); renderTraitsEd(); renderLayers(); renderInspector();
}
function renderPalette() {
  const g = UI.cur, el = $("#ed-pal"); el.innerHTML = "";
  for (const which of ["palette", "accent"]) {
    const row = h("div", { class: "pal-row" }, h("span", { class: "pal-l", text: which === "palette" ? "Main" : "Accent" }));
    g[which].forEach((c, i) => { const inp = h("input", { type: "color", value: c, "aria-label": `${which} colour ${i + 1}` }); inp.oninput = () => { g[which][i] = inp.value; edited(); restartSoon(); }; row.append(inp); });
    el.append(row);
  }
  const hue = { v: Math.round(hexOklch(g.palette[Math.floor(g.palette.length / 2)])[2]) }, chroma = { v: 0.15 }, steps = { v: g.palette.length }, style = { v: "natural" };
  const gen = h("div", { class: "ctls" },
    control(N_("v", "Hue", 0, 360, 1, hue.v), hue, () => {}),
    control(N_("v", "Saturation", 0.02, 0.26, 0.01, 0.15), chroma, () => {}),
    control(N_("v", "Steps", 4, 8, 1, steps.v), steps, () => {}),
    control(S_("v", "Style", Object.keys(PAL_STYLES), "natural"), style, () => {}));
  el.append(gen, h("div", { class: "row" },
    h("button", { type: "button", class: "primary", text: "Generate ramps", onclick: () => { const r = new Rng(hashStr("pal:" + hue.v + ":" + style.v + ":" + Date.now())); const p = makePalette(r, hue.v, chroma.v, Math.round(steps.v), style.v); g.palette = p.main; g.accent = p.accent; g.palStyle = style.v; edited(true); renderPalette(); } }),
    h("button", { type: "button", text: "Swap main and accent", onclick: () => { [g.palette, g.accent] = [g.accent, g.palette]; edited(true); renderPalette(); } }),
    h("button", { type: "button", text: "Reverse main", onclick: () => { g.palette = g.palette.slice().reverse(); edited(true); renderPalette(); } })));
}
const FLAG_UNDO = { prismatic: (g) => (g.hueCycle = 0), heartbeat: (g) => (g.heartbeat = false), chromatic: (g) => (g.chroma = 0), afterimage: (g) => (g.feedback = 0), twin: (g) => (g.twin = 0), gravity: (g) => (g.warp = "none"), glitch: (g) => (g.chroma = 0) };
function renderTraitsEd() {
  const g = UI.cur, el = $("#ed-traits"); el.innerHTML = "";
  const found = ANOMS.filter((a) => Store.codex.anoms[a.id]);
  el.append(h("p", { class: "note", text: `${found.length} of ${ANOMS.length} rare traits found. Find more by rolling seeds, fusing, mutating and evolving; found traits can be added to anything here.` }));
  const box = h("div", { class: "trait-grid" });
  for (const a of ANOMS) {
    const known = !!Store.codex.anoms[a.id], on = g.traits.includes(a.id);
    const b = h("button", { type: "button", class: "trait-btn", "aria-pressed": String(on), disabled: !known, style: `--rc:${RARITY[Math.min(5, a.tier)].col}`, title: known ? a.desc : `Not found yet (${TIER_NAME[a.tier]})` },
      h("b", { text: known ? a.name : "???" }), h("small", { text: known ? a.desc : TIER_NAME[a.tier] + " trait, still hidden" }));
    b.onclick = () => {
      if (on) { g.traits = g.traits.filter((t) => t !== a.id); FLAG_UNDO[a.id]?.(g); }
      else { g.traits.push(a.id); a.apply(g, new Rng(hashStr(a.id + g.name + Date.now()))); g.layers = g.layers.map(cleanLayer).filter(Boolean); }
      Object.assign(g, cleanGenome(g));
      edited(true); renderTraitsEd(); renderLayers(); renderInspector();
    };
    box.append(b);
  }
  el.append(box);
}
function layerLabel(l) {
  if (l.name) return l.name;
  if (l.type === "form") return cap(l.shape);
  if (l.type === "strands") return cap(l.style);
  if (l.type === "aura") return cap(l.style);
  if (l.type === "echo") return BUILTIN_NAMES[l.fx];
  return cap(l.sprite) + " particles";
}
function renderLayers() {
  const g = UI.cur, el = $("#ed-layers"); el.innerHTML = "";
  if (UI.sel >= g.layers.length) UI.sel = g.layers.length - 1;
  g.layers.forEach((l, i) => {
    const row = h("div", { class: "layer" + (i === UI.sel ? " on" : "") + (l.on ? "" : " off") });
    const vis = h("input", { type: "checkbox", checked: l.on, "aria-label": `Show ${layerLabel(l)}` });
    vis.onchange = () => { l.on = vis.checked; row.classList.toggle("off", !l.on); edited(true); };
    const sel = h("button", { type: "button", class: "ly-name", "aria-pressed": String(i === UI.sel) }, h("b", { text: layerLabel(l) }), h("small", { text: `${TYPE_LABEL[l.type]} · ${l.z === "back" ? "behind" : "in front"}` }));
    sel.onclick = () => { UI.sel = i; renderLayers(); renderInspector(); };
    const mv = (d) => { const j = i + d; if (j < 0 || j >= g.layers.length) return; [g.layers[i], g.layers[j]] = [g.layers[j], g.layers[i]]; UI.sel = j; edited(true); renderLayers(); renderInspector(); };
    row.append(vis, sel,
      h("button", { type: "button", class: "ic", title: "Move up", "aria-label": "Move layer up", text: "↑", onclick: () => mv(-1) }),
      h("button", { type: "button", class: "ic", title: "Move down", "aria-label": "Move layer down", text: "↓", onclick: () => mv(1) }),
      h("button", { type: "button", class: "ic", title: "Duplicate", "aria-label": "Duplicate layer", text: "⧉", onclick: () => { if (g.layers.length >= 10) return toast("Ten layers is the limit"); const c = clone(l); c.name = layerLabel(l) + " copy"; g.layers.splice(i + 1, 0, c); UI.sel = i + 1; edited(true); renderLayers(); renderInspector(); } }),
      h("button", { type: "button", class: "ic", title: "Delete", "aria-label": "Delete layer", text: "✕", onclick: () => { if (g.layers.length <= 1) return toast("A creation needs at least one layer"); g.layers.splice(i, 1); edited(true); renderLayers(); renderInspector(); } }));
    el.append(row);
  });
}
function renderInspector() {
  const g = UI.cur, el = $("#ed-inspector"); el.innerHTML = "";
  const l = g.layers[UI.sel]; if (!l) return;
  const name = h("input", { class: "txt", value: layerLabel(l), maxlength: "40", "aria-label": "Layer name" });
  name.oninput = () => { l.name = name.value.slice(0, 40); const b = $$(".layer .ly-name b")[UI.sel]; if (b) b.textContent = layerLabel(l); };
  const reroll = h("button", { type: "button", text: "Re-roll this layer", onclick: () => {
    const A = ARCHS[g.arch] || ARCHS.arcane, r = new Rng(hashStr("rr" + Date.now())), x = { kind: g.kind, sprites: A.sprites, arch: g.arch };
    const ids = TPL_IDS.filter((id) => { try { return TPL[id](new Rng(1), x).type === l.type; } catch { return false; } });
    const nl = TPL[r.pick(ids)](r, x); nl.z = l.z; nl.pal = l.pal; g.layers[UI.sel] = nl; edited(true); renderLayers(); renderInspector();
  } });
  el.append(h("div", { class: "insp-head" }, h("h4", { text: `${TYPE_LABEL[l.type]} layer` }), name, reroll));
  el.append(grouped([...TYPE_P[l.type], ...COMMON_P], l, (p) => { edited(p.rs); if (p.k === "z" || p.k === "fx" || p.k === "shape" || p.k === "style" || p.k === "sprite") { const b = $$(".layer small")[UI.sel]; if (b) b.textContent = `${TYPE_LABEL[l.type]} · ${l.z === "back" ? "behind" : "in front"}`; const nb = $$(".layer .ly-name b")[UI.sel]; if (nb) nb.textContent = layerLabel(l); } if (["fx", "eseed", "esize", "ecount", "recolor"].includes(p.k) || p.k === "pal" || p.k === "hue") restartSoon(); }, true));
}
$("#ed-add").onchange = (e) => {
  const v = e.target.value; e.target.value = "";
  if (!v || !UI.cur) return;
  const g = UI.cur;
  if (g.layers.length >= 10) return toast("Ten layers is the limit");
  let l;
  if (v.startsWith("echo:")) l = newLayer("echo", { fx: v.slice(5), recolor: true, name: BUILTIN_NAMES[v.slice(5)] });
  else l = newLayer(v, v === "form" ? { name: "Shape" } : v === "emitter" ? { name: "Particles" } : v === "strands" ? { name: "Strands" } : { name: "Atmosphere" });
  g.layers.push(l); UI.sel = g.layers.length - 1; edited(true); renderLayers(); renderInspector();
};
$("#ed-surprise").onclick = () => {
  const g = UI.cur; if (!g) return;
  if (g.layers.length >= 10) return toast("Ten layers is the limit");
  const arch = $("#ed-arch").value || g.arch, A = ARCHS[arch], r = new Rng(hashStr("sp" + Date.now())), x = { kind: g.kind, sprites: A.sprites, arch };
  const id = r.weighted([...A.core, ...A.body, ...A.extra]);
  const l = TPL[id](r, x); A.tweak?.(l, r);
  g.layers.push(l); UI.sel = g.layers.length - 1; edited(true); renderLayers(); renderInspector();
  toast(`Added ${l.name.toLowerCase()} (${A.label.toLowerCase()})`);
};
$("#ed-blank").onclick = () => {
  const arch = $("#ed-arch").value || "arcane", A = ARCHS[arch], r = new Rng(hashStr("blank" + Date.now()));
  const pal = makePalette(r, r.range(A.hue[0][0], A.hue[0][1]), 0.15, 6, "natural");
  const g = cleanGenome({ name: "New creation", arch, kind: "loop", palette: pal.main, accent: pal.accent, layers: [newLayer("form", { name: "Shape", shape: "orb", radius: 10, shade: "bevel", glow: 0.8 })], edited: true });
  g.tags = deriveTags(g);
  setCurrent(g, { discover: false });
  toast("A blank canvas with one shape. Add layers and shape it.");
};
$("#ed-arch").append(...ARCH_IDS.map((k) => h("option", { value: k, text: ARCHS[k].label })));
$("#ed-add").append(h("optgroup", { label: "Built-in effect, transformed" }, VFX.Rn.map((e) => h("option", { value: "echo:" + e.meta.id, text: e.meta.name }))));

/* ============================ SEEDS ============================ */
const seedStages = [];
function summon(seed) {
  const g = generate(seed);
  Store.codex.stats.rolls++;
  setCurrent(g, { rep: null });
  return g;
}
$("#seed-form").onsubmit = (e) => { e.preventDefault(); const v = $("#seed-in").value; if (!normSeed(v)) { $("#seed-in").focus(); return; } summon(v); addHistory(normSeed(v)); };
$("#seed-roll").onclick = () => { const s = randomSeed(); $("#seed-in").value = s; summon(s); addHistory(s); };
$("#seed-roll6").onclick = () => rollSix();
function rollSix() {
  const grid = $("#seed-grid");
  for (const s of seedStages) untrack(s);
  seedStages.length = 0; grid.innerHTML = "";
  for (let i = 0; i < 6; i++) {
    const seed = randomSeed(), g = generate(seed);
    Store.codex.stats.rolls++;
    for (const t of g.traits) if (!Store.codex.anoms[t]) { Store.codex.anoms[t] = Date.now(); toast(`Rare trait found: ${anom(t).name}`, "big"); }
    const cv = h("canvas", { "aria-hidden": "true" });
    const card = h("button", { type: "button", class: "seed-card", style: `--rc:${rarityOf(g).col}`, onclick: () => { $("#seed-in").value = seed; setCurrent(clone(g), { discover: true }); addHistory(seed); } },
      cv, h("span", { class: "sc-meta" }, h("b", { text: g.name }), h("span", { class: "sc-sub" }, rarChip(g), " ", ARCHS[g.arch].label, " · ", h("code", { text: seed }))));
    grid.append(card);
    seedStages.push(track(mini(cv, g)));
  }
  const ri = Math.max(...seedStages.map((s) => RARITY.indexOf(rarityOf(s.g))));
  if (ri > Store.codex.stats.best) Store.codex.stats.best = ri;
  Store.saveCodex();
}
const seedHist = [];
function addHistory(s) {
  if (seedHist[0] === s) return;
  seedHist.unshift(s); seedHist.length = Math.min(seedHist.length, 8);
  const el = $("#seed-hist"); el.innerHTML = "";
  for (const x of seedHist) el.append(h("button", { type: "button", class: "chipbtn", text: x, onclick: () => { $("#seed-in").value = x; summon(x); } }));
}
$("#seed-odds").append(...RARITY.map((r, i) => h("tr", {}, h("td", {}, h("span", { class: "rar", style: `--rc:${r.col}`, text: r.name })), h("td", { class: "num", text: ["about 2 in 5", "about 2 in 5", "about 1 in 7", "about 1 in 23", "about 1 in 180", "about 1 in 1,000"][i] }))));

/* ============================ CODEX ============================ */
function renderCodex() {
  const cx = Store.codex;
  const found = RECIPES.filter((r) => cx.recipes[r.id]).length, af = ANOMS.filter((a) => cx.anoms[a.id]).length;
  $("#cx-stats").textContent = `${found} of ${RECIPES.length} discoveries · ${af} of ${ANOMS.length} rare traits · ${cx.stats.rolls} seeds rolled · ${cx.stats.fusions} fusions · ${cx.stats.evolutions} evolutions · best find: ${RARITY[cx.stats.best]?.name ?? "Common"}`;
  const rl = $("#cx-recipes"); rl.innerHTML = "";
  for (const r of RECIPES) {
    const got = cx.recipes[r.id];
    rl.append(h("div", { class: "cx-card" + (got ? " got" : "") },
      h("b", { text: got ? r.name : "???" }),
      h("span", { text: r.hint }),
      got ? h("small", { text: `${r.need.join(" + ")}${got.from?.length ? " · first made from " + got.from.join(" + ") : ""}` }) : h("small", { text: `Needs one ingredient with ${r.need[0][0]}… and one with ${r.need[1][0]}…` })));
  }
  const al = $("#cx-anoms"); al.innerHTML = "";
  for (const a of ANOMS) {
    const got = cx.anoms[a.id];
    al.append(h("div", { class: "cx-card" + (got ? " got" : ""), style: `--rc:${RARITY[Math.min(5, a.tier)].col}` }, h("b", { text: got ? a.name : "???" }), h("span", { text: got ? a.desc : "Still hidden." }), h("small", { text: TIER_NAME[a.tier] + " trait" })));
  }
}

/* ============================ LIBRARY ============================ */
function renderLibrary() {
  const q = $("#lib-q").value.trim().toLowerCase(), folder = $("#lib-folder").value, sort = $("#lib-sort").value;
  const folders = [...new Set(Store.items.map((x) => x.folder).filter(Boolean))].sort();
  const fsel = $("#lib-folder"), keep = fsel.value;
  fsel.innerHTML = ""; fsel.append(h("option", { value: "", text: "All folders" }), h("option", { value: "★", text: "Favourites" }), ...folders.map((f) => h("option", { value: f, text: f })));
  fsel.value = [...fsel.options].some((o) => o.value === keep) ? keep : "";
  $("#lib-folders").innerHTML = ""; $("#lib-folders").append(...folders.map((f) => h("option", { value: f })));
  let items = Store.items.filter((x) => (!q || x.name.toLowerCase().includes(q) || x.genome.tags.some((t) => t.includes(q))) && (!folder || (folder === "★" ? x.fav : x.folder === folder)));
  items.sort(sort === "name" ? (a, b) => a.name.localeCompare(b.name) : sort === "rarity" ? (a, b) => rarityScore(b.genome) - rarityScore(a.genome) : (a, b) => b.updated - a.updated);
  const grid = $("#lib-grid"); grid.innerHTML = "";
  $("#lib-count").textContent = `${Store.items.length} saved${Store.mode === "db" ? "" : Store.mode === "local" ? " in this browser" : " for this visit only"}`;
  if (!items.length) { grid.append(h("p", { class: "note", text: Store.items.length ? "Nothing matches." : "Nothing saved yet. Press Save under the stage to keep a creation here." })); return; }
  for (const it of items) {
    const cv = h("canvas", { "aria-hidden": "true" });
    const nameIn = h("input", { class: "txt", value: it.name, maxlength: "48", "aria-label": "Name" });
    nameIn.onchange = () => { it.name = nameIn.value.trim().slice(0, 48) || it.name; it.genome.name = it.name; Store.save(it); };
    const folderIn = h("input", { class: "txt", value: it.folder, list: "lib-folders", maxlength: "24", placeholder: "Folder", "aria-label": "Folder" });
    folderIn.onchange = () => { it.folder = folderIn.value.trim().slice(0, 24); Store.save(it); renderLibrary(); };
    const fav = h("button", { type: "button", class: "ic", "aria-pressed": String(it.fav), "aria-label": "Favourite", text: it.fav ? "★" : "☆" });
    fav.onclick = () => { it.fav = !it.fav; Store.save(it); renderLibrary(); };
    const del = h("button", { type: "button", text: "Delete" });
    del.onclick = () => { if (del.dataset.armed) { Store.remove(it.id); if (UI.libId === it.id) UI.libId = null; renderLibrary(); return; } del.dataset.armed = "1"; del.textContent = "Tap again to delete"; setTimeout(() => { delete del.dataset.armed; del.textContent = "Delete"; }, 2500); };
    const card = h("div", { class: "lib-card", style: `--rc:${rarityOf(it.genome).col}` },
      h("button", { type: "button", class: "lib-open", "aria-label": `Open ${it.name}`, onclick: () => { setCurrent(clone(it.genome), { libId: it.id, discover: false }); toast(`Opened ${it.name}`); $("#cr-canvas").scrollIntoView({ behavior: "smooth", block: "center" }); } }, cv),
      h("div", { class: "lib-meta" }, h("div", { class: "row tight" }, nameIn, fav), h("div", { class: "row tight" }, rarChip(it.genome), h("small", { text: ARCHS[it.genome.arch]?.label ?? "" }), folderIn)),
      h("div", { class: "row tight" },
        h("button", { type: "button", text: "Duplicate", onclick: () => { const c = { ...it, id: newId(), name: it.name + " copy", created: Date.now(), genome: clone(it.genome) }; c.genome.name = c.name; Store.save(c); renderLibrary(); toast("Duplicated"); } }),
        h("button", { type: "button", text: "Fuse", onclick: () => { UI.slots[UI.slots[0] ? (UI.slots[1] ? 2 : 1) : 0] = ingFromGenome(clone(it.genome)); UI.variation = 0; showTab("combine"); renderSlots(); } }),
        h("button", { type: "button", text: "Copy code", onclick: async (e) => copyText(await encodeCode(it.genome), e.currentTarget) }),
        del));
    grid.append(card);
    requestAnimationFrame(() => thumb(cv, it.genome));
  }
}
$("#lib-q").oninput = renderLibrary; $("#lib-folder").onchange = renderLibrary; $("#lib-sort").onchange = renderLibrary;
$("#imp-go").onclick = () => importText($("#imp-text").value);
$("#imp-file").onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { importText(await f.text()); } catch (err) { $("#imp-err").textContent = "Couldn't read that file."; } e.target.value = ""; };
async function importText(txt) {
  const t = String(txt || "").trim(), err = $("#imp-err"); err.textContent = "";
  if (!t) { err.textContent = "Paste a share code, a seed or creation data first."; return; }
  try {
    let gs = [];
    if (looksLikeCode(t)) gs = [await decodeCode(t)];
    else if (t.startsWith("{") || t.startsWith("[")) {
      const d = JSON.parse(t), list = Array.isArray(d) ? d : d.creations ? d.creations : [d];
      gs = list.map((x) => { const raw = x.genome || x; raw.layers = (raw.layers || []).map((l) => newLayer(l.type, l)); return cleanGenome(raw); });
    } else { const g = generate(t); setCurrent(g); toast(`Grew seed ${g.seed}`); return; }
    if (!gs.length) throw new Error("Nothing to import.");
    if (gs.length === 1) { setCurrent(gs[0], { discover: true }); toast(`Imported ${gs[0].name}. Save to keep it.`); }
    else { for (const g of gs.slice(0, 200)) await Store.save({ id: newId(), name: g.name, folder: "Imported", fav: false, created: Date.now(), genome: g }); renderLibrary(); toast(`Imported ${Math.min(200, gs.length)} creations into the Imported folder`); }
    $("#imp-text").value = "";
  } catch (e) { err.textContent = e.message && !/JSON/.test(e.message) ? e.message : "That couldn't be read. Paste a code starting with VFX1., a seed, or exported JSON."; }
}
$("#lib-export").onclick = async (e) => {
  const data = JSON.stringify({ format: "voidfx-crucible", version: 1, creations: Store.items.map(toDoc) }, null, 1);
  if (await saveFile("voidfx-crucible-library.json", data)) toast("Library saved as a file");
  else copyText(data, e.currentTarget);
};
let downloads = null;
async function saveFile(name, text) {
  try { downloads = downloads || (window.claude?.use ? await window.claude.use("downloads") : null); } catch { downloads = null; }
  if (!downloads) return false;
  try { await downloads.save({ filename: name, data: new Blob([text], { type: "application/json" }) }); return true; } catch { return false; }
}

/* ============================ SHARE ============================ */
$("#cr-share").onclick = async () => {
  const g = UI.cur, m = $("#share-modal");
  $("#share-name").textContent = g.name;
  const seedOk = g.seed && !g.edited;
  $("#share-seed-row").hidden = !seedOk;
  $("#share-seed").textContent = g.seed;
  $("#share-edited").hidden = seedOk || !g.seed;
  $("#share-code").value = "Packing…";
  m.hidden = false; $("#share-copy").focus();
  $("#share-code").value = await encodeCode(g);
  $("#share-json-text").textContent = JSON.stringify(minimal(g), null, 1);
};
$("#share-close").onclick = () => ($("#share-modal").hidden = true);
$("#share-modal").onclick = (e) => { if (e.target.id === "share-modal") e.target.hidden = true; };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("#share-modal").hidden = true; $("#picker").hidden = true; } });
$("#share-copy").onclick = (e) => copyText($("#share-code").value, e.currentTarget);
$("#share-seed-copy").onclick = (e) => copyText(UI.cur.seed, e.currentTarget);
$("#share-json").onclick = (e) => copyText(JSON.stringify(minimal(UI.cur), null, 1), e.currentTarget);
$("#share-dl").onclick = async (e) => {
  const name = (UI.cur.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "creation") + ".json";
  if (await saveFile(name, JSON.stringify({ format: "voidfx-crucible", version: 1, creations: [{ name: UI.cur.name, genome: minimal(UI.cur) }] }, null, 1))) toast("Saved " + name);
  else { copyText(JSON.stringify(minimal(UI.cur), null, 1), e.currentTarget); toast("Downloads aren't available here, so the data was copied instead"); }
};

/* ============================ modes, loop, start ============================ */
function showMode(m) {
  const cr = m === "crucible";
  $("#lab-view").hidden = cr; $("#crucible-view").hidden = !cr;
  for (const b of $$("[data-mode]")) b.setAttribute("aria-pressed", String(b.dataset.mode === m));
  UI.visible = cr;
  try { history.replaceState(null, "", cr ? "#crucible" : "#lab"); } catch {}
  if (cr) { renderSlots(); if (UI.tab === "library") renderLibrary(); }
}
for (const b of $$("[data-mode]")) b.onclick = () => showMode(b.dataset.mode);
window.addEventListener("hashchange", () => showMode(location.hash === "#crucible" ? "crucible" : "lab"));
$("#to-crucible")?.addEventListener("click", () => {
  const e = VFX.current, o = VFX.opts || {};
  const ing = ingFromBuiltin(e.meta.id);
  if (o.palette) { ing.g.palette = o.palette.slice(); ing.g.layers[0].recolor = true; }
  if (o.seed && o.seed !== 1) ing.g.layers[0].eseed = o.seed;
  const i = UI.slots[0] ? (UI.slots[1] ? 2 : 1) : 0;
  UI.slots[i] = ing; UI.variation = 0;
  showMode("crucible"); showTab("combine"); renderSlots();
  toast(`${e.meta.name} is ingredient ${i + 1}. Pick another and press Fuse.`);
  $("#crucible-view").scrollIntoView({ behavior: "smooth", block: "start" });
});

// floating preview so the stage stays in view while editing on a phone
const pip = $("#cr-pip"), pipCtx = pip.getContext("2d");
pip.width = W; pip.height = H;
let stageSeen = true;
new IntersectionObserver((es) => { stageSeen = es[0].isIntersecting; }).observe($("#cr-canvas"));
pip.onclick = () => $("#cr-canvas").scrollIntoView({ behavior: "smooth", block: "center" });

let last = performance.now(), miniAcc = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (UI.visible) {
    stage.tick(dt);
    const showPip = !stageSeen && UI.tab === "create";
    pip.hidden = !showPip;
    if (showPip) pipCtx.drawImage(stage.canvas, 0, 0);
    miniAcc += dt;
    if (miniAcc >= 1 / 20) { for (const s of minis) if (s.vis && s.canvas.isConnected) s.tick(miniAcc); miniAcc = 0; }
  } else pip.hidden = true;
  requestAnimationFrame(loop);
}

Store.loadLocal();
Store.listeners.add(() => { if (UI.tab === "library" && UI.visible) renderLibrary(); if (UI.tab === "codex" && UI.visible) renderCodex(); });
UI.slots[0] = ingFromBuiltin("warp-gate");
UI.slots[1] = ingFromBuiltin("phoenix-rise");
setCurrent(generate("VELVET"), { discover: false });
renderSlots();
showTab("combine");
showMode(location.hash === "#crucible" ? "crucible" : "lab");
requestAnimationFrame(loop);
Store.init();
window.__crucible = { cleanGenome, generate, combine, evolve, mutate, forge, Stage, ingFromBuiltin, ingFromGenome, encodeCode, decodeCode, rarityOf, rarityScore, ANOMS, RECIPES, UI, Store, setCurrent };
