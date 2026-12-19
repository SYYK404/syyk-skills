#!/usr/bin/env node
// check.mjs 的最小回归测试：node --test scripts/check.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'check.mjs');
const skillDir = join(here, '..');
const tmp = mkdtempSync(join(tmpdir(), 'visual-diagram-test-'));

const baseSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" role="img" aria-label="示例" font-family="sans-serif">
  <rect x="10" y="10" width="100" height="40" fill="#E8EBFB"/>
  <text x="60" y="36" text-anchor="middle" font-size="14" fill="#16202B">示例</text>
</svg>
`;

function run(svg, args = [], name = 'test.svg') {
  const file = join(tmp, name);
  writeFileSync(file, svg);
  return spawnSync(process.execPath, [script, file, ...args], { encoding: 'utf8' });
}

test('draw 骨架通过', () => {
  const r = run(baseSvg);
  assert.equal(r.status, 0, r.stderr);
});

test('examples.md 里的示例通过', () => {
  const md = readFileSync(join(skillDir, 'references', 'examples.md'), 'utf8');
  const blocks = [...md.matchAll(/```svg\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.equal(blocks.length, 2);
  assert.equal(run(blocks[0], [], 'draw.svg').status, 0);
  const r = run(blocks[1], ['--steps', '3'], 'steps.svg');
  assert.equal(r.status, 0, r.stderr);
});

test('硬规矩失败：width/height、viewBox、外链 id、未转义文本', () => {
  const bad = baseSvg
    .replace('viewBox="0 0 720 300"', 'viewBox="0 0 720 300" width="720"')
    .replace('示例</text>', 'R&D a < b</text>')
    .replace('</svg>', '<line x1="0" y1="0" x2="10" y2="10" marker-end="url(#missing)"/></svg>');
  const r = run(bad);
  assert.equal(r.status, 1);
  for (const needle of ['width/height', '未转义的 <', '未转义的 &', '#missing']) {
    assert.match(r.stderr, new RegExp(needle));
  }
});

test('分页标注错误会失败', () => {
  const bad = baseSvg.replace(
    '</svg>',
    '<g data-step="1-2"><text x="10" y="80">x</text></g><g data-say="5"><text x="10" y="100">y</text></g></svg>',
  );
  const r = run(bad, ['--steps', '4']);
  assert.equal(r.status, 1);
  for (const needle of ['不应小于 2', 'data-say 超出页数', '超过 --steps 4']) {
    assert.match(r.stderr, new RegExp(needle));
  }
});

test('--strict 把提醒转成失败', () => {
  const warn = baseSvg.replace(' viewBox="0 0 720 300"', ' viewBox="0 0 700 300"');
  assert.equal(run(warn).status, 0);
  assert.equal(run(warn, ['--strict']).status, 1);
});

test('--help 与缺失文件', () => {
  const help = spawnSync(process.execPath, [script, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--steps N/);
  const missing = spawnSync(process.execPath, [script, join(tmp, 'nope.svg')], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /找不到文件/);
});
