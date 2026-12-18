import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Phone, Mail, Paperclip, Download, MessageSquare } from 'lucide-react'
import { api } from '../../lib/api'
import { useAdminLang, useL, Loading, Panel, Badge, Btn, Field, Select, Textarea, Input, useToast, useErrorText, fmtDateTime, toLocalInput, fromLocalInput } from '../ui'
import { ACTIVITY, DEMO_STATUSES, INDUSTRIES, LEAD_STATUSES, LEAD_TYPES, PRODUCTS, SLOTS, label } from '../labels'
import { useCan } from '../AdminApp'

interface LeadFull {
  id: number
  code: string
  type: string
  status: string
  fullName: string
  jobTitle?: string
  company?: string
  website?: string
  email: string
  phone?: string
  industry?: string
  companySize?: string
  productKey?: string
  systemTypes?: string
  message?: string
  currentSoftware?: string
  budget?: string
  timeline?: string
  lang: string
  sourcePage?: string
  referrer?: string
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  assignedToId?: number
  assignedToName?: string
  consentAt?: string
  createdAt: string
}
interface Detail {
  lead: LeadFull
  activities: { id: number; type: string; content: string; createdAt: string; userName?: string }[]
  attachments: { id: number; originalName: string; contentType: string; size: number; createdAt: string }[]
  demo?: { id: number; preferredDate?: string; preferredTimeSlot?: string; scheduledAt?: string; meetingLink?: string; status: string; notes?: string } | null
  outbox: { id: number; channel: string; status: string; attempts: number; lastError?: string; createdAt: string; processedAt?: string }[]
}

const BUDGETS: Record<string, [string, string]> = {
  lt500m: ['Dưới 500 triệu', '< 500M VND'],
  '500m-1b': ['500 triệu – 1 tỷ', '500M – 1B VND'],
  '1b-3b': ['1 – 3 tỷ', '1 – 3B VND'],
  '3b-10b': ['3 – 10 tỷ', '3 – 10B VND'],
  gt10b: ['Trên 10 tỷ', '> 10B VND'],
  undecided: ['Chưa xác định', 'Undecided'],
}
const TIMELINES: Record<string, [string, string]> = {
  asap: ['Càng sớm càng tốt', 'ASAP'],
  '1-3m': ['1 – 3 tháng', '1 – 3 months'],
  '3-6m': ['3 – 6 tháng', '3 – 6 months'],
  '6m+': ['Sau 6 tháng', '6+ months'],
  undecided: ['Chưa xác định', 'Undecided'],
}

export default function LeadDetail() {
  const { id } = useParams()
  const L = useL()
  const { lang } = useAdminLang()
  const can = useCan()
  const manage = can('leads.manage')
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const q = useQuery({ queryKey: ['lead', id], queryFn: () => api<Detail>(`/api/admin/leads/${id}`) })
  const assignable = useQuery({ queryKey: ['assignable'], queryFn: () => api<{ id: number; fullName: string }[]>('/api/admin/users/assignable') })
  const [status, setStatus] = useState('')
  const [assignee, setAssignee] = useState('')
  const [note, setNote] = useState('')
  const [noteType, setNoteType] = useState('note')
  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState<Detail['demo']>(null)

  useEffect(() => {
    if (q.data) {
      setStatus(q.data.lead.status)
      setAssignee(q.data.lead.assignedToId ? String(q.data.lead.assignedToId) : '')
      setDemo(q.data.demo ?? null)
    }
  }, [q.data])

  if (q.isLoading) return <Loading />
  if (!q.data) return <p className="text-ink-muted">{errText(q.error)}</p>
  const { lead, activities, attachments, outbox } = q.data
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['lead', id] })
    qc.invalidateQueries({ queryKey: ['leads'] })
  }

  async function saveLead() {
    setBusy(true)
    try {
      await api(`/api/admin/leads/${id}`, { method: 'PUT', json: { status, assignedToId: assignee ? Number(assignee) : null, clearAssignee: !assignee && !!lead.assignedToId } })
      toast('ok', L('Đã cập nhật lead.', 'Lead updated.'))
      refresh()
    } catch (e) {
      toast('error', errText(e))
    } finally {
      setBusy(false)
    }
  }
  async function addNote() {
    if (!note.trim()) return
    try {
      await api(`/api/admin/leads/${id}/activities`, { method: 'POST', json: { type: noteType, content: note } })
      setNote('')
      refresh()
    } catch (e) {
      toast('error', errText(e))
    }
  }
  async function saveDemo() {
    if (!demo) return
    try {
      await api(`/api/admin/demos/${demo.id}`, { method: 'PUT', json: { status: demo.status, scheduledAt: demo.scheduledAt || null, meetingLink: demo.meetingLink || null, notes: demo.notes || null } })
      toast('ok', L('Đã cập nhật lịch demo.', 'Demo updated.'))
      refresh()
    } catch (e) {
      toast('error', errText(e))
    }
  }

  const rows: [string, React.ReactNode][] = [
    [L('Nhu cầu', 'Type'), label(LEAD_TYPES, lead.type, lang)],
    [L('Chức vụ', 'Job title'), lead.jobTitle],
    [L('Doanh nghiệp', 'Company'), lead.company],
    ['Website', lead.website && <a href={lead.website.includes('://') ? lead.website : `https://${lead.website}`} target="_blank" rel="noopener noreferrer nofollow" className="text-cobalt">{lead.website}</a>],
    [L('Ngành nghề', 'Industry'), lead.industry && label(INDUSTRIES, lead.industry, lang)],
    [L('Quy mô', 'Company size'), lead.companySize],
    [L('Sản phẩm', 'Product'), lead.productKey && PRODUCTS[lead.productKey]],
    [L('Loại hệ thống', 'System types'), lead.systemTypes?.toUpperCase().split(',').join(', ')],
    [L('Phần mềm đang dùng', 'Current software'), lead.currentSoftware],
    [L('Ngân sách', 'Budget'), lead.budget && (BUDGETS[lead.budget]?.[lang === 'vi' ? 0 : 1] ?? lead.budget)],
    [L('Thời gian triển khai', 'Timeline'), lead.timeline && (TIMELINES[lead.timeline]?.[lang === 'vi' ? 0 : 1] ?? lead.timeline)],
    [L('Ngôn ngữ', 'Language'), lead.lang.toUpperCase()],
    [L('Trang gửi', 'Source page'), lead.sourcePage],
    ['Referrer', lead.referrer],
    ['UTM', [lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(' / ')],
    [L('Đồng ý xử lý dữ liệu', 'Consent'), fmtDateTime(lead.consentAt, lang)],
  ]
  const phone = (lead.phone ?? '').replace(/[^+\d]/g, '')

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link to="/admin/leads" className="rounded-lg p-2 text-ink-muted hover:bg-white hover:text-cobalt" aria-label={L('Quay lại', 'Back')}>
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-semibold text-cobalt">{lead.code}</p>
          <h1 className="font-display text-xl font-bold text-ink">
            {lead.fullName} {lead.company && <span className="font-normal text-ink-muted">· {lead.company}</span>}
          </h1>
          <p className="text-xs text-ink-faint">{fmtDateTime(lead.createdAt, lang)}</p>
        </div>
        <Badge tone={lead.status}>{label(LEAD_STATUSES, lead.status, lang)}</Badge>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Panel title={L('Thông tin liên hệ', 'Contact')}>
            <div className="flex flex-wrap gap-2">
              <a href={`mailto:${lead.email}`}>
                <Btn variant="secondary">
                  <Mail className="h-4 w-4" /> {lead.email}
                </Btn>
              </a>
              {phone && (
                <a href={`tel:${phone}`}>
                  <Btn variant="secondary">
                    <Phone className="h-4 w-4" /> {lead.phone}
                  </Btn>
                </a>
              )}
              {phone && (
                <a href={`https://zalo.me/${phone.replace(/^\+84/, '0').replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                  <Btn variant="secondary">
                    <MessageSquare className="h-4 w-4" /> Zalo
                  </Btn>
                </a>
              )}
            </div>
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {rows
                .filter(([, v]) => v && v !== '—')
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs font-semibold text-ink-muted">{k}</dt>
                    <dd className="break-words text-sm text-ink">{v}</dd>
                  </div>
                ))}
            </dl>
          </Panel>
          {lead.message && (
            <Panel title={L('Nội dung / mô tả bài toán', 'Message / problem description')}>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{lead.message}</p>
            </Panel>
          )}
          {attachments.length > 0 && (
            <Panel title={L('Tài liệu đính kèm', 'Attachments')}>
              <ul className="space-y-2">
                {attachments.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <Paperclip className="h-4 w-4 shrink-0 text-ink-faint" />
                      <span className="truncate">{a.originalName}</span>
                      <span className="shrink-0 text-xs text-ink-faint">{(a.size / 1024).toFixed(0)} KB</span>
                    </span>
                    <a href={`/api/admin/leads/${lead.id}/attachments/${a.id}`} className="shrink-0 text-cobalt" aria-label={L('Tải xuống', 'Download')}>
                      <Download className="h-4 w-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title={L('Lịch sử xử lý', 'Activity history')}>
            {manage && (
              <div className="mb-4 space-y-2">
                <div className="flex gap-2">
                  <Select className="max-w-[150px]" value={noteType} onChange={(e) => setNoteType(e.target.value)}>
                    {['note', 'call', 'email', 'meeting'].map((k) => (
                      <option key={k} value={k}>
                        {label(ACTIVITY, k, lang)}
                      </option>
                    ))}
                  </Select>
                  <Btn onClick={addNote} disabled={!note.trim()}>
                    {L('Thêm', 'Add')}
                  </Btn>
                </div>
                <Textarea rows={2} placeholder={L('Ghi chú cuộc gọi, email, kết quả trao đổi...', 'Notes on calls, emails, outcomes...')} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            )}
            <ol className="relative space-y-4 border-l border-line pl-5">
              {activities.map((a) => (
                <li key={a.id}>
                  <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-cobalt-200 ring-4 ring-white" />
                  <p className="text-xs text-ink-faint">
                    <strong className="font-semibold text-ink-soft">{label(ACTIVITY, a.type, lang)}</strong> · {a.userName ?? L('Hệ thống', 'System')} · {fmtDateTime(a.createdAt, lang)}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">{a.content}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <aside className="space-y-5">
          <Panel title={L('Xử lý', 'Handling')}>
            <fieldset disabled={!manage} className="space-y-3">
              <Field label={L('Trạng thái', 'Status')}>
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {Object.keys(LEAD_STATUSES).map((s) => (
                    <option key={s} value={s}>
                      {label(LEAD_STATUSES, s, lang)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={L('Người phụ trách', 'Owner')}>
                <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                  <option value="">{L('Chưa phân công', 'Unassigned')}</option>
                  {(assignable.data ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                    </option>
                  ))}
                </Select>
              </Field>
              {manage && (
                <Btn className="w-full" onClick={saveLead} loading={busy}>
                  {L('Cập nhật', 'Update')}
                </Btn>
              )}
            </fieldset>
          </Panel>
          {demo && (
            <Panel title={L('Lịch demo', 'Demo booking')}>
              <p className="mb-3 text-sm text-ink-soft">
                {L('Khách mong muốn', 'Requested')}: {demo.preferredDate?.slice(0, 10) ?? L('chưa chọn ngày', 'no date')} {demo.preferredTimeSlot && `· ${label(SLOTS, demo.preferredTimeSlot, lang)}`}
              </p>
              <fieldset disabled={!manage} className="space-y-3">
                <Field label={L('Trạng thái demo', 'Demo status')}>
                  <Select value={demo.status} onChange={(e) => setDemo({ ...demo, status: e.target.value })}>
                    {Object.keys(DEMO_STATUSES).map((s) => (
                      <option key={s} value={s}>
                        {label(DEMO_STATUSES, s, lang)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={L('Thời gian chốt', 'Scheduled at')}>
                  <Input type="datetime-local" value={toLocalInput(demo.scheduledAt)} onChange={(e) => setDemo({ ...demo, scheduledAt: fromLocalInput(e.target.value) ?? undefined })} />
                </Field>
                <Field label={L('Link họp (https://)', 'Meeting link (https://)')}>
                  <Input value={demo.meetingLink ?? ''} onChange={(e) => setDemo({ ...demo, meetingLink: e.target.value })} />
                </Field>
                <Field label={L('Ghi chú', 'Notes')}>
                  <Textarea rows={2} value={demo.notes ?? ''} onChange={(e) => setDemo({ ...demo, notes: e.target.value })} />
                </Field>
                {manage && (
                  <Btn className="w-full" variant="secondary" onClick={saveDemo}>
                    {L('Lưu lịch demo', 'Save demo')}
                  </Btn>
                )}
              </fieldset>
            </Panel>
          )}
          <Panel title={L('Email & tích hợp', 'Emails & integrations')}>
            {outbox.length === 0 ? (
              <p className="text-sm text-ink-faint">—</p>
            ) : (
              <ul className="space-y-2">
                {outbox.map((o) => (
                  <li key={o.id} className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink-soft">
                        {o.channel} #{o.id}
                      </span>
                      <Badge tone={o.status}>{o.status}</Badge>
                    </div>
                    <p className="text-ink-faint">
                      {L('Lần thử', 'Attempts')}: {o.attempts} · {fmtDateTime(o.processedAt ?? o.createdAt, lang)}
                    </p>
                    {o.lastError && <p className="truncate text-red-600" title={o.lastError}>{o.lastError}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  )
}
