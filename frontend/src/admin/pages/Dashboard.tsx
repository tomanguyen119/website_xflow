import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Inbox, FileText, CalendarCheck, Mail } from 'lucide-react'
import { api } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Panel, Loading, Badge, Empty, fmtDateTime } from '../ui'
import { label, LEAD_STATUSES, LEAD_TYPES, PRODUCTS, SLOTS, DEMO_STATUSES } from '../labels'
import { useCan } from '../AdminApp'

interface Dash {
  leadsByStatus: Record<string, number>
  leadsByType: Record<string, number>
  leadsBySource: Record<string, number>
  daily: { day: string; count: number }[]
  content: { type: string; lang: string; status: string; count: number }[]
  recent: { id: number; code: string; type: string; status: string; fullName: string; company?: string; createdAt: string }[]
  outbox: Record<string, number>
  upcomingDemos: { id: number; leadId: number; preferredDate?: string; preferredTimeSlot?: string; scheduledAt?: string; status: string; fullName: string; company?: string; productKey?: string }[]
}

export default function Dashboard() {
  const L = useL()
  const { lang } = useAdminLang()
  const can = useCan()
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dash>('/api/admin/dashboard') })
  if (!q.data) return <Loading />
  const d = q.data
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0)
  const totalLeads = sum(d.leadsByStatus) - (d.leadsByStatus.spam ?? 0)
  const published = d.content.filter((c) => c.status === 'published').reduce((a, c) => a + c.count, 0)
  const drafts = d.content.filter((c) => c.status !== 'published').reduce((a, c) => a + c.count, 0)

  // 30-day sparkline
  const days: { day: string; count: number }[] = []
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
    days.push({ day: dt, count: d.daily.find((x) => x.day === dt)?.count ?? 0 })
  }
  const max = Math.max(1, ...days.map((x) => x.count))

  const stats = [
    { icon: Inbox, label: L('Lead (không tính spam)', 'Leads (excl. spam)'), value: totalLeads, sub: `${d.leadsByStatus.new ?? 0} ${L('mới', 'new')}` },
    { icon: CalendarCheck, label: L('Lịch demo đang chờ', 'Open demo bookings'), value: d.upcomingDemos.length, sub: L('chờ xác nhận / đã xác nhận', 'requested / confirmed') },
    { icon: FileText, label: L('Bản dịch đã xuất bản', 'Published translations'), value: published, sub: `${drafts} ${L('nháp / hẹn giờ', 'draft / scheduled')}` },
    { icon: Mail, label: L('Email chờ gửi', 'Pending emails'), value: d.outbox.pending ?? 0, sub: `${d.outbox.sent ?? 0} ${L('đã gửi', 'sent')} · ${d.outbox.failed ?? 0} ${L('lỗi', 'failed')}` },
  ]

  return (
    <>
      <PageHeader title={L('Tổng quan', 'Dashboard')} subtitle={L('Số liệu được tính trực tiếp từ dữ liệu hệ thống.', 'Figures are computed live from system data.')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <div key={i} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line">
            <div className="flex items-center gap-2 text-sm text-ink-muted">
              <s.icon className="h-4 w-4 text-cobalt-500" /> {s.label}
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-ink">{s.value}</p>
            <p className="mt-1 text-xs text-ink-faint">{s.sub}</p>
          </div>
        ))}
      </div>
      {(d.outbox.pending ?? 0) > 0 && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
          {L('Có email đang chờ gửi. Nếu SMTP chưa được cấu hình (Smtp:Host), email sẽ được giữ lại và tự gửi khi cấu hình xong.', 'Some emails are pending. If SMTP (Smtp:Host) is not configured, they are kept and sent automatically once configured.')}
        </p>
      )}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title={L('Lead 30 ngày qua', 'Leads – last 30 days')} className="xl:col-span-2">
          <div className="flex h-40 items-end gap-1" role="img" aria-label={L('Biểu đồ lead theo ngày', 'Daily leads chart')}>
            {days.map((x) => (
              <div key={x.day} className="group relative flex-1">
                <div className="rounded-t bg-gradient-to-t from-cobalt-500 to-cyan-400" style={{ height: `${(x.count / max) * 150 + 2}px`, opacity: x.count ? 1 : 0.25 }} />
                <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-navy px-1.5 py-0.5 text-[10px] text-white group-hover:block">
                  {x.day.slice(5)}: {x.count}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-ink-faint">
            <span>{days[0].day}</span>
            <span>{days[29].day}</span>
          </div>
        </Panel>
        <Panel title={L('Theo loại nhu cầu', 'By request type')}>
          <Bars data={d.leadsByType} fmt={(k) => label(LEAD_TYPES, k, lang)} />
          <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-muted">{L('Theo nguồn (UTM)', 'By source (UTM)')}</h3>
          <Bars data={d.leadsBySource} fmt={(k) => (k === 'direct' ? L('Trực tiếp / không rõ', 'Direct / unknown') : k)} />
        </Panel>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {can('leads.view') && (
          <Panel title={L('Lead mới nhất', 'Latest leads')} actions={<Link to="/admin/leads" className="text-sm font-semibold text-cobalt">{L('Tất cả', 'View all')}</Link>}>
            {d.recent.length === 0 ? (
              <Empty>{L('Chưa có lead nào.', 'No leads yet.')}</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {d.recent.map((r) => (
                  <li key={r.id}>
                    <Link to={`/admin/leads/${r.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-surface">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {r.fullName} {r.company && <span className="font-normal text-ink-muted">· {r.company}</span>}
                        </p>
                        <p className="text-xs text-ink-faint">
                          {r.code} · {label(LEAD_TYPES, r.type, lang)} · {fmtDateTime(r.createdAt, lang)}
                        </p>
                      </div>
                      <Badge tone={r.status}>{label(LEAD_STATUSES, r.status, lang)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        {can('leads.view') && (
          <Panel title={L('Lịch demo sắp tới', 'Upcoming demos')} actions={<Link to="/admin/demos" className="text-sm font-semibold text-cobalt">{L('Tất cả', 'View all')}</Link>}>
            {d.upcomingDemos.length === 0 ? (
              <Empty>{L('Không có lịch demo đang chờ.', 'No open demo bookings.')}</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {d.upcomingDemos.map((x) => (
                  <li key={x.id}>
                    <Link to={`/admin/leads/${x.leadId}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-surface">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {x.fullName} {x.company && <span className="font-normal text-ink-muted">· {x.company}</span>}
                        </p>
                        <p className="text-xs text-ink-faint">
                          {x.productKey ? PRODUCTS[x.productKey] ?? x.productKey : '—'} ·{' '}
                          {x.scheduledAt ? fmtDateTime(x.scheduledAt, lang) : `${x.preferredDate?.slice(0, 10) ?? L('chưa chọn ngày', 'no date')} ${x.preferredTimeSlot ? label(SLOTS, x.preferredTimeSlot, lang) : ''}`}
                        </p>
                      </div>
                      <Badge tone={x.status}>{label(DEMO_STATUSES, x.status, lang)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </>
  )
}

function Bars({ data, fmt }: { data: Record<string, number>; fmt: (k: string) => string }) {
  const L = useL()
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...entries.map((e) => e[1]))
  if (!entries.length) return <p className="text-sm text-ink-faint">{L('Chưa có dữ liệu.', 'No data yet.')}</p>
  return (
    <ul className="space-y-2">
      {entries.map(([k, v]) => (
        <li key={k}>
          <div className="flex justify-between text-xs text-ink-soft">
            <span>{fmt(k)}</span>
            <span className="font-semibold">{v}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-surface">
            <div className="h-1.5 rounded-full bg-cobalt-500" style={{ width: `${(v / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
