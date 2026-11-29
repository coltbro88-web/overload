import { createClient } from "@supabase/supabase-js";

var SB_URL = import.meta.env.VITE_SUPABASE_URL, SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
var sb = (SB_URL && SB_KEY) ? createClient(SB_URL, SB_KEY, { auth: { persistSession: false } }) : null;

/* ---------- The plan ---------- */
function E(id, name, n, lo, hi, step, unit, opener) {
  return { id: id, name: name, n: n, lo: lo, hi: hi, step: step, unit: unit, opener: !!opener };
}
var PLAN = [
  { name: "Legs and shoulders", short: "Legs + Shoulders", ex: [
    { id: "deadlift", name: "Deadlift", scheme: "tb", n: 3, lo: 3, hi: 5, step: 10, unit: "lb", opener: true },
    E("bulgarian-split-squat", "Bulgarian split squat", 3, 8, 10, 5, "db"),
    E("hip-thrust", "Hip thrust", 3, 10, 10, 10, "lb"),
    E("db-shoulder-press", "DB shoulder press", 3, 8, 10, 5, "db"),
    E("lateral-raise", "Lateral raise", 5, 12, 15, 2.5, "db"),
    E("rear-delt-fly", "Rear delt fly", 3, 15, 15, 5, "lb")
  ]},
  { name: "Chest and triceps", short: "Chest + Triceps", ex: [
    E("incline-db-press", "Incline DB press", 3, 5, 8, 5, "db", true),
    E("flat-press", "Flat DB or machine press", 4, 8, 12, 5, "lb"),
    E("low-high-cable-fly", "Low-to-high cable fly", 3, 12, 15, 5, "lb"),
    E("pec-deck", "Pec deck", 3, 12, 15, 5, "lb"),
    E("overhead-triceps-ext", "Overhead triceps extension", 3, 10, 12, 5, "lb"),
    E("pushdown", "Triceps pushdown", 3, 12, 15, 5, "lb"),
    E("lateral-raise", "Lateral raise", 3, 15, 15, 2.5, "db")
  ]},
  { name: "Back and biceps", short: "Back + Biceps", ex: [
    E("weighted-pull-up", "Weighted pull-up", 4, 5, 6, 5, "added", true),
    E("chest-supported-row", "Chest-supported row", 4, 8, 10, 5, "lb"),
    E("lat-pulldown", "Lat pulldown", 3, 10, 12, 5, "lb"),
    E("single-arm-cable-row", "Single-arm cable row", 3, 10, 12, 5, "lb"),
    E("rear-delt-fly", "Rear delt fly", 4, 15, 15, 5, "lb"),
    E("shrug", "Shrug", 3, 10, 10, 10, "lb"),
    E("incline-db-curl", "Incline DB curl", 3, 10, 12, 2.5, "db"),
    E("hammer-curl", "Hammer curl", 3, 10, 12, 2.5, "db")
  ]},
  { name: "Legs and abs", short: "Legs + Abs", ex: [
    E("hang-power-clean", "Hang power clean", 5, 2, 3, 10, "lb", true),
    E("front-squat", "Front squat", 3, 5, 5, 10, "lb", true),
    E("rdl", "Romanian deadlift", 3, 8, 10, 10, "lb"),
    E("leg-press", "Leg press or pendulum squat", 3, 10, 12, 10, "lb"),
    E("leg-curl", "Leg curl", 3, 12, 12, 5, "lb"),
    E("calf-raise", "Calf raise", 4, 12, 12, 10, "lb"),
    E("weighted-abs", "Weighted abs", 4, 10, 15, 5, "lb")
  ]},
  { name: "Shoulders and chest", short: "Shoulders + Chest", ex: [
    E("seated-db-press-heavy", "Seated DB shoulder press", 3, 5, 8, 5, "db", true),
    E("incline-machine-press", "Incline machine or cable press", 4, 10, 12, 5, "lb"),
    E("cable-fly", "Cable fly", 3, 12, 15, 5, "lb"),
    E("lateral-raise", "Lateral raise", 5, 12, 15, 2.5, "db"),
    E("rear-delt-fly", "Rear delt fly", 3, 15, 15, 5, "lb"),
    E("curl", "Curl (superset)", 4, 12, 12, 5, "lb"),
    E("pushdown", "Triceps pushdown (superset)", 4, 12, 12, 5, "lb")
  ]}
];
var UNIT = { lb: "lb", db: "lb per dumbbell", added: "lb added" };

/* ---------- State ---------- */
var loaded = false, localMode = false, slow = false, loadFailed = false, saveProblem = "";
var history = [];            // other sessions, newest first
var cur = null;              // the session in progress
var viewDay = 0, userPicked = false;
var drafts = {};             // "day|ex|i" -> { w, r } typed but not logged
var notice = null, askDiscard = false;
var finishedLocal = {}, discardedLocal = {};
var inflight = {}, pending = {};
var lastSig = "";
var LS_KEY = "overload.sessions.v1", LS_FUEL = "overload.nutrition.v1";
var view = "lift";
var meals = {}, lastFuel = "", fuelNote = "";
var fuelForm = null;         // { date, in, out } as typed
var GOAL_LB = 8, KCAL_LB = 3500, LO = 500, HI = 700, PROTEIN_GOAL = 200, CAL_CAP = 2000;

/* ---------- Helpers ---------- */
function h(tag, attrs, kids) {
  var el = document.createElement(tag), k;
  if (attrs) for (k in attrs) {
    if (attrs[k] == null || attrs[k] === false) continue;
    if (k === "class") el.className = attrs[k];
    else if (k === "text") el.textContent = attrs[k];
    else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), attrs[k]);
    else el.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
  }
  (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return el;
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function fmt(n) { return String(Math.round(n * 100) / 100); }
function round5(n) { return Math.round(n / 5) * 5; }
function dateStr(ms) { try { return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" }); } catch (e) { return ""; } }
function logged(arr) { return (arr || []).filter(Boolean); }

function nextDay() {
  for (var i = 0; i < history.length; i++) if (history[i].completedAt) return (history[i].day + 1) % PLAN.length;
  return 0;
}
function lastFor(exId) {
  for (var i = 0; i < history.length; i++) {
    var arr = logged(history[i].sets && history[i].sets[exId]);
    if (arr.length) return arr;
  }
  return null;
}

/* Today's target. Pure: takes the exercise, its last logged sets, and (for the deadlift) today's logged top set. */
function computeTarget(ex, last, topToday) {
  var sets = [], i;
  if (ex.scheme === "tb") {
    var top = null, kind = "first", note = "First time. Work up to a top set that moves fast, with 2 reps in reserve.";
    if (last && last.length) {
      var lt = last[0];
      if (lt.r >= ex.hi) { top = { w: lt.w + ex.step, r: ex.lo }; kind = "weight"; note = "Up " + fmt(ex.step) + " lb on the top set."; }
      else { top = { w: lt.w, r: Math.min(ex.hi, Math.max(ex.lo, lt.r + 1)) }; kind = "rep"; note = "Same top weight, one more rep."; }
    }
    var ref = topToday ? topToday.w : (top ? top.w : null);
    sets.push(top);
    for (i = 1; i < ex.n; i++) sets.push(ref == null ? null : { w: round5(ref * 0.9), r: 5 });
    return { sets: sets, kind: kind, note: note };
  }
  if (!last || !last.length) {
    for (i = 0; i < ex.n; i++) sets.push(null);
    return { sets: sets, kind: "first", note: "First time. Pick a weight that leaves 2 reps in reserve." };
  }
  var base = last[0].w;
  var allTop = last.length >= ex.n && last.every(function (s) { return s.r >= ex.hi; });
  if (allTop) {
    for (i = 0; i < ex.n; i++) sets.push({ w: base + ex.step, r: ex.lo });
    return { sets: sets, kind: "weight", note: "Up " + fmt(ex.step) + " lb from last time." };
  }
  for (i = 0; i < ex.n; i++) {
    var p = last[i];
    sets.push({ w: p ? p.w : base, r: Math.min(ex.hi, Math.max(ex.lo, (p ? p.r : ex.lo - 1) + 1)) });
  }
  if (ex.lo === ex.hi) return { sets: sets, kind: "hold", note: "Same weight. Hit every set at " + ex.hi + " to move up." };
  return { sets: sets, kind: "rep", note: "Same weight, one more rep per set." };
}
function targetFor(ex) {
  var topToday = (cur && cur.day === viewDay && cur.sets[ex.id]) ? cur.sets[ex.id][0] : null;
  return computeTarget(ex, lastFor(ex.id), topToday);
}
function targetText(ex, t) {
  var s = t.sets;
  if (ex.scheme === "tb") {
    if (!s[0] && !s[1]) return "Set your top set";
    var a = s[0] ? "Top " + fmt(s[0].w) + " × " + s[0].r : "Top set";
    return s[1] ? a + "  ·  Back-off " + fmt(s[1].w) + " × " + s[1].r + " × " + (ex.n - 1) : a;
  }
  if (!s[0]) return "Set a starting weight";
  var same = s.every(function (x) { return x.w === s[0].w && x.r === s[0].r; });
  if (same) return fmt(s[0].w) + " × " + s[0].r + "  ·  " + ex.n + " sets";
  var sameW = s.every(function (x) { return x.w === s[0].w; });
  if (sameW) return fmt(s[0].w) + " × " + s.map(function (x) { return x.r; }).join(", ");
  return s.map(function (x) { return fmt(x.w) + "×" + x.r; }).join(", ");
}

/* ---------- Saving: this phone first, then Supabase ---------- */
var LS_OUT = "overload.outbox.v1";
var outbox = {}, flushing = false, syncStuck = false, retryTimer = null;
function body(s) { return { day: s.day, startedAt: s.startedAt, completedAt: s.completedAt || null, sets: clone(s.sets) }; }
function saveLocal() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(history.concat(cur ? [cur] : [])));
    localStorage.setItem(LS_FUEL, JSON.stringify(meals));
    localStorage.setItem(LS_OUT, JSON.stringify(outbox));
  } catch (e) {}
}
function loadLocal() {
  try { var o = JSON.parse(localStorage.getItem(LS_OUT) || "{}"); outbox = (o && typeof o === "object") ? o : {}; } catch (e) { outbox = {}; }
  try { var m = JSON.parse(localStorage.getItem(LS_FUEL) || "{}"); meals = (m && typeof m === "object") ? m : {}; } catch (e) { meals = {}; }
  try { var all = JSON.parse(localStorage.getItem(LS_KEY) || "[]"); ingest(Array.isArray(all) ? all : []); } catch (e) { ingest([]); }
}
function dirty(id) { return !!outbox[id]; }
/* Every change is written to the phone at once and queued; the queue drains to Supabase whenever there is a connection. */
function queue(id, b) {
  outbox[id] = { b: b, t: Date.now() + Math.random() };
  saveLocal();
  setSync();
  flush();
}
function send(id, b) {
  var q, now = new Date().toISOString();
  if (id.indexOf("nutrition/") === 0) {
    var d = id.slice(10);
    q = b === null ? sb.from("nutrition").delete().eq("date", d)
      : sb.from("nutrition").upsert({ date: d, cal_in: b.in, cal_out: b.out, protein: b.protein, im8: !!b.im8, creatine: !!b.creatine, updated_at: now });
  } else {
    q = b === null ? sb.from("sessions").delete().eq("id", id)
      : sb.from("sessions").upsert({ id: id, day: b.day, started_at: b.startedAt, completed_at: b.completedAt, sets: b.sets, updated_at: now });
  }
  return Promise.resolve(q).then(function (res) { if (res && res.error) throw res.error; });
}
function flush() {
  if (!sb || flushing) return;
  var ids = Object.keys(outbox);
  if (!ids.length) { syncStuck = false; setSync(); return; }
  flushing = true; setSync();
  var id = ids[0], entry = outbox[id];
  send(id, entry.b).then(function () {
    if (outbox[id] && outbox[id].t === entry.t) delete outbox[id];
    saveLocal();
    flushing = false; syncStuck = false;
    flush();
  }, function () {
    flushing = false; syncStuck = true; setSync();
    clearTimeout(retryTimer); retryTimer = setTimeout(flush, 15000);
  });
}
function setSync() {
  var el = document.getElementById("sync"), n = Object.keys(outbox).length;
  if (!el) return;
  if (!sb) el.textContent = "This device only";
  else if (n && syncStuck) el.textContent = "Offline · " + n + " to sync";
  else if (n) el.textContent = "Syncing…";
  else el.textContent = "Synced";
}
function typing() { var a = document.activeElement; return !!(a && a.tagName === "INPUT"); }
/* Merge what Supabase holds with anything still waiting in the queue; queued changes win. */
function mergeRemoteSessions(remote) {
  var local = {}, out = [], seen = {};
  history.concat(cur ? [cur] : []).forEach(function (s) { local[s.id] = s; });
  remote.forEach(function (s) {
    seen[s.id] = true;
    if (outbox[s.id]) { if (outbox[s.id].b !== null && local[s.id]) out.push(local[s.id]); }
    else out.push(s);
  });
  Object.keys(outbox).forEach(function (id) {
    if (id.indexOf("/") < 0 && outbox[id].b !== null && !seen[id] && local[id]) out.push(local[id]);
  });
  return out;
}
function pull() {
  if (!sb) return;
  Promise.all([
    sb.from("sessions").select("id,day,started_at,completed_at,sets").order("started_at", { ascending: false }).limit(300),
    sb.from("nutrition").select("date,cal_in,cal_out,protein,im8,creatine").order("date", { ascending: false }).limit(500)
  ]).then(function (r) {
    if (r[0].error || r[1].error) throw (r[0].error || r[1].error);
    var before = sig() + JSON.stringify(meals);
    var remote = r[0].data.map(function (row) {
      return { id: row.id, day: row.day, startedAt: Number(row.started_at), completedAt: row.completed_at == null ? null : Number(row.completed_at), sets: row.sets || {} };
    });
    var merged = mergeRemoteSessions(remote);
    cur = null;
    ingest(merged);
    ingestFuel(r[1].data.map(function (row) { return { id: row.date, in: row.cal_in, out: row.cal_out, protein: row.protein, im8: row.im8, creatine: row.creatine }; }));
    if (sig() + JSON.stringify(meals) !== before && !typing()) renderAll(); else saveLocal();
    setSync();
  }).catch(function () { setSync(); });
}

function ingest(list) {
  var all = [];
  list.forEach(function (s) {
    if (!s || discardedLocal[s.id]) return;
    if (finishedLocal[s.id] && !s.completedAt) s.completedAt = finishedLocal[s.id];
    if (typeof s.day !== "number" || !PLAN[s.day]) return;
    if (!s.sets || typeof s.sets !== "object") s.sets = {};
    all.push(s);
  });
  all.sort(function (a, b) { return (b.startedAt || 0) - (a.startedAt || 0); });
  if (cur) {
    if (!dirty(cur.id)) {
      var remote = null;
      all.forEach(function (s) { if (s.id === cur.id) remote = s; });
      if (remote) cur = remote.completedAt ? null : remote;
    }
  } else {
    for (var i = 0; i < all.length; i++) if (!all[i].completedAt) { cur = all[i]; break; }
  }
  history = all.filter(function (s) { return !cur || s.id !== cur.id; });
  if (!userPicked) viewDay = cur ? cur.day : nextDay();
}
function sig() {
  return JSON.stringify([history.map(function (s) { return [s.id, s.completedAt || 0]; }), cur, loaded, slow, loadFailed]);
}

/* ---------- Actions ---------- */
function key(exId, i) { return viewDay + "|" + exId + "|" + i; }
function pickDay(d) {
  viewDay = d; userPicked = true; askDiscard = false; notice = null;
  renderAll(); window.scrollTo(0, 0);
}
function toggleSet(ex, i, wEl, rEl) {
  if (!loaded || loadFailed) return;
  if (cur && cur.day !== viewDay) return;
  var arr = cur && cur.sets[ex.id];
  if (arr && arr[i]) {                       // un-log to edit
    drafts[key(ex.id, i)] = { w: fmt(arr[i].w), r: String(arr[i].r) };
    arr[i] = null;
    queue(cur.id, body(cur));
    renderAll();
    return;
  }
  var w = parseFloat(wEl.value), r = parseInt(rEl.value, 10);
  var badW = !(w >= 0) || wEl.value.trim() === "", badR = !(r >= 1);
  wEl.parentNode.classList.toggle("bad", badW);
  rEl.parentNode.classList.toggle("bad", badR);
  if (badW) { wEl.focus(); return; }
  if (badR) { rEl.focus(); return; }
  if (!cur) {
    cur = { id: "s" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), day: viewDay, startedAt: Date.now(), completedAt: null, sets: {} };
    notice = null;
  }
  if (!cur.sets[ex.id]) { cur.sets[ex.id] = []; for (var k = 0; k < ex.n; k++) cur.sets[ex.id].push(null); }
  cur.sets[ex.id][i] = { w: w, r: r };
  delete drafts[key(ex.id, i)];
  queue(cur.id, body(cur));
  renderAll();
}
function countDone(s) {
  var n = 0, k;
  for (k in s.sets) n += logged(s.sets[k]).length;
  return n;
}
function finish() {
  if (!cur) return;
  var s = cur, n = countDone(s);
  s.completedAt = Date.now();
  finishedLocal[s.id] = s.completedAt;
  queue(s.id, body(s));
  history.unshift(s);
  cur = null; userPicked = false; askDiscard = false;
  Object.keys(drafts).forEach(function (k) { if (k.indexOf(s.day + "|") === 0) delete drafts[k]; });
  viewDay = nextDay();
  notice = { strong: "Day " + (s.day + 1) + " logged.", text: " " + n + " sets saved. Day " + (viewDay + 1) + " is up next." };
  if (localMode) saveLocal();
  renderAll(); window.scrollTo(0, 0);
}
function discard() {
  if (!cur) return;
  var id = cur.id;
  discardedLocal[id] = true;
  cur = null; askDiscard = false; userPicked = false;
  queue(id, null);
  viewDay = nextDay();
  if (localMode) saveLocal();
  renderAll();
}

/* ---------- Rendering ---------- */
var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function daySelect() {
  var nx = nextDay();
  var sel = h("select", { id: "daysel", onchange: function (e) { pickDay(parseInt(e.target.value, 10)); } });
  PLAN.forEach(function (d, i) {
    var flag = cur && cur.day === i ? " (in progress)" : (!cur && nx === i ? " (next)" : "");
    var o = h("option", { value: String(i), text: "Day " + (i + 1) + " · " + d.short + flag });
    if (i === viewDay) o.selected = true;
    sel.appendChild(o);
  });
  return h("label", { class: "switch", for: "daysel" }, [h("span", { text: "Switch day" }), sel]);
}

/* ---------- Nutrition ---------- */
function todayStr() {
  var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
}
function niceDate(str) {
  var p = str.split("-");
  try { return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); } catch (e) { return str; }
}
function num(n) { return Math.round(n).toLocaleString(); }
function band(def) {
  if (def < 0) return { cls: "surplus", text: "Surplus" };
  if (def < LO) return { cls: "", text: "Under range" };
  if (def <= HI) return { cls: "in", text: "In range" };
  return { cls: "", text: "Over range" };
}
function isNum(v) { return typeof v === "number" && isFinite(v); }
/* Pure: the four daily checks for one day's record. */
function checksFor(m) {
  m = m || {};
  return [
    { k: "im8", label: "IM8", on: !!m.im8, tap: true, hint: "Tap when taken" },
    { k: "creatine", label: "Creatine", on: !!m.creatine, tap: true, hint: "Tap when taken" },
    { k: "protein", label: "Protein " + PROTEIN_GOAL + " g", on: isNum(m.protein) && m.protein >= PROTEIN_GOAL, tap: false,
      hint: isNum(m.protein) ? num(m.protein) + " g logged" : "Fills in from protein below" },
    { k: "cal", label: "Under " + num(CAL_CAP) + " kcal", on: isNum(m.in) && m.in < CAL_CAP, tap: false,
      hint: isNum(m.in) ? num(m.in) + " kcal eaten" : "Fills in from calories in below" }
  ];
}
function checkCount(m) { return checksFor(m).filter(function (c) { return c.on; }).length; }
/* Pure: totals for the cut from a { date: record } map. Only days with both calories in and out count toward the deficit. */
function fuelTotals(map) {
  var dates = Object.keys(map).sort(), run = 0, rows = [], n = 0;
  dates.forEach(function (d) {
    var m = map[d], full = isNum(m.in) && isNum(m.out), def = full ? m.out - m.in : null;
    if (full) { run += def; n++; }
    rows.push({ date: d, m: m, def: def, cum: run });
  });
  var goal = GOAL_LB * KCAL_LB, avg = n ? run / n : 0, left = goal - run;
  return { rows: rows, total: run, goal: goal, days: n, avg: avg, lb: run / KCAL_LB,
           daysLeft: (avg > 0 && left > 0) ? Math.ceil(left / avg) : null, done: n > 0 && left <= 0 };
}
function cleanDay(r) {
  return { in: isNum(r.in) ? r.in : null, out: isNum(r.out) ? r.out : null, protein: isNum(r.protein) ? r.protein : null,
           im8: !!r.im8, creatine: !!r.creatine };
}
function ingestFuel(list) {
  var next = {};
  list.forEach(function (r) {
    if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.id) || dirty("nutrition/" + r.id)) return;
    next[r.id] = cleanDay(r);
  });
  Object.keys(meals).forEach(function (d) { if (dirty("nutrition/" + d)) next[d] = meals[d]; });
  meals = next;
}
function writeDay(d) {
  var m = meals[d];
  queue("nutrition/" + d, { date: d, in: m.in, out: m.out, protein: m.protein, im8: m.im8, creatine: m.creatine, updatedAt: Date.now() });
  lastFuel = JSON.stringify(meals);
}
function formFor(d) {
  var m = meals[d] || {};
  return { date: d, in: isNum(m.in) ? String(m.in) : "", out: isNum(m.out) ? String(m.out) : "", protein: isNum(m.protein) ? String(m.protein) : "" };
}
function toggleCheck(k) {
  if (!loaded || loadFailed) return;
  var d = fuelForm.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
  var m = meals[d] ? cleanDay(meals[d]) : cleanDay({});
  m[k] = !m[k];
  meals[d] = m;
  writeDay(d);
  fuelNote = "";
  renderAll();
}
function saveDay() {
  var dEl = document.getElementById("fuel-date"), els = { in: document.getElementById("fuel-in"), out: document.getElementById("fuel-out"), protein: document.getElementById("fuel-protein") };
  var d = dEl.value, vals = {}, bad = null, any = false;
  var badD = !/^\d{4}-\d{2}-\d{2}$/.test(d);
  dEl.classList.toggle("bad", badD);
  if (badD) { dEl.focus(); return; }
  ["in", "out", "protein"].forEach(function (k) {
    var raw = els[k].value.trim(), v = parseFloat(raw);
    var isBad = raw !== "" && !(v > 0);
    els[k].classList.toggle("bad", isBad);
    if (isBad && !bad) bad = els[k];
    vals[k] = raw === "" ? null : Math.round(v);
    if (raw !== "") any = true;
  });
  if (bad) { bad.focus(); return; }
  var m = meals[d] ? cleanDay(meals[d]) : cleanDay({});
  if (!any && !meals[d]) { els.in.classList.add("bad"); els.in.focus(); return; }
  m.in = vals.in; m.out = vals.out; m.protein = vals.protein;
  meals[d] = m;
  writeDay(d);
  fuelNote = niceDate(d) + " saved.";
  fuelForm = formFor(d);
  renderAll();
}
function deleteDay(d) {
  delete meals[d];
  queue("nutrition/" + d, null);
  lastFuel = JSON.stringify(meals);
  fuelNote = niceDate(d) + " removed.";
  fuelForm = formFor(d);
  renderAll();
}
var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function renderStrip() {
  var el = document.getElementById("strip");
  if (!el) return;
  var t = fuelTotals(meals), td = todayStr();
  el.textContent = "";
  el.appendChild(h("div", null, [
    h("div", { class: "klabel", text: "Cumulative deficit" }),
    h("div", { class: "n", text: num(t.total) + " kcal" }),
    h("div", { class: "fine", text: "About " + (Math.round(t.lb * 10) / 10) + " of " + GOAL_LB + " lb" })
  ]));
  el.appendChild(h("div", { class: "r" }, [
    h("div", { class: "klabel", text: "Today's checks" }),
    h("div", { class: "n", text: checkCount(meals[td]) + " / 4" })
  ]));
}
function renderFuel() {
  var main = document.getElementById("main"), t = fuelTotals(meals);
  main.textContent = "";
  if (!fuelForm) fuelForm = formFor(todayStr());
  main.appendChild(h("div", { class: "head" }, [
    h("div", { class: "eyebrow", text: "The cut" }),
    h("h1", { text: "Deficit" }),
    h("div", { class: "sub", text: "Goal: " + GOAL_LB + " lb of fat at " + LO + "–" + HI + " kcal a day" })
  ]));
  if (saveProblem) main.appendChild(h("div", { class: "status warn", role: "alert", text: saveProblem }));
  if (loadFailed) main.appendChild(h("div", { class: "status warn", role: "alert", text: "Your saved log can't be reached. Reload the page to try again." }));
  else if (!loaded) main.appendChild(h("div", { class: "status", role: "status", text: slow ? "Your saved log can't be reached yet. Still trying." : "Loading your log…" }));
  else if (localMode) main.appendChild(h("div", { class: "status", text: "No database is connected, so this log stays on this device only." }));

  /* summary */
  var fill = h("div", { class: "fill" });
  fill.style.width = Math.max(0, Math.min(100, Math.round(t.total / t.goal * 100))) + "%";
  var b = band(t.avg), pace;
  if (!t.days) pace = "Log calories in and out for a day to see your pace.";
  else if (t.done) pace = "Goal reached on paper.";
  else if (t.daysLeft == null) pace = "No running deficit yet.";
  else {
    var eta = new Date(); eta.setDate(eta.getDate() + t.daysLeft);
    pace = "About " + t.daysLeft + " more days at this average (around " + eta.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ").";
  }
  main.appendChild(h("section", { class: "card hero" }, [
    h("div", { class: "klabel", text: "Cumulative deficit" }),
    h("div", { class: "big" }, [num(t.total), h("small", { text: "kcal" })]),
    h("div", { class: "track" }, [fill]),
    h("div", { class: "fine", text: "About " + (Math.round(t.lb * 10) / 10) + " lb of fat, out of " + GOAL_LB + " lb (" + num(t.goal) + " kcal)." }),
    h("div", { class: "stats" }, [
      h("div", null, [h("div", { class: "klabel", text: "Average per day" }), h("div", { class: "n", text: t.days ? num(t.avg) : "–" }), t.days ? h("span", { class: "pill " + b.cls, text: b.text }) : null]),
      h("div", null, [h("div", { class: "klabel", text: "Days counted" }), h("div", { class: "n", text: String(t.days) })]),
      h("div", { class: "wide fine", text: pace })
    ])
  ]));

  /* the day: checks + numbers */
  var disabled = !loaded || loadFailed;
  var exists = !!meals[fuelForm.date];
  var isToday = fuelForm.date === todayStr();
  var list = h("div", { class: "checks" });
  checksFor(meals[fuelForm.date]).forEach(function (c) {
    var dot = h("span", { class: "dot" }); dot.innerHTML = TICK;
    var kids = [h("span", { class: "t" }, [c.label, h("span", { class: "hint", text: c.on && c.tap ? "Done" : c.hint })]), dot];
    var cls = "chk" + (c.on ? " on" : "") + (c.tap ? "" : " auto");
    list.appendChild(c.tap
      ? h("button", { class: cls, type: "button", id: "chk-" + c.k, "aria-pressed": c.on ? "true" : "false", disabled: disabled, onclick: function () { toggleCheck(c.k); } }, kids)
      : h("div", { class: cls, id: "chk-" + c.k }, kids));
  });
  var live = h("div", { class: "fine", id: "fuel-live" });
  var dIn = h("input", { id: "fuel-date", type: "date", value: fuelForm.date });
  var iIn = h("input", { id: "fuel-in", class: "num", type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "kcal", value: fuelForm.in });
  var oIn = h("input", { id: "fuel-out", class: "num", type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "kcal", value: fuelForm.out });
  var pIn = h("input", { id: "fuel-protein", class: "num", type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "g", value: fuelForm.protein });
  function keep() {
    fuelForm = { date: dIn.value, in: iIn.value, out: oIn.value, protein: pIn.value };
    var i = parseFloat(iIn.value), o = parseFloat(oIn.value);
    live.textContent = (i > 0 && o > 0) ? "Deficit for the day: " + num(o - i) + " kcal (" + band(o - i).text.toLowerCase() + ")" : "Add calories out at the end of the day to count it toward the deficit.";
  }
  dIn.addEventListener("change", function () { fuelForm = formFor(dIn.value); fuelNote = ""; renderAll(); });
  [iIn, oIn, pIn].forEach(function (el) { el.addEventListener("input", function () { el.classList.remove("bad"); keep(); }); });
  main.appendChild(h("section", { class: "card" }, [
    h("div", { class: "card-top" }, [h("h2", { text: isToday ? "Today" : niceDate(fuelForm.date) }), h("span", { class: "pill" + (checkCount(meals[fuelForm.date]) === 4 ? " in" : ""), text: checkCount(meals[fuelForm.date]) + " of 4" })]),
    h("div", { class: "field" }, [h("label", { for: "fuel-date", text: "Date" }), dIn]),
    list,
    h("div", { class: "form three" }, [
      h("div", { class: "field" }, [h("label", { for: "fuel-in", text: "Calories in" }), iIn]),
      h("div", { class: "field" }, [h("label", { for: "fuel-out", text: "Calories out" }), oIn]),
      h("div", { class: "field" }, [h("label", { for: "fuel-protein", text: "Protein" }), pIn]),
      h("div", { class: "form-foot" }, [
        live,
        h("div", { class: "row-actions" }, [
          exists ? h("button", { class: "btn-sm danger", type: "button", text: "Delete day", disabled: disabled, onclick: function () { deleteDay(fuelForm.date); } }) : null,
          h("button", { class: "save", type: "button", id: "fuel-save", text: "Save numbers", disabled: disabled, onclick: saveDay })
        ])
      ])
    ]),
    fuelNote ? h("div", { class: "fine", role: "status", text: fuelNote }) : null
  ]));
  keep();

  /* days */
  var rows = h("div", { class: "rows" });
  t.rows.slice().reverse().forEach(function (r) {
    var parts = [];
    if (isNum(r.m.in)) parts.push(num(r.m.in) + " in");
    if (isNum(r.m.out)) parts.push(num(r.m.out) + " out");
    if (isNum(r.m.protein)) parts.push(num(r.m.protein) + " g");
    var cc = checkCount(r.m);
    rows.appendChild(h("button", { class: "drow", type: "button", "aria-label": "Edit " + niceDate(r.date),
      onclick: function () { fuelForm = formFor(r.date); fuelNote = ""; renderAll(); window.scrollTo(0, 0); } }, [
      h("span", { class: "d" }, [niceDate(r.date) + "  ", h("span", { class: "pill" + (cc === 4 ? " in" : ""), text: cc + "/4" }), r.def == null ? null : document.createTextNode(" "), r.def == null ? null : h("span", { class: "pill " + band(r.def).cls, text: band(r.def).text })]),
      h("span", { class: "v", text: r.def == null ? "–" : (r.def > 0 ? "−" : r.def < 0 ? "+" : "") + num(Math.abs(r.def)) }),
      h("span", { class: "m", text: parts.length ? parts.join("  ·  ") : "Checks only" }),
      h("span", { class: "c", text: r.def == null ? "not counted" : "running " + num(r.cum) })
    ]));
  });
  main.appendChild(h("section", { class: "card" }, [
    h("h2", { text: "Days" }),
    t.rows.length ? rows : h("div", { class: "fine", text: "Nothing logged yet. Each day you save shows here with a running total. Tap a day to edit it." }),
    h("div", { class: "fine", text: "Fat estimate uses 3,500 kcal per pound, a rule of thumb. Calories out from a wearable are estimates too." })
  ]));
  lastFuel = JSON.stringify(meals);
}

function stepper(id, value, placeholder, label, step, min, disabled, onDraft) {
  var input = h("input", { id: id, type: "text", inputmode: "decimal", autocomplete: "off", value: value, placeholder: placeholder, "aria-label": label, readonly: disabled });
  input.addEventListener("input", function () { input.parentNode.classList.remove("bad"); onDraft(); });
  function bump(dir) {
    var v = parseFloat(input.value);
    if (isNaN(v)) v = dir > 0 ? 0 : min;
    v = Math.max(min, v + dir * step);
    input.value = fmt(v);
    input.parentNode.classList.remove("bad");
    onDraft();
  }
  return {
    input: input,
    el: h("div", { class: "stepper" }, [
      h("button", { type: "button", "aria-label": "Lower " + label, disabled: disabled, text: "−", onclick: function () { bump(-1); } }),
      input,
      h("button", { type: "button", "aria-label": "Raise " + label, disabled: disabled, text: "+", onclick: function () { bump(1); } })
    ])
  };
}

function renderCard(ex, locked) {
  var t = targetFor(ex);
  var mine = cur && cur.day === viewDay ? cur.sets[ex.id] : null;
  var rx = ex.scheme === "tb"
    ? "1 top set of " + ex.lo + "–" + ex.hi + ", then " + (ex.n - 1) + " back-off sets of 5 at 90%"
    : ex.n + " × " + (ex.lo === ex.hi ? ex.lo : ex.lo + "–" + ex.hi) + "  ·  " + UNIT[ex.unit];
  var sets = h("div", { class: "sets" });
  for (var i = 0; i < ex.n; i++) (function (i) {
    var entry = mine && mine[i], d = drafts[key(ex.id, i)], tg = t.sets[i];
    var wv = entry ? fmt(entry.w) : d ? d.w : tg ? fmt(tg.w) : "";
    var rv = entry ? String(entry.r) : d ? d.r : tg ? String(tg.r) : String(ex.scheme === "tb" && i > 0 ? 5 : ex.lo);
    var idx = ex.scheme === "tb" ? (i === 0 ? "Top" : "B" + i) : String(i + 1);
    var off = !!entry || locked;
    var w, r;
    function onDraft() { drafts[key(ex.id, i)] = { w: w.input.value, r: r.input.value }; }
    w = stepper("w-" + ex.id + "-" + i, wv, "lb", ex.name + " set " + idx + " weight", ex.step, 0, off, onDraft);
    r = stepper("r-" + ex.id + "-" + i, rv, "reps", ex.name + " set " + idx + " reps", 1, 1, off, onDraft);
    var check = h("button", { class: "check", type: "button", id: "c-" + ex.id + "-" + i,
      "aria-pressed": entry ? "true" : "false",
      "aria-label": (entry ? "Undo " : "Log ") + ex.name + " set " + idx,
      disabled: locked || !loaded || loadFailed,
      onclick: function () { toggleSet(ex, i, w.input, r.input); } });
    check.innerHTML = CHECK;
    sets.appendChild(h("div", { class: "set" + (entry ? " done" : "") }, [
      h("span", { class: "idx", text: idx }), w.el, h("span", { class: "x", text: "×" }), r.el, check
    ]));
  })(i);
  return h("section", { class: "card" + (ex.opener ? " opener" : ""), id: "card-" + ex.id }, [
    h("div", { class: "card-top" }, [h("h2", { text: ex.name }), ex.opener ? h("span", { class: "tag", text: "Opener" }) : null]),
    h("div", { class: "rx", text: rx }),
    h("div", { class: "target" }, [
      h("span", { class: "k", text: "Target" }),
      h("span", { class: "v", text: targetText(ex, t) }),
      h("span", { class: "why" + (t.kind === "weight" ? " up" : ""), text: t.note })
    ]),
    sets
  ]);
}

function renderMain() {
  var main = document.getElementById("main"), day = PLAN[viewDay];
  var locked = !!(cur && cur.day !== viewDay);
  var inProg = !!(cur && cur.day === viewDay);
  main.textContent = "";

  var lastDone = null;
  history.forEach(function (s) { if (!lastDone && s.completedAt && s.day === viewDay) lastDone = s; });
  var eyebrow = inProg ? "In progress" : (!cur && viewDay === nextDay() ? "Next up" : "Viewing");
  main.appendChild(h("div", { class: "head" }, [
    h("div", { class: "eyebrow", text: eyebrow }),
    h("h1", { text: day.name }),
    h("div", { class: "sub", text: "Day " + (viewDay + 1) + " of " + PLAN.length + "  ·  " + (lastDone ? "last done " + dateStr(lastDone.completedAt) : "not logged yet") }),
    daySelect()
  ]));
  main.appendChild(h("button", { class: "strip", type: "button", id: "strip", "aria-label": "Open nutrition", onclick: function () { setView("fuel"); } }));
  renderStrip();

  if (notice) main.appendChild(h("div", { class: "notice", role: "status" }, [h("strong", { text: notice.strong }), notice.text]));
  if (saveProblem) main.appendChild(h("div", { class: "status warn", role: "alert", text: saveProblem }));
  if (loadFailed) main.appendChild(h("div", { class: "status warn", role: "alert", text: "Your saved log can't be reached. Reload the page to try again." }));
  else if (!loaded) main.appendChild(h("div", { class: "status", role: "status", text: slow ? "Your saved log can't be reached yet. Still trying." : "Loading your log…" }));
  else if (localMode) main.appendChild(h("div", { class: "status", text: "No database is connected, so this log stays on this device only." }));

  if (locked) {
    main.appendChild(h("div", { class: "status" }, [
      "Day " + (cur.day + 1) + " (" + PLAN[cur.day].name + ") is in progress. Finish it before logging this day.",
      h("div", { class: "row-actions" }, [h("button", { class: "btn-sm", type: "button", text: "Go to Day " + (cur.day + 1), onclick: function () { pickDay(cur.day); } })])
    ]));
  }

  day.ex.forEach(function (ex) { main.appendChild(renderCard(ex, locked)); });

  if (inProg) {
    if (askDiscard) {
      main.appendChild(h("div", { class: "status warn" }, [
        "Discard this session? The sets logged today will be deleted.",
        h("div", { class: "row-actions" }, [
          h("button", { class: "btn-sm danger", type: "button", text: "Discard session", onclick: discard }),
          h("button", { class: "btn-sm", type: "button", text: "Keep it", onclick: function () { askDiscard = false; renderAll(); } })
        ])
      ]));
    } else {
      main.appendChild(h("button", { class: "linkish", type: "button", text: "Discard this session", onclick: function () { askDiscard = true; renderAll(); } }));
    }
  }
}

function renderBar() {
  var bar = document.getElementById("bar"), day = PLAN[viewDay];
  var total = day.ex.reduce(function (a, e) { return a + e.n; }, 0);
  var inProg = !!(cur && cur.day === viewDay);
  var done = inProg ? countDone(cur) : 0;
  bar.textContent = "";
  var txt = h("div", { class: "txt" });
  if (inProg) { txt.appendChild(h("b", { text: done + " / " + total })); txt.appendChild(document.createTextNode(" sets logged")); }
  else txt.textContent = cur ? "Viewing only" : "Tap the check on a set to start Day " + (viewDay + 1);
  var fill = h("div", { class: "fill" });
  fill.style.width = (total ? Math.round(done / total * 100) : 0) + "%";
  bar.appendChild(h("div", { class: "prog" }, [txt, h("div", { class: "track" }, [fill])]));
  bar.appendChild(h("button", { class: "finish", type: "button", id: "finish", text: "Finish session", disabled: !(inProg && done > 0), onclick: finish }));
}

function setView(v) { view = v; fuelNote = ""; renderAll(); window.scrollTo(0, 0); }
function renderAll() {
  saveLocal();
  var bar = document.getElementById("bar");
  document.getElementById("tab-lift").setAttribute("aria-selected", view === "lift" ? "true" : "false");
  document.getElementById("tab-fuel").setAttribute("aria-selected", view === "fuel" ? "true" : "false");
  if (view === "fuel") { bar.hidden = true; renderFuel(); }
  else { bar.hidden = false; renderMain(); renderBar(); }
  lastSig = sig();
}

/* ---------- Boot ---------- */
function start() {
  document.getElementById("tab-lift").addEventListener("click", function () { setView("lift"); });
  document.getElementById("tab-fuel").addEventListener("click", function () { setView("fuel"); });
  localMode = !sb;
  loadLocal();
  loaded = true;
  renderAll();
  setSync();
  if (sb) {
    flush(); pull();
    window.addEventListener("online", function () { flush(); pull(); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { flush(); pull(); } });
  }
}
start();
