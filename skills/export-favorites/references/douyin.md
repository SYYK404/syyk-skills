# 抖音收藏提取（官方 CLI 路线）

抖音收藏走官方开放平台 CLI `douyin-open-cli`：用户用抖音 App 扫码授权，CLI 以 JSON 返回自己账号的收藏。**不需要浏览器自动化，也不要退回 DOM 抓页面**——官方接口更稳，且不会触发滑块验证码。

## 能拿到什么

- 当前账号的**收藏**（`user favorites`，对应 App 里的「收藏」tab）。
- 没有「喜欢」列表，也没有点赞、关注、收藏写入命令；用户要「喜欢」时如实说明 CLI 不提供。
- 只支持个人账号，不支持企业号。
- 登录有效期约 6 小时（实测 21:47 登录、03:47 过期；以 `auth status` 的 `expires_at` 为准），过期重新扫码。

## 安装与定位

官方安装指南（发给 Agent 自己装）：

```
https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md
```

- **Windows**：`install.ps1` → `%LOCALAPPDATA%\douyin-open-cli\bin\douyin-open-cli.exe`，配套 Skill 在 `%USERPROFILE%\.agents\skills\douyin-open-cli\`。
- **macOS / Linux**：`install.sh` → `~/.local/bin/douyin-open-cli`，Skill 在 `~/.agents/skills/douyin-open-cli/`。
- 装完重开终端；PATH 里没有时用完整路径，或设 `DOUYIN_CLI_PATH` 指向可执行文件。
- 本技能的脚本按以下顺序找 CLI：`--cli` → `DOUYIN_CLI_PATH` → 安装默认路径 → PATH。
- 装不上或找不到：如实告知并停止，不要自己实现一套 HTTP 调用来模拟登录。

## 登录（用户参与）

```sh
douyin-open-cli auth status              # 先看 logged_in
douyin-open-cli auth login --begin       # 未登录：拿二维码
douyin-open-cli auth login --complete    # 用户确认后：完成
```

1. `auth login --begin` 返回 `qr_image_path`。**把这张 PNG 直接嵌在发给用户的同一条消息里**（宿主支持图片就附图，不支持就给本地路径），不要只说「扫下方二维码」。
2. 用户说扫好了之后执行 `--complete`；返回 `pending` 时按 `retry_after_seconds` 等待再试，不要连续猛刷。
3. 二维码过期：重新 `--begin`，旧图作废。
4. `AUTH_REQUIRED` / `token_expired` → 重新登录；不要把 `logout` 当排错步骤（会丢票据）。
5. 沙箱里凭据写不进去时，用绝对路径的 `DOUYIN_OPEN_CLI_AUTH_DIR`，`--begin`、`--complete` 和后续业务命令必须用**同一个值**。该目录里是未加密 token，不要放进仓库或共享目录。

二维码只给发起登录的本人看；不要打印、记录或转发 token。

## 导出

一条命令：

```sh
node <本技能目录>/scripts/douyin-favorites.mjs --out <原始JSON目录>
```

脚本做的事：

1. `auth status` 确认已登录（未登录退出码 2，并提示走上面的扫码流程）。
2. 循环 `user favorites --count 30 --max-time <cursor>` 翻页，按 `item_id`/`url` 去重。
3. 每页把结果写回 `<目录>/douyin_favorites_raw.json`，中途失败不丢已抓数据。
4. 结束条件：空页、`has_more=false`、连续 3 页无新增、拿不到 cursor、或 300 页上限。

手动核对单页（不加 `--max-time` 就是从最新一条开始）：

```sh
douyin-open-cli user favorites --count 10
```

翻页：把上一页返回的 cursor 传给 `--max-time`，单位是**微秒**：

```sh
douyin-open-cli user favorites --count 30 --max-time 1765000000000000
```

参数要点：

| 参数 | 说明 |
|---|---|
| `--count` | 1–30，默认 20；过滤后可能少于 Count，**不满一页不代表结束** |
| `--max-time` | 上界，Unix 微秒；不传默认当前时间；翻页时传上一页 cursor |
| `--min-time` | 下界，Unix 微秒；不传为 0（不设下界） |

- 看到 `HasMore=false`（或 `has_more=false`）或空数组就停；`ok=false` 时 `data` 里仍有服务端内容，要读。
- 空列表只表示这个时间窗没有收藏，**不代表未登录**。
- 实抓数少于 App 显示的收藏数是正常的（已删除/失效条目不计入接口返回），不要反复重试。

## 接口实际返回（1.0.12 实测）

```text
data.data = { Items, ItemIds, Cursor, HasMore, FilterReason }
Items[]    = { ItemInfo: { BaseInfo: { Id, ItemTitle, Desc, CreateTime }, ShareInfo: { Url } },
               RelatedUserInfo: { "<uid>.<gid>": { BaseInfo: { Nickname, UniqueId } } } }
```

- 标题取 `ItemTitle`，空则用 `Desc`；作者取 `RelatedUserInfo` 第一个值的 `BaseInfo.Nickname`。
- **19 位 item id 超过 JS 安全整数**：普通 `JSON.parse` 会把 `...438248` 变成 `...438000`。脚本用无损解析，并优先从 `ShareInfo.Url` 里取精确 id，不要直接 `JSON.parse` 后拿 `BaseInfo.Id` 拼链接。
- 接口**不返回收藏时间**；翻页只靠 `Cursor`，脚本不会编造 `collect_time`。
- `Cursor` / `HasMore` 是 PascalCase；脚本优先读 `Cursor`，`max_time` 只作为回退，避免把回显的请求上界当成下一页游标。

## 输出字段

`douyin_favorites_raw.json`：

```json
{
  "platform": "douyin",
  "source": "douyin-open-cli user favorites",
  "exportTime": "2026-12-08T12:00:00.000Z",
  "total": 123,
  "data": [
    {
      "platform": "douyin",
      "title": "标题",
      "url": "https://www.douyin.com/video/...",
      "author": "作者",
      "item_id": "..."
    }
  ]
}
```

`export-formats.mjs` 只依赖 `platform` 和 `data[].title/url/author`，字段可直接进后续导出。

接口返回字段名可能随版本变化，脚本已做别名兼容：`ItemInfo`/扁平结构、`ItemId`/`Id`/`aweme_id`、`ShareInfo.Url`/`share_url`/`url`、`RelatedUserInfo`/`author.nickname`。如果某个版本的字段全对不上，先跑一次手动命令看原始 JSON，再把别名补进 `scripts/douyin-favorites.mjs` 的 `normalizeItem`。

## 出错时

| 现象 | 处理 |
|---|---|
| 脚本退出码 2 / `need_login` | 按「登录」流程重新扫码 |
| `AUTH_REQUIRED` / `AUTH_REFRESH_FAILED` | 重新登录；临时网络错误稍后重试 |
| `cli_not_found` | 安装 CLI，或设 `DOUYIN_CLI_PATH` / 传 `--cli` |
| `ok=false`、`data` 有错误码 | 读 `data` 和 LogID；不要只看 HTTP 200 |
| `28003123 系统内部错误` | 页边界或服务端瞬断，重试同一 `--max-time` 通常就过；脚本每页自动重试 4 次（1/2/4s） |
| 翻页原地打转 | 检查 cursor 是否在前进；脚本有 3 页无新增保护，必要时手动指定 `--max-time` |

用户数据只写本地；不要把完整响应、token 或带个人信息的 JSON 打到对话里。
