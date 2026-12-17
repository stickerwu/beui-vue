import './theme.css'
// Stylesheets for whole groups live here, not in the group barrels: the package
// marks .ts files side-effect free, so a bare CSS import in a barrel is dropped
// from the library build and its rules never reach dist/style.css.
import './agents/agents.css'
import './blocks/blocks.css'
export * from './primitives'
export * from './charts'
export * from './effects'
export * from './agents'
export * from './controls'
export * from './actions'
export * from './numeric'
export * from './ranges'
export * from './games'
export * from './layout'
export * from './tables'
export * from './blocks'
export * from './interactions'
export * from './sounds'

export { default as ButtonBase } from './ButtonBase.vue'
export { default as Button } from './ButtonBase.vue'
export { default as ButtonLink } from './ButtonLink.vue'
export { default as Tabs } from './Tabs.vue'
export { default as TabsList } from './tabs/TabsList.vue'
export { default as TabsTrigger } from './tabs/TabsTrigger.vue'
export { default as TabsContent } from './tabs/TabsContent.vue'
export { default as BeforeAfterSlider } from './BeforeAfterSlider.vue'
export { default as QrCode } from './QrCode.vue'
export { qrCodeMessages, type QrCodeMessages, type QrCodeOrigin, type QrCodeVariant } from './QrCode.vue'
export { default as AnimatedToastStack } from './AnimatedToastStack.vue'
export { default as Toaster } from './Toaster.vue'
export { toast } from './core/toast-store'
export { animatedToastStackMessages, holdToast, toastFocusChanged, useAnimatedToastStack } from './core/toasts'
export type {
  AnimatedToast, AnimatedToastAction, AnimatedToastStackMessages, ToastCallOptions, ToastClassNames,
  ToastContent, ToastInput, ToastOffset, ToastOptions, ToastPosition, ToastPromiseOptions, ToastStatus,
  ToastSwipeDirection, UseAnimatedToastStackOptions,
} from './core/toasts'
export type { AnimatedToastStackProps } from './core/toast-props'
/** Hydration-safe prefers-reduced-motion (SSR renders full motion; the client follows after hydrating). */
export { useReducedMotion } from './core/reduced-motion'
/** Motion tokens shared by every component (mirrors upstream lib/ease.ts). */
export { easeOut, easeInOut, layoutSpring, pressSpring, swapSpring, panelSpring, mouseSpring } from './core/motion'
export { default as LineChart } from './LineChart.vue'
export { default as ShaderBackground } from './ShaderBackground.vue'
export { default as LineChartPlot } from './graphics/LineChartPlot.vue'
export { default as LineChartTooltip } from './graphics/LineChartTooltip.vue'
export { default as LineChartLegend } from './graphics/LineChartLegend.vue'
export { lineChartMessages } from './graphics/chart-model'
export type { LineChartSeries, LineChartProps, LineChartCurve, LineChartMessages } from './graphics/chart-model'
export { SHADER_BACKGROUND_VARIANTS } from './graphics/shader-types'
export type { ShaderBackgroundVariant, ShaderBackgroundProps, ShaderParameters } from './graphics/shader-types'
