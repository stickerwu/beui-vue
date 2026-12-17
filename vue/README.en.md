[简体中文](./README.md) · **English**

# beui-vue development and releases

A Vue 3.5 + TypeScript component library. Work in `vue/`, with Node 24 LTS and pnpm 10.28.2.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm docs:build
pnpm docs:preview
```

Open `http://127.0.0.1:4173/`. Use `pnpm docs:dev` while working on the docs, and rebuild the package after changing a component. The site shows the npm build produced from the workspace.

## Install the source with the shadcn-vue CLI

Besides the npm package, every install item can copy its Vue source into a project through the shadcn-vue CLI. `@beui-vue` is listed in the official shadcn-vue directory, so install by name:

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

The full address `https://beui.stickerwu.net/r/button-base.json` works too.

`scripts/registry.mjs` writes one registry item into `docs/public/r/` for each install item in `catalog.json`, plus `r/index.json`, which lists them all. The folder is generated and ignored by Git: `pnpm docs:prepare` creates it and `pnpm docs:build` publishes it. Each item starts from the component file, follows its relative imports to collect `.vue`, `.ts` and `.css` files, and brings along the sibling components the upstream docs list (such as `Alert` with `AlertTitle`). Dependency versions come from `packages/ui/package.json`. Every item ships the same `styles.css`, `theme.css`, `agents/agents.css` and `blocks/blocks.css`, so adding several items never conflicts. Run `pnpm docs:prepare` again after adding or removing component files or changing their imports.

To test locally, serve `docs/public` with any static server and, in a Vite project set up with `shadcn-vue init`, run `npx shadcn-vue@latest add http://127.0.0.1:<port>/r/button-base.json`. The user-facing instructions are in `docs/install.md`.

## Port catalog and acceptance

`catalog.json` records the install items of the upstream beUI baseline commit. `entries` holds the items that have a Vue implementation, with their source files, upstream docs, variants and contributors; `pending` lists the baseline's install names that have no Vue implementation yet. The docs, registry, sitemap and tests cover `entries` only. `pnpm catalog` recomputes the catalog from the baseline's Git objects and compares it with the snapshot. To move the baseline, sync the root reference sources and update the commit and tree IDs in `scripts/upstream.mjs` with the output of `git rev-parse upstream/main upstream/main:lib upstream/main:components`, then run `node scripts/catalog.mjs --snapshot`, `node scripts/sync-chart-models.mjs` and `bun vue/scripts/upstream-props.ts` (from the repository root). Docs builds also need the commit behind the published npm version in this fork’s history. `ports*.json` records the Vue exports, the API and the per-variant acceptance. The catalog page shows the share of items that passed visual parity review.

```sh
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm test:package
```

`test:package` builds `.artifacts/*.tgz`, installs it into standalone Vite and Nuxt projects, and checks types, CSS, SSR and browser hydration. Failed Playwright runs keep a trace and screenshots. A visual review records the variant, viewport, theme, motion preference and key frames it checked; fast reversals, interruptions and real touch input are reviewed by hand, and the results are attached to the item.

Run `bun install --frozen-lockfile` at the repository root to install what the upstream previews need. Bun's tests are limited to `tests/`; the Vue browser tests run separately through Playwright. Back in `vue/`, `pnpm test:parity` captures the start, middle and end frames of six reference components in light and dark, with the same data and input on both sides. The originals, the port's frames, the pixel diffs and the report are written to `.artifacts/parity/`. `pnpm test:gallery` captures all demo variants of the pinned upstream catalog and writes `.artifacts/gallery/index.html` for review one by one. Where the two default demos still differ in data, interaction or content, align them before drawing conclusions. All screenshots are made in a local browser.

`pnpm test:motion` captures the original, the Vue frame and a diff at 0, 120 and 900 ms for all demo variants in light and dark. `.artifacts/motion-review/report.json` records the input, whether both sides matched the same control, each frame's difference, and what still needs review. Running **Capture Vue visual comparisons** manually in GitHub Actions also produces all the raw material for download.

## Releases

1. Version numbers follow the npm package: set `packages/ui/package.json` to the next version, rename the `Unreleased` heading in `packages/ui/CHANGELOG.md` to `## <version> - <planned release date>`, and run `pnpm release:check`. It is the check the publish workflow runs before uploading, and it stops on a CHANGELOG with a different version, no date, a day that does not exist, or an `Unreleased` section left. `0.x-alpha` is for previews; a stable release must pass the full acceptance bar.
2. Once the **Vue package and docs** workflow passes on the main branch, download the release artifacts from that run. `vue-package` holds the npm tarball already verified in Vite and Nuxt projects, and `vue-docs` holds the static docs site `vue-docs.tar.gz`.
3. The first time the package is created on npm, a package maintainer signs in and publishes the verified prerelease tarball with 2FA. After that, configure GitHub Trusted Publishing on npm with repository `stickerwu/beui-vue`, workflow `npm.yml` and environment `npm`.
4. Run Publish verified Vue tarball manually with the run ID of a successful build of the same main-branch commit. The workflow reuses the tested tarball and publishes prereleases under the `next` tag and stable releases under `latest`.
5. After npm has the release, run `pnpm release:sync` in `vue/` (after a `git fetch`). It rewrites the CHANGELOG dates to the publish days npm recorded (UTC) and points `scripts/published-api.mjs` at the build commit npm's provenance records for the `latest` version. `npm install beui-vue` installs `latest`, so after a stable release the docs' npm usage covers the new version's components; a prerelease under `next` only gets its date, and the docs stay on `latest`, as they do while npm has no `latest` release yet. If the command stops partway, fix the cause and run it again. Then rebuild and deploy the docs. The docs' manual install link takes the npm tarball for the `package.json` version, so publish to npm before deploying the docs.

### Publish the docs with 1Panel

1. In 1Panel, set up `beui.stickerwu.net` as its own HTTPS static site, with the site's run directory set to `/opt/1panel/www/sites/beui.stickerwu.net/index/current`.
2. Unpack `vue-docs.tar.gz` into a new `releases/<release>` folder of the site; `<release>` can be the commit SHA being released. Check that the folder has `index.html`, `assets/` and `sitemap.xml` at its top level. For a local build, copy the contents of `docs/.vitepress/dist/` to the same place.
3. Switch the `index/current` symlink to `../releases/<release>` atomically. OpenResty's `location /` uses `try_files $uri $uri.html $uri/index.html =404;`, so deep links to components open directly.
4. Serve `/.well-known/agent-skills/index.json` and `/.well-known/agent-skills/beui-vue/SKILL.md` as static files. If OpenResty blocks dot directories, add exact-match locations for these two files. Verify the published Skill file against the SHA-256 digest in the index.
5. Open the [home page](https://beui.stickerwu.net/) and go straight to the [line chart demo](https://beui.stickerwu.net/charts/line-chart) to check that the chart, styles and interactions work after a reload. To roll back, point `index/current` at the previous verified release folder.

## Mirror to Gitee

In `vue/`, `node scripts/sync-gitee.mjs` mirrors GitHub's `main` and tags and compares the SHAs on both sides. The script uses the machine's own Git login and stops on divergence. You can also set both the GitHub and Gitee addresses as push URLs of `origin`: `git remote get-url --push --all origin` shows both targets, and `git push origin main` then pushes to each in turn. If one target fails, fix it, retry, and compare the SHAs on both.

To mirror from GitHub Actions, create a dedicated machine account on Gitee with write access to `stickerwu/beui-vue` only. Generate a new SSH key pair and add the public key under that account's **account SSH public keys**; Gitee's repository deploy keys are read-only. [Gitee deploy key docs](https://help.gitee.com/repository/ssh-key/generate-and-add-ssh-public-key)

In the GitHub repository's Actions settings, store the private key as the secret `GITEE_MACHINE_USER_SSH_KEY`, and the Gitee SSH host key, checked against the official fingerprint, as the variable `GITEE_KNOWN_HOSTS`. With the repository variable `GITEE_MIRROR_ENABLED=true`, pushing `main` or a tag starts a mirror run. After the first setup, run **Sync Gitee mirror** manually to compare the refs of both repositories.
