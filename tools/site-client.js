/* 静态站的前端渲染：读 #payload 里的 JSON，渲染三个页签。纯浏览器 JS，无依赖。 */
const DATA = JSON.parse(document.getElementById('payload').textContent);
const days = DATA.days, topics = DATA.topics;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WD = ['周日','周一','周二','周三','周四','周五','周六'];
const wd = (d) => WD[new Date(d + 'T00:00:00').getDay()];
const md = (d) => `${+d.slice(5,7)}月${+d.slice(8,10)}日`;
const topicName = (t) => (topics[t] || {}).name || t;
const topicColor = (t) => (topics[t] || {}).color || 'var(--line2)';
const FOCUS = {infra:'AI 基建', model:'AI 模型', app:'AI 应用'};
const OUTLOOK = {bear:'悲观', cautious:'偏谨慎', constructive:'偏乐观', bull:'乐观'};
const VOICE = {capital:'资本市场', startup:'创业公司', upstart:'AI 新贵', lab:'头部实验室', bigtech:'大厂', research:'研究与媒体'};
const LEVEL = {full:'全文或逐字稿', outline:'时间轴加提要', summary:'仅提要', title:'仅标题'};
const LABELS = {focus: FOCUS, outlook: OUTLOOK, voice: VOICE};
const sig = (it, k) => {
  const v = it && it.signals ? it.signals[k] : null;
  return typeof v === 'string' ? v : (v && v.v) || null;
};
const hm = (iso) => (iso || '').slice(5, 16).replace('T', ' ');

function stampText() {
  const last = days[0];
  const el = document.getElementById('stamp');
  el.innerHTML = last
    ? '<b style="font-size:15px;font-family:var(--serif)">' + esc(last.date) + '</b><br>最新一期 · 共 ' + days.length + ' 期'
    : '还没有成稿';
  document.getElementById('built').textContent = '构建于 ' + new Date(DATA.builtAt).toLocaleString('zh-CN');
}

function secHead(title, right) {
  return '<div class="sec-h"><h2>' + esc(title) + '</h2><p>' + esc(right) + '</p></div>';
}

function renderHome() {
  const entry = days[0];
  if (!entry) return '<div class="empty">还没有成稿。</div>';
  const lead = (entry.items || []).find((it) => it.id === (entry.lead || {}).id) || entry.items[0];
  const chips = (lead.topics || []).map((t) =>
    '<span class="tag topic" style="--c:' + topicColor(t) + '">' + esc(topicName(t)) + '</span>').join('');
  const bullets = (lead.summary && lead.summary.bullets || []).slice(0, 4)
    .map((b) => '<li><b>' + esc(b.label) + '</b>　' + esc(b.text) + '</li>').join('');
  const rows = (entry.items || []).map((it) => {
    const pros = (it.prospects || []).map((x) => esc(x.theme)).join('、');
    const tags = [LEVEL[it.access_level], FOCUS[sig(it, 'focus')], OUTLOOK[sig(it, 'outlook')], VOICE[sig(it, 'voice')]]
      .filter(Boolean).map((x) => '<span class="tag">' + esc(x) + '</span>').join('');
    return '<tr><td><div class="head">' + esc(it.show) + '</div><div class="sub">' + esc(it.guest) + '</div></td>'
      + '<td class="head">' + esc(it.headline) + '</td>'
      + '<td style="font-size:12.5px;color:var(--fg2)">' + pros + '</td>'
      + '<td><div class="tags">' + tags + '</div></td></tr>';
  }).join('');

  return secHead('最新一期', md(entry.date) + ' ' + wd(entry.date) + ' · ' + (entry.items || []).length + ' 条 · 窗口 ' + hm(entry.window && entry.window.since) + ' – ' + hm(entry.window && entry.window.until))
    + '<div class="card lead"><div>'
    + '<div class="kicker"><span>先听这一场</span></div>'
    + '<h3>' + esc(lead.headline) + '</h3>'
    + '<div class="tags">' + chips + '</div>'
    + '<p class="orig">原题：' + esc(lead.title_zh || lead.title) + '</p>'
    + '<p class="who">' + esc(lead.guest) + '　·　' + esc(lead.show) + '</p>'
    + '<p class="orig">' + esc(lead.form || '') + (lead.duration ? ' · ' + esc(lead.duration) : '') + ' · 发布 ' + esc(hm(lead.published_at)) + '</p>'
    + '</div><div>'
    + '<div class="kicker"><b style="color:var(--fg)">今日主线</b></div>'
    + '<p style="margin:8px 0 0;font-size:15px;line-height:1.75">' + esc(entry.cover && entry.cover.theme) + '</p>'
    + '<div class="block"><h4>摘要</h4><ul class="bullets">' + bullets + '</ul></div>'
    + '</div></div>'
    + secHead('今日核心判断一览', (entry.items || []).length + ' 条')
    + '<div class="card" style="padding:0;overflow:hidden"><table><thead><tr><th>节目与受访者</th><th>核心判断</th><th>关键展望</th><th>材料与立场</th></tr></thead><tbody>'
    + rows + '</tbody></table></div>'
    + weekSection(entry);
}

function weekSection(entry) {
  const start = new Date(new Date(entry.date + 'T00:00:00').getTime() - 6 * 86400000);
  const inWin = days.filter((d) => new Date(d.date + 'T00:00:00') >= start);
  const rows = [];
  inWin.forEach((d) => (d.items || []).forEach((it) => rows.push(it)));
  if (!rows.length) return '';
  const cards = ['focus', 'outlook', 'voice'].map((k) => {
    const label = LABELS[k];
    const counts = Object.keys(label).map((v) => ({ v: v, n: rows.filter((it) => sig(it, k) === v).length }))
      .filter((c) => c.n > 0).sort((a, b) => b.n - a.n);
    if (!counts.length) return '';
    const max = counts[0].n;
    const title = k === 'focus' ? '注意力在基建、模型还是应用' : k === 'outlook' ? '对 AI 前景悲观还是乐观' : '这是谁的观点';
    const bars = counts.map((c) => '<div style="min-width:96px"><div style="font-size:12px;color:var(--fg2)">'
      + esc(label[c.v]) + '</div><div style="font-family:var(--serif);font-size:22px;line-height:1.25">' + c.n + '</div>'
      + '<div style="height:4px;background:var(--line);border-radius:2px;margin-top:4px"><div style="height:4px;width:'
      + Math.round((c.n / max) * 100) + '%;background:var(--brand);border-radius:2px"></div></div></div>').join('');
    return '<div class="card"><div class="kicker"><b style="color:var(--fg)">' + esc(title)
      + '</b></div><div style="display:flex;gap:20px;flex-wrap:wrap;margin-top:10px">' + bars + '</div></div>';
  }).filter(Boolean).join('');
  if (!cards) return '';
  return secHead('近 7 天在谈什么', md(entry.date) + '，' + rows.length + ' 条')
    + '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px" class="week">' + cards + '</div>';
}

function itemView(it) {
  const groups = (it.views || []).map((g) => '<div class="block"><h4>' + esc(g.group) + '</h4>'
    + (g.claims || []).map((c) => '<div class="claim"><b>' + esc(c.claim) + '</b>'
      + '<div class="ev">' + esc(c.kind) + (c.anchor ? ' · ' + esc(c.anchor) : '') + (c.basis ? ' · ' + esc(c.basis) : '') + '</div>'
      + (c.evidence || []).map((e) => '<div class="ev">' + esc(e.label) + '：' + esc(e.text) + (e.infer ? '（推断）' : '') + '</div>').join('')
      + '</div>').join('') + '</div>').join('');
  const chain = (it.logic && it.logic.steps || []).map((s, i, arr) =>
    '<span>' + esc(s) + '</span>' + (i < arr.length - 1 ? '<i>→</i>' : '')).join('');
  const tags = (it.topics || []).map((t) => '<span class="tag topic" style="--c:' + topicColor(t) + '">' + esc(topicName(t)) + '</span>').join('')
    + [LEVEL[it.access_level], FOCUS[sig(it, 'focus')], OUTLOOK[sig(it, 'outlook')], VOICE[sig(it, 'voice')]]
      .filter(Boolean).map((x) => '<span class="tag">' + esc(x) + '</span>').join('');
  return '<h3>' + esc(it.headline) + '</h3>'
    + '<p class="meta">' + esc(it.guest) + '　·　' + esc(it.show) + '　·　' + esc(it.form || '')
    + (it.duration ? ' · ' + esc(it.duration) : '') + ' · ' + esc(hm(it.published_at)) + '</p>'
    + '<div class="tags">' + tags + '</div>'
    + '<div class="block"><h4>摘要</h4><p style="margin:0">' + esc(it.summary && it.summary.core) + '</p>'
    + '<ul class="bullets" style="padding-left:18px">' + (it.summary && it.summary.bullets || []).map((b) =>
      '<li><b>' + esc(b.label) + '</b>　' + esc(b.text) + '</li>').join('') + '</ul></div>'
    + '<div class="block"><h4>论证链</h4><div class="chain">' + chain + '</div></div>'
    + groups
    + '<div class="block"><h4>关键展望</h4>' + (it.prospects || []).map((p) =>
      '<p style="margin:0 0 8px"><b>' + esc(p.theme) + '</b>　' + esc(p.judgment) + '</p>').join('') + '</div>'
    + '<div class="block"><h4>风险</h4>' + (it.risks || []).map((r) =>
      '<div class="ev" style="margin:4px 0"><b>' + esc(r.label) + '</b>　' + esc(r.text) + '</div>').join('') + '</div>'
    + '<div class="block"><h4>利益相关与不确定性</h4><p class="ev" style="margin:0 0 4px">' + esc(it.stake)
    + '</p><p class="ev" style="margin:0">' + esc(it.uncertainty) + '</p></div>';
}

let picked = null;

function renderBrief() {
  if (!days.length) return '<div class="empty">还没有成稿。</div>';
  const active = picked || days[0].date;
  const entry = days.find((d) => d.date === active) || days[0];
  const items = entry.items || [];
  const list = days.map((d) => '<button class="day" data-date="' + d.date + '" aria-current="' + (d.date === entry.date) + '">'
    + '<span>' + esc(md(d.date)) + ' <small>' + wd(d.date) + '</small></span><small>' + (d.items || []).length + ' 条</small></button>').join('');
  return '<div class="split"><div class="list">' + list + '</div>'
    + '<div class="reader">' + (items[0] ? itemView(items[0]) : '<div class="empty">这一期没有条目。</div>') + '</div></div>';
}

function renderEco() {
  const entry = days.find((d) => d.ecosystem);
  if (!entry) return '<div class="empty">还没有生态盘点。</div>';
  const eco = entry.ecosystem;
  const KC = {言行不一: '#A36172', 立场对立: '#708EAB', 结构性矛盾: '#5A5049'};
  const cols = (eco.layers || []).map((l) => '<div class="col"><h3>' + esc(l.name) + '</h3>'
    + '<p class="note">' + esc(l.note) + '</p>'
    + (l.players || []).map((p) => '<div class="p"><b>' + esc(p.name) + '</b><span class="role">' + esc(p.role) + '</span>'
      + '<p>' + esc(p.niche) + '</p>'
      + (p.move ? '<p class="m">' + esc(p.move) + '</p>' : '')
      + (p.stance ? '<p>立场：' + esc(p.stance) + '</p>' : '')
      + (p.mentions ? '<p style="font-size:11.5px">历史提及 ' + p.mentions + ' 次' + (p.since ? ' · ' + esc(p.since) + ' 起' : '') + '</p>' : '')
      + '</div>').join('') + '</div>').join('');
  const tensions = (eco.tensions || []).map((t) => '<article>'
    + '<span class="kind" style="--k:' + (KC[t.kind] || '#5A5049') + '">' + esc(t.kind) + '</span>'
    + '<b>' + esc(t.title) + '</b>'
    + (t.plain ? '<p class="plain">' + esc(t.plain) + '</p>' : '')
    + '<p class="det">' + (t.said ? '说：' + esc(t.said) + '　' : '') + (t.did ? '做：' + esc(t.did) : '')
    + (t.why ? '　为什么：' + esc(t.why) : '') + (t.cost ? '　代价：' + esc(t.cost) : '') + '</p></article>').join('');
  return secHead('生态玩家与矛盾', '盘点截至 ' + (eco.as_of || entry.date))
    + '<p style="margin:0 0 16px;color:var(--fg2);font-size:13px;line-height:1.75">' + esc(eco.note) + '</p>'
    + '<div class="eco">' + cols + '</div>'
    + secHead('玩家之间的矛盾', (eco.tensions || []).length + ' 条')
    + '<div class="tn">' + tensions + '</div>';
}

const TABS = {home: renderHome, brief: renderBrief, eco: renderEco};

function draw(tab) {
  if (!TABS[tab]) tab = 'home';
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  document.getElementById('main').innerHTML = TABS[tab]();
  document.querySelectorAll('[data-date]').forEach((el) => el.addEventListener('click', () => {
    picked = el.dataset.date;
    draw('brief');
  }));
  if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
}

document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => draw(b.dataset.tab)));
window.addEventListener('hashchange', () => draw(location.hash.replace('#', '')));
stampText();
draw(location.hash.replace('#', '') || 'home');
