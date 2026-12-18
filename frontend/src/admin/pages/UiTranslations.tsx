import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { dictionaries, dictionaryKeys } from '../../lib/i18n'
import { useL, PageHeader, Loading, Panel, Input, Check, Table, useToast, useErrorText } from '../ui'
import { useCan } from '../AdminApp'

export default function UiTranslations() {
  const L = useL()
  const can = useCan()
  const editable = can('languages.manage')
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const [filter, setFilter] = useState('')
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<Record<string, string>>('/api/admin/settings') })
  const rows = useQuery({ queryKey: ['ui-translations'], queryFn: () => api<{ key: string; lang: string; value: string }[]>('/api/admin/ui-translations') })
  const overrides = useMemo(() => {
    const m: Record<string, string> = {}
    for (const r of rows.data ?? []) m[`${r.key}|${r.lang}`] = r.value
    return m
  }, [rows.data])

  async function toggleEn(on: boolean) {
    try {
      await api('/api/admin/settings', { method: 'PUT', json: { lang_en_enabled: on ? 'true' : 'false' } })
      qc.invalidateQueries({ queryKey: ['settings'] })
      toast('ok', on ? L('Đã bật tiếng Anh.', 'English enabled.') : L('Đã tắt tiếng Anh. Các trang /en trả về 404.', 'English disabled. /en pages now return 404.'))
    } catch (e) {
      toast('error', errText(e))
    }
  }
  async function saveOverride(key: string, lang: string, value: string) {
    if ((overrides[`${key}|${lang}`] ?? '') === value) return
    try {
      await api('/api/admin/ui-translations', { method: 'PUT', json: { key, lang, value } })
      qc.invalidateQueries({ queryKey: ['ui-translations'] })
      toast('ok', L('Đã lưu.', 'Saved.'))
    } catch (e) {
      toast('error', errText(e))
    }
  }

  if (!settings.data || rows.isLoading) return <Loading />
  const keys = dictionaryKeys.filter((k) => !filter || k.includes(filter) || dictionaries.vi[k].toLowerCase().includes(filter.toLowerCase()) || dictionaries.en[k].toLowerCase().includes(filter.toLowerCase()))
  return (
    <>
      <PageHeader title={L('Ngôn ngữ', 'Languages')} subtitle={L('Tiếng Việt là ngôn ngữ mặc định. Nội dung từng trang được quản lý riêng trong từng mục nội dung.', 'Vietnamese is the default language. Page content is managed separately in each content section.')} />
      <Panel title={L('Ngôn ngữ đang hoạt động', 'Active languages')} className="mb-5">
        <div className="flex flex-wrap gap-6">
          <Check label="Tiếng Việt (vi) – mặc định / default" checked disabled onChange={() => {}} />
          <Check label="English (en)" checked={settings.data.lang_en_enabled !== 'false'} disabled={!editable} onChange={toggleEn} />
        </div>
      </Panel>
      <Panel title={L('Văn bản giao diện (nút, nhãn, thông báo biểu mẫu)', 'Interface strings (buttons, labels, form messages)')}>
        <p className="mb-3 text-sm text-ink-muted">{L('Để trống để dùng bản mặc định. Thay đổi được lưu khi rời ô nhập.', 'Leave empty to use the default. Changes save when you leave the field.')}</p>
        <Input className="mb-3 max-w-sm" placeholder={L('Tìm...', 'Search...')} value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Table head={['Key', 'Tiếng Việt', 'English']}>
          {keys.map((k) => (
            <tr key={k}>
              <td className="px-4 py-2 align-top font-mono text-[11px] text-ink-muted">{k}</td>
              {(['vi', 'en'] as const).map((l) => (
                <td key={l} className="px-4 py-2">
                  <Input
                    key={`${k}-${l}-${overrides[`${k}|${l}`] ?? ''}`}
                    defaultValue={overrides[`${k}|${l}`] ?? ''}
                    placeholder={dictionaries[l][k]}
                    disabled={!editable}
                    onBlur={(e) => saveOverride(k, l, e.target.value.trim())}
                  />
                </td>
              ))}
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  )
}
