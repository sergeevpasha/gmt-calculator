# Project runtime

- Run dependency installs, Nuxt commands, builds, lint, and tests inside the Docker Compose `dashboard` service, with working directory `/var/www`. Run Compose commands from the checkout you are working in.
- Use `docker compose exec -T dashboard <command>` for scripts and `make bash` for an interactive shell. Run `docker compose exec -T dashboard yarn test` and `docker compose exec -T dashboard yarn lint` to check a card in its own stack.
- Do not run Node or package-manager commands for this project on the macOS host. The repository is bind-mounted into a Linux ARM64 container, including `node_modules`, `.nuxt`, and `.output`; host commands can replace Linux dependencies or generated files with incompatible macOS versions.
- Use the container's Yarn 1 and preserve `yarn.lock`. Use `yarn install --frozen-lockfile` for dependency installation.
- Preserve `.env`. TaskDeck supplies a unique `COMPOSE_PROJECT_NAME`, `DOCKER_NODEJS_PORT`, and `DOCKER_NODEJS_HMR_PORT` for each card. Compose scopes each container and default network by project. Discover the published app port with `docker compose port dashboard 3000` and the HMR port with `docker compose port dashboard 24678`.
- The container runs the dev server as its main process, so `docker compose up -d` starts it and `docker compose logs -f dashboard` reads it. Do not launch a second `yarn dev` alongside it.
- The container runs Node 24, the same major the Vercel project's Node.js Version setting builds with. Keep the two in step when either moves; there is no `engines` field overriding the platform.
- A production build may run while the dev server is up. Both default to the `.nuxt` build directory, so give the build its own; `nuxt.config.ts` reads `NUXT_BUILD_DIR` for that:
  `docker compose exec -T -e NUXT_BUILD_DIR=.cache/nuxt-build -e NITRO_PRESET=vercel dashboard yarn build`

- From the card's worktree, run `sh scripts/check-landing.sh` on the Mac before landing. It uses the local `origin/master` ref to check commit subjects, commit messages, and added lines without starting Docker.

## Pull requests

- GMT Reviewer reviews every GMT Calculator pull request. Once it approves one, it merges it with GitHub's **Squash and merge** and keeps the TaskDeck card key at the end of the squash commit subject.
- GitHub deletes the pull request branch automatically after the merge. GMT Reviewer checks that the branch is gone and, if it remains, deletes it with **Delete branch** on the merged pull request.
- Builders and writers leave review, merging and branch deletion to GMT Reviewer and never ask Pavel for them.
