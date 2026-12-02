[English](./README.md) · **简体中文**

# beui-vue

**[beUI](https://beui.dev) 动效组件与界面区块的 Vue 3 实现。** 234 个目录条目，包含 22 个微交互和 48 个界面音效，适用于 Vite 和 Nuxt SSR，基于 motion-v 和 TypeScript 构建，由 stickerwu 独立维护。

[中文文档](https://beui.stickerwu.net/) · [English docs](https://beui.stickerwu.net/en/) · [全部组件](https://beui.stickerwu.net/catalog) · [GitHub](https://github.com/stickerwu/beui-vue)

## 安装

```sh
npm install beui-vue
```

需要 Vue 3.5 或更新的 3.x 版本。在应用入口引入一次编译好的样式（Nuxt 项目把 `beui-vue/style.css` 加到 `nuxt.config.ts` 的 `css` 里）：

```vue
<script setup lang="ts">
import { ButtonBase } from 'beui-vue'
import 'beui-vue/style.css'
</script>

<template><ButtonBase>保存</ButtonBase></template>
```

想自己掌握源码，可以用 shadcn-vue CLI 单独复制组件：

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

## 给 AI 编程助手

MCP 服务地址 `https://beui.stickerwu.net/mcp`，Agent 技能（`npx skills add stickerwu/beui-vue --skill beui-vue`）和 [llms-full.txt](https://beui.stickerwu.net/llms-full.txt)。详见 [Agent 使用指南](https://beui.stickerwu.net/docs/ai-agents)。

## 许可证

MIT。派生代码保留 Saurabh Chauhan 的 MIT 版权与许可声明。
