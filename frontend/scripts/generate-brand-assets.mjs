// Renders raster brand assets (PNG) from the vector logo using the pre-installed Chromium.
// Usage: node scripts/generate-brand-assets.mjs   (outputs to public/brand)
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'brand')
const mark = readFileSync(path.join(dir, 'favicon.svg'), 'utf8')
const font = "'Montserrat', 'Inter', 'Segoe UI', Arial, sans-serif"
const fontDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@fontsource-variable')
const face = (family, file, style, range) =>
  `@font-face{font-family:'${family}';font-style:${style};font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(path.join(fontDir, file)).toString('base64')}) format('woff2');${range ? `unicode-range:${range};` : ''}}`
const fontCss = [
  face('Montserrat', 'montserrat/files/montserrat-latin-wght-italic.woff2', 'italic'),
  face('Montserrat', 'montserrat/files/montserrat-latin-wght-normal.woff2', 'normal'),
  face('Inter', 'inter/files/inter-latin-wght-normal.woff2', 'normal'),
  face('Inter', 'inter/files/inter-vietnamese-wght-normal.woff2', 'normal', 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'),
].join('')

const wordmark = (light) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 60" width="100%" height="100%">
  <defs>
    <linearGradient id="ai" x1="0" y1="0" x2="1" y2="0.2"><stop offset="0" stop-color="${light ? '#33CEFF' : '#1F56B8'}"/><stop offset="0.55" stop-color="#00C2FF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient>
    <linearGradient id="wave" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#00C2FF" stop-opacity="0"/><stop offset="0.35" stop-color="#00C2FF"/><stop offset="1" stop-color="#1F56B8" stop-opacity="0.2"/></linearGradient>
  </defs>
  <text x="0" y="40" font-family="${font}" font-weight="800" font-style="italic" font-size="42" letter-spacing="-1.5" fill="${light ? '#fff' : '#0B1F4D'}">xFlow<tspan dx="8" letter-spacing="-1" fill="url(#ai)">AI</tspan></text>
  <path d="M40 50 C 70 40, 95 58, 140 44" fill="none" stroke="url(#wave)" stroke-width="3.2" stroke-linecap="round"/>
</svg>`

const jobs = [
  { file: 'apple-touch-icon.png', w: 180, h: 180, html: `<div style="width:180px;height:180px">${mark.replace('<svg ', '<svg width="180" height="180" ')}</div>` },
  { file: 'icon-192.png', w: 192, h: 192, html: mark.replace('<svg ', '<svg width="192" height="192" ') },
  { file: 'icon-512.png', w: 512, h: 512, html: mark.replace('<svg ', '<svg width="512" height="512" ') },
  { file: 'xflow-ai-logo.png', w: 944, h: 240, transparent: true, html: `<div style="width:944px;height:240px">${wordmark(false)}</div>` },
  {
    file: 'og-default.png', w: 1200, h: 630,
    html: `<div style="width:1200px;height:630px;box-sizing:border-box;padding:84px;font-family:${font};color:#fff;
      background:radial-gradient(900px 500px at 85% -10%, rgba(139,92,246,.45), transparent 60%), radial-gradient(800px 400px at 0% 110%, rgba(0,194,255,.3), transparent 60%), linear-gradient(180deg,#07152F,#0A1E45);display:flex;flex-direction:column;justify-content:space-between">
      <div style="width:420px;height:107px">${wordmark(true)}</div>
      <div>
        <div style="font-size:22px;letter-spacing:.35em;color:#66DAFF;font-weight:700">ENTERPRISE AI PLATFORM</div>
        <div style="margin-top:18px;font-family:Inter,sans-serif;font-size:54px;line-height:1.15;font-weight:800;max-width:960px">Nền tảng phần mềm quản trị doanh nghiệp thế hệ AI</div>
      </div>
      <div style="height:8px;width:260px;border-radius:8px;background:linear-gradient(90deg,#0B3D91,#00C2FF,#8B5CF6)"></div>
    </div>`,
  },
]

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const j of jobs) {
  await page.setViewportSize({ width: j.w, height: j.h })
  await page.setContent(`<html><head><style>${fontCss}</style></head><body style="margin:0;${j.transparent ? 'background:transparent' : ''}">${j.html}</body></html>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(dir, j.file), omitBackground: !!j.transparent, clip: { x: 0, y: 0, width: j.w, height: j.h } })
  console.log('wrote', j.file)
}
await browser.close()
