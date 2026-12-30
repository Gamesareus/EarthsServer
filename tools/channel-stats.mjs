// Daily numbers for the growth team: this channel's public videos, plus what is taking off in animal Shorts.
//   YT_API_KEY=... node tools/channel-stats.mjs <out-dir>
// Reads <out-dir>/history.json if it is there, adds today's snapshot, and writes history.json, latest.json, trends.json.
// Public counts only. About 830 of the 10,000 daily quota units (each search is 100), next to 96 for update-count.mjs.
import fs from 'node:fs'; import path from 'node:path';
const CHANNEL = 'UCki5slD1XyxJPHi2DWjMSgA';
const SEARCHES = ['animal facts', 'weird animals', 'axolotl', 'wombat', 'deep sea creature', 'extinct animals', 'animal myths', 'animals as video game'];
const key = process.env.YT_API_KEY, out = process.argv[2];
if (!key || !out) { console.error('usage: YT_API_KEY=... node tools/channel-stats.mjs <out-dir>'); process.exit(1); }

async function api(what, params) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${what}?${new URLSearchParams({ ...params, key })}`);
  const j = await r.json();
  if (!r.ok) throw new Error(`${what} ${r.status}: ${j.error?.message}`);
  return j;
}
async function byId(what, part, ids) {
  const all = [];
  for (let i = 0; i < ids.length; i += 50) all.push(...(await api(what, { part, id: ids.slice(i, i + 50).join(','), maxResults: 50 })).items ?? []);
  return all;
}
const seconds = iso => { const m = /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/.exec(iso); return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const write = (f, d) => fs.writeFileSync(path.join(out, f), JSON.stringify(d, null, 1) + '\n');
const row = v => ({ id: v.id, title: v.snippet.title, published: v.snippet.publishedAt, seconds: seconds(v.contentDetails.duration), views: +v.statistics.viewCount || 0, likes: +v.statistics.likeCount || 0, comments: +v.statistics.commentCount || 0 });

fs.mkdirSync(out, { recursive: true });
const now = new Date().toISOString();
const history = read('history.json') ?? { days: {} };

// The uploads playlist can skip videos between pages, so ids from earlier days are checked again too.
const ch = (await api('channels', { part: 'statistics,contentDetails', id: CHANNEL })).items[0];
const ids = new Set(Object.values(history.days).flatMap(d => Object.keys(d.videos)));
for (let pageToken = ''; ;) {
  const p = await api('playlistItems', { part: 'contentDetails', playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: 50, ...(pageToken && { pageToken }) });
  for (const i of p.items) ids.add(i.contentDetails.videoId);
  if (!(pageToken = p.nextPageToken)) break;
}
const videos = (await byId('videos', 'snippet,contentDetails,statistics', [...ids])).map(row).sort((a, b) => b.published.localeCompare(a.published));
const channel = { subscribers: +ch.statistics.subscriberCount, views: +ch.statistics.viewCount };
write('latest.json', { updated: now, channel, videos });
history.days[now.slice(0, 10)] = { ...channel, videos: Object.fromEntries(videos.map(v => [v.id, [v.views, v.likes, v.comments]])) };
write('history.json', history);
console.log(`own channel: ${channel.subscribers} subscribers, ${videos.length} public videos`);

// Latest viewer comments, without names: which video, what was said, whether it has a reply.
try {
  const r = await api('commentThreads', { part: 'snippet', allThreadsRelatedToChannelId: CHANNEL, order: 'time', textFormat: 'plainText', maxResults: 50 });
  write('comments.json', { updated: now, comments: r.items.map(({ snippet: s }) => ({ video: s.videoId, at: s.topLevelComment.snippet.publishedAt, text: s.topLevelComment.snippet.textDisplay, replies: s.totalReplyCount, byChannel: s.topLevelComment.snippet.authorChannelId?.value === CHANNEL })) });
  console.log(`comments: ${r.items.length}`);
} catch (e) { console.error(`comments failed: ${e.message}`); }

// Outliers: Shorts-length videos from the last 7 days, ranked by views against the size of the channel that posted them.
const after = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 19) + 'Z';
const found = new Map();
for (const q of SEARCHES) {
  try {
    const r = await api('search', { part: 'id', q, type: 'video', videoDuration: 'short', order: 'viewCount', publishedAfter: after, relevanceLanguage: 'en', regionCode: 'US', maxResults: 25 });
    for (const i of r.items) if (!found.has(i.id.videoId)) found.set(i.id.videoId, q);
  } catch (e) { console.error(`search "${q}" failed: ${e.message}`); }
}
const hits = await byId('videos', 'snippet,contentDetails,statistics', [...found.keys()]);
const subs = new Map((await byId('channels', 'statistics', [...new Set(hits.map(v => v.snippet.channelId))])).map(c => [c.id, +c.statistics.subscriberCount || 0]));
const trends = hits.map(v => ({ ...row(v), search: found.get(v.id), channel: v.snippet.channelTitle, subscribers: subs.get(v.snippet.channelId) ?? 0 }))
  .map(v => ({ ...v, viewsPerSub: +(v.views / Math.max(v.subscribers, 100)).toFixed(1) }))
  .sort((a, b) => b.viewsPerSub - a.viewsPerSub);
write('trends.json', { updated: now, window: '7 days', videos: trends });
console.log(`trends: ${trends.length} videos`);
