<div align="center">

**简体中文** · [English](./README.en.md)

<a href="https://beui.stickerwu.net/"><img src="./vue/docs/public/brand/logo.svg" width="96" height="96" alt="beui-vue"></a>

# beui-vue

**beUI 动效组件与界面区块的 Vue 3 实现**

用 Vue 3 和 motion-v 构建的复制粘贴式组件。234 个可安装条目，TypeScript 源码，支持 Nuxt SSR，可以一条命令装进你的项目。

[![MIT](https://img.shields.io/badge/license-MIT-41b883?style=flat-square)](./LICENSE)
[![Vue 3.5+](https://img.shields.io/badge/Vue-3.5%2B-41b883?style=flat-square&logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Nuxt SSR](https://img.shields.io/badge/Nuxt-SSR-00dc82?style=flat-square&logo=nuxt&logoColor=white)](https://beui.stickerwu.net/install)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![npm](https://img.shields.io/npm/v/beui-vue?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/beui-vue)
[![shadcn-vue registry](https://img.shields.io/badge/shadcn--vue-registry-0a0a0a?style=flat-square)](https://beui.stickerwu.net/install#shadcn-vue)

[官网文档](https://beui.stickerwu.net/) · [全部组件](https://beui.stickerwu.net/catalog) · [安装指南](https://beui.stickerwu.net/install) · [GitHub](https://github.com/stickerwu/beui-vue) · [Gitee](https://gitee.com/stickerwu/beui-vue)

<a href="https://beui.stickerwu.net/"><img src="./.github/readme/hero-zh.png" alt="beui-vue 官网首页" width="860"></a>

</div>

## ✨ 特性

- **完整移植**：当前基线的 234 个公开 Web 安装条目均已进入官网目录，涵盖组件、区块、AI Agents、图表、游戏、[微交互](https://beui.stickerwu.net/micro-interactions)和[音效](https://beui.stickerwu.net/sounds)。
- **动效还原**：间距、字号、弹簧参数和演示内容逐项对照 [beui.dev](https://beui.dev)，并按变体审看还原进度。
- **两种安装方式**：用 shadcn-vue CLI 把源码复制进项目，代码归你所有；也可以安装 npm 包直接导入。
- **Vue 的写法**：`<script setup>` + TypeScript，复杂组件支持 `v-model` 受控和非受控两种用法，用插槽组合结构。
- **Nuxt SSR**：服务端渲染开箱可用。包里自带编译好的 CSS，无需配置 Tailwind。
- **照顾到每个用户**：跟随系统的“减弱动态效果”设置，支持键盘操作和屏幕阅读器，自带深浅色主题；界面文案可以通过 `labels` 本地化。

## 🚀 安装

### 方式一：shadcn-vue CLI（复制源码）

<img src="./.github/readme/install.gif" alt="安装命令轮播展示各个组件" width="560">

每个组件都发布成 shadcn-vue 的 registry 条目，`@beui-vue` 已收录进 [shadcn-vue 官方目录](https://shadcn-vue.com/docs/directory)，不用任何配置就能按名称安装。CLI 会把 TypeScript 源码复制到 `components/beui`，并把依赖写入 `package.json`：

```sh
npx shadcn-vue@latest add @beui-vue/tabs
```

项目需要先用 `npx shadcn-vue@latest init` 初始化。一次可以添加多个组件，各条目共用的文件只写入一次，重复添加也不会冲突。之后在应用入口引入一次共享样式：

```ts
import '@/components/beui/styles.css'
```

> 也可以直接传完整地址，效果相同：
>
> ```sh
> npx shadcn-vue@latest add https://beui.stickerwu.net/r/tabs.json
> ```

### 方式二：npm 包

在 **Vue 3.5 或更新的 3.x** 项目里，从 npm 安装：

```sh
npm install beui-vue
```

Nuxt 项目把 `beui-vue/style.css` 加进 `nuxt.config.ts` 的 `css` 数组即可。详见[安装指南](https://beui.stickerwu.net/install)。

## 🧩 使用

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ButtonBase, Tabs } from 'beui-vue'
import 'beui-vue/style.css'

const view = ref('overview')
const items = [
  { value: 'overview', label: '概览' },
  { value: 'activity', label: '动态' },
  { value: 'settings', label: '设置' },
]
</script>

<template>
  <Tabs v-model="view" :items="items" />
  <ButtonBase>保存更改</ButtonBase>
</template>
```

每个组件页都有可运行的示例、用法代码、API 表格和对应的 beUI 原版链接。

## 🤖 给 AI 编程 Agent 用

让 Claude Code、Codex、Cursor 等 Agent 直接选用 beui-vue 组件，而不是自己手写动效：

- **Agent skill**：告诉 Agent 先查 beui-vue 有没有现成组件，再按安装名安装。

  ```sh
  npx skills add stickerwu/beui-vue --skill beui-vue
  ```

- **MCP 服务**：`https://beui.stickerwu.net/mcp`（Streamable HTTP，无需密钥），提供 `list_components`、`search_components`、`get_component`、`get_install_command` 四个工具。

  ```sh
  claude mcp add --transport http beui-vue https://beui.stickerwu.net/mcp
  ```

- **机器可读索引**：[llms.txt](https://beui.stickerwu.net/llms.txt)、[llms-full.txt](https://beui.stickerwu.net/llms-full.txt) 和 shadcn-vue 注册表 [r/index.json](https://beui.stickerwu.net/r/index.json)。

详见 [AI Agent 指南](https://beui.stickerwu.net/docs/ai-agents)。

## 🎨 组件一览

### [组件](https://beui.stickerwu.net/components/motion) · 60

<a href="https://beui.stickerwu.net/components/motion"><img src="./.github/readme/row-components.png" alt="组件：书架、下拉菜单、对比滑块、时间线" width="860"></a>

### [区块](https://beui.stickerwu.net/components/blocks) · 24

<a href="https://beui.stickerwu.net/components/blocks"><img src="./.github/readme/row-blocks.png" alt="区块：无限瀑布流、通知堆叠、项目文件夹、卡片夹" width="860"></a>

### [AI Agents](https://beui.stickerwu.net/components/agents) · 20

<a href="https://beui.stickerwu.net/components/agents"><img src="./.github/readme/row-agents.png" alt="AI Agents：语音球、消息气泡、消息、消息滚动条" width="860"></a>

### [图表](https://beui.stickerwu.net/charts) · 17

<a href="https://beui.stickerwu.net/charts"><img src="./.github/readme/row-charts.png" alt="图表：折线图、柱状图、迷你折线、桑基图" width="860"></a>

### [游戏](https://beui.stickerwu.net/casino) · 4

<a href="https://beui.stickerwu.net/casino"><img src="./.github/readme/row-casino.png" alt="游戏：Crash、Mines、Plinko、Slide" width="860"></a>

### 在手机上同样流畅

<img src="./.github/readme/phones.gif" alt="标签页、颜色选择器、提示和滑动列表在手机屏幕上的演示" width="860">

| 想做什么 | 打开示例 |
| --- | --- |
| 在视图间切换，或拖动比较前后效果 | [标签页](https://beui.stickerwu.net/components/motion/tabs) · [对比滑块](https://beui.stickerwu.net/components/motion/before-after-slider) · [颜色选择器](https://beui.stickerwu.net/components/motion/color-picker) |
| 折叠通知，或用瀑布流展示卡片 | [通知堆叠](https://beui.stickerwu.net/components/blocks/notification-stack) · [无限瀑布流](https://beui.stickerwu.net/components/blocks/infinite-masonry) · [滑动列表](https://beui.stickerwu.net/components/blocks/swipeable-list) |
| 构建 AI 对话界面 | [消息气泡](https://beui.stickerwu.net/components/agents/message-bubble) · [语音球](https://beui.stickerwu.net/components/agents/voice-orb) |
| 展示趋势和流向 | [折线图](https://beui.stickerwu.net/charts/line-chart) · [桑基图](https://beui.stickerwu.net/charts/sankey-chart) |
| 搭建游戏交互 | [Mines](https://beui.stickerwu.net/casino/mines) · [Crash](https://beui.stickerwu.net/casino/crash/crash) |

## 🛠️ 版本与开发

shadcn-vue 注册表提供 234 个条目，其中有 22 个微交互、Context Meter、Voice Note、Wave Reveal、48 个音效和完整音效包。npm 包 `beui-vue` 的当前版本见上方 npm 徽章，各版本包含的内容和发布日期见更新记录。目录按变体记录动效还原进度。[npm 包](https://www.npmjs.com/package/beui-vue) · [更新记录](./vue/packages/ui/CHANGELOG.md)

Vue 组件、示例和文档都在 [`vue/`](./vue) 目录。本地构建、Vite 与 Nuxt 安装测试和截图对照的方法见[开发指南](./vue/README.md)。

## 🙏 来源与许可

本项目由 [stickerwu](https://github.com/stickerwu) 独立维护。原始组件与交互设计来自 [beUI](https://beui.dev/)（[starc007/ui-components](https://github.com/starc007/ui-components)）及其贡献者。Vue 移植以 [`d269e400`](https://github.com/starc007/ui-components/tree/d269e400f4b83a444706486c0d49fdf48054faaf) 为基准，组件页保留上游源码链接和原设计署名。项目遵循 [MIT 许可证](./LICENSE)。
