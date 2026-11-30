/* ============================================================
   Share codes, saving and the codex.
   Saved data lives in this viewer's private db space when the
   page has it, and in this browser otherwise.
   ============================================================ */
const b64u = {
  enc(bytes) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  dec(str) { const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4)); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; },
};
function minimal(g) {
  const out = clone(g);
  out.layers = out.layers.map((l) => { const d = newLayer(l.type), o = { type: l.type }; for (const k in l) if (k !== "type" && JSON.stringify(l[k]) !== JSON.stringify(d[k])) o[k] = l[k]; return o; });
  for (const p of GENOME_P) if (out[p.k] === p.def) delete out[p.k];
  for (const k of ["edited", "recipe", "parents", "gen"]) if (!out[k] || (Array.isArray(out[k]) && !out[k].length)) delete out[k];
  return out;
}
async function pipe(bytes, stream) { const s = new Blob([bytes]).stream().pipeThrough(stream); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function encodeCode(g) {
  const json = new TextEncoder().encode(JSON.stringify(minimal(g)));
  if (typeof CompressionStream === "function") { try { return "VFX1." + b64u.enc(await pipe(json, new CompressionStream("deflate-raw"))); } catch {} }
  return "VFX0." + b64u.enc(json);
}
async function decodeCode(code) {
  const m = String(code).trim().match(/^VFX([01])\.([A-Za-z0-9_-]+)$/);
  if (!m) throw new Error("That isn't a share code. Codes start with VFX1.");
  let bytes = b64u.dec(m[2]);
  if (m[1] === "1") { if (typeof DecompressionStream !== "function") throw new Error("This browser can't unpack compressed codes."); bytes = await pipe(bytes, new DecompressionStream("deflate-raw")); }
  const raw = JSON.parse(new TextDecoder().decode(bytes));
  raw.layers = (raw.layers || []).map((l) => newLayer(l.type, l));
  return cleanGenome(raw);
}
const looksLikeCode = (s) => /^VFX[01]\./.test(String(s).trim());

/* ---------- persistence ---------- */
const LS_KEY = "voidfx-crucible-v1";
const Store = {
  db: null, uid: null, mode: "memory", items: [], codex: { recipes: {}, anoms: {}, stats: { rolls: 0, fusions: 0, evolutions: 0, mutations: 0, best: 0 } }, listeners: new Set(), _codexTimer: 0,
  emit() { for (const f of this.listeners) try { f(); } catch (e) { console.error(e); } },
  async init() {
    this.emit();
    try {
      for (let i = 0; i < 24 && !window.claude?.use; i++) await new Promise((res) => setTimeout(res, 250));
      if (!window.claude?.use) return;
      const timeout = new Promise((res) => setTimeout(() => res(null), 10000));
      const [db, user] = await Promise.all([Promise.race([window.claude.use("db"), timeout]), Promise.race([window.claude.use("user"), timeout])]);
      if (!db || !user) return;
      const uid = await user.id();
      if (!uid) return;
      this.db = db; this.uid = uid;
      const base = db.doc("data/users/" + uid + "/crucible");
      const [state, list] = await Promise.race([Promise.all([base.get(), base.collection("creations").get()]), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 10000))]);
      const remote = list.docs.map((d) => d.data()).filter((d) => d && d.id && d.genome);
      const remoteCodex = state.exists ? state.data() : null;
      // bring anything saved only in this browser along
      const known = new Set(remote.map((d) => d.id));
      const localOnly = this.items.filter((i) => !known.has(i.id));
      this.items = [...remote.map(fromDoc).filter(Boolean), ...localOnly];
      if (remoteCodex) this.codex = mergeCodex(remoteCodex, this.codex);
      this.mode = "db";
      this.emit();
      for (const it of localOnly) await this.writeItem(it);
      this.saveCodex(true);
    } catch (e) { console.warn("Crucible storage stays in this browser:", e?.message || e); }
  },
  loadLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) { const d = JSON.parse(raw); this.items = (d.items || []).map(fromDoc).filter(Boolean); if (d.codex) this.codex = mergeCodex(d.codex, this.codex); }
      this.mode = "local";
    } catch { this.mode = "memory"; }
  },
  saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify({ items: this.items.map(toDoc), codex: this.codex })); } catch {} },
  async writeItem(it) {
    this.saveLocal();
    if (!this.db) return;
    try { await this.db.doc("data/users/" + this.uid + "/crucible").collection("creations").doc(it.id).set(toDoc(it)); }
    catch (e) { if (e?.code === "quota_exceeded") toast("Storage is full. Delete a few creations to save more."); else console.warn(e); }
  },
  async save(it) { it.updated = Date.now(); const i = this.items.findIndex((x) => x.id === it.id); if (i >= 0) this.items[i] = it; else this.items.unshift(it); this.emit(); await this.writeItem(it); },
  async remove(id) {
    this.items = this.items.filter((x) => x.id !== id); this.emit(); this.saveLocal();
    if (this.db) try { await this.db.doc("data/users/" + this.uid + "/crucible").collection("creations").doc(id).delete(); } catch (e) { console.warn(e); }
  },
  saveCodex(now) {
    this.saveLocal();
    clearTimeout(this._codexTimer);
    const go = async () => { if (!this.db) return; try { await this.db.doc("data/users/" + this.uid + "/crucible").set(clone(this.codex)); } catch (e) { console.warn(e); } };
    if (now) go(); else this._codexTimer = setTimeout(go, 1500);
  },
};
function toDoc(it) { return { id: it.id, name: it.name, folder: it.folder || "", fav: !!it.fav, created: it.created, updated: it.updated, genome: minimal(it.genome) }; }
function fromDoc(d) {
  try {
    const raw = clone(d.genome); raw.layers = (raw.layers || []).map((l) => newLayer(l.type, l));
    const g = cleanGenome(raw);
    return { id: String(d.id).slice(0, 40), name: String(d.name || g.name).slice(0, 48), folder: String(d.folder || "").slice(0, 24), fav: !!d.fav, created: Number(d.created) || Date.now(), updated: Number(d.updated) || Date.now(), genome: g };
  } catch { return null; }
}
function mergeCodex(a, b) {
  const out = { recipes: { ...(b.recipes || {}), ...(a.recipes || {}) }, anoms: { ...(b.anoms || {}), ...(a.anoms || {}) }, stats: {} };
  for (const k of ["rolls", "fusions", "evolutions", "mutations", "best"]) out.stats[k] = Math.max(Number(a.stats?.[k]) || 0, Number(b.stats?.[k]) || 0);
  for (const k in out.recipes) if (!RECIPES.some((r) => r.id === k)) delete out.recipes[k];
  for (const k in out.anoms) if (!ANOM_IDS.includes(k)) delete out.anoms[k];
  return out;
}
const newId = () => "c" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
