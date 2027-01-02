#!/usr/bin/env bash
# Run from the repository root. The Nuxt build lives inside the dashboard container.
set -euo pipefail
# A one-off dashboard container needs no published ports or running dev server.
docker compose build dashboard
docker compose run --rm --no-deps -T dashboard sh -ec '
  yarn install --frozen-lockfile
  yarn test
  yarn eslint --ext .js,.ts,.vue .
  NUXT_BUILD_DIR=.cache/nuxt-build NITRO_PRESET=aws-lambda yarn build
'
release=$(mktemp -d "$PWD/.cache/release.XXXXXXXX")
cp infra/aws/entry.mjs .output/server/
(cd .output/server && zip -qr "$release/app.zip" .)
cp -R .output/public "$release/"
cp infra/aws/{publish.sh,check.py} "$release/"
echo "Release directory $release"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "release=$release" >> "$GITHUB_OUTPUT"
fi
