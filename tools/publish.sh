#!/bin/sh
# Mirror gh-pages to the organisation's main branch without importing history or forcing updates.
# The live website is served from docs/ on project. See README.md for release instructions.
set -e
SITE=https://github.com/code-as-causality/code-as-causality.github.io.git
git fetch -q origin gh-pages
from=$(git rev-parse origin/gh-pages)
tree=$(git rev-parse "$from^{tree}")
if [ -n "$(git ls-remote "$SITE" refs/heads/main)" ]; then
  git fetch -q "$SITE" main
  head=$(git rev-parse FETCH_HEAD)
  if [ "$(git rev-parse "$head^{tree}")" = "$tree" ]; then echo "Already published: gh-pages $from"; exit 0; fi
  commit=$(git commit-tree "$tree" -p "$head" -m "Publish gh-pages $from")
else
  commit=$(git commit-tree "$tree" -m "Publish gh-pages $from")
fi
git push "$SITE" "$commit:refs/heads/main"
echo "Published gh-pages $from as $commit"
