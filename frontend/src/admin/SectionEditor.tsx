import { useState } from 'react'
import { ChevronDown, ChevronUp, Copy, Plus, Trash2, GripVertical } from 'lucide-react'
import type { Section, SectionItem, SectionButton } from '../lib/types'
import { iconNames } from '../components/Icon'
import { visualNames } from '../visuals/Visuals'
import { cn } from '../lib/utils'
import { useL, Btn, Field, Input, Select, Textarea } from './ui'

export const SECTION_TYPES: Record<string, { vi: string; en: string; variants?: string[]; items?: boolean; buttons?: boolean; body?: boolean; visual?: boolean }> = {
  hero: { vi: 'Hero (đầu trang)', en: 'Hero', variants: ['home', 'page', 'product', 'solution', 'industry', 'compact', 'thanks'], items: true, buttons: true, visual: true },
  features: { vi: 'Danh sách tính năng', en: 'Features', variants: ['cards', 'compact', 'numbered'], items: true, buttons: true },
  checklist: { vi: 'Checklist', en: 'Checklist', items: true, buttons: true, visual: true },
  steps: { vi: 'Quy trình các bước', en: 'Process steps', variants: ['default', 'timeline'], items: true, buttons: true },
  groups: { vi: 'Nhóm hệ thống (A–G)', en: 'Groups (A–G)', items: true },
  split: { vi: 'Nội dung + hình minh họa', en: 'Text + visual', variants: ['right', 'left'], items: true, buttons: true, body: true, visual: true },
  richtext: { vi: 'Văn bản (Markdown)', en: 'Rich text (Markdown)', body: true },
  cta: { vi: 'Kêu gọi hành động', en: 'Call to action', variants: ['gradient', 'dark'], buttons: true },
  faq: { vi: 'Câu hỏi thường gặp', en: 'FAQ', items: true },
  statement: { vi: 'Thông điệp', en: 'Statement', body: true, buttons: true },
  form: { vi: 'Biểu mẫu', en: 'Form', items: true, body: true },
  'product-grid': { vi: 'Lưới sản phẩm', en: 'Product grid', variants: ['', 'detailed'], buttons: true },
  'industry-grid': { vi: 'Lưới ngành nghề', en: 'Industry grid', buttons: true },
  'solution-grid': { vi: 'Lưới giải pháp', en: 'Solution grid' },
  'post-list': { vi: 'Danh sách bài viết', en: 'Post list', variants: ['', 'paged'], buttons: true },
  'project-grid': { vi: 'Lưới dự án', en: 'Project grid' },
  'job-list': { vi: 'Danh sách vị trí tuyển dụng', en: 'Job openings list', buttons: true },
  showcase: { vi: 'Trình diễn giao diện minh họa', en: 'Illustration showcase', visual: true },
  'contact-info': { vi: 'Thông tin liên hệ (từ cấu hình)', en: 'Contact info (from settings)' },
  stats: { vi: 'Con số nổi bật', en: 'Key figures', items: true },
  logos: { vi: 'Logo khách hàng', en: 'Client logos', items: true, buttons: true },
  testimonials: { vi: 'Nhận xét khách hàng', en: 'Testimonials', items: true, buttons: true },
  video: { vi: 'Video', en: 'Video', buttons: true },
}

/** Section types that use the section-level image field (photo or video poster). */
const IMAGE_TYPES = new Set(['split', 'video'])

const blank = (type: string): Section => ({ type, title: '' })

export function SectionEditor({ value, onChange, disabled }: { value: Section[]; onChange: (s: Section[]) => void; disabled?: boolean }) {
  const L = useL()
  const [open, setOpen] = useState<number | null>(null)
  const [adding, setAdding] = useState('features')
  const set = (i: number, s: Section) => onChange(value.map((x, j) => (j === i ? s : x)))
  const move = (i: number, d: number) => {
    const n = [...value]
    const [x] = n.splice(i, 1)
    n.splice(i + d, 0, x)
    onChange(n)
    setOpen(i + d)
  }
  return (
    <div className="space-y-2">
      {value.map((s, i) => {
        const def = SECTION_TYPES[s.type]
        const isOpen = open === i
        return (
          <div key={i} className="rounded-xl bg-white ring-1 ring-line">
            <div className="flex items-center gap-2 px-3 py-2">
              <GripVertical className="h-4 w-4 text-ink-faint" />
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setOpen(isOpen ? null : i)}>
                <span className="shrink-0 rounded bg-cobalt-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cobalt-600">{def ? L(def.vi, def.en) : s.type}</span>
                <span className="truncate text-sm font-medium text-ink">{s.title || s.eyebrow || '—'}</span>
              </button>
              {!disabled && (
                <div className="flex shrink-0 items-center">
                  <IconBtn label={L('Lên', 'Up')} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ChevronUp className="h-4 w-4" />
                  </IconBtn>
                  <IconBtn label={L('Xuống', 'Down')} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                    <ChevronDown className="h-4 w-4" />
                  </IconBtn>
                  <IconBtn label={L('Nhân bản', 'Duplicate')} onClick={() => onChange([...value.slice(0, i + 1), structuredClone(s), ...value.slice(i + 1)])}>
                    <Copy className="h-4 w-4" />
                  </IconBtn>
                  <IconBtn label={L('Xóa', 'Remove')} danger onClick={() => confirm(L('Xóa section này?', 'Remove this section?')) && onChange(value.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </IconBtn>
                </div>
              )}
            </div>
            {isOpen && (
              <div className="border-t border-line p-4">
                <SectionForm s={s} onChange={(n) => set(i, n)} disabled={disabled} />
              </div>
            )}
          </div>
        )
      })}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-3">
          <Select className="max-w-xs" value={adding} onChange={(e) => setAdding(e.target.value)}>
            {Object.entries(SECTION_TYPES).map(([k, d]) => (
              <option key={k} value={k}>
                {L(d.vi, d.en)}
              </option>
            ))}
          </Select>
          <Btn
            variant="secondary"
            onClick={() => {
              onChange([...value, blank(adding)])
              setOpen(value.length)
            }}
          >
            <Plus className="h-4 w-4" /> {L('Thêm section', 'Add section')}
          </Btn>
        </div>
      )}
    </div>
  )
}

function IconBtn({ children, label, onClick, disabled, danger }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={cn('rounded p-1.5 text-ink-faint hover:bg-surface disabled:opacity-30', danger ? 'hover:text-red-600' : 'hover:text-cobalt')}>
      {children}
    </button>
  )
}

function SectionForm({ s, onChange, disabled }: { s: Section; onChange: (s: Section) => void; disabled?: boolean }) {
  const L = useL()
  const def = SECTION_TYPES[s.type] ?? {}
  const f = <K extends keyof Section>(k: K, v: Section[K]) => onChange({ ...s, [k]: v === '' ? undefined : v })
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={L('Loại section', 'Section type')}>
          <Select value={s.type} onChange={(e) => f('type', e.target.value)}>
            {Object.entries(SECTION_TYPES).map(([k, d]) => (
              <option key={k} value={k}>
                {L(d.vi, d.en)}
              </option>
            ))}
          </Select>
        </Field>
        {def.variants && (
          <Field label={L('Kiểu hiển thị', 'Variant')}>
            <Select value={s.variant ?? ''} onChange={(e) => f('variant', e.target.value)}>
              {def.variants.map((v) => (
                <option key={v} value={v}>
                  {v || L('Mặc định', 'Default')}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={L('Anchor (#id)', 'Anchor (#id)')} hint={L('Dùng cho liên kết #...', 'Used by #links')}>
          <Input value={s.anchor ?? ''} onChange={(e) => f('anchor', e.target.value.replace(/[^a-z0-9-]/gi, '').toLowerCase())} />
        </Field>
        {def.visual && (
          <Field label={L('Hình minh họa', 'Visual')}>
            <Select value={s.visual ?? ''} onChange={(e) => f('visual', e.target.value)}>
              <option value="">{L('Không', 'None')}</option>
              {visualNames.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {IMAGE_TYPES.has(s.type) && (
          <Field label={s.type === 'video' ? L('Ảnh bìa video', 'Video poster') : L('Ảnh (thay cho hình minh họa)', 'Photo (replaces the visual)')}>
            <Input placeholder="/uploads/... /images/..." value={s.image ?? ''} onChange={(e) => f('image', e.target.value)} />
          </Field>
        )}
        {s.type === 'video' && (
          <Field label={L('Tệp video (.mp4)', 'Video file (.mp4)')}>
            <Input placeholder="/videos/....mp4" value={s.video ?? ''} onChange={(e) => f('video', e.target.value)} />
          </Field>
        )}
        {s.type === 'post-list' && (
          <Field label={L('Nguồn bài viết', 'Source')}>
            <Select value={s.source ?? 'knowledge'} onChange={(e) => f('source', e.target.value)}>
              <option value="knowledge">{L('Kiến thức', 'Insights')}</option>
              <option value="news">{L('Tin tức', 'News')}</option>
            </Select>
          </Field>
        )}
        {s.type === 'form' && (
          <Field label={L('Loại biểu mẫu', 'Form type')}>
            <Select value={s.formType ?? 'consultation'} onChange={(e) => f('formType', e.target.value)}>
              <option value="consultation">{L('Đăng ký tư vấn / demo / báo giá', 'Consultation / demo / quote')}</option>
              <option value="custom_software">{L('Yêu cầu thiết kế phần mềm', 'Custom software request')}</option>
              <option value="contact">{L('Liên hệ', 'Contact')}</option>
              <option value="career">{L('Ứng tuyển (kèm CV)', 'Job application (with CV)')}</option>
            </Select>
          </Field>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Eyebrow">
          <Input value={s.eyebrow ?? ''} onChange={(e) => f('eyebrow', e.target.value)} />
        </Field>
        <Field label={L('Tiêu đề', 'Title')}>
          <Input value={s.title ?? ''} onChange={(e) => f('title', e.target.value)} />
        </Field>
      </div>
      <Field label={L('Mô tả ngắn', 'Subtitle')}>
        <Textarea rows={2} value={s.subtitle ?? ''} onChange={(e) => f('subtitle', e.target.value)} />
      </Field>
      {def.body && (
        <Field label={L('Nội dung (Markdown)', 'Body (Markdown)')}>
          <Textarea rows={s.type === 'richtext' ? 14 : 4} className="font-mono text-xs" value={s.body ?? ''} onChange={(e) => f('body', e.target.value)} />
        </Field>
      )}
      {def.items && <ItemsEditor items={s.items ?? []} onChange={(v) => f('items', v)} />}
      {def.buttons && <ButtonsEditor buttons={s.buttons ?? []} onChange={(v) => f('buttons', v)} />}
    </fieldset>
  )
}

function ItemsEditor({ items, onChange }: { items: SectionItem[]; onChange: (v: SectionItem[]) => void }) {
  const L = useL()
  const set = (i: number, k: keyof SectionItem, v: string) =>
    onChange(items.map((it, j) => (j === i ? { ...it, [k]: k === 'tags' ? v.split(',').map((x) => x.trim()).filter(Boolean) : v || undefined } : it)))
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-ink-soft">
        {L('Mục', 'Items')} ({items.length})
      </p>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="grid gap-2 rounded-lg bg-surface p-3 sm:grid-cols-[140px_1fr_1fr_auto]">
            <Select value={it.icon ?? ''} onChange={(e) => set(i, 'icon', e.target.value)} aria-label="Icon">
              <option value="">icon</option>
              {iconNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
            <Input placeholder={L('Tiêu đề', 'Title')} value={it.title ?? ''} onChange={(e) => set(i, 'title', e.target.value)} />
            <Input placeholder={L('Phụ đề / nhãn', 'Subtitle / label')} value={it.subtitle ?? ''} onChange={(e) => set(i, 'subtitle', e.target.value)} />
            <div className="flex gap-1">
              <IconBtn label={L('Lên', 'Up')} disabled={i === 0} onClick={() => onChange(swap(items, i, i - 1))}>
                <ChevronUp className="h-4 w-4" />
              </IconBtn>
              <IconBtn label={L('Xóa', 'Remove')} danger onClick={() => onChange(items.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4" />
              </IconBtn>
            </div>
            <Textarea rows={2} className="sm:col-span-2" placeholder={L('Mô tả', 'Description')} value={it.description ?? ''} onChange={(e) => set(i, 'description', e.target.value)} />
            <div className="space-y-2 sm:col-span-2">
              <Input placeholder={L('Liên kết (/vi/..., https://...)', 'Link (/en/..., https://...)')} value={it.link ?? ''} onChange={(e) => set(i, 'link', e.target.value)} />
              <Input placeholder={L('Ảnh (/uploads/..., /images/...)', 'Image (/uploads/..., /images/...)')} value={it.image ?? ''} onChange={(e) => set(i, 'image', e.target.value)} />
              <Input placeholder={L('Thẻ, cách nhau bằng dấu phẩy', 'Tags, comma separated')} value={(it.tags ?? []).join(', ')} onChange={(e) => set(i, 'tags', e.target.value)} />
            </div>
          </div>
        ))}
      </div>
      <Btn variant="ghost" className="mt-1" onClick={() => onChange([...items, { title: '' }])}>
        <Plus className="h-4 w-4" /> {L('Thêm mục', 'Add item')}
      </Btn>
    </div>
  )
}

function ButtonsEditor({ buttons, onChange }: { buttons: SectionButton[]; onChange: (v: SectionButton[]) => void }) {
  const L = useL()
  const set = (i: number, k: keyof SectionButton, v: string) => onChange(buttons.map((b, j) => (j === i ? { ...b, [k]: v || undefined } : b)))
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-ink-soft">{L('Nút bấm', 'Buttons')}</p>
      <div className="space-y-2">
        {buttons.map((b, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_130px_auto]">
            <Input placeholder={L('Nhãn', 'Label')} value={b.label ?? ''} onChange={(e) => set(i, 'label', e.target.value)} />
            <Input placeholder="/vi/dang-ky-tu-van?type=demo" value={b.link ?? ''} onChange={(e) => set(i, 'link', e.target.value)} />
            <Select value={b.style ?? 'primary'} onChange={(e) => set(i, 'style', e.target.value)}>
              <option value="primary">primary</option>
              <option value="secondary">secondary</option>
              <option value="ghost">ghost</option>
            </Select>
            <IconBtn label={L('Xóa', 'Remove')} danger onClick={() => onChange(buttons.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" />
            </IconBtn>
          </div>
        ))}
      </div>
      <Btn variant="ghost" className="mt-1" onClick={() => onChange([...buttons, { label: '', link: '', style: buttons.length ? 'secondary' : 'primary' }])}>
        <Plus className="h-4 w-4" /> {L('Thêm nút', 'Add button')}
      </Btn>
    </div>
  )
}

function swap<T>(a: T[], i: number, j: number) {
  if (j < 0 || j >= a.length) return a
  const n = [...a]
  ;[n[i], n[j]] = [n[j], n[i]]
  return n
}
