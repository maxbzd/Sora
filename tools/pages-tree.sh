#!/usr/bin/env bash
# Stage a clean build without touching the current checkout or its index.
set -euo pipefail
site=$(realpath "${1:?Path to build_pages.py output required}")
test -f "$site/.nojekyll" && test -s "$site/index.html" && test -s "$site/design/index.html" || exit 1
GIT_DIR=$(git rev-parse --absolute-git-dir)
export GIT_DIR GIT_WORK_TREE="$site"
index_dir=$(mktemp -d)
trap 'rm -f "$index_dir/index" && rmdir "$index_dir"' EXIT
export GIT_INDEX_FILE="$index_dir/index"
cd "$site"
git -c core.sparseCheckout=false -c index.sparse=false add --force -- .
git -c core.sparseCheckout=false -c index.sparse=false write-tree
