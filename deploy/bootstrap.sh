#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Accept a downloaded artifact directory, or fetch the latest successful main build.
if [[ -n "${1:-}" ]]; then
  bundle=$(cd "$1" && pwd)
else
  bundle=$(mktemp -d)
  trap 'rm -rf -- "$bundle"' EXIT
  repo=Yzinuo/yzinuo.github.io
  id=$(gh run list -R "$repo" --workflow web-image.yml --branch main --status success --limit 1 --json databaseId --jq '.[0].databaseId')
  [[ "$id" =~ ^[0-9]+$ ]] || { echo "No successful web bundle found" >&2; exit 1; }
  gh run download "$id" -R "$repo" -n gvb-web-linux-amd64 -D "$bundle"
fi

revision=$(cat "$bundle/revision")
[[ "$revision" =~ ^[a-f0-9]{40}$ ]] || exit 1
(cd "$bundle" && sha256sum -c SHA256SUMS)
docker load -i "$bundle/gvb-web.tar.gz"
export WEB_IMAGE="gvb-web:$revision"
docker image inspect "$WEB_IMAGE" >/dev/null
cd start
if docker compose version >/dev/null 2>&1; then
  compose=(docker compose)
else
  compose=(docker-compose)
fi
if [[ "${WEB_ONLY:-0}" = 1 ]]; then
  "${compose[@]}" up -d --no-build --no-deps gvb-web
else
  "${compose[@]}" up -d --build
fi
