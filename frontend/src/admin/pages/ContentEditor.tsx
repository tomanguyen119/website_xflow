import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Eye, History, Save, Plus, Trash2, AlertTriangle, ExternalLink } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import type { Section } from '../../lib/types'
import { iconNames } from '../../components/Icon'
import { visualNames } from '../../visuals/Visuals'
import { cn } from '../../lib/utils'
import { useAdminLang, useL, Btn, Field, Input, Select, Textarea, Check, Panel, Loading, Modal, Badge, useToast, useErrorText, fmtDateTime, toLocalInput, fromLocalInput } from '../ui'
import { CONTENT_KINDS, CONTENT_STATUSES, PRODUCTS, label } from '../labels'
import { SectionEditor } from '../SectionEditor'
import { ImageInput } from './MediaLibrary'
import { useCan } from '../AdminApp'

type Lang = 'vi' | 'en'
interface Tr {
  slug: string
  title: string
  subtitle?: string
  summary?: string
  body?: string
  sections: Section[]
  tags?: string
  seoTitle?: string
  seoDescription?: string
  canonicalUrl?: string
  ogImage?: string
  noIndex: boolean
  status: string
  publishAt?: string | null
  url?: string
}
interface Item {
  key?: string
  sortOrder: number
  icon?: string
  color?: string
  coverImage?: string
  visual?: string
  isDemo: boolean
  isFeatured: boolean
  isSystem?: boolean
  postKind?: string
  categoryId?: number | null
  authorId?: number | null
  relatedKeys?: string
}

const emptyTr = (): Tr => ({ slug: '', title: '', sections: [], noIndex: false, status: 'draft' })

/** Vietnamese-aware slugify. */
export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180)
}

export default function ContentEditor() {
  const { kind = 'page', id } = useParams()
  const def = CONTENT_KINDS[kind] ?? CONTENT_KINDS.page
  const isNew = !id
  const L = useL()
  const { lang: uiLang } = useAdminLang()
  const can = useCan()
  const canPublish = can('content.publish')
  const canEdit = can('content.edit')
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()

  const q = useQuery({
    queryKey: ['content-item', id],
    queryFn: () => api<{ item: Item & { id: number; type: string }; translations: Partial<Record<Lang, Tr>> }>(`/api/admin/content/${id}`),
    enabled: !isNew,
  })
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api<{ id: number; translations: Record<string, { name: string }> }[]>('/api/admin/categories'), enabled: def.type === 'post' })
  const authors = useQuery({ queryKey: ['authors'], queryFn: () => api<{ id: number; name: string }[]>('/api/admin/authors'), enabled: def.type === 'post' })

  const [item, setItem] = useState<Item>({ sortOrder: 0, isDemo: def.type === 'project', isFeatured: false, postKind: def.postKind })
  const [trs, setTrs] = useState<Partial<Record<Lang, Tr>>>({ vi: emptyTr() })
  const [tab, setTab] = useState<Lang>('vi')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [slugTouched, setSlugTouched] = useState<Record<string, boolean>>({})
  const originalStatus = useMemo(() => ({ vi: q.data?.translations.vi?.status, en: q.data?.translations.en?.status }), [q.data])

  useEffect(() => {
    if (q.data) {
      setItem(q.data.item)
      const t: Partial<Record<Lang, Tr>> = {}
      for (const l of ['vi', 'en'] as Lang[]) {
        const x = q.data.translations[l]
        if (x) t[l] = { ...emptyTr(), ...x, sections: x.sections ?? [] }
      }
      setTrs(Object.keys(t).length ? t : { vi: emptyTr() })
      setSlugTouched({ vi: true, en: true })
      setDirty(false)
    }
  }, [q.data])

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  if (!isNew && q.isLoading) return <Loading />
  if (!isNew && q.error) return <p className="text-ink-muted">{errText(q.error)}</p>

  const tr = trs[tab]
  const setI = <K extends keyof Item>(k: K, v: Item[K]) => {
    setItem((p) => ({ ...p, [k]: v }))
    setDirty(true)
  }
  const setT = <K extends keyof Tr>(k: K, v: Tr[K]) => {
    setTrs((p) => {
      const cur = { ...(p[tab] ?? emptyTr()), [k]: v }
      if (k === 'title' && !slugTouched[tab] && !(isHomePage(item))) cur.slug = slugify(String(v))
      return { ...p, [tab]: cur }
    })
    setDirty(true)
  }
  // Editors without publish rights cannot touch translations that are already live.
  const locked = (l: Lang) => !canEdit || (!canPublish && !!originalStatus[l] && originalStatus[l] !== 'draft')
  const lockedNow = locked(tab)
  const err = (k: string) => errors[`translations.${tab}.${k}`] ?? errors[k]

  async function save() {
    setSaving(true)
    setErrors({})
    const translations: Record<string, unknown> = {}
    for (const [l, t] of Object.entries(trs) as [Lang, Tr][]) {
      if (locked(l)) continue
      translations[l] = { ...t, publishAt: t.status === 'scheduled' ? t.publishAt : null }
    }
    if (!Object.keys(translations).length) {
      setSaving(false)
      toast('error', L('Không có bản ngôn ngữ nào bạn được phép chỉnh sửa.', 'There is no translation you are allowed to edit.'))
      return
    }
    const body = { type: def.type, ...item, postKind: def.postKind ?? item.postKind, key: item.key || null, translations }
    try {
      const res = isNew ? await api<{ id: number }>('/api/admin/content', { method: 'POST', json: body }) : await api<{ id: number }>(`/api/admin/content/${id}`, { method: 'PUT', json: body })
      toast('ok', L('Đã lưu nội dung.', 'Content saved.'))
      setDirty(false)
      qc.invalidateQueries({ queryKey: ['content'] })
      qc.invalidateQueries({ queryKey: ['content-item', String(res.id)] })
      if (isNew) navigate(`/admin/content/${kind}/${res.id}`, { replace: true })
    } catch (e) {
      if (e instanceof ApiError && e.data?.fields) setErrors(e.data.fields)
      toast('error', errText(e))
    } finally {
      setSaving(false)
    }
  }

  const title = trs.vi?.title || trs.en?.title || L('Nội dung mới', 'New content')
  const relatedApplies = ['industry', 'solution', 'project'].includes(def.type)
  const relatedSet = new Set((item.relatedKeys ?? '').split(',').map((x) => x.trim()).filter(Boolean))

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to={`/admin/content/${kind}`} className="rounded-lg p-2 text-ink-muted hover:bg-white hover:text-cobalt" aria-label={L('Quay lại', 'Back')}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{uiLang === 'vi' ? def.vi : def.en}</p>
            <h1 className="truncate font-display text-xl font-bold text-ink">{title}</h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isNew && (
            <>
              <Btn variant="secondary" onClick={() => setVersionsOpen(true)}>
                <History className="h-4 w-4" /> {L('Phiên bản', 'Versions')}
              </Btn>
              <Btn variant="secondary" disabled={!trs[tab] || !originalStatus[tab]} onClick={() => window.open(`/preview/${id}/${tab}`, '_blank', 'noopener')} title={dirty ? L('Hãy lưu trước khi xem trước', 'Save before previewing') : ''}>
                <Eye className="h-4 w-4" /> {L('Xem trước', 'Preview')}
              </Btn>
            </>
          )}
          {canEdit && (
            <Btn onClick={save} loading={saving}>
              <Save className="h-4 w-4" /> {L('Lưu', 'Save')}
            </Btn>
          )}
        </div>
      </div>

      {item.isDemo && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {L('Nội dung DEMO: không bao giờ hiển thị công khai, không có trong sitemap. Chỉ dùng để xem trước bố cục.', 'DEMO content: never shown publicly or in the sitemap. For layout preview only.')}
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          <div className="flex items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-line">
            {(['vi', 'en'] as Lang[]).map((l) => (
              <button key={l} type="button" onClick={() => setTab(l)} className={cn('flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold', tab === l ? 'bg-cobalt text-white' : 'text-ink-soft hover:bg-surface')}>
                {l === 'vi' ? 'Tiếng Việt' : 'English'}
                {trs[l] ? <Badge tone={trs[l]!.status}>{label(CONTENT_STATUSES, trs[l]!.status, uiLang)}</Badge> : <span className="text-xs font-normal opacity-70">{L('chưa có', 'missing')}</span>}
              </button>
            ))}
          </div>

          {!tr ? (
            <div className="rounded-2xl bg-white p-10 text-center ring-1 ring-line">
              <p className="text-ink-muted">{L('Chưa có bản tiếng Anh. Nội dung tiếng Anh được quản lý độc lập, không dịch tự động.', 'No English version yet. English content is managed independently, not machine-translated.')}</p>
              {canEdit && (
                <Btn
                  className="mt-4"
                  onClick={() => {
                    const vi = trs.vi
                    setTrs((p) => ({ ...p, en: { ...emptyTr(), sections: vi ? structuredClone(vi.sections) : [] } }))
                    setSlugTouched((p) => ({ ...p, en: false }))
                    setDirty(true)
                  }}
                >
                  <Plus className="h-4 w-4" /> {L('Tạo bản tiếng Anh (sao chép cấu trúc section)', 'Create English version (copy section structure)')}
                </Btn>
              )}
            </div>
          ) : (
            <>
              {lockedNow && (
                <p className="rounded-xl bg-slate-100 p-3 text-sm text-ink-soft">
                  {L('Bản này đã xuất bản/hẹn giờ. Vai trò của bạn chỉ được sửa bản nháp – hãy nhờ Marketing Admin chỉnh sửa hoặc chuyển về nháp.', 'This version is published/scheduled. Your role can only edit drafts – ask a Marketing Admin to edit it or move it back to draft.')}
                </p>
              )}
              <fieldset disabled={lockedNow} className="space-y-5">
                <Panel title={L('Nội dung chính', 'Main content')}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={L('Tiêu đề *', 'Title *')} error={err('title') && L('Bắt buộc', 'Required')} className="sm:col-span-2">
                      <Input value={tr.title} onChange={(e) => setT('title', e.target.value)} />
                    </Field>
                    <Field
                      label="Slug *"
                      error={err('slug') && (err('slug') === 'reserved' ? L('Slug bị trùng với mã ngôn ngữ.', 'Slug conflicts with a language code.') : L('Chỉ gồm a-z, 0-9 và dấu gạch ngang.', 'Use a-z, 0-9 and hyphens only.'))}
                      hint={tr.url ? <a href={tr.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-cobalt">{tr.url} <ExternalLink className="h-3 w-3" /></a> : undefined}
                    >
                      <Input
                        value={tr.slug}
                        disabled={isHomePage(item)}
                        onChange={(e) => {
                          setSlugTouched((p) => ({ ...p, [tab]: true }))
                          setT('slug', slugify(e.target.value))
                        }}
                      />
                    </Field>
                    <Field label={L('Phụ đề', 'Subtitle')}>
                      <Input value={tr.subtitle ?? ''} onChange={(e) => setT('subtitle', e.target.value)} />
                    </Field>
                    <Field label={L('Tóm tắt (hiển thị ở thẻ và mô tả)', 'Summary (cards & descriptions)')} className="sm:col-span-2">
                      <Textarea rows={3} value={tr.summary ?? ''} onChange={(e) => setT('summary', e.target.value)} />
                    </Field>
                    <Field
                      label={
                        def.type === 'product'
                          ? L('Danh sách tính năng (phân tách bằng dấu phẩy)', 'Feature list (comma separated)')
                          : def.type === 'job'
                            ? L('Thông tin vị trí: hình thức, địa điểm, kinh nghiệm, mức lương… (phân tách bằng dấu phẩy)', 'Job facts: type, location, experience, salary… (comma separated)')
                            : L('Thẻ (phân tách bằng dấu phẩy)', 'Tags (comma separated)')
                      }
                      className="sm:col-span-2"
                    >
                      <Input value={tr.tags ?? ''} onChange={(e) => setT('tags', e.target.value)} />
                    </Field>
                  </div>
                </Panel>
                {(def.type === 'post' || def.type === 'project' || def.type === 'job') && (
                  <Panel title={def.type === 'job' ? L('Mô tả công việc – JD (Markdown)', 'Job description (Markdown)') : L('Bài viết (Markdown)', 'Article (Markdown)')}>
                    <Textarea rows={20} className="font-mono text-xs leading-relaxed" value={tr.body ?? ''} onChange={(e) => setT('body', e.target.value)} />
                    <p className="mt-2 text-xs text-ink-faint">{L('Hỗ trợ ## tiêu đề, **đậm**, danh sách, liên kết, bảng. HTML nguy hiểm sẽ bị loại bỏ.', 'Supports ## headings, **bold**, lists, links, tables. Unsafe HTML is stripped.')}</p>
                  </Panel>
                )}
                <Panel title={L('Bố cục trang (sections)', 'Page layout (sections)')}>
                  <SectionEditor value={tr.sections} onChange={(v) => setT('sections', v)} disabled={lockedNow} />
                </Panel>
                <Panel title="SEO">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="SEO title" hint={`${(tr.seoTitle ?? '').length}/60`} className="sm:col-span-2">
                      <Input value={tr.seoTitle ?? ''} onChange={(e) => setT('seoTitle', e.target.value)} />
                    </Field>
                    <Field label="Meta description" hint={`${(tr.seoDescription ?? '').length}/160`} className="sm:col-span-2">
                      <Textarea rows={2} value={tr.seoDescription ?? ''} onChange={(e) => setT('seoDescription', e.target.value)} />
                    </Field>
                    <Field label="Canonical URL" error={err('canonicalUrl') && 'https://...'} hint={L('Để trống để dùng URL mặc định', 'Leave empty for the default URL')}>
                      <Input value={tr.canonicalUrl ?? ''} onChange={(e) => setT('canonicalUrl', e.target.value)} />
                    </Field>
                    <Field label="Open Graph image" error={err('ogImage') && L('Đường dẫn không hợp lệ', 'Invalid URL')}>
                      <ImageInput value={tr.ogImage} onChange={(v) => setT('ogImage', v)} disabled={lockedNow} />
                    </Field>
                    <Check label={L('Không cho công cụ tìm kiếm lập chỉ mục (noindex)', 'Hide from search engines (noindex)')} checked={tr.noIndex} onChange={(v) => setT('noIndex', v)} disabled={lockedNow} />
                  </div>
                </Panel>
              </fieldset>
            </>
          )}
        </div>

        <aside className="space-y-5">
          {tr && (
            <Panel title={L('Xuất bản', 'Publishing')}>
              <div className="space-y-3">
                <Field label={L('Trạng thái', 'Status')}>
                  <Select value={tr.status} disabled={lockedNow || !canPublish} onChange={(e) => setT('status', e.target.value)}>
                    {Object.keys(CONTENT_STATUSES).map((s) => (
                      <option key={s} value={s}>
                        {label(CONTENT_STATUSES, s, uiLang)}
                      </option>
                    ))}
                  </Select>
                </Field>
                {!canPublish && <p className="text-xs text-ink-faint">{L('Vai trò của bạn chỉ lưu được bản nháp.', 'Your role can only save drafts.')}</p>}
                {tr.status === 'scheduled' && (
                  <Field label={L('Thời điểm xuất bản', 'Publish at')} error={err('publishAt') && L('Bắt buộc', 'Required')}>
                    <Input type="datetime-local" disabled={lockedNow} value={toLocalInput(tr.publishAt)} onChange={(e) => setT('publishAt', fromLocalInput(e.target.value))} />
                  </Field>
                )}
                {tab === 'en' && !isNew && originalStatus.en && can('content.delete') && (
                  <Btn
                    variant="danger"
                    className="w-full"
                    onClick={async () => {
                      if (!confirm(L('Xóa bản tiếng Anh?', 'Delete the English version?'))) return
                      try {
                        await api(`/api/admin/content/${id}/translations/en`, { method: 'DELETE' })
                        qc.invalidateQueries({ queryKey: ['content-item', id] })
                        toast('ok', L('Đã xóa bản tiếng Anh.', 'English version deleted.'))
                      } catch (e) {
                        toast('error', errText(e))
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" /> {L('Xóa bản tiếng Anh', 'Delete English version')}
                  </Btn>
                )}
              </div>
            </Panel>
          )}
          <Panel title={L('Thuộc tính chung (cả 2 ngôn ngữ)', 'Shared attributes (both languages)')}>
            <fieldset disabled={!canEdit} className="space-y-3">
              <Field label="Key" hint={item.isSystem ? L('Trang hệ thống – key cố định', 'System page – fixed key') : L('Mã định danh, ví dụ: hronline', 'Identifier, e.g. hronline')} error={errors.key && L('Không hợp lệ', 'Invalid')}>
                <Input value={item.key ?? ''} disabled={item.isSystem} onChange={(e) => setI('key', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={L('Thứ tự', 'Sort order')}>
                  <Input type="number" value={item.sortOrder} onChange={(e) => setI('sortOrder', Number(e.target.value) || 0)} />
                </Field>
                <Field label={L('Màu nhấn', 'Accent color')}>
                  <div className="flex gap-1.5">
                    <input type="color" aria-label={L('Màu nhấn', 'Accent color')} className="h-9 w-10 rounded border border-line" value={item.color || '#0B1F4B'} onChange={(e) => setI('color', e.target.value)} />
                    <Input value={item.color ?? ''} onChange={(e) => setI('color', e.target.value)} />
                  </div>
                </Field>
              </div>
              <Field label="Icon">
                <Select value={item.icon ?? ''} onChange={(e) => setI('icon', e.target.value || undefined)}>
                  <option value="">—</option>
                  {iconNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={L('Hình minh họa mặc định', 'Default visual')}>
                <Select value={item.visual ?? ''} onChange={(e) => setI('visual', e.target.value || undefined)}>
                  <option value="">—</option>
                  {visualNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={L('Ảnh bìa', 'Cover image')} error={errors.coverImage && L('Không hợp lệ', 'Invalid')}>
                <ImageInput value={item.coverImage} onChange={(v) => setI('coverImage', v || undefined)} disabled={!canEdit} />
              </Field>
              {def.type === 'post' && (
                <>
                  <Field label={L('Danh mục', 'Category')}>
                    <Select value={item.categoryId ?? ''} onChange={(e) => setI('categoryId', e.target.value ? Number(e.target.value) : null)}>
                      <option value="">—</option>
                      {(cats.data ?? []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.translations[uiLang]?.name ?? c.translations.vi?.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={L('Tác giả', 'Author')}>
                    <Select value={item.authorId ?? ''} onChange={(e) => setI('authorId', e.target.value ? Number(e.target.value) : null)}>
                      <option value="">—</option>
                      {(authors.data ?? []).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </>
              )}
              {relatedApplies && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-ink-soft">{L('Sản phẩm liên quan', 'Related products')}</p>
                  <div className="flex flex-wrap gap-3">
                    {Object.entries(PRODUCTS).map(([k, v]) => (
                      <Check
                        key={k}
                        label={v}
                        checked={relatedSet.has(k)}
                        onChange={(on) => {
                          const n = new Set(relatedSet)
                          if (on) n.add(k)
                          else n.delete(k)
                          setI('relatedKeys', [...n].join(','))
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
              <Check label={L('Nổi bật', 'Featured')} checked={item.isFeatured} onChange={(v) => setI('isFeatured', v)} />
              <Check label={L('Nội dung DEMO (không hiển thị công khai)', 'DEMO content (never public)')} checked={item.isDemo} onChange={(v) => setI('isDemo', v)} />
            </fieldset>
          </Panel>
        </aside>
      </div>
      {!isNew && <Versions open={versionsOpen} onClose={() => setVersionsOpen(false)} id={id!} lang={tab} />}
    </>
  )
}

function isHomePage(item: Item) {
  return item.key === 'home'
}

function Versions({ open, onClose, id, lang }: { open: boolean; onClose: () => void; id: string; lang: Lang }) {
  const L = useL()
  const { lang: uiLang } = useAdminLang()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const can = useCan()
  const q = useQuery({
    queryKey: ['versions', id, lang],
    queryFn: () => api<{ id: number; lang: string; note?: string; createdAt: string; createdByName?: string }[]>(`/api/admin/content/${id}/versions?lang=${lang}`),
    enabled: open,
  })
  async function restore(vid: number) {
    if (!confirm(L('Khôi phục phiên bản này? Một phiên bản mới sẽ được tạo.', 'Restore this version? A new version will be created.'))) return
    try {
      await api(`/api/admin/content/${id}/versions/${vid}/restore`, { method: 'POST' })
      toast('ok', L('Đã khôi phục.', 'Restored.'))
      qc.invalidateQueries({ queryKey: ['content-item', id] })
      qc.invalidateQueries({ queryKey: ['versions', id] })
      onClose()
    } catch (e) {
      toast('error', errText(e))
    }
  }
  return (
    <Modal open={open} onClose={onClose} title={`${L('Lịch sử phiên bản', 'Version history')} · ${lang.toUpperCase()}`}>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.length ? (
        <p className="text-sm text-ink-muted">{L('Chưa có phiên bản.', 'No versions yet.')}</p>
      ) : (
        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
          {q.data.map((v, i) => (
            <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="text-sm font-medium text-ink">
                  #{v.id} · {fmtDateTime(v.createdAt, uiLang)} {i === 0 && <Badge tone="published">{L('mới nhất', 'latest')}</Badge>}
                </p>
                <p className="text-xs text-ink-faint">
                  {v.createdByName ?? L('Hệ thống', 'System')}
                  {v.note && ` · ${v.note}`}
                </p>
              </div>
              {i > 0 && can('content.edit') && (
                <Btn variant="secondary" onClick={() => restore(v.id)}>
                  {L('Khôi phục', 'Restore')}
                </Btn>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
