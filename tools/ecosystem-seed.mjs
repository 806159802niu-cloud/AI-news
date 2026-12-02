#!/usr/bin/env node
/**
 * 生态底稿：扫全部历史成稿，把出现过的玩家/人物/主题按提及次数聚起来，
 * 供「生态」页签的分层盘点取材。只做统计，不做判断。
 *
 * 用法：node ecosystem-seed.mjs [--dir <数据目录>] [--out <文件>]
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const HERE = new URL('.', import.meta.url).pathname;
const dir = opt('dir', `${HERE}../briefing/data`);

const files = (await readdir(dir)).filter((f) => f.endsWith('.brief.json')).sort();
const briefs = [];
for (const f of files) {
  try {
    briefs.push(JSON.parse(await readFile(`${dir}/${f}`, 'utf8')));
  } catch {
    /* 坏文件跳过，校验器会另报 */
  }
}
briefs.sort((a, b) => (a.date < b.date ? -1 : 1));

/** name → 聚合记录。 */
const players = new Map();
const bump = (name, kind, role) => {
  const key = String(name).trim();
  if (!key) return null;
  const hit = players.get(key) ?? { name: key, kind, roles: new Set(), mentions: 0, first: null, last: null, shows: new Set(), contexts: [] };
  players.set(key, hit);
  if (kind) hit.kind = hit.kind ?? kind;
  if (role) hit.roles.add(String(role));
  hit.mentions += 1;
  return hit;
};

const keywords = new Map();
const topics = new Map();

for (const b of briefs) {
  for (const it of b.items ?? []) {
    for (const e of it.entities ?? []) {
      const hit = bump(e?.name, e?.kind, e?.role);
      if (!hit) continue;
      hit.first = hit.first && hit.first < b.date ? hit.first : b.date;
      hit.last = hit.last && hit.last > b.date ? hit.last : b.date;
      if (it.show) hit.shows.add(it.show);
      if (hit.contexts.length < 4) hit.contexts.push(`${it.headline ?? ''}`);
    }
    for (const k of it.keywords ?? []) {
      const key = String(k).trim();
      if (key) keywords.set(key, (keywords.get(key) ?? 0) + 1);
    }
    for (const t of it.topics ?? []) topics.set(t, (topics.get(t) ?? 0) + 1);
  }
}

const classify = (p) => {
  const kind = String(p.kind ?? '');
  if (kind === 'person') return 'person';
  if (kind === 'media' || kind === 'institution') return 'research';
  if (kind === 'fund') return 'capital';
  return 'company';
};
const order = { company: 0, capital: 1, research: 2, person: 3 };
const list = [...players.values()]
  .map((p) => ({
    name: p.name,
    kind: p.kind ?? 'company',
    layer: classify(p),
    roles: [...p.roles],
    mentions: p.mentions,
    first: p.first,
    last: p.last,
    shows: [...p.shows],
    contexts: p.contexts,
  }))
  .sort((a, b) => order[a.layer] - order[b.layer] || b.mentions - a.mentions || a.name.localeCompare(b.name));

const seed = {
  as_of: briefs.at(-1)?.date ?? null,
  issues: briefs.length,
  range: { from: briefs[0]?.date ?? null, to: briefs.at(-1)?.date ?? null },
  players: list,
  keywords: [...keywords.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([word, n]) => ({ word, n })),
  topics: Object.fromEntries([...topics.entries()].sort((a, b) => b[1] - a[1])),
};

const pretty = JSON.stringify(seed, null, 2);
const out = opt('out');
if (out) await writeFile(out, pretty);
console.log(
  JSON.stringify(
    {
      as_of: seed.as_of,
      issues: seed.issues,
      range: seed.range,
      players: seed.players.length,
      counts: seed.players.reduce((acc, p) => ({ ...acc, [p.layer]: (acc[p.layer] ?? 0) + 1 }), {}),
      top: seed.players.filter((p) => p.layer === 'company').slice(0, 12).map((p) => `${p.name}×${p.mentions}`),
      keywords: seed.keywords.slice(0, 10).map((k) => `${k.word}×${k.n}`),
      topics: seed.topics,
    },
    null,
    2,
  ),
);
