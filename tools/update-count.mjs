// Writes site/count.json ({ "subscribers": N, "updated": ISO time }) from the YouTube Data API.
// For a scheduled job (GitHub Actions, Cloudflare cron, Windows Task Scheduler). Needs the YT_API_KEY environment variable.
//   YT_API_KEY=... node tools/update-count.mjs
// One call costs 1 unit of the 10,000-unit daily quota; every 15 minutes is 96 units a day.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const CHANNEL = 'UCki5slD1XyxJPHi2DWjMSgA';
const key = process.env.YT_API_KEY;
if (!key) { console.error('set YT_API_KEY'); process.exit(1); }
const r = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${CHANNEL}&key=${key}`);
const j = await r.json();
const st = j.items && j.items[0] && j.items[0].statistics;
if (!st || st.hiddenSubscriberCount) { console.error('no public subscriber count', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site/count.json');
fs.writeFileSync(out, JSON.stringify({ subscribers: +st.subscriberCount, updated: new Date().toISOString() }) + '\n');
console.log('subscribers', st.subscriberCount, '->', out);
