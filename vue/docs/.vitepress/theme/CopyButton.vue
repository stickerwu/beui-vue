<script setup lang="ts">
import { ActionSwapCascadeIcon, ButtonBase } from 'beui-vue'
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { useLocale } from './i18n'

/**
 * Port of beui.dev's CopyButton (components/app/docs/copy-button.tsx): a secondary icon
 * Button pressed to 0.85 whose copy glyph rolls into a check for 1.5s after a copy. With a
 * `label` it is a small text button instead ("Copy all"), its visible text naming it.
 */
const props = withDefaults(defineProps<{
  /** The text, or a function that loads it (the source browser's files arrive on demand). A rejected load is a failed copy. */
  text: string | (() => Promise<string>)
  /** Visible text beside the icon, e.g. "Copy all". Without it the button is icon-only. */
  label?: string
  /** Accessible name of the icon-only button. */
  ariaLabel?: string
}>(), { label: undefined, ariaLabel: 'Copy code' })
const { t } = useLocale()
const copied = shallowRef(false)
const failed = shallowRef(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined
const iconLabel = computed(() => props.label ? undefined : t(copied.value ? 'Copied!' : failed.value ? 'Copy failed' : props.ariaLabel))
const visibleText = computed(() => props.label && t(copied.value ? 'Copied!' : failed.value ? 'Copy failed' : props.label))

async function copy() {
  clearTimeout(resetTimer)
  copied.value = false
  failed.value = false
  try {
    const text = props.text
    if (typeof text === 'string') await navigator.clipboard.writeText(text)
    // A ClipboardItem holding a promise keeps the click's user activation while the text
    // loads; Safari rejects writeText once an await has passed.
    else if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
      const loading = text()
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': loading.then(value => new Blob([value], { type: 'text/plain' })) })])
      // Some browsers resolve the write before reading the blob; a failed load still fails.
      await loading
    } else await navigator.clipboard.writeText(await text())
  } catch {
    // Clipboard blocked (permission denied or insecure context), or the text failed to load.
    failed.value = true
    resetTimer = setTimeout(() => { failed.value = false }, 1500)
    return
  }
  copied.value = true
  resetTimer = setTimeout(() => {
    copied.value = false
    failed.value = false
  }, 1500)
}

onBeforeUnmount(() => clearTimeout(resetTimer))
</script>

<template>
  <ButtonBase class="beui-copy-button" :class="{ 'beui-copy-button-labelled': label }" variant="secondary" :size="label ? 'sm' : 'icon'"
    :press-scale="label ? undefined : 0.85" :aria-label="iconLabel" :data-state="failed ? 'failed' : copied ? 'copied' : undefined" @click="copy">
    <ActionSwapCascadeIcon :value="copied ? 'check' : 'copy'" class="beui-copy-button-icon">
      <svg v-if="copied" class="beui-copy-button-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
      <svg v-else viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
    </ActionSwapCascadeIcon>
    <span v-if="label">{{ visibleText }}</span>
  </ButtonBase>
  <span class="beui-sr-only" role="status">{{ copied ? t('Copied!') : failed ? t('Copy failed') : '' }}</span>
</template>
