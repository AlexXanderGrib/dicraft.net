#!/usr/bin/env bash
set -euo pipefail

web=${1:-"$HOME/minecraft/server/bluemap/web"}
map="$web/maps/kurapatkas"
target=s3://www.dicraft.net/bluemap

tiles=$(find "$map/tiles" -type f -name '*.png' -print -quit)
if [[ -z $tiles ]]; then
  printf 'No Kurapatkas Overview tiles found in %s\n' "$map/tiles" >&2
  exit 1
fi

export AWS_PAGER=""
aws=(aws --endpoint-url https://storage.yandexcloud.net)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$stage/maps/kurapatkas/live"

jq '.maps = ["kurapatkas"] | .clientDecompression = false | .hiresSliderDefault = 0 | .hiresSliderMax = 0' \
  "$web/settings.json" > "$stage/settings.json"
gzip -dc "$map/textures.json.gz" > "$stage/maps/kurapatkas/textures.json"
cp "$map/settings.json" "$stage/maps/kurapatkas/settings.json"
printf '{}\n' > "$stage/maps/kurapatkas/live/players.json"
printf '{}\n' > "$stage/maps/kurapatkas/live/markers.json"

for directory in assets lang; do
  "${aws[@]}" s3 sync "$web/$directory/" "$target/$directory/" \
    --no-follow-symlinks --cache-control 'public,max-age=3600' --only-show-errors
done

"${aws[@]}" s3 sync "$map/tiles/" "$target/maps/kurapatkas/tiles/" \
  --no-follow-symlinks --exclude '*' --include '*.png' \
  --cache-control 'public,max-age=1800' --only-show-errors

"${aws[@]}" s3 cp "$stage/" "$target/" --recursive \
  --content-type application/json --cache-control 'no-cache' --only-show-errors
"${aws[@]}" s3 cp "$web/index.html" "$target/index.html" \
  --content-type text/html --cache-control 'no-cache' --only-show-errors
