#!/usr/bin/env node
/**
 * 主题色推导：把「品牌色卡」翻译成看板的 CSS 变量，并做对比度检查。
 *
 * 用法：
 *   node theme.mjs --preset fog-rose
 *   node theme.mjs --brand '#708EAB' --accent '#A36172' --bg '#D0C1B7' --fg '#1A1A1A'
 */
import { pathToFileURL } from 'node:url';

const hex = (v) => {
  const s = String(v).trim().replace(/^#/, '');
  const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`不是合法色值：${v}`);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};
const toHex = (rgb) => `#${rgb.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
/** 从 a 朝 b 混 t（0 = 全 a，1 = 全 b）。 */
const over = (a, b, t) => mix(hex(a), hex(b), t);

const lum = (rgb) => {
  const [r, g, b] = rgb.map((n) => {
    const c = n / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(hex(a)), lum(hex(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * 预设：雾玫（图文规范的三色用法）。
 * 色卡来源：主色 #708EAB 雾蓝灰、次色 #879BA5 深蓝灰、强调 #A36172 玫瑰棕、底色 #D0C1B7 奶茶米。
 * 公众号那套两色法则（只用雾蓝灰 + 近黑，奶茶底渲染成 #EAF1F7）不用于看板。
 */
export const PRESETS = {
  /** 雾玫：暖白页底 + 白卡；奶茶米只做分段控件轨道这类小面积底色。 */
  'fog-rose': {
    name: '雾玫（暖白底）',
    bg: '#F6F2EE',
    fg: '#1A1A1A',
    fg2: '#5A5049',
    brand: '#708EAB',
    accent: '#A36172',
    layer: '#FFFFFF',
    layer2: '#EAF1F7',
    line: '#E4DCD5',
    line2: '#D2C6BC',
    sand: '#D0C1B7',
    err: '#8E3B32',
  },
  /** 同一套三色，但整页铺奶茶米：纸感更强，代价是缝隙处会露出横带。 */
  'fog-rose-sand': {
    name: '雾玫（奶茶米整页底）',
    bg: '#D0C1B7',
    fg: '#1A1A1A',
    fg2: '#4C4239',
    brand: '#708EAB',
    accent: '#A36172',
    layer: '#FFFFFF',
    layer2: '#EAF1F7',
    line: '#BFAEA2',
    line2: '#A8958A',
    sand: '#D0C1B7',
    err: '#8E3B32',
  },
};

/**
 * 生成一套 token（含看板自有的 13 个变量 + 点睛色）。
 * @param {{preset?: string, brand?: string, accent?: string, bg?: string, fg?: string}} opt - 传 preset 用预设，或逐项覆写。
 */
export function resolve(opt = {}) {
  const base = PRESETS[opt.preset] ?? PRESETS['fog-rose'];
  const bg = opt.bg ?? base.bg;
  const fg = opt.fg ?? base.fg;
  const toward = lum(hex(bg)) < 0.4 ? '#FFFFFF' : '#000000';
  const tokens = {
    '--ib-bg': bg,
    '--ib-fg': fg,
    '--ib-fg2': opt.fg2 ?? base.fg2 ?? toHex(over(fg, bg, 0.32)),
    '--ib-layer': opt.layer ?? base.layer ?? toHex(over(bg, toward, 0.05)),
    '--ib-layer2': opt.layer2 ?? base.layer2 ?? toHex(over(bg, toward, 0.1)),
    '--ib-line': opt.line ?? base.line ?? toHex(over(bg, toward, 0.16)),
    '--ib-line2': opt.line2 ?? base.line2 ?? toHex(over(bg, toward, 0.32)),
    '--ib-brand': opt.brand ?? base.brand,
    '--ib-sand': opt.sand ?? base.sand ?? '#D0C1B7',
    '--ib-accent': opt.accent ?? base.accent ?? opt.brand ?? base.brand,
    '--ib-err': base.err ?? '#C0392B',
    '--ib-tone': opt.fg2 ?? base.fg2 ?? toHex(over(fg, bg, 0.32)),
    '--ib-thumb': toHex(over(bg, toward, 0.46)),
  };
  const checks = [
    ['正文 / 页面底', tokens['--ib-fg'], bg, 4.5],
    ['正文 / 卡片', tokens['--ib-fg'], tokens['--ib-layer'], 4.5],
    ['次级字 / 页面底', tokens['--ib-fg2'], bg, 4.5],
    ['次级字 / 卡片', tokens['--ib-fg2'], tokens['--ib-layer'], 4.5],
    ['品牌蓝 / 卡片', tokens['--ib-brand'], tokens['--ib-layer'], 3],
    ['玫瑰棕 / 卡片', tokens['--ib-accent'], tokens['--ib-layer'], 3],
  ];
  return { name: base.name, tokens, checks };
}

/** 品牌色/点睛色的落点规则（跟在 token 后面注入）。 */
export function accentCss() {
  return [
    '/* 雾蓝灰承担强调：当前页签、分布方格、刊记 */',
    '.ib-root .ib-navbtn[aria-current="page"]{border-bottom-color:var(--ib-brand)}',
    '.ib-root .ib-sq{background:color-mix(in srgb,var(--ib-brand) 55%,transparent)}',
    '.ib-root .ib-sq[data-w="new"]{background:var(--ib-brand)}',
    '.ib-root .ib-sq[data-clear="false"]{background:transparent;border-color:color-mix(in srgb,var(--ib-brand) 55%,transparent)}',
    '.ib-root .ib-sq[data-w="new"][data-clear="false"]{border-color:var(--ib-brand)}',
    '.ib-root .ib-mark{color:var(--ib-brand)}',
    '/* 奶茶米只做小面积底色：分段控件轨道 */',
    '.ib-root .ib-seg{background:color-mix(in srgb,var(--ib-sand) 45%,transparent)}',
    '/* 玫瑰棕只做点睛：判断句与首选提示 */',
    '.ib-root .ib-ov-jbtn b{color:var(--ib-accent)}',
    '.ib-root .ib-kicker b{color:var(--ib-accent)}',
  ].join('\n');
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : undefined;
  };
  const out = resolve({
    preset: opt('preset') ?? (opt('brand') ? undefined : 'fog-rose'),
    brand: opt('brand'),
    accent: opt('accent'),
    bg: opt('bg'),
    fg: opt('fg'),
  });
  console.log(`主题：${out.name}`);
  for (const [k, v] of Object.entries(out.tokens)) console.log(`  ${k}: ${v}`);
  console.log('对比度：');
  let bad = 0;
  for (const [label, a, b, min] of out.checks) {
    const r = contrast(a, b);
    if (r < min) bad += 1;
    console.log(`  ${r >= min ? '✓' : '✗'} ${label} ${r.toFixed(2)}:1（需 ≥${min}）`);
  }
  process.exitCode = bad ? 1 : 0;
}
