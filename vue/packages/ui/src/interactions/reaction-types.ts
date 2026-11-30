import type { Component } from 'vue'

export type Reaction = {
  /** Unique key, used as the picker's value. */
  id: string
  /** Name shown above the reaction on hover and used as its accessible name. */
  label: string
  /** Icon or emoji in the tray, which flies to the trigger once picked. A string is drawn as text at 20px; a component is rendered as an element sized by the component itself. */
  icon?: string | Component
  /** Colour of the icon in the tray and in flight, any CSS colour such as "oklch(64.5% 0.246 16.439)". */
  color?: string
  /** Colour that tints the button once this reaction is picked: its border at 30% and its fill at 10%. Without it the button keeps its neutral look. */
  tint?: string
  /** Text and icon colour of the button once this reaction is picked. Default: the `tint` colour. */
  tintText?: string
}
