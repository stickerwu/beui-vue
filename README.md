<div align="center">

**简体中文** · [English](./README.en.md)

<a href="https://beui.stickerwu.net/"><img src="./vue/docs/public/brand/logo.svg" width="96" height="96" alt="beui-vue"></a>

# beui-vue

**beUI 动效组件与界面区块的 Vue 3 实现**

用 Vue 3 和 motion-v 构建的复制粘贴式组件。235 个可安装条目，TypeScript 源码，支持 Nuxt SSR，可以一条命令装进你的项目。

[![MIT](https://img.shields.io/badge/license-MIT-41b883?style=flat-square)](./LICENSE)
[![Vue 3.5+](https://img.shields.io/badge/Vue-3.5%2B-41b883?style=flat-square&logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Nuxt SSR](https://img.shields.io/badge/Nuxt-SSR-00dc82?style=flat-square&logo=nuxt&logoColor=white)](https://beui.stickerwu.net/install)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![npm](https://img.shields.io/npm/v/beui-vue?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/beui-vue)
[![shadcn-vue registry](https://img.shields.io/badge/shadcn--vue-registry-0a0a0a?style=flat-square)](https://beui.stickerwu.net/install#shadcn-vue)
[![M8ven Verified](https://m8ven.ai/badge/mcp/stickerwu-beui-vue-p2wqq8?variant=verified&v=bad724e0c8280858da143b09f6af5164)](https://m8ven.ai/mcp/stickerwu-beui-vue-p2wqq8?s=readme)

[官网文档](https://beui.stickerwu.net/) · [全部组件](https://beui.stickerwu.net/catalog) · [安装指南](https://beui.stickerwu.net/install) · [GitHub](https://github.com/stickerwu/beui-vue) · [Gitee](https://gitee.com/stickerwu/beui-vue)

<a href="https://beui.stickerwu.net/"><img src="./.github/readme/hero-zh.png" alt="beui-vue：Bookshelf、Before After Slider、Voice Orb 与 Sankey Chart 的真实预览" width="100%"></a>

</div>

## 安装

两种方式装同一个 `ButtonBase`，按项目习惯选一种。项目需要先运行一次 `npx shadcn-vue@latest init`。

### 方式一：shadcn-vue CLI（复制源码）

`@beui-vue` 已收录进 [shadcn-vue 官方目录](https://shadcn-vue.com/docs/directory)，按名称安装，不需要额外配置。CLI 会把 TypeScript 源码复制到 `components/beui`，并把依赖写进 `package.json`：

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

在应用入口引入一次共享样式：

```ts
import '@/components/beui/styles.css'
```

```vue
<script setup lang="ts">
import ButtonBase from '@/components/beui/ButtonBase.vue'
</script>

<template>
  <ButtonBase>保存更改</ButtonBase>
</template>
```

完整地址同样可用：

```sh
npx shadcn-vue@latest add https://beui.stickerwu.net/r/button-base.json
```

### 方式二：npm 包（直接 import）

在 Vue 3.5 或更新的 3.x 项目里安装：

```sh
npm install beui-vue
```

```vue
<script setup lang="ts">
import { ButtonBase } from 'beui-vue'
import 'beui-vue/style.css'
</script>

<template>
  <ButtonBase>保存更改</ButtonBase>
</template>
```

Nuxt 项目把 `beui-vue/style.css` 加进 `nuxt.config.ts` 的 `css` 数组。详见[安装指南](https://beui.stickerwu.net/install)。

## 为什么用它

- **整套都有**：当前上游基线的 235 个安装条目全部有 Vue 实现，组件、区块、AI 对话界面、图表、游戏、微交互和音效在同一套目录里。
- **逐项对照**：间距、字号、弹簧参数和演示内容与 [beui.dev](https://beui.dev) 对齐，目录按变体记录还原进度。
- **Vue 的写法**：`<script setup>` + TypeScript，复杂组件支持受控与非受控 `v-model`，用插槽组合结构；Nuxt SSR 开箱可用，包里自带编译好的 CSS。
- **照顾到每个用户**：跟随系统的“减弱动态效果”设置，支持键盘和屏幕阅读器，自带深浅色主题；界面文案可以通过 `labels` 本地化。

### 在手机上同样流畅

<img src="./.github/readme/phones-zh.png" alt="标签页、颜色选择器、提示和滑动列表在手机屏幕上的演示" width="100%">

## 组件目录

| 分类 | 内容 |
| --- | --- |
| [组件](https://beui.stickerwu.net/components/motion) | 按钮、标签页、菜单、弹层、滑块、文件树等基础控件 |
| [区块](https://beui.stickerwu.net/components/blocks) | 命令面板、通知堆叠、无限瀑布流、项目文件夹等组合界面 |
| [AI Agents](https://beui.stickerwu.net/components/agents) | 对话、消息、Prompt Input、工具调用、审批与上下文用量 |
| [图表](https://beui.stickerwu.net/charts) | 折线、柱状、桑基、日历热力等数据可视化 |
| [游戏](https://beui.stickerwu.net/casino) | Crash、Mines、Plinko、Slide |
| [微交互](https://beui.stickerwu.net/micro-interactions) | 点赞、收藏、复制、发送、评分等小控件 |
| [音效](https://beui.stickerwu.net/sounds) | 48 个 Web Audio 音效配方与完整 Sound Kit |

每个组件页都有实时示例、用法代码、API 表格、源码浏览和对应的 beUI 原版链接。

## 使用

`Tabs` 用 `items` 描述标签，`v-model` 绑定当前项：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ButtonBase, Tabs } from 'beui-vue'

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

## 给 AI 编程 Agent 用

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

## 版本与开发

npm 包当前版本见上方徽章，各版本包含的内容见[更新记录](./vue/packages/ui/CHANGELOG.md)。Vue 组件、示例和文档在 [`vue/`](./vue) 目录；本地构建、Vite 与 Nuxt 安装测试和截图对照的方法见[开发指南](./vue/README.md)。

## 来源与许可

本项目由 [stickerwu](https://github.com/stickerwu) 独立维护。原始组件与交互设计来自 [beUI](https://beui.dev/)（[starc007/ui-components](https://github.com/starc007/ui-components)）及其贡献者，Vue 移植按上游当前基线同步，组件页保留上游源码链接和原设计署名。项目遵循 [MIT 许可证](./LICENSE)。
