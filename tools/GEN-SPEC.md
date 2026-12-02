# Beyond-Token 示例成稿生成规范（内部）

目标：为演示看板补齐一整周的 `*.brief.json`，使看板呈现与作者截图一致的密度（7 期 / 32 条）。
本目录里的数据**全部是示例数据**，不是真实采集结果。

## 输出位置

`/Users/niuchang/Documents/Parable-cognitive-worker/Service_agents/respondent/beyond-token-demo/briefing/data/<YYYY-MM-DD>.brief.json`

只写分配给你的那一天；不要改动别的文件、不要动 `2026-11-28` 与 `2026-11-29`（这两期是插件作者的真实示例，保持原样）。

## 必读

1. `Beyond-Token/docs/brief-schema.md` —— 字段与口径的唯一依据，逐条遵守。
2. `beyond-token-demo/briefing/data/2026-11-29.brief.json` —— 深度与文风的参照物（一条 item 该有多厚）。

## 数据性质与免责

- 公司与人名可以虚构（示例用）；**不要**给真实公众人物编排他们没公开说过的言论或编造具体经营数字。
- 真实节目名（硅谷101、42章经、晚点聊、20VC、No Priors、极客公园等）可以用，但内容按虚构处理。
- 每份文件的 `method` 必须写明「示例数据，按 brief-schema 手工构造，无真实采集与检索」，`excluded` 写 2–4 条示例口径说明。

## 顶层结构

```json
{
  "schema": 2,
  "date": "YYYY-MM-DD",
  "window": { "since": "前一天15:30+08:00", "until": "当天15:30+08:00" },
  "generated_at": "当天15:30+08:00",
  "cover": { "theme": "20–80 字今日主线，须串起 ≥2 条当期条目", "theme_items": ["it-1","it-2"], "gaps": [{ "topic": "embodied", "text": "空窗原因" }] },
  "lead": { "id": "it-1", "why": "≤160 字，说清为什么先听这条", "segments": ["重点听哪几处"] },
  "items": [ ... ],
  "news_leads": [ ... ],
  "excluded": ["..."],
  "method": "..."
}
```

`lead.id` 指向当天最值得优先读的一条；`cover.theme_items` 的 id 必须都在 `items` 里。

## 每条 item 的字段与字数（硬约束）

| 字段 | 要求 |
|---|---|
| `id` | `it-1`…，当天内唯一 |
| `title` / `title_zh` | 原标题（可英文）/ 中文标题 |
| `guest` | `姓名（身份）` |
| `show` | 节目/媒体名 |
| `published_at` | ISO8601 `+08:00`，落在当天窗口内 |
| `form` | 只用 `播客` / `视频` / `文章`（看板按「音频/视频/文章」归类） |
| `duration` | 音视频写「92 分钟」，文章可不写 |
| `access` | 卡片标签，写拿到什么材料，如「官方章节与提要（无逐字稿）」 |
| `access_level` | 本批用 `outline` 或 `summary`（**不要用 `full`**，用了就得有逐字稿） |
| `headline` | 15–50 字判断句，必须带归属（谁说的），**禁问句** |
| `summary.core` | 25–70 字核心判断 |
| `summary.bullets` | `outline` 3–5 条；`summary` 1–5 条；`label` 2–6 字，`text` 15–100 字 |
| `logic.steps` | 3–7 环，每环 4–32 字；**环内不写箭头、不写句号**；不用「因此/所以/由此」开头 |
| `logic.weak` | 最弱一环下标（0 起） |
| `views[]` | 按 `group` 分组，每组 `claims[]`；`claim` 12–60 字；`kind` 取 `转述`/`分析`/`议题`/`数据`（**不写 `原话`**）；`anchor` 写章节（如「04 成本结构」），不写时间戳；`basis` 2–40 字；`evidence` 1–3 行（`label` 2–10 字，`text` 8–110 字），**不得全是 `infer:true`** |
| `prospects` | 1–4 组；`theme` 2–8 字，`judgment` 10–45 字，`details` ≥1（`label` 2–10，`text` 15–90） |
| `risks` | 1–3 条；`label` 2–8 字，`text` 20–100 字；**恰好一条**带 `step`，且等于 `logic.weak` |
| `entities` | 至少一条受访者（`name`/`kind`/`role`，`kind` 取 `person`/`company`/`fund`）；任职机构补一条 |
| `keywords` | 3–8 个 |
| `research` | `topic` 必须在 `topics.json` 里，且必须在该条 `topics` 里；`text` 15–80 字 |
| `stake` | 20–120 字 |
| `uncertainty` | 12–100 字 |
| `topics` | 只能取 `bizmodel` / `narrative` / `capital` / `embodied` |
| `signals` | 见下 |

### signals

```json
"signals": {
  "focus":   { "v": "infra|model|app", "clear": true,  "why": "≤40 字依据" },
  "outlook": { "v": "bear|cautious|constructive|bull", "clear": false, "why": "..." },
  "voice":   { "v": "capital|startup|upstart|lab|bigtech|research", "clear": true, "why": "谁、在哪任职" }
}
```

- `focus` / `voice` 必写；`outlook` 通常写（议题类无态度可省）。
- `clear:true` 只在材料直说时用；`access_level` 不是 `full` 时，`outlook` 一般写 `clear:false`（提要/标题直说才 `true`）。

## 文体红线（校验器会查，人也要查）

- 禁用词：有待观察 / 值得关注 / 仍需观察 / 拭目以待 / 持续跟踪 / 值得期待 / 尚待观察 / AI 代理（一律写 **Agent**）。
- 禁「先否定再肯定」：不是…而是 / 并非…而是 / 而非…是。
- 禁元叙述：不写「这一集/节目/主持人/章节 + 把/用/读成/问到/转到」，直接写观点。
- 每个字段：破折号（— / —— / –）最多 1 个；中文冒号「：」最多 1 个。
- 摘要与展望里的数字必须能在本条 `views` 里找到（摘要层不得引入新数字）。
- 空值不写键：空串、空数组、空对象都删掉；不写「—」「无」「未标注」。
- `topics` 里的 slug 与 `research[].topic` 必须一致。

## 校验

写完后必须跑：

```bash
cd /Users/niuchang/Documents/Parable-cognitive-worker/Service_agents/respondent
node beyond-token-demo/tools/validate-brief.mjs beyond-token-demo/briefing/data/<你的日期>.brief.json
```

要求 **0 错**。警告尽量清零（数字回查警告通常是真的引了新数字，改文案）。
迭代到通过为止，然后把最终文件路径与条目数报告出来。

## 新增 `news_leads`

只收具身智能（`topic` 必须是 `embodied`）的新闻线索，最多 3 条，每条含
`topic` / `title` / `outlet` / `url` / `published_at` / `fact` / `why`。没有合格的就给空省略（删键）。
