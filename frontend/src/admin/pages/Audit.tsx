import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Table, Input, Pager, fmtDateTime } from '../ui'

interface Row { id: number; userEmail?: string; action: string; entityType?: string; entityId?: string; details?: string; ip?: string; createdAt: string }

export default function Audit() {
  const L = useL()
  const { lang } = useAdminLang()
  const [page, setPage] = useState(1)
  const [action, setAction] = useState('')
  const q = useQuery({ queryKey: ['audit', page, action], queryFn: () => api<{ items: Row[]; total: number; page: number; pageSize: number }>(`/api/admin/audit?page=${page}${action ? `&action=${encodeURIComponent(action)}` : ''}`) })
  return (
    <>
      <PageHeader title={L('Nhật ký hệ thống', 'Audit log')} subtitle={L('Ghi lại đăng nhập, thay đổi nội dung, cấu hình, phân quyền, xuất dữ liệu và tải tệp.', 'Records sign-ins, content, settings and permission changes, exports and downloads.')} />
      <div className="mb-4 max-w-xs">
        <Input placeholder={L('Lọc theo hành động (vd: content, lead, auth)', 'Filter by action (e.g. content, lead, auth)')} value={action} onChange={(e) => { setAction(e.target.value); setPage(1) }} />
      </div>
      {q.isLoading || !q.data ? (
        <Loading />
      ) : (
        <>
          <Table head={[L('Thời gian', 'Time'), L('Người dùng', 'User'), L('Hành động', 'Action'), L('Đối tượng', 'Entity'), L('Chi tiết', 'Details'), 'IP']}>
            {q.data.items.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-4 py-2 text-xs text-ink-muted">{fmtDateTime(r.createdAt, lang)}</td>
                <td className="px-4 py-2 text-xs">{r.userEmail ?? '—'}</td>
                <td className="px-4 py-2 font-mono text-xs text-cobalt-600">{r.action}</td>
                <td className="px-4 py-2 text-xs">{[r.entityType, r.entityId].filter(Boolean).join(' #')}</td>
                <td className="max-w-md truncate px-4 py-2 font-mono text-[11px] text-ink-muted" title={r.details}>{r.details}</td>
                <td className="px-4 py-2 font-mono text-[11px] text-ink-faint">{r.ip}</td>
              </tr>
            ))}
          </Table>
          <Pager page={q.data.page} total={q.data.total} pageSize={q.data.pageSize} onPage={setPage} />
        </>
      )}
    </>
  )
}
