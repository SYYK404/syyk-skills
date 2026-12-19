# Vibe Learning 输出协议

只有在目标明确是 Vibe Learning（或支持同样 `data-step` / `data-say` 协议的宿主）时，才使用这里的分页协议和 JSON 格式。

## 先选对模式

- **独立 SVG**：用户要一张能单独打开的 `.svg` 文件或通用图解。用 `draw` 模式，所有内容直接画全，不用 `data-step` / `data-say`；这些属性在普通浏览器里不会分页，只会原样显示成完整图。
- **Vibe Learning 嵌入**：用一行一个 JSON 对象的格式，`kind` 取 `draw` 或 `steps`。`steps` 的分页由播放器负责隐藏/显示元素。

## JSON 格式

每行一个 JSON：

```json
{"t":"text","md":"…"}
{"t":"view","kind":"draw","title":"这张图在看什么","alt":"一句话：画了什么、用的什么比喻","svg":"<svg…>"}
```

分页图把 `kind` 换成 `steps`，并在 `svg` 前给 `steps` 数组：

```json
{"t":"view","kind":"steps","title":"…","alt":"…","steps":[{"say":"第 1 页那句话"},{"say":"第 2 页那句话"}],"svg":"<svg…>"}
```

- `title`：这张图在看什么。
- `alt`：一句话说明画了什么、用了什么比喻，方便后续复用同一套画面。
- `steps` 数组长度必须等于总页数（3–7），每页一个 `say`。
- SVG 里使用页面变量时写带回退的形式：`fill="var(--ink,#16202B)"`；可用变量：`--ink`、`--accent`、`--accent-soft`、`--marker`、`--ok`、`--r-causes`、`--r-contrast`。

## 分页标注协议

- 只画**一张完整的图**：所有元素都在最终页存在。不标 `data-step` 的元素从第 1 页起就在。
- `data-step="2"` 表示第 2 页起出现；`data-step="2-3"` 表示只在第 2–3 页出现。一个变化的几样东西用 `<g data-step="2">` 包起来。
- 页码格式只允许 `N` 或 `N-M`，`N >= 2`，`N <= M`，不能超过总页数。
- 每页要讲的那句话画在图里、挨着这个变化：外层 `<g data-say="3">`，第 3 页出现，翻过去后变淡。`data-say` 页码按文档顺序递增，每页只放一次，不另在图上方放总说明。
- 一页就是一句话说得完的「发生了什么」；要「然后」「同时」才说得完的，是两个变化，分两页。
- 为这个变化服务的几样东西一起出现，不要只让一个框或一根箭头单独占一页。
- 3–7 页；最后一页是完整图（没有元素仍被隐藏）。
- 让眼睛落到新东西上：给它加一圈只在这一页出现的黄圈，例如给目标元素外面套 `<rect … fill="none" stroke="#FFE07A" stroke-width="4" data-step="3-3"/>`。

## 分页自检

示例见 [examples.md](examples.md) 中的三页小图。定稿前确认：

- [ ] 只有 `steps` 模式使用 `data-step` / `data-say`；独立 SVG 不用。
- [ ] 总页数 3–7；`data-step` 的起始页 ≥ 2 且不超过总页数。
- [ ] `data-step` 页码范围 `N-M` 满足 `N <= M`。
- [ ] `data-say` 页码递增、与 `steps` 数组和页面变化对应。
- [ ] 最后一页包含全部元素。
