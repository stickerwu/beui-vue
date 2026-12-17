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
  return page.getByRole('region', { name: 'Notifications', exact: true })
}

test('toast island changes in place, opens on hover and dismisses rows independently', async ({ page }) => {
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Title only', exact: true }).click()
  await expect(island.getByText('Saved')).toBeVisible()
  await page.getByRole('button', { name: 'Promise', exact: true }).click()
  await expect(island.getByText('Publishing component')).toBeVisible()
  // Closed, the stack shows only the newest toast while the back layers signal more behind it.
  await expect(island.getByRole('listitem')).toHaveCount(1)
  await expect(island.locator('.be-toast-back')).toHaveCount(1)
  await expect(island.getByText('Publish complete')).toBeVisible()
  // The controlled stack's live region announces each toast and status update.
  const announcements = page.locator('.be-toasts').filter({ has: island }).locator('[aria-live="polite"]')
  await expect(announcements).toContainText('Publish complete. Toast updated in-place from loading to success.')
  await island.locator('.be-toast-card').hover()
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

test('toast pills truncate long titles and cards clamp long descriptions', async ({ page }) => {
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Title only', exact: true }).click()
  const pillTitle = island.locator('.be-toast-pill .be-toast-title .be-swap-clamp')
  await expect(pillTitle).toHaveCount(1)
  const title = 'shipping-destination-country-region-postal-code-'.repeat(6)
  // Replace only the text to exercise truncation beyond the demo's short titles.
  const pill = await pillTitle.evaluate((element, text) => {
    element.textContent = text
    const style = getComputedStyle(element)
    return {
      whiteSpace: style.whiteSpace,
      textOverflow: style.textOverflow,
      clipped: element.scrollWidth > element.clientWidth,
      lines: element.clientHeight / Number.parseFloat(style.lineHeight),
    }
  }, title)
  expect(pill.whiteSpace).toBe('nowrap')
  expect(pill.textOverflow).toBe('ellipsis')
  expect(pill.clipped).toBe(true)
  expect(pill.lines).toBe(1)
  await expect(island.locator('.be-toast-pill')).toHaveCSS('height', '36px')

  await page.getByRole('button', { name: 'Success', exact: true }).click()
  await island.locator('.be-toast-card').hover()
  const cardTitle = island.locator('.be-toast-card .be-toast-title .be-swap-clamp')
  await expect(cardTitle).toHaveCSS('text-overflow', 'ellipsis')
  await expect(cardTitle).toHaveCSS('white-space', 'nowrap')
  await expect(island.locator('.be-toast-card')).toHaveCSS('align-items', /^(flex-start|flow-start|start)$/)
  const description = island.locator('.be-toast-card .be-toast-description')
  await expect(description).toBeVisible()
  const card = await description.evaluate((element, text) => {
    element.textContent = text
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return {
      clamp: style.webkitLineClamp,
      wrap: style.overflowWrap,
      lines: Math.round(box.height / Number.parseFloat(style.lineHeight)),
    }
  }, title)
  expect(card.clamp).toBe('2')
  expect(card.wrap).toBe('break-word')
  expect(card.lines).toBe(2)
})

test('toast rows swipe away, with reduced motion too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDemo(page, 'animated-toast-stack')
  const island = toastIsland(page)
  await page.getByRole('button', { name: 'Title only', exact: true }).click()
  await page.getByRole('button', { name: 'Promise', exact: true }).click()
  await expect(island.getByText('Publishing component')).toBeVisible()
  await island.locator('.be-toast-card').hover()
  const row = island.getByRole('listitem').filter({ hasText: 'Saved' })
  await expect(island.getByRole('listitem')).toHaveCount(2)
  const box = await row.boundingBox()
  if (!box) throw new Error('Expected a visible toast row')
  // Swipe towards the page so the pointer stays inside the viewport for short pills.
  await page.mouse.move(box.x + 40, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x - 80, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(island.getByText('Saved')).toHaveCount(0)
  await expect(island.getByRole('listitem')).toHaveCount(1)
})
