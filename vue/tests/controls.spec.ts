import { expect, test } from '@playwright/test'
import { exampleFrame, openDemo } from './open-demo'

test('description examples deep-link to labeled native inputs', async ({page}) => {
  await openDemo(page,'checkbox')
  const comments = page.getByRole('checkbox',{name:'Comments',exact:true})
  await expect(comments).toHaveAccessibleDescription('Replies on threads you started.')
  await comments.press('Space')
  await expect(comments).not.toBeChecked()
  await openDemo(page,'radio')
  const schedule = page.getByRole('radio',{name:'Run once',exact:true})
  await expect(schedule).toHaveAccessibleDescription('Runs a single time, right now.')
  await schedule.press('ArrowDown')
  await expect(page.getByRole('radio',{name:'Run on a schedule',exact:true})).toBeChecked()
})

test('toolbar tooltip buttons have labels, toggle state and keyboard navigation', async ({page}) => {
  await openDemo(page,'tooltip')
  // The toolbar example has its own frame on the tooltip page.
  const toolbar = exampleFrame(page,'toolbar')
  const bold = toolbar.getByRole('button',{name:/^Bold/})
  await expect(bold).toHaveAttribute('aria-pressed','true')
  await bold.focus()
  await bold.press('Space')
  await expect(bold).toHaveAttribute('aria-pressed','false')
  await expect(toolbar.getByRole('button',{name:'Insert link'})).toBeDisabled()
  await bold.press('Tab')
  const italic = toolbar.getByRole('button',{name:/^Italic/})
  await expect(italic).toBeFocused()
  // As a label the visible surface is hidden from the accessibility tree: the button's name already says it.
  const tooltip = page.getByRole('tooltip',{includeHidden:true}).filter({hasText:'Italic'})
  await expect(tooltip).toBeVisible()
  await italic.press('Escape')
  await expect(tooltip).not.toBeVisible()
})

test('tooltip closes when its anchor becomes inert', async ({ page, hasTouch }) => {
  await openDemo(page, 'tooltip')
  const bold = exampleFrame(page, 'toolbar').getByRole('button', { name: /^Bold/ })
  if (hasTouch) await bold.tap()
  else await bold.hover()
  const tip = page.locator('[role="tooltip"][data-open]').filter({ hasText: 'Bold' })
  await expect(tip).toBeVisible()
  const anchor = await bold.elementHandle()
  await anchor!.evaluate(el => { el.parentElement!.inert = true })
  await expect(tip).toHaveCount(0)
  await anchor!.evaluate(el => { el.parentElement!.inert = false })
  if (hasTouch) await bold.tap()
  else {
    await page.mouse.move(0, 0)
    await bold.hover()
  }
  await expect(tip).toBeVisible()
})

test('Tab wraps inside a modal from a button with a tooltip', async ({ page }) => {
  await openDemo(page, 'center-morph-modal')
  await page.getByRole('button', { name: 'Open modal' }).press('Enter')
  const dialog = page.getByRole('dialog', { name: 'beUI Pro' })
  const first = dialog.getByRole('link', { name: /Explore beUI Pro/ })
  const close = dialog.getByRole('button', { name: 'Close modal', exact: true })
  await close.focus()
  await expect(page.getByRole('tooltip', { includeHidden: true }).filter({ hasText: 'Close modal' })).toBeVisible()
  await close.press('Tab')
  await expect(first).toBeFocused()
  await first.press('Shift+Tab')
  await expect(close).toBeFocused()
  await expect(dialog).toBeVisible()
})

test('input associates validation details and supports password visibility', async ({ page }) => {
  await openDemo(page, 'input')
  const email = page.getByRole('textbox', { name: 'Email', exact: true })
  await email.fill('invalid')
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(email).toHaveAccessibleDescription('Enter a valid email address.')
  await email.fill('name@example.org')
  await expect(email).not.toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByRole('textbox', { name: 'Password', exact: true })).toBeVisible()
})

test('single and multiple choices preserve native keyboard input', async ({ page }) => {
  await openDemo(page, 'radio')
  const pro = page.getByRole('radio', { name: 'Pro, $12/mo' })
  await pro.press('ArrowDown')
  await expect(page.getByRole('radio', { name: 'Team, $29/mo' })).toBeChecked()
  await openDemo(page, 'checkbox')
  const updates = page.getByRole('checkbox', { name: 'Email me product updates' })
  await updates.press('Space')
  await expect(updates).toBeChecked()
})

test('searchable choices filter and commit via keyboard', async ({ page }) => {
  await openDemo(page, 'combobox')
  const search = page.getByRole('combobox', { name: 'Search workspaces' })
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches)
  if (touch) await expect.poll(() => search.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
  await search.fill('archive')
  await expect(page.getByRole('option')).toHaveCount(1)
  await search.press('Enter')
  await expect(search).toHaveValue('Component archive')
  await expect(search).toHaveAttribute('aria-expanded', 'false')
})

test('pagination updates the visible page window', async ({ page }) => {
  await openDemo(page, 'pagination')
  const nav = page.getByRole('navigation', { name: 'Pagination' })
  await nav.getByRole('button', { name: 'Next page' }).click()
  await expect(nav.getByRole('button', { name: 'Page 7', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('single-date picker selects one day, closes and clears', async ({ page }) => {
  await openDemo(page, 'date-range-picker')
  const demo = page.locator('.beui-demo[data-ready="true"]').first()
  const trigger = demo.getByRole('button', { name: /^Choose a date: / })
  await expect(trigger).toHaveCSS('border-top-left-radius', '9999px')
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('[role=gridcell][aria-selected=true]')).toHaveCount(1)
  // Day 12 of the previous month is always before the demo's `max` of today.
  await dialog.getByRole('button', { name: 'Previous month' }).click()
  // The outgoing month stays mounted while it slides out.
  await expect(dialog.getByRole('grid')).toHaveCount(1)
  await dialog.getByRole('gridcell').getByRole('button', { name: / 12, \d{4}$/ }).click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAccessibleName(/^Choose a date: \w{3} 12, \d{4}$/)
  await expect(demo.getByRole('status').filter({ hasText: /12, \d{4} selected\.$/ })).toHaveCount(1)
  // Reopening starts at the picked day.
  await trigger.press('Enter')
  await expect(page.getByRole('dialog').getByRole('gridcell').getByRole('button', { name: / 12, \d{4}$/ })).toBeFocused()
  await page.getByRole('dialog').getByRole('button', { name: 'Clear date' }).click()
  await expect(demo.getByRole('status').filter({ hasText: 'Date cleared.' })).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(trigger).toHaveAccessibleName('Choose a date: Select a date')
})
