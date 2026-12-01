#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
[ "$#" -ge 1 ] && [ "$#" -le 2 ] || { echo 'Usage: scripts/release.sh 1.5.6 "Release notes"' >&2; exit 1; }
version=$1
notes="$version. See README for installation and updates."
if [ "$#" = 2 ]; then notes=$2; fi
repo=approxagi/icai-lecture-downloader
tag=v$version
[ "$(git branch --show-current)" = main ] || { echo 'Switch to main first.' >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo 'Commit your changes before releasing.' >&2; exit 1; }
[ "$(git remote get-url origin)" = "https://github.com/$repo.git" ] || { echo 'Unexpected origin.' >&2; exit 1; }
[ "$(git gh api user --jq .login)" = approxagi ] || { echo 'Wrong GitHub account.' >&2; exit 1; }
git fetch origin main
git merge-base --is-ancestor origin/main HEAD || { echo 'Main is behind or diverged from origin.' >&2; exit 1; }
git gh api "repos/$repo/tags?per_page=100" --paginate --jq '.[].name' > .git/release-tags
if grep -Fxq "$tag" .git/release-tags; then echo "Tag $tag already exists; refusing to overwrite." >&2; exit 1; fi
python3 - "$version" <<'PY'
import json,re,sys
from pathlib import Path
p=Path("extension/manifest.json")
m=json.loads(p.read_text())
v=sys.argv[1]
def parts(s):
    if not re.fullmatch(r"(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){0,3}",s):
        raise SystemExit("Invalid Chrome version.")
    a=tuple(map(int,s.split(".")))
    if max(a)>65535 or not any(a): raise SystemExit("Invalid Chrome version.")
    return a+(0,)*(4-len(a))
if parts(v)<parts(m["version"]): raise SystemExit("Cannot release an older version.")
if v!=m["version"]:
    m["version"]=v
    p.write_text(json.dumps(m,indent=2)+"\n")
PY
node tests/update.test.cjs
python3 scripts/build_release.py
cp "dist/ICAI-Lecture-Downloader-$version.zip" dist/Lecture-Downloader.zip
if ! git diff --quiet -- extension/manifest.json; then
    git add extension/manifest.json
    git commit -m "Bump version to $version"
fi
git push origin main
git gh release create "$tag" "dist/ICAI-Lecture-Downloader-$version.zip" dist/SHA256SUMS.txt dist/Lecture-Downloader.zip --repo "$repo" --target "$(git rev-parse HEAD)" --title "$tag" --notes "$notes"
git gh release view "$tag" --repo "$repo" --json tagName,url,assets --jq '{tagName,url,assets:[.assets[].name]}'
