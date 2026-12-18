import { test, expect } from '@playwright/test'

test('mobile menu, language switch and floating CTA', async ({ page }) => {
  await page.goto('/vi/san-pham/hronline')
  await expect(page.locator('h1')).toBeVisible()
  // No horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  // Floating consult button
  await expect(page.locator('.fixed.bottom-0').getByText('Đăng ký tư vấn')).toBeVisible()
  // Drawer menu
  await page.getByRole('button', { name: 'Menu' }).click()
  const drawer = page.getByRole('dialog')
  await expect(drawer).toBeVisible()
  await drawer.getByRole('link', { name: 'EN' }).click()
  await expect(page).toHaveURL(/\/en\/products\/hronline$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
