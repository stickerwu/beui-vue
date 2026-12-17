# beui-vue

## 0.4.0 - 2026-12-17

Follows beUI upstream bffc0da7.

- Add Liquid Action Menu, Flight Seat Map and Swipe Deck.
- Add six micro-interactions including Clap Button, Password Reveal, Task Check, Resend Button, Pin Button and Back To Top.
- Add the Sonner-style `toast()` API, `Toaster` and promise toasts while keeping the controlled Animated Toast Stack API.
- Keep focus inside a dropdown when its active row disappears and let the topmost dialog handle Tab.
- Preserve the scroll position when selecting an option with a pointer in Select.
- Match the Animated Sidebar highlight to the active item's corner radius.
- Preserve Number Ticker spacing, round multiline tooltips and message markers, and keep checkmarks and expanding content steady.
- Send the correct side from Prediction Market Card and show trending tokens first in the unfiltered Swap picker.

### Upgrading Animated Toast Stack from 0.3.2

- Set `close-button` on `AnimatedToastStack` to show a keyboard-accessible dismiss button, especially for persistent notifications.
- Actions now dismiss the toast by default. Call `event.preventDefault()` in `onClick(toast, event)` to keep it open.
- When you manage the list yourself and handle `@dismiss`, the stack expires toasts after 4 seconds by default. Set `:duration="0"` to manage expiry yourself. The `useAnimatedToastStack` hook retains its own timer.
- The hook applies `limit` to `initialToasts` and new notifications. A limit below one keeps the newest notification.

## 0.3.2 - 2026-12-03

Follows beUI upstream ac73ea1b.

- Add QR Code: a rounded-dot canvas QR that builds itself in swarm, ripple, scan or smoke, plays the build backwards on hide, turns around mid-run, and fades in with reduced motion.
- Context Meter: match the upstream pill and panel geometry, segment bar compositing, icons and two-line count, and return focus to the trigger after Escape.
- Animated Toast Stack: clamp long titles to two lines and play a sound per status, including the result when a loading toast settles.
- Tabs, Bouncy Accordion and Date Range Picker: show a visible keyboard focus mark.

## 0.3.1 - 2026-12-02

- Add Context Meter for tracking token usage, inspecting the context breakdown, and requesting compaction.
- Give the Date Range Picker trigger a pill shape.
- Keep overlays open when a Tooltip surface above them receives a press, and let overlay focus traps handle Tab on Tooltip anchors.
- Close Tooltip when its anchor becomes inert.
- Use a font size of at least 16px for the Combobox input on touch devices to prevent iOS focus zoom.
- Keep the Mute Toggle icon's paths out of the Tab order, so the button is a single Tab stop.

## 0.3.0 - 2026-11-30

- Enable optional interface sounds with `sound` on Button and its variants, Switch, Tabs, Dropdown Menu, Combobox, Select, Select Morph, Animated Toast Stack, and all six Range Slider variants.
- Enable `sound` on Add to Cart, Bookmark Button, Copy Button, Delete Button, Download Button, Follow Button, Like Button, Lock Toggle, Mute Toggle, Notification Bell, Poll Vote, Reaction Picker, Refresh Button, Send Button, Share Button, Star Rating, and Upvote Button. These sounds default to off and respect `SoundProvider` mute and volume settings.

## 0.2.0 - 2026-11-30

Follows beUI v2 (upstream d269e400).

- `--beui-primary` is near-black (`#171717`) in light mode and near-white (`#f5f5f5`) in dark mode, as on beui.dev; it was blue (`#0285f7`). Filled emphasis (primary buttons, active pills, slider fills) follows it. Set `--beui-primary` and `--beui-primary-foreground` to keep the old colour.
- Monospace and sans text in the components reads `--font-mono` and `--font-sans` instead of the Geist variables, and Prediction Market Card titles read `--font-display`. beui.dev uses JetBrains Mono, Inter and Plus Jakarta Sans for these.
- Treemap and Sankey Chart default palettes replace violet with green (`#4d7c0f`), as upstream.

### New components and sounds

- Explore 22 micro-interactions, including Like Button, Delete Button and Click Burst, in the new Micro Interactions gallery.
- Use Wave Reveal for an animated screen transition and Voice Note for a mic button with recording, discard and send controls. The app supplies the recorder.
- Preview 48 synthesized interface sounds on the Sounds board. Install individual sounds or the complete Sound Kit, with `useSound` and `SoundProvider` for playback, mute and volume.

### Overlays and menus

- Overlays stack: only the innermost one answers Escape and an outside press, a focus trap leaves focus in a menu opened on top of it, and page scroll unlocks after the last overlay closes, whatever the order.
- Morphing Modal and Command Palette cap their backdrop blur at 10px.
- Dropdown Menu: 16px panel corners, rounded rows, a softer shadow, checks at the end of the row, instant open and close from the keyboard, and a highlight that jumps between rows.
- Context Menu mounts only while open, folds back to the point it opened from, and uses the v2 panel with 11px labels. Typed letters reset between sessions, and a row that turns disabled drops the highlight instead of keeping it for when it re-enables.
- Select Morph's closing panel no longer takes clicks or focus. Table Menu drops its invisible backdrop.

### Toasts

- Toasts live in one island that morphs between a dot, a pill and a card, counts the toasts behind it (+N), opens into the full list on hover, focus or tap, and swipes away.
- New `@pause` and `@resume` events, and `pause` and `resume` on the hook. Countdowns also pause while the island is open, whether or not the app listens for `@pause`, and while the tab is hidden.
- A hidden live region announces each toast, the island is a labelled Notifications region, and Tab and Escape work inside it. Closing a toast from the keyboard keeps focus in the island; closing it with the pointer lets the island close when the pointer leaves.
- Toasts sit at z-index 200, above dialogs.

### Agents

- Approval Card and Todo List edges glide as their content resizes.
- Approval Card slides between questions in the direction you move, morphs its status, shows tooltips on icon buttons and a pill custom field, and no longer skips a question when auto-advance and an answer land together.
- Code Block, Streaming Response, Tool Result and File Diff crossfade their icons, use round icon actions with tooltips, and show "copied" only after the clipboard accepts the text. Code Block highlights lines with a 2px edge.
- File Diff shows a five-block diffstat, 2px change edges, a fade-in while streaming and a floating copy button. Tool Result drops the duplicate status in its footer.
- Tool Approval morphs its icon, rolls its badge and uses pill buttons. Its live region exposes only the current status while the old badge animates out. Agent Activity morphs its markers, uses a brain icon for reasoning and tints links.
- Reasoning Text plays a single shimmer sweep. Image Generation has 16px corners and a crossfading icon. Disclosures play their exit before they collapse.
- Copy actions clear an earlier confirmation when a copy fails, and only the toggle actions (the rating buttons) report `aria-pressed`.

### Charts, games and controls

- Chart palettes drop violet; chart tooltips and badges are pills; chart labels are 11px. Returns Calendar shows month values only at 26.5rem or wider.
- Bump Chart, Heat Calendar, Returns Calendar and Price Target Fan stop reporting a selection that did not change.
- Wheel Picker is a spinbutton with `aria-valuenow` and `aria-valuetext`; with reduced motion its buttons report `aria-pressed`. With no options it renders disabled and reports no value.
- Crash, Slide and Mines use pill controls; the 2–10× tier is green and the jackpot rose. Range sliders fill with primary, and the inline slider readout is 14px medium.
- Alert and Collapsible have 16px corners and a round close button. Card titles are 16px medium. Scroll Progress and Chromatic Text Reveal use the new palette.

### Selects

- Select and Morph Select open and close at once from the keyboard and spring open under the pointer. A changed value rolls out and in, the row highlight glides with the pointer while the keyboard jumps between rows, and Morph Select folds its panel back into the trigger without a bounce. Reduced motion keeps only the crossfade.
- Combobox and Multi-select uncover their panel from the field edge and fold it toward the side the list actually occupies. Multi-select chips are round and its group label is 11px.

### Buttons, blocks and layout

- Buttons no longer grow on hover and press to 97% instead of 93%; the ripple is twice as fast and icon buttons are round.
- Metallic Button plays one quick shine on hover and resets at once when the pointer leaves. Expanding Arrow Button uses primary and a pill shape; Hold Action Button is a pill.
- Tabs (segment), Dock, File Tree, Wallet Card, OTP Input, Prediction Market, File Upload and Swipeable List use pill corners and the 500 weight and 11px type scale. Pagination, the upload progress bar and the Prediction Market underline use primary.
- Knockout Bracket arrows and File Upload's retry and remove buttons show a tooltip; Knockout Wheel and Prediction Market Card tooltips are pills.
- Before After Slider keeps its curved cut aligned inside scaled containers. Expandable Action Bar, OTP Input and Input use the shared motion tokens. Demos drop violet.

## 0.1.0 - 2026-11-25

First stable release. `npm install beui-vue` now installs it (the `latest` tag); the components are the same as in 0.1.0-alpha.1.

## 0.1.0-alpha.1 - 2026-11-24

First release on npm (`npm install beui-vue@next`).

- Editable Table keeps its row handles on their row after the table scrolls.
- Upload Queue rows slide into place when a row is removed.
- Press feedback is back on components that used `while-tap` (Checkbox, Radio Group, Color Selector, Date Range Picker, Animated Sidebar, Wallet Card, Prediction Market Card, Feedback Widget, Not Found, the calendar heatmaps).
- Prompt Input: the model menu unfolds from its trigger and the actions popover reveals from its corner, as on beui.dev.
- PopoverMorph moves focus into the panel when it is opened with the keyboard.

## 0.1.0-alpha.0

Preview with Vue implementations of all 160 public beUI web items, distributed through GitHub Releases.
