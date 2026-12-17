/**
 * `SwipeDeck` messages, types and the pure pieces of its motion model. Kept out of
 * the `.vue` files because a `<script setup>` cannot export constants, and so the
 * release rule and the stack pose can be checked without mounting anything.
 */

/** English defaults. Override per instance with `labels`. */
export const swipeDeckMessages = {
  label: 'Card deck',
  card: 'Card {index} of {count}',
  left: 'Pass',
  right: 'Like',
  undo: 'Undo',
  swipedLeft: 'Passed on {label}',
  swipedRight: 'Liked {label}',
  restored: 'Brought back {label}',
  empty: 'No more cards',
}

export type SwipeDeckMessages = typeof swipeDeckMessages

export type SwipeDirection = 'left' | 'right'

export interface SwipeDeckItem {
  /** Unique key for the card, also used in `value`. */
  id: string
  /** Accessible name for the card, used in announcements such as "Liked {label}". */
  label: string
}

export interface SwipeDeckDecision {
  /** The `id` of the swiped card. */
  id: string
  /** Which way the card was swiped. */
  direction: SwipeDirection
}

/** How a swiped card leaves: its direction and the pointer speed (px/s) at release. */
export interface SwipeDeckExit {
  direction: SwipeDirection
  vx: number
  vy: number
}

// Each card behind the top one sits this much smaller and lower, so its bottom
// edge peeks out under the card in front.
export const DEPTH_SCALE = 0.05
export const DEPTH_OFFSET = 12
// A flick counts as a swipe once it is this fast (px/s) and has moved this far
// (px), so a fast drag across a short distance still throws the card.
export const FLICK_VELOCITY = 600
export const FLICK_DISTANCE = 30

export const poseScale = (depth: number) => 1 - depth * DEPTH_SCALE
export const poseY = (depth: number) => depth * DEPTH_OFFSET

/**
 * Which way a released drag throws the card, or null when it should spring back.
 * `dx` is the drag distance in px, `vx` the horizontal release speed in px/s.
 */
export function swipeDirection(dx: number, vx: number, threshold: number): SwipeDirection | null {
  if (dx > threshold || (vx > FLICK_VELOCITY && dx > FLICK_DISTANCE)) return 'right'
  if (dx < -threshold || (vx < -FLICK_VELOCITY && dx < -FLICK_DISTANCE)) return 'left'
  return null
}
