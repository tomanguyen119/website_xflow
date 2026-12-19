/**
 * Illustrative product/solution visuals rendered with HTML + SVG (no raster screenshots).
 * Every visual is explicitly labelled "Illustrative interface" so it is never presented as a
 * screenshot of a deployed customer system. Figures shown are neutral sample values.
 */
import type { ReactNode } from 'react'
import {
  Users, HardHat, Building2, Truck, BrainCircuit, Code2, Sparkles, Database, Workflow, FileText, CheckCircle2,
  GitBranch, BarChart3, ShieldCheck, Plug, Layers, Bot, Server, Cloud, Lock, Compass, Rocket, Route, MapPin, Package,
  Wallet, Clock, Target, LayoutDashboard, Search, ScanText, Handshake, Factory, Globe,
} from 'lucide-react'
import { useSite } from '../lib/site'
import { cn } from '../lib/utils'
import { LogoMark } from '../components/Logo'

function Label({ dark, inline }: { dark?: boolean; inline?: boolean }) {
  const { t } = useSite()
  return (
    <span className={cn(inline ? 'ml-auto shrink-0 whitespace-nowrap' : 'absolute right-3 top-3 z-10', 'rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider', dark ? 'bg-white/10 text-slate-300 ring-1 ring-white/15' : 'bg-white/90 text-ink-muted ring-1 ring-line')}>
      {t('common.illustration')}
    </span>
  )
}

/** Generic app window chrome. */
function Window({ title, children, dark, className }: { title: string; children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <figure
      className={cn(
        'relative overflow-hidden rounded-2xl text-left shadow-lift ring-1',
        dark ? 'bg-navy-800/90 ring-white/10 backdrop-blur' : 'bg-white ring-line',
        className,
      )}
      role="img"
      aria-label={title}
    >
      <div className={cn('flex items-center gap-2 border-b px-4 py-3', dark ? 'border-white/10' : 'border-line')}>
        <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
        <span className={cn('ml-3 min-w-0 truncate text-xs font-semibold', dark ? 'text-slate-300' : 'text-ink-soft')}>{title}</span>
        {/* In the title bar rather than floating over it, so a long title never runs under the label. */}
        <Label dark={dark} inline />
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </figure>
  )
}

function Kpi({ icon: I, label, value, tone = 'cobalt' }: { icon: typeof Users; label: string; value: string; tone?: 'cobalt' | 'cyan' | 'violet' | 'emerald' }) {
  const tones = { cobalt: 'bg-cobalt-50 text-cobalt-500', cyan: 'bg-cyan-50 text-cyan-700', violet: 'bg-violet-50 text-violet-600', emerald: 'bg-emerald-50 text-emerald-600' }
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-line">
      <div className="flex items-center gap-2">
        <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', tones[tone])}>
          <I className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-[11px] font-medium text-ink-muted">{label}</span>
      </div>
      {value === '—' ? (
        // illustration only: no invented business figures, a neutral placeholder bar instead
        <span className="mt-3 block h-2.5 w-16 rounded-full bg-gradient-to-r from-cobalt-100 to-surface" aria-hidden="true" />
      ) : (
        <p className="mt-2 font-display text-lg font-bold text-ink">{value}</p>
      )}
    </div>
  )
}

function Bars({ values, className }: { values: number[]; className?: string }) {
  return (
    <div className={cn('flex h-24 items-end gap-1.5', className)}>
      {values.map((v, i) => (
        <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-cobalt-500 to-cyan-400" style={{ height: `${v}%`, opacity: 0.55 + (i / values.length) * 0.45 }} />
      ))}
    </div>
  )
}

function Line({ className, color = '#06B6D4' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 200 60" className={cn('h-16 w-full', className)} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`lg-${color.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 48 C 20 44, 30 30, 50 34 S 80 20, 100 24 S 140 8, 160 14 S 190 6, 200 4 L200 60 L0 60Z" fill={`url(#lg-${color.slice(1)})`} />
      <path d="M0 48 C 20 44, 30 30, 50 34 S 80 20, 100 24 S 140 8, 160 14 S 190 6, 200 4" fill="none" stroke={color} strokeWidth="2.2" />
    </svg>
  )
}

function Rows({ rows }: { rows: { a: string; b: string; s: string; tone?: string }[] }) {
  return (
    <div className="divide-y divide-line rounded-xl ring-1 ring-line">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
          <span className="truncate font-medium text-ink-soft">{r.a}</span>
          <span className="hidden text-ink-faint sm:inline">{r.b}</span>
          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', r.tone ?? 'bg-cobalt-50 text-cobalt-500')}>{r.s}</span>
        </div>
      ))}
    </div>
  )
}

const V = (vi: string, en: string) => ({ vi, en })
type Pair = { vi: string; en: string }
function useL() {
  const { lang } = useSite()
  return (p: Pair) => p[lang]
}

/* ---------------- Ecosystem (home hero) ---------------- */
export function EcosystemVisual() {
  const L = useL()
  const nodes = [
    { I: Users, name: 'HrOnline', sub: V('Quản trị nhân sự', 'HR management'), pos: 'left-0 top-8', c: 'from-cyan-400 to-cobalt-500' },
    { I: HardHat, name: 'ConBase', sub: V('ERP xây dựng', 'Construction ERP'), pos: 'right-0 top-8', c: 'from-amber-400 to-orange-500' },
    { I: Building2, name: 'LandBase', sub: V('ERP bất động sản', 'Real estate ERP'), pos: 'left-0 bottom-8', c: 'from-violet-400 to-violet-600' },
    { I: Truck, name: 'CrmLogistics', sub: V('CRM logistics', 'Logistics CRM'), pos: 'right-0 bottom-8', c: 'from-emerald-400 to-teal-600' },
  ]
  return (
    <figure className="relative mx-auto aspect-[1.05] w-full max-w-[520px]" role="img" aria-label={L(V('Hệ sinh thái xFlow AI', 'xFlow AI ecosystem'))}>
      <Label dark />
      <svg viewBox="0 0 400 380" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="eco-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#06B6D4" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
          <radialGradient id="eco-glow">
            <stop offset="0" stopColor="#06B6D4" stopOpacity="0.45" />
            <stop offset="1" stopColor="#06B6D4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="190" r="150" fill="url(#eco-glow)" />
        <circle cx="200" cy="190" r="118" fill="none" stroke="rgba(255,255,255,0.08)" />
        <circle cx="200" cy="190" r="80" fill="none" stroke="rgba(255,255,255,0.10)" strokeDasharray="4 6" />
        {[
          [200, 190, 70, 70],
          [200, 190, 330, 70],
          [200, 190, 70, 310],
          [200, 190, 330, 310],
        ].map(([x1, y1, x2, y2], i) => (
          <path key={i} d={`M${x1} ${y1} Q ${(x1 + x2) / 2 + (i % 2 ? -30 : 30)} ${(y1 + y2) / 2} ${x2} ${y2}`} fill="none" stroke="url(#eco-line)" strokeWidth="1.6" strokeDasharray="6 6" className="animate-dash" />
        ))}
      </svg>
      <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-3xl bg-white/10 text-center ring-1 ring-white/20 backdrop-blur-md sm:h-40 sm:w-40">
        <LogoMark className="h-9 w-9 sm:h-12 sm:w-12" />
        <p className="mt-2 font-display text-sm font-bold text-white">xFlow AI Core</p>
        <p className="mt-0.5 px-3 text-[10px] leading-tight text-cyan-200">{L(V('Dữ liệu · Quy trình · AI Agent', 'Data · Workflow · AI Agents'))}</p>
      </div>
      {nodes.map(({ I, name, sub, pos, c }, i) => (
        <div key={name} className={cn('absolute w-[42%] max-w-[200px] animate-float rounded-2xl bg-navy-800/80 p-2 ring-1 ring-white/15 backdrop-blur sm:p-3.5', pos)} style={{ animationDelay: `${i * 0.8}s` }}>
          <div className="flex items-center gap-2.5">
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white', c)}>
              <I className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{name}</p>
              <p className="truncate text-[11px] text-slate-400">{L(sub)}</p>
            </div>
          </div>
        </div>
      ))}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full bg-violet-500/20 px-3 py-1 text-[11px] font-semibold text-violet-200 ring-1 ring-violet-400/30">
        <Sparkles className="mr-1 inline h-3 w-3" aria-hidden="true" />
        AI Automation
      </div>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-cyan-500/15 px-3 py-1 text-[11px] font-semibold text-cyan-200 ring-1 ring-cyan-400/30">
        <Code2 className="mr-1 inline h-3 w-3" aria-hidden="true" />
        Custom Software
      </div>
    </figure>
  )
}

/* ---------------- HR ---------------- */
export function HrVisual() {
  const L = useL()
  return (
    <Window title={L(V('HrOnline · Tổng quan nhân sự', 'HrOnline · Workforce overview'))}>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Kpi icon={Users} label={L(V('Nhân sự', 'Headcount'))} value="—" />
        <Kpi icon={Clock} label={L(V('Đi làm hôm nay', 'Present today'))} value="—" tone="cyan" />
        <Kpi icon={Wallet} label={L(V('Kỳ lương', 'Payroll period'))} value="T12" tone="violet" />
        <Kpi icon={Target} label="OKR" value="Q4" tone="emerald" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-5">
        <div className="rounded-xl p-3 ring-1 ring-line sm:col-span-3">
          <p className="text-xs font-semibold text-ink-soft">{L(V('Chấm công theo tuần', 'Weekly attendance'))}</p>
          <Bars values={[62, 70, 68, 80, 76, 88, 84]} className="mt-2" />
        </div>
        <div className="space-y-2 sm:col-span-2">
          {[V('Đề xuất nghỉ phép', 'Leave request'), V('Duyệt bảng công', 'Timesheet approval'), V('Tuyển dụng mới', 'New hire')].map((x, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl p-2.5 text-xs ring-1 ring-line">
              <CheckCircle2 className={cn('h-4 w-4', i === 2 ? 'text-ink-faint' : 'text-emerald-500')} aria-hidden="true" />
              <span className="text-ink-soft">{L(x)}</span>
            </div>
          ))}
          <div className="flex items-center gap-2 rounded-xl bg-violet-50 p-2.5 text-xs text-violet-700">
            <Bot className="h-4 w-4" aria-hidden="true" />
            {L(V('Trợ lý AI nhân sự', 'AI HR assistant'))}
          </div>
        </div>
      </div>
    </Window>
  )
}

/* ---------------- Construction ---------------- */
export function ConstructionVisual() {
  const L = useL()
  const tasks = [
    { n: V('Móng & tầng hầm', 'Foundation & basement'), p: 100, c: 'bg-emerald-500' },
    { n: V('Kết cấu thân', 'Superstructure'), p: 72, c: 'bg-cobalt-500' },
    { n: V('Cơ điện (MEP)', 'MEP works'), p: 41, c: 'bg-cyan-500' },
    { n: V('Hoàn thiện', 'Finishing'), p: 12, c: 'bg-violet-500' },
  ]
  return (
    <Window title={L(V('ConBase · Tiến độ & chi phí công trình', 'ConBase · Project progress & cost'))}>
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="space-y-3 rounded-xl p-3 ring-1 ring-line sm:col-span-3">
          <p className="text-xs font-semibold text-ink-soft">{L(V('Tiến độ hạng mục', 'Work package progress'))}</p>
          {tasks.map((t, i) => (
            <div key={i}>
              <div className="flex justify-between text-[11px] text-ink-muted">
                <span>{L(t.n)}</span>
                <span>{t.p}%</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-surface">
                <div className={cn('h-2 rounded-full', t.c)} style={{ width: `${t.p}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-2.5 sm:col-span-2">
          <Kpi icon={Wallet} label={L(V('Chi phí / Ngân sách', 'Cost / Budget'))} value="—" />
          <Kpi icon={Package} label={L(V('Vật tư chờ duyệt', 'Materials pending'))} value="—" tone="cyan" />
          <div className="rounded-xl bg-amber-50 p-2.5 text-[11px] text-amber-700 ring-1 ring-amber-200">
            {L(V('Cảnh báo: hạng mục vượt định mức vật tư', 'Alert: material usage above norm'))}
          </div>
        </div>
      </div>
    </Window>
  )
}

/* ---------------- Real estate ---------------- */
export function RealEstateVisual() {
  const L = useL()
  const states = ['bg-emerald-400', 'bg-amber-400', 'bg-cobalt-400', 'bg-slate-200']
  const grid = Array.from({ length: 40 }, (_, i) => states[(i * 7 + (i >> 2)) % 4])
  return (
    <Window title={L(V('LandBase · Bảng hàng dự án', 'LandBase · Inventory board'))}>
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="rounded-xl p-3 ring-1 ring-line sm:col-span-3">
          <p className="mb-2 text-xs font-semibold text-ink-soft">{L(V('Tòa A · Tầng 10–14', 'Tower A · Floors 10–14'))}</p>
          <div className="grid grid-cols-8 gap-1">
            {grid.map((c, i) => (
              <div key={i} className={cn('aspect-square rounded', c)} />
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-3 text-[10px] text-ink-muted">
            {[
              ['bg-emerald-400', V('Còn trống', 'Available')],
              ['bg-amber-400', V('Giữ chỗ', 'Reserved')],
              ['bg-cobalt-400', V('Đã ký HĐ', 'Contracted')],
              ['bg-slate-200', V('Chưa mở bán', 'Not released')],
            ].map(([c, l], i) => (
              <span key={i} className="flex items-center gap-1">
                <span className={cn('h-2 w-2 rounded-sm', c as string)} />
                {L(l as Pair)}
              </span>
            ))}
          </div>
        </div>
        <div className="space-y-2.5 sm:col-span-2">
          <Kpi icon={Handshake} label={L(V('Booking trong tuần', 'Weekly bookings'))} value="—" tone="violet" />
          <Kpi icon={Wallet} label={L(V('Tiến độ thanh toán', 'Payment schedule'))} value="—" />
          <Kpi icon={Users} label={L(V('Sàn phân phối', 'Sales agencies'))} value="—" tone="cyan" />
        </div>
      </div>
    </Window>
  )
}

/* ---------------- Logistics ---------------- */
export function LogisticsVisual() {
  const L = useL()
  return (
    <Window title={L(V('CrmLogistics · Theo dõi lô hàng', 'CrmLogistics · Shipment tracking'))}>
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="relative overflow-hidden rounded-xl bg-surface p-3 ring-1 ring-line sm:col-span-3">
          <svg viewBox="0 0 240 130" className="h-36 w-full" aria-hidden="true">
            <path d="M20 110 C 60 90, 70 40, 120 50 S 190 20, 220 24" fill="none" stroke="#2563EB" strokeWidth="2.5" strokeDasharray="6 6" className="animate-dash" />
            {[
              [20, 110],
              [120, 50],
              [220, 24],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="9" fill={i === 1 ? '#06B6D4' : '#0B1F4B'} opacity="0.18" />
                <circle cx={x} cy={y} r="4.5" fill={i === 1 ? '#06B6D4' : '#0B1F4B'} />
              </g>
            ))}
          </svg>
          <div className="flex justify-between text-[10px] font-medium text-ink-muted">
            <span className="flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{L(V('Cảng đi', 'Origin'))}</span>
            <span className="flex items-center gap-1"><Route className="h-3 w-3" aria-hidden="true" />{L(V('Trung chuyển', 'Transit'))}</span>
            <span className="flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{L(V('Cảng đến', 'Destination'))}</span>
          </div>
        </div>
        <div className="sm:col-span-2">
          <Rows
            rows={[
              { a: 'SHP-0001', b: 'FCL', s: L(V('Đang vận chuyển', 'In transit')), tone: 'bg-cyan-50 text-cyan-700' },
              { a: 'SHP-0002', b: 'LCL', s: L(V('Thông quan', 'Customs')), tone: 'bg-amber-50 text-amber-700' },
              { a: 'SHP-0003', b: 'AIR', s: L(V('Đã giao', 'Delivered')), tone: 'bg-emerald-50 text-emerald-700' },
              { a: 'QT-0004', b: 'Quote', s: L(V('Chờ báo giá', 'Quoting')) },
            ]}
          />
        </div>
      </div>
    </Window>
  )
}

/* ---------------- AI ---------------- */
export function AiVisual() {
  const L = useL()
  return (
    <Window title={L(V('xFlow AI Agent · Xử lý chứng từ', 'xFlow AI Agent · Document processing'))}>
      <div className="space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink-muted ring-1 ring-line">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="rounded-2xl rounded-tl-sm bg-surface px-3.5 py-2.5 text-xs text-ink-soft">
            {L(V('Đọc 12 hóa đơn mới, đối chiếu với đơn mua hàng và tạo đề nghị thanh toán.', 'Read the 12 new invoices, match them with purchase orders and draft payment requests.'))}
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="flex-1 space-y-2 rounded-2xl rounded-tl-sm bg-white p-3 text-xs ring-1 ring-line">
            {[
              { I: ScanText, t: V('Trích xuất dữ liệu hóa đơn (OCR)', 'Extract invoice data (OCR)'), d: true },
              { I: Search, t: V('Đối chiếu PO & phiếu nhập kho', 'Match PO & goods receipt'), d: true },
              { I: GitBranch, t: V('Gửi phê duyệt theo hạn mức', 'Route for approval by limit'), d: false },
            ].map(({ I, t, d }, i) => (
              <div key={i} className="flex items-center gap-2">
                <I className="h-4 w-4 text-cobalt-500" aria-hidden="true" />
                <span className="flex-1 text-ink-soft">{L(t)}</span>
                {d ? <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" /> : <span className="h-3 w-3 animate-pulse2 rounded-full bg-cyan-400" />}
              </div>
            ))}
            <p className="border-t border-line pt-2 text-[11px] text-ink-muted">
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              {L(V('Mọi thao tác được ghi nhật ký và kiểm soát theo phân quyền.', 'Every action is logged and governed by access rights.'))}
            </p>
          </div>
        </div>
      </div>
    </Window>
  )
}

/* ---------------- Custom software ---------------- */
export function CustomVisual() {
  const L = useL()
  const blocks = [
    { I: Database, t: 'ERP' },
    { I: Workflow, t: 'BPM' },
    { I: Handshake, t: 'CRM' },
    { I: Factory, t: L(V('Chuyên ngành', 'Industry')) },
    { I: Globe, t: 'Portal' },
    { I: BarChart3, t: 'BI' },
    { I: Bot, t: 'AI' },
  ]
  return (
    <Window title={L(V('Kiến trúc hệ thống thiết kế riêng', 'Custom system blueprint'))}>
      <div className="rounded-xl bg-surface p-3 ring-1 ring-line">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{L(V('Tầng ứng dụng', 'Application layer'))}</p>
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {blocks.map(({ I, t }, i) => (
            <div key={i} className="flex flex-col items-center gap-1 rounded-lg bg-white px-1 py-2 text-[10px] font-semibold text-ink-soft ring-1 ring-line">
              <I className="h-4 w-4 text-cobalt-500" aria-hidden="true" />
              <span className="truncate">{t}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
        <div className="rounded-lg bg-cobalt-50 py-2 text-cobalt-600"><Workflow className="mx-auto mb-1 h-4 w-4" aria-hidden="true" />{L(V('Quy trình', 'Workflow'))}</div>
        <div className="rounded-lg bg-cyan-50 py-2 text-cyan-700"><Plug className="mx-auto mb-1 h-4 w-4" aria-hidden="true" />API</div>
        <div className="rounded-lg bg-violet-50 py-2 text-violet-700"><Sparkles className="mx-auto mb-1 h-4 w-4" aria-hidden="true" />AI Agent</div>
      </div>
      <div className="mt-2 flex items-center justify-between rounded-xl bg-navy px-3 py-2.5 text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5"><Database className="h-4 w-4 text-cyan-300" aria-hidden="true" />{L(V('Dữ liệu hợp nhất', 'Unified data'))}</span>
        <span className="flex items-center gap-1.5"><Lock className="h-4 w-4 text-cyan-300" aria-hidden="true" />RBAC · Audit</span>
      </div>
    </Window>
  )
}

/* ---------------- Executive dashboard ---------------- */
export function DashboardVisual() {
  const L = useL()
  return (
    <Window title={L(V('Bảng điều hành doanh nghiệp', 'Executive dashboard'))}>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Kpi icon={BarChart3} label={L(V('Doanh thu', 'Revenue'))} value="—" />
        <Kpi icon={Wallet} label={L(V('Chi phí', 'Cost'))} value="—" tone="cyan" />
        <Kpi icon={Layers} label={L(V('Dự án', 'Projects'))} value="—" tone="violet" />
        <Kpi icon={Users} label={L(V('Nhân sự', 'People'))} value="—" tone="emerald" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-5">
        <div className="rounded-xl p-3 ring-1 ring-line sm:col-span-3">
          <p className="text-xs font-semibold text-ink-soft">{L(V('Xu hướng theo tháng', 'Monthly trend'))}</p>
          <Line className="mt-2" />
        </div>
        <div className="rounded-xl p-3 ring-1 ring-line sm:col-span-2">
          <p className="text-xs font-semibold text-ink-soft">{L(V('Theo đơn vị', 'By business unit'))}</p>
          <Bars values={[48, 72, 60, 90, 55]} className="mt-2 h-16" />
        </div>
      </div>
    </Window>
  )
}

/* ---------------- ERP modules ---------------- */
export function ErpVisual() {
  const L = useL()
  const mods = [
    { I: Wallet, t: V('Tài chính', 'Finance') },
    { I: Package, t: V('Mua hàng', 'Procurement') },
    { I: Handshake, t: V('Bán hàng', 'Sales') },
    { I: Server, t: V('Kho', 'Inventory') },
    { I: Factory, t: V('Sản xuất', 'Production') },
    { I: Users, t: V('Nhân sự', 'HR') },
    { I: Building2, t: V('Đa công ty', 'Multi-company') },
    { I: LayoutDashboard, t: V('Báo cáo hợp nhất', 'Consolidation') },
  ]
  return (
    <Window title={L(V('ERP doanh nghiệp · Phân hệ', 'Enterprise ERP · Modules'))}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {mods.map(({ I, t }, i) => (
          <div key={i} className="flex items-center gap-2 rounded-xl p-2.5 text-xs font-medium text-ink-soft ring-1 ring-line">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-gradient-soft text-cobalt-500">
              <I className="h-4 w-4" aria-hidden="true" />
            </span>
            {L(t)}
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-surface p-3 ring-1 ring-line">
        <div className="flex items-center gap-2 text-[11px] text-ink-muted">
          <FileText className="h-4 w-4 text-cobalt-500" aria-hidden="true" />
          {L(V('Đơn mua hàng → Nhập kho → Hóa đơn → Thanh toán → Sổ cái', 'Purchase order → Goods receipt → Invoice → Payment → Ledger'))}
        </div>
      </div>
    </Window>
  )
}

/* ---------------- Architecture ---------------- */
export function ArchitectureVisual() {
  const L = useL()
  const layers = [
    { t: V('Kênh người dùng', 'Channels'), items: ['Web', 'Mobile', 'Portal', 'Chat'], c: 'bg-cyan-50 text-cyan-700' },
    { t: V('Ứng dụng nghiệp vụ', 'Business apps'), items: ['ERP', 'CRM', 'HRM', 'BPM'], c: 'bg-cobalt-50 text-cobalt-600' },
    { t: V('Nền tảng', 'Platform'), items: ['Workflow', 'AI Agent', 'API Gateway', 'IAM'], c: 'bg-violet-50 text-violet-700' },
    { t: V('Dữ liệu & hạ tầng', 'Data & infrastructure'), items: ['SQL', 'Data Warehouse', 'Cloud', 'On-premise'], c: 'bg-slate-100 text-slate-700' },
  ]
  return (
    <Window title={L(V('Kiến trúc tổng thể', 'Reference architecture'))}>
      <div className="space-y-2">
        {layers.map((l, i) => (
          <div key={i} className="grid grid-cols-[96px_1fr] items-center gap-2 sm:grid-cols-[130px_1fr]">
            <span className="text-[11px] font-semibold text-ink-muted">{L(l.t)}</span>
            <div className="grid grid-cols-4 gap-1.5">
              {l.items.map((x) => (
                <span key={x} className={cn('truncate rounded-lg px-1.5 py-2 text-center text-[10px] font-semibold', l.c)}>{x}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 border-t border-line pt-3 text-[11px] text-ink-muted">
        <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />{L(V('Bảo mật nhiều lớp', 'Defense in depth'))}</span>
        <span className="flex items-center gap-1"><Cloud className="h-3.5 w-3.5 text-cyan-600" aria-hidden="true" />Cloud / On-premise</span>
        <span className="flex items-center gap-1"><Plug className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />{L(V('Tích hợp mở', 'Open integration'))}</span>
      </div>
    </Window>
  )
}

/* ---------------- Transformation roadmap ---------------- */
export function TransformationVisual() {
  const L = useL()
  const steps = [
    { I: Search, t: V('Đánh giá hiện trạng', 'Assessment') },
    { I: Compass, t: V('Lộ trình', 'Roadmap') },
    { I: Layers, t: V('Kiến trúc', 'Architecture') },
    { I: Rocket, t: V('Triển khai', 'Delivery') },
    { I: BrainCircuit, t: V('Tối ưu bằng AI', 'AI optimisation') },
  ]
  return (
    <Window title={L(V('Lộ trình chuyển đổi số', 'Digital transformation roadmap'))}>
      <ol className="relative grid gap-3 sm:grid-cols-5">
        <span className="absolute left-4 top-4 hidden h-0.5 w-[calc(100%-2rem)] bg-gradient-to-r from-cobalt-500 via-cyan-400 to-violet-500 sm:block" aria-hidden="true" />
        {steps.map(({ I, t }, i) => (
          <li key={i} className="relative flex items-center gap-2 sm:flex-col sm:text-center">
            <span className="z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-cobalt-500 shadow-card ring-1 ring-line">
              <I className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-semibold text-ink-soft">
              <span className="text-ink-faint">0{i + 1} · </span>
              {L(t)}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-xl bg-surface p-3 ring-1 ring-line">
        <Line color="#8B5CF6" className="h-12" />
        <p className="text-[11px] text-ink-muted">{L(V('Mức độ trưởng thành số theo từng giai đoạn', 'Digital maturity across phases'))}</p>
      </div>
    </Window>
  )
}

const registry: Record<string, () => JSX.Element> = {
  ecosystem: EcosystemVisual,
  hr: HrVisual,
  construction: ConstructionVisual,
  realestate: RealEstateVisual,
  logistics: LogisticsVisual,
  ai: AiVisual,
  custom: CustomVisual,
  dashboard: DashboardVisual,
  erp: ErpVisual,
  architecture: ArchitectureVisual,
  transformation: TransformationVisual,
}

export const visualNames = Object.keys(registry)

export function Visual({ name, className }: { name?: string; className?: string }) {
  const C = name ? registry[name] : undefined
  if (!C) return null
  return (
    <div className={className}>
      <C />
    </div>
  )
}
