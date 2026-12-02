# Beyond-Token 演示数据（示例）

这份目录是给「Token之上」看板看的**示例数据**，不是真实采集结果：

- `briefing/data/*.brief.json` —— 7 期成稿（2026-11-24 ～ 2026-11-30），共 32 条
- `briefing/topics.json` —— 四个主题定义（商业模式 / 定位叙事 / 资本 / 具身智能）
- `tools/validate-brief.mjs` —— 按 `Beyond-Token/docs/brief-schema.md` 校验成稿
- `tools/tally.mjs` —— 汇总期数与 signals 分布

## 数据来源说明

| 期 | 来源 |
|---|---|
| 2026-11-28、2026-11-29 | 插件作者随包发布的清洗示例（原样复制，未改动） |
| 2026-11-24 ～ 11-27、11-30 | 按 schema 手工构造的补充示例，用于把看板的「近 7 天」铺满 |

补充的这 5 期里，公司与人物多为虚构，不对应真实采访；真实的节目名（硅谷101、42章经、晚点聊、20VC、
No Priors、极客访谈录等）只作为示例容器。每份文件的 `method` 里都写明了这一点。

## 覆盖率

7 期 / 32 条，`signals` 分布：

- 注意力：应用 14、基建 9、模型 9
- 态度：偏乐观 20、偏谨慎 8、悲观 2、乐观 2
- 视角：研究媒体 13、AI 新贵 8、创业公司 5、资本 3、大厂 2、实验室 1

## 怎么用

看板的 `config.dataDir` 指向 `briefing/data` 即可（`topics.json` 默认从上一级读）。校验：

```bash
node tools/validate-brief.mjs briefing/data/*.brief.json
node tools/tally.mjs briefing/data
```

## 换成真实数据

把真实的 `*.brief.json` 放进这个 `briefing/data`，或把 `config.dataDir` 改指向真实目录；也可以把
`config` 改回 `{}`，走插件默认的「扫描各工作区 `briefing/data`」模式。删掉本目录里的示例文件即可。

## 主题色（雾玫）

看板走**图文规范的三色用法**（不是公众号的两色法则）：

| 变量 | 色值 | 用途 |
|---|---|---|
| `--ib-bg` | `#F6F2EE` 暖白 | 页面底（缝隙处） |
| `--ib-layer` | `#FFFFFF` | 卡片底 |
| `--ib-layer2` | `#EAF1F7` 极浅蓝 | 次级底 |
| `--ib-fg` | `#1A1A1A` 近黑 | 正文 |
| `--ib-fg2` | `#5A5049` | 次级文字 |
| `--ib-line` / `--ib-line2` | `#E4DCD5` / `#D2C6BC` | 细线 |
| `--ib-brand` | `#708EAB` 雾蓝灰 | 当前页签、分布方格、刊记 |
| `--ib-sand` | `#D0C1B7` 奶茶米 | 只做小面积底：分段控件轨道 |
| `--ib-accent` | `#A36172` 玫瑰棕 | 只做点睛：判断句、首选提示 |

主题胶囊的圆点取自 `briefing/topics.json` 的 `color`，已改成同一套：商业模式 `#708EAB`、
定位叙事 `#A36172`、资本 `#879BA5`、具身智能 `#8C7A6B`。

> 若整页铺奶茶米（`--preset fog-rose-sand`），卡片之间的缝隙会露出成条底色，视觉上像一条横带，
> 所以默认改成了暖白底 + 白卡。

主题以 `/* @theme:start */ … /* @theme:end */` 的形式写在 `Beyond-Token/client.js` 的
`BOARD_CSS` 末尾。改色/换版本只需重跑：

```bash
node tools/apply-theme.mjs --preset fog-rose       # 暖白底（默认）
node tools/apply-theme.mjs --preset fog-rose-sand  # 奶茶米整页底
node tools/apply-theme.mjs --revert                 # 回到跟随宿主主题
```

注意：`client.js` 是插件的构建产物，改它会和上游 `git pull` 冲突；上游更新后重跑一次本命令即可恢复。

## 每日自动出刊

看板只读，内容由一条独立流程每天写进来（见 [PIPELINE.md](PIPELINE.md)）：

```
15:40 定时任务（DSH schedule）
  → tools/collect.mjs     拉各节目 RSS，按「前一日 15:30 → 当日 15:30」筛出访谈候选（脚本，不调模型）
  → 定时会话里的 agent     按 brief-schema 写成 items（只用真实材料，拿不到逐字稿就不写原话）
  → tools/validate-brief.mjs  0 错
  → briefing/data/<date>.brief.json（看板刷新即见，无需重启）
```

- 采集源：`config/sources.json`（现在是硅谷101 + No Priors），加一条就多一路源
- 定时任务 id：`schedule-6155d36e-2dde-41d7-abb9-f69da8deb350`，每天 15:40，目标是新会话
- 窗口内没有合格访谈时**不写文件**，只在会话里报告原因

### 演示数据已移出

早期按 schema 手工构造的 5 期演示成稿（11-24 ～ 11-27、11-30）已移到 `demo-archive/`，
不再进入 `briefing/data/`：它们里面的人物与公司是虚构的，混在历史里会被生态盘点当成真实玩家。
需要恢复演示效果就把文件挪回 `briefing/data/`。

### 历史数据构成

- `briefing/data/` 现在只有真实成稿：11-28、11-29（插件作者随包示例）与 12-02 起由每日流程生成的期
- `demo-archive/` 存着早期手工构造的 5 期演示数据，只用来演示看板效果；挪回 `briefing/data/` 即可恢复

## 改名与「生态」页签

插件在本地改过两处，都通过脚本完成，上游 `git pull` 之后重放即可：

```bash
node tools/patch-eco.mjs      # 改名 + 生态页签（幂等，已打过会跳过）
node tools/apply-theme.mjs    # 雾玫配色（同理，可重放）
```

- **改名**：侧边栏条目与刊头由「Token之上」改为「AI行业早知道」，副标题改为
  「知道关于 AI 时代的新讯息：谁在做什么、生态位怎么变、哪里自相矛盾。」
  （英文块同步为 AI Industry Daily）
- **生态页签**：第四个页签「生态」，读最新一期成稿里的顶层 `ecosystem` 字段：
  上半部按 `infra` / `model` / `app` / `capital` / `research` 五层列玩家（角色、生态位、最近动作、立场），
  下半部列玩家之间的矛盾（言行不一 / 立场对立 / 结构性矛盾）。
  字段口径见 `Beyond-Token/docs/brief-schema.md` 末尾，生成规则见 `PIPELINE.md` 第 3.5 节。

没有 `ecosystem` 字段的期数不会报错，生态页显示空状态。

## 对外站点

`tools/site.mjs` 把 `briefing/data/*.brief.json` 打成**一个自包含的 index.html**（数据内嵌、无外链、无后端），
输出到 `site/`。三个页签：首页 / 简报 / 生态，支持 `#eco`、`#brief` 这样的深链。

```bash
node tools/site.mjs          # 生成 site/index.html
node tools/poster.mjs        # 顺带出一页纸海报（PDF + PNG）
```

### 怎么发布

任选一种，都是把 `site/` 整个目录丢上去：

```bash
# 1) 本地预览
cd site && python3 -m http.server 8080     # 打开 http://localhost:8080

# 2) GitHub Pages（新建仓库后）
cd site && git init && git add -A && git commit -m "site" \
  && git branch -M gh-pages && git remote add origin <你的仓库> && git push -u origin gh-pages

# 3) 对象存储（阿里云 OSS / AWS S3 / 腾讯 COS）：把 site/ 同步上去并开静态托管
ossutil cp -r site/ oss://<bucket>/ --update

# 4) 自己的服务器
rsync -av site/ user@host:/var/www/ai-daily/
```

更新就是重跑 `node tools/site.mjs` 再同步一次；每日流程的第 5 步会自动重建。
