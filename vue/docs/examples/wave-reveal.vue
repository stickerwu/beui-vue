<script setup lang="ts">
import { Tabs, TabsList, TabsTrigger, WaveReveal, pressSpring, useReducedMotion, type WaveRevealType } from 'beui-vue'
import { motion } from 'motion-v'
import { shallowRef } from 'vue'

const TYPES: { value: WaveRevealType, label: string }[] = [
  { value: 'vertical', label: 'Vertical' },
  { value: 'center', label: 'Center' },
  { value: 'horizontal', label: 'Horizontal' },
]
const type = shallowRef<WaveRevealType>('vertical')
const upgraded = shallowRef(false)
const reduce = useReducedMotion()

// Both screens share one layout, so each part changes in place as the wave
// passes over it: the crown turns into the check, the rows into the receipt.
const upgradeRows: [string, string][] = [['Projects', 'Unlimited'], ['Billing', 'Monthly'], ['Card', 'Visa ·· 4242']]
const doneRows: [string, string][] = [['Projects', 'Unlimited'], ['Started', 'Today'], ['Next bill', 'Dec 25']]
</script>

<template>
  <div class="wave-demo">
    <WaveReveal :type="type" :revealed="upgraded" class="card">
      <div class="screen">
        <div class="head">
          <span class="badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" /><path d="M5 21h14" /></svg>
          </span>
          <div class="titles">
            <p class="eyebrow">Upgrade to</p>
            <p class="plan">Pro plan</p>
          </div>
          <p class="price"><span class="amount">$12</span><span class="per">/ month</span></p>
        </div>
        <dl class="rows">
          <div v-for="[label, value] in upgradeRows" :key="label" class="row"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
        </dl>
        <motion.button type="button" class="action primary" :while-press="reduce ? undefined : { scale: 0.97 }" :transition="pressSpring" @click="upgraded = true">Upgrade</motion.button>
      </div>

      <template #revealedContent>
        <div class="screen">
          <div class="head">
            <span class="badge done">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
            </span>
            <div class="titles">
              <p class="eyebrow">You're now on</p>
              <p class="plan">Pro plan</p>
            </div>
            <p class="price"><span class="amount">$12</span><span class="per">/ month</span></p>
          </div>
          <dl class="rows">
            <div v-for="[label, value] in doneRows" :key="label" class="row"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
          </dl>
          <motion.button type="button" class="action" :while-press="reduce ? undefined : { scale: 0.97 }" :transition="pressSpring" @click="upgraded = false">Done</motion.button>
        </div>
      </template>
    </WaveReveal>

    <Tabs v-model="type" variant="pill">
      <TabsList aria-label="Wave type" wrapper-class-name="types">
        <TabsTrigger v-for="item in TYPES" :key="item.value" :value="item.value" class="type">{{ item.label }}</TabsTrigger>
      </TabsList>
    </Tabs>
  </div>
</template>

<style scoped>
.wave-demo { display: flex; width: 100%; flex-direction: column; align-items: center; gap: 1.25rem; }
.card { width: 100%; max-width: 19rem; box-sizing: border-box; border: 1px solid var(--beui-border); border-radius: 1rem; }
.screen { display: flex; flex-direction: column; gap: 1.25rem; padding: 1.25rem; }
.head { display: flex; flex-direction: column; align-items: center; gap: .75rem; padding-top: .5rem; text-align: center; }
.badge { display: grid; width: 3rem; height: 3rem; place-items: center; border-radius: 9999px; background: color-mix(in oklab, var(--beui-foreground) 10%, transparent); color: var(--beui-foreground); }
.badge.done { background: oklch(69.6% 0.17 162.48); color: #fff; }
.titles { display: flex; flex-direction: column; gap: .25rem; }
.titles p, .price { margin: 0; }
.eyebrow { font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground); }
.plan { font-size: 1rem; line-height: 1.5rem; font-weight: 500; }
.price { display: flex; align-items: baseline; gap: .25rem; }
.amount { font-size: 1.875rem; line-height: 2.25rem; font-weight: 600; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
.per { font-size: .875rem; line-height: 1.25rem; color: var(--beui-muted-foreground); }
.rows { margin: 0; border: 1px solid var(--beui-border); border-radius: .75rem; font-size: .875rem; line-height: 1.25rem; }
.row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .625rem .75rem; }
.row + .row { border-top: 1px solid var(--beui-border); }
.row dt { color: var(--beui-muted-foreground); }
.row dd { margin: 0; font-weight: 500; font-variant-numeric: tabular-nums; }
.action { height: 2.5rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-foreground); font: inherit; font-size: .875rem; line-height: 1.25rem; font-weight: 500; outline: none; cursor: pointer; transition: background-color .15s cubic-bezier(.4, 0, .2, 1), color .15s cubic-bezier(.4, 0, .2, 1); }
.action:hover { background: color-mix(in oklab, var(--beui-foreground) 5%, transparent); }
.action.primary { border: 0; background: var(--beui-primary); color: var(--beui-primary-foreground); }
.action.primary:hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); }
.action:focus-visible { box-shadow: 0 0 0 2px var(--beui-card), 0 0 0 4px var(--beui-ring); }
.wave-demo :deep(.types) { width: auto; }
.wave-demo :deep(.type) { font-size: .75rem; line-height: 1rem; }
</style>
