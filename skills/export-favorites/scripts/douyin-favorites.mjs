#!/usr/bin/env node
// 用官方 douyin-open-cli 导出当前账号的抖音收藏，产出 export-formats.mjs 能吃的原始 JSON。
//
// 用法:
//   node scripts/douyin-favorites.mjs [--out DIR] [--count 30] [--max-pages 300] [--limit 0] [--cli PATH]
//
// 输出:
//   <out>/douyin_favorites_raw.json   { platform:"douyin", total, data:[{title,url,author,...}] }
//   stdout 最后一行是汇总 JSON（ok / total / pages / stopped / file）。
//
// 退出码: 0 成功；2 需要扫码登录；3 找不到 CLI；1 其它错误。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ID_KEYS = ['item_id', 'itemId', 'ItemId', 'aweme_id', 'awemeId', 'AwemeId', 'id', 'Id', 'group_id', 'groupId', 'GroupId'];
const TIME_KEYS = ['collect_time', 'collectTime', 'CollectTime', 'collect_time_us'];
const CURSOR_KEYS = ['next_cursor', 'nextCursor', 'NextCursor', 'cursor', 'Cursor', 'next_max_time', 'nextMaxTime', 'NextMaxTime', 'max_time', 'maxTime', 'MaxTime'];

export function collectTime(item) {
  for (const key of TIME_KEYS) {
    const v = item?.[key];
    if (typeof v === 'number' && v > 0) return v < 1e14 ? v * 1e6 : v;
    if (typeof v === 'string' && /^\d+$/.test(v) && Number(v) > 0) {
      const n = Number(v);
      return n < 1e14 ? n * 1e6 : n;
    }
  }
  return null;
}

const pick = (...values) => values.find((v) => typeof v === 'string' && v.trim())?.trim() ?? '';

// 抖音的 item id 是 19 位整数，超过 JS 安全整数范围；直接 JSON.parse 会丢精度。
// 在字符串外把超大整数字面量包成字符串，再交给 JSON.parse。
export function parseJsonLossless(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; out += c; continue; }
    if (c === '-' || (c >= '0' && c <= '9')) {
      let j = i;
      let token = '';
      if (text[j] === '-') token += text[j++];
      while (j < text.length && text[j] >= '0' && text[j] <= '9') token += text[j++];
      if (text[j] === '.' || text[j] === 'e' || text[j] === 'E') {
        out += token;
        i = j - 1;
        continue;
      }
      const digits = token.replace('-', '');
      out += digits.length >= 16 && BigInt(token) > BigInt(Number.MAX_SAFE_INTEGER) ? `"${token}"` : token;
      i = j - 1;
      continue;
    }
    out += c;
  }
  return JSON.parse(out);
}

export function normalizeItem(item) {
  // 真实返回：{ ItemInfo: { BaseInfo, ShareInfo, StatisticsInfo... }, RelatedUserInfo: { "<uid>.<gid>": { BaseInfo } } }
  // 也兼容扁平结构（item_id/title/author/share_url 直接在顶层），便于测试和版本变化。
  const info = item?.ItemInfo ?? item?.itemInfo ?? item;
  const base = info?.BaseInfo ?? info?.baseInfo ?? info;
  const shareUrl = pick(
    info?.ShareInfo?.Url,
    info?.ShareInfo?.url,
    info?.shareInfo?.url,
    item?.share_info?.share_url,
    item?.shareInfo?.shareUrl,
  );
  // 分享链接里的数字是精确的；BaseInfo.Id 在 JSON 解析后可能已经丢精度
  const urlId = /(?:video|note)\/(\d{10,})/i.exec(shareUrl ?? '')?.[1];
  const id = String(
    urlId ??
    base?.Id ?? base?.ItemId ?? base?.item_id ?? base?.AwemeId ?? base?.aweme_id ??
    item?.Id ?? item?.item_id ?? item?.aweme_id ?? '',
  ).trim();
  const rawTitle = pick(
    base?.ItemTitle,
    base?.item_title,
    base?.Title,
    base?.title,
    base?.Desc,
    base?.desc,
    base?.Caption,
    base?.caption,
    item?.item_title,
    item?.title,
    item?.desc,
  );
  const title = rawTitle.split(/\r?\n/)[0].trim().slice(0, 160);
  let author = pick(
    item?.author?.nickname,
    item?.author?.Nickname,
    item?.author?.name,
    item?.author_name,
    item?.nickname,
  );
  const related = item?.RelatedUserInfo ?? item?.relatedUserInfo;
  if (!author && related && typeof related === 'object') {
    const first = Object.values(related)[0];
    author = pick(first?.BaseInfo?.Nickname, first?.BaseInfo?.NickName, first?.Nickname, first?.nickname);
  }
  let url = pick(shareUrl, item?.share_url, item?.url, item?.link);
  if (id) {
    const kind = /\/note\//i.test(shareUrl ?? '') ? 'note' : 'video';
    url = `https://www.douyin.com/${kind}/${id}`;
  }
  if (!title && !url) return null;
  const time = collectTime(base) ?? collectTime(item);
  return {
    platform: 'douyin',
    title: title || (id ? `抖音作品 ${id}` : url),
    url,
    author,
    ...(id ? { item_id: id } : {}),
    ...(time ? { collect_time: time } : {}),
  };
}

function arraysWithIds(node, depth = 0, out = []) {
  if (!node || typeof node !== 'object' || depth > 8) return out;
  const isItem = (x) => x && typeof x === 'object' &&
    (ID_KEYS.some((k) => x[k] != null) || x.ItemInfo || x.itemInfo);
  if (Array.isArray(node)) {
    if (node.some(isItem)) out.push(node);
    for (const v of node.slice(0, 3)) arraysWithIds(v, depth + 1, out);
    return out;
  }
  for (const v of Object.values(node)) arraysWithIds(v, depth + 1, out);
  return out;
}

export function findItems(root) {
  return arraysWithIds(root).sort((a, b) => b.length - a.length)[0] ?? [];
}

export function findCursor(root, below = null) {
  const hits = [];
  const walk = (node, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 8) return;
    if (Array.isArray(node)) {
      for (const v of node) walk(v, depth + 1);
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (CURSOR_KEYS.includes(k)) {
        const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null);
        if (n && n > 0 && (below == null || n < below)) hits.push({ key: k, n });
      }
    }
    for (const v of Object.values(node)) walk(v, depth + 1);
  };
  walk(root);
  if (!hits.length) return null;
  // 优先 next_cursor/cursor；max_time 可能只是回显请求上界，排在最后
  hits.sort((a, b) => CURSOR_KEYS.indexOf(a.key) - CURSOR_KEYS.indexOf(b.key) || b.n - a.n);
  return hits[0].n;
}

export function findHasMore(root) {
  let found;
  const walk = (node, depth = 0) => {
    if (found !== undefined || !node || typeof node !== 'object' || depth > 8) return;
    if (Array.isArray(node)) {
      for (const v of node) walk(v, depth + 1);
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if ((k === 'has_more' || k === 'hasMore' || k === 'HasMore') && typeof v === 'boolean') { found = v; return; }
    }
    for (const v of Object.values(node)) walk(v, depth + 1);
  };
  walk(root);
  return found;
}

function findCli() {
  const candidates = [];
  if (process.env.DOUYIN_CLI_PATH) candidates.push(process.env.DOUYIN_CLI_PATH);
  if (process.platform === 'win32') {
    if (process.env.LOCALAPPDATA) {
      candidates.push(path.join(process.env.LOCALAPPDATA, 'douyin-open-cli', 'bin', 'douyin-open-cli.exe'));
    }
  } else {
    candidates.push(path.join(os.homedir(), '.local', 'bin', 'douyin-open-cli'));
  }
  for (const c of candidates) if (c && fs.existsSync(c)) return c;
  return process.platform === 'win32' ? 'douyin-open-cli.exe' : 'douyin-open-cli';
}

function runCli(cli, argv) {
  const opts = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] };
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(cli)) {
    return execFileSync('cmd.exe', ['/d', '/s', '/c', cli, ...argv], opts);
  }
  return execFileSync(cli, argv, opts);
}

const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function parseCliJson(cli, argv) {
  try {
    return { ok: true, json: parseJsonLossless(runCli(cli, argv).trim()) };
  } catch (err) {
    const stdout = String(err.stdout ?? '').trim();
    const stderr = String(err.stderr ?? '').trim();
    let json = null;
    if (stdout) { try { json = parseJsonLossless(stdout); } catch { /* 不是 JSON */ } }
    return { ok: false, code: err.code === 'ENOENT' ? 127 : (err.status ?? 1), json, stdout, stderr };
  }
}

const parseArgs = (argv) => {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) continue;
    const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = m[2] ?? argv[++i];
  }
  return out;
};

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const outDir = path.resolve(args.out || 'douyin-favorites');
  const count = Math.min(30, Math.max(1, Number(args.count) || 30));
  const maxPages = Math.max(1, Number(args.maxPages) || 300);
  const limit = Math.max(0, Number(args.limit) || 0);
  const cli = args.cli || process.env.DOUYIN_CLI_PATH || findCli();

  const status = parseCliJson(cli, ['auth', 'status', '--output', 'json']);
  if (!status.ok && status.code === 127) {
    console.error(JSON.stringify({ ok: false, error: 'cli_not_found', cli, hint: '安装官方 douyin-open-cli，或设置 DOUYIN_CLI_PATH / --cli。' }, null, 2));
    return 3;
  }
  const statusData = status.json?.data ?? status.json ?? {};
  const hasLoggedField = Object.prototype.hasOwnProperty.call(statusData, 'logged_in');
  if (statusData.logged_in !== true) {
    if (!hasLoggedField && !status.ok && status.code !== 127) {
      const detail = [status.stdout, status.stderr].filter(Boolean).join('\n').slice(0, 2000);
      console.error(JSON.stringify({ ok: false, error: 'auth_status_failed', cli, detail }, null, 2));
      return 1;
    }
    console.log(JSON.stringify({
      ok: false,
      need_login: true,
      cli,
      message: 'douyin-open-cli 未登录或登录已过期。先运行 `douyin-open-cli auth login --begin` 展示二维码，用户扫码确认后再 `--complete`。',
    }, null, 2));
    return 2;
  }

  const data = [];
  const seen = new Set();
  let maxTime = null;
  let pages = 0;
  let stopped = 'max-pages';
  let noNewStreak = 0;

  const write = () => {
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, 'douyin_favorites_raw.json');
    fs.writeFileSync(file, JSON.stringify({
      platform: 'douyin',
      source: 'douyin-open-cli user favorites',
      exportTime: new Date().toISOString(),
      total: data.length,
      data,
    }, null, 2), 'utf8');
    return file;
  };

  while (pages < maxPages) {
    const cmd = ['user', 'favorites', '--output', 'json', '--count', String(count)];
    if (maxTime != null) cmd.push('--max-time', String(maxTime));
    let res;
    for (let attempt = 1; attempt <= 4; attempt++) {
      res = parseCliJson(cli, cmd);
      if (res.ok && res.json?.ok !== false) break;
      const detail = [res.stdout, res.stderr, res.json?.error?.message, res.json?.data?.err_msg].filter(Boolean).join('\n');
      if (/cli_not_found|ENOENT/i.test(detail)) {
        console.error(JSON.stringify({ ok: false, error: 'cli_not_found', cli, hint: '安装官方 douyin-open-cli，或设置 DOUYIN_CLI_PATH / --cli。' }, null, 2));
        return 3;
      }
      if (/AUTH_REQUIRED|AUTH_REFRESH_FAILED|登录|授权/i.test(detail)) {
        console.log(JSON.stringify({ ok: false, need_login: true, detail: detail.slice(0, 2000), cli }, null, 2));
        return 2;
      }
      if (attempt === 4) {
        write();
        console.error(JSON.stringify({
          ok: false,
          error: 'cli_failed',
          cli,
          command: cmd,
          attempts: attempt,
          file: path.join(outDir, 'douyin_favorites_raw.json'),
          total: data.length,
          pages,
          detail: detail.slice(0, 3000),
        }, null, 2));
        return 1;
      }
      const wait = 1000 * 2 ** (attempt - 1);
      console.error(`第 ${pages + 1} 页失败（${(res.json?.data?.err_msg || res.json?.error?.message || '未知错误').slice(0, 80)}），${wait / 1000}s 后重试 ${attempt}/4`);
      sleepSync(wait);
    }

    const json = res.json;
    const items = findItems(json);
    pages++;
    let added = 0;
    for (const raw of items) {
      const item = normalizeItem(raw);
      if (!item) continue;
      const key = item.item_id || item.url;
      if (seen.has(key)) continue;
      seen.add(key);
      data.push(item);
      added++;
      if (limit && data.length >= limit) break;
    }
    write();

    if (limit && data.length >= limit) { stopped = 'limit'; break; }
    if (!items.length) { stopped = 'empty'; break; }
    if (added === 0) {
      if (++noNewStreak >= 3) { stopped = 'no-new'; break; }
    } else noNewStreak = 0;

    const more = findHasMore(json);
    if (more === false) { stopped = 'has-more-false'; break; }

    const cursor = findCursor(json, maxTime);
    const times = items.map(collectTime).filter((n) => n != null).sort((a, b) => a - b);
    const next = cursor ?? times[0] ?? null;
    if (!next || next === maxTime) { stopped = 'no-cursor'; break; }
    maxTime = next;

    // 每页落盘后打印一次进度，方便长任务观察
    console.error(`已导出 ${data.length} 条（第 ${pages} 页）`);
    write();
  }

  const file = write();
  console.log(JSON.stringify({ ok: true, file, total: data.length, pages, stopped }, null, 2));
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exitCode = main();
