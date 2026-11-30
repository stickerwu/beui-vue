import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './open-demo'

// Keyboard and accessible state of the feedback micro-interactions: delete button, share button, mute
// toggle, status icon, click burst and confetti.
//
// The first three demos autoplay while nothing is hovered or focused, so they run with reduced motion
// (autoplay is off then) and every test drives its control by hand; their exits still last long enough
// to be observed. Click burst, confetti and the status icon need real motion and say so.
test.use({ reducedMotion: 'reduce' })

const demo = (page: Page) => page.locator('.beui-demo')

test.describe('delete button', () => {
  test('asks first, puts focus on the safe choice and gives it back on Escape', async ({ page }) => {
    await openDemo(page, 'delete-button')
    const bin = page.getByRole('button', { name: 'Delete', exact: true })
    await bin.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused()
    await expect(page.getByRole('button', { name: 'Confirm delete', exact: true })).toBeVisible()
    await expect(bin).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(bin).toBeFocused()
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0)
  })

  test('moving focus out of the pill cancels, and the cross cancels too', async ({ page }) => {
    await openDemo(page, 'delete-button')
    const bin = page.getByRole('button', { name: 'Delete', exact: true })
    await bin.focus()
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused()
    // Cross, then tick, then out of the pill.
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Confirm delete', exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(bin).toBeVisible()
    await expect(page.getByRole('button', { name: 'Confirm delete', exact: true })).toHaveCount(0)
    await bin.click()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(bin).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0)
  })

  test('a confirmed delete shows Deleting, then Deleted, then the bin comes back', async ({ page }) => {
    await openDemo(page, 'delete-button')
    const bin = page.getByRole('button', { name: 'Delete', exact: true })
    await bin.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(demo(page).getByRole('status', { name: 'Deleting' })).toBeVisible()
    // Focus stays in the pill while the spinner and the check show, so Tab does not start from the page.
    await expect(demo(page).locator('div[tabindex="-1"]')).toBeFocused()
    await expect(demo(page).getByRole('status').filter({ hasText: 'Deleted' })).toBeVisible({ timeout: 4000 })
    await expect(bin).toBeVisible({ timeout: 4000 })
    await expect(bin).toBeEnabled()
  })
})

test.describe('share button', () => {
  const trigger = (page: Page) => demo(page).locator('button[aria-expanded]')
  const action = (page: Page, name: string) => demo(page).getByRole('button', { name, exact: true })

  test('the trigger names its state, opening by keyboard moves focus into the fan and arrows wrap', async ({ page }) => {
    await openDemo(page, 'share-button')
    const button = trigger(page)
    await expect(button).toHaveAccessibleName('Share')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(demo(page).locator('[data-share-action]')).toHaveCount(0)
    await button.focus()
    // Arrow keys do nothing until focus is on an action.
    await page.keyboard.press('ArrowRight')
    await expect(button).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAccessibleName('Close')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(action(page, 'Copy link')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(action(page, 'Email')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(action(page, 'Message')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(action(page, 'Copy link')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(action(page, 'Message')).toBeFocused()
  })

  test('opening with the pointer leaves focus alone; Escape and a press outside close it', async ({ page }) => {
    await openDemo(page, 'share-button')
    const button = trigger(page)
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(action(page, 'Copy link')).not.toBeFocused()
    await button.focus()
    await page.keyboard.press('Escape')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(button).toBeFocused()
    await expect(demo(page).locator('[data-share-action]')).toHaveCount(0)
    // A press outside the fan closes it without taking focus back.
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await demo(page).click({ position: { x: 2, y: 2 } })
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(demo(page).locator('[data-share-action]')).toHaveCount(0)
  })

  test('actions that are flying home take no input', async ({ page }) => {
    await openDemo(page, 'share-button')
    await trigger(page).click()
    await expect(demo(page).locator('[data-share-action]')).toHaveCount(3)
    await expect(action(page, 'Message')).toBeVisible()
    // Close and look one frame later, from inside the page: the exit lasts about 0.2s.
    const leaving = await trigger(page).evaluate(async (node) => {
      node.click()
      await new Promise(resolve => requestAnimationFrame(resolve))
      return [...document.querySelectorAll('.beui-demo [data-share-action]')].map(bubble => ({
        inert: bubble.closest('[inert]') !== null,
        pointerEvents: getComputedStyle(bubble).pointerEvents,
      }))
    })
    expect(leaving.length).toBeGreaterThan(0)
    for (const bubble of leaving) expect(bubble).toEqual({ inert: true, pointerEvents: 'none' })
    await expect(demo(page).locator('[data-share-action]')).toHaveCount(0)
  })

  test('choosing an action shows its done label, then folds the fan back and returns focus', async ({ page }) => {
    await openDemo(page, 'share-button')
    const button = trigger(page)
    await button.focus()
    await page.keyboard.press('Space')
    await expect(action(page, 'Copy link')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(action(page, 'Copied')).toBeVisible()
    await expect(button).toHaveAttribute('aria-expanded', 'false', { timeout: 3000 })
    await expect(button).toBeFocused()
  })
})

test.describe('mute toggle', () => {
  test('toggles aria-pressed from the keyboard, and Space still works after a click', async ({ page, browserName }) => {
    await openDemo(page, 'mute-toggle')
    const toggle = demo(page).getByRole('button', { name: 'Mute', exact: true })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Enter')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    // WebKit does not focus a button it presses, so the keyboard step needs the focus back first.
    if (browserName === 'webkit') await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })
})

test.describe('status icon', () => {
  test('the demo icon is hidden from assistive technology and the text beside it is the live region', async ({ page }) => {
    await openDemo(page, 'status-icon')
    const icon = demo(page).locator('[data-status]')
    await expect(icon).toHaveAttribute('data-status', 'syncing')
    await expect(icon).toHaveAttribute('aria-hidden', 'true')
    await expect(icon).not.toHaveAttribute('role', /./)
    await expect(demo(page).locator('[aria-live="polite"]')).toContainText('Syncing changes')
  })

  test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' })

    test('moves on to the next status by itself and says so in the live region', async ({ page }) => {
      await openDemo(page, 'status-icon')
      await expect(demo(page).locator('[data-status]')).toHaveAttribute('data-status', 'success', { timeout: 6000 })
      await expect(demo(page).locator('[aria-live="polite"]')).toContainText('All changes saved')
    })
  })
})

test.describe('click burst', () => {
  test.use({ reducedMotion: 'no-preference' })
  // Pieces of a burst: the aria-hidden layer holds one origin per burst, each holding its pieces.
  const pieces = (page: Page) => demo(page).locator('span[aria-hidden="true"] > span > span')

  test('a tick from the keyboard bursts from the centre; unticking does not; the layer is inert and hidden', async ({ page }) => {
    await openDemo(page, 'click-burst')
    const done = demo(page).getByRole('button', { name: 'Done', exact: true })
    await expect(done).toHaveAttribute('aria-pressed', 'false')
    await expect(pieces(page)).toHaveCount(0)
    await done.focus()
    await page.keyboard.press('Space')
    await expect(done).toHaveAttribute('aria-pressed', 'true')
    await expect(pieces(page)).toHaveCount(14)
    const layer = demo(page).locator('span[aria-hidden="true"]:has(> span > span)')
    await expect(layer).toHaveCSS('pointer-events', 'none')
    // Keyboard clicks have no pointer position, so the burst starts at the middle of the button.
    const origin = await layer.locator('> span').evaluate((node) => {
      const box = node.parentElement!.parentElement!.getBoundingClientRect()
      const at = node.getBoundingClientRect()
      return { x: Math.round(at.left - box.left - box.width / 2), y: Math.round(at.top - box.top - box.height / 2) }
    })
    expect(Math.abs(origin.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(origin.y)).toBeLessThanOrEqual(1)
    // Gone within a second, taking its nodes with it.
    await expect(pieces(page)).toHaveCount(0, { timeout: 2000 })
    await page.keyboard.press('Enter')
    await expect(done).toHaveAttribute('aria-pressed', 'false')
    await expect(pieces(page)).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(pieces(page)).toHaveCount(14)
  })

  test('quick repeat clicks make one burst per tick and leave nothing behind', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await openDemo(page, 'click-burst')
    const done = demo(page).getByRole('button', { name: 'Done', exact: true })
    // Advance one frame per click so all three bursts overlap even on a busy runner.
    for (const count of [14, 14, 28, 28, 42, 42]) {
      await page.clock.runFor(16)
      await done.evaluate((node: HTMLButtonElement) => node.click())
      await expect(pieces(page)).toHaveCount(count)
    }
    await expect(done).toHaveAttribute('aria-pressed', 'false')
    await page.clock.runFor(1000)
    await expect(pieces(page)).toHaveCount(0)
    await expect(demo(page).locator('span[aria-hidden="true"]:has(> span)')).toHaveCount(0)
  })

  test('with reduced motion the child still works and nothing is drawn', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openDemo(page, 'click-burst')
    const done = demo(page).getByRole('button', { name: 'Done', exact: true })
    await done.click()
    await expect(done).toHaveAttribute('aria-pressed', 'true')
    await expect(pieces(page)).toHaveCount(0)
    await page.waitForTimeout(150)
    await expect(pieces(page)).toHaveCount(0)
  })
})

test.describe('confetti', () => {
  test.use({ reducedMotion: 'no-preference' })
  const canvas = (page: Page) => page.locator('body > canvas')

  test('draws on one shared canvas that is hidden, takes no pointer events and goes when the last piece has fallen', async ({ page }) => {
    await openDemo(page, 'confetti')
    const celebrate = page.getByRole('button', { name: 'Celebrate', exact: true })
    await expect(canvas(page)).toHaveCount(0)
    await celebrate.focus()
    await page.keyboard.press('Enter')
    await expect(canvas(page)).toHaveCount(1)
    await expect(canvas(page)).toHaveAttribute('aria-hidden', 'true')
    await expect(canvas(page)).toHaveCSS('pointer-events', 'none')
    await expect(canvas(page)).toHaveCSS('position', 'fixed')
    // Overlapping bursts share the canvas, and the canvas never covers a button.
    await page.getByRole('button', { name: 'Small pop', exact: true }).click()
    await page.keyboard.press('Space')
    await expect(canvas(page)).toHaveCount(1)
    await expect(celebrate).toBeEnabled()
    // Pieces live 2.4 to 3.4 s; the canvas does not outstay the last one.
    await expect(canvas(page)).toHaveCount(0, { timeout: 6000 })
  })

  test('draws nothing with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openDemo(page, 'confetti')
    await page.getByRole('button', { name: 'Celebrate', exact: true }).click()
    await page.waitForTimeout(200)
    await expect(canvas(page)).toHaveCount(0)
  })
})
