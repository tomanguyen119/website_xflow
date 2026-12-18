import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useL, PageHeader, Loading, Btn, Field, Input, Textarea, Panel, useToast, useErrorText } from '../ui'
import { ImageInput } from './MediaLibrary'
import { useCan } from '../AdminApp'

type Def = { key: string; vi: string; en: string; multiline?: boolean; image?: boolean; hintVi?: string; hintEn?: string; secret?: boolean }
type Group = { vi: string; en: string; fields: Def[] }

const SITE: Group[] = [
  {
    vi: 'Thương hiệu',
    en: 'Brand',
    fields: [
      { key: 'site_name', vi: 'Tên website', en: 'Site name' },
      { key: 'site_tagline', vi: 'Tagline', en: 'Tagline' },
      { key: 'company_legal_name', vi: 'Tên pháp lý doanh nghiệp', en: 'Legal company name', hintVi: 'Hiển thị ở chân trang và email. Để trống nếu chưa có.', hintEn: 'Shown in footer and emails. Leave empty if not available.' },
      { key: 'tax_code', vi: 'Mã số thuế', en: 'Tax code' },
      { key: 'company_description_vi', vi: 'Mô tả doanh nghiệp (VI)', en: 'Company description (VI)', multiline: true },
      { key: 'company_description_en', vi: 'Mô tả doanh nghiệp (EN)', en: 'Company description (EN)', multiline: true },
      { key: 'logo_dark_url', vi: 'Logo trên nền sáng', en: 'Logo for light backgrounds', image: true, hintVi: 'Để trống để dùng logo vector mặc định.', hintEn: 'Leave empty to use the default vector logo.' },
      { key: 'logo_light_url', vi: 'Logo trên nền tối', en: 'Logo for dark backgrounds', image: true },
    ],
  },
  {
    vi: 'Thông tin liên hệ (chỉ hiển thị khi có giá trị)',
    en: 'Contact details (shown only when filled in)',
    fields: [
      { key: 'contact_email', vi: 'Email liên hệ', en: 'Contact email' },
      { key: 'sales_email', vi: 'Email kinh doanh', en: 'Sales email' },
      { key: 'hotline', vi: 'Hotline', en: 'Hotline' },
      { key: 'contact_phone', vi: 'Điện thoại', en: 'Phone' },
      { key: 'zalo_phone', vi: 'Số Zalo', en: 'Zalo number' },
      { key: 'website_url', vi: 'Website', en: 'Website' },
      { key: 'address_vi', vi: 'Địa chỉ (VI)', en: 'Address (VI)' },
      { key: 'address_en', vi: 'Địa chỉ (EN)', en: 'Address (EN)' },
      { key: 'business_hours_vi', vi: 'Giờ làm việc (VI)', en: 'Business hours (VI)' },
      { key: 'business_hours_en', vi: 'Giờ làm việc (EN)', en: 'Business hours (EN)' },
      { key: 'map_embed_url', vi: 'Google Maps embed URL', en: 'Google Maps embed URL', hintVi: 'Dạng https://www.google.com/maps/embed?...', hintEn: 'Format https://www.google.com/maps/embed?...' },
    ],
  },
  {
    vi: 'Mạng xã hội',
    en: 'Social networks',
    fields: [
      { key: 'social_facebook', vi: 'Facebook', en: 'Facebook' },
      { key: 'social_linkedin', vi: 'LinkedIn', en: 'LinkedIn' },
      { key: 'social_youtube', vi: 'YouTube', en: 'YouTube' },
      { key: 'social_zalo_oa', vi: 'Zalo OA', en: 'Zalo OA' },
    ],
  },
  {
    vi: 'Thông báo lead & tích hợp CRM',
    en: 'Lead notifications & CRM integration',
    fields: [
      { key: 'lead_notify_emails', vi: 'Email nhận thông báo lead', en: 'Lead notification emails', hintVi: 'Nhiều email cách nhau bằng dấu phẩy.', hintEn: 'Comma-separated list.' },
      { key: 'webhook_url', vi: 'Webhook URL (CRM bên ngoài)', en: 'Webhook URL (external CRM)', hintVi: 'Mỗi lead mới được POST dạng JSON, ký HMAC-SHA256 trong header X-XFlow-Signature.', hintEn: 'Each new lead is POSTed as JSON, HMAC-SHA256 signed in the X-XFlow-Signature header.' },
      { key: 'webhook_secret', vi: 'Webhook secret', en: 'Webhook secret', secret: true },
    ],
  },
]
const SEO: Group[] = [
  {
    vi: 'SEO mặc định',
    en: 'Default SEO',
    fields: [
      { key: 'seo_default_title_vi', vi: 'Tiêu đề mặc định (VI)', en: 'Default title (VI)' },
      { key: 'seo_default_title_en', vi: 'Tiêu đề mặc định (EN)', en: 'Default title (EN)' },
      { key: 'seo_default_description_vi', vi: 'Mô tả mặc định (VI)', en: 'Default description (VI)', multiline: true },
      { key: 'seo_default_description_en', vi: 'Mô tả mặc định (EN)', en: 'Default description (EN)', multiline: true },
      { key: 'seo_og_image', vi: 'Ảnh chia sẻ mặc định (Open Graph)', en: 'Default share image (Open Graph)', image: true },
    ],
  },
  {
    vi: 'Công cụ tìm kiếm',
    en: 'Search engines',
    fields: [
      { key: 'google_site_verification', vi: 'Google Search Console verification', en: 'Google Search Console verification' },
      { key: 'bing_site_verification', vi: 'Bing Webmaster verification', en: 'Bing Webmaster verification' },
      { key: 'robots_extra', vi: 'Dòng bổ sung cho robots.txt', en: 'Extra robots.txt lines', multiline: true },
    ],
  },
]

export default function SettingsPage() {
  const { tab = 'site' } = useParams()
  const isSeo = tab === 'seo'
  const L = useL()
  const can = useCan()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const editable = isSeo ? can('seo.manage') : can('settings.manage')
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api<Record<string, string>>('/api/admin/settings') })
  const [vals, setVals] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (q.data) setVals(q.data)
  }, [q.data])
  const groups = isSeo ? SEO : SITE

  async function save() {
    setBusy(true)
    setErrors({})
    const keys = groups.flatMap((g) => g.fields.map((f) => f.key))
    const payload = Object.fromEntries(keys.map((k) => [k, vals[k] ?? '']))
    try {
      await api('/api/admin/settings', { method: 'PUT', json: payload })
      toast('ok', L('Đã lưu cấu hình.', 'Settings saved.'))
      qc.invalidateQueries({ queryKey: ['settings'] })
      qc.invalidateQueries({ queryKey: ['bootstrap'] })
    } catch (e) {
      if (e instanceof ApiError && e.data?.fields) setErrors(e.data.fields)
      toast('error', errText(e))
    } finally {
      setBusy(false)
    }
  }
  if (!q.data) return <Loading />
  return (
    <>
      <PageHeader
        title={isSeo ? L('Cấu hình SEO', 'SEO settings') : L('Cấu hình website', 'Website settings')}
        subtitle={isSeo ? L('Sitemap.xml, robots.txt, canonical, hreflang và JSON-LD được sinh tự động từ nội dung.', 'sitemap.xml, robots.txt, canonical, hreflang and JSON-LD are generated automatically from content.') : L('Thông tin liên hệ trên website lấy hoàn toàn từ đây – không có dữ liệu giả lập.', 'All contact details on the website come from here – no placeholder data.')}
        actions={editable && <Btn onClick={save} loading={busy}><Save className="h-4 w-4" /> {L('Lưu', 'Save')}</Btn>}
      />
      {!editable && <p className="mb-4 rounded-xl bg-slate-100 p-3 text-sm text-ink-soft">{L('Bạn chỉ có quyền xem mục này.', 'You have read-only access to this section.')}</p>}
      <fieldset disabled={!editable} className="space-y-5">
        {groups.map((g) => (
          <Panel key={g.vi} title={L(g.vi, g.en)}>
            <div className="grid gap-4 md:grid-cols-2">
              {g.fields.map((f) => (
                <Field key={f.key} label={L(f.vi, f.en)} hint={f.hintVi && L(f.hintVi, f.hintEn!)} error={errors[f.key] && L('Giá trị không hợp lệ (cần https://...)', 'Invalid value (https://... expected)')} className={f.multiline ? 'md:col-span-2' : ''}>
                  {f.image ? (
                    <ImageInput value={vals[f.key]} onChange={(v) => setVals({ ...vals, [f.key]: v })} disabled={!editable} />
                  ) : f.multiline ? (
                    <Textarea rows={3} value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                  ) : (
                    <Input type={f.secret ? 'password' : 'text'} autoComplete="off" value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                  )}
                </Field>
              ))}
            </div>
          </Panel>
        ))}
      </fieldset>
    </>
  )
}
