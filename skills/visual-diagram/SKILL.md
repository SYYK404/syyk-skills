---
name: visual-diagram
description: "把一段解释画成一张自解释的 SVG 图：先想清模型（有哪几样东西、怎么连、哪条规律），再设计布局；讲的是有先后的事就分页边讲边画。用户说「画一张图」「图解」「示意图」「把过程画出来」「画个流程」「结构图」「diagram」「draw」时使用。"
---

# 画一张能读懂的图

图不是装饰，是把一个模型摆到纸上：**有哪几样东西、它们怎么连、背后是哪一条规律**。看图的人应该能顺着图自己往下推。下面的规矩是从 Vibe Learning 的 `answer-spec.md` 里提炼的，按它画，图才不像「换了个排版的文字」。

## 参考文件

按需加载：

- 坐标、字号、框宽估算、转义、连线与颜色细则：[references/layout.md](references/layout.md)
- 完整 draw / steps 示例与反模式：[references/examples.md](references/examples.md)
- Vibe Learning 的 JSON 输出与 `data-step` / `data-say` 分页协议：[references/vibe-learning.md](references/vibe-learning.md)

## 先想清楚（不用写出来）

1. 要让他懂，**最少**需要哪几样东西、哪一条规律？东西越少越好。
2. 这个模型「长」什么样：谁包含谁，什么在动、往哪动，谁大谁小，前后怎么变。
3. 用模型推一步：「所以，如果……就会……」。能画成前后两个状态并排最好。
4. 这一步涉及的真术语，一个都别漏，每个准备一句大白话。

## 选一种画法

- **一张图（draw，默认）**：只讲一个关系、两三样东西。独立 `.svg` 或普通图解一律用这个模式。
- **分页（steps）**：讲的是有先后的事（一个过程、一段代码怎么一行行算、东西一路怎么走），或者图上的东西超过三四样。像老师在白板上边讲边画：一页出一个变化，最后一页是完整的图。仅当目标明确是 Vibe Learning（或支持 `data-step` / `data-say` 的宿主）时使用；单独存成 `.svg` 不会分页。

## 画布与排版（硬规矩）

- 完整 `<svg>`，必须写 `viewBox`，**不写 width/height**。一张图宽 720（`viewBox="0 0 720 高"`），分页图宽 600；高度按需要，一般 240–520。
- 单独存成 `.svg` 文件时，根 `<svg>` 要带 `xmlns="http://www.w3.org/2000/svg"`、`role="img"` 和 `aria-label`（可加 `<title>` / `<desc>`），否则浏览器会把它当普通 XML 显示源码。嵌进 HTML 或 Vibe Learning 时可以不带。
- 统一 `font-family`（如 `-apple-system, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif`），避免落到默认衬线字体。
- 字号：标签 15–16，小注 13–14，标题性大字 18。中文一个字宽约等于字号——**先算好位置**：字不压字、不压线、不出边界，框要比里面的字宽。估算公式与基线规则见 [references/layout.md](references/layout.md)。
- SVG 不会自动换行。换行用多个 `<text>` 或 `<tspan>`；一行太长就主动断行。
- 文本内容要转义 XML 特殊字符：`&amp;`、`&lt;`、`&gt;`。
- 箭头用 `<marker>`，`id` 随便起；一个文件里 id 不能重复，引用的 `url(#id)` 必须存在。
- 整个文件不超过 12 KB。
- **不要** `<script>`、`<style>`、`<image>`、`<foreignObject>`、`<iframe>`、`<a>`、外部链接、`on*` 事件属性、外部 `url()`。
- 颜色：默认用具体色值；只有明确嵌入 Vibe Learning 时才用带回退的页面变量 `fill="var(--accent,#2E44C6)"`。常用色：正文 `#16202B`、次要 `#465363`、线 `#DCE1E7`、主色蓝 `#2E44C6`、浅蓝 `#E8EBFB`、黄 `#FFE07A`、绿 `#1C7A51`、橙 `#B4590A`、红 `#B3261E`。

## 画什么才算图

- 位置、大小、包含、箭头、颜色都要表示模型里的东西。**不要把一句句话装进一排方框**，那只是换了排版的文字。
- 图上的字写成完整的句子，说清谁、做什么、为什么。写「目的 IP 不在局域网里，按默认路由交给默认网关」，不写「其他 → 路由器」。
- 字里不用 →、/、= 表示关系；关系用真的箭头和位置画出来。
- 图里的东西用真名字（术语）当标签，下面跟一句大白话小注，比如「默认网关」下面写「家里路由器，往外送的第一站」。写真名「DNS 服务器」，不要只写比喻「电话簿」。
- 要讲清某样东西怎么决定，让它「开口说话」：旁边画个气泡，写它心里想的那句完整的话，话里照样用真术语。
- 最重要的一处用黄色或主色点出来。
- 一张图讲一个模型；确实讲不清才画第二张，最多两张。分页图本身已经是一张完整的图，不需要再拆第二张。
- 图里不要突然冒出没讲过的新东西（比如一张表）；要用，先在正文里说清它是什么。

### 反例与正例

- 反例：一排等大的方框里各写一整句话，用 `→` 号连接，再给每个框随机配色。读者只能按顺序读文字，看不出模型。
- 反例：箭头从框中心连到框中心穿过文字；标签压在箭头上；`x` 和 `a < b` 没转义导致 SVG 无法解析。
- 正例：位置与包含表达层次（谁在谁里面），箭头只表示真实的流动方向，大小/圈选表达重要程度；节点里是真术语 + 一句大白话；关系由箭头画出而不是文字符号；关键变化用主色或黄圈点出。

## 分页：一页一个变化

仅在 Vibe Learning 的 `steps` 模式使用，完整协议见 [references/vibe-learning.md](references/vibe-learning.md)：

- 只画**一张完整的图**，给每样东西标 `data-step="2"`（第 2 页起出现）或 `data-step="2-3"`（只在第 2–3 页）；不标的从第 1 页起就在。一个变化的几样东西用 `<g data-step="2">` 包起来。
- 每页要讲的那句话画在图里、挨着这个变化：外面包 `<g data-say="3">`，第 3 页出现，翻过去以后变淡。一句话只说一次，图上面不另放说明。
- 一页就是一句话说得完的「发生了什么」；要「然后」「同时」才说得完的，是两个变化，分两页。
- 为这个变化服务的几样东西一起出来；别把一个框、一根箭头单独占一页。
- 3 到 7 页。新的慢走、熟的快走。
- 让眼睛落到新东西上：给它加一圈只在这一页出现的黄圈（`data-step="3-3"`）。

## 输出与交付

根据宿主选择交付方式，**不要让用户只看得到 SVG 源码**：

- **能写文件 / 开浏览器**（如终端 agent）：把图保存成 `.svg` 文件并告知路径；能预览就用 `open`（macOS）或 `xdg-open`（Linux）打开，或转 PNG 预览（如 `qlmanage -t -s 1440 -o . x.svg`、`rsvg-convert`、`magick`）。需要在对话里展示时，再附一句图讲了什么。
- **纯文本对话、无法渲染**：给 ```` ```svg ```` 代码块，并说明把它保存为 `.svg` 后用浏览器打开即可查看。
- **Vibe Learning**：按 [references/vibe-learning.md](references/vibe-learning.md) 的一行一个 JSON 格式输出；`draw` 给 `title` / `alt` / `svg`，`steps` 另给 `steps` 数组。

正文结构：

1. 先用一句话直接回答，或说这张图要走到哪（不要铺垫）。
2. 空一行，给出图（按上面的交付方式：文件路径或代码块）。
3. 可选：一句收尾——「所以，如果……就会……」，或把整条规律收起来。不要把图里的话再说一遍。

## 画完自检

- [ ] `viewBox` 在，没有 width/height，宽 720（或分页 600），高度 240–520。
- [ ] 每个框比里面的字宽，字不压字、不压线、不出 `viewBox`；已设置统一 `font-family`。
- [ ] 文本里的 `&`、`<`、`>` 已转义。
- [ ] 箭头用的是 `<marker>`，指向清楚；`url(#id)` / `href="#id"` 引用的 id 都存在且不重复。
- [ ] 图上的字单独念一遍：没学过的人能听懂吗？听不懂就改写。
- [ ] 没有 →、/、= 当关系符号；没有「其他」「本地」这种要猜的词。
- [ ] 真术语都在，每个跟了一句大白话。
- [ ] 没有脚本、样式、图片、外链、事件属性；文件 ≤ 12 KB。
- [ ] 独立 SVG 有 `role="img"` + `aria-label`（或 `<title>`/`<desc>`）；Vibe Learning 的 JSON 有 `title` 和 `alt`。
- [ ] 分页图：`data-step` / `data-say` 页码递增，3–7 页，最后一页是完整图；独立 SVG 没有使用 `data-step`。
- [ ] 已运行本 skill 的校验脚本（用脚本的绝对路径，或在 skill 目录下执行）：`node scripts/check.mjs diagram.svg`（`draw` 不传 `--steps`，`steps` 传真实页数如 `--steps 3`），把问题改掉。

## 最小骨架

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" role="img" aria-label="说明这张图画了什么" font-family="-apple-system, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif">
  <title>说明这张图画了什么</title>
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

分页 `steps` 的最小完整示例见 [references/examples.md](references/examples.md)。
