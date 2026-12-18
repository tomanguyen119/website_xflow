import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Btn, Input, Textarea, Field, Modal, Table, Panel, useToast, useErrorText } from '../ui'
import { useCan } from '../AdminApp'
import { slugify } from './ContentEditor'
import { ImageInput } from './MediaLibrary'

interface Cat { id?: number; key: string; sortOrder: number; posts?: number; translations: Record<string, { name: string; slug: string; description?: string }> }
interface Author { id?: number; name: string; avatar?: string; translations: Record<string, { jobTitle?: string; bio?: string }> }

export default function Taxonomy() {
  const L = useL()
  const { lang } = useAdminLang()
  const can = useCan()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api<Cat[]>('/api/admin/categories') })
  const authors = useQuery({ queryKey: ['authors'], queryFn: () => api<Author[]>('/api/admin/authors') })
  const [cat, setCat] = useState<Cat | null>(null)
  const [author, setAuthor] = useState<Author | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function saveCat() {
    if (!cat) return
    try {
      await api(cat.id ? `/api/admin/categories/${cat.id}` : '/api/admin/categories', { method: cat.id ? 'PUT' : 'POST', json: cat })
      setCat(null)
      setErrors({})
      qc.invalidateQueries({ queryKey: ['categories'] })
      toast('ok', L('Đã lưu danh mục.', 'Category saved.'))
    } catch (e) {
      if (e instanceof ApiError && e.data?.fields) setErrors(e.data.fields)
      toast('error', errText(e))
    }
  }
  async function delCat(c: Cat) {
    if (!confirm(L('Xóa danh mục này?', 'Delete this category?'))) return
    try {
      await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' })
      qc.invalidateQueries({ queryKey: ['categories'] })
    } catch (e) {
      toast('error', errText(e))
    }
  }
  async function saveAuthor() {
    if (!author) return
    try {
      await api(author.id ? `/api/admin/authors/${author.id}` : '/api/admin/authors', { method: author.id ? 'PUT' : 'POST', json: author })
      setAuthor(null)
      qc.invalidateQueries({ queryKey: ['authors'] })
      toast('ok', L('Đã lưu tác giả.', 'Author saved.'))
    } catch (e) {
      toast('error', errText(e))
    }
  }
  async function delAuthor(a: Author) {
    if (!confirm(L('Xóa tác giả này?', 'Delete this author?'))) return
    try {
      await api(`/api/admin/authors/${a.id}`, { method: 'DELETE' })
      qc.invalidateQueries({ queryKey: ['authors'] })
    } catch (e) {
      toast('error', errText(e))
    }
  }
  const setCT = (l: string, k: 'name' | 'slug' | 'description', v: string) =>
    cat && setCat({ ...cat, translations: { ...cat.translations, [l]: { ...{ name: '', slug: '' }, ...cat.translations[l], [k]: v, ...(k === 'name' && !cat.id ? { slug: slugify(v) } : {}) } } })

  return (
    <>
      <PageHeader title={L('Danh mục & Tác giả', 'Categories & Authors')} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title={L('Danh mục bài viết', 'Post categories')}
          actions={can('content.edit') && <Btn variant="secondary" onClick={() => { setErrors({}); setCat({ key: '', sortOrder: (cats.data?.length ?? 0) + 1, translations: { vi: { name: '', slug: '' }, en: { name: '', slug: '' } } }) }}><Plus className="h-4 w-4" /> {L('Thêm', 'Add')}</Btn>}
        >
          {cats.isLoading ? <Loading /> : (
            <Table head={[L('Tên', 'Name'), 'Slug VI / EN', L('Bài', 'Posts'), '']}>
              {(cats.data ?? []).map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 text-sm font-medium">{c.translations[lang]?.name ?? c.translations.vi?.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">{c.translations.vi?.slug} / {c.translations.en?.slug ?? '—'}</td>
                  <td className="px-4 py-2.5 text-xs">{c.posts}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {can('content.edit') && <button type="button" className="p-1.5 text-ink-faint hover:text-cobalt" onClick={() => { setErrors({}); setCat(structuredClone(c)) }} aria-label={L('Sửa', 'Edit')}><Pencil className="h-4 w-4" /></button>}
                    {can('content.delete') && <button type="button" className="p-1.5 text-ink-faint hover:text-red-600" onClick={() => delCat(c)} aria-label={L('Xóa', 'Delete')}><Trash2 className="h-4 w-4" /></button>}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Panel
          title={L('Tác giả', 'Authors')}
          actions={can('content.edit') && <Btn variant="secondary" onClick={() => setAuthor({ name: '', translations: { vi: {}, en: {} } })}><Plus className="h-4 w-4" /> {L('Thêm', 'Add')}</Btn>}
        >
          {authors.isLoading ? <Loading /> : (
            <Table head={[L('Tên', 'Name'), L('Chức danh', 'Job title'), '']}>
              {(authors.data ?? []).map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 text-sm font-medium">{a.name}</td>
                  <td className="px-4 py-2.5 text-xs text-ink-muted">{a.translations[lang]?.jobTitle ?? a.translations.vi?.jobTitle}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {can('content.edit') && <button type="button" className="p-1.5 text-ink-faint hover:text-cobalt" onClick={() => setAuthor(structuredClone(a))} aria-label={L('Sửa', 'Edit')}><Pencil className="h-4 w-4" /></button>}
                    {can('content.delete') && <button type="button" className="p-1.5 text-ink-faint hover:text-red-600" onClick={() => delAuthor(a)} aria-label={L('Xóa', 'Delete')}><Trash2 className="h-4 w-4" /></button>}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>

      <Modal open={!!cat} onClose={() => setCat(null)} title={cat?.id ? L('Sửa danh mục', 'Edit category') : L('Thêm danh mục', 'New category')} footer={<><Btn variant="secondary" onClick={() => setCat(null)}>{L('Hủy', 'Cancel')}</Btn><Btn onClick={saveCat}>{L('Lưu', 'Save')}</Btn></>}>
        {cat && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Key" error={errors.key && L('Chỉ a-z, 0-9, gạch ngang', 'a-z, 0-9, hyphens')}><Input value={cat.key} onChange={(e) => setCat({ ...cat, key: slugify(e.target.value) })} /></Field>
              <Field label={L('Thứ tự', 'Sort order')}><Input type="number" value={cat.sortOrder} onChange={(e) => setCat({ ...cat, sortOrder: Number(e.target.value) || 0 })} /></Field>
            </div>
            {(['vi', 'en'] as const).map((l) => (
              <fieldset key={l} className="space-y-2 rounded-xl bg-surface p-3">
                <legend className="px-1 text-xs font-bold uppercase text-ink-muted">{l === 'vi' ? 'Tiếng Việt' : 'English'}</legend>
                <div className="grid grid-cols-2 gap-2">
                  <Field label={L('Tên', 'Name')} error={errors[`translations.${l}.name`] && L('Bắt buộc', 'Required')}><Input value={cat.translations[l]?.name ?? ''} onChange={(e) => setCT(l, 'name', e.target.value)} /></Field>
                  <Field label="Slug" error={errors[`translations.${l}.slug`] && L('Không hợp lệ', 'Invalid')}><Input value={cat.translations[l]?.slug ?? ''} onChange={(e) => setCT(l, 'slug', slugify(e.target.value))} /></Field>
                </div>
                <Textarea rows={2} placeholder={L('Mô tả', 'Description')} value={cat.translations[l]?.description ?? ''} onChange={(e) => setCT(l, 'description', e.target.value)} />
              </fieldset>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={!!author} onClose={() => setAuthor(null)} title={author?.id ? L('Sửa tác giả', 'Edit author') : L('Thêm tác giả', 'New author')} footer={<><Btn variant="secondary" onClick={() => setAuthor(null)}>{L('Hủy', 'Cancel')}</Btn><Btn onClick={saveAuthor}>{L('Lưu', 'Save')}</Btn></>}>
        {author && (
          <div className="space-y-4">
            <Field label={L('Tên hiển thị', 'Display name')}><Input value={author.name} onChange={(e) => setAuthor({ ...author, name: e.target.value })} /></Field>
            <Field label="Avatar"><ImageInput value={author.avatar} onChange={(v) => setAuthor({ ...author, avatar: v || undefined })} /></Field>
            {(['vi', 'en'] as const).map((l) => (
              <fieldset key={l} className="space-y-2 rounded-xl bg-surface p-3">
                <legend className="px-1 text-xs font-bold uppercase text-ink-muted">{l === 'vi' ? 'Tiếng Việt' : 'English'}</legend>
                <Input placeholder={L('Chức danh', 'Job title')} value={author.translations[l]?.jobTitle ?? ''} onChange={(e) => setAuthor({ ...author, translations: { ...author.translations, [l]: { ...author.translations[l], jobTitle: e.target.value } } })} />
                <Textarea rows={2} placeholder={L('Giới thiệu ngắn', 'Short bio')} value={author.translations[l]?.bio ?? ''} onChange={(e) => setAuthor({ ...author, translations: { ...author.translations, [l]: { ...author.translations[l], bio: e.target.value } } })} />
              </fieldset>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
