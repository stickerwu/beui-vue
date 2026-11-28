# beui-vue

## Unreleased

Follows beUI v2 (upstream d269e400).

- `--beui-primary` is near-black (`#171717`) in light mode and near-white (`#f5f5f5`) in dark mode, as on beui.dev; it was blue (`#0285f7`). Filled emphasis (primary buttons, active pills, slider fills) follows it. Set `--beui-primary` and `--beui-primary-foreground` to keep the old colour.
- Monospace and sans text in the components reads `--font-mono` and `--font-sans` instead of the Geist variables, and Prediction Market Card titles read `--font-display`. beui.dev uses JetBrains Mono, Inter and Plus Jakarta Sans for these.
- Treemap and Sankey Chart default palettes replace violet with green (`#4d7c0f`), as upstream.

## 0.1.0

First stable release. `npm install beui-vue` now installs it (the `latest` tag); the components are the same as in 0.1.0-alpha.1.

## 0.1.0-alpha.1

First release on npm (`npm install beui-vue@next`).

- Editable Table keeps its row handles on their row after the table scrolls.
- Upload Queue rows slide into place when a row is removed.
- Press feedback is back on components that used `while-tap` (Checkbox, Radio Group, Color Selector, Date Range Picker, Animated Sidebar, Wallet Card, Prediction Market Card, Feedback Widget, Not Found, the calendar heatmaps).
- Prompt Input: the model menu unfolds from its trigger and the actions popover reveals from its corner, as on beui.dev.
- PopoverMorph moves focus into the panel when it is opened with the keyboard.

## 0.1.0-alpha.0

Preview with Vue implementations of all 160 public beUI web items, distributed through GitHub Releases.
