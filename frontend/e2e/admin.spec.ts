import { test, expect, type APIRequestContext, type Page } from '@playwright/test'

const ADMIN = { email: process.env.E2E_ADMIN_EMAIL ?? 'admin@xflow.local', password: process.env.E2E_ADMIN_PASSWORD ?? 'Admin@123456' }

async function login(page: Page, email: string, password: string) {
  await page.goto('/admin')
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', password)
  await page.click('button[type=submit]')
  await expect(page.locator('main h1')).toBeVisible({ timeout: 15_000 })
}

async function apiLogin(request: APIRequestContext, email: string, password: string) {
  const { token } = await (await request.get('/api/auth/csrf')).json()
  const r = await request.post('/api/auth/login', { data: { email, password }, headers: { 'X-XSRF-TOKEN': token } })
  expect(r.ok()).toBeTruthy()
  return (await (await request.get('/api/auth/csrf')).json()).token as string
}

test('admin API is protected: anonymous, CSRF and RBAC', async ({ playwright, baseURL }) => {
  const anon = await playwright.request.newContext({ baseURL })
  expect((await anon.get('/api/admin/leads')).status()).toBe(401)
  expect((await anon.get('/api/admin/dashboard')).status()).toBe(401)
  // Mutations without the antiforgery header are rejected even when authenticated
  const admin = await playwright.request.newContext({ baseURL })
  await apiLogin(admin, ADMIN.email, ADMIN.password)
  const noCsrf = await admin.put('/api/admin/settings', { data: { site_name: 'x' } })
  expect(noCsrf.status()).toBe(400)
  await anon.dispose()
  await admin.dispose()
})

test('publish workflow: create, preview, publish, appear publicly, delete', async ({ page, request }) => {
  const slug = `e2e-bai-viet-${Date.now().toString(36)}`
  const title = `Bài viết kiểm thử E2E ${slug.slice(-6)}`
  await login(page, ADMIN.email, ADMIN.password)
  await page.goto('/admin/content/knowledge/new')
  await page.getByLabel('Tiêu đề *').fill(title)
  await page.getByLabel('Slug *').fill(slug)
  await page.locator('textarea.font-mono').first().fill('## Giới thiệu\n\nNội dung kiểm thử **tự động**.')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByText('Đã lưu nội dung.')).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/content\/knowledge\/\d+$/)
  const id = page.url().split('/').pop()

  // Draft is not public
  expect((await request.get(`/vi/kien-thuc/${slug}`)).status()).toBe(404)

  // Preview works for logged-in users
  const preview = await page.context().newPage()
  await preview.goto(`/preview/${id}/vi`)
  await expect(preview.locator('h1')).toHaveText(title)
  await preview.close()

  // Publish
  await page.locator('select').filter({ hasText: 'Bản nháp' }).first().selectOption('published')
  const saved = page.waitForResponse((r) => r.url().includes(`/api/admin/content/${id}`) && r.request().method() === 'PUT')
  await page.getByRole('button', { name: 'Lưu' }).click()
  expect((await saved).ok()).toBeTruthy()
  const pub = await request.get(`/vi/kien-thuc/${slug}`)
  expect(pub.status()).toBe(200)
  expect(await pub.text()).toContain(title)

  // Version history has entries
  await page.getByRole('button', { name: 'Phiên bản' }).click()
  await expect(page.getByText('mới nhất')).toBeVisible()
  await page.keyboard.press('Escape')

  // Delete
  page.once('dialog', (d) => d.accept())
  await page.goto('/admin/content/knowledge')
  await page.locator('tr', { hasText: title }).getByRole('button', { name: 'Xóa' }).click()
  await expect(page.getByText('Đã xóa.')).toBeVisible()
  expect((await request.get(`/vi/kien-thuc/${slug}`)).status()).toBe(404)
})

test('content editor role can save drafts but cannot publish', async ({ playwright, baseURL }) => {
  const admin = await playwright.request.newContext({ baseURL })
  const token = await apiLogin(admin, ADMIN.email, ADMIN.password)
  const email = `editor-${Date.now().toString(36)}@example.com`
  const password = 'Editor@12345'
  const created = await admin.post('/api/admin/users', { data: { email, fullName: 'E2E Editor', roleKey: 'content_editor', isActive: true, password }, headers: { 'X-XSRF-TOKEN': token } })
  expect(created.ok()).toBeTruthy()

  const editor = await playwright.request.newContext({ baseURL })
  const et = await apiLogin(editor, email, password)
  const body = (status: string) => ({ type: 'post', postKind: 'news', translations: { vi: { slug: `e2e-editor-${Date.now()}`, title: 'Editor draft', status, sections: [] } } })
  expect((await editor.post('/api/admin/content', { data: body('published'), headers: { 'X-XSRF-TOKEN': et } })).status()).toBe(403)
  const draft = await editor.post('/api/admin/content', { data: body('draft'), headers: { 'X-XSRF-TOKEN': et } })
  expect(draft.ok()).toBeTruthy()
  const { id } = await draft.json()
  // Editors cannot see leads, users or delete content
  expect((await editor.get('/api/admin/leads')).status()).toBe(403)
  expect((await editor.get('/api/admin/users')).status()).toBe(403)
  expect((await editor.delete(`/api/admin/content/${id}`, { headers: { 'X-XSRF-TOKEN': et } })).status()).toBe(403)
  // Cleanup
  expect((await admin.delete(`/api/admin/content/${id}`, { headers: { 'X-XSRF-TOKEN': token } })).ok()).toBeTruthy()
  const users = await (await admin.get('/api/admin/users')).json()
  const u = users.find((x: { email: string }) => x.email === email)
  await admin.put(`/api/admin/users/${u.id}`, { data: { email, fullName: 'E2E Editor', roleKey: 'content_editor', isActive: false }, headers: { 'X-XSRF-TOKEN': token } })
  await admin.dispose()
  await editor.dispose()
})

test('lead handling: status, assignment, notes, CSV export', async ({ page, request, playwright, baseURL }) => {
  // A fresh database has no leads yet: submit one through the public form API
  const admin = await playwright.request.newContext({ baseURL })
  await apiLogin(admin, ADMIN.email, ADMIN.password)
  if ((await (await admin.get('/api/admin/leads')).json()).items.length === 0) {
    const r = await request.post('/api/public/leads', {
      multipart: {
        type: 'consultation', fullName: 'E2E Lead', company: 'E2E Co', email: 'e2e-lead@example.com', phone: '0900000000',
        message: 'E2E lead for the admin lead handling test.', consent: 'true', renderedAt: String(Date.now() - 10_000),
      },
    })
    expect(r.ok()).toBeTruthy()
  }
  await admin.dispose()
  const noteText = `E2E: đã gọi điện tư vấn ${Date.now().toString(36)}.`
  await login(page, ADMIN.email, ADMIN.password)
  await page.goto('/admin/leads')
  await page.locator('table tbody a').first().click()
  await expect(page.getByText('Lịch sử xử lý')).toBeVisible()
  const statusSel = page.locator('select').filter({ has: page.locator('option[value="contacted"]') }).first()
  const current = await statusSel.inputValue()
  const target = current === 'contacted' ? 'qualified' : 'contacted'
  await statusSel.selectOption(target)
  await page.getByRole('button', { name: 'Cập nhật' }).click()
  await expect(page.getByText('Đã cập nhật lead.')).toBeVisible()
  await page.getByPlaceholder('Ghi chú cuộc gọi, email, kết quả trao đổi...').fill(noteText)
  await page.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(page.getByRole('paragraph').filter({ hasText: noteText })).toBeVisible()
  await expect(page.getByText(`${current} → ${target}`).first()).toBeVisible()
  const csv = await page.request.get('/api/admin/leads/export')
  expect(csv.status()).toBe(200)
  expect(await csv.text()).toContain('Code,Type,Status')
})

test('media upload converts images to WebP', async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password)
  await page.goto('/admin/media')
  // 1x1 PNG
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  await page.locator('input[type=file]').setInputFiles({ name: 'e2e-pixel.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByText('Đã tải lên và tối ưu ảnh (WebP).')).toBeVisible()
  const img = page.locator('img[src$=".webp"]').first()
  await expect(img).toBeVisible()
  const src = await img.getAttribute('src')
  const r = await page.request.get(src!)
  expect(r.headers()['content-type']).toContain('image/webp')
  // Cleanup
  await page.getByText('e2e-pixel.png').first().click()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Xóa' }).click()
})
