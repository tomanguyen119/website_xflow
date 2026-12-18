import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Upload, Trash2, Copy, ImageIcon } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useL, PageHeader, Loading, Btn, Input, Modal, Empty, useToast, useErrorText, Field } from '../ui'
import { useCan } from '../AdminApp'
import { cn } from '../../lib/utils'

export interface MediaRow {
  id: number
  originalName: string
  size: number
  width?: number
  height?: number
  url: string
  variants?: string
  altVi?: string
  altEn?: string
  createdAt: string
}

function useMedia(q: string) {
  return useQuery({ queryKey: ['media', q], queryFn: () => api<MediaRow[]>(`/api/admin/media${q ? `?q=${encodeURIComponent(q)}` : ''}`) })
}

function smallest(m: MediaRow) {
  try {
    const v = JSON.parse(m.variants ?? '[]') as { w: number; url: string }[]
    return v.sort((a, b) => a.w - b.w)[0]?.url ?? m.url
  } catch {
    return m.url
  }
}

function UploadButton({ onDone }: { onDone: (url: string) => void }) {
  const L = useL()
  const toast = useToast()
  const errText = useErrorText()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  async function upload(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const f of Array.from(files)) {
        const fd = new FormData()
        fd.append('file', f)
        const res = await api<{ url: string }>('/api/admin/media', { method: 'POST', body: fd })
        onDone(res.url)
      }
      toast('ok', L('Đã tải lên và tối ưu ảnh (WebP).', 'Uploaded and optimised (WebP).'))
    } catch (e) {
      const field = e instanceof ApiError ? e.data?.fields?.file : null
      toast('error', field === 'file_type' ? L('Chỉ hỗ trợ ảnh JPG, PNG, WebP, GIF hợp lệ.', 'Only valid JPG, PNG, WebP or GIF images.') : field === 'file_size' ? L('Ảnh tối đa 8MB.', 'Images up to 8MB.') : errText(e))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      <Btn onClick={() => input.current?.click()} loading={busy}>
        <Upload className="h-4 w-4" /> {L('Tải ảnh lên', 'Upload images')}
      </Btn>
    </>
  )
}

export default function MediaLibrary() {
  const L = useL()
  const can = useCan()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<MediaRow | null>(null)
  const list = useMedia(q)
  const refresh = () => qc.invalidateQueries({ queryKey: ['media'] })

  async function saveAlt() {
    if (!edit) return
    try {
      await api(`/api/admin/media/${edit.id}`, { method: 'PUT', json: { altVi: edit.altVi, altEn: edit.altEn } })
      toast('ok', L('Đã lưu.', 'Saved.'))
      setEdit(null)
      refresh()
    } catch (e) {
      toast('error', errText(e))
    }
  }
  async function remove(m: MediaRow) {
    if (!confirm(L('Xóa ảnh này? Các trang đang dùng ảnh sẽ không hiển thị được.', 'Delete this image? Pages using it will show a broken image.'))) return
    try {
      await api(`/api/admin/media/${m.id}`, { method: 'DELETE' })
      setEdit(null)
      refresh()
    } catch (e) {
      toast('error', errText(e))
    }
  }

  return (
    <>
      <PageHeader
        title={L('Thư viện media', 'Media library')}
        subtitle={L('Ảnh được kiểm tra định dạng, xoay theo EXIF và chuyển sang WebP với nhiều kích thước.', 'Images are validated, EXIF-rotated and converted to WebP in several sizes.')}
        actions={can('media.manage') && <UploadButton onDone={refresh} />}
      />
      <div className="mb-4 max-w-sm">
        <Input placeholder={L('Tìm theo tên tệp...', 'Search file name...')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.isLoading ? <Loading /> : !list.data?.length ? <Empty>{L('Chưa có ảnh nào.', 'No images yet.')}</Empty> : <Grid items={list.data} onPick={setEdit} />}
      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.originalName ?? ''}
        footer={
          edit && (
            <>
              {can('media.manage') && (
                <Btn variant="danger" onClick={() => remove(edit)} className="mr-auto">
                  <Trash2 className="h-4 w-4" /> {L('Xóa', 'Delete')}
                </Btn>
              )}
              <Btn variant="secondary" onClick={() => setEdit(null)}>
                {L('Đóng', 'Close')}
              </Btn>
              {can('media.manage') && <Btn onClick={saveAlt}>{L('Lưu', 'Save')}</Btn>}
            </>
          )
        }
      >
        {edit && (
          <div className="space-y-4">
            <img src={edit.url} alt="" className="max-h-64 w-full rounded-lg bg-surface object-contain" />
            <p className="text-xs text-ink-muted">
              {edit.width}×{edit.height} · {(edit.size / 1024).toFixed(0)} KB
            </p>
            <div className="flex gap-2">
              <Input readOnly value={edit.url} />
              <Btn
                variant="secondary"
                onClick={() => {
                  navigator.clipboard?.writeText(edit.url)
                  toast('ok', L('Đã sao chép đường dẫn.', 'URL copied.'))
                }}
              >
                <Copy className="h-4 w-4" />
              </Btn>
            </div>
            <Field label={L('Mô tả ảnh (alt) – Tiếng Việt', 'Alt text – Vietnamese')}>
              <Input value={edit.altVi ?? ''} onChange={(e) => setEdit({ ...edit, altVi: e.target.value })} disabled={!can('media.manage')} />
            </Field>
            <Field label={L('Mô tả ảnh (alt) – Tiếng Anh', 'Alt text – English')}>
              <Input value={edit.altEn ?? ''} onChange={(e) => setEdit({ ...edit, altEn: e.target.value })} disabled={!can('media.manage')} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  )
}

function Grid({ items, onPick, selected }: { items: MediaRow[]; onPick: (m: MediaRow) => void; selected?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {items.map((m) => (
        <button key={m.id} type="button" onClick={() => onPick(m)} className={cn('group overflow-hidden rounded-xl bg-white text-left ring-1 ring-line transition hover:ring-cobalt', selected === m.url && 'ring-2 ring-cyan-500')}>
          <img src={smallest(m)} alt={m.altVi ?? ''} loading="lazy" className="aspect-square w-full bg-surface object-cover" />
          <p className="truncate px-2 py-1.5 text-xs text-ink-muted">{m.originalName}</p>
        </button>
      ))}
    </div>
  )
}

/** URL input with a media-library picker. */
export function ImageInput({ value, onChange, disabled }: { value?: string; onChange: (v: string) => void; disabled?: boolean }) {
  const L = useL()
  const can = useCan()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const list = useMedia(q)
  const qc = useQueryClient()
  return (
    <div>
      <div className="flex gap-2">
        {value ? <img src={value} alt="" className="h-9 w-14 shrink-0 rounded bg-surface object-cover ring-1 ring-line" /> : <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded bg-surface ring-1 ring-line"><ImageIcon className="h-4 w-4 text-ink-faint" /></span>}
        <Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="/media/... hoặc https://..." disabled={disabled} />
        <Btn variant="secondary" onClick={() => setOpen(true)} disabled={disabled}>
          {L('Chọn', 'Pick')}
        </Btn>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={L('Chọn ảnh', 'Choose image')} wide>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Input className="max-w-xs" placeholder={L('Tìm...', 'Search...')} value={q} onChange={(e) => setQ(e.target.value)} />
          {can('media.manage') && (
            <UploadButton
              onDone={(url) => {
                qc.invalidateQueries({ queryKey: ['media'] })
                onChange(url)
              }}
            />
          )}
          {value && (
            <Btn variant="ghost" onClick={() => onChange('')}>
              {L('Bỏ chọn', 'Clear')}
            </Btn>
          )}
        </div>
        {list.isLoading ? (
          <Loading />
        ) : !list.data?.length ? (
          <Empty>{L('Chưa có ảnh nào.', 'No images yet.')}</Empty>
        ) : (
          <Grid
            items={list.data}
            selected={value}
            onPick={(m) => {
              onChange(m.url)
              setOpen(false)
            }}
          />
        )}
      </Modal>
    </div>
  )
}
