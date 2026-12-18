// Generates short motion-graphics promo videos for the four xFlow AI products (VI + EN).
//   public/videos/<product>-<lang>.mp4    1280x720, 30 fps, H.264 (yuv420p, faststart, no audio), ~25-30 s
//   public/videos/<product>-<lang>.webp   poster frame (taken from the intro)
// Rendering: one HTML/CSS page per video in the pre-installed Chromium. All CSS animations are paused and
// driven frame by frame (Web Animations currentTime), each frame is screenshotted and piped into ffmpeg,
// so the output is perfectly smooth and deterministic regardless of machine speed.
// Content comes from Seed/content/04-products.yaml (modules grouped and shortened). The product visuals are
// abstract, clearly illustrative shapes – never screenshots, never invented names or figures.
// Optional contact details (website_url, hotline) are read from the CMS settings if the API is running.
// Usage: node scripts/generate-product-videos.mjs [product-filter] [lang-filter]
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { spawn, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import os from 'node:os'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const lucide = require('lucide-react')

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'public', 'videos')
const tmpDir = process.env.VIDEO_TMP_DIR ?? path.join(os.tmpdir(), 'xflow-product-videos')
rmSync(tmpDir, { recursive: true, force: true })
mkdirSync(tmpDir, { recursive: true })
mkdirSync(outDir, { recursive: true })

const W = 1280, H = 720, FPS = 30
const API = process.env.XFLOW_API ?? 'http://localhost:5080'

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

const wordmark = (h = 38) => `<svg viewBox="0 0 236 60" height="${h}" width="${(h * 236) / 60}" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="lg${h}" x1="0" y1="0" x2="1" y2="0.2"><stop offset="0" stop-color="#33CEFF"/><stop offset=".55" stop-color="#00C2FF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient></defs>
  <text x="0" y="44" font-family="Montserrat" font-weight="800" font-style="italic" font-size="46" letter-spacing="-1.5" fill="#fff">xFlow<tspan dx="8" letter-spacing="-1" fill="url(#lg${h})">AI</tspan></text></svg>`

// ---------------------------------------------------------------------------------------------------------
// Content (from 04-products.yaml; module lists grouped into 5-6 scenes, wording shortened for video)
// ---------------------------------------------------------------------------------------------------------
const PRODUCTS = {
  hronline: {
    name: 'HrOnline', icon: 'Users', color: '#2F80ED', color2: '#00C2FF', subtitle: 'HR MANAGEMENT PLATFORM',
    tagline: { vi: 'Hệ sinh thái quản trị nhân sự doanh nghiệp', en: 'The enterprise HR management ecosystem' },
    scenes: [
      { icon: 'Users', art: 'org', vi: ['Hồ sơ nhân sự & tổ chức', 'Hồ sơ, hợp đồng, quyết định và sơ đồ tổ chức.'], en: ['Employee records & org chart', 'Records, contracts, decisions and the organization chart.'] },
      { icon: 'Clock', art: 'bars', vi: ['Chấm công & tiền lương', 'Bảng công, công thức lương, bảo hiểm và thuế theo kỳ.'], en: ['Attendance & payroll', 'Timesheets, salary formulas, insurance and tax per period.'] },
      { icon: 'UserPlus', art: 'kanban', vi: ['Tuyển dụng & đào tạo', 'Nhu cầu tuyển dụng, ứng viên, phỏng vấn và khóa học.'], en: ['Recruitment & training', 'Hiring requests, candidates, interviews and courses.'] },
      { icon: 'Target', art: 'rings', vi: ['KPI/OKR & hiệu suất', 'Mục tiêu theo cấp tổ chức, chu kỳ đánh giá và kết quả.'], en: ['KPI/OKR & performance', 'Objectives by level, review cycles and results.'] },
      { icon: 'Bot', art: 'chat', vi: ['AI HR & quy trình số', 'Trợ lý AI tra cứu chính sách; đề xuất, phê duyệt trực tuyến.'], en: ['AI HR & digital workflows', 'An AI assistant for policies; online requests and approvals.'] },
    ],
    stats: {
      vi: { eyebrow: 'ĐƯỢC DOANH NGHIỆP TIN DÙNG', items: [[5000, '+', 'khách hàng tin dùng'], [100, '+', 'tính năng'], [150, '+', 'lĩnh vực'], [2016, '', 'phát triển sản phẩm', 'Từ ']], awards: [['Sao Khuê', '2022'], ['Thương hiệu hàng đầu Việt Nam', '2021'], ['Top 10 Thương hiệu uy tín', '2020']], sep: '.' },
      en: { eyebrow: 'TRUSTED BY BUSINESSES', items: [[5000, '+', 'customers'], [100, '+', 'features'], [150, '+', 'industries served'], [2016, '', 'product development', 'Since ']], awards: [['Sao Khue', '2022'], ['Vietnam Top Brand', '2021'], ['Top 10 Trusted Brands', '2020']], sep: ',' },
    },
  },
  conbase: {
    name: 'ConBase', icon: 'HardHat', color: '#F2994A', color2: '#FBBF24', subtitle: 'CONSTRUCTION ERP PLATFORM',
    tagline: { vi: 'Nền tảng quản trị tổng thể doanh nghiệp xây dựng', en: 'End-to-end management for construction companies' },
    scenes: [
      { icon: 'Building2', art: 'gantt', vi: ['Dự án & thi công', 'Danh mục công trình, tiến độ, nhật ký thi công, nghiệm thu.'], en: ['Projects & site execution', 'Project portfolio, schedules, site diaries and acceptance.'] },
      { icon: 'Calculator', art: 'rows', vi: ['Dự toán & đấu thầu', 'Dự toán theo định mức, đơn giá; hồ sơ và giá dự thầu.'], en: ['Estimating & tendering', 'Estimates by norms and unit prices; bids and results.'] },
      { icon: 'Package', art: 'flow', flowIcons: ['ClipboardList', 'FileText', 'ShoppingCart', 'Warehouse'], vi: ['Vật tư & mua hàng', 'Đề xuất, báo giá, đơn mua và nhập – xuất – tồn vật tư.'], en: ['Materials & procurement', 'Requests, quotations, purchase orders and stock per project.'] },
      { icon: 'Handshake', art: 'kanban', vi: ['Thầu phụ & hợp đồng', 'Khối lượng giao khoán, nghiệm thu, thanh toán, phụ lục.'], en: ['Subcontractors & contracts', 'Assigned quantities, acceptance, payments and amendments.'] },
      { icon: 'ChartColumn', art: 'compare', vi: ['Chi phí & tài chính dự án', 'So sánh thực tế với dự toán; dòng tiền, tạm ứng, công nợ.'], en: ['Project cost & finance', 'Actual vs. estimate; cash flow, advances and balances.'] },
      { icon: 'LayoutDashboard', art: 'dashboard', vi: ['Dashboard quản trị', 'Tiến độ, chi phí, công nợ của toàn bộ công trình.'], en: ['Management dashboard', 'Progress, cost and balances across the whole portfolio.'] },
    ],
  },
  landbase: {
    name: 'LandBase', icon: 'Building2', color: '#27AE60', color2: '#34D399', subtitle: 'REAL ESTATE MANAGEMENT PLATFORM',
    tagline: { vi: 'Quản trị kinh doanh và vận hành bất động sản', en: 'Real estate sales and operations on one platform' },
    scenes: [
      { icon: 'Building2', art: 'towers', vi: ['Dự án & sản phẩm', 'Phân khu, tòa, tầng; căn hộ, lô đất, nhà phố, bảng giá.'], en: ['Projects & units', 'Zones, buildings, floors; apartments, plots and price lists.'] },
      { icon: 'Grid3x3', art: 'grid', vi: ['Giỏ hàng thời gian thực', 'Còn trống, giữ chỗ, đặt cọc, đã bán – cập nhật tức thì.'], en: ['Real-time inventory', 'Available, on hold, deposited, sold – updated instantly.'] },
      { icon: 'Contact', art: 'funnel', vi: ['Khách hàng & CRM bán hàng', 'Cơ hội, lịch hẹn, chăm sóc khách hàng và phễu bán hàng.'], en: ['Customers & sales CRM', 'Opportunities, appointments, customer care and pipeline.'] },
      { icon: 'CalendarCheck', art: 'flow', flowIcons: ['CalendarCheck', 'Key', 'FileSignature', 'CircleCheck'], vi: ['Booking & hợp đồng', 'Giữ chỗ, đặt cọc, chống trùng giao dịch; hợp đồng mua bán.'], en: ['Bookings & contracts', 'Holds, deposits, no double bookings; sale agreements.'] },
      { icon: 'CreditCard', art: 'timeline', vi: ['Thanh toán & hoa hồng', 'Thu tiền theo đợt, công nợ; hoa hồng và đối soát đại lý.'], en: ['Payments & commissions', 'Instalments and receivables; agency commissions, reconciled.'] },
      { icon: 'ChartColumn', art: 'bars', vi: ['Đại lý & báo cáo', 'Phân bổ giỏ hàng, hiệu quả kênh bán, báo cáo doanh số.'], en: ['Agencies & reporting', 'Inventory allocation, channel performance, sales reports.'] },
    ],
  },
  crmlogistics: {
    name: 'CrmLogistics', icon: 'Truck', color: '#8B5CF6', color2: '#00C2FF', subtitle: 'CRM & LOGISTICS MANAGEMENT',
    tagline: { vi: 'Quản trị khách hàng và vận hành logistics trên một nền tảng', en: 'Customer and logistics management on one platform' },
    scenes: [
      { icon: 'Contact', art: 'funnel', vi: ['Khách hàng & cơ hội', 'Hồ sơ, người liên hệ, phễu bán hàng, dự báo doanh thu.'], en: ['Customers & opportunities', 'Profiles, contacts, sales pipeline and revenue forecast.'] },
      { icon: 'FileText', art: 'rows', vi: ['Báo giá & đơn hàng', 'Lập báo giá, phê duyệt; tiếp nhận và xử lý đơn hàng.'], en: ['Quotations & orders', 'Quotes and approvals; order intake and processing.'] },
      { icon: 'Truck', art: 'route', vi: ['Vận chuyển & giao nhận', 'Kế hoạch tuyến, chi phí vận chuyển, xác nhận giao hàng.'], en: ['Transport & delivery', 'Route plans, transport costs and proof of delivery.'] },
      { icon: 'Warehouse', art: 'shelves', vi: ['Đội xe & kho', 'Phương tiện, tài xế, lịch điều xe; nhập – xuất – tồn kho.'], en: ['Fleet & warehouse', 'Vehicles, drivers, dispatch; receipts, issues and stock.'] },
      { icon: 'Route', art: 'timeline', vi: ['Theo dõi trạng thái đơn', 'Cập nhật trạng thái ở từng bước xử lý đơn hàng.'], en: ['Order status tracking', 'Status updates at every step of order processing.'] },
      { icon: 'LayoutDashboard', art: 'dashboard', vi: ['Dashboard vận hành', 'Bán hàng, đơn hàng, vận chuyển, kho trên một màn hình.'], en: ['Operations dashboard', 'Sales, orders, transport and warehouse on one screen.'] },
    ],
  },
}

const UI = {
  vi: { cta: 'Đăng ký tư vấn', ctaLead: (p) => `Sẵn sàng triển khai ${p}?`, ctaSub: 'Nhận tư vấn và demo theo quy trình thực tế của bạn.', path: '/vi/dang-ky-tu-van', product: 'SẢN PHẨM' },
  en: { cta: 'Request a consultation', ctaLead: (p) => `Ready to put ${p} to work?`, ctaSub: 'Get advice and a demo built around your own processes.', path: '/en/consultation', product: 'PRODUCT' },
}

// ---------------------------------------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------------------------------------
const T_INTRO = 3.6, T_SCENE = 3.4, T_STATS = 4.6, T_OUTRO = 4.0, FADE = 0.45
const ease = 'cubic-bezier(.2,.8,.2,1)'
// animation shorthand with absolute start time (seconds)
const an = (name, start, dur = 0.7, extra = '') => `animation:${name} ${dur}s ${ease} ${start.toFixed(3)}s both${extra}`

// ---------------------------------------------------------------------------------------------------------
// Illustrations (abstract UI shapes, no text / names / numbers) – 520 x 440 box
// ---------------------------------------------------------------------------------------------------------
const glass = 'background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.05));border:1.5px solid rgba(255,255,255,.22);border-radius:22px;box-shadow:0 24px 60px rgba(3,10,40,.35)'
const bar = (w, o = 0.35, h = 10) => `<div style="height:${h}px;width:${w}px;border-radius:${h / 2}px;background:rgba(255,255,255,${o})"></div>`

function art(sc, s, p) {
  const c = p.color, c2 = p.color2
  const box = (inner) => `<div style="position:relative;width:520px;height:440px">${inner}</div>`
  switch (sc.art) {
    case 'org': {
      const node = (x, y, d, big) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${big ? 190 : 150}px;padding:16px;${glass};display:flex;gap:12px;align-items:center;${an('pop', s + d)}">
        <div style="width:${big ? 46 : 38}px;height:${big ? 46 : 38}px;border-radius:50%;background:linear-gradient(135deg,${c},${c2});flex:none"></div>
        <div style="display:flex;flex-direction:column;gap:8px">${bar(big ? 90 : 64, 0.55)}${bar(big ? 60 : 44, 0.25, 8)}</div></div>`
      const lines = [[260, 98, 95, 210], [260, 98, 260, 210], [260, 98, 425, 210]]
        .map(([x1, y1, x2, y2], i) => `<path d="M${x1} ${y1} C ${x1} ${y1 + 60}, ${x2} ${y2 - 60}, ${x2} ${y2}" pathLength="1" stroke="${c2}" stroke-width="3" fill="none" stroke-dasharray="1" style="${an('draw', s + 0.6 + i * 0.1, 0.8)}"/>`).join('')
      const lines2 = [[95, 290, 95, 345], [425, 290, 425, 345]].map(([x1, y1, x2, y2], i) => `<path d="M${x1} ${y1} L${x2} ${y2}" pathLength="1" stroke="${c2}" stroke-opacity=".6" stroke-width="3" fill="none" stroke-dasharray="1" style="${an('draw', s + 1.3 + i * 0.1, 0.6)}"/>`).join('')
      return box(`<svg width="520" height="440" style="position:absolute;inset:0">${lines}${lines2}</svg>
        ${node(165, 20, 0.35, true)}${node(20, 210, 0.75)}${node(185, 210, 0.85)}${node(350, 210, 0.95)}${node(20, 345, 1.45)}${node(350, 345, 1.55)}`)
    }
    case 'bars':
    case 'compare': {
      const hs = sc.art === 'bars' ? [140, 200, 170, 250, 220, 290, 260] : [180, 240, 210, 280, 230]
      const n = hs.length, bw = sc.art === 'bars' ? 38 : 30, gap = (440 - n * (sc.art === 'compare' ? bw * 2 + 6 : bw)) / (n - 1)
      const bars = hs.map((h, i) => {
        const x = 40 + i * ((sc.art === 'compare' ? bw * 2 + 6 : bw) + gap)
        const one = (dx, hh, col, d) => `<div style="position:absolute;left:${x + dx}px;bottom:60px;width:${bw}px;height:${hh}px;border-radius:10px 10px 4px 4px;background:${col};transform-origin:bottom;${an('growY', s + d, 0.8)}"></div>`
        return sc.art === 'compare'
          ? one(0, h, 'rgba(255,255,255,.35)', 0.4 + i * 0.1) + one(bw + 6, h * (0.78 + ((i * 37) % 30) / 100), `linear-gradient(180deg,${c2},${c})`, 0.55 + i * 0.1)
          : one(0, h, `linear-gradient(180deg,${c2},${c})`, 0.4 + i * 0.1)
      }).join('')
      const grid = [0, 1, 2, 3].map((k) => `<div style="position:absolute;left:30px;right:30px;bottom:${60 + k * 80}px;height:1px;background:rgba(255,255,255,.12)"></div>`).join('')
      const line = sc.art === 'bars' ? `<svg width="520" height="440" style="position:absolute;inset:0"><path d="M59 ${380 - 170} ${hs.map((h, i) => `L${59 + i * (bw + gap)} ${380 - h - 30}`).join(' ')}" pathLength="1" stroke="#fff" stroke-width="3.5" fill="none" stroke-dasharray="1" stroke-linecap="round" style="${an('draw', s + 1.2, 1.2)}"/></svg>` : ''
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>${grid}${bars}${line}`)
    }
    case 'kanban': {
      const cols = [0, 1, 2].map((ci) => {
        const cards = [0, 1, 2].slice(0, 3 - (ci === 2 ? 1 : 0)).map((k) => `<div style="${glass};border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:9px;${an('dropIn', s + 0.5 + ci * 0.25 + k * 0.18)}">
          <div style="display:flex;align-items:center;gap:10px"><div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,${c},${c2})"></div>${bar(70, 0.5)}</div>${bar(110, 0.22, 8)}${bar(80, 0.22, 8)}</div>`).join('')
        return `<div style="flex:1;display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:18px;background:rgba(255,255,255,.06);${an('fadeIn', s + 0.25 + ci * 0.15, 0.5)}">
          <div style="height:8px;width:60%;border-radius:4px;background:${ci === 2 ? c2 : 'rgba(255,255,255,.45)'};margin:4px 0 6px"></div>${cards}</div>`
      }).join('')
      return box(`<div style="display:flex;gap:14px;height:100%">${cols}</div>
        <div style="position:absolute;left:356px;top:330px;width:40px;height:40px;border-radius:50%;background:${c2};display:flex;align-items:center;justify-content:center;${an('pop', s + 1.7)}">${icon('Check', 24, '#0B1F4D', 3)}</div>`)
    }
    case 'rings': {
      const ring = (cx, r, pct, col, d) => `<circle cx="${cx}" cy="170" r="${r}" stroke="rgba(255,255,255,.14)" stroke-width="16" fill="none"/>
        <circle cx="${cx}" cy="170" r="${r}" stroke="${col}" stroke-width="16" fill="none" stroke-linecap="round" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 ${cx} 170)" style="--p:${pct};${an('ring', s + d, 1.2)}"/>`
      const rows = [0, 1, 2].map((k) => `<div style="display:flex;align-items:center;gap:14px;${an('slideL', s + 1.2 + k * 0.15)}">
        <div style="width:14px;height:14px;border-radius:50%;background:${[c2, c, '#8B5CF6'][k]}"></div>${bar(130, 0.4)}
        <div style="flex:1;height:12px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden"><div style="height:100%;width:${[82, 64, 74][k]}%;border-radius:6px;background:${[c2, c, '#8B5CF6'][k]};transform-origin:left;${an('growX', s + 1.4 + k * 0.15, 0.9)}"></div></div></div>`).join('')
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <svg width="520" height="300" style="position:absolute;left:0;top:0">${ring(110, 62, 78, c2, 0.4)}${ring(260, 62, 62, c, 0.55)}${ring(410, 62, 70, '#8B5CF6', 0.7)}</svg>
        <div style="position:absolute;left:36px;right:36px;top:282px;display:flex;flex-direction:column;gap:18px">${rows}</div>`)
    }
    case 'chat': {
      const bubble = (right, ws, d) => `<div style="align-self:${right ? 'flex-end' : 'flex-start'};display:flex;gap:12px;align-items:flex-end;${an(right ? 'slideL' : 'slideR', s + d)}">
        ${right ? '' : `<div style="width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,${c},${'#8B5CF6'});display:flex;align-items:center;justify-content:center;flex:none">${icon('Sparkles', 24, '#fff', 2)}</div>`}
        <div style="padding:20px 22px;border-radius:18px;${right ? `background:linear-gradient(135deg,${c2},${c});border-bottom-right-radius:6px` : `${glass};border-radius:18px;border-bottom-left-radius:6px`};display:flex;flex-direction:column;gap:12px">${ws.map((w) => bar(w, right ? 0.75 : 0.4, 12)).join('')}</div></div>`
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <div style="position:absolute;inset:30px;display:flex;flex-direction:column;gap:24px">
          ${bubble(true, [190, 120], 0.45)}${bubble(false, [260, 230, 250, 160], 1.0)}${bubble(true, [150], 1.6)}
          <div style="display:flex;gap:8px;margin-left:60px;${an('fadeIn', s + 2.0, 0.3)}">${[0, 1, 2].map((k) => `<div style="width:12px;height:12px;border-radius:50%;background:#fff;opacity:.7;animation:blink 0.9s ease-in-out ${(s + 2 + k * 0.15).toFixed(2)}s infinite both"></div>`).join('')}</div>
        </div>`)
    }
    case 'gantt': {
      const rows = [[0, 200], [80, 170], [150, 150], [60, 230], [210, 130], [120, 190]].map(([x, w], k) => `<div style="position:absolute;left:${120 + x * 0.9}px;top:${48 + k * 60}px;width:${w}px;height:30px;border-radius:15px;background:${k % 2 ? `linear-gradient(90deg,${c},${c2})` : 'rgba(255,255,255,.4)'};transform-origin:left;${an('growX', s + 0.5 + k * 0.13, 0.8)}"></div>
        <div style="position:absolute;left:30px;top:${58 + k * 60}px;${an('fadeIn', s + 0.3 + k * 0.1, 0.4)}">${bar(64, 0.4)}</div>`).join('')
      const cols = [0, 1, 2, 3, 4].map((k) => `<div style="position:absolute;top:28px;bottom:28px;left:${120 + k * 75}px;width:1px;background:rgba(255,255,255,.1)"></div>`).join('')
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>${cols}${rows}
        <div style="position:absolute;top:24px;bottom:24px;left:330px;width:3px;border-radius:2px;background:${c2};box-shadow:0 0 16px ${c2};${an('fadeIn', s + 1.5, 0.4)}"></div>`)
    }
    case 'rows': {
      const rows = [0, 1, 2, 3, 4].map((k) => `<div style="display:flex;align-items:center;gap:16px;padding:16px 18px;border-radius:14px;background:rgba(255,255,255,${k % 2 ? 0.05 : 0.1});${an('slideL', s + 0.45 + k * 0.14)}">
        <div style="width:34px;height:34px;border-radius:10px;background:${k === 1 ? `linear-gradient(135deg,${c},${c2})` : 'rgba(255,255,255,.25)'}"></div>
        ${bar([150, 120, 170, 110, 140][k], 0.45)}<div style="flex:1"></div>${bar([70, 90, 60, 80, 74][k], 0.25)}
        <div style="width:30px;height:30px;border-radius:50%;background:${k < 3 ? c2 : 'rgba(255,255,255,.18)'};display:flex;align-items:center;justify-content:center;${an('pop', s + 1.4 + k * 0.15)}">${k < 3 ? icon('Check', 18, '#0B1F4D', 3) : ''}</div></div>`).join('')
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <div style="position:absolute;inset:24px;display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;gap:12px;margin-bottom:6px">${bar(120, 0.6, 12)}${bar(60, 0.3, 12)}</div>${rows}</div>`)
    }
    case 'flow': {
      const ics = sc.flowIcons
      const nodes = ics.map((n, k) => {
        const x = 30 + (k % 2) * 290, y = 40 + Math.floor(k / 2) * 210
        return `<div style="position:absolute;left:${x}px;top:${y}px;width:170px;height:150px;${glass};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;${an('pop', s + 0.4 + k * 0.35)}">
          <div style="width:64px;height:64px;border-radius:18px;background:linear-gradient(135deg,${c},${c2});display:flex;align-items:center;justify-content:center">${icon(n, 34, '#fff', 2)}</div>${bar(90, 0.4)}</div>`
      }).join('')
      const path1 = `<path d="M200 115 L320 115" pathLength="1" stroke="${c2}" stroke-width="4" fill="none" stroke-dasharray="1" style="${an('draw', s + 0.7, 0.5)}"/>
        <path d="M405 190 C 405 230, 115 220, 115 250" pathLength="1" stroke="${c2}" stroke-width="4" fill="none" stroke-dasharray="1" style="${an('draw', s + 1.05, 0.6)}"/>
        <path d="M200 325 L320 325" pathLength="1" stroke="${c2}" stroke-width="4" fill="none" stroke-dasharray="1" style="${an('draw', s + 1.45, 0.5)}"/>`
      return box(`<svg width="520" height="440" style="position:absolute;inset:0">${path1}</svg>${nodes}`)
    }
    case 'dashboard': {
      const kpi = (x, d, col) => `<div style="position:absolute;left:${x}px;top:0;width:156px;height:96px;${glass};border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px;${an('dropIn', s + d)}">
        <div style="display:flex;align-items:center;gap:10px"><div style="width:22px;height:22px;border-radius:7px;background:${col}"></div>${bar(70, 0.4, 8)}</div>${bar(100, 0.7, 16)}</div>`
      return box(`${kpi(0, 0.35, c2)}${kpi(182, 0.5, c)}${kpi(364, 0.65, '#8B5CF6')}
        <div style="position:absolute;left:0;top:118px;width:330px;height:322px;${glass};${an('fadeIn', s + 0.6, 0.6)}"></div>
        <svg width="330" height="322" style="position:absolute;left:0;top:118px">
          <defs><linearGradient id="ar${s}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c2}" stop-opacity=".45"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></linearGradient></defs>
          <path d="M24 250 L70 210 L116 225 L162 160 L208 175 L254 110 L306 80 L306 290 L24 290Z" fill="url(#ar${s})" style="${an('fadeIn', s + 1.4, 0.8)}"/>
          <path d="M24 250 L70 210 L116 225 L162 160 L208 175 L254 110 L306 80" pathLength="1" stroke="${c2}" stroke-width="4" fill="none" stroke-dasharray="1" stroke-linejoin="round" style="${an('draw', s + 0.9, 1.1)}"/></svg>
        <div style="position:absolute;left:350px;top:118px;width:170px;height:322px;${glass};${an('fadeIn', s + 0.75, 0.6)}"></div>
        <svg width="170" height="200" style="position:absolute;left:350px;top:140px">
          <circle cx="85" cy="90" r="55" stroke="rgba(255,255,255,.14)" stroke-width="22" fill="none"/>
          <circle cx="85" cy="90" r="55" stroke="${c}" stroke-width="22" fill="none" pathLength="100" stroke-dasharray="58 100" transform="rotate(-90 85 90)" style="--p:58;${an('ring', s + 1.0, 1.1)}"/>
          <circle cx="85" cy="90" r="55" stroke="${c2}" stroke-width="22" fill="none" pathLength="100" stroke-dasharray="26 100" transform="rotate(119 85 90)" style="--p:26;${an('ring', s + 1.3, 0.9)}"/></svg>
        <div style="position:absolute;left:376px;top:350px;display:flex;flex-direction:column;gap:12px;${an('fadeIn', s + 1.5, 0.5)}">${bar(110, 0.4, 8)}${bar(80, 0.25, 8)}</div>`)
    }
    case 'towers': {
      const tower = (x, w, h, d, col) => `<div style="position:absolute;left:${x}px;bottom:30px;width:${w}px;height:${h}px;border-radius:12px 12px 4px 4px;background:${col};transform-origin:bottom;padding:14px;display:grid;grid-template-columns:repeat(${Math.floor(w / 34)},1fr);gap:8px;align-content:start;${an('growY', s + d, 0.9)}">
        ${Array.from({ length: Math.floor(w / 34) * Math.floor((h - 20) / 30) }, (_, i) => `<div style="height:20px;border-radius:4px;background:rgba(255,255,255,${(i * 7) % 5 === 0 ? 0.85 : 0.22})"></div>`).join('')}</div>`
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <div style="position:absolute;left:24px;right:24px;bottom:28px;height:3px;border-radius:2px;background:rgba(255,255,255,.4)"></div>
        ${tower(40, 120, 250, 0.4, `linear-gradient(180deg,${c},${c}aa)`)}${tower(186, 150, 350, 0.6, `linear-gradient(180deg,${c2},${c})`)}${tower(362, 116, 200, 0.8, 'rgba(255,255,255,.22)')}`)
    }
    case 'grid': {
      const cols = ['rgba(255,255,255,.22)', c2, '#FBBF24', c]
      const tiles = Array.from({ length: 35 }, (_, i) => {
        const st = [0, 1, 0, 3, 2, 0, 1, 3, 0, 0, 2, 3, 1, 0, 3, 0, 0, 2, 1, 3, 0, 1, 0, 3, 2, 0, 3, 1, 0, 0, 2, 0, 3, 1, 0][i]
        return `<div style="height:48px;border-radius:10px;background:${cols[st]};${an('pop', s + 0.4 + ((i * 13) % 35) * 0.03, 0.5)}"></div>`
      }).join('')
      // a few tiles visibly change status (available -> on hold -> sold)
      const flips = [[1, 1], [3, 2], [4, 5]].map(([r, col], k) => `<div style="position:absolute;left:${24 + col * 68.6}px;top:${70 + r * 56}px;width:60.6px;height:48px;border-radius:10px;background:${cols[2]};${an('flip', s + 1.6 + k * 0.3, 0.5)}"></div>`).join('')
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <div style="position:absolute;left:24px;top:24px;display:flex;gap:18px">${cols.map((col) => `<div style="display:flex;gap:8px;align-items:center"><div style="width:16px;height:16px;border-radius:5px;background:${col}"></div>${bar(44, 0.3, 8)}</div>`).join('')}</div>
        <div style="position:absolute;left:24px;right:24px;top:70px;display:grid;grid-template-columns:repeat(7,1fr);gap:8px">${tiles}</div>${flips}`)
    }
    case 'funnel': {
      const layers = [440, 360, 280, 200].map((w, k) => `<div style="height:72px;width:${w}px;margin:0 auto;border-radius:16px;background:${['rgba(255,255,255,.22)', `${c}cc`, c, `linear-gradient(90deg,${c},${c2})`][k]};display:flex;align-items:center;gap:14px;padding:0 22px;${an('dropIn', s + 0.4 + k * 0.2)}">
        <div style="width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.85);flex:none"></div>${bar(w * 0.35, 0.6)}</div>`).join('')
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <div style="position:absolute;inset:40px 40px;display:flex;flex-direction:column;gap:14px">${layers}</div>
        <div style="position:absolute;left:236px;bottom:20px;width:48px;height:48px;border-radius:50%;background:${c2};display:flex;align-items:center;justify-content:center;${an('pop', s + 1.4)}">${icon('Handshake', 26, '#0B1F4D', 2.2)}</div>`)
    }
    case 'route': {
      const d = 'M60 360 C 140 360, 120 230, 220 220 S 330 120, 460 90'
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <svg width="520" height="440" style="position:absolute;inset:0">
          ${Array.from({ length: 6 }, (_, k) => `<path d="M0 ${60 + k * 70} L520 ${20 + k * 70}" stroke="rgba(255,255,255,.07)" stroke-width="18"/>`).join('')}
          <path d="${d}" stroke="rgba(255,255,255,.18)" stroke-width="12" fill="none" stroke-linecap="round"/>
          <path d="${d}" pathLength="1" stroke="${c2}" stroke-width="6" fill="none" stroke-dasharray="1" stroke-linecap="round" style="${an('draw', s + 0.5, 2.0, '').replace(ease, 'linear')}"/></svg>
        <div style="position:absolute;left:36px;top:336px;width:48px;height:48px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;${an('pop', s + 0.3)}">${icon('Warehouse', 26, c, 2.2)}</div>
        <div style="position:absolute;left:436px;top:62px;width:52px;height:52px;border-radius:50%;background:${c2};display:flex;align-items:center;justify-content:center;${an('pop', s + 2.3)}">${icon('MapPin', 28, '#0B1F4D', 2.2)}</div>
        <div style="position:absolute;left:0;top:0;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:16px;background:linear-gradient(135deg,${c},#8B5CF6);display:flex;align-items:center;justify-content:center;box-shadow:0 10px 24px rgba(0,0,0,.3);offset-path:path('${d}');offset-rotate:0deg;animation:move 1.75s linear ${(s + 0.5).toFixed(3)}s both">${icon('Truck', 30, '#fff', 2)}</div>
        <div style="position:absolute;left:330px;top:300px;width:150px;padding:14px;${glass};border-radius:14px;display:flex;gap:10px;align-items:center;${an('slideL', s + 2.4)}">
          <div style="width:28px;height:28px;border-radius:50%;background:${c2};display:flex;align-items:center;justify-content:center">${icon('Check', 18, '#0B1F4D', 3)}</div>${bar(70, 0.5)}</div>`)
    }
    case 'shelves': {
      const shelf = (y, k) => `<div style="position:absolute;left:30px;right:30px;top:${y}px;height:96px">
        <div style="position:absolute;left:0;right:0;bottom:0;height:6px;border-radius:3px;background:rgba(255,255,255,.4)"></div>
        ${Array.from({ length: 6 }, (_, i) => `<div style="position:absolute;bottom:6px;left:${i * 76}px;width:${60 + ((i + k) % 2) * 8}px;height:${50 + ((i * 3 + k) % 4) * 10}px;border-radius:8px;background:${(i + k) % 3 === 0 ? `linear-gradient(135deg,${c},${c2})` : 'rgba(255,255,255,.26)'};${an('dropIn', s + 0.4 + k * 0.2 + i * 0.07, 0.55)}"></div>`).join('')}</div>`
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>${shelf(20, 0)}${shelf(130, 1)}
        <div style="position:absolute;left:0;top:0;width:520px;height:440px;overflow:hidden;border-radius:22px">
          <div style="position:absolute;left:0;top:300px;width:200px;height:110px;${an('driveIn', s + 1.2, 1.1)}">
            <div style="position:absolute;left:0;top:0;width:130px;height:80px;border-radius:12px;background:linear-gradient(135deg,${c},#8B5CF6)"></div>
            <div style="position:absolute;left:134px;top:24px;width:56px;height:56px;border-radius:12px 18px 8px 8px;background:${c2}"></div>
            ${[30, 150].map((x) => `<div style="position:absolute;left:${x}px;top:72px;width:34px;height:34px;border-radius:50%;background:#0B1F4D;border:6px solid #fff"></div>`).join('')}</div></div>
        <div style="position:absolute;left:300px;top:310px;width:190px;padding:16px;${glass};border-radius:14px;display:flex;flex-direction:column;gap:10px;${an('slideL', s + 1.8)}">${bar(130, 0.55)}${bar(90, 0.25, 8)}</div>`)
    }
    case 'timeline': {
      const n = 5
      const steps = Array.from({ length: n }, (_, k) => `<div style="position:absolute;left:${30 + k * 107}px;top:192px;width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.18);border:3px solid rgba(255,255,255,.35)"></div>
        <div style="position:absolute;left:${30 + k * 107}px;top:192px;width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,${c},${c2});display:flex;align-items:center;justify-content:center;${an('pop', s + 0.6 + k * 0.38, 0.5)}">${icon(k < n - 1 ? 'Check' : 'Flag', 26, '#fff', 3)}</div>
        <div style="position:absolute;left:${10 + k * 107}px;top:${k % 2 ? 276 : 88}px;width:96px;padding:12px;${glass};border-radius:12px;display:flex;flex-direction:column;gap:8px;${an(k % 2 ? 'dropIn' : 'riseIn', s + 0.75 + k * 0.38, 0.5)}">${bar(66, 0.5, 8)}${bar(44, 0.25, 8)}</div>`).join('')
      return box(`<div style="position:absolute;inset:0;${glass};${an('fadeIn', s + 0.2, 0.6)}"></div>
        <div style="position:absolute;left:58px;right:58px;top:216px;height:8px;border-radius:4px;background:rgba(255,255,255,.15)"></div>
        <div style="position:absolute;left:58px;width:404px;top:216px;height:8px;border-radius:4px;background:linear-gradient(90deg,${c},${c2});transform-origin:left;animation:growX ${(0.38 * (n - 1)).toFixed(2)}s linear ${(s + 0.6).toFixed(3)}s both"></div>${steps}
        <div style="position:absolute;left:150px;top:390px;display:flex;gap:14px;${an('fadeIn', s + 2.4, 0.4)}">${bar(110, 0.4)}${bar(70, 0.2)}</div>`)
    }
  }
  return box('')
}

// ---------------------------------------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------------------------------------
function buildPage(key, lang, contact) {
  const p = PRODUCTS[key], ui = UI[lang]
  const scenes = []
  let t = 0
  scenes.push({ kind: 'intro', start: t, dur: T_INTRO }); t += T_INTRO
  p.scenes.forEach((sc, i) => { scenes.push({ kind: 'module', sc, i, start: t, dur: T_SCENE }); t += T_SCENE })
  if (p.stats) { scenes.push({ kind: 'stats', start: t, dur: T_STATS }); t += T_STATS }
  scenes.push({ kind: 'outro', start: t, dur: T_OUTRO, last: true }); t += T_OUTRO
  const total = t
  const nMod = p.scenes.length

  const wrap = (s, inner) => `<div class="scene" style="animation:fadeIn ${FADE}s ease ${s.start.toFixed(3)}s both${s.last ? '' : `, fadeOut ${FADE}s ease ${(s.start + s.dur - FADE * 0.7).toFixed(3)}s forwards`}">${inner}</div>`

  const html = scenes.map((s) => {
    const a = s.start
    if (s.kind === 'intro') {
      return wrap(s, `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
        <div style="${an('riseIn', a + 0.15)}">${wordmark(56)}</div>
        <div style="width:110px;height:5px;border-radius:3px;background:linear-gradient(90deg,#00C2FF,#8B5CF6);margin:26px 0 34px;transform-origin:center;${an('growX', a + 0.45, 0.6)}"></div>
        <div style="display:flex;align-items:center;gap:28px;${an('zoomIn', a + 0.6, 0.8)}">
          <div style="width:104px;height:104px;border-radius:30px;background:linear-gradient(140deg,${p.color},${p.color2});display:flex;align-items:center;justify-content:center;box-shadow:0 20px 50px ${p.color}66">${icon(p.icon, 58, '#fff', 1.8)}</div>
          <div style="font:800 96px/1 Montserrat;letter-spacing:-2.5px;color:#fff">${esc(p.name)}</div></div>
        <div style="margin-top:26px;font:700 22px Montserrat;letter-spacing:5px;color:${p.color2};${an('riseIn', a + 1.0)}">${esc(p.subtitle)}</div>
        <div style="margin-top:16px;max-width:1000px;font:500 36px/1.3 Inter;color:rgba(255,255,255,.92);${an('riseIn', a + 1.2)}">${esc(p.tagline[lang])}</div></div>`)
    }
    if (s.kind === 'module') {
      const [title, line] = s.sc[lang]
      return wrap(s, `<div style="position:absolute;left:80px;top:160px;width:570px">
          <div style="display:flex;align-items:center;gap:20px;${an('slideR', a + 0.15)}">
            <div style="width:84px;height:84px;border-radius:24px;background:linear-gradient(140deg,${p.color},${p.color2});display:flex;align-items:center;justify-content:center;box-shadow:0 16px 40px ${p.color}55">${icon(s.sc.icon, 46, '#fff', 1.9)}</div>
            <div style="font:800 26px Montserrat;letter-spacing:3px;color:${p.color2}">${String(s.i + 1).padStart(2, '0')}<span style="color:rgba(255,255,255,.4)"> / ${String(nMod).padStart(2, '0')}</span></div></div>
          <div style="margin-top:34px;font:800 54px/1.14 Montserrat;letter-spacing:-1.2px;color:#fff;${an('slideR', a + 0.3)}">${esc(title)}</div>
          <div style="margin-top:22px;font:500 31px/1.4 Inter;color:rgba(255,255,255,.86);${an('slideR', a + 0.45)}">${esc(line)}</div>
        </div>
        <div style="position:absolute;right:70px;top:150px;${an('zoomIn', a + 0.1, 0.8)}">${art(s.sc, a, p)}</div>`)
    }
    if (s.kind === 'stats') {
      const st = p.stats[lang]
      const items = st.items.map(([n, suf, label, pre], k) => `<div style="flex:1;padding:30px 12px;${glass};text-align:center;${an('riseIn', a + 0.4 + k * 0.15)}">
          <div style="font:800 60px/1 Montserrat;color:#fff;letter-spacing:-1px;white-space:nowrap">${pre ? `<span style="font-size:28px;letter-spacing:0;color:${p.color2}">${esc(pre)}</span>` : ''}<span class="count" data-from="${n >= 2000 && n < 2100 ? n : 0}" data-to="${n}" data-start="${a + 0.5 + k * 0.15}" data-sep="${n >= 2000 && n < 2100 ? '' : st.sep}">${n}</span><span style="color:${p.color2}">${suf}</span></div>
          <div style="margin-top:14px;font:600 25px/1.3 Inter;color:rgba(255,255,255,.85)">${esc(label)}</div></div>`)
      return wrap(s, `<div style="position:absolute;left:80px;right:80px;top:118px;text-align:center">
        <div style="font:700 24px Montserrat;letter-spacing:5px;color:${p.color2};${an('riseIn', a + 0.15)}">${esc(st.eyebrow)}</div>
        <div style="margin-top:32px;display:flex;gap:24px">${items.join('')}</div>
        <div style="margin-top:34px;display:flex;gap:24px">${st.awards.map(([aw, yr], k) => `<div style="flex:1;display:flex;align-items:center;gap:16px;padding:18px 22px;border-radius:20px;background:rgba(251,191,36,.10);border:1.5px solid rgba(251,191,36,.35);text-align:left;${an('zoomIn', a + 1.3 + k * 0.15)}">
          <div style="flex:none">${icon(k === 0 ? 'Trophy' : 'Award', 40, '#FBBF24', 2)}</div>
          <div><div style="font:700 24px/1.2 Montserrat;color:#fff">${esc(aw)}</div><div style="margin-top:4px;font:800 22px Montserrat;color:#FBBF24">${yr}</div></div></div>`).join('')}</div></div></div>`)
    }
    // outro
    const site = contact.website_url ? contact.website_url.replace(/\/$/, '') + ui.path : ''
    const extra = [site.replace(/^https?:\/\//, ''), contact.hotline].filter(Boolean)
    return wrap(s, `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
        <div style="display:flex;align-items:center;gap:18px;${an('riseIn', a + 0.15)}">
          <div style="width:64px;height:64px;border-radius:20px;background:linear-gradient(140deg,${p.color},${p.color2});display:flex;align-items:center;justify-content:center">${icon(p.icon, 36, '#fff', 1.9)}</div>
          <div style="font:800 46px Montserrat;color:#fff;letter-spacing:-1px">${esc(p.name)}</div></div>
        <div style="margin-top:30px;font:800 50px/1.2 Montserrat;letter-spacing:-1px;color:#fff;max-width:1100px;${an('riseIn', a + 0.35)}">${esc(ui.ctaLead(p.name))}</div>
        <div style="margin-top:16px;font:500 30px/1.35 Inter;color:rgba(255,255,255,.85);${an('riseIn', a + 0.5)}">${esc(ui.ctaSub)}</div>
        <div style="margin-top:40px;display:inline-flex;align-items:center;gap:16px;padding:24px 46px;border-radius:999px;background:linear-gradient(90deg,#00C2FF,#8B5CF6);box-shadow:0 20px 50px rgba(0,194,255,.35);font:800 34px Montserrat;color:#fff;${an('zoomIn', a + 0.75, 0.8)}">
          ${esc(ui.cta)}${icon('ArrowRight', 36, '#fff', 2.6)}</div>
        ${extra.length ? `<div style="margin-top:26px;font:600 26px Inter;color:rgba(255,255,255,.85);${an('fadeIn', a + 1.1)}">${extra.map(esc).join('  ·  ')}</div>` : ''}
        <div style="margin-top:${extra.length ? 34 : 54}px;${an('fadeIn', a + 1.2)}">${wordmark(52)}</div></div>`)
  }).join('')

  // persistent chrome: small header (logo + product) during module/stats scenes, progress bar at the bottom
  const chromeStart = T_INTRO, chromeEnd = total - T_OUTRO
  const chrome = `<div style="position:absolute;left:80px;right:80px;top:50px;display:flex;align-items:center;justify-content:space-between;animation:fadeIn .5s ease ${chromeStart}s both, fadeOut .4s ease ${chromeEnd - 0.4}s forwards">
      ${wordmark(34)}
      <div style="display:flex;align-items:center;gap:12px;padding:10px 20px 10px 12px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2)">
        <div style="width:36px;height:36px;border-radius:11px;background:linear-gradient(140deg,${p.color},${p.color2});display:flex;align-items:center;justify-content:center">${icon(p.icon, 20, '#fff', 2)}</div>
        <span style="font:700 22px Montserrat;color:#fff">${esc(p.name)}</span></div></div>
    <div style="position:absolute;left:0;bottom:0;height:6px;width:100%;background:linear-gradient(90deg,#00C2FF,#8B5CF6);transform-origin:left;animation:growX ${total}s linear 0s both"></div>`

  // background: brand gradient + grid + drifting glows in the product colour
  const bg = `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#071a45 0%,#0B3D91 55%,#1c1450 100%)"></div>
    <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:64px 64px;-webkit-mask-image:radial-gradient(circle at 60% 40%,#000 0%,transparent 75%)"></div>
    <div style="position:absolute;left:640px;top:-260px;width:900px;height:900px;border-radius:50%;background:radial-gradient(circle,${p.color}55 0%,transparent 62%);animation:drift1 14s ease-in-out 0s infinite alternate both"></div>
    <div style="position:absolute;left:-320px;top:220px;width:820px;height:820px;border-radius:50%;background:radial-gradient(circle,#8B5CF64d 0%,transparent 64%);animation:drift2 16s ease-in-out 0s infinite alternate both"></div>
    <svg width="${W}" height="${H}" style="position:absolute;inset:0;opacity:.6"><defs><linearGradient id="wv" x1="0" x2="1"><stop offset="0" stop-color="#00C2FF" stop-opacity="0"/><stop offset=".45" stop-color="#00C2FF" stop-opacity=".7"/><stop offset="1" stop-color="#8B5CF6" stop-opacity=".2"/></linearGradient></defs>
      ${[0, 1, 2].map((k) => `<path d="M-40 ${610 + k * 30} C 300 ${540 + k * 26}, 700 ${700 - k * 10}, 1320 ${560 + k * 34}" stroke="url(#wv)" stroke-width="${2.4 - k * 0.6}" fill="none"/>`).join('')}</svg>`

  const css = `${fontCss}
    *{box-sizing:border-box} html,body{margin:0;background:#071a45}
    #stage{text-wrap:balance;position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:Inter;-webkit-font-smoothing:antialiased}
    .scene{position:absolute;inset:0}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}
    @keyframes fadeOut{from{opacity:1}to{opacity:0}}
    @keyframes riseIn{from{opacity:0;transform:translateY(34px)}to{opacity:1;transform:none}}
    @keyframes dropIn{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:none}}
    @keyframes slideR{from{opacity:0;transform:translateX(-50px)}to{opacity:1;transform:none}}
    @keyframes slideL{from{opacity:0;transform:translateX(50px)}to{opacity:1;transform:none}}
    @keyframes zoomIn{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:none}}
    @keyframes pop{0%{opacity:0;transform:scale(.4)}70%{opacity:1;transform:scale(1.06)}100%{opacity:1;transform:none}}
    @keyframes growX{from{transform:scaleX(0)}to{transform:scaleX(1)}}
    @keyframes growY{from{transform:scaleY(0)}to{transform:scaleY(1)}}
    @keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
    @keyframes ring{from{stroke-dasharray:0 100}to{stroke-dasharray:var(--p) 100}}
    @keyframes move{from{offset-distance:0%}to{offset-distance:86%}}
    @keyframes flip{0%{opacity:0;transform:scale(.6)}60%{opacity:1;transform:scale(1.1)}100%{opacity:1;transform:none}}
    @keyframes driveIn{from{transform:translateX(-260px)}to{transform:translateX(40px)}}
    @keyframes blink{0%,100%{opacity:.25}50%{opacity:.9}}
    @keyframes drift1{from{transform:translate(0,0)}to{transform:translate(-120px,60px)}}
    @keyframes drift2{from{transform:translate(0,0)}to{transform:translate(140px,-60px)}}`

  const js = `
    const anims = () => document.getAnimations()
    const fmt = (n, sep) => sep ? String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, sep) : String(n)
    window.setT = (t) => {
      for (const a of anims()) { a.pause(); a.currentTime = t * 1000 }
      for (const el of document.querySelectorAll('.count')) {
        const from = +el.dataset.from, to = +el.dataset.to, st = +el.dataset.start
        const k = Math.min(1, Math.max(0, (t - st) / 1.4)), e = 1 - Math.pow(1 - k, 3)
        el.textContent = fmt(Math.round(from + (to - from) * e), el.dataset.sep)
      }
    }`
  return {
    total,
    posterT: T_INTRO - 0.8,
    html: `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="stage">${bg}${html}${chrome}</div><script>${js}</script></body></html>`,
  }
}

// ---------------------------------------------------------------------------------------------------------
// Render + encode
// ---------------------------------------------------------------------------------------------------------
async function loadContact() {
  try {
    const res = await fetch(`${API}/api/public/bootstrap?lang=vi`, { signal: AbortSignal.timeout(4000) })
    const s = (await res.json())?.settings ?? {}
    return { website_url: (s.website_url ?? '').trim(), hotline: (s.hotline ?? '').trim() }
  } catch {
    return { website_url: '', hotline: '' }
  }
}

async function renderVideo(browser, key, lang, contact) {
  const { html, total, posterT } = buildPage(key, lang, contact)
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const name = `${key}-${lang}`
  if (PREVIEW) { // VIDEO_PREVIEW=1.5,6 -> PNG frames at those seconds in the temp dir, no video
    for (const t of PREVIEW) { await page.evaluate((x) => window.setT(x), t); await page.screenshot({ path: path.join(tmpDir, `${name}-${t}.png`) }) }
    await page.close(); console.log(`${name}: ${total.toFixed(1)} s, preview frames in ${tmpDir}`); return
  }
  const mp4 = path.join(outDir, `${name}.mp4`)
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', process.env.VIDEO_CRF ?? '28', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-r', String(FPS), '-movflags', '+faststart', '-an', mp4], { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise((resolve, reject) => ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code} for ${name}`)))))
  const frames = Math.round(total * FPS)
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.setT(t), f / FPS)
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 })
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
  }
  ff.stdin.end()
  await done
  // poster frame from the intro
  await page.evaluate((t) => window.setT(t), posterT)
  const png = path.join(tmpDir, `${name}.png`)
  await page.screenshot({ path: png })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', path.join(outDir, `${name}.webp`)])
  await page.close()
  console.log(`${name}.mp4  ${total.toFixed(1)} s  ${(statSync(mp4).size / 1024).toFixed(0)} KB`)
}

const PREVIEW = process.env.VIDEO_PREVIEW ? process.env.VIDEO_PREVIEW.split(',').map(Number) : null
const [prodFilter, langFilter] = process.argv.slice(2)
const jobs = Object.keys(PRODUCTS).filter((k) => !prodFilter || k.includes(prodFilter))
  .flatMap((k) => ['vi', 'en'].filter((l) => !langFilter || l === langFilter).map((l) => [k, l]))
const contact = await loadContact()
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {})
const CONCURRENCY = Number(process.env.VIDEO_CONCURRENCY ?? 4)
const queue = [...jobs]
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
  while (queue.length) { const [k, l] = queue.shift(); await renderVideo(browser, k, l, contact) }
}))
await browser.close()
if (!PREVIEW) rmSync(tmpDir, { recursive: true, force: true })
if (!PREVIEW) console.log(`Generated ${jobs.length} videos + posters in ${path.relative(root, outDir)}`)
