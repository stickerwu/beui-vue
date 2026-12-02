import { expect, test } from '@playwright/test'
import { openDemo } from './open-demo'

test('Context Meter supports keyboard disclosure, layered dismissal and compaction', async ({ page }) => {
  const demo = await openDemo(page, 'context-meter')
  const pill = demo.getByRole('button', { name: /^Context window: 72%/ })
  const collapse = demo.getByRole('button', { name: 'Hide context breakdown' })
  await pill.press('Enter')
  await expect(collapse).toBeFocused()
  await expect(demo.getByRole('listitem').filter({ hasText: 'System prompt' })).toBeVisible()
  await expect(demo.locator('.be-context-count')).toHaveText('143.5k')

  const compact = demo.getByRole('button', { name: 'Compact', exact: true })
  await collapse.press('Tab')
  await expect(compact).toBeFocused()
  const tooltip = page.getByRole('tooltip', { name: 'Compact', exact: true })
  await expect(tooltip).toBeVisible()
  // A press on the Tooltip surface above the panel belongs to the Tooltip.
  await tooltip.click()
  await expect(collapse).toHaveAttribute('aria-expanded', 'true')
  await compact.press('Tab')
  const add = demo.getByRole('button', { name: 'Add message' })
  await expect(add).toBeFocused()

  // Escape belongs to the open meter while focus sits on the button beside it.
  await add.press('Escape')
  await expect(collapse).toHaveCount(0)
  await expect(add).toBeFocused()
  await add.press('Enter')
  await expect(demo.locator('[aria-live="polite"]')).toHaveText('Context window 81% full')
  const warned = demo.getByRole('button', { name: /^Context window: 81%/ })
  await expect(warned).toHaveAttribute('aria-expanded', 'false')
  await warned.press('Enter')
  await expect(collapse).toBeFocused()
  await expect(demo.getByText('Nearing the limit. Compact to free up space.')).toBeVisible()
  await compact.press('Enter')
  await expect(demo.getByRole('button', { name: 'Compacting' })).toBeDisabled()
  await expect(demo.locator('.be-context-count')).toHaveText('68.5k')
  await expect(demo.getByText('Nearing the limit. Compact to free up space.')).toHaveCount(0)
  // From inside the breakdown: the first Escape closes the Compact tooltip, the second the panel.
  await compact.focus()
  await expect(tooltip).toBeVisible()
  await compact.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expect(collapse).toHaveAttribute('aria-expanded', 'true')
  await compact.press('Escape')
  await expect(demo.getByRole('button', { name: /^Context window: 34%/ })).toBeFocused()
})

test('Context Meter opens by pointer and follows reduced motion', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const demo = await openDemo(page, 'context-meter')
  const activate = (name: string | RegExp) => {
    const button = demo.getByRole('button', { name })
    return hasTouch ? button.tap() : button.click()
  }
  await activate(/^Context window: 72%/)
  await expect(demo.locator('.be-context-count')).toHaveText('143.5k')
  await expect(demo.locator('.be-context-surface')).toHaveCSS('transform', 'none')
  // A real press outside the meter closes it.
  const heading = page.getByRole('heading', { level: 1 })
  if (hasTouch) await heading.tap()
  else await heading.click()
  await expect(demo.getByRole('button', { name: /^Context window: 72%/ })).toHaveAttribute('aria-expanded', 'false')
  await activate('Add message')
  await expect(demo.getByRole('button', { name: /^Context window: 81%/ })).toHaveAttribute('aria-expanded', 'false')
})
