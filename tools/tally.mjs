#!/usr/bin/env node
/** 汇总数据目录里各期条数与 signals 分布，用于和截图对数。 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.argv[2];
const files = (await readdir(dir)).filter((f) => f.endsWith('.brief.json')).sort();
const c = { focus: {}, outlook: {}, voice: {}, form: {} };
let items = 0;
const perDay = [];
for (const f of files) {
  const b = JSON.parse(await readFile(join(dir, f), 'utf8'));
  perDay.push(`${b.date}:${b.items.length}`);
  for (const it of b.items) {
    items += 1;
    for (const k of ['focus', 'outlook', 'voice']) {
      const raw = it.signals?.[k];
      const v = typeof raw === 'string' ? raw : raw?.v;
      if (!v) continue;
      c[k][v] = (c[k][v] ?? 0) + 1;
    }
    const form = String(it.form ?? '');
    const cls = /音频|播客/.test(form) ? 'audio' : /视频/.test(form) ? 'video' : /文章|博客|讲稿/.test(form) ? 'text' : 'other';
    c.form[cls] = (c.form[cls] ?? 0) + 1;
  }
}
console.log('期数', files.length, '| 条目', items);
console.log('各期', perDay.join(' '));
for (const k of ['focus', 'outlook', 'voice', 'form']) {
  const sorted = Object.entries(c[k]).sort((a, b) => b[1] - a[1]);
  console.log(k.padEnd(8), sorted.map(([v, n]) => `${v} ${n}`).join(' / '));
}
