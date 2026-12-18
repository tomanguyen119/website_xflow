import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { api } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Badge, Table, Input, Select, Btn, Empty, Pager, fmtDateTime } from '../ui'
import { LEAD_STATUSES, LEAD_TYPES, INDUSTRIES, PRODUCTS, label } from '../labels'
import { useCan } from '../AdminApp'

interface LeadRow {
  id: number
  code: string
  type: string
  status: string
  fullName: string
  company?: string
  email: string
  phone: string
  productKey?: string
  industry?: string
  utmSource?: string
  lang: string
  createdAt: string
  assignedToName?: string
}

const REQUEST_TYPES = ['custom_software', 'consultation', 'erp_consulting', 'ai_consulting', 'quote']

/** Lead list. With `requests`, it is pre-filtered to consultation / custom software requests. */
export default function Leads({ requests }: { requests?: boolean }) {
  const L = useL()
  const { lang } = useAdminLang()
  const can = useCan()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const assignable = useQuery({ queryKey: ['assignable'], queryFn: () => api<{ id: number; fullName: string }[]>('/api/admin/users/assignable') })

  const filters = ['status', 'type', 'product', 'industry', 'source', 'assigned', 'from', 'to', 'q', 'page'] as const
  const qs = new URLSearchParams()
  for (const k of filters) {
    const v = params.get(k)
    if (v) qs.set(k, v)
  }
  if (requests && !qs.get('type')) qs.set('type', 'custom_software')
  const list = useQuery({ queryKey: ['leads', qs.toString()], queryFn: () => api<{ items: LeadRow[]; total: number; page: number; pageSize: number }>(`/api/admin/leads?${qs}`) })

  const setF = (k: string, v: string) => {
    const n = new URLSearchParams(params)
    if (v) n.set(k, v)
    else n.delete(k)
    if (k !== 'page') n.delete('page')
    setParams(n)
  }
  const exportQs = new URLSearchParams(qs)
  exportQs.delete('page')

  return (
    <>
      <PageHeader
        title={requests ? L('Yêu cầu tư vấn & thiết kế phần mềm', 'Consultation & software requests') : L('Khách hàng tiềm năng (Lead)', 'Leads')}
        subtitle={L('Mọi biểu mẫu trên website đều được lưu tại đây kèm nguồn, sản phẩm, ngành nghề và lịch sử xử lý.', 'Every website form submission is stored here with source, product, industry and history.')}
        actions={
          can('leads.manage') && (
            <a href={`/api/admin/leads/export?${exportQs}`}>
              <Btn variant="secondary">
                <Download className="h-4 w-4" /> {L('Xuất CSV', 'Export CSV')}
              </Btn>
            </a>
          )
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <form
          className="sm:col-span-2"
          onSubmit={(e) => {
            e.preventDefault()
            setF('q', q)
          }}
        >
          <Input placeholder={L('Tên, email, công ty, mã, SĐT...', 'Name, email, company, code, phone...')} value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <Select value={params.get('status') ?? ''} onChange={(e) => setF('status', e.target.value)} aria-label={L('Trạng thái', 'Status')}>
          <option value="">{L('Mọi trạng thái (trừ spam)', 'All statuses (excl. spam)')}</option>
          {Object.keys(LEAD_STATUSES).map((s) => (
            <option key={s} value={s}>
              {label(LEAD_STATUSES, s, lang)}
            </option>
          ))}
        </Select>
        <Select value={params.get('type') ?? (requests ? 'custom_software' : '')} onChange={(e) => setF('type', e.target.value)} aria-label={L('Loại', 'Type')}>
          {!requests && <option value="">{L('Mọi nhu cầu', 'All types')}</option>}
          {(requests ? REQUEST_TYPES : Object.keys(LEAD_TYPES)).map((s) => (
            <option key={s} value={s}>
              {label(LEAD_TYPES, s, lang)}
            </option>
          ))}
        </Select>
        <Select value={params.get('product') ?? ''} onChange={(e) => setF('product', e.target.value)} aria-label={L('Sản phẩm', 'Product')}>
          <option value="">{L('Mọi sản phẩm', 'All products')}</option>
          {Object.entries(PRODUCTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select value={params.get('industry') ?? ''} onChange={(e) => setF('industry', e.target.value)} aria-label={L('Ngành', 'Industry')}>
          <option value="">{L('Mọi ngành', 'All industries')}</option>
          {Object.keys(INDUSTRIES).map((k) => (
            <option key={k} value={k}>
              {label(INDUSTRIES, k, lang)}
            </option>
          ))}
        </Select>
        <Select value={params.get('assigned') ?? ''} onChange={(e) => setF('assigned', e.target.value)} aria-label={L('Phụ trách', 'Owner')}>
          <option value="">{L('Mọi người phụ trách', 'All owners')}</option>
          {(assignable.data ?? []).map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </Select>
        <div className="flex gap-1">
          <Input type="date" value={params.get('from') ?? ''} onChange={(e) => setF('from', e.target.value)} aria-label={L('Từ ngày', 'From')} />
          <Input type="date" value={params.get('to') ?? ''} onChange={(e) => setF('to', e.target.value)} aria-label={L('Đến ngày', 'To')} />
        </div>
      </div>
      {list.isLoading ? (
        <Loading />
      ) : !list.data?.items.length ? (
        <Empty>{L('Không có lead phù hợp.', 'No matching leads.')}</Empty>
      ) : (
        <>
          <Table head={[L('Mã', 'Code'), L('Khách hàng', 'Contact'), L('Nhu cầu', 'Type'), L('Sản phẩm / Ngành', 'Product / Industry'), L('Nguồn', 'Source'), L('Phụ trách', 'Owner'), L('Trạng thái', 'Status'), L('Ngày gửi', 'Received')]}>
            {list.data.items.map((r) => (
              <tr key={r.id} className="hover:bg-surface/60">
                <td className="whitespace-nowrap px-4 py-3">
                  <Link to={`/admin/leads/${r.id}`} className="font-mono text-xs font-semibold text-cobalt hover:underline">
                    {r.code}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Link to={`/admin/leads/${r.id}`} className="font-semibold text-ink hover:text-cobalt">
                    {r.fullName}
                  </Link>
                  <p className="text-xs text-ink-muted">{[r.company, r.email].filter(Boolean).join(' · ')}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs">{label(LEAD_TYPES, r.type, lang)}</td>
                <td className="px-4 py-3 text-xs text-ink-soft">
                  {r.productKey ? PRODUCTS[r.productKey] : '—'}
                  <br />
                  <span className="text-ink-faint">{r.industry ? label(INDUSTRIES, r.industry, lang) : ''}</span>
                </td>
                <td className="px-4 py-3 text-xs text-ink-soft">{r.utmSource || L('Trực tiếp', 'Direct')}</td>
                <td className="px-4 py-3 text-xs text-ink-soft">{r.assignedToName ?? '—'}</td>
                <td className="px-4 py-3">
                  <Badge tone={r.status}>{label(LEAD_STATUSES, r.status, lang)}</Badge>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted">{fmtDateTime(r.createdAt, lang)}</td>
              </tr>
            ))}
          </Table>
          <Pager page={list.data.page} total={list.data.total} pageSize={list.data.pageSize} onPage={(p) => setF('page', String(p))} />
        </>
      )}
    </>
  )
}
