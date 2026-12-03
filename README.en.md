<div align="center">

[简体中文](./README.md) · **English**

<a href="https://beui.stickerwu.net/en/"><img src="./vue/docs/public/brand/logo.svg" width="96" height="96" alt="beui-vue"></a>

# beui-vue

**beUI's motion components and UI blocks, rebuilt for Vue 3**

Copy-paste components built with Vue 3 and motion-v. 235 installable items, TypeScript source, Nuxt SSR ready, one command to add any of them to your project.

[![MIT](https://img.shields.io/badge/license-MIT-41b883?style=flat-square)](./LICENSE)
[![Vue 3.5+](https://img.shields.io/badge/Vue-3.5%2B-41b883?style=flat-square&logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Nuxt SSR](https://img.shields.io/badge/Nuxt-SSR-00dc82?style=flat-square&logo=nuxt&logoColor=white)](https://beui.stickerwu.net/en/install)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![npm](https://img.shields.io/npm/v/beui-vue?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/beui-vue)
[![shadcn-vue registry](https://img.shields.io/badge/shadcn--vue-registry-0a0a0a?style=flat-square)](https://beui.stickerwu.net/en/install#shadcn-vue)

[Docs](https://beui.stickerwu.net/en/) · [All components](https://beui.stickerwu.net/en/catalog) · [Installation](https://beui.stickerwu.net/en/install) · [GitHub](https://github.com/stickerwu/beui-vue) · [Gitee](https://gitee.com/stickerwu/beui-vue)

<a href="https://beui.stickerwu.net/en/"><img src="./.github/readme/hero-en.png" alt="Animated components for Vue and Nuxt" width="100%"></a>

</div>

## ✨ Features

- **The whole library**: 235 installable items across components, blocks, AI agents, charts, games, micro-interactions and sounds
- **Written for Vue**: `<script setup>` with TypeScript, `v-model` with controlled and uncontrolled use, and slots for composition
- **Nuxt SSR**: works out of the box; the package ships compiled CSS with no Tailwind setup required
- **Two ways to install**: copy the source with the shadcn-vue CLI and own it, or install the npm package and import
- **For every user**: reduced-motion support, keyboard navigation, screen readers, and light and dark themes

## 🚀 Installation

### Option 1: shadcn-vue CLI (copy the source)

Every component is published as a shadcn-vue registry item, and `@beui-vue` is listed in the [official shadcn-vue directory](https://shadcn-vue.com/docs/directory), so you install by name with no setup:

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

Initialise the project with `npx shadcn-vue@latest init` first. The CLI copies the TypeScript source into `components/beui` and adds the dependencies to your `package.json`. Then import the shared styles once in your app entry:

```ts
import '@/components/beui/styles.css'
```

Import the component from the generated file:

```vue
<script setup lang="ts">
import ButtonBase from '@/components/beui/ButtonBase.vue'
</script>

<template>
  <ButtonBase>Save changes</ButtonBase>
</template>
```

### Option 2: npm package

In a **Vue 3.5 or newer 3.x** project, install from npm:

```sh
npm install beui-vue
```

Import CSS once in your app entry, then use named imports:

```vue
<script setup lang="ts">
import { ButtonBase } from 'beui-vue'
import 'beui-vue/style.css'
</script>

<template>
  <ButtonBase>Save changes</ButtonBase>
</template>
```

For Nuxt, add `beui-vue/style.css` to the `css` array in `nuxt.config.ts`. See the [installation guide](https://beui.stickerwu.net/en/install).

## 🎨 Components

| Section | What you'll find |
| --- | --- |
| [Components](https://beui.stickerwu.net/en/components/motion) | Buttons, tabs, menus, selectors, before/after slider, bookshelf, and more |
| [Blocks](https://beui.stickerwu.net/en/components/blocks) | Notification stack, file upload, infinite masonry, project folder, and more |
| [AI Agents](https://beui.stickerwu.net/en/components/agents) | Chat bubbles, prompt input, voice orb, code block, tool result, approval card |
| [Charts](https://beui.stickerwu.net/en/charts) | Line, bar, sparkline, sankey, heat calendar, returns calendar, price fan |
| [Games](https://beui.stickerwu.net/en/casino) | Crash, Mines, Plinko, and Slide with live gameplay |
| [Micro-interactions](https://beui.stickerwu.net/en/micro-interactions) | Like, bookmark, send, copy, star rating, and other small animated controls |
| [Sounds](https://beui.stickerwu.net/en/sounds) | 48 Web Audio sound recipes and a complete Sound Kit |

Every component page has a live demo, usage code, a TypeScript API table and a link to the original beUI design.

### Just as smooth on a phone

<img src="./.github/readme/phones.gif" alt="Tabs, Color Picker, Alert and Swipeable List running on phone screens" width="100%">

## 🤖 For AI coding agents

Let Claude Code, Codex, Cursor and other agents pick beui-vue components instead of writing their own motion code:

- **Agent skill**: tells the agent to look for an existing beui-vue component first and install it by slug

  ```sh
  npx skills add stickerwu/beui-vue --skill beui-vue
  ```

- **MCP server**: `https://beui.stickerwu.net/mcp` (Streamable HTTP, no key)

  ```sh
  claude mcp add --transport http beui-vue https://beui.stickerwu.net/mcp
  ```

- **Machine-readable indexes**: [llms.txt](https://beui.stickerwu.net/en/llms.txt) · [llms-full.txt](https://beui.stickerwu.net/llms-full.txt) · [r/index.json](https://beui.stickerwu.net/r/index.json)

See the [AI agent guide](https://beui.stickerwu.net/en/docs/ai-agents).

## 🛠️ Releases and development

The current npm version is shown by the badge above. Each version's contents are in the [changelog](./vue/packages/ui/CHANGELOG.md). The Vue components, demos and docs live in [`vue/`](./vue). The [development guide](./vue/README.en.md) covers local builds, Vite and Nuxt install tests, and screenshot comparisons.

## 🙏 Credits and license

Maintained independently by [stickerwu](https://github.com/stickerwu). The original component and interaction designs come from [beUI](https://beui.dev/) ([starc007/ui-components](https://github.com/starc007/ui-components)) and its contributors. Every component page keeps a link to the upstream source and the original design credit. Released under the [MIT license](./LICENSE).
