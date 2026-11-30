import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './open-demo'

// Reduced motion turns the previews' autoplay off, so every state change below comes from the test.
async function openStill(page: Page, slug: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDemo(page, slug)
  return page.locator('.beui-demo').first()
}

test('text morph keeps one readable copy of the text and hides the animated letters', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openDemo(page, 'text-morph')
  const demo = page.locator('.beui-demo').first()
  const row = demo.locator('[aria-hidden="true"]')
  // Screen readers get the word once; the per-letter row is hidden.
  await expect(demo).toMatchAriaSnapshot('- paragraph: Plan')
  await expect(row).toHaveText('Plan')
  // The autoplay morphs to Planning: the readable copy changes at once, the letters follow.
  await expect(demo).toMatchAriaSnapshot('- paragraph: Planning', { timeout: 4000 })
  await expect(row).toHaveText('Planning')
})

test('copy button copies on Enter, announces Copied and keeps its name', async ({ page }) => {
  const demo = await openStill(page, 'copy-button')
  await page.evaluate(() => {
    const written: string[] = []
    Object.defineProperty(window, '__written', { value: written })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (text: string) => { written.push(text); return Promise.resolve() } } })
  })
  const button = demo.getByRole('button', { name: 'Copy' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(demo.locator('[aria-live="polite"]')).toHaveText('Copied')
  expect(await page.evaluate(() => (window as unknown as { __written: string[] }).__written)).toEqual(['npx shadcn-vue@latest add @beui-vue/copy-button'])
  // The label shows the state; the announcement sits outside the button.
  await expect(demo.getByRole('button', { name: 'Copied' })).toBeFocused()
  await expect(demo.locator('[aria-live="polite"]')).toHaveText('', { timeout: 3000 })
})

test('bookmark, follow and lock toggles keep one name and report state through aria-pressed', async ({ page }) => {
  const cases = [
    { slug: 'bookmark-button', name: 'Save', initial: 'false' },
    { slug: 'follow-button', name: 'Follow', initial: 'false' },
    { slug: 'lock-toggle', name: 'Lock', initial: 'true' },
  ]
  for (const { slug, name, initial } of cases) {
    const demo = await openStill(page, slug)
    const button = demo.getByRole('button', { name, exact: true })
    const flipped = initial === 'true' ? 'false' : 'true'
    await expect(button).toHaveAttribute('aria-pressed', initial)
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('aria-pressed', flipped)
    await expect(button).toBeFocused()
    await page.keyboard.press('Space')
    await expect(button).toHaveAttribute('aria-pressed', initial)
    await expect(button).toBeFocused()
  }
})

test('follow shows its spinner as busy before it reads Following', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openDemo(page, 'follow-button')
  const button = page.locator('.beui-demo').first().getByRole('button', { name: 'Follow', exact: true })
  await button.focus()
  if (await button.getAttribute('aria-pressed') === 'true') await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(button).not.toHaveAttribute('aria-busy', /.*/, { timeout: 3000 })
  await expect(button).toContainText('Following')
})

test('download reports progress, then names and announces Downloaded', async ({ page }) => {
  const demo = await openStill(page, 'download-button')
  const button = demo.getByRole('button', { name: 'Download' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-busy', 'true')
  const progress = demo.getByRole('progressbar', { name: 'Download progress' })
  await expect(progress).toHaveAttribute('aria-valuemin', '0')
  await expect(progress).toHaveAttribute('aria-valuemax', '100')
  await expect(demo.getByRole('button', { name: 'Downloaded' })).toBeVisible({ timeout: 5000 })
  await expect(demo.locator('[aria-live="polite"]')).toHaveText('Downloaded')
  await expect(progress).toHaveCount(0)
  // Presses while it shows the badge are ignored; it opens back into Download on its own.
  await page.keyboard.press('Enter')
  await expect(demo.getByRole('button', { name: 'Download' })).toBeFocused({ timeout: 4000 })
  await expect(demo.locator('[aria-live="polite"]')).toHaveText('')
})

test('send and refresh are busy while they work and settle back to their idle label', async ({ page }) => {
  for (const { slug, idle, working, done } of [
    { slug: 'send-button', idle: 'Send', working: 'Sending', done: 'Sent' },
    { slug: 'refresh-button', idle: 'Refresh', working: 'Refreshing', done: 'Updated' },
  ]) {
    const demo = await openStill(page, slug)
    const button = demo.getByRole('button')
    await expect(button).toHaveAccessibleName(idle)
    await button.focus()
    await page.keyboard.press('Space')
    await expect(button).toHaveAttribute('aria-busy', 'true')
    await expect(button).toHaveAccessibleName(working)
    // Repeated presses while busy do nothing.
    await page.keyboard.press('Space')
    await expect(button).toHaveAccessibleName(done, { timeout: 4000 })
    await expect(button).not.toHaveAttribute('aria-busy', /.*/)
    await expect(button).toHaveAccessibleName(idle, { timeout: 4000 })
    await expect(button).toBeFocused()
  }
})

test('message status names its stage in text, with the badges hidden', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openDemo(page, 'message-status')
  const demo = page.locator('.beui-demo').first()
  await expect(demo.locator('[aria-hidden="true"] svg').first()).toBeAttached()
  await expect(demo.getByRole('img')).toHaveCount(0)
  for (const stage of ['Sent', 'Delivered', 'Read']) await expect(demo.locator('.be-text-morph-sr')).toHaveText(stage, { timeout: 3000 })
})
