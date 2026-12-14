// Lost & Found Intelligent Matching System – working model (Abhiram Ramesh)
// Everything runs in the browser: AI models via Transformers.js, data in localStorage.
import { PLACES, CATEGORIES, VALUABLE, DRAW, seedFound, seedLost } from "./items.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KEY = "lf-demo-v1";
const WEIGHTS = { photo: 40, text: 30, place: 15, time: 15 };

/* ---------------- data ---------------- */
let db = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.found) return d; } catch { /* first visit */ }
  return { found: seedFound(), lost: seedLost(), claims: [], next: 500 };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { toastNote("Browser storage is full – the newest photo was not saved."); }
}
const nextId = p => `${p}-0${db.next++}`;
const byId = id => db.found.find(x => x.id === id) || db.lost.find(x => x.id === id);

function svgUrl(it) {
  const [k, ...args] = it.draw; return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(DRAW[k](...args));
}
const photoUrl = it => it.photo || (it.draw ? svgUrl(it) : null);
const isValuable = it => VALUABLE.has(it.category);

/* ---------------- AI (Transformers.js) ---------------- */
const MODELS = { clip: "Xenova/clip-vit-base-patch32", text: "Xenova/all-MiniLM-L6-v2" };
const ai = { ready: false, failed: false, imgCache: new Map(), txtCache: new Map(), clipTxtCache: new Map() };
const files = new Map();

function setChip(state, text) {
  const chip = $("#aiChip"); chip.classList.remove("ready", "off");
  if (state) chip.classList.add(state);
  $("#aiText").textContent = text;
}
function progress(p) {
  if (p.status === "progress" && p.total) files.set(p.file + p.name, [p.loaded, p.total]);
  if (p.status === "done") { const f = files.get(p.file + p.name); if (f) f[0] = f[1]; }
  let a = 0, b = 0; files.forEach(([l, t]) => { a += l; b += t; });
  if (!b) return;
  const pct = Math.round(100 * a / b);
  $("#aiBar").style.width = pct + "%";
  $("#aiDetail").textContent = `Downloading AI models: ${(a / 1e6).toFixed(0)} of ${(b / 1e6).toFixed(0)} MB (${pct} %)`;
  setChip(null, `AI: loading ${pct} %`);
}

async function initAI() {
  setChip(null, "AI: loading…");
  try {
    const T = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1");
    T.env.allowLocalModels = false;
    const opt = { dtype: "q8", progress_callback: progress };
    const [tok, txtModel, proc, visModel, embed] = await Promise.all([
      T.AutoTokenizer.from_pretrained(MODELS.clip, { progress_callback: progress }),
      T.CLIPTextModelWithProjection.from_pretrained(MODELS.clip, opt),
      T.AutoProcessor.from_pretrained(MODELS.clip, { progress_callback: progress }),
      T.CLIPVisionModelWithProjection.from_pretrained(MODELS.clip, opt),
      T.pipeline("feature-extraction", MODELS.text, opt),
    ]);
    Object.assign(ai, { T, tok, txtModel, proc, visModel, embed });
    $("#aiDetail").textContent = "Preparing photo vectors for all found items…";
    for (const it of db.found) await imageVec(it);
    ai.ready = true;
    $("#aiBar").style.width = "100%";
    $("#aiDetail").textContent = `Ready. CLIP (${MODELS.clip}) and MiniLM (${MODELS.text}) are running in this browser.`;
    setChip("ready", "AI: ready (in browser)");
    renderStaff();
  } catch (e) {
    console.error(e);
    ai.failed = true;
    $("#aiDetail").textContent = "The AI models could not be loaded (no internet or an old browser). The demo uses simple keyword matching instead.";
    setChip("off", "AI: offline – keyword mode");
  }
}

const norm = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return Float32Array.from(v, x => x / s); };
const cos = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

async function rasterize(url, size = 224) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"); const r = Math.max(size / img.width, size / img.height);
  const w = img.width * r, h = img.height * r; g.fillStyle = "#fff"; g.fillRect(0, 0, size, size);
  g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  return c.toDataURL("image/png");
}
async function imageVec(it) {
  const url = it.rawPhoto || photoUrl(it); if (!url) return null;
  if (ai.imgCache.has(url)) return ai.imgCache.get(url);
  const image = await ai.T.RawImage.fromURL(await rasterize(url));
  const out = await ai.visModel(await ai.proc(image));
  const v = norm(out.image_embeds.data); ai.imgCache.set(url, v); return v;
}
async function clipTextVec(text) {
  if (ai.clipTxtCache.has(text)) return ai.clipTxtCache.get(text);
  const inputs = ai.tok([text], { padding: true, truncation: true });
  const out = await ai.txtModel(inputs);
  const v = norm(out.text_embeds.data); ai.clipTxtCache.set(text, v); return v;
}
async function textVec(text) {
  if (ai.txtCache.has(text)) return ai.txtCache.get(text);
  const out = await ai.embed(text, { pooling: "mean", normalize: true });
  const v = Float32Array.from(out.data); ai.txtCache.set(text, v); return v;
}
const describe = it => `${it.title}. ${it.text}`;
const clamp01 = x => Math.max(0, Math.min(1, x));

/* ---------------- keyword fallback ---------------- */
const SYN = [["backpack", "rucksack", "bag", "schoolbag"], ["black", "dark"], ["grey", "gray", "silver"], ["bottle", "flask", "thermos"],
  ["hoodie", "sweater", "jumper", "sweatshirt", "jacket"], ["phone", "smartphone", "mobile", "iphone", "samsung"], ["earbuds", "airpods", "headphones"],
  ["keys", "key", "keychain", "keyring"], ["charger", "cable", "adapter"], ["notebook", "book", "copybook"], ["wallet", "purse"], ["umbrella", "brolly"]];
const canon = w => { for (const g of SYN) if (g.includes(w)) return g[0]; return w; };
const words = t => new Set(String(t).toLowerCase().match(/[a-z]+/g)?.filter(w => w.length > 2).map(canon) || []);
function keywordSim(a, b) {
  const A = words(a), B = words(b); if (!A.size || !B.size) return 0;
  let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size);
}

/* ---------------- scoring ---------------- */
function placeScore(a, b) {
  if (a === b) return [1, "same place"];
  const ba = PLACES.find(p => p.name === a)?.building, bb = PLACES.find(p => p.name === b)?.building;
  if (ba && ba === bb) return [0.6, `same building (${ba})`];
  return [0.15, "different building"];
}
function timeScore(lostT, foundT) {
  const h = (new Date(foundT) - new Date(lostT)) / 3.6e6;
  if (h < -2) return [0, "found before you lost it"];
  if (h <= 24) return [1, h < 1 ? "found less than an hour after it was lost" : `found ${Math.round(Math.max(h, 0))} h after it was lost`];
  const d = h / 24; return [clamp01(1 - (d - 1) / 13), `found ${Math.round(d)} days after it was lost`];
}

async function score(lost, found) {
  let photo = 0, text = 0; const reasons = [];
  if (ai.ready) {
    const fImg = await imageVec(found);
    const clipT = await clipTextVec("a photo of a " + describe(lost));
    const s1 = cos(clipT, fImg);
    photo = clamp01((s1 - 0.17) / (0.31 - 0.17));
    let via = `the photo looks like the description (CLIP ${s1.toFixed(2)})`;
    if (lost.rawPhoto || lost.photo) {
      const s2 = cos(await imageVec(lost), fImg), p2 = clamp01((s2 - 0.55) / (0.9 - 0.55));
      if (p2 > photo) { photo = p2; via = `the two photos look alike (CLIP ${s2.toFixed(2)})`; }
    }
    reasons.push(via);
    const s3 = cos(await textVec(describe(lost)), await textVec(describe(found)));
    text = clamp01((s3 - 0.15) / (0.65 - 0.15));
    reasons.push(`the descriptions mean similar things (MiniLM ${s3.toFixed(2)})`);
  } else {
    text = keywordSim(describe(lost), describe(found));
    photo = lost.category === found.category ? 0.6 : 0;
    reasons.push(`keyword match ${(text * 100).toFixed(0)} %${photo ? ", same category" : ""} (AI offline)`);
  }
  const [pl, plWhy] = placeScore(lost.place, found.place); reasons.push(plWhy);
  const [tm, tmWhy] = timeScore(lost.time, found.time); reasons.push(tmWhy);
  const parts = { photo: photo * WEIGHTS.photo, text: text * WEIGHTS.text, place: pl * WEIGHTS.place, time: tm * WEIGHTS.time };
  const total = Math.round(parts.photo + parts.text + parts.place + parts.time);
  return { total, parts, reasons };
}
async function rank(lost, candidates) {
  const out = [];
  for (const c of candidates) out.push({ item: c, ...(await score(lost, c)) });
  return out.sort((a, b) => b.total - a.total);
}

/* ---------------- views ---------------- */
const VIEWS = ["home", "lost", "found", "board", "staff"];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  VIEWS.forEach(n => { $("#view-" + n).hidden = n !== v; });
  document.querySelectorAll(".bar nav a").forEach(a => { if (a.dataset.tab === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (v === "board") renderBoard();
  if (v === "staff") renderStaff();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

function fillSelects() {
  document.querySelectorAll('select[name="category"]').forEach(s => { s.innerHTML = CATEGORIES.map(c => `<option>${c}</option>`).join(""); });
  document.querySelectorAll('select[name="place"]').forEach(s => { s.innerHTML = PLACES.map(p => `<option>${p.name}</option>`).join(""); });
}
const localInput = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const nice = t => new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function thumbHtml(it, cls = "thumb", forPublic = true) {
  if (forPublic && isValuable(it)) return `<div class="${cls} hidden-photo">🔒 Photo hidden<br>(valuable item)</div>`;
  const u = photoUrl(it); return u ? `<img class="${cls}" src="${u}" alt="${esc(it.title)}">` : `<div class="${cls} hidden-photo">No photo</div>`;
}
function scoreHtml(r) {
  const lvl = r.total >= 70 ? "" : r.total >= 50 ? "mid" : "low";
  const part = (k, label) => `<div class="part">${label} ${Math.round(r.parts[k])}/${WEIGHTS[k]}<i><span style="width:${100 * r.parts[k] / WEIGHTS[k]}%"></span></i></div>`;
  return `<div class="score ${lvl}"><b>${r.total}</b><div class="parts">${part("photo", "Photo")}${part("text", "Text")}${part("place", "Place")}${part("time", "Time")}</div></div>`;
}

/* ---- photo reading ---- */
function readPhoto(file, max = 512) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = async () => {
      try {
        const img = new Image(); img.src = fr.result; await img.decode();
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); res(c);
      } catch (e) { rej(e); }
    };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}

/* ---------------- LOST ---------------- */
let lostPhoto = null;
$('#lostForm [name="photo"]').addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  const c = await readPhoto(f, 384); lostPhoto = c.toDataURL("image/jpeg", 0.85);
  const p = $("#lostPreview"); p.src = lostPhoto; p.hidden = false;
});
$("#fillLost").addEventListener("click", () => {
  const f = $("#lostForm"); const t = new Date(Date.now() - 86400000); t.setHours(16, 30, 0, 0);
  f.title.value = "dark rucksack";
  f.text.value = "my dark rucksack with a red key ring on the zip, I think I left it in the library yesterday afternoon";
  f.category.value = "backpack"; f.place.value = "Library, floor 2"; f.time.value = localInput(t);
  f.reporter.value = "Demo student"; f.email.value = "student@example.edu";
});
$("#lostForm").addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target;
  if (!f.title.value.trim() || !f.text.value.trim() || !f.time.value) { $("#lostErr").textContent = "Please fill in what you lost, a description and the time."; return; }
  $("#lostErr").textContent = "";
  const lost = { id: nextId("L"), kind: "lost", status: "open", title: f.title.value.trim(), text: f.text.value.trim(), category: f.category.value,
    place: f.place.value, time: new Date(f.time.value).toISOString(), reporter: f.reporter.value.trim() || "Student", email: f.email.value.trim(), photo: lostPhoto };
  db.lost.push(lost); save();
  const box = $("#lostResults");
  box.innerHTML = `<div class="card empty"><h3>Comparing with ${db.found.filter(x => x.status === "open").length} found items…</h3><p>${ai.ready ? "The AI is reading the photos and descriptions." : ai.failed ? "Keyword mode." : "Waiting for the AI models to finish loading…"}</p></div>`;
  await waitAI();
  const open = db.found.filter(x => x.status === "open");
  const ranked = (await rank(lost, open)).slice(0, 3);
  const good = ranked.filter(r => r.total >= 60);
  box.innerHTML = `<div class="results-head"><h2>Top ${ranked.length} matches for “${esc(lost.title)}”</h2><span class="small">report ${lost.id}</span></div>` +
    (good.length ? `<div class="note">We found ${good.length} likely match${good.length > 1 ? "es" : ""}. In the real system you would get this by email.</div>`
      : `<div class="note warn">No strong match yet. Your report is saved – when a similar item is found, you will be notified.</div>`) +
    ranked.map((r, i) => `<article class="card match ${i === 0 && r.total >= 70 ? "top" : ""}">
      ${thumbHtml(r.item)}
      <div><h3>${esc(r.item.title)} ${isValuable(r.item) ? '<span class="badge val">valuable</span>' : ""}</h3>
      <p class="meta">${r.item.id} · ${esc(r.item.place)} · ${nice(r.item.time)}</p>
      ${scoreHtml(r)}<ul class="reasons">${r.reasons.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <button class="btn sm" data-claim="${r.item.id}" data-lost="${lost.id}">This is mine</button></div></article>`).join("");
  lostPhoto = null; $("#lostPreview").hidden = true; f.reset(); fillDefaults();
});
function waitAI() {
  return new Promise(res => { const t = setInterval(() => { if (ai.ready || ai.failed) { clearInterval(t); res(); } }, 200); });
}

/* ---- claims ---- */
let claimCtx = null;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-claim]"); if (!b) return;
  const it = byId(b.dataset.claim); const lost = byId(b.dataset.lost);
  claimCtx = { item: it.id, lost: lost?.id };
  $("#claimItem").textContent = `${it.id} · ${it.title} · found at ${it.place}${isValuable(it) ? " · valuable: bring your student card" : ""}`;
  const f = $("#claimForm"); f.reset(); f.name.value = lost?.reporter || ""; f.email.value = lost?.email || "";
  $("#claimDlg").showModal(); f.answer.focus();
});
$("#claimCancel").addEventListener("click", () => $("#claimDlg").close());
$("#claimForm").addEventListener("submit", e => {
  const f = e.target;
  if (!f.answer.value.trim()) { e.preventDefault(); f.answer.focus(); return; }
  const it = byId(claimCtx.item);
  db.claims.push({ id: "C-" + Date.now().toString(36).slice(-5).toUpperCase(), item: it.id, lost: claimCtx.lost, answer: f.answer.value.trim(),
    name: f.name.value.trim() || "Student", email: f.email.value.trim(), time: new Date().toISOString(), status: "waiting" });
  it.status = "claimed"; save();
  const btn = document.querySelector(`[data-claim="${it.id}"]`);
  if (btn) btn.outerHTML = `<p class="note">Claim sent. The reception will check your answer – <a href="#staff">open the Reception view</a> to continue the demo.</p>`;
});

/* ---------------- FOUND ---------------- */
let foundCanvas = null, foundOriginal = null, blurRects = [];
const bc = $("#blurCanvas"), bg = bc.getContext("2d");
function drawBlur() {
  if (!foundOriginal) return;
  bg.clearRect(0, 0, 512, 512);
  const r = Math.min(512 / foundOriginal.width, 512 / foundOriginal.height);
  const w = foundOriginal.width * r, h = foundOriginal.height * r, x0 = (512 - w) / 2, y0 = (512 - h) / 2;
  bg.fillStyle = "#fff"; bg.fillRect(0, 0, 512, 512); bg.drawImage(foundOriginal, x0, y0, w, h);
  for (const [x, y, rw, rh] of blurRects) pixelate(x, y, rw, rh);
}
function pixelate(x, y, w, h) {
  if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
  if (w < 4 || h < 4) return;
  const s = 14, tmp = document.createElement("canvas"); tmp.width = Math.max(1, w / s); tmp.height = Math.max(1, h / s);
  tmp.getContext("2d").drawImage(bc, x, y, w, h, 0, 0, tmp.width, tmp.height);
  bg.imageSmoothingEnabled = false; bg.drawImage(tmp, 0, 0, tmp.width, tmp.height, x, y, w, h); bg.imageSmoothingEnabled = true;
}
let drag = null;
const pos = e => { const r = bc.getBoundingClientRect(); return [(e.clientX - r.left) * 512 / r.width, (e.clientY - r.top) * 512 / r.height]; };
bc.addEventListener("pointerdown", e => { drag = pos(e); bc.setPointerCapture(e.pointerId); });
bc.addEventListener("pointermove", e => {
  if (!drag) return; const [x, y] = pos(e); drawBlur();
  bg.strokeStyle = "#ff7a59"; bg.lineWidth = 3; bg.strokeRect(drag[0], drag[1], x - drag[0], y - drag[1]);
});
bc.addEventListener("pointerup", e => { if (!drag) return; const [x, y] = pos(e); blurRects.push([drag[0], drag[1], x - drag[0], y - drag[1]]); drag = null; drawBlur(); });
$("#blurReset").addEventListener("click", () => { blurRects = []; drawBlur(); });

async function setFoundImage(src) {
  foundOriginal = src; blurRects = []; $("#blurBox").hidden = false; drawBlur();
}
$('#foundForm [name="photo"]').addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return; await setFoundImage(await readPhoto(f, 768));
});
$("#fillFound").addEventListener("click", async () => {
  const f = $("#foundForm"), img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(DRAW.wallet("#6b3e1e")); await img.decode();
  await setFoundImage(img);
  f.title.value = "Brown wallet"; f.text.value = "brown leather wallet, closed with a button";
  f.category.value = "wallet"; f.place.value = "Canteen"; f.time.value = localInput(new Date());
  f.hidden.value = "a library card and a photo of a dog inside";
});
$("#foundForm").addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target;
  if (!foundOriginal) { $("#foundErr").textContent = "Please add a photo of the item."; return; }
  if (!f.title.value.trim() || !f.text.value.trim() || !f.hidden.value.trim()) { $("#foundErr").textContent = "Please fill in the title, description and hidden detail."; return; }
  $("#foundErr").textContent = "";
  const it = { id: nextId("F"), kind: "found", status: "open", reporter: "Reception", title: f.title.value.trim(), text: f.text.value.trim(),
    category: f.category.value, place: f.place.value, time: new Date(f.time.value || Date.now()).toISOString(), hidden: f.hidden.value.trim(),
    photo: bc.toDataURL("image/jpeg", 0.8) };
  db.found.push(it); save();
  const box = $("#foundResults");
  box.innerHTML = `<div class="card empty"><h3>Saved as ${it.id}. Looking for the owner…</h3></div>`;
  await waitAI();
  const open = db.lost.filter(x => x.status === "open");
  const ranked = [];
  for (const l of open) ranked.push({ lost: l, ...(await score(l, it)) });
  ranked.sort((a, b) => b.total - a.total);
  const top = ranked.slice(0, 3);
  box.innerHTML = `<div class="results-head"><h2>Possible owners for ${it.id}</h2><span class="small">${open.length} open lost reports checked</span></div>` +
    (top.length && top[0].total >= 60 ? `<div class="note">The owner of report ${top[0].lost.id} would now get an email with a link to claim the item.</div>` : `<div class="note warn">No matching lost report yet. The item is now on the public list.</div>`) +
    top.map(r => `<article class="card match"><div class="thumb hidden-photo">Lost report<br><b>${r.lost.id}</b></div>
      <div><h3>${esc(r.lost.title)}</h3><p class="meta">${esc(r.lost.text)} · ${esc(r.lost.place)} · ${nice(r.lost.time)}</p>
      ${scoreHtml(r)}<ul class="reasons">${r.reasons.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div></article>`).join("");
  f.reset(); fillDefaults(); foundOriginal = null; $("#blurBox").hidden = true;
});

/* ---------------- BOARD ---------------- */
function renderBoard() {
  const items = db.found.filter(x => x.status !== "returned").sort((a, b) => new Date(b.time) - new Date(a.time));
  $("#board").innerHTML = items.map(it => `<article class="card item">${thumbHtml(it, "pic")}
    <div class="body"><h3>${esc(it.title)}</h3><p class="meta">${esc(it.place)}<br>${nice(it.time)}</p>
    <span class="badge ${it.status}">${it.status === "open" ? "waiting" : it.status === "claimed" ? "claim being checked" : "ready for pickup"}</span>
    ${it.status === "open" ? `<button class="btn sm ghost" style="margin-left:6px" data-claim="${it.id}">This is mine</button>` : ""}</div></article>`).join("")
    || `<div class="card empty"><h3>No items waiting</h3></div>`;
}

/* ---------------- STAFF ---------------- */
async function answerSim(a, b) {
  if (ai.ready) { const s = cos(await textVec(a), await textVec(b)); return Math.round(100 * clamp01((s - 0.1) / (0.7 - 0.1))); }
  return Math.round(100 * keywordSim(a, b));
}
let staffBusy = false;
async function renderStaff() {
  if (staffBusy || $("#view-staff").hidden) return; staffBusy = true;
  try {
    const k = [
      [db.found.filter(x => x.status !== "returned").length, "items in storage"],
      [db.lost.filter(x => x.status === "open").length, "open lost reports"],
      [db.claims.filter(c => c.status === "waiting").length, "claims to check"],
      [db.found.filter(x => x.status === "returned").length, "returned to owners"]];
    $("#kpis").innerHTML = k.map(([n, t]) => `<div class="card kpi"><b>${n}</b><span>${t}</span></div>`).join("");

    const claims = db.claims.filter(c => c.status !== "rejected").sort((a, b) => (a.status === "returned") - (b.status === "returned"));
    const rows = [];
    for (const c of claims) {
      const it = byId(c.item); if (!it) continue;
      const sim = await answerSim(c.answer, it.hidden);
      let right;
      if (c.status === "waiting") right = `<div class="actions"><button class="btn sm mint" data-approve="${c.id}">Approve</button><button class="btn sm ghost" data-reject="${c.id}">Reject</button></div>`;
      else if (c.status === "approved") right = `<div class="actions"><button class="btn sm" data-handover="${c.id}">Scan QR · hand over</button></div>`;
      else right = `<span class="badge returned">returned ${nice(c.returned)}</span>`;
      rows.push(`<article class="card claim">${thumbHtml(it, "thumb", false)}
        <div><h3>${esc(it.title)} <span class="badge ${c.status === "waiting" ? "claimed" : c.status === "approved" ? "ready" : "returned"}">${c.status === "waiting" ? "check answer" : c.status === "approved" ? "ready for pickup" : "returned"}</span>
        ${isValuable(it) ? '<span class="badge val">check student card</span>' : ""}</h3>
        <p class="meta">${c.id} · ${esc(c.name)}${c.email ? " · " + esc(c.email) : ""} · item ${it.id}</p>
        <div class="compare"><div><small>Hidden detail (from finder)</small>${esc(it.hidden)}</div><div><small>Owner's answer</small>${esc(c.answer)}</div></div>
        <p class="small">AI similarity of the answer: <b>${sim} %</b> – ${sim >= 60 ? "looks right" : sim >= 35 ? "partly matches, ask a question" : "does not match"}. Staff make the final decision.</p>
        ${c.status === "approved" ? `<div class="qr"><div class="code">${qrSvg(c.code)}</div><div><small class="small">Pickup code</small><div class="pickup">${c.code}</div><p class="small">The owner shows this QR at the desk.</p></div></div>` : ""}
        </div>${right}</article>`);
    }
    $("#claims").innerHTML = rows.join("") || `<div class="card empty"><h3>No claims yet</h3><p>Report a lost item and press “This is mine” on a match.</p></div>`;

    const body = [];
    for (const it of db.found) {
      let best = "–";
      const open = db.lost.filter(l => l.status === "open");
      if (open.length && (ai.ready || ai.failed) && it.status === "open") {
        const r = []; for (const l of open) r.push({ l, ...(await score(l, it)) });
        r.sort((a, b) => b.total - a.total);
        if (r[0].total >= 60) best = `${r[0].l.id} “${esc(r[0].l.title)}” – <b>${r[0].total}</b>`;
      }
      body.push(`<tr><td><b>${it.id}</b> ${esc(it.title)}</td><td>${esc(it.place)}<br><span class="small">${nice(it.time)}</span></td>
        <td><span class="badge ${it.status}">${it.status}</span></td><td>${best}</td></tr>`);
    }
    $("#storage").innerHTML = body.join("");
  } finally { staffBusy = false; }
}
function qrSvg(text) {
  if (!window.qrcode) return `<div class="small">${text}</div>`;
  const q = window.qrcode(0, "M"); q.addData("LF-PICKUP:" + text); q.make(); return q.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-approve],[data-reject],[data-handover]"); if (!t) return;
  const id = t.dataset.approve || t.dataset.reject || t.dataset.handover;
  const c = db.claims.find(x => x.id === id), it = byId(c.item);
  if (t.dataset.approve) { c.status = "approved"; c.code = Math.random().toString(36).slice(2, 8).toUpperCase(); it.status = "ready"; }
  if (t.dataset.reject) { c.status = "rejected"; it.status = "open"; }
  if (t.dataset.handover) {
    c.status = "returned"; c.returned = new Date().toISOString(); it.status = "returned";
    const l = byId(c.lost); if (l) l.status = "closed";
  }
  save(); renderStaff();
});
$("#resetDemo").addEventListener("click", () => {
  if (!confirm("Reset all demo data in this browser?")) return;
  localStorage.removeItem(KEY); db = load(); save(); renderStaff();
});

function toastNote(msg) { console.warn(msg); }
function fillDefaults() {
  document.querySelectorAll('input[type="datetime-local"]').forEach(i => { if (!i.value) i.value = localInput(new Date()); });
}

/* ---------------- start ---------------- */
fillSelects(); fillDefaults(); route(); save(); initAI();
window.__lf = { db: () => db, ai, score, rank };
