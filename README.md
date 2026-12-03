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

[官网文档](https://beui.stickerwu.net/) · [全部组件](https://beui.stickerwu.net/catalog) · [安装指南](https://beui.stickerwu.net/install) · [GitHub](https://github.com/stickerwu/beui-vue) · [Gitee](https://gitee.com/stickerwu/beui-vue)

<a href="https://beui.stickerwu.net/"><img src="./.github/readme/hero-zh.png" alt="动画组件，适用于 Vue 和 Nuxt" width="100%"></a>

</div>

## ✨ 特性

- **完整的库**：235 个可安装条目，涵盖组件、区块、AI 对话、图表、游戏、微交互和音效
- **Vue 写法**：`<script setup>` + TypeScript，`v-model` 受控和非受控，插槽组合结构
- **Nuxt SSR**：服务端渲染开箱可用，包里自带 CSS
- **两种安装**：shadcn-vue CLI 复制源码进项目，或 npm 包直接导入
- **无障碍**：支持减弱动态、键盘导航、屏幕阅读器，深浅色主题

## 🚀 安装

### 方式一：shadcn-vue CLI（复制源码）

每个组件都发布成 shadcn-vue 的 registry 条目，`@beui-vue` 已收录进 [shadcn-vue 官方目录](https://shadcn-vue.com/docs/directory)，不用任何配置就能按名称安装：

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

CLI 会把 TypeScript 源码复制到 `components/beui`，并把依赖写入 `package.json`。项目需要先用 `npx shadcn-vue@latest init` 初始化。之后在应用入口引入一次共享样式：

```ts
import '@/components/beui/styles.css'
```

然后从复制进来的文件导入组件：

```vue
<script setup lang="ts">
import ButtonBase from '@/components/beui/ButtonBase.vue'
</script>

<template>
  <ButtonBase>保存更改</ButtonBase>
</template>
```

### 方式二：npm 包

在 **Vue 3.5 或更新的 3.x** 项目里，从 npm 安装：

```sh
npm install beui-vue
```

在应用入口引入 CSS，然后从包里导入组件：

```vue
<script setup lang="ts">
import { ButtonBase } from 'beui-vue'
import 'beui-vue/style.css'
</script>

<template>
  <ButtonBase>保存更改</ButtonBase>
</template>
```

Nuxt 项目把 `beui-vue/style.css` 加进 `nuxt.config.ts` 的 `css` 数组即可。详见[安装指南](https://beui.stickerwu.net/install)。

## 🎨 组件分类

| 分类 | 说明 |
| --- | --- |
| [组件](https://beui.stickerwu.net/components/motion) | 按钮、标签页、菜单、选择器、对比滑块、书架等动画控件 |
| [区块](https://beui.stickerwu.net/components/blocks) | 通知堆叠、文件上传、无限瀑布流、项目文件夹等复合模块 |
| [AI 对话](https://beui.stickerwu.net/components/agents) | 聊天气泡、提示输入、语音球、代码块、工具结果、审批卡片 |
| [图表](https://beui.stickerwu.net/charts) | 折线、柱状、桑基、热力日历、收益日历、价格扇形图 |
| [游戏](https://beui.stickerwu.net/casino) | Crash、Mines、Plinko、Slide 等互动游戏组件 |
| [微交互](https://beui.stickerwu.net/micro-interactions) | 点赞、收藏、发送、复制、星级评分等小型动画反馈 |
| [音效](https://beui.stickerwu.net/sounds) | 48 个 Web Audio 音效配方与完整音效包 |

每个组件页都有实时预览、用法代码、TypeScript API 表和上游源码链接。

### 在手机上同样流畅

<img src="./.github/readme/phones.gif" alt="标签页、颜色选择器、提示和滑动列表在手机屏幕上的演示" width="100%">

## 🤖 给 AI 编程 Agent 用

让 Claude Code、Codex、Cursor 等 Agent 直接选用 beui-vue 组件，而不是自己手写动效：

- **Agent skill**：告诉 Agent 先查 beui-vue 有没有现成组件，再按安装名安装

  ```sh
  npx skills add stickerwu/beui-vue --skill beui-vue
  ```

- **MCP 服务**：`https://beui.stickerwu.net/mcp`（Streamable HTTP，无需密钥）

  ```sh
  claude mcp add --transport http beui-vue https://beui.stickerwu.net/mcp
  ```

- **机器可读索引**：[llms.txt](https://beui.stickerwu.net/llms.txt) · [llms-full.txt](https://beui.stickerwu.net/llms-full.txt) · [r/index.json](https://beui.stickerwu.net/r/index.json)

详见 [AI Agent 指南](https://beui.stickerwu.net/docs/ai-agents)。

## 🛠️ 版本与开发

当前 npm 版本见上方徽章，各版本内容见[更新记录](./vue/packages/ui/CHANGELOG.md)。Vue 组件、示例和文档都在 [`vue/`](./vue) 目录，本地构建与截图对照方法见[开发指南](./vue/README.md)。

## 🙏 来源与许可

本项目由 [stickerwu](https://github.com/stickerwu) 独立维护。原始组件与交互设计来自 [beUI](https://beui.dev/)（[starc007/ui-components](https://github.com/starc007/ui-components)）及其贡献者，组件页保留上游源码链接和原设计署名。项目遵循 [MIT 许可证](./LICENSE)。
