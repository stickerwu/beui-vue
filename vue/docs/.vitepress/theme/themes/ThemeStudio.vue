<script setup lang="ts">
import { ButtonBase, LikeButton, Switch } from 'beui-vue'
import CopyButton from '../CopyButton.vue'
import ThemeOverlayPreview from './ThemeOverlayPreview.vue'
import { replaceThemeUrl } from './share-url'
import { computed, onBeforeUnmount, onMounted, shallowRef, watchEffect } from 'vue'
import CodeBlock from '../CodeBlock.vue'
import { useLocale } from '../i18n'
import { COLOR_SWATCH, DEFAULT_THEME, parseTheme, THEME_BASES, THEME_COLORS, themeCss, type ThemeChoice } from './palette'

const { isZh } = useLocale()
const names = { graphite: '石墨', blue: '蓝', sky: '天蓝', teal: '青', green: '绿', amber: '琥珀', orange: '橙', red: '红', rose: '玫红', neutral: '中性灰', warm: '暖灰', cool: '冷灰' }
const label = (key: keyof typeof names) => isZh.value ? names[key] : key[0].toUpperCase() + key.slice(1)
const choice = shallowRef<ThemeChoice>(DEFAULT_THEME)
const enabled = shallowRef(true)
const liked = shallowRef(false)
const css = computed(() => themeCss(choice.value))
const shareLink = shallowRef('')
let style: HTMLStyleElement | undefined
function readLink() {
  choice.value = parseTheme(new URLSearchParams(location.search))
  shareLink.value = location.href
}
onMounted(() => {
  readLink()
  const sheet = document.createElement('style')
  sheet.dataset.beuiThemePreview = ''
  style = sheet
  document.head.append(sheet)
  watchEffect(() => { sheet.textContent = themeCss(choice.value, true) })
  for (const event of ['popstate', 'hashchange']) window.addEventListener(event, readLink)
})
onBeforeUnmount(() => {
  style?.remove()
  for (const event of ['popstate', 'hashchange']) window.removeEventListener(event, readLink)
})
function select(next: ThemeChoice) {
  choice.value = next
  const url = new URL(location.href)
  for (const key of ['base', 'color'] as const) {
    if (next[key] === DEFAULT_THEME[key]) url.searchParams.delete(key)
    else url.searchParams.set(key, next[key])
  }
  replaceThemeUrl(url)
  shareLink.value = url.href
}
</script>

<template>
  <div class="studio">
    <p class="eyebrow">{{ isZh ? '设计工具' : 'Design tools' }}</p>
    <h1>{{ isZh ? '主题工作室' : 'Theme studio' }}</h1>
    <p class="intro">{{ isZh ? '选择主色和底灰，在真实组件上试用。复制地址可分享当前配色，复制 CSS 可用于自己的项目。' : 'Choose a primary color and a base gray, then try them on real components. Share this page’s URL or copy the CSS into your project.' }}</p>
    <div class="board">
      <div class="settings">
        <fieldset><legend>{{ isZh ? '主色' : 'Primary color' }}</legend>
          <div class="options"><label v-for="color in THEME_COLORS" :key="color" class="option color">
            <input type="radio" name="theme-color" :value="color" :checked="color === choice.color" @change="select({ ...choice, color })" />
            <span class="swatch" :style="{ background: COLOR_SWATCH[color] }" aria-hidden="true" /><span>{{ label(color) }}</span>
          </label></div>
        </fieldset>
        <fieldset><legend>{{ isZh ? '底灰' : 'Base gray' }}</legend>
          <div class="options"><label v-for="base in THEME_BASES" :key="base" class="option">
            <input type="radio" name="theme-base" :value="base" :checked="base === choice.base" @change="select({ ...choice, base })" />{{ label(base) }}
          </label></div>
        </fieldset>
        <div class="actions">
          <span class="share">{{ isZh ? '分享配色' : 'Share palette' }} <CopyButton :text="shareLink" :label="isZh ? '复制配色链接' : 'Copy palette link'" :disabled="!shareLink" /></span>
          <ButtonBase variant="outline" :disabled="choice.color === DEFAULT_THEME.color && choice.base === DEFAULT_THEME.base" @click="select(DEFAULT_THEME)">{{ isZh ? '恢复默认配色' : 'Reset colors' }}</ButtonBase>
        </div>
      </div>
      <section class="sample" :aria-label="isZh ? '组件预览' : 'Component preview'">
        <p class="eyebrow">{{ isZh ? '组件预览' : 'Live preview' }}</p>
        <h2>{{ label(choice.color) }} · {{ label(choice.base) }}</h2>
        <p>{{ isZh ? '用键盘或指针试试这些控件。页头的外观设置可切换明暗模式。' : 'Try the controls with a keyboard or pointer. Use the appearance setting in the header to switch between light and dark.' }}</p>
        <Switch v-model:checked="enabled" :label="isZh ? '接收通知' : 'Notifications'" />
        <div class="actions"><LikeButton :count="8" v-model:liked="liked" :labels="{ like: isZh ? '喜欢' : 'Like' }" /><ButtonBase :disabled="!enabled" @click="enabled = false">{{ isZh ? '暂停通知' : 'Pause notifications' }}</ButtonBase></div>
        <ThemeOverlayPreview />
      </section>
    </div>
    <h2>{{ isZh ? '在项目中使用' : 'Use in your app' }}</h2>
    <p>{{ isZh ? '将下面的规则放在 beui-vue/style.css 之后。包含浅色和深色两套主题值。' : 'Place these rules after beui-vue/style.css. The export includes both light and dark tokens.' }}</p>
    <CodeBlock :code="css" lang="css" label="theme.css" />
  </div>
</template>

<style scoped>
.studio { margin: 0 auto; max-width: 64rem; color: var(--foreground); }
.studio .eyebrow { color: var(--muted-foreground); font: 500 .75rem/1.5 var(--font-mono); }
.studio .intro { max-width: 56ch; }
.board { display: grid; gap: 1rem; margin: 2rem 0; }
.settings, .sample { min-width: 0; padding: clamp(1rem, 3vw, 1.75rem); border: 1px solid var(--border); border-radius: 1.5rem; }
.settings { display: grid; justify-items: start; gap: 1.25rem; }
.sample { background: var(--card); display: grid; align-content: center; justify-items: start; gap: .875rem; }
.studio .sample :is(h2,p) { margin: 0; }
fieldset { min-width: 0; border: 0; padding: 0; margin: 0; }
legend { font-weight: 500; margin-bottom: .625rem; }
.share { display: inline-flex; align-items: center; gap: .375rem; font-size: .8125rem; }
.options, .actions { display: flex; gap: .375rem; flex-wrap: wrap; align-items: center; }
.option { position: relative; display: inline-flex; align-items: center; gap: .375rem; cursor: pointer; padding: .375rem .625rem; border: 1px solid var(--border); border-radius: 999px; font-size: .8125rem; }
.option input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.option:has(:checked) { border-color: var(--foreground); }
.option:has(:focus-visible) { outline: 2px solid var(--foreground); outline-offset: 2px; }
.swatch { width: .875rem; height: .875rem; border-radius: 50%; border: 1px solid var(--border); }
@media (min-width: 46rem) { .board { grid-template-columns: minmax(15rem, .85fr) minmax(0, 1fr); } }
</style>
