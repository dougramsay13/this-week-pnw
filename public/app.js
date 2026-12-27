"use strict";
const AREAS = {
  "easy-hop": "Easy Hop from Ballard",
  "west-seattle": "West Seattle & South",
  "eastside-nearby": "Eastside & Nearby",
  "day-trip": "Day Trip (1–2 hrs)"
};
const BADGE = { "easy-hop": "easy-hop", "west-seattle": "west-seattle", "eastside-nearby": "worth-drive", "day-trip": "day-trip" };
const CATS = { music: "🎵 Music", show: "🎭 Shows & Comedy", "class": "🎨 Classes", market: "🛍️ Markets", tasting: "🍷 Food & Drink", community: "🌲 Community & Outdoors" };
const STORE = "this_week_pnw_saved_v1";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Dates are plain YYYY-MM-DD strings in Pacific Time, so they sort and compare correctly.
function pacificToday() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fmt = (iso, o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(iso + "T12:00:00Z"));

let data, today, week, events = [];
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem(STORE) || "[]")); } catch (e) {}
const state = { day: "all", area: "all", cat: "all", saved: false, q: "" };

const persist = () => { try { localStorage.setItem(STORE, JSON.stringify([...saved])); } catch (e) {} };
const dayName = iso => iso === today ? "Today" : iso === addDays(today, 1) ? "Tomorrow" : fmt(iso, { weekday: "short" });
const isWeekend = iso => [5, 6, 0].includes(new Date(iso + "T12:00:00Z").getUTCDay());
const onDay = (ev, d) => d === "all" || ev.days.some(x => d === "weekend" ? isWeekend(x) : x === d);
const daysText = ev => ev.days.map(d => fmt(d, { weekday: "short", month: "short", day: "numeric" })).join(", ");
const savedEvents = () => events.filter(e => saved.has(e.id));

function matches(ev, skip) {
  if (skip !== "day" && !onDay(ev, state.day)) return false;
  if (skip !== "area" && state.area !== "all" && ev.area !== state.area) return false;
  if (skip !== "cat" && state.cat !== "all" && ev.category !== state.cat) return false;
  if (state.saved && !saved.has(ev.id)) return false;
  const q = state.q.trim().toLowerCase();
  return !q || [ev.title, ev.venue, ev.why, ev.tickets].join(" ").toLowerCase().includes(q);
}

function pills(el, key, label, opts, test) {
  $(el).innerHTML = `<span class="filter-label">${label}</span>` + opts.map(([k, text]) => {
    const n = events.filter(e => matches(e, key) && test(e, k)).length;
    const on = state[key] === k;
    return `<button type="button" class="pill ${on ? "active" : ""}" aria-pressed="${on}" ${key === "area" && k !== "all" ? `data-tier="${BADGE[k]}"` : ""} data-key="${key}" data-val="${k}">${esc(text)} <span class="count">(${n})</span></button>`;
  }).join("");
}

const star = (ev, text) => { const on = saved.has(ev.id); return `<button type="button" class="btn-sm btn-star ${on ? "starred" : ""}" data-star="${ev.id}" aria-pressed="${on}" aria-label="${on ? "Remove from" : "Save to"} shortlist: ${esc(ev.title)}">${on ? "★" : "☆"}${text ? (on ? " Saved" : " Save") : ""}</button>`; };

function card(ev) {
  const badges = ev.days.map(d => `<span class="badge ${d === today ? "badge-today" : d === addDays(today, 1) ? "badge-tomorrow" : "badge-day"}">${dayName(d)}</span>`).join("");
  return `<article class="card" id="card-${ev.id}">
    <div class="badges">${badges}<span class="badge badge-${BADGE[ev.area]}">${esc(AREAS[ev.area])}</span><span class="badge badge-cat">${CATS[ev.category]}</span>${ev.direct ? "" : '<span class="badge badge-confirm">Confirm details</span>'}</div>
    <h3 class="card-title"><a href="${esc(ev.url)}" target="_blank" rel="noopener noreferrer">${esc(ev.title)}</a></h3>
    <div class="card-when">${esc(ev.time)}</div>
    <div class="card-venue">${esc(ev.venue)}</div>
    <p class="card-why">${esc(ev.why)}</p>
    <div class="card-footer"><span class="ticket-pill">${esc(ev.tickets)}</span><div class="btn-row"><button type="button" class="btn-sm" data-copy="${esc(ev.venue)}">Copy venue</button>${star(ev)}</div></div>
  </article>`;
}

function render() {
  const picks = data.topPicks.map(id => events.find(e => e.id === id)).filter(Boolean).slice(0, 3);
  $("topPicks").hidden = !picks.length;
  $("topPicksGrid").innerHTML = picks.map(ev => `<div class="top-pick-card"><div><p class="top-pick-title">${esc(ev.title)}</p><div class="top-pick-meta">${esc(daysText(ev))} · ${esc(ev.time)}<br>${esc(ev.venue)}</div></div><div class="top-pick-actions"><button type="button" class="btn-sm" data-jump="${ev.id}">See details</button>${star(ev, true)}</div></div>`).join("");

  const dayOpts = [["all", "All 7 days"], ...week.map(d => [d, d <= addDays(today, 1) ? dayName(d) : `${fmt(d, { weekday: "short" })} ${+d.slice(8)}`])];
  dayOpts.push(["weekend", "Weekend (Fri–Sun)"]);
  pills("dayFilters", "day", "Day", dayOpts, onDay);
  pills("areaFilters", "area", "Area", [["all", "All areas"], ...Object.entries(AREAS)], (e, k) => k === "all" || e.area === k);
  pills("catFilters", "cat", "Type", [["all", "All types"], ...Object.entries(CATS)], (e, k) => k === "all" || e.category === k);
  $("savedOnlyBtn").classList.toggle("active", state.saved);
  $("savedOnlyBtn").setAttribute("aria-pressed", state.saved);
  $("shortlistCount").textContent = savedEvents().length;

  // Group each event under the first day it matches.
  const list = events.filter(e => matches(e));
  const first = e => e.days.find(d => state.day === "all" || (state.day === "weekend" ? isWeekend(d) : d === state.day));
  $("cards").innerHTML = week.map(d => {
    const g = list.filter(e => first(e) === d);
    return g.length ? `<h2 class="day-heading">${d <= addDays(today, 1) ? dayName(d) + ", " : ""}${fmt(d, { weekday: "long", month: "long", day: "numeric" })}<span>${g.length} ${g.length === 1 ? "event" : "events"}</span></h2>` + g.map(card).join("") : "";
  }).join("") || '<div class="empty-state">Nothing matches those filters. Press Reset to see the whole week.</div>';

  $("drawerBody").innerHTML = savedEvents().map(ev => `<div class="shortlist-item"><div><strong>${esc(ev.title)}</strong><div class="card-venue">${esc(daysText(ev))} · ${esc(ev.time)}<br>${esc(ev.venue)}</div></div><button type="button" class="btn-sm" data-star="${ev.id}">Remove</button></div>`).join("") || '<p class="card-venue">Tap the star on any event to save it here. Saved events stay on this device.</p>';
}

async function copy(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; } catch (e) { btn.textContent = "Couldn't copy"; }
  setTimeout(() => { btn.textContent = old; }, 1400);
}
function reset() { Object.assign(state, { day: "all", area: "all", cat: "all", saved: false, q: "" }); $("searchInput").value = ""; }

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.key) { state[b.dataset.key] = b.dataset.val; render(); document.querySelector(`[data-key="${b.dataset.key}"][data-val="${b.dataset.val}"]`)?.focus({ preventScroll: true }); }
  else if (b.dataset.star) { const id = b.dataset.star; saved.has(id) ? saved.delete(id) : saved.add(id); persist(); render(); }
  else if (b.dataset.copy) copy(b.dataset.copy, b);
  else if (b.dataset.jump) { reset(); render(); const c = $("card-" + b.dataset.jump); c.scrollIntoView({ behavior: "smooth", block: "center" }); c.classList.add("highlight"); setTimeout(() => c.classList.remove("highlight"), 1800); }
});
$("searchInput").addEventListener("input", e => { state.q = e.target.value; render(); });
$("savedOnlyBtn").onclick = () => { state.saved = !state.saved; render(); };
$("resetBtn").onclick = () => { reset(); render(); };
const drawer = open => { $("backdrop").classList.toggle("open", open); $(open ? "closeDrawerBtn" : "openDrawerBtn").focus(); };
$("openDrawerBtn").onclick = () => drawer(true);
$("closeDrawerBtn").onclick = () => drawer(false);
$("backdrop").onclick = e => { if (e.target === $("backdrop")) drawer(false); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("backdrop").classList.contains("open")) drawer(false); });
$("copyBtn").onclick = e => { const s = savedEvents(); if (s.length) copy("This Week PNW shortlist\n\n" + s.map(v => `- ${v.title} | ${daysText(v)}, ${v.time} | ${v.venue} (${v.tickets})\n  ${v.url}`).join("\n"), e.currentTarget); };
$("clearBtn").onclick = () => { savedEvents().forEach(v => saved.delete(v.id)); persist(); render(); };

function setWindow() {
  today = pacificToday();
  week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  events = data.events.map(e => ({ ...e, days: e.dates.filter(d => week.includes(d)) })).filter(e => e.days.length && /^https:\/\//.test(e.url));
  $("windowLabel").textContent = `${fmt(week[0], { weekday: "short", month: "short", day: "numeric" })} – ${fmt(week[6], { weekday: "short", month: "short", day: "numeric", year: "numeric" })}`;
  const short = data.coversThrough < week[6];
  $("notice").hidden = !short;
  if (short) $("notice").textContent = `This board has only been researched through ${fmt(data.coversThrough, { weekday: "long", month: "long", day: "numeric" })}, so later days may look empty until the next refresh.`;
  $("foot").textContent = `Last researched ${fmt(data.updated, { weekday: "long", month: "long", day: "numeric" })}. Times, prices and availability change, so check the event link before you go.`;
  if (state.day !== "all" && state.day !== "weekend" && !week.includes(state.day)) state.day = "all";
  render();
}
fetch("events.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => { data = d; setWindow(); document.addEventListener("visibilitychange", () => { if (!document.hidden && pacificToday() !== today) setWindow(); }); })
  .catch(() => { $("cards").innerHTML = '<div class="empty-state">The events didn\'t load. Refresh the page to try again.</div>'; });
