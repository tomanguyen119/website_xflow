// Generates the xFlow AI company profile ("Hồ sơ năng lực") as print-ready A4 PDFs:
//   public/downloads/xflow-ai-ho-so-nang-luc.pdf   (Vietnamese)
//   public/downloads/xflow-ai-company-profile.pdf  (English)
// Content comes from the seed content (Seed/content/*.yaml), the customer story list (backend/tools/customers/stories.tsv)
// and a small set of verified facts below (HrOnline figures, awards, CEO bio). Nothing else may be added here:
// no invented numbers, clients, awards or certifications.
// Contact details are NOT hard-coded: they are read from the CMS settings through the public API at generation time
// (API_URL, default http://localhost:5080). Empty settings are omitted; if the API is down the PDF is built without them.
// Rendering: HTML in the pre-installed Chromium (Playwright) -> page.pdf(). Images are embedded as data URIs;
// photos are re-encoded to JPEG with Python Pillow to keep the PDFs small.
// Usage: node scripts/generate-company-profile.mjs [vi|en]
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const yaml = require('js-yaml')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const lucide = require('lucide-react')

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const seedDir = path.join(root, '..', 'backend', 'src', 'XFlow.Api', 'Seed', 'content')
const storiesFile = path.join(root, '..', 'backend', 'tools', 'customers', 'stories.tsv')
const publicDir = path.join(root, 'public')
const outDir = path.join(publicDir, 'downloads')
const API_URL = (process.env.API_URL || 'http://localhost:5080').replace(/\/$/, '')
const YEAR = 2026
const OUTPUT = { vi: 'xflow-ai-ho-so-nang-luc.pdf', en: 'xflow-ai-company-profile.pdf' }

// ---------- fonts / helpers (same technique as generate-blog-images.mjs) ----------
const fontDir = path.join(root, 'node_modules', '@fontsource-variable')
const VI_RANGE = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
const face = (family, file, style, range) =>
  `@font-face{font-family:'${family}';font-style:${style};font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(path.join(fontDir, file)).toString('base64')}) format('woff2');${range ? `unicode-range:${range};` : ''}}`
const fontCss = [
  face('Montserrat', 'montserrat/files/montserrat-latin-wght-normal.woff2', 'normal'),
  face('Montserrat', 'montserrat/files/montserrat-vietnamese-wght-normal.woff2', 'normal', VI_RANGE),
  face('Montserrat', 'montserrat/files/montserrat-latin-wght-italic.woff2', 'italic'),
  face('Montserrat', 'montserrat/files/montserrat-vietnamese-wght-italic.woff2', 'italic', VI_RANGE),
  face('Inter', 'inter/files/inter-latin-wght-normal.woff2', 'normal'),
  face('Inter', 'inter/files/inter-vietnamese-wght-normal.woff2', 'normal', VI_RANGE),
].join('')

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const pascal = (n) => String(n || '').split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
const icon = (name, size, color, stroke = 1.75) => {
  const comp = lucide[pascal(name)] ?? lucide[name]
  if (!comp) console.warn(`  ! unknown icon "${name}", using Sparkles`)
  return renderToStaticMarkup(React.createElement(comp ?? lucide.Sparkles, { size, color, strokeWidth: stroke }))
}

// Photos -> JPEG data URI (downscaled). Logos stay in their original WebP (tiny, white background).
const PY_JPEG = `import sys,io,base64
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB'); w=int(sys.argv[2])
if im.width>w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
b=io.BytesIO(); im.save(b,'JPEG',quality=int(sys.argv[3]),optimize=True,progressive=True); sys.stdout.write(base64.b64encode(b.getvalue()).decode())`
const photo = (rel, maxW = 1200, q = 84) =>
  `data:image/jpeg;base64,${execFileSync('python3', ['-I', '-c', PY_JPEG, path.join(publicDir, rel), String(maxW), String(q)], { maxBuffer: 64 << 20 }).toString()}`
const raw = (rel) => {
  const ext = path.extname(rel).slice(1).toLowerCase()
  const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
  return `data:${mime};base64,${readFileSync(path.join(publicDir, rel)).toString('base64')}`
}

// ---------- verified facts (see the media brief; do not extend without a source) ----------
const FACTS = {
  vi: {
    stats: [
      { value: '5.000+', label: 'Khách hàng tin dùng', icon: 'users' },
      { value: '100+', label: 'Tính năng', icon: 'layout-grid' },
      { value: '150+', label: 'Lĩnh vực hoạt động', icon: 'layers' },
      { value: '2016', label: 'Năm ra đời, liên tục phát triển', icon: 'flag' },
    ],
    statsNote: 'Số liệu do nền tảng HrOnline công bố.',
    ceo: {
      name: 'Nguyễn Thành Danh',
      role: 'Founder & CEO',
      facts: [
        { icon: 'graduation-cap', text: 'Kỹ sư Khoa học Máy tính, Trường Đại học Bách khoa TP.HCM' },
        { icon: 'briefcase', text: 'Hơn 15 năm kinh nghiệm về hệ thống ERP' },
        { icon: 'building-2', text: 'Đã triển khai ERP cho nhiều doanh nghiệp lớn' },
      ],
      erpClients: ['An Gia', 'Thuận Việt', 'Cienco6', 'Takako', 'Khải Hoàn Land', 'TTCL', 'Vissan', 'InHolding', 'Gem Center'],
    },
    stories: {
      'gas-south': 'Gas South', 'vt-healthcare': 'VT Healthcare', 'white-palace': 'White Palace', 'jumbo-seafood': 'Jumbo Seafood',
      'lucky-zone': 'Lucky Zone', 'ttcl-vietnam': 'TTCL Việt Nam', 'pi-group': 'Pi Group', 'ql-vietnam': 'QL Vietnam', 'sushi-tei': 'Sushi Tei',
      'karaoke-pattaya': 'Karaoke Pattaya', tenpao: 'TenPao', 'anymind-group': 'AnyMind Group', vissan: 'Vissan', 'phin-deli': 'Phin Deli',
      'gemini-coffee': 'Gemini Coffee', 'pv-coating': 'PVCOATING', 'cuong-thinh': 'Cường Thịnh Corp', 'phu-quoc-tours': 'Phu Quoc Tours',
      'khanh-an-law': 'Khánh An Law', 'nha-do': 'Nhà Đỏ', 'minh-khang': 'Minh Khang', 'an-binh-security': 'Bảo vệ An Bình',
    },
  },
  en: {
    stats: [
      { value: '5,000+', label: 'Customers', icon: 'users' },
      { value: '100+', label: 'Features', icon: 'layout-grid' },
      { value: '150+', label: 'Industries served', icon: 'layers' },
      { value: '2016', label: 'Founded, in continuous development', icon: 'flag' },
    ],
    statsNote: 'Figures published by the HrOnline platform.',
    ceo: {
      name: 'Nguyen Thanh Danh',
      role: 'Founder & CEO',
      facts: [
        { icon: 'graduation-cap', text: 'Computer Science engineer, Ho Chi Minh City University of Technology' },
        { icon: 'briefcase', text: '15+ years of experience in ERP systems' },
        { icon: 'building-2', text: 'ERP rollouts for many large enterprises' },
      ],
      erpClients: ['An Gia', 'Thuan Viet', 'Cienco6', 'Takako', 'Khai Hoan Land', 'TTCL', 'Vissan', 'InHolding', 'Gem Center'],
    },
    stories: {
      'gas-south': 'Gas South', 'vt-healthcare': 'VT Healthcare', 'white-palace': 'White Palace', 'jumbo-seafood': 'Jumbo Seafood',
      'lucky-zone': 'Lucky Zone', 'ttcl-vietnam': 'TTCL Vietnam', 'pi-group': 'Pi Group', 'ql-vietnam': 'QL Vietnam', 'sushi-tei': 'Sushi Tei',
      'karaoke-pattaya': 'Karaoke Pattaya', tenpao: 'TenPao', 'anymind-group': 'AnyMind Group', vissan: 'Vissan', 'phin-deli': 'Phin Deli',
      'gemini-coffee': 'Gemini Coffee', 'pv-coating': 'PVCOATING', 'cuong-thinh': 'Cuong Thinh Corp', 'phu-quoc-tours': 'Phu Quoc Tours',
      'khanh-an-law': 'Khanh An Law', 'nha-do': 'Nha Do', 'minh-khang': 'Minh Khang', 'an-binh-security': 'An Binh Security',
    },
  },
}

const L = {
  vi: {
    docTitle: 'Hồ sơ năng lực', cover1: 'HỒ SƠ NĂNG LỰC', cover2: 'COMPANY PROFILE', footer: `Hồ sơ năng lực ${YEAR}`,
    coverLead: 'Nền tảng phần mềm quản trị doanh nghiệp, ERP chuyên ngành, AI Automation và phần mềm thiết kế riêng.',
    contents: 'Nội dung',
    sAbout: 'Giới thiệu', sValues: 'Giá trị & năng lực', sLead: 'Lãnh đạo', sNumbers: 'Thành tựu', sEco: 'Hệ sinh thái sản phẩm',
    sSol: 'Giải pháp & ngành nghề', sAwards: 'Giải thưởng', sClients: 'Khách hàng', sProcess: 'Phương pháp triển khai', sContact: 'Liên hệ',
    officeCaption: 'Đội ngũ xFlow AI tại văn phòng',
    capTitle: 'Năng lực công nghệ',
    leadEyebrow: 'LÃNH ĐẠO', ceoErp: 'Một số doanh nghiệp đã triển khai ERP', ceoDirection: 'Định hướng phát triển',
    numEyebrow: 'HRONLINE QUA CÁC CON SỐ', numTitle: 'Nền tảng được kiểm chứng qua thời gian', journey: 'Hành trình phát triển',
    ecoEyebrow: 'XFLOW AI ECOSYSTEM', modules: 'phân hệ', problems: 'Bài toán', features: 'Các phân hệ', forWho: 'Phù hợp với',
    solEyebrow: 'GIẢI PHÁP', solTitle: 'Giải pháp cho doanh nghiệp', indEyebrow: 'NGÀNH NGHỀ', indTitle: 'Giải pháp theo ngành',
    awardsEyebrow: 'GIẢI THƯỞNG',
    clientsEyebrow: 'KHÁCH HÀNG', clientsTitle: 'Khách hàng tiêu biểu',
    clientsSub: 'Một số doanh nghiệp sử dụng nền tảng quản lý nhân sự HrOnline.',
    moreClients: ['5.000+', 'khách hàng tin dùng HrOnline'],
    storiesTitle: 'Câu chuyện khách hàng', storiesSub: 'Các câu chuyện triển khai HrOnline được giới thiệu trên website xFlow AI.',
    processPhil: 'Triết lý phát triển',
    contactTitle: 'Cùng xFlow AI xây dựng hệ thống quản trị cho giai đoạn phát triển tiếp theo',
    contactLead: 'Liên hệ xFlow AI để được tư vấn',
    contactSub: 'Chuyên viên xFlow AI sẽ cùng anh/chị phân tích nhu cầu và đề xuất phương án triển khai phù hợp.',
    consult: 'Đăng ký tư vấn', consultPath: '/vi/dang-ky-tu-van',
    fields: { company_legal_name: 'Công ty', address: 'Địa chỉ', hotline: 'Hotline', contact_phone: 'Điện thoại', zalo_phone: 'Zalo', contact_email: 'Email', sales_email: 'Email kinh doanh', website_url: 'Website', business_hours: 'Giờ làm việc', tax_code: 'Mã số thuế' },
    page: 'Trang',
  },
  en: {
    docTitle: 'Company profile', cover1: 'COMPANY PROFILE', cover2: 'ERP · AI AUTOMATION · CUSTOM SOFTWARE', footer: `Company profile ${YEAR}`,
    coverLead: 'Enterprise management platforms, industry ERP, AI automation and custom enterprise software.',
    contents: 'Contents',
    sAbout: 'About us', sValues: 'Values & capabilities', sLead: 'Leadership', sNumbers: 'Track record', sEco: 'Product ecosystem',
    sSol: 'Solutions & industries', sAwards: 'Awards', sClients: 'Customers', sProcess: 'Delivery approach', sContact: 'Contact',
    officeCaption: 'The xFlow AI team at the office',
    capTitle: 'Technology capabilities',
    leadEyebrow: 'LEADERSHIP', ceoErp: 'Selected ERP rollouts', ceoDirection: 'Direction',
    numEyebrow: 'HRONLINE IN NUMBERS', numTitle: 'A platform proven over time', journey: 'Our journey',
    ecoEyebrow: 'XFLOW AI ECOSYSTEM', modules: 'modules', problems: 'Challenges', features: 'Modules', forWho: 'Built for',
    solEyebrow: 'SOLUTIONS', solTitle: 'Solutions for enterprises', indEyebrow: 'INDUSTRIES', indTitle: 'Industry solutions',
    awardsEyebrow: 'AWARDS',
    clientsEyebrow: 'CUSTOMERS', clientsTitle: 'Selected customers',
    clientsSub: 'Some of the organizations using the HrOnline HR management platform.',
    moreClients: ['5,000+', 'customers trust HrOnline'],
    storiesTitle: 'Customer stories', storiesSub: 'HrOnline implementation stories featured on the xFlow AI website.',
    processPhil: 'How we build',
    contactTitle: 'Build the management system for your next stage of growth with xFlow AI',
    contactLead: 'Contact xFlow AI for a consultation',
    contactSub: 'An xFlow AI specialist will analyze your needs with you and recommend the right implementation approach.',
    consult: 'Request a consultation', consultPath: '/en/consultation',
    fields: { company_legal_name: 'Company', address: 'Address', hotline: 'Hotline', contact_phone: 'Phone', zalo_phone: 'Zalo', contact_email: 'Email', sales_email: 'Sales email', website_url: 'Website', business_hours: 'Business hours', tax_code: 'Tax code' },
    page: 'Page',
  },
}

// ---------- content from the seed ----------
const load = (f) => yaml.load(readFileSync(path.join(seedDir, f), 'utf8'))
const seed = {
  home: load('01-home.yaml'), pages: load('02-pages.yaml'), products: load('04-products.yaml'),
  solutions: load('05-solutions.yaml'), industries: load('06-industries.yaml'),
}
const stories = readFileSync(storiesFile, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
  const c = l.split('\t')
  return { name: c[1], vi: c[7], en: c[8] }
})
const sec = (item, lang, pred) => item[lang].sections.find(pred)

function contentFor(lang) {
  const about = seed.pages.find((p) => p.key === 'about')
  const productsPage = seed.pages.find((p) => p.key === 'products')
  const aboutSections = about[lang].sections
  const features = aboutSections.filter((s) => s.type === 'features')
  return {
    about: {
      hero: sec(about, lang, (s) => s.type === 'hero'),
      split: aboutSections.find((s) => s.type === 'split' && s.visual === 'dashboard'),
      vision: features[0], values: features[1], capabilities: features[2], awards: features[3], philosophy: features[4],
      leadership: aboutSections.find((s) => s.type === 'split' && s.eyebrow === 'LEADERSHIP'),
      timeline: sec(about, lang, (s) => s.type === 'steps'),
      cta: sec(about, lang, (s) => s.type === 'cta'),
    },
    ecosystem: {
      hero: sec(productsPage, lang, (s) => s.type === 'hero'),
      why: sec(productsPage, lang, (s) => s.type === 'features'),
    },
    products: [...seed.products].sort((a, b) => a.sort - b.sort).map((p) => ({
      key: p.key, icon: p.icon, color: p.color, title: p[lang].title, subtitle: p[lang].subtitle, summary: p[lang].summary,
      hero: sec(p, lang, (s) => s.type === 'hero'),
      problems: sec(p, lang, (s) => s.type === 'features' && s.variant === 'compact'),
      modules: sec(p, lang, (s) => s.type === 'checklist'),
      users: sec(p, lang, (s) => s.type === 'features' && s.variant === 'cards'),
    })),
    solutions: ['enterprise-erp', 'custom-software', 'ai-automation', 'digital-transformation'].map((k) => seed.solutions.find((s) => s.key === k))
      .map((s) => ({ icon: s.icon, color: s.color, title: s[lang].title, subtitle: s[lang].subtitle, summary: s[lang].summary })),
    industries: [...seed.industries].sort((a, b) => a.sort - b.sort)
      .map((s) => ({ icon: s.icon, title: s[lang].title, subtitle: s[lang].subtitle, summary: s[lang].summary })),
    process: sec(seed.home.find((h) => h.key === 'home'), lang, (s) => s.type === 'steps'),
  }
}

// ---------- CMS settings ----------
async function loadSettings(lang) {
  try {
    const res = await fetch(`${API_URL}/api/public/bootstrap?lang=${lang}`, { signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const body = await res.json()
    return body.settings ?? {}
  } catch (e) {
    console.warn(`  ! CMS API not reachable (${API_URL}): ${e.message}. Building the ${lang.toUpperCase()} profile without contact details.`)
    return null
  }
}

// ---------- design primitives ----------
const W = 794, H = 1123 // A4 at 96 dpi
const C = { navy: '#0B3D91', cyan: '#00C2FF', violet: '#8B5CF6', light: '#F5F8FF', ink: '#0F172A', body: '#475569', muted: '#64748B', line: '#E3E9F6', deep: '#0B1F4D' }
const GRAD = `linear-gradient(90deg, ${C.cyan}, ${C.violet})`

// White "xFlow" + gradient "AI" wordmark for dark pages. Pre-rendered to a transparent PNG (see renderWordmark),
// because gradient-filled text does not survive Chromium's PDF output reliably.
let wordmarkLight = ''
const wordmark = (h = 40) => `<img src="${wordmarkLight}" style="height:${h}px;display:block">`
async function renderWordmark(browser) {
  const page = await browser.newPage({ deviceScaleFactor: 3 })
  await page.setContent(`<html><head><style>${fontCss} body{margin:0;background:transparent}</style></head><body>
    <div id="wm" style="display:inline-block;padding:4px 10px 10px 4px;font:italic 800 120px/1 Montserrat;letter-spacing:-4px;white-space:nowrap">
    <span style="color:#fff">xFlow</span><span style="margin-left:22px;letter-spacing:-3px;padding-right:8px;background:linear-gradient(100deg,#33CEFF 0%,#00C2FF 45%,#8B5CF6 100%);-webkit-background-clip:text;background-clip:text;color:transparent">AI</span></div></body></html>`)
  await page.evaluate(() => document.fonts.ready)
  const buf = await page.locator('#wm').screenshot({ omitBackground: true })
  await page.close()
  return `data:image/png;base64,${buf.toString('base64')}`
}

const eyebrow = (t, light = false) =>
  `<div class="eyebrow" style="color:${light ? '#7DDCFF' : C.navy}"><span class="bar"></span>${esc(t)}</div>`
const h2 = (t, light = false, size = 28) => `<h2 style="font-size:${size}px;color:${light ? '#fff' : C.deep}">${esc(t)}</h2>`
const lead = (t, light = false) => (t ? `<p class="lead" style="color:${light ? 'rgba(255,255,255,.82)' : C.body}">${esc(t)}</p>` : '')
const iconTile = (name, size = 40, bg = `linear-gradient(135deg, ${C.navy}, #1F56B8)`, color = '#fff', radius = 12) =>
  `<div style="flex:none;width:${size}px;height:${size}px;border-radius:${radius}px;background:${bg};display:flex;align-items:center;justify-content:center">${icon(name, Math.round(size * 0.5), color, 1.9)}</div>`
const paragraphs = (body, style = '') =>
  String(body || '').trim().split(/\n\s*\n/).map((p) => `<p style="margin:0 0 12px;${style}">${esc(p.trim())}</p>`).join('')

function shell({ n, total, lang, section, body, bg = '#fff' }) {
  const t = L[lang]
  return `<section class="page" style="background:${bg}">
    <div class="hdr">
      <div style="height:22px">${wordmarkDark}</div>
      <div class="hdr-sec">${esc(section)}</div>
    </div>
    <div class="hdr-line"></div>
    <div class="content">${body}</div>
    <div class="ftr">
      <div>xFlow AI · ${esc(t.footer)}</div>
      <div class="pg"><span style="color:${C.navy};font-weight:700">${String(n).padStart(2, '0')}</span> / ${String(total).padStart(2, '0')}</div>
    </div>
  </section>`
}
let wordmarkDark = ''

// Decorative orbit graphic: central tile with satellite icons (abstract, no product screenshots).
function orbit(cx, cy, centerIcon, sats, r = 150) {
  const nodes = sats.map((s, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / sats.length + 0.35
    return { ...s, x: cx + Math.cos(a) * r * 1.18, y: cy + Math.sin(a) * r }
  })
  return `<svg width="${W}" height="${H}" style="position:absolute;inset:0" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="og" x1="0" x2="1"><stop offset="0" stop-color="#00C2FF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient></defs>
      <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.18}" ry="${r}" stroke="#fff" stroke-opacity=".16" fill="none"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.6}" ry="${r * 1.36}" stroke="#fff" stroke-opacity=".09" fill="none" stroke-dasharray="4 10"/>
      ${nodes.map((nd) => `<path d="M${cx},${cy} L${nd.x},${nd.y}" stroke="url(#og)" stroke-opacity=".55" stroke-width="1.6" stroke-dasharray="5 7"/>`).join('')}
    </svg>
    <div style="position:absolute;left:${cx - 66}px;top:${cy - 66}px;width:132px;height:132px;border-radius:34px;background:linear-gradient(150deg, rgba(255,255,255,.28), rgba(255,255,255,.07));border:1.5px solid rgba(255,255,255,.38);box-shadow:0 30px 70px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.4);display:flex;align-items:center;justify-content:center">${icon(centerIcon, 64, '#fff', 1.5)}</div>
    ${nodes.map((nd) => `<div style="position:absolute;left:${nd.x - 34}px;top:${nd.y - 34}px;width:68px;height:68px;border-radius:20px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.3);display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,0,0,.25)">${icon(nd.icon, 32, nd.color || C.cyan, 1.75)}</div>
      ${nd.label ? `<div style="position:absolute;left:${nd.x - 70}px;top:${nd.y + 40}px;width:140px;text-align:center;font:700 12px Montserrat;color:#fff;letter-spacing:.2px">${esc(nd.label)}</div>` : ''}`).join('')}`
}

const darkBg = `linear-gradient(150deg, #0A2E6E 0%, ${C.navy} 38%, #1E3A8A 70%, #2A1F6B 100%)`
const darkDecor = (gx, gy) => `
  <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.055) 1px, transparent 1px),linear-gradient(90deg, rgba(255,255,255,.055) 1px, transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(circle at ${gx}px ${gy}px, #000 0%, transparent 62%)"></div>
  <div style="position:absolute;left:${gx - 380}px;top:${gy - 380}px;width:760px;height:760px;border-radius:50%;background:radial-gradient(circle, ${C.cyan}44 0%, transparent 62%)"></div>
  <div style="position:absolute;left:-220px;bottom:-260px;width:700px;height:700px;border-radius:50%;background:radial-gradient(circle, ${C.violet}55 0%, transparent 64%)"></div>`

// ---------- pages ----------
function coverPage(lang, data) {
  const t = L[lang]
  const sats = data.products.map((p) => ({ icon: p.icon, color: '#fff', label: p.title }))
  return `<section class="page" style="background:${darkBg}">
    ${darkDecor(560, 470)}
    ${orbit(560, 470, 'workflow', sats, 135)}
    <div style="position:absolute;left:64px;top:64px">${wordmark(52)}</div>
    <div style="position:absolute;right:64px;top:80px;font:600 11px Inter;letter-spacing:3px;color:rgba(255,255,255,.7)">ENTERPRISE AI PLATFORM</div>
    <div style="position:absolute;left:64px;right:64px;top:760px">
      <div style="width:72px;height:6px;border-radius:3px;background:${GRAD};margin-bottom:26px"></div>
      <div style="font:800 52px/1.05 Montserrat;color:#fff;letter-spacing:-.5px">${esc(t.cover1)}</div>
      <div style="font:700 17px Montserrat;color:#7DDCFF;letter-spacing:6px;margin-top:14px">${esc(t.cover2)}</div>
      <p style="font:400 15px/1.6 Inter;color:rgba(255,255,255,.82);max-width:520px;margin:22px 0 0">${esc(t.coverLead)}</p>
    </div>
    <div style="position:absolute;left:64px;right:64px;bottom:52px;display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid rgba(255,255,255,.2);padding-top:18px">
      <div style="font:600 11.5px Inter;color:rgba(255,255,255,.75);letter-spacing:.4px">${data.products.map((p) => esc(p.title)).join('<span style="color:#7DDCFF;margin:0 10px">•</span>')}</div>
      <div style="font:800 30px Montserrat;color:#fff">${YEAR}</div>
    </div>
  </section>`
}

function aboutPage(lang, data, img) {
  const a = data.about
  const vm = a.vision.items
  return `${eyebrow(a.hero.eyebrow)}
    ${h2(a.hero.title, false, 27)}
    ${lead(a.hero.subtitle)}
    <div style="display:grid;grid-template-columns:1.05fr 1fr;gap:28px;margin-top:22px;align-items:start">
      <div style="font:400 13px/1.65 Inter;color:${C.body}">
        <div style="font:700 16px/1.35 Montserrat;color:${C.deep};margin-bottom:12px">${esc(a.split.title)}</div>
        ${paragraphs(a.split.body)}
      </div>
      <figure style="margin:0">
        <img src="${img.office}" style="width:100%;height:290px;object-fit:cover;border-radius:18px;display:block;box-shadow:0 14px 34px rgba(11,61,145,.18)">
        <figcaption style="font:500 11px Inter;color:${C.muted};margin-top:8px;display:flex;align-items:center;gap:6px">${icon('camera', 13, C.muted)}${esc(L[lang].officeCaption)}</figcaption>
      </figure>
    </div>
    <div style="margin-top:26px">${eyebrow(a.vision.eyebrow)}${h2(a.vision.title, false, 22)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:16px">
      ${vm.map((it, i) => `<div style="border-radius:20px;padding:24px 24px 22px;${i === 0 ? `background:${darkBg};color:#fff` : `background:${C.light};border:1px solid ${C.line}`}">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${iconTile(it.icon, 42, i === 0 ? 'rgba(255,255,255,.14)' : `linear-gradient(135deg, ${C.navy}, #1F56B8)`)}
        <div style="font:800 19px Montserrat;color:${i === 0 ? '#fff' : C.deep}">${esc(it.title)}</div></div>
        <div style="font:400 13.5px/1.6 Inter;color:${i === 0 ? 'rgba(255,255,255,.86)' : C.body}">${esc(it.description)}</div>
      </div>`).join('')}
    </div>`
}

function valuesPage(lang, data) {
  const a = data.about
  return `${eyebrow(a.values.eyebrow)}${h2(a.values.title)}
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px">
      ${a.values.items.map((it) => `<div class="card" style="padding:16px 16px 14px">
        ${iconTile(it.icon, 38)}
        <div style="font:700 14px/1.3 Montserrat;color:${C.deep};margin:10px 0 5px">${esc(it.title)}</div>
        <div style="font:400 12px/1.55 Inter;color:${C.body}">${esc(it.description)}</div></div>`).join('')}
    </div>
    <div style="margin-top:24px">${eyebrow(a.capabilities.eyebrow)}${h2(a.capabilities.title)}${lead(a.capabilities.subtitle)}</div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">
      ${a.capabilities.items.map((it, i) => `<div style="display:flex;gap:16px;align-items:flex-start;border-radius:18px;padding:14px 20px;background:${C.light};border:1px solid ${C.line}">
        <div style="flex:none;font:800 28px Montserrat;color:${C.cyan};width:44px">${String(i + 1).padStart(2, '0')}</div>
        ${iconTile(it.icon, 40)}
        <div><div style="font:700 15.5px Montserrat;color:${C.deep};margin-bottom:5px">${esc(it.title)}</div>
        <div style="font:400 12.5px/1.6 Inter;color:${C.body}">${esc(it.description)}</div></div></div>`).join('')}
    </div>`
}

function leaderPage(lang, data, img) {
  const f = FACTS[lang].ceo
  const t = L[lang]
  const direction = String(data.about.leadership.body || '').trim().split(/\n\s*\n/)
  return `${eyebrow(t.leadEyebrow)}
    <div style="display:grid;grid-template-columns:330px 1fr;gap:34px;margin-top:8px;align-items:start">
      <div style="position:relative;border-radius:26px;overflow:hidden;background:linear-gradient(180deg,#EEF4FF,#fff);border:1px solid ${C.line};height:470px">
        <img src="${img.ceo}" style="position:absolute;left:0;right:0;bottom:0;width:100%;height:100%;object-fit:cover;object-position:center top">
        <div style="position:absolute;left:0;right:0;bottom:0;height:6px;background:${GRAD}"></div>
      </div>
      <div>
        <div style="font:800 32px/1.15 Montserrat;color:${C.deep};margin-top:6px">${esc(f.name)}</div>
        <div style="display:inline-block;margin-top:10px;padding:6px 14px;border-radius:999px;background:${C.navy};color:#fff;font:700 12px Montserrat;letter-spacing:1px">${esc(f.role.toUpperCase())}</div>
        <div style="display:flex;flex-direction:column;gap:14px;margin-top:26px">
          ${f.facts.map((x) => `<div style="display:flex;gap:14px;align-items:center">${iconTile(x.icon, 42, C.light, C.navy)}<div style="font:600 14px/1.45 Inter;color:${C.ink}">${esc(x.text)}</div></div>`).join('')}
        </div>
        <div style="margin-top:28px;font:700 12px Montserrat;letter-spacing:1.5px;color:${C.navy};text-transform:uppercase">${esc(t.ceoErp)}</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
          ${f.erpClients.map((c) => `<span style="padding:7px 13px;border-radius:10px;background:#fff;border:1px solid ${C.line};box-shadow:0 4px 12px rgba(11,61,145,.06);font:600 12.5px Inter;color:${C.deep}">${esc(c)}</span>`).join('')}
        </div>
      </div>
    </div>
    <div style="margin-top:30px;border-radius:22px;padding:30px 34px;background:${darkBg};color:#fff;position:relative;overflow:hidden">
      <div style="position:absolute;right:-60px;top:-60px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle, ${C.cyan}44, transparent 65%)"></div>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">${icon('compass', 22, C.cyan)}<div style="font:700 13px Montserrat;letter-spacing:1.5px;text-transform:uppercase;color:#7DDCFF">${esc(t.ceoDirection)}</div></div>
      <div style="font:400 14.5px/1.75 Inter;color:rgba(255,255,255,.9);position:relative">${direction.map((p) => `<p style="margin:0 0 10px">${esc(p.trim())}</p>`).join('')}</div>
    </div>`
}

function numbersPage(lang, data) {
  const t = L[lang]
  const tl = data.about.timeline
  return `${eyebrow(t.numEyebrow)}${h2(t.numTitle)}${lead(tl.subtitle)}
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:22px">
      ${FACTS[lang].stats.map((s, i) => `<div style="border-radius:20px;padding:22px 18px;${i === 0 ? `background:${darkBg}` : `background:${C.light};border:1px solid ${C.line}`}">
        ${icon(s.icon, 24, i === 0 ? C.cyan : C.navy, 1.9)}
        <div style="font:800 36px/1 Montserrat;margin:14px 0 8px;color:${i === 0 ? '#fff' : C.navy}">${esc(s.value)}</div>
        <div style="font:600 12.5px/1.4 Inter;color:${i === 0 ? 'rgba(255,255,255,.85)' : C.body}">${esc(s.label)}</div></div>`).join('')}
    </div>
    <div style="font:400 11px Inter;color:${C.muted};margin-top:10px">${esc(FACTS[lang].statsNote)}</div>
    <div style="margin-top:34px">${eyebrow(tl.eyebrow)}${h2(tl.title, false, 22)}</div>
    <div style="position:relative;margin-top:22px;padding-left:8px">
      <div style="position:absolute;left:61px;top:10px;bottom:10px;width:3px;border-radius:2px;background:linear-gradient(180deg, ${C.cyan}, ${C.violet})"></div>
      ${tl.items.map((it) => `<div style="display:flex;gap:22px;align-items:flex-start;margin-bottom:16px;position:relative">
        <div style="flex:none;width:44px;text-align:right;font:800 15px Montserrat;color:${C.navy};padding-top:12px">${esc(it.subtitle)}</div>
        <div style="flex:none;width:24px;height:24px;border-radius:50%;background:#fff;border:3px solid ${C.cyan};margin-top:10px;position:relative;z-index:1;box-shadow:0 0 0 5px #fff"></div>
        <div class="card" style="flex:1;padding:13px 18px;display:flex;gap:14px;align-items:center">
          ${iconTile(it.icon, 36)}
          <div><div style="font:700 14px Montserrat;color:${C.deep};margin-bottom:3px">${esc(it.title)}</div>
          <div style="font:400 12px/1.5 Inter;color:${C.body}">${esc(it.description)}</div></div></div>
      </div>`).join('')}
    </div>`
}

function ecosystemPage(lang, data) {
  const e = data.ecosystem
  const t = L[lang]
  return `${eyebrow(e.hero.eyebrow)}${h2(e.hero.title)}${lead(e.hero.subtitle)}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:22px">
      ${data.products.map((p) => `<div class="card" style="padding:0;overflow:hidden">
        <div style="height:6px;background:${p.color}"></div>
        <div style="padding:20px 20px 18px">
          <div style="display:flex;align-items:center;gap:12px">${iconTile(p.icon, 44, `linear-gradient(135deg, ${p.color}, ${p.color}cc)`)}
            <div><div style="font:800 20px Montserrat;color:${C.deep}">${esc(p.title)}</div>
            <div style="font:700 9.5px Inter;letter-spacing:1.4px;color:${p.color}">${esc(p.subtitle)}</div></div></div>
          <div style="font:400 12.5px/1.55 Inter;color:${C.body};margin-top:12px;min-height:78px">${esc(p.summary)}</div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:10px;font:700 12px Montserrat;color:${C.navy}">${icon('layout-grid', 14, C.navy)}${p.modules.items.length} ${esc(t.modules)}</div>
        </div></div>`).join('')}
    </div>
    <div style="margin-top:28px">${eyebrow(e.why.eyebrow)}${h2(e.why.title, false, 22)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px">
      ${e.why.items.map((it) => `<div style="display:flex;gap:14px;align-items:flex-start;padding:14px 16px;border-radius:16px;background:${C.light};border:1px solid ${C.line}">
        ${iconTile(it.icon, 36)}<div><div style="font:700 13.5px Montserrat;color:${C.deep};margin-bottom:4px">${esc(it.title)}</div>
        <div style="font:400 11.8px/1.5 Inter;color:${C.body}">${esc(it.description)}</div></div></div>`).join('')}
    </div>`
}

function productPage(lang, p) {
  const t = L[lang]
  const mods = p.modules.items
  const cols = 3
  return `<div style="border-radius:24px;padding:22px 28px 22px;background:${darkBg};color:#fff;position:relative;overflow:hidden">
      <div style="position:absolute;right:-90px;top:-120px;width:380px;height:380px;border-radius:50%;background:radial-gradient(circle, ${p.color}88, transparent 64%)"></div>
      <div style="position:absolute;left:0;top:0;bottom:0;width:6px;background:${p.color}"></div>
      <div style="position:absolute;right:40px;top:26px;opacity:.2">${icon(p.icon, 110, '#fff', 1.2)}</div>
      <div style="display:flex;align-items:center;gap:16px;position:relative">
        ${iconTile(p.icon, 54, `linear-gradient(135deg, ${p.color}, ${p.color}bb)`, '#fff', 16)}
        <div><div style="font:700 10.5px Inter;letter-spacing:2px;color:rgba(255,255,255,.8)">${esc(p.subtitle)}</div>
        <div style="font:800 32px/1.1 Montserrat">${esc(p.title)}</div></div>
      </div>
      <div style="font:700 15.5px/1.4 Montserrat;margin-top:14px;max-width:560px;position:relative">${esc(p.hero.title.replace(/^[^–]*–\s*/, ''))}</div>
      <div style="font:400 12.5px/1.55 Inter;color:rgba(255,255,255,.88);margin-top:6px;max-width:600px;position:relative">${esc(p.hero.subtitle)}</div>
    </div>
    <div class="subhead">${icon('target', 16, C.navy)}${esc(t.problems)} <span>· ${esc(p.problems.title)}</span></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
      ${p.problems.items.map((it) => `<div style="padding:12px 14px;border-radius:16px;background:${C.light};border:1px solid ${C.line}">
        <div style="display:flex;gap:10px;align-items:center;margin-bottom:6px">${iconTile(it.icon, 30, '#fff', p.color, 9)}<div style="font:700 12.8px/1.3 Montserrat;color:${C.deep}">${esc(it.title)}</div></div>
        <div style="font:400 11.3px/1.5 Inter;color:${C.body}">${esc(it.description)}</div></div>`).join('')}
    </div>
    <div class="subhead">${icon('layout-grid', 16, C.navy)}${esc(t.features)} <span>· ${mods.length} ${esc(t.modules)}</span></div>
    <div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px">
      ${mods.map((m, i) => `<div class="card" style="padding:9px 12px;border-radius:14px;box-shadow:none">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px">
          <div style="flex:none;width:22px;height:22px;border-radius:7px;background:${p.color};color:#fff;font:800 10.5px Montserrat;display:flex;align-items:center;justify-content:center">${i + 1}</div>
          <div style="font:700 12.3px/1.25 Montserrat;color:${C.deep}">${esc(m.title)}</div></div>
        <div style="font:400 10.8px/1.45 Inter;color:${C.body}">${esc(m.description)}</div></div>`).join('')}
    </div>
    <div class="subhead">${icon('users', 16, C.navy)}${esc(t.forWho)}</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
      ${p.users.items.map((it) => `<div style="padding:11px 12px;border-radius:16px;background:${C.light};border:1px solid ${C.line}">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:5px">${icon(it.icon, 18, p.color, 1.9)}
        <div style="font:700 12px/1.25 Montserrat;color:${C.deep}">${esc(it.title)}</div></div>
        <div style="font:400 10.6px/1.45 Inter;color:${C.body}">${esc(it.description)}</div></div>`).join('')}
    </div>`
}

function solutionsPage(lang, data) {
  const t = L[lang]
  return `${eyebrow(t.solEyebrow)}${h2(t.solTitle)}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px">
      ${data.solutions.map((s) => `<div class="card" style="padding:15px 16px;display:flex;gap:13px;align-items:flex-start">
        ${iconTile(s.icon, 44, `linear-gradient(135deg, ${C.navy}, ${s.color})`)}
        <div><div style="font:700 8.6px Inter;letter-spacing:.8px;color:${C.muted}">${esc(s.subtitle)}</div>
        <div style="font:800 15px/1.3 Montserrat;color:${C.deep};margin:3px 0 5px">${esc(s.title)}</div>
        <div style="font:400 11.3px/1.5 Inter;color:${C.body}">${esc(s.summary)}</div></div></div>`).join('')}
    </div>
    <div style="margin-top:22px">${eyebrow(t.indEyebrow)}${h2(t.indTitle)}</div>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:12px">
      ${data.industries.map((s) => `<div style="display:flex;gap:12px;align-items:flex-start;padding:9px 12px;border-radius:14px;background:${C.light};border:1px solid ${C.line}">
        ${iconTile(s.icon, 34, '#fff', C.navy, 10)}
        <div><div style="font:700 12.5px Montserrat;color:${C.deep};margin-bottom:2px">${esc(s.title)}</div>
        <div style="font:400 10.5px/1.42 Inter;color:${C.body}">${esc(s.summary)}</div></div></div>`).join('')}
    </div>`
}

function awardsPage(lang, data, img) {
  const a = data.about.awards
  const withImg = a.items.filter((it) => it.image)
  const noImg = a.items.filter((it) => !it.image)
  return `${eyebrow(a.eyebrow)}${h2(a.title)}${lead(a.subtitle)}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:22px">
      ${withImg.map((it) => `<div class="card" style="padding:0;overflow:hidden">
        <img src="${img.awards[it.image]}" style="width:100%;height:350px;object-fit:cover;display:block">
        <div style="padding:18px 20px 20px">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">${iconTile(it.icon, 32, `linear-gradient(135deg, #F59E0B, #D97706)`, '#fff', 10)}
          <div style="font:800 12px Montserrat;color:#B45309;letter-spacing:1px">${esc(it.subtitle)}</div></div>
          <div style="font:800 15.5px/1.35 Montserrat;color:${C.deep};margin-bottom:6px">${esc(it.title)}</div>
          <div style="font:400 12px/1.55 Inter;color:${C.body}">${esc(it.description)}</div>
        </div></div>`).join('')}
    </div>
    ${noImg.map((it) => `<div style="margin-top:18px;border-radius:22px;padding:26px 30px;background:${darkBg};display:flex;gap:24px;align-items:center;position:relative;overflow:hidden">
      <div style="position:absolute;right:-50px;top:-80px;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle, #FBBF2440, transparent 65%)"></div>
      <div style="flex:none;width:96px;height:96px;border-radius:28px;background:linear-gradient(145deg,#FCD34D,#F59E0B);display:flex;align-items:center;justify-content:center;box-shadow:0 16px 36px rgba(0,0,0,.3)">${icon(it.icon, 50, '#fff', 1.6)}</div>
      <div style="position:relative"><div style="font:800 12px Montserrat;color:#FCD34D;letter-spacing:1px">${esc(it.subtitle)}</div>
      <div style="font:800 20px/1.3 Montserrat;color:#fff;margin:4px 0 8px">${esc(it.title)}</div>
      <div style="font:400 13px/1.6 Inter;color:rgba(255,255,255,.85)">${esc(it.description)}</div></div></div>`).join('')}`
}

function clientsPage(lang, data, img) {
  const t = L[lang]
  const f = FACTS[lang]
  const list = stories.filter((s) => f.stories[s.name])
  return `${eyebrow(t.clientsEyebrow)}${h2(t.clientsTitle)}${lead(t.clientsSub)}
    <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:18px">
      ${img.logos.map((src) => `<div style="height:74px;border-radius:12px;background:#fff;border:1px solid ${C.line};display:flex;align-items:center;justify-content:center;overflow:hidden">
        <img src="${src}" style="height:72px;width:auto;max-width:98%;object-fit:contain"></div>`).join('')}
      <div style="height:74px;border-radius:12px;background:${darkBg};display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff">
        <div style="font:800 18px Montserrat">${esc(t.moreClients[0])}</div><div style="font:600 8.5px/1.25 Inter;opacity:.85;text-align:center;padding:0 6px">${esc(t.moreClients[1])}</div></div>
    </div>
    <div class="subhead" style="margin-top:24px">${icon('book-open', 16, C.navy)}${esc(t.storiesTitle)} <span>· ${esc(t.storiesSub)}</span></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px 10px">
      ${list.map((s) => `<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:${C.light};border:1px solid ${C.line}">
        <div style="flex:none;width:6px;height:6px;border-radius:50%;background:${GRAD}"></div>
        <div style="min-width:0"><div style="font:700 11.5px Montserrat;color:${C.deep};white-space:nowrap">${esc(f.stories[s.name])}</div>
        <div style="font:400 9.8px Inter;color:${C.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s[lang])}</div></div></div>`).join('')}
    </div>`
}

function processPage(lang, data) {
  const pr = data.process
  const ph = data.about.philosophy
  return `${eyebrow(pr.eyebrow)}${h2(pr.title)}${lead(pr.subtitle)}
    <div style="position:relative;margin-top:20px">
      <div style="position:absolute;left:21px;top:14px;bottom:14px;width:3px;border-radius:2px;background:linear-gradient(180deg, ${C.cyan}, ${C.violet})"></div>
      ${pr.items.map((it, i) => `<div style="display:flex;gap:18px;align-items:center;margin-bottom:9px;position:relative">
        <div style="flex:none;width:45px;height:45px;border-radius:14px;background:linear-gradient(135deg, ${C.navy}, #1F56B8);color:#fff;font:800 17px Montserrat;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 5px #fff">${i + 1}</div>
        <div class="card" style="flex:1;padding:10px 16px;display:grid;grid-template-columns:200px 1fr;gap:14px;align-items:center;box-shadow:none">
          <div><div style="font:800 13.5px Montserrat;color:${C.deep}">${esc(it.title)}</div><div style="font:600 11px Inter;color:${C.navy};margin-top:2px">${esc(it.subtitle)}</div></div>
          <div style="font:400 11.8px/1.5 Inter;color:${C.body}">${esc(it.description)}</div></div>
      </div>`).join('')}
    </div>
    <div style="margin-top:22px">${eyebrow(ph.eyebrow)}${h2(ph.title, false, 22)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px">
      ${ph.items.map((it) => `<div style="display:flex;gap:14px;align-items:flex-start;padding:14px 16px;border-radius:16px;background:${C.light};border:1px solid ${C.line}">
        ${iconTile(it.icon, 36)}<div><div style="font:700 13.5px Montserrat;color:${C.deep};margin-bottom:4px">${esc(it.title)}</div>
        <div style="font:400 11.8px/1.5 Inter;color:${C.body}">${esc(it.description)}</div></div></div>`).join('')}
    </div>`
}

function contactPage(lang, data, settings, n, total) {
  const t = L[lang]
  const s = settings ?? {}
  const v = (k) => String(s[k] ?? '').trim()
  const website = v('website_url').replace(/\/$/, '')
  const rows = [
    ['building-2', t.fields.company_legal_name, v('company_legal_name')],
    ['map-pin', t.fields.address, v(`address_${lang}`) || (lang === 'vi' ? v('address_en') : '')],
    ['phone-call', t.fields.hotline, v('hotline')],
    ['phone', t.fields.contact_phone, v('contact_phone')],
    ['message-circle', t.fields.zalo_phone, v('zalo_phone')],
    ['mail', t.fields.contact_email, v('contact_email')],
    ['mail', t.fields.sales_email, v('sales_email')],
    ['globe', t.fields.website_url, website.replace(/^https?:\/\//, '')],
    ['clock', t.fields.business_hours, v(`business_hours_${lang}`)],
    ['file-text', t.fields.tax_code, v('tax_code')],
  ].filter((r) => r[2])
  const consultUrl = `${website}${t.consultPath}`
  return `<section class="page" style="background:${darkBg}">
    ${darkDecor(600, 300)}
    <div style="position:absolute;left:64px;top:64px">${wordmark(44)}</div>
    <div style="position:absolute;left:64px;right:64px;top:180px">
      ${eyebrow(t.sContact.toUpperCase(), true)}
      <div style="font:800 34px/1.2 Montserrat;color:#fff;max-width:620px;margin-top:8px">${esc(t.contactTitle)}</div>
      <div style="font:400 14.5px/1.65 Inter;color:rgba(255,255,255,.82);max-width:560px;margin-top:16px">${esc(t.contactSub)}</div>
      <div style="margin-top:40px;border-radius:24px;padding:28px 30px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2)">
        <div style="font:800 19px Montserrat;color:#fff;margin-bottom:${rows.length ? 18 : 10}px">${esc(t.contactLead)}</div>
        ${rows.length ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px 28px;margin-bottom:22px">${rows.map(([ic, label, val]) => `<div style="display:flex;gap:12px;align-items:flex-start">
          ${iconTile(ic, 36, 'rgba(255,255,255,.12)', C.cyan, 10)}
          <div style="min-width:0"><div style="font:600 10.5px Inter;letter-spacing:1px;text-transform:uppercase;color:rgba(255,255,255,.6)">${esc(label)}</div>
          <div style="font:600 13.5px/1.45 Inter;color:#fff;word-break:break-word">${esc(val)}</div></div></div>`).join('')}</div>` : ''}
        <div style="display:flex;align-items:center;gap:14px;padding:14px 18px;border-radius:16px;background:linear-gradient(90deg, ${C.cyan}, ${C.violet})">
          ${icon('calendar-check', 24, '#fff', 2)}
          <div><div style="font:800 14px Montserrat;color:#fff">${esc(t.consult)}</div>
          <div style="font:600 13px Inter;color:rgba(255,255,255,.92)">${esc(consultUrl.replace(/^https?:\/\//, ''))}</div></div>
        </div>
      </div>
    </div>
    <div style="position:absolute;left:64px;right:64px;bottom:96px">
      <div style="font:700 11px Montserrat;letter-spacing:2px;text-transform:uppercase;color:#7DDCFF;margin-bottom:12px">${esc(t.sEco)}</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
        ${data.products.map((p) => `<div style="padding:14px 14px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16)">
          <div style="display:flex;align-items:center;gap:9px">${iconTile(p.icon, 30, p.color, '#fff', 9)}<div style="font:800 14px Montserrat;color:#fff">${esc(p.title)}</div></div>
          <div style="font:600 8.5px/1.4 Inter;letter-spacing:.8px;color:rgba(255,255,255,.65);margin-top:8px">${esc(p.subtitle)}</div></div>`).join('')}
      </div>
      <div style="font:700 11px Montserrat;letter-spacing:2px;text-transform:uppercase;color:#7DDCFF;margin:22px 0 12px">${esc(t.solEyebrow)}</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        ${data.solutions.map((x) => `<span style="display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);font:600 12px Inter;color:#fff">${icon(x.icon, 14, C.cyan, 2)}${esc(x.title)}</span>`).join('')}
      </div>
    </div>
    <div style="position:absolute;left:64px;right:64px;bottom:44px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,.2);padding-top:16px;font:500 11px Inter;color:rgba(255,255,255,.7)">
      <div>xFlow AI · ENTERPRISE AI PLATFORM</div>
      <div><span style="color:#fff;font-weight:700">${String(n).padStart(2, '0')}</span> / ${String(total).padStart(2, '0')}</div>
    </div>
  </section>`
}

// ---------- document ----------
function css() {
  return `${fontCss}
  @page{size:A4;margin:0}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-family:Inter;color:${C.ink};-webkit-font-smoothing:antialiased}
  .page{width:${W}px;height:${H}px;position:relative;overflow:hidden;page-break-after:always;break-after:page}
  .page:last-child{page-break-after:auto;break-after:auto}
  .hdr{position:absolute;left:56px;right:56px;top:30px;display:flex;justify-content:space-between;align-items:center}
  .hdr-sec{font:700 10px Montserrat;letter-spacing:2px;text-transform:uppercase;color:${C.muted}}
  .hdr-line{position:absolute;left:56px;right:56px;top:66px;height:1px;background:${C.line}}
  .hdr-line:after{content:'';position:absolute;left:0;top:-1px;width:64px;height:3px;border-radius:2px;background:${GRAD}}
  .content{position:absolute;left:56px;right:56px;top:92px;bottom:64px}
  .ftr{position:absolute;left:56px;right:56px;bottom:26px;display:flex;justify-content:space-between;font:500 10px Inter;color:${C.muted};border-top:1px solid ${C.line};padding-top:10px}
  .eyebrow{display:flex;align-items:center;gap:10px;font:700 11px Montserrat;letter-spacing:2.2px;text-transform:uppercase;margin-bottom:8px}
  .eyebrow .bar{display:inline-block;width:26px;height:3px;border-radius:2px;background:${GRAD}}
  h2{font-family:Montserrat;font-weight:800;line-height:1.22;margin:0;letter-spacing:-.2px}
  .lead{font:400 13.5px/1.6 Inter;margin:10px 0 0;max-width:640px}
  .card{background:#fff;border:1px solid ${C.line};border-radius:18px;box-shadow:0 8px 24px rgba(11,61,145,.07)}
  .subhead{display:flex;align-items:center;gap:8px;font:800 14px Montserrat;color:${C.deep};margin:16px 0 9px}
  .subhead span{font:500 11.5px Inter;color:${C.muted}}
  `
}

async function buildHtml(lang, img) {
  const t = L[lang]
  const data = contentFor(lang)
  const settings = await loadSettings(lang)
  const bodies = [
    [t.sAbout, () => aboutPage(lang, data, img)],
    [t.sValues, () => valuesPage(lang, data)],
    [t.sLead, () => leaderPage(lang, data, img)],
    [t.sNumbers, () => numbersPage(lang, data)],
    [t.sEco, () => ecosystemPage(lang, data)],
    ...data.products.map((p) => [p.title, () => productPage(lang, p)]),
    [t.sSol, () => solutionsPage(lang, data)],
    [t.sAwards, () => awardsPage(lang, data, img)],
    [t.sClients, () => clientsPage(lang, data, img)],
    [t.sProcess, () => processPage(lang, data)],
  ]
  const total = bodies.length + 2
  const pages = [
    coverPage(lang, data),
    ...bodies.map(([section, fn], i) => shell({ n: i + 2, total, lang, section, body: fn() })),
    contactPage(lang, data, settings, total, total),
  ]
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>xFlow AI – ${esc(t.docTitle)}</title><style>${css()}</style></head><body>${pages.join('\n')}</body></html>`
}

async function main() {
  const only = process.argv[2]
  mkdirSync(outDir, { recursive: true })
  wordmarkDark = `<img src="${raw('brand/xflow-ai-logo.png')}" style="height:22px;display:block">`
  const awardsSrc = ['/images/awards/sao-khue-2022.webp', '/images/awards/top-10-thuong-hieu-uy-tin-2020.webp']
  const img = {
    office: photo('images/team/doi-ngu-van-phong.webp', 1000, 84),
    ceo: photo('images/team/ceo-nguyen-thanh-danh.webp', 900, 86),
    awards: Object.fromEntries(awardsSrc.map((s) => [s, photo(s.slice(1), 900, 86)])),
    logos: readdirSync(path.join(publicDir, 'images', 'clients')).filter((f) => f.endsWith('.webp')).sort()
      .map((f) => photo(`images/clients/${f}`, 360, 88)),
  }
  const browser = await chromium.launch()
  try {
    wordmarkLight = await renderWordmark(browser)
    for (const lang of ['vi', 'en']) {
      if (only && only !== lang) continue
      const html = await buildHtml(lang, img)
      if (process.env.PROFILE_HTML_DIR) {
        mkdirSync(process.env.PROFILE_HTML_DIR, { recursive: true })
        writeFileSync(path.join(process.env.PROFILE_HTML_DIR, `profile-${lang}.html`), html)
      }
      const page = await browser.newPage({ viewport: { width: W, height: H } })
      await page.setContent(html, { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(() => [...document.querySelectorAll('.page')].flatMap((pg, i) => {
        const box = pg.querySelector('.content')?.getBoundingClientRect() ?? pg.getBoundingClientRect()
        const bottom = Math.max(...[...pg.querySelectorAll('.content *')].map((el) => el.getBoundingClientRect().bottom), 0)
        return bottom > box.bottom + 1 ? [`page ${i + 1}: content overflows by ${Math.round(bottom - box.bottom)}px`] : []
      }))
      overflow.forEach((m) => console.warn(`  ! ${lang.toUpperCase()} ${m}`))
      const out = path.join(outDir, OUTPUT[lang])
      await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true })
      await page.close()
      console.log(`✓ ${path.relative(root, out)} (${(statSync(out).size / 1024).toFixed(0)} KB)`)
    }
  } finally {
    await browser.close()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
