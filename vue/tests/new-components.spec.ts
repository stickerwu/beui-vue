import { expect, test } from '@playwright/test'
import { openDemo } from './open-demo'

test('wave reveal carries keyboard focus to the new screen and back', async ({ page }) => {
  await openDemo(page, 'wave-reveal')
  const demo = page.locator('.beui-demo').first()
  const [outgoing, incoming] = [demo.locator('.be-wave-layer').first(), demo.locator('.be-wave-layer').last()]
  const upgrade = demo.getByRole('button', { name: 'Upgrade', exact: true })

  await upgrade.focus()
  await upgrade.press('Enter')
  // The screen the wave carries in takes focus as the run starts, and is the only one exposed.
  await expect(demo.getByRole('button', { name: 'Done', exact: true })).toBeFocused()
  await expect(incoming).toHaveJSProperty('inert', false)
  await expect(outgoing).toHaveJSProperty('inert', true)
  await expect(outgoing).toHaveAttribute('aria-hidden', 'true')
  await expect(demo.getByText("You're now on")).toBeVisible()

  // Pressing back mid-wave starts the reverse run and hands focus over again.
  await demo.getByRole('button', { name: 'Done', exact: true }).press('Enter')
  await expect(upgrade).toBeFocused()
  await expect(outgoing).toHaveJSProperty('inert', false)
  await expect(incoming).toHaveJSProperty('inert', true)
  await expect(demo.getByText('Upgrade to')).toBeVisible()
})

test('wave reveal crossfades without motion and still moves focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDemo(page, 'wave-reveal')
  const demo = page.locator('.beui-demo').first()
  const upgrade = demo.getByRole('button', { name: 'Upgrade', exact: true })
  await upgrade.focus()
  await upgrade.press('Enter')
  await expect(demo.getByRole('button', { name: 'Done', exact: true })).toBeFocused()
  await expect(demo.locator('.be-wave-fx')).toHaveCount(0)
  await expect(demo.getByText("You're now on")).toBeVisible()
})

test('voice note opens from the keyboard and Escape discards', async ({ page }) => {
  await openDemo(page, 'voice-note')
  const demo = page.locator('.beui-demo').first()
  const note = demo.locator('.be-vn')
  const mic = demo.getByRole('button', { name: 'Record voice note', exact: true })

  await mic.focus()
  await mic.press('Enter')
  // Focus follows the control that took the mic's place; the mic leaves the tab order.
  await expect(demo.getByRole('button', { name: 'Send voice note', exact: true })).toBeFocused()
  await expect(mic).toHaveJSProperty('inert', true)
  await expect(note.locator('[aria-live]')).toHaveText('Recording')
  await expect(demo.getByRole('button', { name: 'Discard recording', exact: true })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(note).toHaveAttribute('data-state', 'idle')
  await expect(demo.getByText('Recording discarded.')).toBeVisible()
  await expect(mic).toBeFocused()
  await expect(note.locator('[aria-live]')).toHaveText('')
})

test('voice note sends from the bar and announces the sent note', async ({ page }) => {
  await openDemo(page, 'voice-note')
  const demo = page.locator('.beui-demo').first()
  const note = demo.locator('.be-vn')
  const mic = demo.getByRole('button', { name: 'Record voice note', exact: true })

  await mic.click()
  const send = demo.getByRole('button', { name: 'Send voice note', exact: true })
  await expect(send).toBeFocused()
  await expect(demo.locator('.be-vn-time')).toHaveText('0:01', { timeout: 3000 })
  await send.click()

  await expect(demo.getByText(/^Sent a \d+s voice note\.$/)).toBeVisible()
  await expect(note).toHaveAttribute('data-state', 'sent')
  await expect(note.locator('[aria-live]')).toHaveText('Voice note sent')
  await expect(mic).toBeFocused()
})
