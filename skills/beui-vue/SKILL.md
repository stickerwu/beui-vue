---
name: beui-vue
description: Use when building animated Vue 3 or Nuxt interfaces with beui-vue, @beui-vue, the shadcn-vue registry or beui.stickerwu.net. Covers agent chat, promise toasts, liquid action menus, flight seat maps, swipe decks, docks, drawers, popovers, sliders, loaders, micro-interactions, wave transitions, voice notes, Web Audio sounds, animated QR codes and 404 pages.
---

# beui-vue

beui-vue is the Vue 3 port of beUI. Use it as copy-paste source through its MCP server or the `@beui-vue` shadcn-vue registry, or as the `beui-vue` package.

See the [Agent guide](https://beui.stickerwu.net/en/docs/ai-agents) for current connection instructions and endpoints.
The MCP server at `https://beui.stickerwu.net/mcp` needs no key.

## Workflow

1. Discover current components with the MCP's `list_components` or `search_components` when connected. Otherwise, fetch the live registry:

```bash
curl -fsS https://beui.stickerwu.net/r/index.json
```

2. Pick the install slug from `items[].name`. Open the exact variant's documentation using the registry item's `meta.page` or the MCP result's `page_url`, including any fragment. For example, `button-base` has its own page and `table-editable` links to the editable section of the Table page.
3. Inspect the item with MCP `get_component`, or read `https://beui.stickerwu.net/r/<slug>.json`. Its `docs` field names the file to import and the shared styles to load once.
4. The project needs a `components.json`; if there is none, run `npx shadcn-vue@latest init` first. Then install with the user's package runner:

```bash
npx shadcn-vue@latest add @beui-vue/<slug>
# or
pnpm dlx shadcn-vue@latest add @beui-vue/<slug>
# or
bunx --bun shadcn-vue@latest add @beui-vue/<slug>
```

The full URL works too: `npx shadcn-vue@latest add https://beui.stickerwu.net/r/<slug>.json`.

5. Load the shared styles once in the app entry, `import '@/components/beui/styles.css'`, then import the component from the file that was added, using the import in the item’s `docs`. Vue files use a default import, for example `import ButtonBase from '@/components/beui/ButtonBase.vue'`. TypeScript utilities and sound recipes use named imports, such as `import { tapSound } from '@/components/beui/sounds/tap'`.

Projects that prefer a dependency can install the `beui-vue` package instead (`npm install beui-vue`; see the [installation guide](https://beui.stickerwu.net/en/install)), import named components from `beui-vue`, and load `beui-vue/style.css` once.

The live registry is the source of truth. Use the table below only to resolve common lookalikes.

For global notifications, install `animated-toast-stack` and mount one `<Toaster />` near the app root. With the npm package, import `{ Toaster, toast }` from `beui-vue`. With copied source, import `Toaster` from `@/components/beui/Toaster.vue` and `{ toast }` from `@/components/beui/core/toast-store`. Call `toast.success('Saved')` or use `toast.promise` for async work.

## Picker

| User asks for | Install `@beui-vue/...` | Avoid |
| --- | --- | --- |
| Toast, snackbar, Sonner-style toast() or promise feedback | `animated-toast-stack` | `notification-stack` |
| Expanding notification inbox | `notification-stack` | `animated-toast-stack` |
| Mobile bottom sheet, Vaul-style panel | `bottom-sheet` | `drawer` |
| Side panel or app drawer | `drawer` | `bottom-sheet` |
| App chrome sidebar | `animated-sidebar` | `bounce-sidebar`, `ai-sidebar` |
| AI files, folders, bookmarks | `ai-sidebar` | `animated-sidebar` |
| Whole agent workspace | `chat-app` | hand-rolled chat shell |
| Streaming thread that follows tokens | `message-scroller`, `message` | custom scroll math |
| Just a chat bubble | `message-bubble` | custom bubble |
| Voice message recording controls (start, discard, send) | `voice-note` | `voice-orb` |
| Reactive voice visualization | `voice-orb` | `voice-note` |
| Prompt box or composer | `prompt-input` | textarea plus custom buttons |
| Context window or token usage | `context-meter` | progress bar plus custom popover |
| Agent reasoning, search, tool trace | `agent-activity` | plain log list |
| Task plan | `todo-list` | custom checklist |
| Code surface | `code-block` | pre/code from scratch |
| File diff | `file-diff` | custom diff renderer |
| Tool output | `tool-result` | raw terminal block |
| Tool permission card | `tool-approval` | alert dialog |
| Approval or HITL question | `approval-card` | custom form |
| Inline citations | `citations` | plain numbered links |
| Generated image canvas | `image-generation` | image card from scratch |
| Animated QR code | `qr-code` | static QR image |
| Liquid popover | `popover` | `popover-morph` |
| Corner morph popover | `popover-morph` | `popover` |
| Dropdown select | `select` | `select-morph`, `combobox` |
| Select that grows into panel | `select-morph` | `select` |
| Searchable select | `combobox` | `select` |
| Cmd+K palette | `command-palette` | `combobox` |
| Right-click or long-press menu | `context-menu` | `bloom-menu` |
| Button that blooms into a menu | `bloom-menu` | `context-menu` |
| Liquid floating action button, gooey speed dial with labeled actions | `liquid-action-menu` | `bloom-menu` |
| Press button | `button-base` | custom `motion.button` (motion-v) |
| Loading/success/error button | `button-stateful` | spinner button |
| Magnetic button | `button-magnetic` | custom pointer tracking |
| Hold to confirm | `hold-action-button` | `button-base` |
| Slide to confirm | `slide-action-button` | `swipeable-list` |
| Hover CTA with expanding arrow | `expanding-arrow-button` | `button-base` |
| Spinner, dots, bars loader | `loader` | `thinking-shimmer` |
| Agent thinking status | `thinking-shimmer` | `loader`, `text-shimmer` |
| Cycling reasoning phrases | `reasoning-text` | `text-cascade` |
| Timed agent progress glyph | `agent-progress` | `loader` |
| Shimmer headline text | `text-shimmer` | `thinking-shimmer` |
| Word or letter reveal | `text-reveal` | `text-cascade` |
| Chromatic cycling word | `chromatic-text-reveal` | `text-shimmer` |
| Slot-machine letters | `text-cascade` | `text-scramble` |
| Scramble resolving text | `text-scramble` | `text-cascade` |
| Rolling digits | `number-ticker` | `animated-number` |
| Count-up on view | `animated-number` | `number-ticker` |
| Tick-dot slider | `range-slider` | other `range-slider-*` |
| Inline label slider | `range-slider-inline` | `range-slider` |
| Liquid fill slider | `range-slider-fluid` | `range-slider` |
| Equalizer slider | `range-slider-wave` | `range-slider` |
| Tilting value bubble slider | `range-slider-bubble` | `range-slider` |
| Ruler slider | `range-slider-ruler` | `range-slider` |
| iOS wheel picker | `wheel-picker` | `select` |
| macOS dock | `dock` | `expandable-action-bar` |
| Icon actions with labels | `expandable-action-bar` | `dock` |
| Overflow action rail | `overflow-actions` | `expandable-action-bar` |
| Icon tabs with active label | `expandable-tabs` | `tabs` |
| Morphing tab content room | `morphing-tabs` | `tabs` |
| Pill or underline tabs | `tabs` | `expandable-tabs` |
| Hover gliding background | `shared-layout-bg` | `tabs` |
| Preview ticks or rail | `preview-rail` | `bounce-sidebar` |
| Dynamic Island | `dynamic-island` | `notification-stack` |
| Swipe row actions | `swipeable-list` | `slide-action-button` |
| Swipe cards left or right with undo | `swipe-deck` | `swipeable-list` |
| Aircraft cabin and passenger seat picker | `flight-seat-map` | generic grid |
| Pull to refresh | `pull-to-refresh` | custom touch math |
| Basic upload queue | `file-upload` | `attachment-upload` |
| Mixed file, audio, image attachments | `attachment-upload` | `file-upload` |
| OTP or PIN boxes | `otp-input` | `input` |
| Cooldown for resending a verification code | `resend-button` | `otp-input` |
| Password field with an eye toggle | `password-reveal` | `input` |
| Hold to applaud or clap repeatedly | `clap-button` | `like-button` |
| Check a task and strike out its text | `task-check` | `todo-list` |
| Pin or unpin an item | `pin-button` | `bookmark-button` |
| Scroll to the top with a progress ring | `back-to-top` | `scroll-progress` |
| Sign-up form | `signup-form` | manual form assembly |
| Like, save or upvote a post | `like-button`, `bookmark-button`, `upvote-button` | `button-base` |
| Pick an emoji reaction or rate with stars | `reaction-picker`, `star-rating` | `like-button` |
| Burst at the click target | `click-burst` | `confetti` |
| Throw confetti from an event handler | `confetti` | `click-burst` |
| Wave transition between two screens | `wave-reveal` | `text-reveal` |
| Single day or date range | `date-range-picker` | `wheel-picker` |
| Add a tap or success sound to an existing action | `tap-sound`, `success-sound` | `like-button` |
| All sound recipes and shared volume or mute | `sound-kit` | individual sound installs |
| Theme wipe | `theme-toggle` | class toggle only |
| Shader background | `shader-background` | custom canvas |
| Cylinder carousel | `cylinder-carousel` | `marquee` |
| Logo or text marquee | `marquee` | `cylinder-carousel` |
| Data table | `table` | HTML table from scratch |
| Activity heatmap, contribution graph | `heat-calendar` | custom grid |
| Monthly returns grid | `returns-calendar` | `heat-calendar` |
| Analyst price target chart, forecast fan | `price-target-fan` | custom svg chart |
| Editable table | `table-editable` | `table` |
| Async table | `table-async` | `table` |
| Tournament bracket | `knockout-bracket` | `knockout-wheel` |
| Radial tournament wheel | `knockout-wheel` | `knockout-bracket` |
| 404 page | `not-found-glitch` | custom 404 |
| Project folder card | `project-folder` | folder card from scratch |
| Token or chain swap | `swap` | custom swap form |
| Weekly availability editor | `availability-scheduler` | custom calendar grid |
| Wallet overview card | `wallet-card` | custom wallet card |
| Prediction market ticket | `prediction-market` | custom trade ticket |
| Feedback popup | `feedback-widget` | `animated-toast-stack` |
| Infinite masonry grid | `infinite-masonry` | CSS columns |
| Accordion | `bouncy-accordion` | custom accordion |
| 3D tilt card | `tilt-card` | custom glare math |
| Tooltip | `tooltip` | `popover` |
| Switch, checkbox, radio, input | `switch`, `checkbox`, `radio`, `input` | restyled native controls |

## Composition rules

- Prefer installed beui-vue source over custom one-off motion widgets.
- Use `<script setup lang="ts">` with the component's typed props, `v-model` and events as documented on its page.
- Pass `class` for layout and small styling changes, and theme with the `--beui-*` CSS variables. Do not fork internals unless the user asks.
- Keep the helpers the registry installs next to the component, such as `core/motion.ts` and `core/reduced-motion.ts`.
- If adding new motion around beui-vue components, use `motion-v`, the shared tokens (`pressSpring`, `layoutSpring`, `easeOut`, ...) and `useReducedMotion()` from `beui-vue`.
- Gate decorative hover effects like magnetic pull and tilt behind a `(hover: hover) and (pointer: fine)` media query.
- Animate `transform` and `opacity`; avoid layout-property animation.

## Micro-interactions, voice and sound

- Use `list_components` with `category: "micro-interactions"` for small controls and feedback effects. For individual sound recipes use `category: "sounds"`. `get_component` returns each item’s source, file targets and import example.
- `voice-note` emits `record-start`, `discard` and `send`. Connect your recorder to these events and pass its input `level` (0–1). The `send` event carries elapsed milliseconds.
- Since beui-vue 0.3.0, controls with a `sound` prop are silent by default. Add `sound` to opt in, for example `<ButtonBase sound>Save</ButtonBase>`. Use `<SoundProvider :enabled="!muted" :volume="0.5">` around your controls for shared mute and volume. Check the component's API table for support.
- For npm, import `{ tapSound, useSound }` from `beui-vue`. For a registry install of `tap-sound`, import `{ tapSound }` from `@/components/beui/sounds/tap` and `{ useSound }` from `@/components/beui/sounds/use-sound`. Call `const playTap = useSound(tapSound)` in setup and call `playTap()` from the user’s click handler. The `sound-kit` install also provides `SoundProvider` and all recipes in `@/components/beui/sounds/index`.

## Charts and casino

Chart components (`heat-calendar`, `returns-calendar`, `price-target-fan` and the other charts) live under `/charts` in the docs; casino games (`crash`, `mines`, `plinko`, `slide-game`) live under `/casino`. Their install slugs are in the registry like any other item.

Compose charts from their root and parts. `HeatCalendar` provides `HeatCalendarGrid`, `HeatCalendarLegend` and `HeatCalendarTooltip`; `ReturnsCalendar` provides `ReturnsCalendarGrid` and `ReturnsCalendarTooltip`. Put each calendar tooltip inside its grid. Sample data belongs in the consuming app, not the chart implementation.
