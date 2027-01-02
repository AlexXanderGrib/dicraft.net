#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

if [[ $# -eq 0 ]]; then
  bun run build
elif [[ $# -ne 1 || $1 != --skip-build ]]; then
  printf 'Usage: %s [--skip-build]\n' "$0" >&2
  exit 2
fi

target=s3://www.dicraft.net
build=apps/site/build
for page in index.html map/index.html metro/index.html metro-map/index.html; do
  if [[ ! -s "$build/$page" ]]; then
    printf 'Missing build output: %s\n' "$build/$page" >&2
    exit 1
  fi
done

export AWS_PAGER=""
aws=(aws --endpoint-url https://storage.yandexcloud.net)

# Upload assets before the HTML that references them. BlueMap has its own publisher.
"${aws[@]}" s3 sync "$build/" "$target/" --exclude 'bluemap/*' --exclude '*.html' \
  --cache-control 'public,max-age=3600' --only-show-errors
"${aws[@]}" s3 sync "$build/" "$target/" --exclude '*' --include '*.html' --exclude 'bluemap/*' \
  --cache-control 'no-cache' --only-show-errors
