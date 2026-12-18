import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Badge, Table, Select, Empty, fmtDateTime } from '../ui'
import { DEMO_STATUSES, PRODUCTS, SLOTS, label } from '../labels'

interface DemoRow {
  id: number
  leadId: number
  preferredDate?: string
  preferredTimeSlot?: string
  scheduledAt?: string
  meetingLink?: string
  status: string
  code: string
  fullName: string
  company?: string
  email: string
  phone?: string
  productKey?: string
  createdAt: string
  assignedToName?: string
}

export default function Demos() {
  const L = useL()
  const { lang } = useAdminLang()
  const [status, setStatus] = useState('')
  const q = useQuery({ queryKey: ['demos', status], queryFn: () => api<DemoRow[]>(`/api/admin/demos${status ? `?status=${status}` : ''}`) })
  return (
    <>
      <PageHeader title={L('Lịch Demo', 'Demo bookings')} subtitle={L('Tạo tự động khi khách gửi yêu cầu "Đặt lịch Demo". Cập nhật lịch trong trang chi tiết lead.', 'Created automatically from "Book a demo" requests. Update schedules from the lead detail page.')} />
      <div className="mb-4 max-w-xs">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={L('Trạng thái', 'Status')}>
          <option value="">{L('Tất cả trạng thái', 'All statuses')}</option>
          {Object.keys(DEMO_STATUSES).map((s) => (
            <option key={s} value={s}>
              {label(DEMO_STATUSES, s, lang)}
            </option>
          ))}
        </Select>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.length ? (
        <Empty>{L('Chưa có lịch demo.', 'No demo bookings.')}</Empty>
      ) : (
        <Table head={[L('Khách hàng', 'Contact'), L('Sản phẩm', 'Product'), L('Mong muốn', 'Requested'), L('Đã chốt', 'Scheduled'), L('Phụ trách', 'Owner'), L('Trạng thái', 'Status')]}>
          {q.data.map((d) => (
            <tr key={d.id} className="hover:bg-surface/60">
              <td className="px-4 py-3">
                <Link to={`/admin/leads/${d.leadId}`} className="font-semibold text-ink hover:text-cobalt">
                  {d.fullName}
                </Link>
                <p className="text-xs text-ink-muted">
                  {d.code} · {d.company}
                </p>
              </td>
              <td className="px-4 py-3 text-sm">{d.productKey ? PRODUCTS[d.productKey] : '—'}</td>
              <td className="px-4 py-3 text-xs">
                {d.preferredDate?.slice(0, 10) ?? '—'} {d.preferredTimeSlot && label(SLOTS, d.preferredTimeSlot, lang)}
              </td>
              <td className="px-4 py-3 text-xs">
                {fmtDateTime(d.scheduledAt, lang)}
                {d.meetingLink && (
                  <a href={d.meetingLink} target="_blank" rel="noopener noreferrer" className="block text-cobalt">
                    {L('Link họp', 'Meeting link')}
                  </a>
                )}
              </td>
              <td className="px-4 py-3 text-xs">{d.assignedToName ?? '—'}</td>
              <td className="px-4 py-3">
                <Badge tone={d.status}>{label(DEMO_STATUSES, d.status, lang)}</Badge>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  )
}
