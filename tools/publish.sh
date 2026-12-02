#!/usr/bin/env bash
# 重建站点与海报 → 提交 → 推送到 GitHub。每日流程跑完可直接执行。
set -euo pipefail
cd "$(dirname "$0")/.."

node tools/site.mjs
node tools/poster.mjs >/dev/null 2>&1 || true

git add -A
if git diff --cached --quiet; then
  echo "没有变化，跳过提交"
else
  git commit -m "brief: $(date +%F) 更新站点与本期简报" >/dev/null
  git push origin HEAD 2>/dev/null || { echo "推送失败：检查远程与凭据"; exit 1; }
  echo "已推送"
fi
