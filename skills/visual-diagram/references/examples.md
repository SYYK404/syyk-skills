# 图表示例

## draw：单张图最小骨架

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" role="img" aria-label="姐姐把 3 个平均分成 3 份，每份 1 个，妹妹拿到其中 1 份" font-family="-apple-system, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif">
  <title>平均分成 3 份</title>
  <desc>姐姐把 3 个苹果平均分成 3 份，每份 1 个，妹妹拿到其中 1 份。</desc>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 Z" fill="#465363"/>
    </marker>
  </defs>
  <rect x="40" y="60" width="180" height="72" rx="10" fill="#E8EBFB" stroke="#2E44C6"/>
  <text x="130" y="90" text-anchor="middle" font-size="16" fill="#16202B">姐姐</text>
  <text x="130" y="112" text-anchor="middle" font-size="14" fill="#465363">把 3 个平均分成 3 份</text>
  <line x1="220" y1="96" x2="300" y2="96" stroke="#465363" stroke-width="1.5" marker-end="url(#arrow)"/>
  <text x="260" y="86" text-anchor="middle" font-size="13" fill="#465363">每份 1 个</text>
  <rect x="300" y="60" width="180" height="72" rx="10" fill="#FFFFFF" stroke="#DCE1E7"/>
  <text x="390" y="90" text-anchor="middle" font-size="16" fill="#16202B">妹妹</text>
  <text x="390" y="112" text-anchor="middle" font-size="14" fill="#465363">拿到其中 1 份</text>
</svg>
```

说明：位置、大小和箭头分别表示数量和分配关系；关系由箭头画出，不在文字里用 `→`。关键词带真术语「平均分成 3 份」。

## steps：三页分页示例（Vibe Learning）

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 380" role="img" aria-label="三页分页图：姐姐把 3 个苹果平均分成 3 份，妹妹拿走其中 1 份" font-family="-apple-system, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif">
  <title>分 3 份</title>
  <desc>第 1 页展示 3 个苹果和姐姐、妹妹；第 2 页姐姐把苹果平均分成 3 份；第 3 页妹妹拿走其中 1 份。</desc>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 Z" fill="#465363"/>
    </marker>
  </defs>

  <!-- 第 1 页起就在 -->
  <g data-say="1">
    <text x="300" y="56" text-anchor="middle" font-size="15" fill="#16202B">桌上有 3 个苹果，妹妹想拿其中 1 份。</text>
  </g>
  <circle cx="120" cy="98" r="14" fill="#E8EBFB" stroke="#2E44C6"/>
  <circle cx="160" cy="98" r="14" fill="#E8EBFB" stroke="#2E44C6"/>
  <circle cx="200" cy="98" r="14" fill="#E8EBFB" stroke="#2E44C6"/>
  <rect x="70" y="135" width="180" height="64" rx="10" fill="#E8EBFB" stroke="#2E44C6"/>
  <text x="160" y="162" text-anchor="middle" font-size="16" fill="#16202B">姐姐</text>
  <text x="160" y="184" text-anchor="middle" font-size="13" fill="#465363">负责平均分</text>
  <rect x="410" y="135" width="150" height="64" rx="10" fill="#FFFFFF" stroke="#DCE1E7"/>
  <text x="485" y="162" text-anchor="middle" font-size="16" fill="#16202B">妹妹</text>
  <text x="485" y="184" text-anchor="middle" font-size="13" fill="#465363">想拿 1 份</text>

  <!-- 第 2 页：出现分组和说明 -->
  <g data-step="2">
    <line x1="160" y1="199" x2="160" y2="213" stroke="#465363" stroke-width="1.5" marker-end="url(#arrow)"/>
    <rect x="35" y="215" width="330" height="66" rx="10" fill="#F5F7FA" stroke="#DCE1E7"/>
    <rect x="45" y="227" width="90" height="42" rx="8" fill="#FFFFFF" stroke="#DCE1E7"/>
    <text x="90" y="253" text-anchor="middle" font-size="13" fill="#16202B">第 1 份</text>
    <rect x="150" y="227" width="90" height="42" rx="8" fill="#FFFFFF" stroke="#DCE1E7"/>
    <text x="195" y="253" text-anchor="middle" font-size="13" fill="#16202B">第 2 份</text>
    <rect x="255" y="227" width="90" height="42" rx="8" fill="#FFFFFF" stroke="#DCE1E7"/>
    <text x="300" y="253" text-anchor="middle" font-size="13" fill="#16202B">第 3 份</text>
    <text x="200" y="308" text-anchor="middle" font-size="14" fill="#465363">每份都是 1 个苹果</text>
  </g>
  <g data-say="2">
    <text x="300" y="336" text-anchor="middle" font-size="15" fill="#16202B">姐姐把 3 个苹果平均分成 3 份，每份 1 个。</text>
  </g>

  <!-- 第 3 页：妹妹拿走 1 份，黄圈只在这一页出现 -->
  <g data-step="3">
    <path d="M 345 248 H 485 V 207" fill="none" stroke="#465363" stroke-width="1.5" marker-end="url(#arrow)"/>
    <text x="415" y="240" text-anchor="middle" font-size="13" fill="#465363">拿走 1 份</text>
  </g>
  <rect x="248" y="220" width="104" height="56" rx="12" fill="none" stroke="#FFE07A" stroke-width="4" data-step="3-3"/>
  <g data-say="3">
    <text x="300" y="364" text-anchor="middle" font-size="15" fill="#16202B">妹妹拿走其中 1 份，也就是 1 个苹果。</text>
  </g>
</svg>
```

说明：

- 第 1 页：只有基础元素和 `data-say="1"` 的引导句。
- 第 2 页：`<g data-step="2">` 让分组一起出现，`data-say="2"` 的说明紧挨着新内容。
- 第 3 页：`<g data-step="3">` 画出妹妹拿走的箭头，黄圈 `data-step="3-3"` 只在第 3 页出现；最后一页是完整图。
- 校验：`node scripts/check.mjs diagram.svg --steps 3`（把上面的 SVG 保存为 `diagram.svg` 后执行）。
