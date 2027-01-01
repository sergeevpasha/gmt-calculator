#!/usr/bin/env bash
# Run from the repository root. The Nuxt build lives inside the dashboard container.
set -euo pipefail
docker compose up -d --build dashboard
# The container installs dependencies on first boot. Wait before invoking another Yarn process.
for i in {1..120}; do
  if docker compose exec -T dashboard test -f node_modules/.yarn-integrity; then break; fi
  sleep 2
done
docker compose exec -T dashboard test -f node_modules/.yarn-integrity
docker compose exec -T dashboard yarn install --frozen-lockfile
docker compose exec -T dashboard yarn test
docker compose exec -T dashboard yarn lint
docker compose exec -T -e NUXT_BUILD_DIR=.cache/nuxt-build -e NITRO_PRESET=aws-lambda dashboard yarn build
release=$(mktemp -d "$PWD/.cache/release.XXXXXXXX")
cp infra/aws/entry.mjs .output/server/
(cd .output/server && zip -qr "$release/app.zip" .)
cp -R .output/public "$release/"
cp infra/aws/{publish.sh,check.py} "$release/"
echo "Release directory $release"
