import { expect, test, type Page } from '@playwright/test'

import { openDemo } from './open-demo'

test('button forwards keyboard activation and keeps disabled controls inert', async ({ page }) => {
  await openDemo(page, 'button-base')
  const buttons = page.locator('.beui-demo button')
  await expect(buttons).toHaveCount(10)
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveAccessibleName('Delete')
  const continueButton = page.getByRole('button', { name: 'Continue', exact: true })
  await continueButton.focus()
  await expect(continueButton).toBeFocused()
  // The alert page wires ButtonBase's click event to real state: "Show alert" is disabled while the
  // alert is open, and activating it from the keyboard once it is enabled reopens the alert.
  await openDemo(page, 'alert')
  const show = page.getByRole('button', { name: 'Show alert', exact: true })
  const alert = page.getByText('A little heads up', { exact: true })
  await expect(alert).toBeVisible()
  await expect(show).toBeDisabled()
  await show.click({ force: true })
  await expect(show).toBeDisabled()
  await page.getByRole('button', { name: 'Dismiss alert' }).press('Enter')
  await expect(alert).toHaveCount(0)
  await expect(show).toBeEnabled()
  await expect(show).toBeFocused()
  await show.press('Enter')
  await expect(page.getByText('A little heads up', { exact: true })).toBeVisible()
  await expect(show).toBeDisabled()
})

/** One captioned block of the tabs demo (caption text, then a Tabs root). */
function tabSection(page: Page, caption: string) {
  return page.locator('.beui-demo .section').filter({ has: page.getByText(caption, { exact: true }) })
}

test('tabs move focus, wrap, and expose only the selected panel', async ({ page }) => {
  await openDemo(page, 'tabs')
  // The demo captions each tab list with a "Pill" label; the lists themselves carry no accessible name (as upstream).
  const list = tabSection(page, 'Pill').getByRole('tablist')
  const overview = list.getByRole('tab', { name: 'Overview' })
  const activity = list.getByRole('tab', { name: 'Activity' })
  await overview.focus()
  await overview.press('ArrowRight')
  await expect(activity).toBeFocused()
  await expect(activity).toHaveAttribute('aria-selected', 'true')
  await expect(overview).toHaveAttribute('tabindex', '-1')
  await expect(page.getByRole('tabpanel', { name: 'Activity' })).toHaveText('Recent events.')
  await activity.press('End')
  await list.getByRole('tab', { name: 'Settings' }).press('ArrowRight')
  await expect(overview).toBeFocused()
  await expect(page.getByRole('tabpanel', { name: 'Overview' })).toBeVisible()
})

test('overflow control reveals hidden tabs without changing selection', async ({ page }) => {
  await openDemo(page, 'tabs')
  const section = tabSection(page, 'Overflow')
  const list = section.getByRole('tablist')
  await section.getByRole('button', { name: 'Scroll tabs right' }).click()
  await expect(section.getByRole('button', { name: 'Scroll tabs left' })).toBeEnabled()
  await expect(list.getByRole('tab', { selected: true })).toHaveAccessibleName('Overview')
})

test('comparison supports keyboard, accessible value text, pointer and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDemo(page, 'before-after-slider')
  const slider = page.getByRole('slider', { name: 'Before and after comparison' })
  await expect(slider).toHaveAttribute('aria-valuetext', '50% before')
  await slider.press('Home')
  await slider.press('Shift+ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', '10% before')
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', '100% before')
  const frame = page.getByTestId('comparison-frame')
  await frame.scrollIntoViewIfNeeded()
  const box = await frame.boundingBox()
  if (!box) throw new Error('Expected a visible comparison frame')
  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(slider).toHaveAttribute('aria-valuetext', '75% before')
})

/** The toast island: one labelled region that shows the newest toast and opens into the full list. */
function toastIsland(page: Page) {
  return page.getByRole('region', { name: 'Notifications' })
}

test('toast island changes in place, opens on hover and dismisses rows independently', async ({ page }) => {
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Title only', exact: true }).click()
  await expect(island.getByText('Saved')).toBeVisible()
  await page.getByRole('button', { name: 'Promise', exact: true }).click()
  await expect(island.getByText('Publishing component')).toBeVisible()
  // Closed, the island shows only the newest toast and counts the one behind it.
  await expect(island.getByRole('listitem')).toHaveCount(1)
  await expect(island).toContainText('1 more')
  await expect(island.getByText('Publish complete')).toBeVisible()
  // One island shows one toast at a time, so a hidden live region announces each.
  await expect(page.locator('[aria-live="polite"]')).toContainText('Publish complete. Toast updated in-place from loading to success.')
  await island.hover()
  await expect(island.getByRole('listitem')).toHaveCount(2)
  await island.getByRole('listitem').filter({ hasText: 'Saved' }).getByRole('button', { name: 'Dismiss toast' }).click()
  await expect(island.getByText('Saved')).toHaveCount(0)
  // Leaving closes the list and lets the held countdown run out.
  await page.mouse.move(0, 0)
  await expect(island).toHaveCount(0, { timeout: 8000 })
})

test('toast island holds countdowns while focused and works from the keyboard', async ({ page }) => {
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Success', exact: true }).click()
  await page.getByRole('button', { name: 'Error', exact: true }).click()
  await expect(island.getByText('Snapshot failed')).toBeVisible()
  // Focus opens the list and holds both 3.6s countdowns.
  await island.focus()
  await expect(island.getByRole('listitem')).toHaveCount(2)
  await page.keyboard.press('Tab')
  await expect(island.getByRole('button', { name: 'Dismiss toast' }).first()).toBeFocused()
  await page.waitForTimeout(4200)
  await expect(island.getByRole('listitem')).toHaveCount(2)
  // Closing a row from the keyboard leaves focus on the island, which stays open.
  await page.keyboard.press('Enter')
  await expect(island.getByRole('listitem')).toHaveCount(1)
  await expect(island).toBeFocused()
  // Escape closes it and the countdown resumes.
  await page.keyboard.press('Escape')
  await expect(island).not.toBeFocused()
  await expect(island).toHaveCount(0, { timeout: 6000 })
})

test('toast titles clamp to two lines in the pill and the open card', async ({ page }) => {
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Title only', exact: true }).click()
  const pillTitle = island.locator('.be-toast-pill-title .be-swap-clamp')
  await expect(pillTitle).toHaveCount(1)
  const title = 'shipping-destination-country-region-postal-code-'.repeat(6)
  // Replace only the text: this checks the clamp and wrap rules on the block
  // that holds it, which the demo's short titles cannot exercise.
  const pill = await pillTitle.evaluate((element, text) => {
    element.textContent = text
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return {
      clamp: style.webkitLineClamp,
      wrap: style.overflowWrap,
      lines: Math.round(box.height / Number.parseFloat(style.lineHeight)),
      pillHeight: (element.closest('.be-toast-pill') as HTMLElement).getBoundingClientRect().height,
    }
  }, title)
  expect(pill.clamp).toBe('2')
  expect(pill.wrap).toBe('break-word')
  expect(pill.lines).toBe(2)
  expect(pill.pillHeight).toBeGreaterThan(40)

  await island.hover()
  const cardTitle = island.locator('.be-toast-title')
  await expect(cardTitle).toBeVisible()
  const card = await cardTitle.evaluate((element, text) => {
    element.textContent = text
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return {
      clamp: style.webkitLineClamp,
      whiteSpace: style.whiteSpace,
      wrap: style.overflowWrap,
      lines: Math.round(box.height / Number.parseFloat(style.lineHeight)),
      headAlign: getComputedStyle(element.closest('.be-toast-head') as HTMLElement).alignItems,
    }
  }, title)
  expect(card.clamp).toBe('2')
  expect(card.whiteSpace).toBe('normal')
  expect(card.wrap).toBe('break-word')
  expect(card.lines).toBe(2)
  // Chromium reports flex-start as flow-start in a row flex container.
  expect(['flex-start', 'flow-start', 'start']).toContain(card.headAlign)
})

test('toast rows swipe away, with reduced motion too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Title only', exact: true }).click()
  await page.getByRole('button', { name: 'Promise', exact: true }).click()
  await expect(island.getByText('Publishing component')).toBeVisible()
  await island.hover()
  const row = island.getByRole('listitem').filter({ hasText: 'Saved' })
  await expect(island.getByRole('listitem')).toHaveCount(2)
  const box = await row.boundingBox()
  if (!box) throw new Error('Expected a visible toast row')
  await page.mouse.move(box.x + 40, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 160, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(island.getByText('Saved')).toHaveCount(0)
  await expect(island.getByRole('listitem')).toHaveCount(1)
})
