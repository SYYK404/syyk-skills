#!/usr/bin/env node
// 校验一张图（SVG）能不能安全、正确地放进页面或单独打开。
// 用法：node scripts/check.mjs diagram.svg [--steps N] [--strict] [--embed] [--help]
// 不依赖任何库；有硬问题时退出码 1，只有提醒时退出码 0（--strict 下提醒也算失败）。
import fs from 'node:fs';
import { existsSync } from 'node:fs';

const USAGE = `用法：node scripts/check.mjs diagram.svg [选项]

选项：
  --steps N   分页图总页数（3–7）；draw 模式不要传
  --strict    把提醒也当作问题（退出码 1）
  --embed     嵌进 HTML 使用（不要求根 <svg> 有 xmlns）
  --help, -h  显示本帮助`;

function die(message, code = 2) {
  console.error(message);
  process.exit(code);
}

let file = null;
let stepsArg = null;
let strict = false;
let embed = false;

for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--help' || a === '-h') {
    console.log(USAGE);
    process.exit(0);
  } else if (a === '--strict') {
    strict = true;
  } else if (a === '--embed') {
    embed = true;
  } else if (a === '--steps') {
    const v = process.argv[++i];
    if (v === undefined || !/^\d+$/.test(v)) die('--steps 需要一个整数，例如 --steps 4');
    stepsArg = Number(v);
    if (stepsArg < 3 || stepsArg > 7) die('--steps 需为 3–7 的整数');
  } else if (a.startsWith('-')) {
    die(`未知参数：${a}\n\n${USAGE}`);
  } else if (!file) {
    file = a;
  } else {
    die(`多余的参数：${a}`);
  }
}

if (!file) die(USAGE);
if (!existsSync(file)) die(`找不到文件：${file}`);
let src;
try {
  src = fs.readFileSync(file, 'utf8');
} catch (e) {
  die(`无法读取文件 ${file}：${e.message}`);
}

const problems = [];
const warnings = [];
const addProblem = (msg) => { if (!problems.includes(msg)) problems.push(msg); };

const body = src.replace(/^\s*<\?xml[^>]*\?>\s*/i, '').trim();
const stripped = body.replace(/<!--[\s\S]*?-->/g, '');

if (!/^<svg[\s>]/i.test(stripped)) addProblem('不是以 <svg 开头');

/** 找到从 start 开始的标签的结束 '>'（忽略引号内的 '>'） */
function findTagEnd(s, start = 0) {
  let quote = null;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '>') {
      return i;
    }
  }
  return -1;
}

function parseAttrs(tag) {
  const attrs = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(tag))) attrs[m[1]] = m[2] ?? m[3];
  return attrs;
}

const rootTagEnd = findTagEnd(stripped);
const rootTag = rootTagEnd >= 0 ? stripped.slice(0, rootTagEnd + 1) : '';
const rootAttrs = parseAttrs(rootTag);

if (!('viewBox' in rootAttrs)) {
  addProblem('根 <svg> 缺 viewBox');
}
let vbWidth = null;
let vbHeight = null;
if ('viewBox' in rootAttrs) {
  const nums = rootAttrs.viewBox.trim().split(/[\s,]+/).map(Number);
  if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) {
    addProblem(`viewBox 格式不对：${rootAttrs.viewBox}（应为 "minX minY 宽 高"）`);
  } else {
    vbWidth = nums[2];
    vbHeight = nums[3];
  }
}
if ('width' in rootAttrs || 'height' in rootAttrs) {
  addProblem('根 <svg> 不能写 width/height，只留 viewBox');
}
if (!('xmlns' in rootAttrs) && !embed) {
  warnings.push('根 <svg> 没有 xmlns：单独存成 .svg 文件会打不开；嵌进 HTML 时可用 --embed');
}
if (Buffer.byteLength(src) > 12 * 1024) {
  addProblem(`超过 12KB（${Buffer.byteLength(src)} 字节）`);
}

// 扫描标签：引号内的 '>' 不会截断标签
const tagRe = /<(\/?)([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const tags = [];
let m;
while ((m = tagRe.exec(stripped))) {
  const full = m[0];
  const close = m[1] === '/';
  const name = m[2];
  const attrPart = m[3];
  const selfClosing = !close && attrPart.trimEnd().endsWith('/');
  tags.push({ full, close, name, attrs: parseAttrs(full), selfClosing });
}

// 文本内容检查（未转义 < 和 &）
const tagAnyRe = /<\/?[A-Za-z][\w:.-]*(?:"[^"]*"|'[^']*'|[^'">])*>/g;
function checkTextSegment(seg) {
  if (!seg.trim()) return;
  if (seg.includes('<')) {
    addProblem('文本里有未转义的 <：请改成 &lt;');
  }
  const badAmp = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;
  if (badAmp.test(seg)) {
    addProblem('文本里有未转义的 &：请改成 &amp;');
  }
}
{
  let last = 0;
  let tm;
  const textTagRe = new RegExp(tagAnyRe.source, 'g');
  while ((tm = textTagRe.exec(stripped))) {
    checkTextSegment(stripped.slice(last, tm.index));
    last = textTagRe.lastIndex;
  }
  checkTextSegment(stripped.slice(last));
}

// 禁用标签
const banned = new Set(['script', 'style', 'image', 'foreignobject', 'iframe', 'a']);
for (const t of tags) {
  if (banned.has(t.name.toLowerCase())) addProblem(`不许用 <${t.name}>`);
  for (const key of Object.keys(t.attrs)) {
    if (/^on[a-z]+$/i.test(key)) addProblem(`不许用 on… 事件属性：${key}`);
  }
}

// id 与引用
const ids = new Set();
const dupIds = new Set();
for (const t of tags) {
  const id = t.attrs.id;
  if (id === undefined) continue;
  if (ids.has(id)) dupIds.add(id);
  ids.add(id);
}
if (dupIds.size) addProblem(`id 重复：${[...dupIds].join('、')}`);

const refs = new Set();
for (const t of tags) {
  for (const [key, val] of Object.entries(t.attrs)) {
    if (key === 'href' || key.endsWith(':href') || key === 'src') {
      if (val.startsWith('#')) {
        if (val.length > 1) refs.add(val.slice(1));
      } else {
        addProblem(`外链：${key}="${val}"`);
      }
    }
    for (const mm of val.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
      const target = mm[2].trim();
      if (target.startsWith('#')) {
        if (target.length > 1) refs.add(target.slice(1));
      } else {
        addProblem(`外部 url(${target})`);
      }
    }
  }
}
for (const ref of refs) {
  if (!ids.has(ref)) addProblem(`引用了不存在的 id：#${ref}`);
}

// 标签配对
const stack = [];
for (const t of tags) {
  if (t.selfClosing) continue;
  if (t.close) {
    const top = stack.pop();
    if (top !== t.name) {
      addProblem(`标签没配对：</${t.name}>（期待 </${top ?? '无'}>）`);
      break;
    }
  } else {
    stack.push(t.name);
  }
}
if (stack.length) addProblem(`没闭合的标签：${stack.join('、')}`);

// data-step / data-say 分页标注
const dsteps = [];
const dsay = [];
for (const t of tags) {
  if ('data-step' in t.attrs) dsteps.push(t.attrs['data-step']);
  if ('data-say' in t.attrs) dsay.push(t.attrs['data-say']);
}

const pageRanges = [];
for (const v of dsteps) {
  if (!/^\d+(?:-\d+)?$/.test(v)) {
    addProblem(`data-step 格式不对：${v}（应为 N 或 N-M）`);
    continue;
  }
  const [a, b] = v.includes('-') ? v.split('-').map(Number) : [Number(v), Number(v)];
  if (a < 2) addProblem(`data-step 不应小于 2：${v}（第 1 页起就在的元素不标 data-step）`);
  if (b < a) addProblem(`data-step 页码范围倒置：${v}`);
  if (stepsArg !== null && b > stepsArg) addProblem(`data-step 超出页数：${v}（共 ${stepsArg} 页）`);
  pageRanges.push([a, b]);
}

let prevSay = 0;
const sayPages = [];
for (const v of dsay) {
  if (!/^\d+$/.test(v)) {
    addProblem(`data-say 格式不对：${v}（应为单个页码 N）`);
    continue;
  }
  const n = Number(v);
  if (n < 1) addProblem(`data-say 不应小于 1：${v}`);
  if (stepsArg !== null && n > stepsArg) addProblem(`data-say 超出页数：${v}（共 ${stepsArg} 页）`);
  if (n <= prevSay) addProblem(`data-say 页码没有递增：${prevSay} → ${n}`);
  prevSay = n;
  sayPages.push(n);
}

const maxStepPage = pageRanges.length ? Math.max(...pageRanges.map((r) => r[1])) : 0;
const maxSayPage = sayPages.length ? Math.max(...sayPages) : 0;
const inferredSteps = Math.max(maxStepPage, maxSayPage);

if (stepsArg !== null) {
  if (!dsteps.length && !dsay.length) {
    warnings.push(`传了 --steps ${stepsArg}，但图里没有 data-step / data-say`);
  } else if (inferredSteps < stepsArg) {
    warnings.push(`没有元素延续到第 ${stepsArg} 页（最大标注到第 ${inferredSteps} 页）`);
  }
  if (inferredSteps > stepsArg) {
    addProblem(`标注超过 --steps ${stepsArg}：最大到第 ${inferredSteps} 页`);
  }
} else if (dsteps.length || dsay.length) {
  if (inferredSteps < 3 || inferredSteps > 7) {
    warnings.push(`推断分页数为 ${inferredSteps}，规则要求 3–7 页（或确认总页数后传 --steps）`);
  }
}
if (dsteps.length && !dsay.length) {
  warnings.push('有 data-step 但没有 data-say：讲的话没画进图里？');
}
if (!dsteps.length && dsay.length) {
  warnings.push('有 data-say 但没有 data-step：这句话对应的变化没有标出来？');
}
for (const n of sayPages) {
  if (n > 1 && pageRanges.length && !pageRanges.some(([a, b]) => n >= a && n <= b)) {
    warnings.push(`data-say="${n}" 没有对应页范围内的 data-step`);
  }
}

// 画布尺寸
const isSteps = stepsArg !== null || dsteps.length > 0 || dsay.length > 0;
if (vbWidth !== null) {
  const expected = isSteps ? 600 : 720;
  if (vbWidth !== expected) {
    warnings.push(`viewBox 宽度是 ${vbWidth}，${isSteps ? '分页图' : '单张图'}建议宽度 ${expected}`);
  }
  if (vbHeight !== null && (vbHeight < 240 || vbHeight > 520)) {
    warnings.push(`viewBox 高度是 ${vbHeight}，建议范围 240–520`);
  }
}

// 文本数量与可读性提醒
const texts = tags.filter((t) => t.name === 'text').length;
if (!texts) warnings.push('图里没有 <text>：是纯几何图？');
if (texts > 80) warnings.push(`字块太多（${texts}）：可能读不过来`);
if (texts > 0 && !/font-family\s*=/.test(stripped)) {
  warnings.push('没有设置 font-family：不同平台可能落到衬线字体');
}
if (!rootAttrs.role && !rootAttrs['aria-label'] && !tags.some((t) => t.name === 'title')) {
  warnings.push('缺少无障碍信息：建议加 role="img" + aria-label，或 <title>/<desc>');
}
if (/var\(--/.test(stripped) && !/var\(--[^,)]+,/.test(stripped)) {
  warnings.push('用了 var(--…)：单独打开时没有值；单独用请写回退色 var(--x,#hex)');
}

if (strict) {
  for (const w of warnings) addProblem(`（严格）${w}`);
  warnings.length = 0;
}

for (const w of warnings) console.warn('提醒：' + w);
if (problems.length) {
  console.error('有问题：\n' + problems.map((x) => ' - ' + x).join('\n'));
  process.exit(1);
}
console.log(`通过${warnings.length ? `（${warnings.length} 条提醒）` : ''}：${file}`);
