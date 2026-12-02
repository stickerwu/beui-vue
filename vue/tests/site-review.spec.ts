import { expect, test } from '@playwright/test'

// Docs-site behaviour from the 2026-12-01 beui.dev parity review.

test('a component page leads with its one-line summary in each locale', async ({ page }) => {
  for (const [path, summary] of [
    ['/en/components/motion/tooltip', 'Hints on hover, focus or tap that flip sides to stay on screen.'],
    ['/components/motion/tooltip', '悬停、聚焦或轻触显示的提示，自动翻转保持在屏内。'],
  ]) {
    await page.goto(path)
    await expect(page.locator('.beui-page-summary')).toHaveText(summary)
  }
})

test('the header arrows and the foot pager have different accessible names', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The header arrows are hidden on phones')
  await page.goto('/en/components/motion/tooltip')
  await expect(page.getByRole('group', { name: 'Quick component navigation' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Previous and next components' })).toHaveCount(1)
})

test('Tab moves straight from the mute toggle to the next header control', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop header')
  await page.goto('/en/')
  await page.getByRole('button', { name: 'Mute site sounds' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator(':focus')).toHaveAccessibleName('Color theme')
})

test('the Code tab opens on the in-page file and fails a copy of a file that did not load', async ({ page, context, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'Reading the clipboard requires Chromium permissions')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Every per-file request fails: the first file still shows, from the page itself.
  await page.route('**/source/files/**', route => route.abort())
  await page.goto('/en/components/motion/tooltip')
  const demo = page.locator('.beui-example').first()
  await demo.getByRole('tab', { name: 'Code' }).click()
  const sourceContainer = demo.locator('.beui-source-browser-container')
  const source = sourceContainer.locator('.beui-source-browser')
  await expect(source.getByText('<script setup lang="ts">').first()).toBeVisible()
  await expect(source.locator('.beui-source-status')).toHaveCount(0)
  const item = await page.request.get('/source/items/tooltip.json').then(res => res.json())
  const initial = item.files.find(file => file.hash === item.selected)
  const file = await page.request.get(`/source/files/${initial.hash}.json`).then(res => res.json())
  await expect(source.locator('.beui-source-code pre code')).toHaveText(file.code)
  // The two copy buttons can show the same label, so address each one by its role in the header.
  const copyFile = source.locator('button.beui-copy-button[data-size="icon"]')
  const copyAll = source.locator('button.beui-copy-button-labelled')
  await copyFile.click()
  await expect(copyFile).toHaveAccessibleName('Copied!')
  await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toBe(file.code)
  // Copy all needs every file, and the aborted loads make the whole copy fail.
  await copyAll.click()
  await expect(copyAll).toHaveAccessibleName('Copy failed')
  await expect(copyAll.locator('[role="status"]')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Copy failed' }).first()).toBeAttached()

  await source.getByRole('treeitem', { name: 'tip-shared.ts' }).click()
  await expect(source.getByRole('alert')).toHaveText('This file could not be loaded.')
  await page.evaluate(() => navigator.clipboard.writeText('unchanged'))
  await copyFile.click()
  await expect(copyFile).toHaveAccessibleName('Copy failed')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('unchanged')
})

test('a split page overview shows a live card per variant', async ({ page }) => {
  await page.goto('/en/components/motion/button')
  const cards = page.locator('.beui-variant-card')
  await expect(cards).toHaveCount(4)
  await expect(page.getByRole('link', { name: 'View Base Button' })).toHaveAttribute('href', '/en/components/motion/button/base#base')
})

test('a labelled copy button keeps a stable accessible name while announcing success', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permission is only used in Chromium')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/en/components/motion/tooltip')
  const demo = page.locator('.beui-example').first()
  await demo.getByRole('tab', { name: 'Code' }).click()
  const button = demo.locator('.beui-source-browser-container').getByRole('button', { name: 'Copy all', exact: true })
  await expect(button).toBeVisible()
  await button.click()
  const copied = demo.locator('.beui-source-browser-container').getByRole('button', { name: 'Copied!', exact: true })
  await expect(copied).toBeVisible()
  await expect(copied.locator('[role="status"]')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Copied!' })).toBeAttached()
})

test('the source browser adapts to its column and preserves the first file verbatim', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'The source browser geometry is checked in Chromium')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  for (const width of [768, 900]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/en/components/motion/tooltip', '/components/motion/tooltip']) {
      await page.goto(path)
      const demo = page.locator('.beui-example').first()
      await demo.getByRole('tab', { name: /Code|代码/ }).click()
      const container = demo.locator('.beui-source-browser-container')
      const browser = container.locator('.beui-source-browser')
      await expect(browser).toBeVisible()
      const measurement = await container.evaluate(el => ({
        width: el.clientWidth,
        direction: getComputedStyle(el.querySelector('.beui-source-browser')).flexDirection,
        headerWidth: el.querySelector('.beui-source-file-head').clientWidth,
        headerScrollWidth: el.querySelector('.beui-source-file-head').scrollWidth,
        linesDisplay: getComputedStyle(el.querySelector('.beui-source-lines')).display,
      }))
      expect(measurement.direction, `${width}px ${path}`).toBe(measurement.width >= 640 ? 'row' : 'column')
      expect(measurement.headerScrollWidth, `${width}px ${path}`).toBeLessThanOrEqual(measurement.headerWidth + 1)
      if (measurement.width < 640) expect(measurement.linesDisplay).toBe('none')

      const sourceItem = await page.request.get('/source/items/tooltip.json').then(res => res.json())
      const first = sourceItem.files.find(file => file.hash === sourceItem.selected)
      const file = await page.request.get(`/source/files/${first.hash}.json`).then(res => res.json())
      await expect(browser.locator('.beui-source-name')).toHaveText(first.path.split('/').at(-1))
      await expect(browser.locator('.beui-source-lines')).toContainText(String(first.lines))
      await expect(browser.locator('.beui-source-code pre code')).toHaveText(file.code)
      expect(first.lines).toBe(file.code.split('\n').length - Number(file.code.endsWith('\n')))
      await browser.locator('.beui-source-file-head').getByRole('button', { name: path.startsWith('/en') ? 'Copy code' : '复制代码', exact: true }).click()
      await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toBe(file.code)
      await page.screenshot({ path: `.artifacts/site-diff-20261201/sonnet-fix/round2/source-${width}-${path.startsWith('/en') ? 'en' : 'zh'}.png` })
    }
  }
})
