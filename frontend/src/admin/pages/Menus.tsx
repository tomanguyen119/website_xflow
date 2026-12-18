import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Plus, Trash2, Save, CornerDownRight } from 'lucide-react'
import { api } from '../../lib/api'
import type { MenuItem } from '../../lib/types'
import { cn } from '../../lib/utils'
import { useL, PageHeader, Loading, Btn, Input, Select, useToast, useErrorText } from '../ui'

type Loc = 'header' | 'footer'
type Lang = 'vi' | 'en'

export default function Menus() {
  const L = useL()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const [loc, setLoc] = useState<Loc>('header')
  const [lang, setLang] = useState<Lang>('vi')
  const [items, setItems] = useState<MenuItem[]>([])
  const [busy, setBusy] = useState(false)
  const q = useQuery({ queryKey: ['menus'], queryFn: () => api<{ location: Loc; lang: Lang; items: MenuItem[] }[]>('/api/admin/menus') })
  useEffect(() => {
    setItems(structuredClone(q.data?.find((m) => m.location === loc && m.lang === lang)?.items ?? []))
  }, [q.data, loc, lang])

  async function save() {
    setBusy(true)
    try {
      await api(`/api/admin/menus/${loc}/${lang}`, { method: 'PUT', json: items })
      toast('ok', L('Đã lưu menu.', 'Menu saved.'))
      qc.invalidateQueries({ queryKey: ['menus'] })
      qc.invalidateQueries({ queryKey: ['bootstrap'] })
    } catch (e) {
      toast('error', errText(e))
    } finally {
      setBusy(false)
    }
  }
  if (q.isLoading) return <Loading />
  return (
    <>
      <PageHeader
        title={L('Menu', 'Menus')}
        subtitle={L('Menu đầu trang (hỗ trợ mega menu Sản phẩm / Giải pháp) và chân trang (các nhóm liên kết), quản lý riêng cho từng ngôn ngữ.', 'Header menu (with Products / Solutions mega menus) and footer link groups, managed per language.')}
        actions={
          <Btn onClick={save} loading={busy}>
            <Save className="h-4 w-4" /> {L('Lưu menu', 'Save menu')}
          </Btn>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {(['header', 'footer'] as Loc[]).map((l) => (
          <Btn key={l} variant={loc === l ? 'primary' : 'secondary'} onClick={() => setLoc(l)}>
            {l === 'header' ? L('Đầu trang', 'Header') : L('Chân trang', 'Footer')}
          </Btn>
        ))}
        <span className="mx-2 w-px bg-line" />
        {(['vi', 'en'] as Lang[]).map((l) => (
          <Btn key={l} variant={lang === l ? 'primary' : 'secondary'} onClick={() => setLang(l)}>
            {l === 'vi' ? 'Tiếng Việt' : 'English'}
          </Btn>
        ))}
      </div>
      <ItemList items={items} onChange={setItems} depth={0} header={loc === 'header'} />
    </>
  )
}

function ItemList({ items, onChange, depth, header }: { items: MenuItem[]; onChange: (v: MenuItem[]) => void; depth: number; header: boolean }) {
  const L = useL()
  const set = (i: number, v: MenuItem) => onChange(items.map((x, j) => (j === i ? v : x)))
  const move = (i: number, d: number) => {
    const n = [...items]
    ;[n[i], n[i + d]] = [n[i + d], n[i]]
    onChange(n)
  }
  return (
    <div className={cn('space-y-2', depth > 0 && 'ml-6 mt-2')}>
      {items.map((it, i) => (
        <div key={i} className={cn('rounded-xl p-3 ring-1 ring-line', depth ? 'bg-surface' : 'bg-white')}>
          <div className="grid items-center gap-2 sm:grid-cols-[1fr_1.4fr_170px_auto]">
            <div className="flex items-center gap-1">
              {depth > 0 && <CornerDownRight className="h-4 w-4 shrink-0 text-ink-faint" />}
              <Input placeholder={L('Nhãn', 'Label')} value={it.label} onChange={(e) => set(i, { ...it, label: e.target.value })} />
            </div>
            <Input placeholder="/vi/..." value={it.url ?? ''} onChange={(e) => set(i, { ...it, url: e.target.value || undefined })} />
            {header && depth === 0 ? (
              <Select value={it.mega ?? ''} onChange={(e) => set(i, { ...it, mega: (e.target.value || undefined) as MenuItem['mega'] })} aria-label="Mega menu">
                <option value="">{L('Không có mega menu', 'No mega menu')}</option>
                <option value="products">{L('Mega: Sản phẩm', 'Mega: Products')}</option>
                <option value="solutions">{L('Mega: Giải pháp & Ngành', 'Mega: Solutions & industries')}</option>
              </Select>
            ) : (
              <span />
            )}
            <div className="flex">
              <button type="button" className="rounded p-1.5 text-ink-faint hover:text-cobalt disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={L('Lên', 'Up')}>
                <ChevronUp className="h-4 w-4" />
              </button>
              <button type="button" className="rounded p-1.5 text-ink-faint hover:text-cobalt disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={L('Xuống', 'Down')}>
                <ChevronDown className="h-4 w-4" />
              </button>
              <button type="button" className="rounded p-1.5 text-ink-faint hover:text-red-600" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={L('Xóa', 'Remove')}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          {depth < 1 && <ItemList items={it.children ?? []} onChange={(c) => set(i, { ...it, children: c })} depth={depth + 1} header={header} />}
        </div>
      ))}
      <Btn variant="ghost" onClick={() => onChange([...items, { label: '', url: '' }])}>
        <Plus className="h-4 w-4" /> {depth ? L('Thêm mục con', 'Add child') : L('Thêm mục', 'Add item')}
      </Btn>
    </div>
  )
}
