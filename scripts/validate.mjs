// Runs on every Vercel build. A failure stops the publish, so the last good board stays live.
import { readFileSync } from "node:fs";
const d = JSON.parse(readFileSync(new URL("../public/events.json", import.meta.url)));
const errs = [], iso = /^\d{4}-\d{2}-\d{2}$/;
const real = s => iso.test(s) && !isNaN(new Date(s + "T12:00:00Z")) && new Date(s + "T12:00:00Z").toISOString().startsWith(s);
const plus = (s, n) => { const x = new Date(s + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const AREAS = ["easy-hop", "west-seattle", "eastside-nearby", "day-trip"];
const CATS = ["music", "show", "class", "market", "tasting", "community"];
if (!real(d.updated)) errs.push("updated must be a real YYYY-MM-DD date");
if (!real(d.coversThrough)) errs.push("coversThrough must be a real YYYY-MM-DD date");
if (!errs.length && d.coversThrough < plus(d.updated, 9)) errs.push("coversThrough must be at least 9 days after updated");
const ids = new Set(), seen = new Set();
for (const e of d.events ?? []) {
  const at = `event "${e.id}"`;
  if (!/^[a-z0-9-]+$/.test(e.id ?? "")) errs.push(`${at}: bad id`);
  if (ids.has(e.id)) errs.push(`${at}: duplicate id`); ids.add(e.id);
  for (const k of ["title", "time", "venue", "why", "tickets"]) if (typeof e[k] !== "string" || !e[k].trim()) errs.push(`${at}: missing ${k}`);
  if (!AREAS.includes(e.area)) errs.push(`${at}: bad area`);
  if (!CATS.includes(e.category)) errs.push(`${at}: bad category`);
  if (typeof e.direct !== "boolean") errs.push(`${at}: direct must be true or false`);
  let u; try { u = new URL(e.url); } catch {}
  if (u?.protocol !== "https:") errs.push(`${at}: url must be https`);
  else if (e.direct && u.pathname === "/" && !u.hash) errs.push(`${at}: a homepage cannot be marked direct`);
  if (!Array.isArray(e.dates) || !e.dates.length || !e.dates.every(real)) errs.push(`${at}: bad dates`);
  else {
    if ([...e.dates].sort().join() !== e.dates.join() || new Set(e.dates).size !== e.dates.length) errs.push(`${at}: dates must be sorted and unique`);
    if (e.dates.some(x => x < d.updated || x > d.coversThrough)) errs.push(`${at}: date outside updated..coversThrough`);
    const key = e.title?.toLowerCase() + e.dates[0]; if (seen.has(key)) errs.push(`${at}: duplicate event`); seen.add(key);
  }
}
if (ids.size < 20) errs.push(`only ${ids.size} events; at least 20 needed`);
if ((d.topPicks ?? []).length < 6) errs.push("topPicks needs at least 6 (3 shown, 3 backups)");
for (const p of d.topPicks ?? []) if (!ids.has(p)) errs.push(`top pick "${p}" is not an event`);
if ((d.events ?? []).filter(e => !e.direct).length > ids.size / 4) errs.push("more than a quarter of events lack a direct link");
// Same venue and day is often one show listed twice, but a venue can host two, so this only warns.
const slots = {};
for (const e of d.events ?? []) for (const x of e.dates ?? []) (slots[(e.venue ?? "").split(",")[0].toLowerCase().replace(/^the /, "") + " on " + x] ??= []).push(e.title);
for (const [k, t] of Object.entries(slots)) if (t.length > 1) console.warn(`Check for a duplicate at ${k}: ${t.join(" / ")}`);
if (errs.length) { console.error("Not publishing:\n- " + errs.join("\n- ")); process.exit(1); }
console.log(`OK: ${ids.size} events, ${d.updated} to ${d.coversThrough}`);
