# This Week PNW

Things to do in the next 7 days around Seattle, plus day trips within about 2 hours.

- `public/` is the website. The page works out today's date in Pacific Time and shows today plus 6 days.
- `public/events.json` holds the events. It is the only file a refresh changes.
- `scripts/validate.mjs` checks the events on every publish. If a check fails, Vercel keeps the last good version live.
- `REFRESH.md` has the research and update rules for the Monday and Thursday refresh.

Check the data: `npm run build`
