#!/usr/bin/env node
/**
 * 把主题注入 Beyond-Token 的客户端 bundle：写入 BOARD_CSS 末尾，用标记包起来，
 * 重复执行替换旧块，不会叠加。
 *
 * 用法：
 *   node apply-theme.mjs --preset fog-rose
 *   node apply-theme.mjs --brand '#708EAB' --accent '#A36172' --bg '#D0C1B7' --fg '#1A1A1A'
 *   node apply-theme.mjs --revert
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, accentCss } from './theme.mjs';

const CLIENT = '/Users/niuchang/Documents/Parable-cognitive-worker/Service_agents/respondent/Beyond-Token/client.js';
const START = '/* @theme:start */';
const END = '/* @theme:end */';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : undefined;
};

let src = await readFile(CLIENT, 'utf8');
const original = src;

// 1. 清掉上一版主题块（幂等）
const pattern = new RegExp(`\\s*${START.replace(/[*/]/g, '\\$&')}[\\s\\S]*?${END.replace(/[*/]/g, '\\$&')}\\s*`);
const had = pattern.test(src);
if (had) src = src.replace(pattern, '\n');

if (args.includes('--revert')) {
  if (!had) { console.log('没有主题块，无需回滚。'); process.exit(0); }
  await writeFile(CLIENT, src);
  console.log('已回滚：client.js 回到跟随宿主主题。');
  process.exit(0);
}

// 2. 生成 token + 落点规则
const theme = resolve({
  preset: opt('preset') ?? (opt('brand') ? undefined : 'fog-rose'),
  brand: opt('brand'),
  accent: opt('accent'),
  bg: opt('bg'),
  fg: opt('fg'),
});
const decls = Object.entries(theme.tokens).map(([k, v]) => `${k}:${v}`).join(';');
const block = `\n${START}\n.ib-root{${decls}}\n${accentCss()}\n${END}\n`;

// 3. 定位 BOARD_CSS 模板字符串的收尾反引号（跳过转义）
const anchor = 'const BOARD_CSS = `';
const at = src.indexOf(anchor);
if (at < 0) throw new Error('client.js 里找不到 BOARD_CSS，插件版本可能变了');
let i = at + anchor.length;
while (i < src.length) {
  if (src[i] === '\\') { i += 2; continue; }
  if (src[i] === '`') break;
  i += 1;
}
if (i >= src.length) throw new Error('BOARD_CSS 模板字符串没有闭合');

src = `${src.slice(0, i)}${block}${src.slice(i)}`;
await writeFile(CLIENT, src);

console.log(`已套用「${theme.name}」${had ? '（替换旧主题块）' : ''}`);
for (const [k, v] of Object.entries(theme.tokens)) console.log(`  ${k}: ${v}`);
console.log('\n对比度：');
for (const [label, a, b, min] of theme.checks) {
  const toL = (h) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [toL(a), toL(b)].sort((x, y) => y - x);
  const ratio = (hi + 0.05) / (lo + 0.05);
  console.log(`  ${ratio >= min ? '✓' : '✗'} ${label} ${ratio.toFixed(2)}:1`);
}
console.log(`\n写入 ${CLIENT}`);
