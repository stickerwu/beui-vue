**简体中文** · [English](./README.en.md)

# beui-vue 开发与发布

Vue 3.5 + TypeScript 组件库。工作目录为 `vue/`。使用 Node 24 LTS 和 pnpm 10.28.2。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm docs:build
pnpm docs:preview
```

访问 `http://127.0.0.1:4173/`。开发文档时用 `pnpm docs:dev`，组件修改后重新构建包。网页展示的是工作区构建出的 npm 产物。

## 用 shadcn-vue CLI 安装源码

除了 npm 包，每个安装条目也能用 shadcn-vue CLI 把 Vue 源码复制进用户项目。`@beui-vue` 已收录进 shadcn-vue 官方目录，按名称安装即可：

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

完整地址 `https://beui.stickerwu.net/r/button-base.json` 同样可用。

`scripts/registry.mjs` 为 `catalog.json` 的每个安装条目生成一个 registry 条目，写入 `docs/public/r/`，并生成列出全部条目的 `r/index.json`。该目录是生成物，已被 Git 忽略，由 `pnpm docs:prepare` 产生、随 `pnpm docs:build` 发布。条目从组件文件出发，沿相对导入收集 `.vue`、`.ts` 和 `.css`，并把上游文档列出的同族组件（如 `Alert` 与 `AlertTitle`）一并带上。依赖版本取自 `packages/ui/package.json`，每个条目都带同一份 `styles.css`、`theme.css`、`agents/agents.css` 和 `blocks/blocks.css`，因此重复添加不会产生冲突。组件文件增删或导入关系变化后重新运行 `pnpm docs:prepare` 即可。

本地验证：用任意静态服务器托管 `docs/public`，在已用 `shadcn-vue init` 初始化的 Vite 项目里运行 `npx shadcn-vue@latest add http://127.0.0.1:<端口>/r/button-base.json`。用户侧的说明见 `docs/install.md`。

## 迁移目录与验收

`catalog.json` 记录上游 beUI 基准提交的安装条目：`entries` 是已有 Vue 实现的条目及其源文件、上游文档、变体和贡献者，`pending` 列出基准里还没有 Vue 实现的安装名。文档、registry、sitemap 和测试只覆盖 `entries`。`pnpm catalog` 从 Git 基准对象重新计算并对照快照。升级基准时，同步根目录参考源码，并用 `git rev-parse upstream/main upstream/main:lib upstream/main:components` 的结果更新 `scripts/upstream.mjs` 中的提交和两个目录树 ID，再运行 `node scripts/catalog.mjs --snapshot`、`node scripts/sync-chart-models.mjs` 和 `bun vue/scripts/upstream-props.ts`（在仓库根目录）。文档构建还需要获取本仓库中已发布 npm 版本的提交历史。`ports*.json` 登记 Vue 导出、API 和逐变体验收。目录页展示每项已通过还原验收的比例。

```sh
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm test:package
```

`test:package` 创建 `.artifacts/*.tgz`，装入独立的 Vite 与 Nuxt 工程，检查类型、CSS、SSR 和浏览器水合。Playwright 失败会保存 trace 和截图。视觉验收须记录具体变体、视口、主题、动效偏好及关键帧，人工复核快速反向、中断和真机触摸，对照结果附到对应条目。

在仓库根目录运行 `bun install --frozen-lockfile` 安装上游预览所需的依赖。Bun 测试目录限定为 `tests/`，Vue 的浏览器测试通过 Playwright 单独运行。回到 `vue/` 运行 `pnpm test:parity`，为六个样板在同一组数据与输入下采集亮暗主题的起始、中间和结束帧。原图、移植图、像素差异图和报告位于 `.artifacts/parity/`。`pnpm test:gallery` 采集固定上游目录的全部演示入口并生成 `.artifacts/gallery/index.html`，可逐组审看。两侧默认演示的数据、交互路径或内容仍有区别时，应先对齐再作结论。所有截图均在本地浏览器生成。

运行 `pnpm test:motion` 可为全部演示采集明暗主题下 0、120 和 900 毫秒的原图、Vue 图与差分图。`.artifacts/motion-review/report.json` 记录输入、两侧是否匹配到同一控件、各帧差异及待复核项目。在 GitHub Actions 手动运行 **Capture Vue visual comparisons** 也可下载全部原始材料。

## 发布

1. 版本号跟随 npm 包：把 `packages/ui/package.json` 的版本改为下一个版本，并把 `packages/ui/CHANGELOG.md` 的 `Unreleased` 标题改成 `## <版本> - <计划发布日期>`，然后运行 `pnpm release:check`。它和发布工作流上传前的检查相同，会拦下版本不一致、缺日期、日期不存在或仍有 `Unreleased` 的 CHANGELOG。`0.x-alpha` 用于阶段性预览；稳定版受全量验收门槛约束。
2. 主分支的 **Vue package and docs** 工作流通过后，从同一次运行下载发布附件。`vue-package` 包含已在 Vite 与 Nuxt 工程中验证的 npm 压缩包，`vue-docs` 包含文档静态站点 `vue-docs.tar.gz`。
3. 首次在 npm 建立包时由包维护者登录，通过 2FA 发布经过验证的预发布压缩包。后续在 npm 配置 GitHub Trusted Publishing，仓库填 `stickerwu/beui-vue`，工作流填 `npm.yml`，环境填 `npm`。
4. 手动运行 Publish verified Vue tarball 并填写同一主分支提交的成功构建 run ID。工作流复用已测试的压缩包，预发布使用 `next` 标签，正式版使用 `latest`。
5. npm 发布后在 `vue/` 运行 `pnpm release:sync`（本地先 `git fetch`）。它按 npm 记录的发布日期（UTC）改写 CHANGELOG 标题里的日期，并把 `scripts/published-api.mjs` 指向 npm 来源证明里记录的 `latest` 版本构建提交。`npm install beui-vue` 安装的就是 `latest`，所以发布正式版后，文档的 npm 用法会包含新版本的组件；`next` 标签下的预发布只更新日期，文档仍按 `latest` 显示；npm 上还没有 `latest` 时也是这样。命令中途失败时修好原因再运行一次即可。随后重新构建并部署文档。文档的手动安装链接按 `package.json` 的版本指向 npm 压缩包，所以先发布 npm，再部署文档。

### 在 1Panel 发布文档

1. 在 1Panel 将 `beui.stickerwu.net` 配置为独立 HTTPS 静态站点，站点运行目录设为 `/opt/1panel/www/sites/beui.stickerwu.net/index/current`。
2. 将 `vue-docs.tar.gz` 解包到站点的 `releases/<release>` 新目录，`<release>` 可使用本次发布的提交 SHA。确认该目录顶层有 `index.html`、`assets/` 和 `sitemap.xml`。本地构建发布时，复制 `docs/.vitepress/dist/` 的内容到同一位置。
3. 将 `index/current` 软链接原子切换至 `../releases/<release>`。OpenResty 的 `location /` 使用 `try_files $uri $uri.html $uri/index.html =404;`，让组件深层链接可直接访问。
4. 允许静态访问 `/.well-known/agent-skills/index.json` 和 `/.well-known/agent-skills/beui-vue/SKILL.md`。如果 OpenResty 默认禁止访问点号目录，为这两个文件添加精确匹配的 `location`，并核对索引中的 SHA-256 与线上 Skill 文件一致。
5. 访问 [站点首页](https://beui.stickerwu.net/) 并直接打开[折线图示例](https://beui.stickerwu.net/charts/line-chart)，检查刷新后图表、样式和交互是否正常。需要回滚时，将 `index/current` 切回上一个已验证的版本目录。

## 同步 Gitee

在 `vue/` 运行 `node scripts/sync-gitee.mjs` 会同步 GitHub 的 `main` 和标签并核对两端 SHA。该脚本使用本机 Git 登录，遇到分叉会停止。本地也可把 GitHub、Gitee 地址都设为 `origin` 的推送地址。运行 `git remote get-url --push --all origin` 可检查两个目标，随后 `git push origin main` 会依次推送。若其中一个目标失败，修复后重试并核对两个目标的 SHA。

如需从 GitHub Actions 自动同步，为 Gitee 建立专用机器账号，只授予它对 `stickerwu/beui-vue` 的写权限。生成新 SSH 密钥对，把公钥添加到该机器账号的**账户 SSH 公钥**设置。Gitee 仓库的部署公钥仅支持读取。[Gitee 部署公钥说明](https://help.gitee.com/repository/ssh-key/generate-and-add-ssh-public-key)

在 GitHub 仓库的 Actions 设置中，把私钥保存为 secret `GITEE_MACHINE_USER_SSH_KEY`，把经官方指纹核验的 Gitee SSH 主机公钥保存为变量 `GITEE_KNOWN_HOSTS`。设置仓库变量 `GITEE_MIRROR_ENABLED=true` 后，推送 `main` 或标签将触发同步。首次配置后可手动运行 **Sync Gitee mirror** 核对两个仓库的引用。
