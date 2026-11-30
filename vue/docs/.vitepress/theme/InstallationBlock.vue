<script setup lang="ts">
import { Tabs } from 'beui-vue'
import { version } from '../../../packages/ui/package.json'
import { computed, shallowRef } from 'vue'
import CodeBlock from './CodeBlock.vue'
import CopyButton from './CopyButton.vue'
import { useLocale } from './i18n'

const { t, href } = useLocale()

const props = defineProps<{
  importName?: string
  importCode?: string
  /** Registry install slug. Adds the shadcn-vue CLI tab, which comes first. */
  installSlug?: string
  /** Only the registry ships this item until the next npm release. */
  registryOnly?: boolean
  /** The component's file under the library's `src`, as copied by the CLI (for example `layout/Bookshelf.vue`). */
  sourcePath?: string
}>()

/** The npm package and the tarball of its current release, for manual installs. */
const packageSpec = 'beui-vue'
const archiveName = `beui-vue-${version}.tgz`
const packageUrl = `https://registry.npmjs.org/beui-vue/-/${archiveName}`
/** `@beui-vue` is in the shadcn-vue registry directory, so the CLI resolves it with no setup. */
const registryNamespace = '@beui-vue'
/** Where the CLI puts the library, as an import path (the `@` alias points at `src`). */
const copiedRoot = '@/components/beui'
const methods = computed(() => [
  ...(props.installSlug ? [{ value: 'cli', label: t('CLI') }] : []),
  ...(props.registryOnly ? [] : [{ value: 'package', label: t('Package') }, { value: 'manual', label: t('Manual') }]),
])
const packageManagers = [
  { value: 'bun', label: 'bun' },
  { value: 'npm', label: 'npm' },
  { value: 'pnpm', label: 'pnpm' },
  { value: 'yarn', label: 'yarn' },
]
/** How each package manager runs a package without installing it. */
const cliRunners: Record<string, string> = { bun: 'bunx --bun', npm: 'npx', pnpm: 'pnpm dlx', yarn: 'yarn dlx' }
const method = shallowRef(props.installSlug ? 'cli' : 'package')
const packageManager = shallowRef('bun')
/** The three parts of the command shown (and copied) for an install method. */
function commandFor(value: string) {
  if (value === 'cli') {
    return {
      runner: cliRunners[packageManager.value],
      action: 'shadcn-vue@latest add',
      target: `${registryNamespace}/${props.installSlug}`,
    }
  }
  return {
    runner: packageManager.value,
    action: packageManager.value === 'npm' ? 'install' : 'add',
    target: value === 'manual' ? `./${archiveName}` : packageSpec,
  }
}
const installCommand = computed(() => {
  const { runner, action, target } = commandFor(method.value)
  return `${runner} ${action} ${target}`
})
const usage = computed(() => {
  if (props.importCode) return props.importCode
  if (method.value === 'cli') {
    return [
      props.importName && props.sourcePath ? `import ${props.sourcePath.endsWith('.ts') ? `{ ${props.importName} }` : props.importName} from '${copiedRoot}/${props.sourcePath.replace(/\.ts$/, '')}'` : '',
      `import '${copiedRoot}/styles.css'`,
    ].filter(Boolean).join('\n')
  }
  return [
    props.importName ? `import { ${props.importName} } from 'beui-vue'` : '',
    "import 'beui-vue/style.css'",
  ].filter(Boolean).join('\n')
})
const usageDescription = computed(() => method.value === 'cli'
  ? t('Import the shared styles once in your application.')
  : t('Import the compiled styles once in your application.'))
</script>

<template>
  <div class="beui-installation">
    <Tabs
      v-model="method"
      class="beui-install-methods"
      :items="methods"
      :labels="{ list: t('Installation method') }"
    >
      <template #trigger="{ item }">{{ item.label }}</template>
      <template #panel="{ item }">
        <div class="beui-install-panel">
          <p v-if="item.value === 'cli'" class="beui-install-note">
            {{ t('Run it in a project set up with shadcn-vue. The source is copied to components/beui and its dependencies are added to your package.json.') }}
            <a :href="href('/install#shadcn-vue')">{{ t('Read the shadcn-vue guide') }}</a>
          </p>
          <p v-else-if="item.value === 'manual'" class="beui-install-note">
            <a :href="packageUrl">{{ t('Download the release archive') }}</a>
            {{ t('to your project root, then install the local file.') }}
          </p>
          <div class="beui-install-command-card">
            <div class="beui-install-command-header">
              <Tabs
                v-model="packageManager"
                class="beui-install-managers"
                :items="packageManagers"
                variant="segment"
                :labels="{ list: t('Package manager') }"
              >
                <template #trigger="{ item: manager }">{{ manager.label }}</template>
              </Tabs>
              <CopyButton :text="installCommand" label="Copy install command" />
            </div>
            <div class="beui-install-command-viewport" tabindex="0" role="region" :aria-label="t('Install command')">
              <pre class="beui-install-command"><code><span class="beui-install-prompt" aria-hidden="true">$ </span><span class="beui-install-runner">{{ commandFor(item.value).runner }}</span> <span class="beui-install-action">{{ commandFor(item.value).action }}</span> <span class="beui-install-target">{{ commandFor(item.value).target }}</span></code></pre>
            </div>
          </div>
        </div>
      </template>
    </Tabs>
    <div class="beui-install-import">
      <p class="beui-install-description">{{ usageDescription }}</p>
      <CodeBlock :code="usage" lang="ts" label="Usage" />
    </div>
  </div>
</template>
