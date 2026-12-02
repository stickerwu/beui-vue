<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import CopyButton from './CopyButton.vue'
import { useLocale } from './i18n'

const { t } = useLocale()

const props = withDefaults(defineProps<{
  code: string
  lang?: string
  label?: string
  foldHeight?: number
  /**
   * `card`: the code inside a preview card (upstream PreviewCard's CodeBody), without
   * its own file header or copy button, folded behind a small "View code" pill.
   * `bare`: the code alone, never folded; the source browser scrolls it and owns the copy buttons.
   */
  variant?: 'default' | 'card' | 'bare'
}>(), {
  lang: 'vue',
  label: '',
  foldHeight: 320,
  variant: 'default',
})

type CodeToken = {
  text: string
  type: string
}

const tokenPattern = /(?<comment><!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(?<tag><\/?[\w.-]+)|(?<keyword>\b(?:as|async|await|break|case|catch|class|const|continue|default|defineEmits|defineExpose|defineModel|defineProps|defineSlots|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|interface|let|new|null|of|return|satisfies|setup|static|super|switch|this|throw|true|try|type|typeof|undefined|var|void|while|withDefaults|yield)\b)|(?<number>\b\d+(?:\.\d+)?\b)|(?<attribute>[\w:@.-]+(?=\s*=))/g
const languageLabels: Record<string, string> = {
  vue: 'VUE',
  typescript: 'TS',
  ts: 'TS',
  javascript: 'JS',
  js: 'JS',
  shell: 'Shell',
  sh: 'Shell',
  bash: 'Shell',
}
const languageLabel = computed(() => languageLabels[props.lang] || props.lang.toUpperCase())
const labelParts = computed(() => {
  const lastSlash = props.label.lastIndexOf('/')
  return {
    directory: props.label.slice(0, lastSlash + 1),
    filename: props.label.slice(lastSlash + 1),
  }
})
const tokens = computed<CodeToken[]>(() => {
  const result: CodeToken[] = []
  let position = 0
  for (const match of props.code.matchAll(tokenPattern)) {
    const matchPosition = match.index ?? 0
    if (matchPosition > position) {
      result.push({ text: props.code.slice(position, matchPosition), type: 'plain' })
    }
    const groups = match.groups || {}
    const type = Object.keys(groups).find(group => groups[group] !== undefined) || 'plain'
    result.push({ text: match[0], type })
    position = matchPosition + match[0].length
  }
  if (position < props.code.length) {
    result.push({ text: props.code.slice(position), type: 'plain' })
  }
  return result
})

const contentId = useId()
const codeContent = useTemplateRef<HTMLElement>('codeContent')
const expanded = shallowRef(false)
// Render the whole example until the browser can measure and operate the fold.
const canExpand = shallowRef(false)
let resizeObserver: ResizeObserver | undefined
let measureFrame = 0

function measureCode() {
  canExpand.value = props.variant !== 'bare' && (codeContent.value?.scrollHeight || 0) > props.foldHeight
}

watch([() => props.code, () => props.foldHeight], async () => {
  expanded.value = false
  await nextTick()
  measureCode()
})

onMounted(() => {
  measureCode()
  // Collapsing the code resizes the observed element, so measuring inside the
  // callback would trip WebKit's "ResizeObserver loop" error. Measure next frame.
  resizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(measureFrame)
    measureFrame = requestAnimationFrame(measureCode)
  })
  if (codeContent.value) resizeObserver.observe(codeContent.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  cancelAnimationFrame(measureFrame)
})
</script>

<template>
  <div class="beui-code-block" :style="{ '--code-fold-height': `${props.foldHeight}px` }"
    :class="{ 'beui-code-block-unlabelled': !props.label || props.variant !== 'default', 'beui-code-block-card': props.variant !== 'default' }">
    <template v-if="props.variant === 'default'">
      <div v-if="props.label" class="beui-code-header">
        <div class="beui-code-file">
          <span class="beui-code-language">{{ languageLabel }}</span>
          <svg class="beui-code-file-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v6h6" />
          </svg>
          <span class="beui-code-filename"><span>{{ labelParts.directory }}</span>{{ labelParts.filename }}</span>
        </div>
        <CopyButton :text="props.code" />
      </div>
      <div v-else class="beui-code-copy-floating"><CopyButton :text="props.code" /></div>
    </template>
    <div class="beui-code-surface">
      <div
        :id="contentId"
        class="beui-code-viewport"
        :class="{ 'is-collapsible': canExpand, 'is-expanded': expanded }"
        tabindex="0"
        :aria-label="`${props.label || languageLabel} ${t('Code').toLowerCase()}`"
        role="region"
      >
        <pre ref="codeContent" class="beui-code-pre"><code :class="`language-${props.lang}`"><span v-for="(token, index) in tokens" :key="index" :class="`beui-code-token-${token.type}`">{{ token.text }}</span></code></pre>
      </div>
      <div v-if="canExpand && props.variant === 'card'" class="beui-code-fold" :class="{ 'is-folded': !expanded }">
        <button
          class="beui-code-view"
          type="button"
          :aria-controls="contentId"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ t(expanded ? 'Hide code' : 'View code') }}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>
      <div v-else-if="canExpand" :class="{ 'beui-code-expand-shade': !expanded }">
        <button
          :class="expanded ? 'beui-code-collapse' : 'beui-code-expand'"
          type="button"
          :aria-controls="contentId"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ t(expanded ? 'Collapse code' : 'Expand code') }}
          <svg v-if="expanded" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>
        </button>
      </div>
    </div>
  </div>
</template>
