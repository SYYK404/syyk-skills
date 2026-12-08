#!/usr/bin/env node
// 校验一张图（SVG）能不能安全、正确地放进页面或单独打开。
// 用法：node scripts/check.mjs 图.svg [--steps 4]
// 不依赖任何库；有硬问题时退出码 1，只有提醒时退出码 0。
import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('用法：node scripts/check.mjs 图.svg [--steps N]');
  process.exit(2);
}
const si = process.argv.indexOf('--steps');
const steps = si > 0 ? Number(process.argv[si + 1]) : 0;
const src = fs.readFileSync(file, 'utf8');
const problems = [];
const warnings = [];

const body = src.replace(/^\s*<\?xml[^>]*\?>\s*/i, '').trim();
const rootTag = (body.match(/^<svg\b[^>]*>/i) || [''])[0];
if (!/^<svg[\s>]/i.test(body)) problems.push('不是以 <svg 开头');
if (!/\bviewBox\s*=/.test(rootTag)) problems.push('根 <svg> 缺 viewBox');
if (!/\bxmlns\s*=/.test(rootTag)) warnings.push('根 <svg> 没有 xmlns：单独存成 .svg 文件会打不开；嵌进 HTML 时没问题');
if (/\swidth\s*=|\sheight\s*=/.test(rootTag)) warnings.push('根 <svg> 写了 width/height：页面会去掉，建议只留 viewBox');
if (Buffer.byteLength(src) > 12 * 1024) warnings.push(`超过 12KB（${Buffer.byteLength(src)} 字节）`);

for (const tag of ['script', 'style', 'image', 'foreignObject', 'iframe', 'a']) {
  if (new RegExp(`<${tag}[\\s>/]`, 'i').test(body)) problems.push(`不许用 <${tag}>`);
}
if (/\son[a-z]+\s*=/i.test(body)) problems.push('不许用 on… 事件属性');
for (const m of body.matchAll(/(?:xlink:)?href\s*=\s*"([^"]*)"/gi)) {
  if (!m[1].startsWith('#')) problems.push(`外链：href="${m[1]}"`);
}
for (const m of body.matchAll(/url\(\s*['"]?([^'")]+)/gi)) {
  if (!m[1].startsWith('#')) problems.push(`外部 url(${m[1]})`);
}

const ids = [...body.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
if (dup.length) problems.push(`id 重复：${[...new Set(dup)].join('、')}`);

const dsteps = [...body.matchAll(/\bdata-step\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
for (const v of dsteps) {
  if (!/^\d+(?:-\d+)?$/.test(v)) { problems.push(`data-step 格式不对：${v}`); continue; }
  if (steps) for (const n of v.split('-').map(Number)) if (n < 1 || n > steps) problems.push(`data-step 超出页数：${v}（共 ${steps} 页）`);
}
const dsay = [...body.matchAll(/\bdata-say\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
for (const v of dsay) if (steps && (!/^\d+$/.test(v) || Number(v) > steps)) problems.push(`data-say 超出页数：${v}`);
if (steps && dsteps.length && !dsay.length) warnings.push('有 data-step 但没有 data-say：讲的话没画进图里？');

const stack = [];
const tagRe = /<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;
let m;
while ((m = tagRe.exec(body))) {
  const [, close, name, , self] = m;
  if (self) continue;
  if (close) {
    const top = stack.pop();
    if (top !== name) { problems.push(`标签没配对：</${name}>（期待 </${top ?? '无'}>）`); break; }
  } else stack.push(name);
}
if (stack.length) problems.push(`没闭合的标签：${stack.join('、')}`);

const texts = (body.match(/<text[\s>]/g) || []).length;
if (!texts) warnings.push('图里没有 <text>：是纯几何图？');
if (texts > 80) warnings.push(`字块太多（${texts}）：可能读不过来`);
if (/var\(--/.test(body) && !/var\(--[^,)]+,/.test(body)) warnings.push('用了 var(--…)：单独打开时没有值；单独用请写回退色 var(--x,#hex)');

for (const w of warnings) console.warn('提醒：' + w);
if (problems.length) {
  console.error('有问题：\n' + problems.map((x) => ' - ' + x).join('\n'));
  process.exit(1);
}
console.log(`通过${warnings.length ? `（${warnings.length} 条提醒）` : ''}：${file}`);
