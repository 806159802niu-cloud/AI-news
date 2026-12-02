#!/usr/bin/env node
/**
 * 给 Beyond-Token 客户端打两块补丁：
 *   1) 改名：Token之上 → AI行业早知道，副标题换成「知道关于 AI 时代的新讯息」
 *   2) 新增第四个页签「生态」：全产业链玩家分层盘点 + 玩家之间的矛盾
 *
 * 幂等：以 'board.navEco' 是否存在判断是否已打过补丁。
 * 用法：node patch-eco.mjs [--revert-nav]（--revert-nav 只用来回滚改名，不常用）
 */
import { readFile, writeFile } from 'node:fs/promises';

const CLIENT = '/Users/niuchang/Documents/Parable-cognitive-worker/Service_agents/respondent/Beyond-Token/client.js';
const MARK = 'board.navEco';

let src = await readFile(CLIENT, 'utf8');
if (src.includes(MARK)) {
  console.log('已经打过补丁，跳过。');
  process.exit(0);
}

const before = src;

/* ---------- 1. 改名 ---------- */
const RENAMES = [
  [`'board.panel': 'Token之上'`, `'board.panel': 'AI行业早知道'`],
  [`'board.title': 'Token之上'`, `'board.title': 'AI行业早知道'`],
  [`'meta.title': 'Beyond-Token（Token之上）'`, `'meta.title': 'AI行业早知道（Beyond-Token）'`],
  [`'board.claim': '关注 Token 生成之后的事：AI 如何发展？如何用好 AI？世界还有哪些可能？'`,
   `'board.claim': '知道关于 AI 时代的新讯息：谁在做什么、生态位怎么变、哪里自相矛盾。'`],
  [`'board.claim': 'What happens after the tokens are generated`, `'board.claim': 'What is actually new in the AI era`],
  [`'board.panel': 'Token之上',\n                'board.title': 'Token之上',`, `'board.panel': 'AI行业早知道',\n                'board.title': 'AI行业早知道',`],
  [`读取「Token之上」失败`, `读取「AI行业早知道」失败`],
];
for (const [from, to] of RENAMES) {
  if (src.includes(from)) src = src.split(from).join(to);
}
// 英文块里 board.panel / board.title 也写着 Token之上，统一替换
src = src.split(`'board.panel': 'Token之上'`).join(`'board.panel': 'AI Industry Daily'`);
src = src.split(`'board.title': 'Token之上'`).join(`'board.title': 'AI Industry Daily'`);

/* ---------- 2. 页签 ---------- */
const NAV_FROM = `[['home', 'board.navHome'], ['brief', 'board.navBrief'], ['method', 'board.navMethod']]`;
const NAV_TO = `[['home', 'board.navHome'], ['brief', 'board.navBrief'], ['eco', 'board.navEco'], ['method', 'board.navMethod']]`;
if (!src.includes(NAV_FROM)) throw new Error('找不到导航数组');
src = src.replace(NAV_FROM, NAV_TO);

/* ---------- 3. 语言键 ---------- */
const locFrom = (label) => `'board.navMethod': '${label}',`;
const ecoKeys = (label) => `'board.navMethod': '${label}',
                'board.navEco': '${label === '口径' ? '生态' : 'Ecosystem'}',
                'board.ecoTitle': '${label === '口径' ? '生态玩家与矛盾' : 'Players and contradictions'}',
                'board.ecoTensions': '${label === '口径' ? '玩家之间的矛盾' : 'Contradictions between players'}',
                'board.ecoAsOf': '${label === '口径' ? '盘点截至 {d}' : 'As of {d}'}',
                'board.ecoEmpty': '${label === '口径' ? '还没有生态盘点：等某一期成稿带上 ecosystem 字段后出现在这里。' : 'No ecosystem map yet: it appears once an issue ships an ecosystem field.'}',
                'board.ecoSaid': '${label === '口径' ? '说' : 'Says'}',
                'board.ecoDid': '${label === '口径' ? '做' : 'Does'}',
                'board.ecoWhy': '${label === '口径' ? '为什么' : 'Why'}',
                'board.ecoCost': '${label === '口径' ? '代价' : 'Cost'}',
                'board.ecoMentions': '${label === '口径' ? '历史提及 {n} 次' : 'mentioned {n}×'}',
                'board.ecoMentionsSince': '${label === '口径' ? '历史提及 {n} 次 · {d} 起' : 'mentioned {n}× since {d}'}',`;
for (const label of ['口径', 'Method']) {
  const from = locFrom(label);
  if (!src.includes(from)) throw new Error(`找不到语言键：${from}`);
  src = src.replace(from, ecoKeys(label));
}

/* ---------- 4. 视图 ---------- */
const ECO_VIEW = `        /** 生态页：全产业链玩家分层盘点 + 玩家之间的矛盾，数据取自最新一期成稿的 ecosystem。 */
        const renderEco = () => {
          const entry = days.find((one) => one.ecosystem && Array.isArray(one.ecosystem.layers)) ?? null;
          const eco = entry?.ecosystem ?? null;
          if (eco === null) return h('div', { className: 'ib-empty' }, t('board.ecoEmpty'));
          const layers = Array.isArray(eco.layers) ? eco.layers : [];
          const tensions = Array.isArray(eco.tensions) ? eco.tensions : [];
          return h(
            'div',
            { className: 'ib-eco' },
            h(
              'div',
              { className: 'ib-eco-h' },
              h('h2', null, t('board.ecoTitle')),
              h('p', null, tf('board.ecoAsOf', { d: eco.as_of ?? entry.date })),
            ),
            boardBlank(eco.note) ? null : h('p', { className: 'ib-eco-note' }, eco.note),
            h(
              'div',
              { className: 'ib-eco-layers' },
              layers.map((layer) =>
                h(
                  'section',
                  { key: layer.id ?? layer.name, className: 'ib-eco-layer' },
                  h(
                    'div',
                    { className: 'ib-eco-lh' },
                    h('h3', null, layer.name ?? ''),
                    boardBlank(layer.note) ? null : h('span', null, layer.note),
                  ),
                  h(
                    'div',
                    { className: 'ib-eco-players' },
                    (layer.players ?? []).map((p) =>
                      h(
                        'article',
                        { key: p.name, className: 'ib-eco-p' },
                        h('div', { className: 'ib-eco-nm' }, p.name, boardBlank(p.role) ? null : h('span', null, p.role)),
                        p.mentions
                          ? h('div', { className: 'ib-eco-m' },
                              p.since
                                ? tf('board.ecoMentionsSince', { n: p.mentions, d: p.since })
                                : tf('board.ecoMentions', { n: p.mentions }))
                          : null,
                        boardBlank(p.niche) ? null : h('p', { className: 'ib-eco-niche' }, p.niche),
                        boardBlank(p.move) ? null : h('p', { className: 'ib-eco-move' }, p.move),
                        boardBlank(p.stance) ? null : h('p', { className: 'ib-eco-stance' }, p.stance),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            tensions.length === 0
              ? null
              : h(
                  'section',
                  { className: 'ib-eco-tn' },
                  h('h3', null, t('board.ecoTensions')),
                  tensions.map((tn, i) =>
                    h(
                      'article',
                      { key: i, className: 'ib-tn' },
                      h(
                        'div',
                        { className: 'ib-tn-h' },
                        boardBlank(tn.kind) ? null : h('span', { className: 'ib-tn-kind' }, tn.kind),
                        h('b', null, tn.title ?? ''),
                      ),
                      boardBlank(tn.plain) ? null : h('p', { className: 'ib-tn-plain' }, tn.plain),
                      boardBlank(tn.said) ? null : h('p', null, h('i', null, t('board.ecoSaid')), tn.said),
                      boardBlank(tn.did) ? null : h('p', null, h('i', null, t('board.ecoDid')), tn.did),
                      boardBlank(tn.why) ? null : h('p', null, h('i', null, t('board.ecoWhy')), tn.why),
                      boardBlank(tn.cost) ? null : h('p', null, h('i', null, t('board.ecoCost')), tn.cost),
                    ),
                  ),
                ),
          );
        };

`;
const BODY_ANCHOR = `        const body = (() => {`;
if (!src.includes(BODY_ANCHOR)) throw new Error('找不到 body 定义');
src = src.replace(BODY_ANCHOR, ECO_VIEW + BODY_ANCHOR);

/* 渲染分支：eco 复用整页滚动布局（与首页同级） */
const BRANCH_FROM = `            shown === 'home'
              ? h('main', { className: 'ib-home', ref: homeRef, tabIndex: -1, 'aria-label': t('board.navHome') },`;
const BRANCH_TO = `            shown === 'eco'
              ? h('main', { className: 'ib-home ib-eco-page', tabIndex: -1, 'aria-label': t('board.navEco') },
                  renderMast(), banner, notice, renderEco())
              : shown === 'home'
              ? h('main', { className: 'ib-home', ref: homeRef, tabIndex: -1, 'aria-label': t('board.navHome') },`;
if (!src.includes(BRANCH_FROM)) throw new Error('找不到渲染分支');
src = src.replace(BRANCH_FROM, BRANCH_TO);

/* ---------- 5. 样式 ---------- */
const CSS = `
/* ---------- 生态页 ---------- */
.ib-root .ib-eco-page{padding-bottom:40px}
.ib-root .ib-eco{padding-bottom:40px}
.ib-root .ib-eco-h{display:flex;align-items:baseline;justify-content:space-between;gap:6px 16px;flex-wrap:wrap;margin:24px 0 6px;border-bottom:1px solid var(--ib-line2);padding-bottom:8px}
.ib-root .ib-eco-h h2{margin:0;font-family:var(--ib-serif);font-size:clamp(20px,2.2cqi,25px);line-height:1.4;font-weight:600}
.ib-root .ib-eco-h p{margin:0;font-size:12.5px;color:var(--ib-fg2);font-variant-numeric:tabular-nums}
.ib-root .ib-eco-note{margin:10px 0 16px;font-size:13.5px;line-height:1.8;color:var(--ib-fg2);max-width:78ch}
.ib-root .ib-eco-layers{display:grid;gap:20px}
.ib-root .ib-eco-layer{border-top:1px solid var(--ib-line2);padding-top:12px}
.ib-root .ib-eco-lh{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.ib-root .ib-eco-lh h3{margin:0;font-size:14px;font-weight:600;letter-spacing:.02em}
.ib-root .ib-eco-lh span{font-size:12px;color:var(--ib-fg2)}
.ib-root .ib-eco-players{display:grid;grid-template-columns:repeat(auto-fill,minmax(255px,1fr));gap:10px}
.ib-root .ib-eco-p{border:1px solid var(--ib-line);border-radius:10px;padding:10px 12px;background:var(--ib-layer);min-width:0}
.ib-root .ib-eco-nm{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:13.5px;font-weight:600}
.ib-root .ib-eco-nm span{font-size:11.5px;font-weight:400;color:var(--ib-fg2)}
.ib-root .ib-eco-p p{margin:6px 0 0;font-size:12.5px;line-height:1.65;color:var(--ib-fg2)}
.ib-root .ib-eco-m{margin-top:5px;font-size:11px;color:var(--ib-fg2);font-variant-numeric:tabular-nums}
.ib-root .ib-eco-p .ib-eco-niche{color:var(--ib-fg)}
.ib-root .ib-eco-p .ib-eco-stance{border-left:2px solid var(--ib-accent,var(--ib-brand));padding-left:8px}
.ib-root .ib-eco-tn{margin-top:28px;border-top:1px solid var(--ib-line2);padding-top:14px}
.ib-root .ib-eco-tn h3{margin:0 0 10px;font-size:14px;font-weight:600}
.ib-root .ib-tn{border:1px solid var(--ib-line);border-radius:10px;padding:12px 14px;margin-bottom:10px;background:var(--ib-layer)}
.ib-root .ib-tn-h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.ib-root .ib-tn-kind{font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--ib-line2);color:var(--ib-fg2);white-space:nowrap}
.ib-root .ib-tn-h b{font-size:14px;font-weight:600;line-height:1.6}
.ib-root .ib-tn .ib-tn-plain{margin:8px 0 2px;font-size:14px;line-height:1.7;color:var(--ib-fg);border-left:2px solid var(--ib-accent,var(--ib-brand));padding-left:9px}
.ib-root .ib-tn p{margin:6px 0 0;font-size:12.8px;line-height:1.72}
.ib-root .ib-tn p i{font-style:normal;color:var(--ib-fg2);margin-right:6px}
@media (max-width:640px){.ib-root .ib-eco-players{grid-template-columns:1fr}}
`;

// 插在 BOARD_CSS 末尾（若已有主题块，插在主题块之前，保持主题块在最后）
const anchor = 'const BOARD_CSS = `';
const at = src.indexOf(anchor);
let i = at + anchor.length;
while (i < src.length) {
  if (src[i] === '\\') { i += 2; continue; }
  if (src[i] === '`') break;
  i += 1;
}
const themeAt = src.lastIndexOf('/* @theme:start */', i);
const insertAt = themeAt > at ? src.lastIndexOf('\n', themeAt) : i;
src = `${src.slice(0, insertAt)}${CSS}${src.slice(insertAt)}`;

if (src === before) throw new Error('没有任何改动，锚点可能失效');
await writeFile(CLIENT, src);
console.log('已打补丁：改名 + 生态页签 + 视图 + 样式');
