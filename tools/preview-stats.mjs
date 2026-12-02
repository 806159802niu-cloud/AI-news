#!/usr/bin/env node
/**
 * 按看板首页「近 7 天在谈什么」的口径预演分布：以最新一期为终点往前 7 天，
 * 同一 signals 值计数，沿用条目（reused_from）只计一次。
 * 用法：node preview-stats.mjs <dataDir>
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.argv[2];
const files = (await readdir(dir)).filter((f) => f.endsWith('.brief.json')).sort();
const briefs = [];
for (const f of files) briefs.push(JSON.parse(await readFile(join(dir, f), 'utf8')));
briefs.sort((a, b) => (a.date < b.date ? -1 : 1));

const last = briefs.at(-1);
const start = new Date(new Date(`${last.date}T00:00:00`).getTime() - 6 * 86400000);
const iso = (d) => d.toISOString().slice(0, 10);
const window = briefs.filter((b) => b.date >= iso(start) && b.date <= last.date);

const seen = new Set();
const counts = {};
let total = 0;
for (const b of window) {
  for (const it of b.items) {
    const key = it.reused_from ? `${it.reused_from}:${it.title}` : `${b.date}:${it.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    total += 1;
    for (const field of ['focus', 'outlook', 'voice']) {
      const raw = it.signals?.[field];
      const v = typeof raw === 'string' ? raw : raw?.v;
      if (!v) continue;
      (counts[field] ??= {});
      counts[field][v] = (counts[field][v] ?? 0) + 1;
    }
  }
}

console.log(`最新一期 ${last.date}｜窗口 ${iso(start)} — ${last.date}｜${window.length} 期｜${total} 条`);
for (const field of ['focus', 'outlook', 'voice']) {
  const rows = Object.entries(counts[field] ?? {}).sort((a, b) => b[1] - a[1]);
  const sum = rows.reduce((n, [, v]) => n + v, 0);
  console.log(`${field.padEnd(8)} ${rows.map(([k, v]) => `${k} ${v}`).join(' / ')}  合计 ${sum}`);
  console.log(`${''.padEnd(8)} 分歧 ${rows.map(([, v]) => v).join(':')}`);
}
