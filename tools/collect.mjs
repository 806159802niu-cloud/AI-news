#!/usr/bin/env node
/**
 * 确定性采集：按窗口拉取各播客 RSS，筛出窗口内的访谈候选，输出 JSON。
 * 不做任何判断、不调模型——只负责「把原始材料摆出来」。
 *
 * 用法：
 *   node collect.mjs                     # 今天（北京时间）15:30 窗口
 *   node collect.mjs --date 2026-12-02
 *   node collect.mjs --out /tmp/candidates.json
 */
import { readFile, writeFile } from 'node:fs/promises';

const HERE = new URL('.', import.meta.url).pathname;
const CONFIG = `${HERE}../config/sources.json`;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

/** 北京时间「今天」。 */
function todayInShanghai() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  return now.toISOString().slice(0, 10);
}

const date = opt('date', todayInShanghai());
const day = new Date(`${date}T00:00:00+08:00`);
const since = new Date(day.getTime() - 24 * 3600 * 1000 + 15.5 * 3600 * 1000); // 前一日 15:30
const until = new Date(day.getTime() + 15.5 * 3600 * 1000); // 当日 15:30

const decode = (s) =>
  String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');

const stripHtml = (s) =>
  decode(String(s))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const pick = (blob, tag) => {
  const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(blob);
  return m ? decode(m[1]).trim() : '';
};

/** 从正文里抽出「06:29 一句标题」这样的章节锚点。 */
function chaptersOf(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const m = /^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s+(.{2,60})$/.exec(line);
    if (m) out.push({ at: m[1], title: m[2].trim() });
  }
  return out;
}

const config = JSON.parse(await readFile(CONFIG, 'utf8'));
const sources = (config.sources ?? []).filter((s) => s.enabled !== false);
const candidates = [];
const failures = [];

for (const src of sources) {
  let xml;
  try {
    const res = await fetch(src.feed, {
      headers: { 'user-agent': 'beyond-token-collector/1.0 (+local briefing pipeline)' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    xml = await res.text();
  } catch (e) {
    failures.push({ id: src.id, reason: e?.message ?? String(e) });
    continue;
  }
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const blob of items) {
    const published = pick(blob, 'pubDate');
    const when = published ? new Date(published) : null;
    if (!when || Number.isNaN(when.getTime())) continue;
    if (when < since || when > until) continue;
    const title = pick(blob, 'title');
    const link = pick(blob, 'link');
    const raw = pick(blob, 'content:encoded') || pick(blob, 'description');
    const text = stripHtml(raw);
    candidates.push({
      source: src.id,
      show: src.name,
      form: src.form,
      title,
      url: link,
      published_at: when.toISOString(),
      published_local: new Date(when.getTime() + 8 * 3600 * 1000).toISOString().replace('Z', '+08:00'),
      duration: pick(blob, 'itunes:duration') || null,
      text_chars: text.length,
      chapters: chaptersOf(text),
      text,
    });
  }
}

candidates.sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
const payload = {
  date,
  window: { since: since.toISOString(), until: until.toISOString() },
  sources: sources.map((s) => s.id),
  failures,
  count: candidates.length,
  candidates,
};

const out = opt('out');
if (out) await writeFile(out, JSON.stringify(payload, null, 2));
console.log(
  JSON.stringify(
    {
      date,
      window: payload.window,
      count: payload.count,
      failures,
      candidates: candidates.map((c) => ({
        show: c.show,
        title: c.title,
        published_local: c.published_local,
        chars: c.text_chars,
        chapters: c.chapters.length,
        url: c.url,
      })),
    },
    null,
    2,
  ),
);
