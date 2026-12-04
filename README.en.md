<div align="center">

[简体中文](./README.md) · **English**

<a href="https://beui.stickerwu.net/en/"><img src="./vue/docs/public/brand/logo.svg" width="96" height="96" alt="beui-vue"></a>

# beui-vue

**beUI's motion components and interface blocks, rebuilt for Vue 3**

Copy-paste components built with Vue 3 and motion-v. 235 installable items, TypeScript source, Nuxt SSR ready, one command to add any of them to your project.

[![MIT](https://img.shields.io/badge/license-MIT-41b883?style=flat-square)](./LICENSE)
[![Vue 3.5+](https://img.shields.io/badge/Vue-3.5%2B-41b883?style=flat-square&logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Nuxt SSR](https://img.shields.io/badge/Nuxt-SSR-00dc82?style=flat-square&logo=nuxt&logoColor=white)](https://beui.stickerwu.net/en/install)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![npm](https://img.shields.io/npm/v/beui-vue?style=flat-square&label=npm&color=cb3837)](https://www.npmjs.com/package/beui-vue)
[![shadcn-vue registry](https://img.shields.io/badge/shadcn--vue-registry-0a0a0a?style=flat-square)](https://beui.stickerwu.net/en/install#shadcn-vue)
[![M8ven Verified](https://m8ven.ai/badge/mcp/stickerwu-beui-vue-p2wqq8?variant=verified&v=bad724e0c8280858da143b09f6af5164)](https://m8ven.ai/mcp/stickerwu-beui-vue-p2wqq8?s=readme)

[Docs](https://beui.stickerwu.net/en/) · [All components](https://beui.stickerwu.net/en/catalog) · [Installation](https://beui.stickerwu.net/en/install) · [GitHub](https://github.com/stickerwu/beui-vue) · [Gitee](https://gitee.com/stickerwu/beui-vue)

<a href="https://beui.stickerwu.net/en/"><img src="./.github/readme/hero-en.png" alt="beui-vue: real previews of Bookshelf, Before After Slider, Voice Orb and Sankey Chart" width="100%"></a>

</div>

## Installation

Two ways to add the same `ButtonBase`. Pick the one that fits your project. Initialise the project with `npx shadcn-vue@latest init` first.

### Option 1: shadcn-vue CLI (copy the source)

`@beui-vue` is listed in the [official shadcn-vue directory](https://shadcn-vue.com/docs/directory), so you install by name with no extra setup. The CLI copies the TypeScript source into `components/beui` and adds the dependencies to `package.json`:

```sh
npx shadcn-vue@latest add @beui-vue/button-base
```

Import the shared styles once in your app entry:

```ts
import '@/components/beui/styles.css'
```

```vue
<script setup lang="ts">
import ButtonBase from '@/components/beui/ButtonBase.vue'
</script>

<template>
  <ButtonBase>Save changes</ButtonBase>
</template>
```

The full URL works the same way:

```sh
npx shadcn-vue@latest add https://beui.stickerwu.net/r/button-base.json
```

### Option 2: npm package (import it)

In a **Vue 3.5 or newer 3.x** project:

```sh
npm install beui-vue
```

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

## Why use it

- **The whole library**: all 235 installable items in the current upstream baseline have a Vue implementation, across components, blocks, AI chat interfaces, charts, games, micro-interactions and sounds in one catalog.
- **Matched item by item**: spacing, type, spring settings and demo content follow [beui.dev](https://beui.dev), and the catalog tracks review progress per variant.
- **Written for Vue**: `<script setup>` with TypeScript, controlled and uncontrolled `v-model` on larger components, and slots for composition. Nuxt SSR works out of the box, and the package ships compiled CSS.
- **For every user**: follows the system reduced-motion setting, works with the keyboard and screen readers, has light and dark themes, and user-facing strings can be localised through `labels`.

### Just as smooth on a phone

<img src="./.github/readme/phones-en.png" alt="Tabs, Color Picker, Animated Alert and Swipeable List running on phone screens" width="100%">

## Catalog

| Collection | What you'll find |
| --- | --- |
| [Components](https://beui.stickerwu.net/en/components/motion) | Buttons, tabs, menus, overlays, sliders, file trees and other primitives |
| [Blocks](https://beui.stickerwu.net/en/components/blocks) | Command palettes, notification stacks, infinite masonry, project folders and other composed widgets |
| [AI Agents](https://beui.stickerwu.net/en/components/agents) | Chat, messages, prompt inputs, tool calls, approvals and context usage |
| [Charts](https://beui.stickerwu.net/en/charts) | Line, bar, Sankey, calendar heatmaps and other data visualisations |
| [Games](https://beui.stickerwu.net/en/casino) | Crash, Mines, Plinko and Slide |
| [Micro interactions](https://beui.stickerwu.net/en/micro-interactions) | Like, bookmark, copy, send, rating and other small controls |
| [Sounds](https://beui.stickerwu.net/en/sounds) | 48 Web Audio sound recipes and the complete Sound Kit |

Every component page has a live demo, usage code, an API table, the source browser and a link to the original beUI component.

## Usage

`Tabs` takes its tabs through `items` and binds the active one with `v-model`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ButtonBase, Tabs } from 'beui-vue'

const view = ref('overview')
const items = [
  { value: 'overview', label: 'Overview' },
  { value: 'activity', label: 'Activity' },
  { value: 'settings', label: 'Settings' },
]
</script>

<template>
  <Tabs v-model="view" :items="items" />
  <ButtonBase>Save changes</ButtonBase>
</template>
```

## For AI coding agents

Let Claude Code, Codex, Cursor and other agents pick beui-vue components instead of writing their own motion code:

- **Agent skill**: tells the agent to look for an existing beui-vue component first and install it by slug.

  ```sh
  npx skills add stickerwu/beui-vue --skill beui-vue
  ```

- **MCP server**: `https://beui.stickerwu.net/mcp` (Streamable HTTP, no key), with `list_components`, `search_components`, `get_component` and `get_install_command`.

  ```sh
  claude mcp add --transport http beui-vue https://beui.stickerwu.net/mcp
  ```

- **Machine-readable indexes**: [llms.txt](https://beui.stickerwu.net/llms.txt), [llms-full.txt](https://beui.stickerwu.net/llms-full.txt) and the shadcn-vue registry [r/index.json](https://beui.stickerwu.net/r/index.json).

See the [AI agent guide](https://beui.stickerwu.net/en/docs/ai-agents).

## Releases and development

The npm badge above shows the current `beui-vue` release; the [changelog](./vue/packages/ui/CHANGELOG.md) lists what each version contains. The Vue components, demos and docs live in [`vue/`](./vue). The [development guide](./vue/README.en.md) covers local builds, Vite and Nuxt install tests, and screenshot comparisons.

## Credits and license

Maintained independently by [stickerwu](https://github.com/stickerwu). The original component and interaction designs come from [beUI](https://beui.dev/) ([starc007/ui-components](https://github.com/starc007/ui-components)) and its contributors. The Vue port follows the current upstream baseline, and every component page keeps a link to the upstream source and the original design credit. Released under the [MIT license](./LICENSE).
