#!/bin/sh
# Brings https://code-as-causality.github.io/ up to date with this repository's gh-pages branch.
# That address is served from the main branch of the organisation's repository, which holds the files of
# gh-pages as commits of its own: each run adds one commit with the tree gh-pages has on origin, without
# this repository's history. It never forces a push, and does nothing when the site already has that tree.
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
