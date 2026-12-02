#!/usr/bin/env node
/**
 * 按 docs/brief-schema.md 的硬约束检查一份 brief.json。
 * 用法：node validate-brief.mjs <file.brief.json> [...more]
 * 退出码：0 = 无错误（警告不影响），1 = 有错误。
 */
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const TOPICS = new Set(['bizmodel', 'narrative', 'capital', 'embodied']);
const FOCUS = new Set(['infra', 'model', 'app']);
const OUTLOOK = new Set(['bear', 'cautious', 'constructive', 'bull']);
const VOICE = new Set(['capital', 'startup', 'upstart', 'lab', 'bigtech', 'research']);
const LEVEL = new Set(['full', 'outline', 'summary', 'title']);
const KIND = new Set(['原话', '数据', '转述', '分析', '议题']);
const TENSION_KINDS = new Set(['言行不一', '立场对立', '结构性矛盾']);
const BANNED = ['有待观察', '值得关注', '仍需观察', '拭目以待', '持续跟踪', '值得期待', '尚待观察', 'AI 代理', 'AI代理'];

const len = (s) => [...String(s)].length;
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isArr = (v) => Array.isArray(v) && v.length > 0;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0;

/** 收集一份成稿里的所有问题。 */
function check(brief, file) {
  const errs = [];
  const warns = [];
  const err = (path, msg) => errs.push(`${path}: ${msg}`);
  const warn = (path, msg) => warns.push(`${path}: ${msg}`);

  /** 所有文本字段共用的文体检查。 */
  const style = (path, text, { allowColon = 1 } = {}) => {
    if (!isStr(text)) return;
    const runs = String(text).match(/[—–]/g) ?? [];
    if (runs.length > 1) err(path, `破折号 ${runs.length} 个（上限 1）`);
    const colons = (String(text).match(/：/g) ?? []).length;
    if (colons > allowColon) err(path, `中文冒号 ${colons} 个（上限 ${allowColon}）`);
    for (const b of BANNED) if (String(text).includes(b)) err(path, `禁用词「${b}」`);
    if (/不是[^，。]{0,24}而是/.test(text)) err(path, '先否定再肯定句式（不是…而是）');
    if (/并非[^，。]{0,24}而是/.test(text)) err(path, '先否定再肯定句式（并非…而是）');
    if (/而非[^，。]{0,20}是/.test(text)) err(path, '先否定再肯定句式（而非…是）');
    if (/[，。]?\s*$/.test(text) === false) { /* 允许无句号 */ }
  };
  const range = (path, text, min, max) => {
    if (!isStr(text)) return err(path, '缺失或空');
    const n = len(text);
    if (n < min || n > max) err(path, `长度 ${n}（要求 ${min}–${max}）`);
  };
  const scanEmpty = (path, v) => {
    if (v === '' || v === null || v === undefined) err(path, '空值必须删键');
    else if (Array.isArray(v)) { if (v.length === 0) err(path, '空数组必须删键'); v.forEach((x, i) => scanEmpty(`${path}[${i}]`, x)); }
    else if (typeof v === 'object') { if (Object.keys(v).length === 0) err(path, '空对象必须删键'); for (const [k, x] of Object.entries(v)) scanEmpty(`${path}.${k}`, x); }
  };

  if (brief.schema !== 2) warn('schema', `值为 ${brief.schema}，看板会走旧稿路径`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(brief.date ?? '')) err('date', '需为 YYYY-MM-DD');
  if (!isObj(brief.window) || !isStr(brief.window.since) || !isStr(brief.window.until)) err('window', '需含 since/until');
  if (!isStr(brief.generated_at)) err('generated_at', '缺失');
  if (!isArr(brief.items)) return { errs, warns };

  // cover / lead
  range('cover.theme', brief.cover?.theme, 20, 80);
  style('cover.theme', brief.cover?.theme);
  if (!isArr(brief.cover?.theme_items)) err('cover.theme_items', '需为当期 id 数组');
  else brief.cover.theme_items.forEach((id, i) => {
    if (!brief.items.some((it) => it.id === id)) err(`cover.theme_items[${i}]`, `id「${id}」不在 items 里`);
  });
  if (brief.cover?.gaps !== undefined) {
    if (!Array.isArray(brief.cover.gaps)) err('cover.gaps', '需为数组');
    else brief.cover.gaps.forEach((g, i) => { if (!isStr(g?.topic) || !isStr(g?.text)) err(`cover.gaps[${i}]`, '需含 topic/text'); });
  }
  if (!isStr(brief.lead?.id)) err('lead.id', '缺失');
  else if (!brief.items.some((it) => it.id === brief.lead.id)) err('lead.id', `「${brief.lead.id}」不在 items 里`);
  if (brief.lead?.why !== undefined) { range('lead.why', brief.lead.why, 1, 160); style('lead.why', brief.lead.why); }
  if (brief.lead?.segments !== undefined && !Array.isArray(brief.lead.segments)) err('lead.segments', '需为数组');

  const ids = new Set();
  brief.items.forEach((it, idx) => {
    const p = `items[${idx}]${it?.id ? `(${it.id})` : ''}`;
    if (!isStr(it?.id)) return err(p, '缺 id');
    if (ids.has(it.id)) err(p, `id 重复：${it.id}`);
    ids.add(it.id);
    for (const k of ['title', 'title_zh', 'guest', 'show', 'published_at', 'form', 'access', 'headline']) {
      if (!isStr(it[k])) err(`${p}.${k}`, '缺失或空');
    }
    if (it.access_level !== undefined && !LEVEL.has(it.access_level)) err(`${p}.access_level`, `非法枚举 ${it.access_level}`);
    const lvl = it.access_level ?? 'summary';
    const full = lvl === 'full';

    range(`${p}.headline`, it.headline, 15, 50);
    style(`${p}.headline`, it.headline);
    if (/[？?]/.test(it.headline ?? '')) err(`${p}.headline`, '禁问句');

    range(`${p}.summary.core`, it.summary?.core, 25, 70);
    style(`${p}.summary.core`, it.summary?.core);
    const bullets = it.summary?.bullets;
    if (!isArr(bullets)) err(`${p}.summary.bullets`, '需为 1–5 条');
    else {
      const [lo, hi] = (full || lvl === 'outline') ? [3, 5] : [1, 5];
      if (bullets.length < lo || bullets.length > hi) err(`${p}.summary.bullets`, `${bullets.length} 条（要求 ${lo}–${hi}）`);
      bullets.forEach((b, i) => {
        range(`${p}.summary.bullets[${i}].label`, b?.label, 2, 6);
        style(`${p}.summary.bullets[${i}].label`, b?.label, { allowColon: 0 });
        range(`${p}.summary.bullets[${i}].text`, b?.text, 15, 100);
        style(`${p}.summary.bullets[${i}].text`, b?.text);
      });
    }

    const steps = it.logic?.steps;
    if (!isArr(steps)) err(`${p}.logic.steps`, '需为 3–7 环');
    else {
      if (steps.length < 3 || steps.length > 7) err(`${p}.logic.steps`, `${steps.length} 环（要求 3–7）`);
      steps.forEach((s, i) => {
        range(`${p}.logic.steps[${i}]`, s, 4, 32);
        style(`${p}.logic.steps[${i}]`, s);
        if (/[→。]|->/.test(s)) err(`${p}.logic.steps[${i}]`, '环内禁箭头与句号');
        if (/^(因此|所以|由此)/.test(s)) err(`${p}.logic.steps[${i}]`, '禁用因此/所以/由此开头');
      });
    }
    const weak = it.logic?.weak;
    if (!Number.isInteger(weak)) err(`${p}.logic.weak`, '需为整数下标');
    else if (isArr(steps) && (weak < 0 || weak >= steps.length)) err(`${p}.logic.weak`, `下标 ${weak} 越界`);

    // views
    if (!isArr(it.views)) err(`${p}.views`, '需为数组');
    else it.views.forEach((g, gi) => {
      if (!isStr(g?.group)) err(`${p}.views[${gi}].group`, '缺失');
      if (!isArr(g?.claims)) return err(`${p}.views[${gi}].claims`, '需为非空数组');
      g.claims.forEach((c, ci) => {
        const cp = `${p}.views[${gi}].claims[${ci}]`;
        range(`${cp}.claim`, c?.claim, 12, 60);
        style(`${cp}.claim`, c?.claim);
        if (!KIND.has(c?.kind)) err(`${cp}.kind`, `非法枚举 ${c?.kind}`);
        if (c?.kind === '原话' && !full) err(`${cp}.kind`, '「原话」只允许 access_level=full');
        if (c?.kind === '原话' && lvl !== 'full') err(`${cp}.kind`, '「原话」只允许全文档');
        if (!isStr(c?.basis)) err(`${cp}.basis`, '缺失');
        else { range(`${cp}.basis`, c.basis, 2, 40); style(`${cp}.basis`, c.basis); }
        if (c?.limit !== undefined) { range(`${cp}.limit`, c.limit, 15, 80); style(`${cp}.limit`, c.limit); }
        const ev = c?.evidence;
        if (!isArr(ev)) return err(`${cp}.evidence`, '需为 1–3 行');
        if (ev.length > 3) err(`${cp}.evidence`, `${ev.length} 行（上限 3）`);
        ev.forEach((e, ei) => {
          range(`${cp}.evidence[${ei}].label`, e?.label, 2, 10);
          style(`${cp}.evidence[${ei}].label`, e?.label, { allowColon: 0 });
          range(`${cp}.evidence[${ei}].text`, e?.text, 8, 110);
          style(`${cp}.evidence[${ei}].text`, e?.text);
        });
        if (ev.every((e) => e?.infer === true)) err(cp, 'evidence 不得全是 infer');
      });
    });

    // prospects
    const pros = it.prospects;
    if (!isArr(pros)) {
      if (full || lvl === 'outline') err(`${p}.prospects`, '全文/时间轴档必须有');
    } else {
      if (pros.length > 4) err(`${p}.prospects`, `${pros.length} 组（上限 4）`);
      pros.forEach((g, i) => {
        range(`${p}.prospects[${i}].theme`, g?.theme, 2, 8);
        range(`${p}.prospects[${i}].judgment`, g?.judgment, 10, 45);
        style(`${p}.prospects[${i}].judgment`, g?.judgment);
        if (!isArr(g?.details)) return err(`${p}.prospects[${i}].details`, '需 ≥1 条');
        g.details.forEach((d, di) => {
          range(`${p}.prospects[${i}].details[${di}].label`, d?.label, 2, 10);
          range(`${p}.prospects[${i}].details[${di}].text`, d?.text, 15, 90);
          style(`${p}.prospects[${i}].details[${di}].text`, d?.text);
        });
      });
    }

    // risks
    if (!isArr(it.risks)) err(`${p}.risks`, '需为 1–3 条');
    else {
      if (it.risks.length > 3) err(`${p}.risks`, `${it.risks.length} 条（上限 3）`);
      let stepped = 0;
      it.risks.forEach((r, i) => {
        range(`${p}.risks[${i}].label`, r?.label, 2, 8);
        range(`${p}.risks[${i}].text`, r?.text, 20, 100);
        style(`${p}.risks[${i}].text`, r?.text);
        if (r?.step !== undefined) {
          stepped += 1;
          if (r.step !== weak) err(`${p}.risks[${i}].step`, `需等于 logic.weak(${weak})，实为 ${r.step}`);
        }
      });
      if (stepped !== 1) err(`${p}.risks`, `恰好一条带 step，实为 ${stepped} 条`);
    }

    // entities / keywords / research
    if (!isArr(it.entities)) err(`${p}.entities`, '需 ≥1');
    else it.entities.forEach((e, i) => {
      for (const k of ['name', 'kind', 'role']) if (!isStr(e?.[k])) err(`${p}.entities[${i}].${k}`, '缺失');
    });
    if (!isArr(it.keywords)) err(`${p}.keywords`, '需 3–8 个');
    else if (it.keywords.length < 3 || it.keywords.length > 8) err(`${p}.keywords`, `${it.keywords.length} 个（要求 3–8）`);
    if (!isArr(it.research)) err(`${p}.research`, '需 ≥1');
    else it.research.forEach((r, i) => {
      if (!TOPICS.has(r?.topic)) err(`${p}.research[${i}].topic`, `不在 topics.json：${r?.topic}`);
      else if (isArr(it.topics) && !it.topics.includes(r.topic)) err(`${p}.research[${i}].topic`, `不在本条 topics：${r.topic}`);
      range(`${p}.research[${i}].text`, r?.text, 15, 80);
      style(`${p}.research[${i}].text`, r?.text);
    });

    range(`${p}.stake`, it.stake, 20, 120);
    style(`${p}.stake`, it.stake);
    range(`${p}.uncertainty`, it.uncertainty, 12, 100);
    style(`${p}.uncertainty`, it.uncertainty);

    // topics / signals
    if (!isArr(it.topics)) err(`${p}.topics`, '需 ≥1');
    else it.topics.forEach((t, i) => { if (!TOPICS.has(t)) err(`${p}.topics[${i}]`, `未定义主题 ${t}`); });

    const sg = it.signals;
    if (!isObj(sg)) err(`${p}.signals`, '缺失');
    else {
      const read = (k) => (typeof sg[k] === 'string' ? { v: sg[k], clear: true } : sg[k]);
      const f = read('focus'); const v = read('voice'); const o = read('outlook');
      if (!f || !FOCUS.has(f.v)) err(`${p}.signals.focus`, `必填且取 ${[...FOCUS].join('/')}`);
      if (!v || !VOICE.has(v.v)) err(`${p}.signals.voice`, `必填且取 ${[...VOICE].join('/')}`);
      if (sg.outlook !== undefined && (!o || !OUTLOOK.has(o.v))) err(`${p}.signals.outlook`, `非法枚举 ${o?.v}`);
      for (const [k, x] of [['focus', f], ['voice', v], ['outlook', o]]) {
        if (!x) continue;
        if (x.why !== undefined) { range(`${p}.signals.${k}.why`, x.why, 1, 40); style(`${p}.signals.${k}.why`, x.why); }
        if (x.clear !== undefined && typeof x.clear !== 'boolean') err(`${p}.signals.${k}.clear`, '需为布尔');
        if (k === 'outlook' && lvl !== 'full' && x.clear === true) warn(`${p}.signals.outlook.clear`, '非全文档标 clear:true，需题目或提要直说');
      }
    }

    scanEmpty(p, it);

    // 数字回查（软性）：摘要与展望里的数字应能在 views 里找到
    const pool = JSON.stringify(it.views ?? []);
    const plain = JSON.stringify([it.summary, it.prospects]).replace(/\d{1,2}:\d{2}/g, '').replace(/\d{4}-\d{2}-\d{2}/g, '');
    const nums = new Set(plain.match(/\d+(?:\.\d+)?/g) ?? []);
    for (const n of nums) {
      if (n.length < 2) continue;
      if (!pool.includes(n)) warn(`${p}`, `数字「${n}」在 views 里找不到（摘要层不得引入新数字）`);
    }
  });

  if (brief.ecosystem !== undefined) {
    const eco = brief.ecosystem;
    if (!isObj(eco)) err('ecosystem', '需为对象');
    else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eco.as_of ?? '')) err('ecosystem.as_of', '需为 YYYY-MM-DD');
      if (eco.note !== undefined) { range('ecosystem.note', eco.note, 1, 160); style('ecosystem.note', eco.note); }
      if (!isArr(eco.layers)) err('ecosystem.layers', '需 ≥3 层');
      else {
        if (eco.layers.length < 3) err('ecosystem.layers', `${eco.layers.length} 层（要求 ≥3）`);
        eco.layers.forEach((layer, li) => {
          const lp = `ecosystem.layers[${li}]`;
          range(`${lp}.name`, layer?.name, 2, 12);
          if (layer?.note !== undefined) { range(`${lp}.note`, layer.note, 1, 40); }
          if (!isArr(layer?.players)) return err(`${lp}.players`, '需 3–8 个玩家');
          if (layer.players.length < 3 || layer.players.length > 8) err(`${lp}.players`, `${layer.players.length} 个（要求 3–8）`);
          layer.players.forEach((p, pi) => {
            const pp = `${lp}.players[${pi}]`;
            range(`${pp}.name`, p?.name, 1, 20);
            range(`${pp}.role`, p?.role, 2, 20);
            range(`${pp}.niche`, p?.niche, 10, 60);
            style(`${pp}.niche`, p?.niche);
            if (p?.move !== undefined) { range(`${pp}.move`, p.move, 10, 80); style(`${pp}.move`, p.move); }
            if (p?.stance !== undefined) { range(`${pp}.stance`, p.stance, 1, 60); style(`${pp}.stance`, p.stance); }
            if (p?.mentions !== undefined && (!Number.isInteger(p.mentions) || p.mentions < 1)) err(`${pp}.mentions`, '需为正整数');
            if (p?.since !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(p.since)) err(`${pp}.since`, '需为 YYYY-MM-DD');
          });
        });
      }
      if (!isArr(eco.tensions)) err('ecosystem.tensions', '需 ≥2 条');
      else {
        if (eco.tensions.length < 2) err('ecosystem.tensions', `${eco.tensions.length} 条（要求 ≥2）`);
        eco.tensions.forEach((t, ti) => {
          const tp = `ecosystem.tensions[${ti}]`;
          if (!TENSION_KINDS.has(t?.kind)) err(`${tp}.kind`, `非法类型 ${t?.kind}`);
          range(`${tp}.title`, t?.title, 8, 40);
          style(`${tp}.title`, t?.title);
          for (const k of ['said', 'did', 'why', 'cost']) {
            if (t?.[k] === undefined) continue;
            range(`${tp}.${k}`, t[k], 6, 90);
            style(`${tp}.${k}`, t[k]);
          }
          if (!isStr(t?.said) || !isStr(t?.did)) err(tp, '至少要有 said 与 did');
          if (!isStr(t?.plain)) err(`${tp}.plain`, '缺一句白话总结');
          else { range(`${tp}.plain`, t.plain, 8, 45); style(`${tp}.plain`, t.plain); }
        });
      }
    }
  }

  if (brief.news_leads !== undefined) {
    if (!Array.isArray(brief.news_leads)) err('news_leads', '需为数组');
    else {
      if (brief.news_leads.length > 5) err('news_leads', `${brief.news_leads.length} 条（上限 5）`);
      brief.news_leads.forEach((n, i) => {
        if (n?.topic !== 'embodied') err(`news_leads[${i}].topic`, `只收 embodied，实为 ${n?.topic}`);
        for (const k of ['title', 'outlet', 'url', 'fact']) if (!isStr(n?.[k])) err(`news_leads[${i}].${k}`, '缺失');
        if (n?.why !== undefined && len(n.why) > 160) warn(`news_leads[${i}].why`, `长度 ${len(n.why)}（文档写 60–160，作者成稿实测 20–40，超 160 才报）`);
      });
    }
  }
  if (brief.excluded !== undefined && !Array.isArray(brief.excluded)) err('excluded', '需为数组');
  if (!isStr(brief.method)) err('method', '缺失');

  return { errs, warns };
}

const files = process.argv.slice(2);
if (files.length === 0) { console.error('用法：node validate-brief.mjs <file.brief.json> [...]'); process.exit(2); }
let bad = 0;
for (const f of files) {
  let brief;
  try { brief = JSON.parse(await readFile(f, 'utf8')); }
  catch (e) { console.log(`✗ ${basename(f)}：JSON 解析失败：${e.message}`); bad += 1; continue; }
  const { errs, warns } = check(brief, f);
  const items = Array.isArray(brief.items) ? brief.items.length : 0;
  console.log(`${errs.length === 0 ? '✓' : '✗'} ${basename(f)}：${items} 条，${errs.length} 错，${warns.length} 警`);
  for (const e of errs) console.log(`   ✗ ${e}`);
  for (const w of warns) console.log(`   · ${w}`);
  if (errs.length > 0) bad += 1;
}
process.exit(bad === 0 ? 0 : 1);
