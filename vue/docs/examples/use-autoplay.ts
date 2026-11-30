import { inject, onBeforeUnmount, onMounted, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { useReducedMotion } from 'beui-vue'

/**
 * Lets a gallery decide when previews play (upstream AutoplayContext): under it a
 * preview plays only while the gallery's `playing` is true.
 */
export const autoplayKey: InjectionKey<Ref<boolean>> = Symbol('autoplay')

/**
 * Plays a preview, as upstream's useAutoplay (components/previews/micro-interactions/autoplay.ts):
 * calls `tick` every `interval` ms while the stage is half on screen and the tab is visible.
 * Under a gallery it plays only while the gallery says so, and steps once at once so a play
 * press answers immediately; on its own it pauses while hovered or focused. Off with reduced
 * motion. Bind `ref="stage"` on the wrapping element and `v-on="on"`.
 */
export function useAutoplay(tick: () => void, interval: number) {
  const stage = shallowRef<HTMLElement | null>(null)
  const inView = shallowRef(false)
  const paused = shallowRef(false)
  const control = inject(autoplayKey, null)
  const reduce = useReducedMotion()
  let observer: IntersectionObserver | undefined
  onMounted(() => {
    if (!stage.value || typeof IntersectionObserver === 'undefined') {
      inView.value = true
      return
    }
    observer = new IntersectionObserver(([entry]) => { inView.value = Boolean(entry?.isIntersecting) }, { threshold: 0.5 })
    observer.observe(stage.value)
  })
  onBeforeUnmount(() => observer?.disconnect())
  watch(() => [inView.value, control ? control.value : !paused.value, reduce.value] as const, ([visible, running, reduced], _, onCleanup) => {
    if (!visible || !running || reduced) return
    if (control) tick()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') tick()
    }, interval)
    onCleanup(() => window.clearInterval(id))
  })
  return {
    stage,
    on: {
      pointerenter: () => { paused.value = true },
      pointerleave: () => { paused.value = false },
      focusin: () => { paused.value = true },
      focusout: () => { paused.value = false },
    },
  }
}
