/* Brashear Bulls Sim Racing
 * Reads data/lap-times.csv (exported from the "Lap Times" tab of the spreadsheet)
 * and builds every page from it. Only clean laps count toward rankings.
 */
const DATA_URL = "data/lap-times.csv";

/* ---------- Helpers ---------- */
const $ = (sel) => document.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function fmtTime(t) {
  if (!isFinite(t)) return "—";
  const m = Math.floor(t / 60);
  const s = (t - m * 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
}
function fmtGap(g) {
  return g <= 0.0005 ? "Leader" : `+${g.toFixed(3)}`;
}
function fmtDate(d) {
  if (!d) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function initials(name) {
  const parts = String(name).replace(/[^A-Za-z0-9 \-_]/g, "").split(/[\s\-_]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : String(name).slice(0, 2)).toUpperCase();
}
function racerUrl(name) {
  return `racers.html?r=${encodeURIComponent(name)}`;
}

/* ---------- Car photos ----------
 * 1. data/cars.csv can give a photo web address (and a credit link) for each car.
 * 2. Otherwise a file in assets/cars/ named after the car is used:
 *    "Mazda Miata NA '90" -> assets/cars/mazda-miata-na-90.jpg
 * If a car has neither, no photo is shown.
 */
const CARS_URL = "data/cars.csv";
let CAR_PHOTOS = new Map();

async function loadCarPhotos() {
  try {
    const res = await fetch(CARS_URL, { cache: "no-store" });
    if (!res.ok) return;
    const rows = parseCSV(await res.text());
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const ci = (n) => head.indexOf(n);
    for (const r of rows.slice(1)) {
      const car = (r[ci("car")] || "").trim();
      const photo = (r[ci("photo url")] || "").trim();
      if (car && /^https?:\/\//.test(photo)) {
        CAR_PHOTOS.set(car.toLowerCase(), { name: car, photo, credit: (r[ci("credit url")] || "").trim(), by: (r[ci("credit")] || "").trim(), description: ci("description") >= 0 ? (r[ci("description")] || "").trim() : "" });
      }
    }
  } catch (e) { /* photos are optional */ }
}

function carSlug(name) {
  return String(name).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
// keep = true: if the photo can't load, show a placeholder instead of removing it.
// inLink = true: the photo sits inside a link, so the credit is plain text (links can't nest).
function carPhoto(name, cls = "", keep = false, inLink = false) {
  const slug = carSlug(name);
  const web = CAR_PHOTOS.get(String(name).toLowerCase());
  const src = web ? web.photo : `assets/cars/${slug}.jpg`;
  const credit = !(web && web.credit) ? ""
    : inLink ? `<span class="photo-credit">${esc(web.by || "Photo credit")}</span>`
    : `<a class="photo-credit" href="${esc(web.credit)}" target="_blank" rel="noopener">${esc(web.by || "Photo credit")}</a>`;
  return `<figure class="car-media ${cls}">
    <img src="${esc(src)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer"
      onerror="if(!this.dataset.tried&&this.src.indexOf('assets/cars/')<0){this.dataset.tried=1;this.src='assets/cars/${slug}.jpg'}else{${keep ? "this.closest('.car-media').classList.add('no-photo');this.remove()" : "this.closest('.car-media').remove()"}}">
    <figcaption>${esc(name)}</figcaption>${credit}
  </figure>`;
}

/* ---------- CSV ---------- */
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function parseDate(s) {
  s = String(s || "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2]);
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

function parseTime(min, sec, lapTime, totalSec) {
  const mi = parseFloat(min), se = parseFloat(sec);
  if (isFinite(se)) return (isFinite(mi) ? mi : 0) * 60 + se;
  const ts = parseFloat(totalSec);
  if (isFinite(ts)) return ts;
  const m = String(lapTime || "").match(/^(\d+):(\d+(?:\.\d+)?)$/);
  return m ? +m[1] * 60 + +m[2] : NaN;
}

async function loadLaps() {
  const res = await fetch(DATA_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Couldn't load ${DATA_URL} (HTTP ${res.status}).`);
  const rows = parseCSV(await res.text());
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name) => head.indexOf(name);
  const need = ["racer", "track", "car"];
  const missing = need.filter((n) => col(n) < 0);
  if (missing.length) throw new Error(`lap-times.csv is missing column(s): ${missing.join(", ")}. Export the "Lap Times" tab from the spreadsheet.`);

  const get = (r, name) => (col(name) >= 0 ? (r[col(name)] ?? "").trim() : "");
  const bad = new Set(["", "unknown id", "not on students tab", "#n/a"]);
  return rows.slice(1).map((r, i) => {
    const time = parseTime(get(r, "min"), get(r, "sec"), get(r, "lap time"), get(r, "total sec"));
    return {
      id: i,
      date: parseDate(get(r, "date")),
      racer: get(r, "racer"),
      track: get(r, "track"),
      car: get(r, "car"),
      setting: get(r, "setting") || "—",
      clean: /^(true|yes|y|1|x|✓)$/i.test(get(r, "clean lap")),
      time,
    };
  }).filter((l) => !bad.has(l.racer.toLowerCase()) && !bad.has(l.track.toLowerCase()) && !bad.has(l.car.toLowerCase()) && isFinite(l.time) && l.time > 0);
}

/* ---------- Ranking ---------- */
// Best clean lap per racer from a list of laps, fastest first.
function bestPerRacer(laps) {
  const best = new Map();
  for (const l of laps) {
    if (!l.clean) continue;
    const cur = best.get(l.racer);
    if (!cur || l.time < cur.time) best.set(l.racer, l);
  }
  return [...best.values()].sort((a, b) => a.time - b.time);
}
const uniq = (arr) => [...new Set(arr)].sort((a, b) => a.localeCompare(b));

/* ---------- Shared chrome ---------- */
function renderFooter(laps) {
  const dates = laps.map((l) => l.date).filter(Boolean);
  const latest = dates.length ? new Date(Math.max(...dates)) : null;
  $("#footer").innerHTML =
    `Clean laps only count toward rankings. ${latest ? `Latest lap logged ${esc(fmtDate(latest))}.` : ""}<br>` +
    `Brashear High School Innovation Lab &middot; Earn sim time by finishing classwork and showing PBIS expectations.`;
}
function showError(err) {
  $("#app").innerHTML = `<div class="error"><strong>Data didn't load.</strong> ${esc(err.message)}<br>
  If you're opening the file straight from your computer, the browser blocks it: view the site on GitHub Pages instead.</div>`;
}
function stats(items) {
  return `<div class="stats">${items.map(([v, l]) => `<div class="stat"><div class="stat-value">${esc(v)}</div><div class="stat-label">${esc(l)}</div></div>`).join("")}</div>`;
}
function emptyState(title, body) {
  return `<div class="empty-state"><strong>${esc(title)}</strong>${esc(body)}</div>`;
}

/* ---------- Page: Leaderboard ---------- */
function pageLeaderboard(laps) {
  const clean = laps.filter((l) => l.clean);
  const tracks = uniq(clean.map((l) => l.track));
  const app = $("#app");

  if (!tracks.length) {
    app.innerHTML = emptyState("No clean laps yet", "Once laps are logged, the leaderboard shows up here.");
    return;
  }

  // Default: track of the most recent clean lap.
  const recent = [...clean].sort((a, b) => (b.date || 0) - (a.date || 0) || b.id - a.id)[0];
  const params = new URLSearchParams(location.hash.slice(1));
  const state = {
    track: tracks.includes(params.get("track")) ? params.get("track") : recent.track,
    car: params.get("car") || "",
    setting: params.get("setting") || "",
  };

  app.innerHTML = `
    ${stats([[clean.length, "Clean laps"], [uniq(clean.map((l) => l.racer)).length, "Racers"], [tracks.length, "Tracks raced"], [uniq(clean.map((l) => l.car)).length, "Cars driven"]])}
    <div class="filters">
      <div><label for="f-track">Track</label><select id="f-track"></select></div>
      <div><label for="f-car">Car</label><select id="f-car"></select></div>
      <div><label for="f-setting">Assist preset</label><select id="f-setting"></select></div>
    </div>
    <div id="board"></div>`;

  const fTrack = $("#f-track"), fCar = $("#f-car"), fSet = $("#f-setting");
  fTrack.innerHTML = tracks.map((t) => `<option>${esc(t)}</option>`).join("");

  function fillOptions() {
    const onTrack = clean.filter((l) => l.track === state.track);
    const cars = uniq(onTrack.map((l) => l.car));
    const sets = uniq(onTrack.map((l) => l.setting));
    if (state.car && !cars.includes(state.car)) state.car = "";
    if (state.setting && !sets.includes(state.setting)) state.setting = "";
    fCar.innerHTML = `<option value="">All cars</option>` + cars.map((c) => `<option>${esc(c)}</option>`).join("");
    fSet.innerHTML = `<option value="">All presets</option>` + sets.map((s) => `<option>${esc(s)}</option>`).join("");
    fTrack.value = state.track; fCar.value = state.car; fSet.value = state.setting;
  }

  function draw() {
    fillOptions();
    const p = new URLSearchParams();
    p.set("track", state.track);
    if (state.car) p.set("car", state.car);
    if (state.setting) p.set("setting", state.setting);
    history.replaceState(null, "", "#" + p.toString());

    const pool = clean.filter((l) => l.track === state.track && (!state.car || l.car === state.car) && (!state.setting || l.setting === state.setting));
    const ranked = bestPerRacer(pool);
    const board = $("#board");
    if (!ranked.length) { board.innerHTML = emptyState("No clean laps for this combo", "Try another car or preset."); return; }
    const lead = ranked[0].time;

    const spot = (i, cls) => {
      const l = ranked[i];
      if (!l) return `<div class="podium-spot ${cls} empty"><div class="pos">P${i + 1}</div><span class="name">Open</span><div class="time">—:——.———</div><div class="car">&nbsp;</div><div class="block">${i + 1}</div></div>`;
      return `<div class="podium-spot ${cls}"><div class="pos">P${i + 1}</div>
        <a class="name" href="${racerUrl(l.racer)}">${esc(l.racer)}</a>
        <div class="time">${fmtTime(l.time)}</div>
        <div class="car">${esc(l.car)}</div>
        <div class="block">${i + 1}</div></div>`;
    };

    board.innerHTML = `
      <a href="${carUrl(state.car || ranked[0].car)}" aria-label="${esc(state.car || ranked[0].car)}" style="display:block">${carPhoto(state.car || ranked[0].car, "car-banner", false, true)}</a>
      <div class="podium">${spot(0, "p1")}${spot(1, "p2")}${spot(2, "p3")}</div>
      <div class="table-wrap"><table>
        <thead><tr><th>Pos</th><th>Racer</th><th class="num">Best lap</th><th class="num">Gap</th><th class="hide-sm">Car</th><th class="hide-sm">Preset</th><th class="hide-sm">Date</th></tr></thead>
        <tbody>${ranked.map((l, i) => `
          <tr class="pos-${i + 1}">
            <td class="pos-cell"><span class="pos-badge">${i + 1}</span></td>
            <td><a class="racer-link" href="${racerUrl(l.racer)}">${esc(l.racer)}</a></td>
            <td class="num time-cell">${fmtTime(l.time)}</td>
            <td class="num gap">${fmtGap(l.time - lead)}</td>
            <td class="hide-sm"><a class="muted" href="${carUrl(l.car)}">${esc(l.car)}</a></td>
            <td class="hide-sm"><span class="tag">${esc(l.setting)}</span></td>
            <td class="hide-sm muted">${esc(fmtDate(l.date))}</td>
          </tr>`).join("")}</tbody>
      </table></div>`;
  }

  fTrack.onchange = () => { state.track = fTrack.value; draw(); };
  fCar.onchange = () => { state.car = fCar.value; draw(); };
  fSet.onchange = () => { state.setting = fSet.value; draw(); };
  draw();
}

/* ---------- Page: Track Records ---------- */
function pageRecords(laps) {
  const clean = laps.filter((l) => l.clean);
  const tracks = uniq(clean.map((l) => l.track));
  const app = $("#app");
  if (!tracks.length) { app.innerHTML = emptyState("No records yet", "The first clean lap on a track sets its record."); return; }

  const holders = new Map();
  const cards = tracks.map((t) => {
    const onTrack = clean.filter((l) => l.track === t);
    const rec = bestPerRacer(onTrack)[0];
    holders.set(rec.racer, (holders.get(rec.racer) || 0) + 1);
    const byCar = uniq(onTrack.map((l) => l.car))
      .map((c) => bestPerRacer(onTrack.filter((l) => l.car === c))[0])
      .sort((a, b) => a.time - b.time);
    return `<article class="card">
      <a href="${carUrl(rec.car)}" aria-label="${esc(rec.car)}">${carPhoto(rec.car, "car-card", false, true)}</a>
      <h3>${esc(t)}</h3>
      <div class="meta">${onTrack.length} clean lap${onTrack.length === 1 ? "" : "s"} &middot; ${uniq(onTrack.map((l) => l.racer)).length} racer${uniq(onTrack.map((l) => l.racer)).length === 1 ? "" : "s"}</div>
      <div class="record-time">${fmtTime(rec.time)}</div>
      <div class="holder"><a class="racer-link" href="${racerUrl(rec.racer)}">${esc(rec.racer)}</a></div>
      <div class="meta">${esc(rec.car)} &middot; ${esc(rec.setting)} &middot; ${esc(fmtDate(rec.date))}</div>
      ${byCar.length > 1 ? `<div class="by-car">${byCar.map((l) => `<div class="by-car-row"><span>${esc(l.car)} &middot; ${esc(l.racer)}</span><span class="time-cell">${fmtTime(l.time)}</span></div>`).join("")}</div>` : ""}
      <div style="margin-top:12px"><a href="index.html#track=${encodeURIComponent(t)}">Full leaderboard &rarr;</a></div>
    </article>`;
  });

  const topHolder = [...holders.entries()].sort((a, b) => b[1] - a[1])[0];
  app.innerHTML = `
    ${stats([[tracks.length, "Tracks with records"], [clean.length, "Clean laps"], [topHolder ? topHolder[0] : "—", `Most records (${topHolder ? topHolder[1] : 0})`]])}
    <div class="cards">${cards.join("")}</div>`;
}

/* ---------- Page: Racers ---------- */
function pageRacers(laps) {
  const app = $("#app");
  const name = new URLSearchParams(location.search).get("r");
  const clean = laps.filter((l) => l.clean);

  // Track records held, for badges.
  const recordsHeld = new Map();
  for (const t of uniq(clean.map((l) => l.track))) {
    const rec = bestPerRacer(clean.filter((l) => l.track === t))[0];
    recordsHeld.set(rec.racer, (recordsHeld.get(rec.racer) || 0) + 1);
  }

  if (!name) {
    const racers = uniq(laps.map((l) => l.racer));
    if (!racers.length) { app.innerHTML = emptyState("No racers yet", "Racers appear here after their first lap."); return; }
    const tiles = racers.map((r) => {
      const mine = laps.filter((l) => l.racer === r);
      return { r, laps: mine.length, tracks: uniq(mine.map((l) => l.track)).length, recs: recordsHeld.get(r) || 0 };
    }).sort((a, b) => b.recs - a.recs || b.laps - a.laps || a.r.localeCompare(b.r));

    app.innerHTML = `
      <h1 class="page-title">The <em>Grid</em></h1>
      <p class="lede">Every Bulls racer. Tap a name to see personal bests and recent laps.</p>
      <div class="filters"><div><label for="q">Find a racer</label><input type="search" id="q" placeholder="Type a name…" autocomplete="off"></div></div>
      <div class="racer-grid" id="grid"></div>`;
    const draw = (q) => {
      const list = tiles.filter((t) => t.r.toLowerCase().includes(q.toLowerCase()));
      $("#grid").innerHTML = list.length ? list.map((t) => `
        <a class="racer-tile" href="${racerUrl(t.r)}">
          <div class="name">${esc(t.r)}</div>
          <div class="sub">${t.laps} lap${t.laps === 1 ? "" : "s"} &middot; ${t.tracks} track${t.tracks === 1 ? "" : "s"}</div>
          ${t.recs ? `<div class="trophies">&#9733; ${t.recs} track record${t.recs === 1 ? "" : "s"}</div>` : ""}
        </a>`).join("") : emptyState("No match", "Check the spelling of the name.");
    };
    $("#q").oninput = (e) => draw(e.target.value);
    draw("");
    return;
  }

  const mine = laps.filter((l) => l.racer === name);
  document.title = `${name} · Brashear Bulls Sim Racing`;
  if (!mine.length) {
    app.innerHTML = `<a class="back-link" href="racers.html">&larr; All racers</a>${emptyState("Racer not found", "No laps logged under that name.")}`;
    return;
  }

  // Personal best per track + car, with rank on that combo.
  const combos = new Map();
  for (const l of mine.filter((l) => l.clean)) {
    const k = l.track + "\u0000" + l.car;
    if (!combos.has(k) || l.time < combos.get(k).time) combos.set(k, l);
  }
  const pbs = [...combos.values()].map((pb) => {
    const field = bestPerRacer(clean.filter((l) => l.track === pb.track && l.car === pb.car));
    return { ...pb, rank: field.findIndex((l) => l.racer === name) + 1, of: field.length };
  }).sort((a, b) => a.track.localeCompare(b.track) || a.time - b.time);

  const recent = [...mine].sort((a, b) => (b.date || 0) - (a.date || 0) || b.id - a.id).slice(0, 10);
  const wins = pbs.filter((p) => p.rank === 1).length;

  app.innerHTML = `
    <a class="back-link" href="racers.html">&larr; All racers</a>
    <div class="profile-head">
      <div class="helmet">${esc(initials(name))}</div>
      <div><h1 class="page-title" style="margin:0">${esc(name)}</h1>
      ${recordsHeld.get(name) ? `<span class="tag yellow">&#9733; ${recordsHeld.get(name)} track record${recordsHeld.get(name) === 1 ? "" : "s"}</span>` : ""}</div>
    </div>
    ${stats([[mine.length, "Laps logged"], [mine.filter((l) => l.clean).length, "Clean laps"], [uniq(mine.map((l) => l.track)).length, "Tracks"], [wins, "P1 combos"]])}
    <h2 class="section-title">Personal bests</h2>
    ${pbs.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Track</th><th class="hide-sm">Car</th><th class="num">PB</th><th class="num">Rank</th><th class="hide-sm">Preset</th></tr></thead>
      <tbody>${pbs.map((p) => `<tr class="${p.rank <= 3 ? "pos-" + p.rank : ""}">
        <td><a class="racer-link" href="index.html#track=${encodeURIComponent(p.track)}&car=${encodeURIComponent(p.car)}">${esc(p.track)}</a><div class="muted show-sm" style="font-size:13px">${esc(p.car)}</div></td>
        <td class="hide-sm muted">${esc(p.car)}</td>
        <td class="num time-cell">${fmtTime(p.time)}</td>
        <td class="num"><span class="pos-badge" style="font-family:var(--display);font-weight:800;font-style:italic">P${p.rank}</span> <span class="muted">/ ${p.of}</span></td>
        <td class="hide-sm"><span class="tag">${esc(p.setting)}</span></td>
      </tr>`).join("")}</tbody></table></div>` : emptyState("No clean laps yet", "Keep it on the track!")}
    <h2 class="section-title">Recent laps</h2>
    <div class="table-wrap"><table>
      <thead><tr><th>Date</th><th>Track</th><th class="hide-sm">Car</th><th class="num">Lap</th><th></th></tr></thead>
      <tbody>${recent.map((l) => `<tr>
        <td class="muted">${esc(fmtDate(l.date))}</td>
        <td>${esc(l.track)}</td>
        <td class="hide-sm muted">${esc(l.car)}</td>
        <td class="num time-cell">${fmtTime(l.time)}</td>
        <td>${l.clean ? "" : `<span class="tag red">Invalid</span>`}</td>
      </tr>`).join("")}</tbody></table></div>`;
}

/* ---------- Page: Cars ---------- */
function carUrl(name) {
  return `cars.html?c=${encodeURIComponent(name)}`;
}
function pageCars(laps) {
  const app = $("#app");
  const name = new URLSearchParams(location.search).get("c");
  const clean = laps.filter((l) => l.clean);

  if (!name) {
    // Every car that has laps, plus any listed in data/cars.csv.
    const cars = uniq([...laps.map((l) => l.car), ...[...CAR_PHOTOS.values()].map((v) => v.name)].filter(Boolean));
    app.innerHTML = `
      <h1 class="page-title">The <em>Garage</em></h1>
      <p class="lede">Every car in the Bulls garage. Tap a car to see the tracks it has run and the records set in it.</p>
      ${cars.length ? `<div class="car-grid">${cars.map((c) => {
        const mine = clean.filter((l) => l.car === c);
        const best = bestPerRacer(mine)[0];
        const tracks = uniq(mine.map((l) => l.track)).length;
        return `<a class="car-tile" href="${carUrl(c)}">
          ${carPhoto(c, "car-thumb", true, true)}
          <div class="car-tile-body">
            <div class="name">${esc(c)}</div>
            <div class="sub">${tracks} track${tracks === 1 ? "" : "s"} &middot; ${mine.length} clean lap${mine.length === 1 ? "" : "s"}</div>
            ${best ? `<div class="sub">Fastest: <span class="time-cell" style="color:var(--yellow)">${fmtTime(best.time)}</span> &middot; ${esc(best.track)}</div>` : `<div class="sub">No laps yet</div>`}
          </div>
        </a>`;
      }).join("")}</div>` : emptyState("No cars yet", "Cars show up here once laps are logged.")}`;
    return;
  }

  document.title = `${name} · Brashear Bulls Sim Racing`;
  const mine = clean.filter((l) => l.car === name);
  const info = CAR_PHOTOS.get(name.toLowerCase());
  const tracks = uniq(mine.map((l) => l.track));
  const holders = new Map();

  const trackCards = tracks.map((t) => {
    const field = bestPerRacer(mine.filter((l) => l.track === t));
    const rec = field[0];
    holders.set(rec.racer, (holders.get(rec.racer) || 0) + 1);
    return `<article class="card">
      <h3>${esc(t)}</h3>
      <div class="meta">${field.length} racer${field.length === 1 ? "" : "s"} in this car</div>
      <div class="record-time">${fmtTime(rec.time)}</div>
      <div class="holder"><a class="racer-link" href="${racerUrl(rec.racer)}">${esc(rec.racer)}</a></div>
      <div class="meta">${esc(rec.setting)} &middot; ${esc(fmtDate(rec.date))}</div>
      ${field.length > 1 ? `<div class="by-car">${field.slice(0, 5).map((l, i) => `
        <div class="by-car-row"><span>P${i + 1} &middot; <a class="racer-link" href="${racerUrl(l.racer)}">${esc(l.racer)}</a></span><span class="time-cell">${fmtTime(l.time)}</span></div>`).join("")}
        ${field.length > 5 ? `<div class="by-car-row"><span>+ ${field.length - 5} more</span><span></span></div>` : ""}</div>` : ""}
      <div style="margin-top:12px"><a href="index.html#track=${encodeURIComponent(t)}&car=${encodeURIComponent(name)}">Full leaderboard &rarr;</a></div>
    </article>`;
  });

  app.innerHTML = `
    <a class="back-link" href="cars.html">&larr; All cars</a>
    ${carPhoto(name, "car-banner no-caption", true)}
    <h1 class="page-title" style="font-size:clamp(28px,5vw,44px)">${esc(name)}</h1>
    ${info && info.description ? `<p class="lede">${esc(info.description)}</p>` : ""}
    ${stats([[tracks.length, "Tracks raced"], [mine.length, "Clean laps"], [uniq(mine.map((l) => l.racer)).length, "Drivers"]])}
    <h2 class="section-title">Records by track</h2>
    ${trackCards.length ? `<div class="cards">${trackCards.join("")}</div>` : emptyState("No laps in this car yet", "Records appear after the first clean lap.")}`;
}

/* ---------- Boot ---------- */
(async function () {
  const page = document.body.dataset.page;
  try {
    const [laps] = await Promise.all([loadLaps(), loadCarPhotos()]);
    renderFooter(laps);
    ({ leaderboard: pageLeaderboard, records: pageRecords, racers: pageRacers, cars: pageCars })[page](laps);
  } catch (err) {
    console.error(err);
    showError(err);
  }
})();
