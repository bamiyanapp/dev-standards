#!/usr/bin/env bash
# コンテナイメージの取得を、間隔を空けて最大3回まで試す。
# 公開レジストリの取得量の上限（toomanyrequests・Data limit exceeded）で、CIが止まらないようにする。
# 使い方: retry-docker-pull.sh <イメージ>
set -euo pipefail

image="${1:?使い方: retry-docker-pull.sh <イメージ>}"
# 待ち時間（秒）。テストでは、短くする
read -r -a waits <<<"${RETRY_WAITS:-30 60}"
attempts=$((${#waits[@]} + 1))
log="$(mktemp)"
trap 'rm -f "$log"' EXIT

for attempt in $(seq 1 "$attempts"); do
  if docker pull "$image" 2>&1 | tee "$log"; then
    exit 0
  fi
  if [ "$attempt" -lt "$attempts" ]; then
    wait="${waits[$((attempt - 1))]}"
    echo "イメージの取得に失敗しました（${attempt}/${attempts}回目）。${wait}秒後に、もう一度試します。"
    sleep "$wait"
  fi
done

reason="原因は、ジョブのログを確認してください。"
if grep -qiE "toomanyrequests|data limit exceeded|rate.?limit" "$log"; then
  reason="公開レジストリの取得量の上限（toomanyrequests）です。時間を置いて、再実行してください。"
fi
message="イメージ ${image} の取得に、${attempts}回とも失敗しました。${reason}"
echo "::error::${message}"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  echo "${message}" >>"$GITHUB_STEP_SUMMARY"
fi
exit 1
