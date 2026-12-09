#!/usr/bin/env bash
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/mirror-github-package.sh"
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
export FIXTURE="$root" PATH="$root/bin:$PATH" EXPECTED_VERSION=1.6.3 RELEASE_TAG=latest
mkdir -p "$root/bin" "$root/package/dist"
echo '{"name":"text-search-engine","version":"1.6.3","exports":"./dist/index.js"}' > "$root/package/package.json"
echo 'exports.search = () => true' > "$root/package/dist/index.js"
echo 'preserve me' > "$root/package/extra.txt"
tar -czf "$root/source.tgz" -C "$root" package
cat > "$root/bin/npm" <<'NPM'
#!/usr/bin/env bash
set -euo pipefail
cdarg=$PWD
root=$FIXTURE
mode=upstream
for arg; do [[ $arg != *npm.pkg.github.com* ]] || mode=github; done
error() { echo "{\"error\":{\"code\":\"$1\"}}" >&1; exit 1; }
case "$1" in
 view)
  tag=$EXPECTED_VERSION
  if [[ $mode == github ]]; then
    [[ ! -e $root/denied ]] || error E403
    [[ -f $root/github.tgz ]] || error E404
    tag=$(cat "$root/tag")
  elif [[ -f $root/stale ]]; then tag=2.0.0; fi
  jq -nc --arg channel "$RELEASE_TAG" --arg tag "$tag" --arg version "$EXPECTED_VERSION" '{version:$version,"dist-tags":{($channel):$tag}}'
  ;;
 pack)
  file=$root/source.tgz; [[ $mode != github ]] || file=$root/github.tgz
  if [[ $mode == upstream && -f $root/delayed ]]; then rm "$root/delayed"; error E404; fi
  cp "$file" "$cdarg/fixture.tgz"
  echo '[{"filename":"fixture.tgz"}]'
  ;;
 publish)
  [[ $mode == github ]] || exit 3
  [[ ! -f $root/github.tgz ]] || exit 4
  cp "$2" "$root/github.tgz"
  echo "$EXPECTED_VERSION" > "$root/tag"
  echo publish >> "$root/writes"
  ;;
 dist-tag)
  [[ $mode == github && $2 == add ]] || exit 5
  echo "$EXPECTED_VERSION" > "$root/tag"
  echo retag >> "$root/writes"
  ;;
 *) exit 6 ;;
esac
NPM
printf '#!/bin/sh\nexit 0\n' > "$root/bin/sleep"
chmod +x "$root/bin/npm" "$root/bin/sleep"
run() { bash "$script"; }
reject() { if run > "$root/rejected.log" 2>&1; then echo "Unexpected success: $1" >&2; exit 1; fi; }

touch "$root/delayed"
run
test -f "$root/github.tgz"
mkdir "$root/unpacked"
tar -xzf "$root/github.tgz" -C "$root/unpacked"
jq -e '.name == "@cjinhuo/text-search-engine" and .exports == "./dist/index.js"' "$root/unpacked/package/package.json" >/dev/null
cmp "$root/package/dist/index.js" "$root/unpacked/package/dist/index.js"
cmp "$root/package/extra.txt" "$root/unpacked/package/extra.txt"
run
test "$(cat "$root/writes")" = publish
echo '1.6.2' > "$root/tag"
run
test "$(cat "$root/writes")" = $'publish\nretag'
touch "$root/stale"; reject 'upstream tag is newer'; rm "$root/stale"
touch "$root/denied"; reject 'registry denied access'; rm "$root/denied"
echo 'tampered' > "$root/unpacked/package/dist/index.js"
tar -czf "$root/github.tgz" -C "$root/unpacked" package
reject 'existing package contents differ'
test "$(cat "$root/writes")" = $'publish\nretag'
# A prerelease must use the beta channel throughout the mirror.
export RELEASE_TAG=beta EXPECTED_VERSION=1.6.4-beta.0
rm "$root/github.tgz"
jq --arg v "$EXPECTED_VERSION" '.version=$v' "$root/package/package.json" > "$root/beta.json"
mv "$root/beta.json" "$root/package/package.json"
tar -czf "$root/source.tgz" -C "$root" package
run
test "$(cat "$root/tag")" = "$EXPECTED_VERSION"
RELEASE_TAG=latest reject 'a beta cannot be promoted to latest'
echo 'GitHub Packages mirror regression tests passed'
