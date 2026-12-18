import { test, expect, type Page } from '@playwright/test'

/**
 * Crawls every internal link reachable from /vi and /en (plus sitemap URLs) and checks:
 * HTTP 200, exactly one <h1>, title/description/canonical/hreflang present, no console errors,
 * no Vietnamese text on English pages, and no dead internal links.
 */
const VI_CHARS = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i

async function collectLinks(page: Page) {
  return page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href') || ''))
}

test('all public pages render without errors and without dead links', async ({ page, request, baseURL }) => {
  test.setTimeout(15 * 60_000)
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const fromSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  expect(fromSitemap.length).toBeGreaterThan(60)

  const queue = ['/vi', '/en', ...fromSitemap]
  const seen = new Set<string>()
  const problems: string[] = []
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(`${page.url()}: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`))

  while (queue.length) {
    const path = queue.shift()!
    const key = path.split('#')[0]
    if (seen.has(key)) continue
    seen.add(key)
    if (/\.(pdf|mp4|webm|zip|docx?)$/i.test(key)) {
      // downloadable files (company profile, videos) are checked over HTTP, not rendered
      const r = await request.get(key)
      if (r.status() !== 200) problems.push(`${key} -> HTTP ${r.status()}`)
      continue
    }
    const res = await page.goto(key, { waitUntil: 'networkidle' })
    if (!res || res.status() !== 200) {
      problems.push(`${key} -> HTTP ${res?.status()}`)
      continue
    }
    const h1 = await page.locator('h1').count()
    if (h1 !== 1) problems.push(`${key} -> ${h1} <h1> elements`)
    const head = await page.evaluate(() => ({
      title: document.title,
      desc: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
      hreflang: document.querySelectorAll('link[rel="alternate"][hreflang]').length,
    }))
    if (!head.title || !head.desc || !head.canonical) problems.push(`${key} -> missing SEO head ${JSON.stringify(head)}`)
    if (!key.includes('?') && head.hreflang < 1) problems.push(`${key} -> no hreflang`)
    if (key.startsWith('/en')) {
      const text = await page.locator('main').innerText()
      const bad = text.split('\n').filter((l) => VI_CHARS.test(l))
      if (bad.length) problems.push(`${key} -> Vietnamese text on EN page: ${bad.slice(0, 3).join(' | ')}`)
    }
    for (const href of await collectLinks(page)) {
      if (!href.startsWith('/') || href.startsWith('//')) continue
      if (/^\/(admin|api|media|brand)\b/.test(href) || href.startsWith('/preview')) continue
      const clean = href.split('#')[0]
      if (clean && !seen.has(clean)) queue.push(clean)
    }
  }
  console.log(`Crawled ${seen.size} URLs on ${baseURL}`)
  expect(problems, problems.join('\n')).toEqual([])
  expect(errors, errors.join('\n')).toEqual([])
})

test('unknown URLs return 404 with noindex', async ({ request }) => {
  for (const u of ['/vi/khong-ton-tai', '/en/does-not-exist', '/xx/abc', '/vi/san-pham/khong-co']) {
    const r = await request.get(u)
    expect(r.status(), u).toBe(404)
    expect(await r.text()).toContain('noindex')
  }
})

test('server-rendered SEO head, robots and sitemap', async ({ request }) => {
  const html = await (await request.get('/vi/san-pham/hronline')).text()
  expect(html).toContain('<link rel="canonical"')
  expect(html).toContain('hreflang="en"')
  expect(html).toContain('hreflang="x-default"')
  expect(html).toContain('"@type":"SoftwareApplication"')
  expect(html).toContain('og:title')
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/)
  // Production lists the private paths; staging (Site:AllowIndexing=false) blocks everything
  expect(robots.includes('Disallow: /admin') || /Disallow: \/\s*$/m.test(robots)).toBeTruthy()
  const sm = await (await request.get('/sitemap.xml')).text()
  expect(sm).toContain('xhtml:link')
  expect(sm).not.toContain('mau-du-an') // demo projects never appear
})
