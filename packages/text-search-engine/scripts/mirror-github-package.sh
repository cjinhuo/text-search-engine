#!/usr/bin/env bash
set -euo pipefail

source_name=text-search-engine
target_name=@cjinhuo/text-search-engine
source_registry=https://registry.npmjs.org
target_registry=https://npm.pkg.github.com
version=${EXPECTED_VERSION:?expected a release version}
tag=${RELEASE_TAG:?expected a release channel}
case "$tag" in
  latest) pattern='^[0-9]+\.[0-9]+\.[0-9]+$' ;;
  beta) pattern='^[0-9]+\.[0-9]+\.[0-9]+-beta\.[0-9]+$' ;;
  *) exit 1 ;;
esac
if [[ ! $version =~ $pattern ]]; then
  echo "Version $version is outside the $tag channel" >&2
  exit 1
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
mkdir upstream mirror

# npm reports both missing packages and unavailable tarballs as E404 during CDN propagation.
# Keep permission errors distinct so a failed read cannot trigger a publish.
read_npm() {
  if npm "$@" --json --prefer-online > response.json 2> npm-error.log; then
    return 0
  elif jq -e '.error.code == "E404"' response.json >/dev/null 2>&1; then
    return 44
  fi
  cat response.json npm-error.log >&2
  return 1
}

wait_for_read() {
  local seconds status
  for seconds in 0 2 4 8 16 30 60 60 60 60; do
    if (( seconds )); then sleep "$seconds"; fi
    if "$@"; then return 0; else status=$?; fi
    if (( status != 44 )); then return "$status"; fi
  done
  echo "Timed out waiting for $1 ($tag $version)" >&2
  return 1
}

read_tag() {
  local registry=$1 package=$2
  read_npm view "$package@$version" version dist-tags --registry="$registry" || return $?
  jq -e --arg tag "$tag" --arg version "$version" '.version == $version and ."dist-tags"[$tag] == $version' response.json >/dev/null || return 44
}

unpack() {
  local registry=$1 package=$2 destination=$3 filename
  read_npm pack "$package@$version" --ignore-scripts --registry="$registry" || return $?
  filename=$(jq -er '.[0].filename' response.json) || return 1
  tar -xzf "$filename" -C "$destination" || return 1
}

wait_for_read read_tag "$source_registry" "$source_name"
wait_for_read unpack "$source_registry" "$source_name" upstream
manifest=upstream/package/package.json
jq -e --arg name "$source_name" --arg version "$version" '.name == $name and .version == $version' "$manifest" >/dev/null
# GitHub requires a scoped package. Repack the original files directly so npm file filters cannot drop any.
jq --arg name "$target_name" '.name = $name' "$manifest" > scoped.json
mv scoped.json "$manifest"

if read_npm view "$target_name@$version" version --registry="$target_registry"; then
  echo "Checking existing $target_name@$version"
else
  status=$?
  if (( status != 44 )); then exit "$status"; fi
  tar -czf scoped.tgz -C upstream package
  wait_for_read read_tag "$source_registry" "$source_name"
  npm publish "$work/scoped.tgz" --registry="$target_registry" --tag="$tag" --access=public --ignore-scripts
fi

wait_for_read unpack "$target_registry" "$target_name" mirror
diff -qr upstream/package mirror/package
# A retry may find an immutable version whose channel tag still needs updating.
if read_tag "$target_registry" "$target_name"; then
  :
else
  status=$?
  if (( status != 44 )); then exit "$status"; fi
  wait_for_read read_tag "$source_registry" "$source_name"
  npm dist-tag add "$target_name@$version" "$tag" --registry="$target_registry"
  wait_for_read read_tag "$target_registry" "$target_name"
fi
echo "Verified $target_name@$version ($tag), including all published files."
