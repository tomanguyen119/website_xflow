import { test, expect } from '@playwright/test'

const unique = () => Date.now().toString(36)

test('consultation form validates and submits a demo request', async ({ page }) => {
  await page.goto('/vi/dang-ky-tu-van?type=demo&product=conbase&industry=construction')
  await expect(page.getByRole('button', { name: 'Đặt lịch Demo' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#lf-productKey')).toHaveValue('conbase')
  await expect(page.locator('#lf-industry')).toHaveValue('construction')

  // Empty submit shows field errors
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click()
  await expect(page.getByText('Vui lòng nhập thông tin này.').first()).toBeVisible()
  await expect(page.getByText('Vui lòng đồng ý với Chính sách bảo mật.')).toBeVisible()

  await page.fill('#lf-fullName', 'E2E Tester')
  await page.fill('#lf-company', `E2E Company ${unique()}`)
  await page.fill('#lf-email', `e2e+${unique()}@example.com`)
  await page.fill('#lf-phone', '0900000000')
  await page.fill('#lf-message', 'Kiểm thử tự động luồng đặt lịch demo.')
  await page.locator('input[name="consent"]').check()
  await page.waitForTimeout(2600) // human-speed submission (spam filter rejects < 2.5s)
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click()
  await expect(page).toHaveURL(/\/vi\/cam-on\?code=XF\d{6}-[A-Z0-9]{5}/)
  await expect(page.getByTestId('lead-code')).toHaveText(/XF\d{6}-[A-Z0-9]{5}/)
})

test('custom software request with attachment (EN)', async ({ page }) => {
  await page.goto('/en/solutions/custom-enterprise-software#request')
  await page.fill('#lf-fullName', 'E2E Tester')
  await page.fill('#lf-jobTitle', 'CIO')
  await page.fill('#lf-company', `E2E Group ${unique()}`)
  await page.fill('#lf-email', `e2e+${unique()}@example.com`)
  await page.fill('#lf-phone', '+84 900 000 000')
  await page.getByLabel('ERP', { exact: true }).check()
  await page.getByLabel('AI Application', { exact: true }).check()
  await page.fill('#lf-message', 'We need a multi-company ERP with approval workflows and AI document processing.')
  await page.locator('#lf-attachments').setInputFiles({ name: 'requirements.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') })
  await expect(page.getByText('requirements.pdf')).toBeVisible()
  // Disallowed type is rejected client-side
  await page.locator('#lf-attachments').setInputFiles({ name: 'run.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') })
  await expect(page.getByText('This file type is not supported.')).toBeVisible()
  await page.locator('input[name="consent"]').check()
  await page.waitForTimeout(2600)
  await page.getByRole('button', { name: 'Submit request' }).click()
  await expect(page).toHaveURL(/\/en\/thank-you\?code=XF/)
})

test('server rejects forged attachment content', async ({ request }) => {
  const r = await request.post('/api/public/leads', {
    multipart: {
      type: 'custom_software', fullName: 'Forged', jobTitle: 'X', company: 'Y', email: 'f@example.com', phone: '0900000000',
      systemTypes: 'erp', message: 'Forged attachment should be rejected by signature check.', consent: 'true', renderedAt: String(Date.now() - 10_000),
      attachments: { name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<script>alert(1)</script>') },
    },
  })
  expect(r.status()).toBe(400)
  expect((await r.json()).fields.attachments).toBe('file_type')
})

test('contact page shows only configured contact data', async ({ page }) => {
  await page.goto('/en/contact')
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible()
  // No placeholder phone numbers or emails are rendered when settings are empty
  await expect(page.locator('main')).not.toContainText('0123 456')
})
