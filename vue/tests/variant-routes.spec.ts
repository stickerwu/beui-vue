import { expect, test } from '@playwright/test'

const button = '/en/components/motion/button'
const table = '/components/motion/table'

test('canonical variant copy keeps the English name and the localized summary', async ({ page }) => {
  for (const [path, name, summary, title] of [
    ['/components/motion/button/base', 'Base Button', '按钮按下时有轻微的弹簧反馈', 'Base Button · Vue 3'],
    ['/en/casino/crash/plane', 'Plane Crash Game', 'A paper plane climbs the multiplier', 'Vue Crash Game: Paper Plane Multiplier'],
    ['/components/blocks/not-found/glitch', 'Glitch 404 Page', '404 数字先以字符扰动出现', 'Glitch 404 Page · Vue 3'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
    await expect(page.locator('.beui-page-heading')).toContainText(summary)
    await expect(page).toHaveTitle(new RegExp(title))
  }
})

test('a split overview keeps its legacy fragment links out of the Tab order', async ({ page }) => {
  await page.goto(button)
  const legacy = page.locator('a#base-install')
  await expect(legacy).toHaveAttribute('tabindex', '-1')
  await expect(legacy).toHaveAttribute('href', `${button}/base#base-install`)
  expect(await legacy.evaluate(el => el.tabIndex)).toBe(-1)
  await expect(legacy).toHaveCSS('width', '1px')
  await expect(legacy).toHaveCSS('height', '1px')
})

test('an old single-page fragment on a split overview follows to the variant page', async ({ page }) => {
  await page.goto('/en/')
  await page.goto(`${button}?from=bookmark#base-api-reference`)
  await expect(page).toHaveURL(new RegExp(`${button}/base\\?from=bookmark#base-api-reference$`))
  await expect(page.locator('#base-api-reference')).toBeVisible()
  await expect(page.locator('#base-preview .beui-demo')).toHaveCount(1)
  const sidebar = page.locator('.beui-site-sidebar:not(.is-mobile)')
  await expect(sidebar.locator(`a[href="${button}/base"]`)).toHaveAttribute('aria-current', 'page')
  await expect(sidebar.locator(`a[href="${button}"]`)).not.toHaveAttribute('aria-current')
  // The redirect replaced the overview's history entry.
  await page.goBack()
  await expect(page).toHaveURL(/\/en\/$/)

  // A variant's own id, in the Chinese locale.
  await page.goto('/components/motion/button#stateful')
  await expect(page).toHaveURL(/\/components\/motion\/button\/stateful#stateful$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Stateful Button', exact: true })).toBeVisible()

  // A fragment set on the open overview.
  await page.goto(button)
  await expect(page.locator('.beui-variant-card')).toHaveCount(4)
  await page.evaluate(() => { location.hash = 'magnetic-install' })
  await expect(page).toHaveURL(new RegExp(`${button}/magnetic#magnetic-install$`))
  await expect(page.locator('#magnetic-install')).toBeInViewport()

  // Fragments that are not a variant's stay on the overview.
  await page.goto(`${button}#variants-heading`)
  await expect(page.locator('.beui-variant-card')).toHaveCount(4)
  await expect(page).toHaveURL(new RegExp(`${button}#variants-heading$`))
})

test('old child addresses and English short aliases keep the incoming fragment and query', async ({ page }) => {
  await page.goto(`${button}/button-base?from=old#base-install`)
  await expect(page).toHaveURL(new RegExp(`${button}/base\\?from=old#base-install$`))
  await expect(page.locator('#base-install')).toBeVisible()

  await page.goto('/en/components/table-editable?from=short#editable-api-reference')
  await expect(page).toHaveURL(new RegExp(`/en${table}\\?from=short#editable-api-reference$`))
  await expect(page.locator('#editable-api-reference')).toBeVisible()
})

test('Copy Page uses localized static Markdown and falls back to the current page offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Reading the system clipboard requires Chromium permissions')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  for (const [path, label] of [[`${button}/base`, 'Copy Page'], [table, '复制页面']] as const) {
    await page.goto(path)
    const response = await page.request.get(`${path}.md`)
    expect(response.ok()).toBe(true)
    const markdown = await response.text()
    await page.getByRole('button', { name: label, exact: true }).click()
    // The Windows clipboard converts LF to CRLF.
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toBe(markdown)
  }

  await page.goto(`${button}/base`)
  await page.route(`**${button}/base.md`, route => route.abort())
  await page.getByRole('button', { name: 'Copy Page', exact: true }).click()
  await expect(page.getByText('Page copied.', { exact: true })).toBeAttached()
  const fallback = await page.evaluate(() => navigator.clipboard.readText())
  expect(fallback).toContain('/en/components/motion/button/base')
  expect(fallback).not.toContain('```vue')
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('legacy Table child lands on its example in the same locale', async ({ page }) => {
    await page.goto(`/en${table}/table-editable`)
    await expect(page).toHaveURL(new RegExp(`/en${table}#editable$`))
    await expect(page.locator('#editable-preview .beui-demo').getByRole('table', { name: 'Team editor', exact: true })).toBeVisible()
  })

  test('a historical overview fragment links to the localized detail', async ({ page }) => {
    await page.goto(`${button}#base-preview`)
    const fragment = page.locator('a#base-preview')
    await expect(fragment).toHaveAttribute('tabindex', '-1')
    await fragment.evaluate(el => (el as HTMLElement).click())
    await expect(page).toHaveURL(new RegExp(`${button}/base#base-preview$`))
    await expect(page.locator('#base-preview .beui-demo')).toHaveCount(1)
  })
})
