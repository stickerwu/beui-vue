<script lang="ts">
export const addToCartMessages = {
  add: 'Add to cart',
  increase: 'Add one',
  decrease: 'Remove one',
  remove: 'Remove from cart',
  quantity: '{count} in cart',
}
export type AddToCartMessages = typeof addToCartMessages
</script>

<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed, nextTick, shallowRef, watch } from 'vue'
import { formatMessage } from '../blocks/messages'
import { easeOut, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { dropSound } from '../sounds/drop'
import { tickSound } from '../sounds/tick'
import { deleteSound } from '../sounds/delete'
import { useSound } from '../sounds/use-sound'
import DigitSwap from '../numeric/DigitSwap.vue'
import CountIcon from './CountIcon.vue'
import { elementOf, useControlled } from './count-shared'

/**
 * An add to cart button that morphs into a quantity stepper: the pill resizes, the label folds away,
 * and minus and plus open out from the centre around a rolling count. Removing the last item folds it
 * back.
 */
const props = withDefaults(defineProps<{
  /** Play a drop on add, a tick on a quantity change and a delete sound on removal. Default: false. */
  sound?: boolean
  /** Items in the cart, for controlled use. 0 shows the add button. */
  quantity?: number
  /** The initial quantity when uncontrolled. Default: 0 */
  defaultQuantity?: number
  /** Most items one cart line can hold. Default: 99 */
  max?: number
  /** Blocks adding and stepping, and dims the button. Default: false */
  disabled?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<AddToCartMessages>
  /**
   * Resize the pill to fit each face (default). Turn it off and give it a width, for example
   * `style="width: 100%"`, to keep one size in both states.
   */
  morphWidth?: boolean
}>(), { quantity: undefined, defaultQuantity: 0, max: 99, disabled: false, morphWidth: true })
const emit = defineEmits<{
  /** Called with the new quantity when an item is added or removed. */
  'update:quantity': [quantity: number]
}>()

const t = computed(() => ({ ...addToCartMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playAdd = useSound(dropSound, soundOptions)
const playStep = useSound(tickSound, soundOptions)
const playRemove = useSound(deleteSound, soundOptions)
const { value: quantity, set } = useControlled(() => props.quantity, props.defaultQuantity)
const direction = shallowRef<'up' | 'down'>('up')
const inCart = computed(() => quantity.value > 0)

const EXIT = { duration: 0.14, ease: easeOut } as const
// Faces fade in fast so the swap never shows an empty pill.
const FADE_IN = { duration: 0.12, ease: easeOut } as const
// The controls start this far toward the centre, so the stepper unfolds out of the spot the label
// left, and folds back into it.
const SPREAD = 10

// Focus follows the face the user's own press swapped in.
let moveFocus = false
let addButton: HTMLElement | null = null
let increaseButton: HTMLElement | null = null
watch(inCart, async () => {
  if (!moveFocus) return
  moveFocus = false
  await nextTick()
  ;(inCart.value ? increaseButton : addButton)?.focus()
}, { flush: 'post' })

// A leaving face's ref is cleared as it unmounts; only the one that arrives is kept.
function setStepper(node: unknown) { if (node) face = elementOf(node) }
function setIncrease(node: unknown) { if (node) increaseButton = elementOf(node) }
function setAdd(node: unknown) {
  if (!node) return
  addButton = elementOf(node)
  face = addButton
}

function change(next: number) {
  const clamped = Math.max(0, Math.min(props.max, next))
  if (clamped === quantity.value) return
  if (clamped > 0 !== inCart.value) moveFocus = true
  if (quantity.value === 0) playAdd()
  else if (clamped === 0) playRemove()
  else playStep({ pitch: clamped > quantity.value ? 1.1 : 0.9 })
  direction.value = clamped > quantity.value ? 'up' : 'down'
  set(clamped)
  emit('update:quantity', clamped)
}

// The pill springs to the measured width of the face on show. Measured and animated directly rather
// than through layout projection, which can misplace children inside columns or transformed parents.
let face: HTMLElement | null = null
const width = shallowRef<number>()
function measure() {
  if (!props.morphWidth) return
  const next = face?.offsetWidth
  if (next && next !== width.value) width.value = next
}
// Measured when the face or its content changes, not on mount: the first face keeps its natural width
// until the pill first changes, so a web font that is still loading cannot leave a stale width behind.
watch([inCart, quantity, () => t.value.add, () => props.morphWidth], measure, { flush: 'post' })

const blur = computed(() => reduce.value ? 'blur(0px)' : 'blur(3px)')
function side(offset: number) {
  const x = reduce.value ? 0 : offset
  return {
    initial: { opacity: 0, x, filter: blur.value },
    animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, x, filter: blur.value, transition: EXIT },
    transition: { ...swapSpring, opacity: FADE_IN },
  }
}
const faceIn = computed(() => ({ opacity: 0, scale: reduce.value ? 1 : 0.92, filter: blur.value }))
const faceOut = computed(() => ({ ...faceIn.value, transition: EXIT }))
const iconIn = computed(() => ({ opacity: 0, y: reduce.value ? 0 : 6, filter: blur.value }))
const iconOut = computed(() => ({ opacity: 0, y: reduce.value ? 0 : -6, filter: blur.value, transition: EXIT }))
const countMotion = computed(() => ({
  initial: { opacity: 0, filter: blur.value },
  animate: { opacity: 1, filter: 'blur(0px)' },
  exit: { opacity: 0, filter: blur.value, transition: EXIT },
  transition: swapSpring,
}))
</script>

<template>
  <motion.div
    class="be-cart" :class="{ 'is-disabled': disabled }" :initial="false" :animate="morphWidth && width ? { width } : undefined"
    :transition="reduce ? { duration: 0 } : swapSpring"
  >
    <!-- The face on show stays in flow and sets the target width; the one leaving pops out of flow and fades over it. -->
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.div v-if="inCart" key="stepper" :ref="setStepper" class="be-cart-stepper">
        <motion.button
          type="button" class="be-cart-step" :disabled="disabled" :aria-label="quantity === 1 ? t.remove : t.decrease"
          v-bind="side(SPREAD)" @click="change(quantity - 1)"
        >
          <span aria-hidden="true" class="be-cart-icon">
            <AnimatePresence :initial="false">
              <motion.span :key="quantity === 1 ? 'trash' : 'minus'" class="be-cart-icon-face" :initial="iconIn" :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }" :exit="iconOut" :transition="swapSpring">
                <CountIcon :name="quantity === 1 ? 'Trash2' : 'Minus'" :size="16" />
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.button>
        <motion.span aria-live="polite" class="be-cart-count" v-bind="countMotion">
          <span class="be-cart-sr">{{ formatMessage(t.quantity, { count: quantity }) }}</span>
          <span aria-hidden="true"><DigitSwap :value="quantity" :direction="direction" /></span>
        </motion.span>
        <motion.button
          :ref="setIncrease" type="button" class="be-cart-step"
          :disabled="disabled || quantity >= max" :aria-label="t.increase" v-bind="side(-SPREAD)" @click="change(quantity + 1)"
        >
          <CountIcon name="Plus" :size="16" />
        </motion.button>
      </motion.div>
      <motion.button
        v-else key="add" :ref="setAdd" type="button" class="be-cart-add"
        :disabled="disabled" :initial="faceIn" :animate="{ opacity: 1, scale: 1, filter: 'blur(0px)' }" :exit="faceOut"
        :transition="{ ...swapSpring, opacity: FADE_IN }" @click="change(1)"
      >
        <CountIcon name="ShoppingBag" :size="16" />
        {{ t.add }}
      </motion.button>
    </AnimatePresence>
  </motion.div>
</template>

<style scoped>
.be-cart {
  position: relative; display: inline-flex; box-sizing: border-box; height: 2.5rem; align-items: center; justify-content: center;
  overflow: hidden; border-radius: 9999px; background: var(--beui-primary); color: var(--beui-primary-foreground);
  font-size: 0.875rem; line-height: 1.25rem; font-weight: 500;
}
.be-cart.is-disabled { opacity: 0.5; }
.be-cart-stepper { display: flex; flex-shrink: 0; align-items: center; gap: 0.25rem; padding: 0 0.25rem; }
.be-cart-step, .be-cart-add {
  box-sizing: border-box; border: 0; background: transparent; color: inherit; font: inherit; cursor: default; outline: none;
}
.be-cart-step {
  display: inline-flex; width: 2rem; height: 2rem; flex-shrink: 0; align-items: center; justify-content: center; padding: 0;
  border-radius: 9999px; transition: color 0.15s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .be-cart-step:hover { background: color-mix(in oklab, var(--beui-primary-foreground) 15%, transparent); }
}
.be-cart-step:focus-visible, .be-cart-add:focus-visible { box-shadow: inset 0 0 0 2px color-mix(in oklab, var(--beui-primary-foreground) 60%, transparent); }
.be-cart-step:disabled { pointer-events: none; opacity: 0.5; }
.be-cart-add {
  display: inline-flex; height: 2.5rem; flex-shrink: 0; align-items: center; justify-content: center; gap: 0.5rem;
  padding: 0 1.25rem; border-radius: 9999px; white-space: nowrap;
}
.be-cart-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; align-items: center; justify-content: center; }
.be-cart-icon-face { position: absolute; inset: 0; display: inline-flex; align-items: center; justify-content: center; }
.be-cart-count { min-width: 2rem; text-align: center; font-variant-numeric: tabular-nums; }
.be-cart-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
