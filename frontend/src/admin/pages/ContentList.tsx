import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, ExternalLink, Trash2, Star, FlaskConical, Lock } from 'lucide-react'
import { api } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Badge, Table, Input, Btn, Empty, useToast, useErrorText, fmtDateTime } from '../ui'
import { CONTENT_KINDS, CONTENT_STATUSES, label } from '../labels'
import { useCan } from '../AdminApp'

export interface ContentRowT {
  id: number
  type: string
  key?: string
  sortOrder: number
  isDemo: boolean
  isSystem: boolean
  isFeatured: boolean
  postKind?: string
  updatedAt: string
  translations: { lang: string; title: string; slug: string; status: string; publishAt?: string; updatedAt: string; url: string }[]
}

export default function ContentList() {
  const { kind = 'page' } = useParams()
  const def = CONTENT_KINDS[kind] ?? CONTENT_KINDS.page
  const L = useL()
  const { lang } = useAdminLang()
  const can = useCan()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const [q, setQ] = useState('')
  const list = useQuery({ queryKey: ['content', def.type], queryFn: () => api<ContentRowT[]>(`/api/admin/content?type=${def.type}`) })

  const rows = (list.data ?? [])
    .filter((r) => !def.postKind || r.postKind === def.postKind)
    .filter((r) => !q || r.translations.some((t) => (t.title + ' ' + t.slug).toLowerCase().includes(q.toLowerCase())) || (r.key ?? '').includes(q.toLowerCase()))

  async function remove(r: ContentRowT) {
    const title = r.translations.find((t) => t.lang === 'vi')?.title ?? r.key
    if (!confirm(L(`Xóa "${title}"? Nội dung sẽ bị ẩn khỏi website.`, `Delete "${title}"? It will be removed from the website.`))) return
    try {
      await api(`/api/admin/content/${r.id}`, { method: 'DELETE' })
      toast('ok', L('Đã xóa.', 'Deleted.'))
      qc.invalidateQueries({ queryKey: ['content'] })
    } catch (e) {
      toast('error', errText(e))
    }
  }

  return (
    <>
      <PageHeader
        title={lang === 'vi' ? def.vi : def.en}
        subtitle={L('Mỗi nội dung có bản tiếng Việt và tiếng Anh được quản lý độc lập.', 'Each item has independently managed Vietnamese and English versions.')}
        actions={
          can('content.edit') && (
            <Link to={`/admin/content/${kind}/new`}>
              <Btn>
                <Plus className="h-4 w-4" /> {L('Thêm mới', 'Add new')}
              </Btn>
            </Link>
          )
        }
      />
      <div className="mb-4 max-w-sm">
        <Input placeholder={L('Tìm theo tiêu đề, slug, key...', 'Search title, slug, key...')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.isLoading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>{L('Chưa có nội dung.', 'No content yet.')}</Empty>
      ) : (
        <Table head={[L('Tiêu đề', 'Title'), 'Tiếng Việt', 'English', L('Cập nhật', 'Updated'), '']}>
          {rows.map((r) => {
            const vi = r.translations.find((t) => t.lang === 'vi')
            const en = r.translations.find((t) => t.lang === 'en')
            return (
              <tr key={r.id} className="hover:bg-surface/60">
                <td className="px-4 py-3">
                  <Link to={`/admin/content/${kind}/${r.id}`} className="font-semibold text-ink hover:text-cobalt">
                    {vi?.title ?? en?.title ?? r.key}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
                    {r.key && <code>{r.key}</code>}
                    {r.isSystem && (
                      <span className="inline-flex items-center gap-0.5" title={L('Trang hệ thống', 'System page')}>
                        <Lock className="h-3 w-3" />
                      </span>
                    )}
                    {r.isFeatured && <Star className="h-3 w-3 text-amber-500" />}
                    {r.isDemo && (
                      <Badge tone="demo">
                        <FlaskConical className="mr-0.5 h-3 w-3" /> DEMO
                      </Badge>
                    )}
                  </div>
                </td>
                {[vi, en].map((t, i) => (
                  <td key={i} className="px-4 py-3">
                    {t ? (
                      <div className="flex items-center gap-2">
                        <Badge tone={t.status}>{label(CONTENT_STATUSES, t.status, lang)}</Badge>
                        {t.status === 'published' && !r.isDemo && (
                          <a href={t.url} target="_blank" rel="noopener" className="text-ink-faint hover:text-cobalt" title={t.url}>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {t.status === 'scheduled' && <span className="text-xs text-ink-faint">{fmtDateTime(t.publishAt, lang)}</span>}
                      </div>
                    ) : (
                      <span className="text-xs text-ink-faint">{L('Chưa có bản dịch', 'Not translated')}</span>
                    )}
                  </td>
                ))}
                <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted">{fmtDateTime(r.updatedAt, lang)}</td>
                <td className="px-4 py-3 text-right">
                  {can('content.delete') && !r.isSystem && (
                    <button type="button" onClick={() => remove(r)} className="rounded p-1.5 text-ink-faint hover:bg-red-50 hover:text-red-600" aria-label={L('Xóa', 'Delete')}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
      )}
    </>
  )
}
