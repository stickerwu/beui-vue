<script lang="ts">
/** The row shape every menu item shares (`MENU_ITEM_CLASS`). Menus add their own gap and states. */
export const MENU_ITEM_CLASS = 'be-menu-row'
</script>

<script setup lang="ts">
import { motion } from 'motion-v'
import { layoutSpring } from '../../core/motion'
import './menu-row.css'

/**
 * The highlight behind the active row. Render it only inside the active row;
 * rows of one panel share `layoutId`, so the highlight glides between them.
 * Port of `MenuItemHighlight`.
 */
withDefaults(defineProps<{
  /** Shared by every row of one panel, so the highlight glides between them. */
  layoutId: string
  /** "destructive" tints the highlight for dangerous actions. Default: "default" */
  tone?: 'default' | 'destructive'
  /** Reduced motion: the highlight jumps. */
  reduce: boolean
  /**
   * Jump instead of gliding: the highlight was moved by the keyboard, where a
   * spring only trails behind fast arrowing. Default: false
   */
  instant?: boolean
}>(), { tone: 'default', instant: false })
</script>

<template>
  <motion.span
    aria-hidden="true" :layout-id="layoutId" class="be-menu-highlight" :data-tone="tone"
    :transition="reduce || instant ? { duration: 0 } : layoutSpring"
  />
</template>
