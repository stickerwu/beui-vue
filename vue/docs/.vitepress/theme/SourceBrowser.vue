<script setup lang="ts">
import { FileTree, type FileTreeNode } from 'beui-vue'
import { computed, onMounted, shallowRef, watch } from 'vue'
import CodeBlock from './CodeBlock.vue'
import CopyButton from './CopyButton.vue'
import { useLocale } from './i18n'
import { loadSourceFile, loadSourceItem, type SourceItem } from './source-files'

/**
 * The Code tab (upstream components/app/docs/source/source-browser.tsx): everything an
 * install slug ships, one file at a time, with a tree of the files beside the open one.
 * The page itself carries only the component's own file (`initialCode`), so the tab works
 * without JavaScript and before anything loads; the list of files and every other file are
 * static JSON written by scripts/registry.mjs and fetched when the tab opens.
 */
const props = defineProps<{
  /** Install slug, the name of the registry item. */
  slug: string
  /** The component's own file, already in the page. */
  initialCode: string
  /** File name for that file's code region. */
  initialLabel: string
}>()

const FOLDER = 'dir:'
const { t } = useLocale()
const item = shallowRef<SourceItem>()
const selected = shallowRef('')
const code = shallowRef('')
const status = shallowRef<'ready' | 'loading' | 'error'>('ready')

const browse = computed(() => (item.value?.files.length ?? 0) > 1)
const file = computed(() => item.value?.files.find(ref => ref.hash === selected.value) ?? item.value?.files[0])
const dir = computed(() => file.value?.path.split('/').slice(0, -1).join('/') ?? '')
const name = computed(() => file.value?.path.split('/').pop() ?? props.initialLabel)
const lang = computed(() => {
  const extension = name.value.split('.').pop() ?? 'vue'
  return ['ts', 'js', 'css', 'json'].includes(extension) ? extension : 'vue'
})

interface Folder { name: string; path: string; folders: Map<string, Folder>; files: { name: string; hash: string }[] }

/** Folders first, then files, each alphabetical, as upstream's buildTree. */
const tree = computed<FileTreeNode[]>(() => {
  const root: Folder = { name: '', path: '', folders: new Map(), files: [] }
  for (const ref of item.value?.files ?? []) {
    const parts = ref.path.split('/')
    let node = root
    for (const part of parts.slice(0, -1)) {
      const path = node.path ? `${node.path}/${part}` : part
      let next = node.folders.get(part)
      if (!next) node.folders.set(part, next = { name: part, path, folders: new Map(), files: [] })
      node = next
    }
    node.files.push({ name: parts.at(-1) ?? ref.path, hash: ref.hash })
  }
  const toNodes = (folder: Folder): FileTreeNode[] => [
    ...[...folder.folders.values()].sort((a, b) => a.name.localeCompare(b.name))
      .map(child => ({ id: `${FOLDER}${child.path}`, name: child.name, children: toNodes(child) })),
    ...[...folder.files].sort((a, b) => a.name.localeCompare(b.name)).map(entry => ({ id: entry.hash, name: entry.name })),
  ]
  return toNodes(root)
})

/** Every folder above the first file, so the tree opens on it. */
const defaultExpanded = computed(() => {
  const first = item.value?.files.find(ref => ref.hash === item.value?.selected)
  const parts = first?.path.split('/').slice(0, -1) ?? []
  return parts.map((_, index) => `${FOLDER}${parts.slice(0, index + 1).join('/')}`)
})

function select(value: string) {
  if (!value.startsWith(FOLDER)) selected.value = value
}

let request = 0
watch(selected, async (hash) => {
  if (!hash) return
  const current = ++request
  // The component's own file is already in the page (the registry copies it verbatim):
  // show it without a request, so the tab never flashes Loading or fails on it.
  if (hash === item.value?.selected) {
    code.value = props.initialCode
    status.value = 'ready'
    return
  }
  // Drop the previous file at once, so the header's new name never sits over old code.
  code.value = ''
  status.value = 'loading'
  const loaded = await loadSourceFile(hash).catch(() => undefined)
  if (current !== request) return
  if (loaded) {
    code.value = loaded.code
    status.value = 'ready'
  } else status.value = 'error'
})

/** One file's code; the in-page file needs no request. Rejects when the file cannot load. */
async function fileText(hash: string) {
  if (hash === item.value?.selected) return props.initialCode
  const loaded = await loadSourceFile(hash)
  if (!loaded) throw Error(`Source file ${hash} did not load`)
  return loaded.code
}

/** All files as one text, each under a comment with its path (upstream allFilesText). */
async function allFilesText() {
  const files = item.value?.files ?? []
  const loaded = await Promise.all(files.map(ref => fileText(ref.hash)))
  return loaded.map((code, index) => `// ${files[index].path}\n${code}`).join('\n\n')
}

/** The open file. A failed load rejects, so the copy button fails instead of copying nothing. */
async function currentFileText() {
  return status.value === 'ready' && code.value ? code.value : fileText(selected.value)
}

onMounted(async () => {
  const loaded = await loadSourceItem(props.slug).catch(() => undefined)
  if (!loaded || loaded.files.length < 2) return
  item.value = loaded
  selected.value = loaded.selected
})
</script>

<template>
  <div v-if="browse && file" class="beui-source-browser-container">
    <div class="beui-source-browser">
      <div class="beui-source-tree">
        <FileTree :items="tree" :model-value="selected" :default-expanded-ids="defaultExpanded" :indent="12"
          :aria-label="t('Files')" :class-names="{ label: 'beui-source-tree-label' }" @update:model-value="select" />
      </div>
      <div class="beui-source-file">
        <div class="beui-source-file-head">
          <!-- The folder path gives way first, so the file name always shows. -->
          <p class="beui-source-path"><span v-if="dir" class="beui-source-dir">{{ dir }}/</span><span class="beui-source-name">{{ name }}</span></p>
          <span class="beui-source-lines">{{ t('{count} lines').replace('{count}', String(file.lines)) }}</span>
          <CopyButton :text="allFilesText" label="Copy all" />
          <CopyButton :text="currentFileText" />
        </div>
        <div class="beui-source-code" :aria-busy="status === 'loading' || undefined">
          <p v-if="status === 'error'" class="beui-source-status" role="alert">{{ t('This file could not be loaded.') }}</p>
          <p v-else-if="status === 'loading'" class="beui-source-status" role="status">{{ t('Loading…') }}</p>
          <CodeBlock v-else :code="code" :lang="lang" :label="name" variant="bare" />
        </div>
      </div>
    </div>
  </div>
  <div v-else class="beui-source-single">
    <div class="beui-preview-code-copy"><CopyButton :text="initialCode" /></div>
    <CodeBlock :code="initialCode" :lang="initialLabel.endsWith('.ts') ? 'ts' : 'vue'" :label="initialLabel" variant="card" :fold-height="148" />
  </div>
</template>
