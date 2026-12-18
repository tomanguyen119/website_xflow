// Generates the images for blog articles (Seed/content/07-08-*.yaml) and customer stories (09-customers-*.yaml).
// Output folder follows the item's `cover` path (/images/blog/... or /images/customers/...):
//   public/images/blog/<name>.webp        language-neutral cover (also used as Open Graph image), 1200x630
//   public/images/blog/<name>-vi.webp     explanatory diagram rendered from the article's `figure` spec (VI)
//   public/images/blog/<name>-en.webp     same diagram in English
// Rendering: HTML/SVG in the pre-installed Chromium -> PNG -> WebP (Python Pillow).
// These are original illustrations/diagrams, never product screenshots.
// Usage: node scripts/generate-blog-images.mjs [name-filter]
import { createRequire } from 'node:module'
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import os from 'node:os'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const yaml = require('js-yaml')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const lucide = require('lucide-react')

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const seedDir = path.join(root, '..', 'backend', 'src', 'XFlow.Api', 'Seed', 'content')
const publicDir = path.join(root, 'public')
const tmpDir = path.join(os.tmpdir(), 'xflow-blog-images')
rmSync(tmpDir, { recursive: true, force: true })
mkdirSync(tmpDir, { recursive: true })

const fontDir = path.join(root, 'node_modules', '@fontsource-variable')
const VI_RANGE = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
const face = (family, file, style, range) =>
  `@font-face{font-family:'${family}';font-style:${style};font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(path.join(fontDir, file)).toString('base64')}) format('woff2');${range ? `unicode-range:${range};` : ''}}`
const fontCss = [
  face('Montserrat', 'montserrat/files/montserrat-latin-wght-normal.woff2', 'normal'),
  face('Montserrat', 'montserrat/files/montserrat-vietnamese-wght-normal.woff2', 'normal', VI_RANGE),
  face('Montserrat', 'montserrat/files/montserrat-latin-wght-italic.woff2', 'italic'),
  face('Inter', 'inter/files/inter-latin-wght-normal.woff2', 'normal'),
  face('Inter', 'inter/files/inter-vietnamese-wght-normal.woff2', 'normal', VI_RANGE),
].join('')

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const icon = (name, size, color, stroke = 1.75) =>
  renderToStaticMarkup(React.createElement(lucide[name] ?? lucide.Sparkles, { size, color, strokeWidth: stroke }))

// Deterministic pseudo-random generator so every article gets a stable, distinct composition.
const rng = (seed) => {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296
}

// Category palettes + related secondary icons
const THEMES = {
  erp: { a: '#0B3D91', b: '#1F56B8', accent: '#00C2FF', icons: ['Boxes', 'Calculator', 'Warehouse', 'Receipt', 'Network'] },
  'business-management': { a: '#0A2E6E', b: '#2346A8', accent: '#38BDF8', icons: ['ChartColumn', 'Wallet', 'Target', 'ClipboardCheck', 'Gauge'] },
  'enterprise-technology': { a: '#0B2A5B', b: '#1E3A8A', accent: '#22D3EE', icons: ['Server', 'Cloud', 'Database', 'Lock', 'Network'] },
  crm: { a: '#14306E', b: '#4338CA', accent: '#00C2FF', icons: ['Handshake', 'Users', 'Target', 'MessageSquare', 'TrendingUp'] },
  hrm: { a: '#123A7A', b: '#3B5BDB', accent: '#5EEAD4', icons: ['Users', 'UserCheck', 'CalendarCheck', 'Award', 'Briefcase'] },
  'construction-technology': { a: '#0B3D91', b: '#1D4ED8', accent: '#FBBF24', icons: ['HardHat', 'Ruler', 'Building2', 'Truck', 'ClipboardCheck'] },
  'real-estate-technology': { a: '#0C3A7D', b: '#2563EB', accent: '#34D399', icons: ['Building2', 'Key', 'Map', 'Home', 'Handshake'] },
  'ai-automation': { a: '#1E1B4B', b: '#4C1D95', accent: '#00C2FF', icons: ['BrainCircuit', 'Bot', 'Sparkles', 'Workflow', 'ScanText'] },
  'digital-transformation': { a: '#0B3D91', b: '#5B21B6', accent: '#00C2FF', icons: ['Compass', 'Layers', 'Route', 'Puzzle', 'Repeat'] },
}

const logo = `<svg viewBox="0 0 236 60" width="150" height="38" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="0.2"><stop offset="0" stop-color="#33CEFF"/><stop offset=".55" stop-color="#00C2FF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient></defs>
  <text x="0" y="40" font-family="Montserrat" font-weight="800" font-style="italic" font-size="42" letter-spacing="-1.5" fill="#fff">xFlow<tspan dx="8" letter-spacing="-1" fill="url(#lg)">AI</tspan></text></svg>`

function coverHtml(item) {
  const th = THEMES[item.theme ?? item.category] ?? THEMES['enterprise-technology']
  const r = rng(item.key)
  const W = 1200, H = 630, cx = 820 + (r() - 0.5) * 60, cy = 315 + (r() - 0.5) * 40
  const sats = th.icons.filter((n) => n !== item.coverIcon).sort(() => r() - 0.5).slice(0, 4)
  const start = r() * Math.PI * 2
  const nodes = sats.map((name, i) => {
    const ang = start + (i * Math.PI * 2) / sats.length + (r() - 0.5) * 0.5
    const rad = 190 + r() * 40
    return { name, x: cx + Math.cos(ang) * rad * 1.25, y: cy + Math.sin(ang) * rad * 0.95 }
  })
  const dots = Array.from({ length: 26 }, () => ({ x: r() * W, y: r() * H, s: 1 + r() * 2.5, o: 0.15 + r() * 0.45 }))
  const lines = nodes.map((n) => `<path d="M${cx},${cy} Q${(cx + n.x) / 2 + (r() - 0.5) * 80},${(cy + n.y) / 2 + (r() - 0.5) * 80} ${n.x},${n.y}" stroke="${th.accent}" stroke-opacity=".45" stroke-width="2" fill="none" stroke-dasharray="${r() > 0.5 ? '6 8' : '0'}"/>`).join('')
  const waves = [0, 1, 2].map((k) => `<path d="M-20 ${470 + k * 38} C 260 ${400 + k * 30 + r() * 40}, 520 ${560 + k * 20}, 1220 ${430 + k * 45}" stroke="url(#wave)" stroke-width="${2.5 - k * 0.6}" fill="none" opacity="${0.75 - k * 0.2}"/>`).join('')
  return `<div style="position:relative;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(135deg, ${th.a} 0%, ${th.b} 62%, #0a1633 100%);font-family:Inter">
    <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px),linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px);background-size:48px 48px;mask-image:radial-gradient(circle at ${cx}px ${cy}px, #000 0%, transparent 70%)"></div>
    <div style="position:absolute;left:${cx - 330}px;top:${cy - 330}px;width:660px;height:660px;border-radius:50%;background:radial-gradient(circle, ${th.accent}55 0%, transparent 62%)"></div>
    <div style="position:absolute;left:-160px;top:-200px;width:620px;height:620px;border-radius:50%;background:radial-gradient(circle, #8B5CF644 0%, transparent 65%)"></div>
    <svg width="${W}" height="${H}" style="position:absolute;inset:0" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="wave" x1="0" x2="1"><stop offset="0" stop-color="#00C2FF" stop-opacity="0"/><stop offset=".4" stop-color="#00C2FF"/><stop offset="1" stop-color="#8B5CF6" stop-opacity=".3"/></linearGradient></defs>
      ${dots.map((d) => `<circle cx="${d.x}" cy="${d.y}" r="${d.s}" fill="#fff" opacity="${d.o}"/>`).join('')}
      ${waves}${lines}
      <circle cx="${cx}" cy="${cy}" r="150" stroke="#fff" stroke-opacity=".18" fill="none"/>
      <circle cx="${cx}" cy="${cy}" r="215" stroke="#fff" stroke-opacity=".1" fill="none" stroke-dasharray="4 10"/>
    </svg>
    <div style="position:absolute;left:${cx - 95}px;top:${cy - 95}px;width:190px;height:190px;border-radius:44px;background:linear-gradient(150deg, rgba(255,255,255,.26), rgba(255,255,255,.07));border:1.5px solid rgba(255,255,255,.35);box-shadow:0 30px 80px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.4);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(6px)">
      ${icon(item.coverIcon, 104, '#ffffff', 1.5)}
    </div>
    ${nodes.map((n) => `<div style="position:absolute;left:${n.x - 38}px;top:${n.y - 38}px;width:76px;height:76px;border-radius:22px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.28);display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,0,0,.25)">${icon(n.name, 38, th.accent, 1.75)}</div>`).join('')}
    <div style="position:absolute;left:64px;top:70px;width:72px;height:6px;border-radius:3px;background:linear-gradient(90deg,#00C2FF,#8B5CF6)"></div>
    <svg width="420" height="420" style="position:absolute;left:-90px;top:120px;opacity:.5" xmlns="http://www.w3.org/2000/svg">${[60, 110, 160, 210].map((rr, i) => `<circle cx="210" cy="210" r="${rr}" fill="none" stroke="#fff" stroke-opacity="${0.16 - i * 0.03}" stroke-width="1.5" ${i % 2 ? 'stroke-dasharray="3 9"' : ''}/>`).join('')}</svg>
    <div style="position:absolute;left:58px;bottom:44px">${logo}</div>
  </div>`
}

function figureHtml(fig, lang, item) {
  const th = THEMES[item.theme ?? item.category] ?? THEMES['enterprise-technology']
  const W = 1200
  const card = 'background:#fff;border:1px solid #E3E9F6;border-radius:22px;box-shadow:0 10px 30px rgba(11,61,145,.08)'
  let inner = ''
  if (fig.type === 'steps') {
    const n = fig.items.length
    const cols = n <= 4 ? n : 3
    inner = `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:22px">${fig.items.map((it, i) => `
      <div style="${card};padding:26px 24px;position:relative">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
          <div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#0B3D91,#1F56B8);color:#fff;font:800 20px Montserrat;display:flex;align-items:center;justify-content:center">${i + 1}</div>
          ${i < n - 1 ? `<div style="flex:1;height:3px;border-radius:2px;background:linear-gradient(90deg,#00C2FF,#8B5CF6);opacity:.55"></div>` : ''}
        </div>
        <div style="font:700 21px/1.3 Montserrat;color:#0B1F4D;margin-bottom:8px">${esc(it.title)}</div>
        <div style="font:400 16.5px/1.5 Inter;color:#475569">${esc(it.text)}</div>
      </div>`).join('')}</div>`
  } else if (fig.type === 'layers') {
    const n = fig.items.length
    inner = `<div style="display:flex;flex-direction:column;gap:14px;align-items:center">${fig.items.map((it, i) => {
      const w = 100 - i * (24 / Math.max(1, n - 1))
      const shade = ['#0B3D91', '#1F56B8', '#2F6FD6', '#3B82F6', '#60A5FA'][Math.min(i, 4)]
      return `<div style="width:${w}%;border-radius:20px;background:linear-gradient(90deg, ${shade}, ${shade}dd);color:#fff;padding:20px 30px;display:flex;align-items:center;gap:24px;box-shadow:0 10px 24px rgba(11,61,145,.15)">
        <div style="font:800 24px Montserrat;opacity:.55;min-width:34px">${String(i + 1).padStart(2, '0')}</div>
        <div><div style="font:700 21px/1.3 Montserrat">${esc(it.title)}</div><div style="font:400 16.5px/1.45 Inter;opacity:.88;margin-top:4px">${esc(it.text)}</div></div>
      </div>`
    }).join('')}</div>`
  } else if (fig.type === 'cycle') {
    const n = fig.items.length, H = 580, cx = W / 2 - 64, cy = H / 2, rx = 360, ry = 205
    const pos = fig.items.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, a } })
    const arcs = pos.map((p, i) => {
      const a1 = p.a + 0.32, a2 = p.a + (2 * Math.PI) / n - 0.32
      const x1 = cx + Math.cos(a1) * rx, y1 = cy + Math.sin(a1) * ry, x2 = cx + Math.cos(a2) * rx, y2 = cy + Math.sin(a2) * ry
      return `<path d="M${x1},${y1} A${rx},${ry} 0 0 1 ${x2},${y2}" stroke="url(#cg)" stroke-width="4" fill="none" marker-end="url(#arr)"/>`
    }).join('')
    inner = `<div style="position:relative;height:${H}px">
      <svg width="${W - 128}" height="${H}" style="position:absolute;inset:0"><defs>
        <linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="#00C2FF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient>
        <marker id="arr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#8B5CF6"/></marker></defs>${arcs}</svg>
      <div style="position:absolute;left:${cx - 120}px;top:${cy - 60}px;width:240px;height:120px;border-radius:60px;background:linear-gradient(135deg,#0B3D91,#1F56B8);display:flex;align-items:center;justify-content:center;box-shadow:0 16px 40px rgba(11,61,145,.3)">${icon(item.coverIcon, 54, '#fff', 1.6)}</div>
      ${pos.map((p, i) => `<div style="position:absolute;left:${p.x - 135}px;top:${p.y - 62}px;width:270px;${card};padding:16px 18px">
        <div style="font:700 18.5px/1.3 Montserrat;color:#0B1F4D"><span style="color:${th.b};margin-right:6px">${i + 1}.</span>${esc(fig.items[i].title)}</div>
        <div style="font:400 15px/1.45 Inter;color:#475569;margin-top:5px">${esc(fig.items[i].text)}</div></div>`).join('')}
    </div>`
  } else if (fig.type === 'compare') {
    // Both columns get equal visual weight: a comparison must not imply a recommendation by styling alone.
    const col = (side, tone) => `<div style="flex:1;${card};padding:30px 30px 26px;border-top:5px solid ${tone}">
      <div style="display:inline-block;font:700 22px Montserrat;color:#fff;background:${tone};padding:10px 18px;border-radius:14px;margin-bottom:20px">${esc(side.title)}</div>
      ${side.points.map((p) => `<div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:14px">
        <div style="flex:none;margin-top:2px">${icon('CircleDot', 22, tone, 2)}</div>
        <div style="font:400 18px/1.45 Inter;color:#1E293B">${esc(p)}</div></div>`).join('')}
    </div>`
    inner = `<div style="display:flex;gap:26px;align-items:stretch">${col(fig.left, '#0B3D91')}
      <div style="flex:none;align-self:center;width:58px;height:58px;border-radius:50%;background:#fff;border:1px solid #E3E9F6;display:flex;align-items:center;justify-content:center;font:800 17px Montserrat;color:#1F56B8;box-shadow:0 8px 20px rgba(11,61,145,.1)">VS</div>
      ${col(fig.right, '#6D28D9')}</div>`
  }
  const darkLogo = logo.replace('fill="#fff"', 'fill="#0B1F4D"').replace('id="lg"', 'id="lg2"').replace('url(#lg)', 'url(#lg2)')
  return `<div id="fig" style="width:${W}px;box-sizing:border-box;padding:56px 64px 40px;background:linear-gradient(180deg,#F5F8FF 0%, #ffffff 100%);font-family:Inter;position:relative;overflow:hidden">
    <div style="position:absolute;right:-140px;top:-160px;width:460px;height:460px;border-radius:50%;background:radial-gradient(circle,#00C2FF22,transparent 65%)"></div>
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px">
      <div style="width:44px;height:44px;border-radius:13px;background:linear-gradient(135deg,#0B3D91,#1F56B8);display:flex;align-items:center;justify-content:center">${icon(item.coverIcon, 24, '#fff', 2)}</div>
      <div style="width:56px;height:5px;border-radius:3px;background:linear-gradient(90deg,#00C2FF,#8B5CF6)"></div>
    </div>
    <div style="font:800 34px/1.25 Montserrat;color:#0B1F4D;letter-spacing:-.5px;margin-bottom:34px;max-width:1000px">${esc(fig.title)}</div>
    ${inner}
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:30px;margin-top:30px;padding-top:20px;border-top:1px solid #E3E9F6">
      <div style="font:italic 400 15.5px/1.5 Inter;color:#64748B;max-width:860px">${esc(fig.caption)}</div>
      <div style="flex:none">${darkLogo.replace('width="150" height="38"', 'width="120" height="30"')}</div>
    </div>
  </div>`
}

const filter = process.argv[2]
const items = readdirSync(seedDir).filter((f) => /^0[789]-.*\.yaml$/.test(f)).sort()
  .flatMap((f) => yaml.load(readFileSync(path.join(seedDir, f), 'utf8')) ?? [])
  .filter((it) => (it?.type === 'post' || it?.type === 'project') && /^\/images\/(blog|customers)\//.test(it.cover ?? '') && it.coverIcon)
  .map((it) => ({ ...it, key: it.key ?? `post-${it.en?.slug}`, name: path.basename(it.cover, '.webp'), dir: path.dirname(it.cover).slice(1) }))
  .filter((it) => !filter || it.name.includes(filter))

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {})
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
const render = async (body, file, selector) => {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${fontCss} *{box-sizing:border-box} body{margin:0}</style></head><body>${body}</body></html>`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  mkdirSync(path.dirname(path.join(tmpDir, file)), { recursive: true })
  const png = path.join(tmpDir, file.replace(/\.webp$/, '.png'))
  if (selector) await page.locator(selector).screenshot({ path: png })
  else await page.screenshot({ path: png, clip: { x: 0, y: 0, width: 1200, height: 630 } })
  return png
}
const pngs = []
for (const it of items) {
  const name = it.name
  pngs.push(await render(coverHtml(it), `${it.dir}/${name}.webp`))
  for (const lang of ['vi', 'en']) {
    const fig = it[lang]?.figure
    if (fig) pngs.push(await render(figureHtml(fig, lang, it), `${it.dir}/${name}-${lang}.webp`, '#fig'))
  }
}
await browser.close()

// PNG -> WebP (quality 82, best compression), written to public/<same relative path>
const py = `import sys, os
from PIL import Image
tmp, out = sys.argv[1], sys.argv[2]
for p in sys.argv[3:]:
    dst = os.path.join(out, os.path.relpath(p, tmp)[:-4] + '.webp')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    Image.open(p).convert('RGB').save(dst, 'WEBP', quality=82, method=6)
`
writeFileSync(path.join(tmpDir, 'conv.py'), py)
execFileSync('python3', [path.join(tmpDir, 'conv.py'), tmpDir, publicDir, ...pngs], { stdio: 'inherit' })
console.log(`Generated ${pngs.length} images for ${items.length} articles in ${path.relative(root, publicDir)}/images`)
