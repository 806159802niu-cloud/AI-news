#!/usr/bin/env node
/**
 * 静态站生成器：把 briefing/data/*.brief.json 打成一个可发布的静态站点（单文件、无外链、可离线）。
 * 输出：site/index.html
 *
 * 用法：
 *   node site.mjs
 *   node site.mjs --out /tmp/site
 */
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';

const HERE = new URL('.', import.meta.url).pathname;
const DATA = `${HERE}../briefing/data`;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const OUT = opt('out', `${HERE}../site`);

const files = (await readdir(DATA)).filter((f) => f.endsWith('.brief.json')).sort();
const days = [];
const warnings = [];
for (const f of files) {
  try {
    const b = JSON.parse(await readFile(`${DATA}/${f}`, 'utf8'));
    if (typeof b.date === 'string' && Array.isArray(b.items)) days.push(b);
    else warnings.push(`${f}: 缺少 date 或 items`);
  } catch (e) {
    warnings.push(`${f}: ${e.message}`);
  }
}
days.sort((a, b) => (a.date < b.date ? 1 : -1));

let topics = {};
try { topics = JSON.parse(await readFile(`${HERE}../briefing/topics.json`, 'utf8')); } catch { /* 允许缺失 */ }

const payload = JSON.stringify({ days, topics, builtAt: new Date().toISOString() }).replace(/</g, '\\u003c');
const clientJs = await readFile(`${HERE}site-client.js`, 'utf8');

const CSS = `
:root{
  --bg:#F6F2EE; --fg:#1A1A1A; --fg2:#5A5049; --layer:#fff; --layer2:#EAF1F7;
  --line:#E4DCD5; --line2:#D2C6BC; --brand:#708EAB; --sand:#D0C1B7; --accent:#A36172;
  --serif:"Songti SC","Songti TC","Source Han Serif SC","Noto Serif CJK SC",Georgia,serif;
}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg);
  font:14px/1.65 "PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif}
a{color:inherit}
.wrap{max-width:1180px;margin:0 auto;padding:24px clamp(14px,3vw,40px) 60px}
.mast{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;
  border-bottom:1px solid var(--fg);padding-bottom:14px}
.mast h1{margin:0;display:flex;align-items:center;gap:10px;font-family:var(--serif);
  font-size:clamp(26px,3.4vw,38px);line-height:1.15}
.mast h1 i{width:14px;height:14px;background:var(--brand);display:inline-block;flex:none}
.mast .stamp{font-size:12.5px;color:var(--fg2);text-align:right;line-height:1.6;font-variant-numeric:tabular-nums}
.claim{margin:10px 0 0;color:var(--fg2);font-size:14px}
.tabs{display:flex;gap:2px;margin:18px 0 0;border-bottom:1px solid var(--line2)}
.tabs button{border:0;background:none;font:inherit;padding:6px 12px;border-bottom:2px solid transparent;
  color:var(--fg2);cursor:pointer;font-size:13.5px}
.tabs button[aria-selected=true]{color:var(--fg);border-bottom-color:var(--brand);font-weight:600}
main{padding-top:20px}
.sec-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;
  margin:26px 0 12px;border-bottom:1px solid var(--line2);padding-bottom:7px}
.sec-h h2{margin:0;font-family:var(--serif);font-size:22px;font-weight:600}
.sec-h p{margin:0;font-size:12.5px;color:var(--fg2);font-variant-numeric:tabular-nums}
.card{background:var(--layer);border:1px solid var(--line);border-radius:10px;padding:16px 18px}
.lead{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:26px}
.kicker{display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--fg2);align-items:center}
.lead h3{margin:8px 0 0;font-family:var(--serif);font-size:clamp(20px,2.4vw,27px);line-height:1.4}
.orig{margin:8px 0 0;font-size:12.5px;color:var(--fg2)}
.who{margin:10px 0 0;font-size:13px;font-weight:600}
.bullets{margin:10px 0 0;padding-left:18px}
.bullets li{margin:6px 0;font-size:13.5px}
.tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.tag{font-size:11.5px;padding:1px 9px;border-radius:999px;border:1px solid var(--line2);color:var(--fg2)}
.tag.topic{color:var(--fg);border-color:var(--c,var(--line2))}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;vertical-align:top;padding:9px 10px;border-bottom:1px solid var(--line)}
th{font-size:12px;color:var(--fg2);font-weight:600;white-space:nowrap}
td.head{font-weight:600;line-height:1.55}
td .sub{font-size:12px;color:var(--fg2);font-weight:400;margin-top:3px}
.split{display:grid;grid-template-columns:250px minmax(0,1fr);gap:22px;align-items:start}
.list{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--layer)}
.day{display:flex;justify-content:space-between;gap:10px;padding:9px 12px;font-size:13px;
  border:0;border-bottom:1px solid var(--line);cursor:pointer;background:none;width:100%;text-align:left;font:inherit}
.day:hover{background:var(--layer2)}
.day[aria-current=true]{background:var(--layer2);font-weight:600}
.day:last-child{border-bottom:0}
.day small{color:var(--fg2);font-weight:400}
.reader{min-width:0}
.reader h3{margin:0;font-family:var(--serif);font-size:24px;line-height:1.4}
.reader .meta{margin:8px 0 0;font-size:12.5px;color:var(--fg2)}
.block{margin-top:20px}
.block h4{margin:0 0 8px;font-size:13px;color:var(--fg2);font-weight:600;letter-spacing:.04em}
.chain{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.chain span{background:var(--layer);border:1px solid var(--line);border-radius:8px;padding:5px 10px;font-size:12.5px}
.chain i{color:var(--line2);font-style:normal}
.claim{border-left:2px solid var(--line2);padding-left:12px;margin:10px 0}
.claim b{display:block;font-size:13.5px}
.ev{margin:6px 0 0;font-size:12.5px;color:var(--fg2);line-height:1.6}
.eco{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}
.eco .col{border-top:3px solid var(--brand);padding-top:10px;min-width:0}
.eco h3{margin:0 0 2px;font-size:14px}
.eco .note{font-size:11.5px;color:var(--fg2);margin:0 0 10px;line-height:1.5}
.p{padding:8px 0;border-bottom:1px dashed var(--line)}
.p:last-child{border-bottom:0}
.p b{font-size:13.5px}
.p .role{font-size:11.5px;color:var(--brand);margin-left:6px}
.p p{margin:3px 0 0;font-size:12.5px;color:var(--fg2);line-height:1.55}
.p .m{color:var(--fg)}
.tn{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:8px}
.tn article{border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:var(--layer)}
.tn .kind{font-size:11px;color:#fff;background:var(--k);border-radius:999px;padding:1px 8px}
.tn b{display:block;margin-top:6px;font-size:14px;line-height:1.5}
.tn .plain{margin:6px 0 0;font-size:13px;color:var(--accent);line-height:1.6}
.tn .det{margin:8px 0 0;font-size:12.5px;color:var(--fg2);line-height:1.6}
.empty{padding:40px 0;color:var(--fg2)}
footer{margin-top:40px;border-top:1px solid var(--line2);padding-top:12px;font-size:12px;color:var(--fg2);
  display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
@media(max-width:900px){ .lead,.split,.tn{grid-template-columns:1fr} .eco{grid-template-columns:1fr 1fr} }
@media(max-width:560px){ .eco{grid-template-columns:1fr} }
`;

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI行业早知道</title>
<style>${CSS}</style></head>
<body><div class="wrap">
  <header class="mast">
    <h1><i></i>AI行业早知道</h1>
    <div class="stamp" id="stamp"></div>
  </header>
  <p class="claim">知道关于 AI 时代的新讯息：谁在做什么、生态位怎么变、哪里自相矛盾。</p>
  <nav class="tabs" role="tablist">
    <button data-tab="home" aria-selected="true">首页</button>
    <button data-tab="brief" aria-selected="false">简报</button>
    <button data-tab="eco" aria-selected="false">生态</button>
  </nav>
  <main id="main"></main>
  <footer>
    <span>只读简报：内容由每日流程按 brief-schema 生成，数据内嵌在页面里，可离线打开。</span>
    <span id="built"></span>
  </footer>
</div>
<script id="payload" type="application/json">${payload}</script>
<script>${clientJs}</script>
</body></html>`;

await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/index.html`, html);
await writeFile(`${OUT}/.nojekyll`, '');
console.log(`站点：${OUT}/index.html（${(html.length / 1024).toFixed(0)} KB，${days.length} 期，${days.reduce((n, d) => n + (d.items?.length ?? 0), 0)} 条）`);
if (warnings.length) console.log('警告：\n  ' + warnings.join('\n  '));
