"use strict";
const AREAS = {
  "easy-hop": ["Close to Ballard", "10–25 min"],
  "west-seattle": ["West Seattle", "20–35 min"],
  "eastside-nearby": ["Eastside & nearby", "30–60 min"],
  "day-trip": ["Day trips", "1–2 hours"]
};
const CATS = {
  music: ["Music", '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'],
  show: ["Shows and comedy", '<path d="M4 5h16v7a8 8 0 0 1-16 0z"/><path d="M8.5 9.5h.01M15.5 9.5h.01M9 13.5c1.8 1.8 4.2 1.8 6 0"/>'],
  "class": ["Classes and talks", '<path d="m4 20 1-4L16 5l3 3L8 19z"/><path d="m14 7 3 3"/>'],
  market: ["Markets", '<path d="M5 9h14l-1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>'],
  tasting: ["Food and drink", '<path d="M7 3h10l-.6 6a4.4 4.4 0 0 1-8.8 0zM12 13.5V20M8.5 20.5h7"/>'],
  community: ["Community and outdoors", '<path d="m12 3 5 7h-3l4 6H6l4-6H7zM12 16v5"/>']
};
const STORE = "this_week_pnw_saved_v1";
const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Dates are plain YYYY-MM-DD strings in Pacific Time, so they sort and compare correctly.
function pacificNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour + p.minute / 60, dst: p.timeZoneName === "PDT" };
}
const noon = iso => new Date(iso + "T12:00:00Z");
const addDays = (iso, n) => { const d = noon(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fmt = (iso, o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(noon(iso));

let data, today, week, events = [];
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem(STORE) || "[]")); } catch (e) {}
const state = { day: "all", area: "all", cat: "all", q: "" };

const persist = () => { try { localStorage.setItem(STORE, JSON.stringify([...saved])); } catch (e) {} };
const near = iso => iso === today ? "Today" : iso === addDays(today, 1) ? "Tomorrow" : "";
const isWeekend = iso => [5, 6, 0].includes(noon(iso).getUTCDay());
const onDay = (ev, d) => d === "all" || ev.days.some(x => d === "weekend" ? isWeekend(x) : x === d);
const daysText = ev => ev.days.length > 3
  ? `${fmt(ev.days[0], { weekday: "short", month: "short", day: "numeric" })} to ${fmt(ev.days.at(-1), { weekday: "short", month: "short", day: "numeric" })}`
  : ev.days.map(d => fmt(d, { weekday: "short", month: "short", day: "numeric" })).join(", ");
const savedEvents = () => events.filter(e => saved.has(e.id));
const plural = n => `${n} ${n === 1 ? "event" : "events"}`;

function matches(ev, skip) {
  if (skip !== "day" && !onDay(ev, state.day)) return false;
  if (skip !== "area" && state.area !== "all" && ev.area !== state.area) return false;
  if (skip !== "cat" && state.cat !== "all" && ev.category !== state.cat) return false;
  const q = state.q.trim().toLowerCase();
  return !q || [ev.title, ev.venue, ev.why, ev.tickets].join(" ").toLowerCase().includes(q);
}
const count = (key, test) => events.filter(e => matches(e, key) && test(e)).length;
const save = ev => { const on = saved.has(ev.id); return `<button type="button" class="save" data-save="${ev.id}" aria-pressed="${on}" aria-label="Save ${esc(ev.title)}">${MARK}</button>`; };
const link = ev => `<a href="${esc(ev.url)}" target="_blank" rel="noopener noreferrer">${esc(ev.title)}</a>`;

function row(ev, day) {
  const also = ev.days.filter(d => d !== day);
  const map = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(ev.venue + (/seattle/i.test(ev.venue) ? "" : ", WA"));
  return `<li class="event" id="event-${ev.id}" data-area="${ev.area}">
    <div class="icon"><svg viewBox="0 0 24 24" role="img" aria-label="${CATS[ev.category][0]}">${CATS[ev.category][1]}</svg></div>
    <div><h3>${link(ev)}</h3>
      <p class="time">${esc(ev.time === "Check venue" ? "Check venue for time" : ev.time)}</p>
      <p class="place"><a href="${esc(map)}" target="_blank" rel="noopener noreferrer" aria-label="Map: ${esc(ev.venue)}">${esc(ev.venue)}</a></p>
      <p class="why">${esc(ev.why)}</p>
    </div>${save(ev)}
    <div class="facts"><span class="price">${esc(ev.tickets === "Check venue" ? "Check venue for price" : ev.tickets)}</span><span class="in">${esc(AREAS[ev.area][0])}</span>${also.length ? `<span>${also.length > 3 ? `On ${also.length} other days` : "Also " + also.map(d => fmt(d, { weekday: "short" })).join(", ")}</span>` : ""}${ev.direct ? "" : '<span class="check">Confirm details</span>'}</div></li>`;
}

function render() {
  $("days").innerHTML = week.map(d => `<button type="button" class="day" data-day="${d}" aria-pressed="${state.day === d}" aria-label="${near(d) ? near(d) + ", " : ""}${fmt(d, { weekday: "long", month: "long", day: "numeric" })}, ${plural(count("day", e => onDay(e, d)))}"><span>${d === today ? "Today" : fmt(d, { weekday: "short" })}</span><b>${+d.slice(8)}</b></button>`).join("");
  $("spans").innerHTML = [["all", "Whole week"], ["weekend", "Fri to Sun"]].map(([k, t]) => `<button type="button" class="span" data-day="${k}" aria-pressed="${state.day === k}">${t}</button>`).join("");

  const picks = data.topPicks.map(id => events.find(e => e.id === id)).filter(Boolean).slice(0, 3);
  $("picks").hidden = !picks.length;
  $("picksList").innerHTML = picks.map(ev => `<article class="pick" data-area="${ev.area}"><p class="when">${near(ev.days[0]) || fmt(ev.days[0], { weekday: "long", month: "short", day: "numeric" })}<br>${esc(ev.time)}</p><h3><a href="#event-${ev.id}" data-find="${ev.id}">${esc(ev.title)}</a></h3><p class="where">${esc(ev.venue)}</p>${save(ev)}</article>`).join("");

  $("areas").innerHTML = Object.entries(AREAS).map(([k, [name, drive]]) => `<button type="button" class="area" data-area="${k}" data-pick-area aria-pressed="${state.area === k}"><b>${esc(name)}</b><span>${drive}, ${plural(count("area", e => e.area === k))}</span></button>`).join("");
  $("cat").innerHTML = `<option value="all">Any type of event</option>` + Object.entries(CATS).map(([k, [name]]) => { const n = count("cat", e => e.category === k); return `<option value="${k}" ${n || state.cat === k ? "" : "disabled"}>${name} (${n})</option>`; }).join("");
  $("cat").value = state.cat;

  // Each event sits under the first day it matches.
  const list = events.filter(e => matches(e));
  const first = e => e.days.find(d => onDay({ days: [d] }, state.day));
  $("count").textContent = plural(list.length) + (state.day === "all" ? " this week" : state.day === "weekend" ? " Friday to Sunday" : ` on ${fmt(state.day, { weekday: "long" })}`);
  $("clear").hidden = state.day === "all" && state.area === "all" && state.cat === "all" && !state.q;
  $("agenda").innerHTML = week.map(d => {
    const g = list.filter(e => first(e) === d);
    return g.length ? `<section class="group"><div class="date"><h2>${near(d) || fmt(d, { weekday: "long" })}</h2><span>${near(d) ? fmt(d, { weekday: "short" }) + ", " : ""}${fmt(d, { month: "short", day: "numeric" })}</span></div><ul class="list">${g.map(e => row(e, d)).join("")}</ul></section>` : "";
  }).join("") || '<div class="empty"><p>Nothing matches yet. Try another day or a wider area.</p><button type="button" class="text-btn" data-clear>Clear filters</button></div>';
  renderSaved();
}
function renderSaved() {
  const s = savedEvents();
  $("savedCount").textContent = s.length;
  $("savedFoot").hidden = !s.length;
  $("savedList").innerHTML = s.map(ev => `<div class="sheet-item"><div>${link(ev)}<br><strong>${esc(daysText(ev))}</strong><br>${esc(ev.time)}<br>${esc(ev.venue)}</div>${save(ev)}</div>`).join("") || "<p>Tap the bookmark on any event to keep it here. Your list stays on this device.</p>";
}
function clearFilters() { Object.assign(state, { day: "all", area: "all", cat: "all", q: "" }); $("q").value = ""; render(); }
const stuckTop = () => parseFloat(getComputedStyle($("week")).top) || 0;
const smooth = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

document.addEventListener("click", e => {
  const b = e.target.closest("button, [data-find]"); if (!b) return;
  const d = b.dataset;
  if (d.day) {
    state.day = state.day === d.day ? "all" : d.day; render();
    document.querySelector(`button[data-day="${d.day}"]`).focus({ preventScroll: true });
    // When the week bar is stuck to the top, bring the new results into view.
    const bar = $("week").getBoundingClientRect(), top = $("agenda").getBoundingClientRect().top;
    if (scrollY > $("agenda").offsetTop - innerHeight * .6) scrollTo({ top: scrollY + top - bar.height + Math.max(0, -stuckTop()) - 14, behavior: smooth() });
  } else if ("pickArea" in d) { state.area = state.area === d.area ? "all" : d.area; render(); document.querySelector(`[data-pick-area][data-area="${d.area}"]`).focus({ preventScroll: true }); }
  else if (d.save) {
    saved.has(d.save) ? saved.delete(d.save) : saved.add(d.save); persist();
    const on = saved.has(d.save);
    document.querySelectorAll(`main [data-save="${d.save}"]`).forEach(x => x.setAttribute("aria-pressed", on));
    renderSaved(); if ($("saved").open) $("closeSaved").focus();
  } else if (d.find) {
    e.preventDefault(); clearFilters();
    const c = $("event-" + d.find); c.style.scrollMarginTop = $("week").offsetHeight + stuckTop() + 16 + "px";
    c.scrollIntoView({ behavior: smooth(), block: "start" }); c.classList.add("found"); setTimeout(() => c.classList.remove("found"), 1900);
    c.querySelector("a").focus({ preventScroll: true });
  } else if ("clear" in d) clearFilters();
});
$("clear").onclick = clearFilters;
$("q").addEventListener("input", e => { state.q = e.target.value; render(); });
$("cat").onchange = e => { state.cat = e.target.value; render(); };
$("openSaved").onclick = () => $("saved").showModal();
$("closeSaved").onclick = () => $("saved").close();
$("saved").onclick = e => { if (e.target === $("saved")) $("saved").close(); };
$("clearSaved").onclick = () => { savedEvents().forEach(v => saved.delete(v.id)); persist(); render(); };
const canShare = !!navigator.share && matchMedia("(pointer: coarse)").matches;
$("share").textContent = canShare ? "Share list" : "Copy list";
$("share").onclick = async e => {
  const b = e.currentTarget, text = "This Week PNW\n\n" + savedEvents().map(v => `${v.title}\n${daysText(v)}, ${v.time}\n${v.venue} (${v.tickets})\n${v.url}`).join("\n\n");
  if (canShare) { try { await navigator.share({ text }); } catch (err) {} return; }
  try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch (err) { b.textContent = "Couldn't copy"; }
  setTimeout(() => { b.textContent = "Copy list"; }, 1600);
};

// Match the header sky to the real sunrise and sunset in Seattle (within a few minutes).
function setSky({ date, hour, dst }) {
  const n = Math.round((noon(date) - Date.UTC(+date.slice(0, 4), 0, 0, 12)) / 864e5);
  const decl = -23.44 * Math.cos(2 * Math.PI * (n + 10) / 365) * Math.PI / 180;
  const half = Math.acos(-Math.tan(47.67 * Math.PI / 180) * Math.tan(decl)) * 12 / Math.PI;
  const mid = 12.15 + (dst ? 1 : 0), rise = mid - half, set = mid + half;
  const sky = hour < rise - .8 || hour > set + .8 ? "night" : hour < rise + 1 ? "dawn" : hour > set - 1.25 ? "sunset" : "day";
  const art = $("art");
  if (art.dataset.sky === sky) return;
  document.body.dataset.sky = art.dataset.sky = sky;
  art.classList.remove("ready");
  art.onload = () => art.classList.add("ready");
  art.sizes = "max(100vw, 680px)";
  art.srcset = [1400, 2100, 3061].map(w => `art/${sky}-${w}.webp ${w}w`).join(", ");
  document.querySelector('meta[name="theme-color"]').content = { day: "#1E5F8C", dawn: "#22375A", sunset: "#3E3A60", night: "#0B1D3D" }[sky];
}
// Minutes after midnight for the first time mentioned, so each day reads in order. Unknown times go last.
function startOf(ev) {
  const m = ev.time.match(/(\d{1,2}):(\d{2})/); if (!m) return 9999;
  const half = ev.time.slice(m.index).match(/[AP]M/);
  return (m[1] % 12) * 60 + +m[2] + (half && half[0] === "PM" ? 720 : 0);
}
function setWindow() {
  const now = pacificNow(); today = now.date; setSky(now);
  week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  events = data.events.slice().sort((a, b) => startOf(a) - startOf(b)).map(e => ({ ...e, days: e.dates.filter(d => week.includes(d)) })).filter(e => e.days.length && /^https:\/\//.test(e.url));
  const short = data.coversThrough < week[6];
  $("notice").hidden = !short;
  if (short) $("notice").textContent = `Events are only in through ${fmt(data.coversThrough, { weekday: "long", month: "long", day: "numeric" })} so far. Later days fill in with the next update.`;
  $("foot").textContent = `Updated ${fmt(data.updated, { weekday: "long", month: "long", day: "numeric" })}. Times and prices change, so check the event's page before you go.`;
  if (!["all", "weekend"].includes(state.day) && !week.includes(state.day)) state.day = "all";
  render();
}
setSky(pacificNow());
fetch("events.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => { data = d; setWindow(); document.addEventListener("visibilitychange", () => { if (document.hidden) return; const n = pacificNow(); n.date !== today ? setWindow() : setSky(n); }); })
  .catch(() => { $("agenda").innerHTML = '<div class="empty"><p>The events didn\'t load. Check your connection, then refresh the page.</p></div>'; });
