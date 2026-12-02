#!/usr/bin/env node
/**
 * 一页纸海报：把某一期的成稿（本期要点 + 生态玩家 + 矛盾）排成一页 A4 横版，
 * 输出自包含的 HTML（无外链、可离线打开、可直接发人），再用 Chrome 转 PDF/PNG。
 *
 * 用法：
 *   node poster.mjs                       # 最新一期
 *   node poster.mjs --date 2026-12-02
 *   node poster.mjs --no-pdf              # 只出 HTML
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const HERE = new URL('.', import.meta.url).pathname;
const DATA = `${HERE}../briefing/data`;
const OUT_DIR = `${HERE}../posters`;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const files = (await readdir(DATA)).filter((f) => f.endsWith('.brief.json')).sort();
const target = opt('date');
let brief = null;
for (const f of files) {
  const b = JSON.parse(await readFile(`${DATA}/${f}`, 'utf8'));
  if (!target || b.date === target) brief = b;
}
if (!brief) {
  console.error(target ? `没有 ${target} 这一期` : '没有成稿');
  process.exit(1);
}

const eco = brief.ecosystem ?? { layers: [], tensions: [] };
const lead = (brief.items ?? []).find((it) => it.id === brief.lead?.id) ?? brief.items?.[0] ?? null;
const KIND_COLOR = { 言行不一: '#A36172', 立场对立: '#708EAB', 结构性矛盾: '#5A5049' };

const playerLine = (p) =>
  `<div class="p"><b>${esc(p.name)}</b><span>${esc(p.role ?? '')}</span>${p.niche ? `<em>${esc(p.niche)}</em>` : ''}</div>`;

const layerBlock = (l) => `
  <section class="layer">
    <h3>${esc(l.name)}<i>${esc(l.note ?? '')}</i></h3>
    <div class="plist">${(l.players ?? []).map(playerLine).join('')}</div>
  </section>`;

const tensionBlock = (t) => `
  <li>
    <span class="kind" style="--k:${KIND_COLOR[t.kind] ?? '#5A5049'}">${esc(t.kind ?? '')}</span>
    <div class="tn">
      <b>${esc(t.title)}</b>
      ${t.plain ? `<p class="plain">${esc(t.plain)}</p>` : ''}
    </div>
  </li>`;

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>AI行业早知道 · ${esc(brief.date)}</title>
<style>
:root{--bg:#F6F2EE;--fg:#1A1A1A;--fg2:#5A5049;--line:#D2C6BC;--line2:#E4DCD5;--brand:#708EAB;--accent:#A36172;
--serif:"Songti SC","Source Han Serif SC","Noto Serif CJK SC",Georgia,serif}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg);
font-family:"PingFang SC","Helvetica Neue",system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:297mm;height:210mm;padding:8mm 9mm 6mm;background:var(--bg);display:flex;flex-direction:column;gap:3.2mm;overflow:hidden}
.mast{display:flex;align-items:flex-end;justify-content:space-between;border-bottom:1px solid var(--fg);padding-bottom:2.4mm}
.mast h1{margin:0;font-family:var(--serif);font-size:8.6mm;font-weight:700;display:flex;align-items:center;gap:3mm;line-height:1}
.mast h1 i{width:3.8mm;height:3.8mm;background:var(--brand);display:inline-block;flex:none}
.mast .meta{font-size:2.6mm;color:var(--fg2);text-align:right;line-height:1.5}
.mast .meta b{display:block;color:var(--fg);font-size:4.2mm;font-family:var(--serif);letter-spacing:.02em}
.claim{margin:0;font-size:3mm;color:var(--fg2)}
.pick{display:flex;gap:2.6mm;align-items:baseline;background:#fff;border:1px solid var(--line2);border-left:2.4mm solid var(--accent);
padding:2.2mm 3mm;border-radius:1.4mm}
.pick b{font-size:2.4mm;color:var(--accent);letter-spacing:.1em;flex:none}
.pick h2{margin:0;font-family:var(--serif);font-size:4.2mm;font-weight:700;line-height:1.35}
.pick span{font-size:2.4mm;color:var(--fg2);flex:none}
.layers{flex:1;display:grid;grid-template-columns:repeat(5,1fr);gap:2.6mm;min-height:0}
.layer{border-top:1.6mm solid var(--brand);padding-top:2mm;display:flex;flex-direction:column;gap:1.6mm;min-width:0}
.plist{flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:2mm}
.layer h3{margin:0 0 .6mm;font-size:3.4mm;font-weight:700;line-height:1.35;display:flex;flex-direction:column;gap:.8mm}
.layer h3 i{font-style:normal;font-weight:400;font-size:2.2mm;color:var(--fg2);line-height:1.5}
.p{display:flex;flex-direction:column;gap:.3mm}
.p b{font-size:3.1mm;line-height:1.35}
.p span{font-size:2.2mm;color:var(--brand);line-height:1.35}
.p em{font-style:normal;font-size:2.35mm;color:var(--fg2);line-height:1.55;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.tensions{border-top:1px solid var(--fg);padding-top:2.2mm;display:grid;grid-template-columns:repeat(3,1fr);gap:1.6mm 5mm}
.tensions>li{display:flex;gap:1.8mm;align-items:flex-start;min-width:0}
.kind{flex:none;font-size:1.9mm;color:#fff;background:var(--k);border-radius:999px;padding:.4mm 1.6mm;margin-top:.6mm;white-space:nowrap}
.tn b{display:block;font-size:2.5mm;line-height:1.4;font-weight:700}
.tn .plain{margin:.6mm 0 0;font-size:2.3mm;color:var(--accent);line-height:1.45}
.foot{display:flex;justify-content:space-between;gap:6mm;font-size:1.9mm;color:var(--fg2);line-height:1.45}
.foot span:first-child{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.foot span:last-child{flex:none;max-width:46%}
@page{size:A4 landscape;margin:0}
</style></head>
<body><div class="page">
  <header class="mast">
    <h1><i></i>AI行业早知道</h1>
    <div class="meta"><b>${esc(brief.date)}</b>生态盘点 · 截至当日</div>
  </header>
  <p class="claim">知道关于 AI 时代的新讯息：谁在做什么、生态位怎么变、哪里自相矛盾。</p>
  ${lead ? `<div class="pick"><b>本期首选</b><h2>${esc(lead.headline)}</h2><span>${esc(lead.show ?? '')}</span></div>` : ''}
  <div class="layers">
    ${(eco.layers ?? []).map(layerBlock).join('')}
  </div>
  <ul class="tensions">${(eco.tensions ?? []).map(tensionBlock).join('')}</ul>
  <footer class="foot">
    <span>${esc(eco.note ?? '')}</span>
    <span>采集：${esc((brief.method ?? '').split('。')[0])}</span>
  </footer>
</div></body></html>`;

await writeFile(`${OUT_DIR}/poster-${brief.date}.html`, html);
console.log(`HTML: ${OUT_DIR}/poster-${brief.date}.html`);

if (!args.includes('--no-pdf')) {
  const base = `${OUT_DIR}/poster-${brief.date}`;
  await run(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--user-data-dir=/tmp/dsh-poster-chrome',
    '--no-pdf-header-footer', `--print-to-pdf=${base}.pdf`, `file://${OUT_DIR}/poster-${brief.date}.html`,
  ]).catch((e) => console.error('PDF 失败:', e.message));
  await run(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--user-data-dir=/tmp/dsh-poster-chrome',
    '--window-size=1123,794', '--force-device-scale-factor=2', `--screenshot=${base}.png`, `file://${OUT_DIR}/poster-${brief.date}.html`,
  ]).catch((e) => console.error('PNG 失败:', e.message));
  console.log(`PDF: ${base}.pdf\nPNG: ${base}.png`);
}
