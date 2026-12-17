<script setup lang="ts">
import { computed, mergeProps, shallowRef, watch } from 'vue'
import AnimatedToastStack from './AnimatedToastStack.vue'
import type { AnimatedToastStackProps } from './core/toast-props'
import { toastStore } from './core/toast-store'
import type { AnimatedToast, ToastPosition, ToastStatus } from './core/toasts'

// Renders the toasts from `toast()`. Put one near the root of your app; a toast
// with its own `position` gets its own stack at that edge. Every other prop of
// `AnimatedToastStack` (`sound`, `richColors`, `closeButton`, `duration`,
// `offset`, `classNames`, `labels` ...) passes straight through.
defineOptions({ inheritAttrs: false })

type ToasterProps = Omit<AnimatedToastStackProps, 'toasts' | 'onDismiss' | 'position' | 'placement' | 'fixed' | 'maxVisible' | 'hotkey'> & {
  /** Maximum number of visible notifications. Default: 3 */
  maxVisible?: number
  /** Name for this toaster; toasts with a matching `toasterId` show here. Default: none, for toasts without one */
  id?: string
  /** Screen corner or edge of the main stack. Default: "bottom-center" */
  position?: ToastPosition
  /** Keys that move focus to the main stack and open it. Empty turns it off. Default: ["altKey", "KeyT"] */
  hotkey?: string[]
}
const props = withDefaults(defineProps<ToasterProps>(), {
  portal: undefined,
  maxVisible: 3,
  position: 'bottom-center',
  hotkey: () => ['altKey', 'KeyT'],
})

const stackProps = computed(() => {
  const { id, position, hotkey, ...forwarded } = props
  return forwarded
})

defineSlots<{
  toast?(props: { toast: AnimatedToast }): unknown
  renderToast?(props: { toast: AnimatedToast }): unknown
  icon?(props: { toast: AnimatedToast; status: ToastStatus }): unknown
}>()

const mine = computed(() => toastStore.toasts.value.filter(toast => toast.toasterId === props.id))

// Every edge that has shown a toast keeps its stack mounted, so the last toast
// there still plays its exit.
const edges = shallowRef<ToastPosition[]>([props.position])
watch(
  () => [props.position, ...mine.value.map(toast => toast.position ?? props.position)],
  (wanted) => {
    const missing = [...new Set(wanted)].filter(edge => !edges.value.includes(edge))
    if (missing.length > 0) edges.value = [...edges.value, ...missing]
  },
  { immediate: true, flush: 'sync' },
)

const on = (edge: ToastPosition) => mine.value.filter(toast => (toast.position ?? props.position) === edge)
const dismiss = (id: string) => toastStore.dismiss(id)
</script>

<template>
  <AnimatedToastStack
    v-for="edge in edges"
    :key="edge"
    v-bind="mergeProps($attrs, stackProps)"
    :hotkey="edge === position ? hotkey : []"
    :position="edge"
    placement="fixed"
    :toasts="on(edge)"
    :on-dismiss="dismiss">
    <template v-if="$slots.toast" #toast="slotProps"><slot name="toast" v-bind="slotProps" /></template>
    <template v-if="$slots.renderToast" #renderToast="slotProps"><slot name="renderToast" v-bind="slotProps" /></template>
    <template v-if="$slots.icon" #icon="slotProps"><slot name="icon" v-bind="slotProps" /></template>
  </AnimatedToastStack>
</template>
