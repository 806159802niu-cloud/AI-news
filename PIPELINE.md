# 每日简报生成流程（PIPELINE）

每天 15:40（北京时间）由定时任务触发一个新会话执行本流程。目标：把窗口内真实的访谈，
按 `Beyond-Token/docs/brief-schema.md` 写成 `briefing/data/<date>.brief.json`，写不成就少写，
绝不编造。

工作目录：`/Users/niuchang/Documents/Parable-cognitive-worker/Service_agents/respondent`

## 0. 先决条件

- 数据目录：`beyond-token-demo/briefing/data/`（看板的 `config.dataDir` 指向这里）
- 格式：`Beyond-Token/docs/brief-schema.md`
- 校验：`node beyond-token-demo/tools/validate-brief.mjs <文件>`（0 错才算过）

## 1. 采集（确定性脚本，不调模型）

```bash
node beyond-token-demo/tools/collect.mjs --date <YYYY-MM-DD> --out /tmp/cand-<date>.json
```

窗口固定为「前一日 15:30 → 当日 15:30（+08:00）」。输出里每条候选带：`show` / `title` / `url` /
`published_local` / `text`（官方提要或 show notes 全文）/ `chapters`（从提要里抽出来的时间戳章节）。

`failures` 非空说明有源拉取失败，原样写进当期 `method`。

**想加节目**：编辑 `beyond-token-demo/config/sources.json`，加一条 `{id, name, feed, form}`。
`feed` 用该节目的 RSS 地址（多数播客的 RSS 在官网 / Apple Podcasts 页面能拿到）。

## 2. 筛选

进入成稿的条件，缺一不可：

1. **是访谈**：有明确受访者（嘉宾）。纯新闻综述、单人独白、广告、串台预告不算。
2. **主题在范围内**：AI 基建 / 模型 / 应用，或与之直接相关的商业、资本、组织议题。
3. **材料够写**：官方提要 + 章节至少能说清「谁、谈了什么、判断是什么」。只有标题的不收。

同一件事被多个节目谈到，取材料最全的一条，其余写进 `excluded`。

## 3. 写作

逐条按 schema 写。本流程的档位约定：

| 材料情况 | `access_level` | 能写的 `kind` | `anchor` |
|---|---|---|---|
| 有章节时间戳 + 提要 | `outline` | 转述 / 分析 / 数据 / 议题 | 时间戳（`06:29`） |
| 只有官方提要 | `summary` | 转述 / 分析 / 议题 | 章节名 |
| 只有标题 | 不收 | — | — |

**本流程拿不到逐字稿，所以一律不写 `原话`**：`kind` 只用 `转述`/`分析`/`数据`/`议题`，
`access_level` 不用 `full`，不写 `transcript` 字段。

`signals`：`focus`/`voice` 必写；`outlook` 视材料，`clear` 保守（提要直说才 `true`），
`why` 里写清受访者是谁、在哪任职。

数字只许来自材料原文；摘要里出现的数字必须在本条 `views` 里出现过。

若合格条目只有 1 条，仍然出刊，但 `cover.theme` 写清「今日只有一条」并把空窗原因放进 `cover.gaps`。

## 3.5 生态盘点（`ecosystem`）

每期都要带一个顶层 `ecosystem`，给看板的「生态」页签用（字段见 brief-schema 末尾）。做法：

0. **先扫历史**：`node beyond-token-demo/tools/ecosystem-seed.mjs --out /tmp/eco-seed.json`
   它把全部历史成稿里的公司/机构/人物按提及次数聚好，带首见、末见、出处与上下文。
   **只扫 `briefing/data/` 下的真实成稿**；`demo-archive/` 里的演示数据不参与（里面的人物与公司是虚构的，
   扫进去会被当成真实玩家）。
   生态盘要以这份底稿为骨架（`mentions` / `since` 照抄底稿，不要另算），再补上底稿里没有、但业内公认的关键玩家。
1. **分层固定五层**：`infra` 算力与基建 / `model` 模型 / `app` 应用 / `capital` 资本 / `research` 研究与媒体，每层 4–6 个玩家。
2. 每层先看本期与近期成稿里出现过谁（`entities` 与 `keywords` 是现成的线索），再用 web_search 核实「最近动作」。
   **核实不了就删 `move` 键**，不写「持续关注」这类空话。
3. `niche` 写生态位：它靠什么卡住位置、最近被谁威胁，一句话说清，不要形容词堆砌。
4. `tensions` 5–6 条，三类各至少一条：`言行不一`（同一玩家说 vs 做）、`立场对立`（A 说 B 的路走不通）、
   `结构性矛盾`（两件事各自成立但无法同时成立）。标题要是判断句，落到具体玩家名。
   每条还要写 `plain`：一句大白话（8–45 字），假设读者完全不知道背景也能看懂，别用「生态位」「闭环」这类词。
5. `note` 必须写明这是编者分析，依据当期简报与公开报道。

## 4. 落盘前校验

```bash
node beyond-token-demo/tools/validate-brief.mjs /tmp/<date>.brief.json
```

有错就改到 0 错；警告分两类——`数字回查` 通常是真的引了新数字，要改文案；
`signals.outlook.clear` 的「非全文档标 clear:true」在提要直说时可以保留。

通过后再移动到数据目录：

```bash
mv /tmp/<date>.brief.json beyond-token-demo/briefing/data/
```

**不要覆盖已存在的同日文件**：先 `ls` 确认，已存在就停手并报告。

## 5. 刷新对外站点

每期落盘后重新生成静态站（一页 HTML，给别人看的那份）：

```bash
node beyond-token-demo/tools/site.mjs
```

输出在 `beyond-token-demo/site/index.html`。要一起发海报就再跑：

```bash
node beyond-token-demo/tools/poster.mjs
```

## 6. 报告

最后回一句：日期、条目数、每条的 `show` 与 `headline`、校验错/警数、失败源、
以及「为什么只出了这几条」。窗口内一条合格都没有时，**不写文件**，只报告原因。

## 硬红线

- 不编造受访者、节目、数字、时间戳、原话。
- 文件名必须是 `<date>.brief.json`，`date` 与窗口对应。
- 不修改 `Beyond-Token/` 下任何文件；本流程只往 `beyond-token-demo/briefing/data/` 写。
- 不修改已有的其他日期文件。
