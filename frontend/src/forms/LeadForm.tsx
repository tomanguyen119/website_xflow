import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Paperclip, X, ShieldCheck, AlertCircle } from 'lucide-react'
import { useSite } from '../lib/site'
import { ApiError } from '../lib/api'
import type { DictKey } from '../lib/i18n'
import { cn } from '../lib/utils'
import { Button, Spinner } from '../components/ui'

export const LEAD_TYPES = ['consultation', 'demo', 'quote', 'erp_consulting', 'ai_consulting', 'custom_software', 'contact'] as const
const INDUSTRIES = ['construction', 'real-estate', 'manufacturing', 'logistics', 'retail', 'education', 'healthcare', 'hospitality', 'professional-services', 'multi-industry', 'other']
const SIZES = ['1-50', '51-200', '201-500', '501-1000', '1000+']
const TIMELINES = ['asap', '1-3m', '3-6m', '6m+', 'undecided']
const BUDGETS = ['lt500m', '500m-1b', '1b-3b', '3b-10b', 'gt10b', 'undecided']
const SYSTEMS = ['erp', 'crm', 'hrm', 'bpm', 'dms', 'wms', 'mes', 'bi', 'ai', 'industry', 'other']
const SLOTS = ['morning', 'afternoon', 'evening']
const PRODUCTS: Record<string, string> = { hronline: 'HrOnline', conbase: 'ConBase', landbase: 'LandBase', crmlogistics: 'CrmLogistics' }
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.txt'
const MAX_FILES = 3
const MAX_SIZE = 10 * 1024 * 1024

/** Industry slugs used in CTA links (?industry=) map to lead industry option values. */
const INDUSTRY_ALIASES: Record<string, string> = { 'retail-distribution': 'retail', 'multi-industry-enterprise': 'multi-industry' }

type Errors = Record<string, string>

const inputCls =
  'block w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-ink shadow-sm ring-1 ring-inset ring-line placeholder:text-ink-faint focus:ring-2 focus:ring-inset focus:ring-cyan-500 aria-[invalid=true]:ring-red-400'

function Field({ id, label, required, error, children, className, hint }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-soft">
        {label}
        {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function LeadForm({ formType = 'consultation', position }: { formType?: string; position?: string }) {
  const { lang, t } = useSite()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const renderedAt = useRef(Date.now())
  const fileInput = useRef<HTMLInputElement>(null)

  const fixedType = formType === 'custom_software' || formType === 'contact' || formType === 'career'
  const initialType = useMemo(() => {
    if (fixedType) return formType
    const q = params.get('type') ?? ''
    return (LEAD_TYPES as readonly string[]).includes(q) && q !== 'contact' ? q : 'consultation'
  }, [fixedType, formType, params])
  const [type, setType] = useState(initialType)
  const initialProduct = (() => {
    const p = (params.get('product') ?? '').toLowerCase()
    return PRODUCTS[p] ? p : ''
  })()
  const initialIndustry = (() => {
    const i = params.get('industry') ?? ''
    const v = INDUSTRY_ALIASES[i] ?? i
    return INDUSTRIES.includes(v) ? v : ''
  })()

  const [files, setFiles] = useState<File[]>([])
  const [systems, setSystems] = useState<string[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'error' | 'ratelimit'>('idle')

  const tt = (k: string) => t(k as DictKey)
  const errText = (field: string) => {
    const code = errors[field]
    if (!code) return undefined
    if (field === 'systemTypes' && code === 'required') return t('val.systemTypes')
    if (field === 'consent' && code === 'required') return t('val.consent')
    return tt(`val.${code}`) || t('val.invalid')
  }
  const aria = (field: string) => (errors[field] ? { 'aria-invalid': true as const, 'aria-describedby': `${field}-error` } : {})

  const isCustom = type === 'custom_software'
  const isDemo = type === 'demo'
  const isContact = type === 'contact'
  const isCareer = type === 'career'
  const companyRequired = !isContact && !isCareer
  const showProduct = !isCustom && !isContact && !isCareer
  const withFiles = isCustom || isCareer

  function addFiles(list: FileList | null) {
    if (!list) return
    const next = [...files]
    let err = ''
    for (const f of Array.from(list)) {
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase()
      if (!ACCEPT.split(',').includes(ext)) err = 'file_type'
      else if (f.size > MAX_SIZE || f.size === 0) err = 'file_size'
      else if (next.length >= MAX_FILES) err = 'too_many'
      else next.push(f)
    }
    setFiles(next)
    setErrors((e) => {
      const { attachments: _drop, ...rest } = e
      void _drop
      return err ? { ...rest, attachments: err } : rest
    })
    if (fileInput.current) fileInput.current.value = ''
  }

  function clientValidate(fd: FormData): Errors {
    const e: Errors = {}
    const v = (k: string) => String(fd.get(k) ?? '').trim()
    if (v('fullName').length < 2) e.fullName = 'required'
    if (!v('email')) e.email = 'required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) e.email = 'email'
    if (!v('phone')) e.phone = 'required'
    else if (!/^[+0-9][0-9 .()-]{7,19}$/.test(v('phone'))) e.phone = 'phone'
    if (companyRequired && !v('company')) e.company = 'required'
    if (isCustom) {
      if (!v('jobTitle')) e.jobTitle = 'required'
      if (systems.length === 0) e.systemTypes = 'required'
      if (v('message').length < 20) e.message = 'min20'
    }
    if (isContact && !v('message')) e.message = 'required'
    if (isCareer) {
      if (!v('jobTitle')) e.jobTitle = 'required'
      if (files.length === 0) e.attachments = 'required'
    }
    if (isDemo && v('preferredDate')) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      if (new Date(v('preferredDate') + 'T00:00:00') < today) e.preferredDate = 'future'
    }
    if (fd.get('consent') !== 'true') e.consent = 'required'
    return e
  }

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const fd = new FormData(form)
    fd.set('type', type)
    fd.set('consent', (form.elements.namedItem('consent') as HTMLInputElement)?.checked ? 'true' : 'false')
    fd.delete('systemTypes')
    systems.forEach((s) => fd.append('systemTypes', s))
    fd.delete('attachments')
    if (withFiles) files.forEach((f) => fd.append('attachments', f))
    fd.set('lang', lang)
    fd.set('renderedAt', String(renderedAt.current))
    fd.set('sourcePage', location.pathname + location.search)
    if (document.referrer) fd.set('referrer', document.referrer.slice(0, 500))
    for (const [k, q] of [
      ['utmSource', 'utm_source'],
      ['utmMedium', 'utm_medium'],
      ['utmCampaign', 'utm_campaign'],
    ]) {
      const val = params.get(q) ?? sessionStorage.getItem(q)
      if (val) fd.set(k, val)
    }

    const ce = clientValidate(fd)
    if (Object.keys(ce).length) {
      setErrors(ce)
      setStatus('idle')
      focusFirst(form, ce)
      return
    }
    setStatus('sending')
    setErrors({})
    try {
      const res = await fetch('/api/public/leads', { method: 'POST', body: fd, credentials: 'same-origin', headers: { Accept: 'application/json' } })
      const data = await res.json().catch(() => null)
      if (res.status === 429) {
        setStatus('ratelimit')
        return
      }
      if (!res.ok) throw new ApiError(res.status, data)
      const thanks = lang === 'vi' ? '/vi/cam-on' : '/en/thank-you'
      navigate(`${thanks}?code=${encodeURIComponent(data.code)}&type=${encodeURIComponent(type)}`)
    } catch (e) {
      if (e instanceof ApiError && e.data?.fields) {
        setErrors(e.data.fields)
        setStatus('idle')
        focusFirst(form, e.data.fields)
      } else setStatus('error')
    }
  }

  function focusFirst(form: HTMLFormElement, e: Errors) {
    const first = Object.keys(e)[0]
    const el = form.querySelector<HTMLElement>(`[name="${first}"]`) ?? form.querySelector<HTMLElement>(`#lf-${first}`)
    el?.focus()
  }

  const opt = (prefix: string, values: string[]) =>
    values.map((v) => (
      <option key={v} value={v}>
        {tt(`opt.${prefix}.${v}`)}
      </option>
    ))

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-busy={status === 'sending'}>
      {/* Honeypot: invisible to people, attractive to bots */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label>
          Company fax
          <input type="text" name="companyFax" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {!fixedType && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-soft">{t('form.type')}</legend>
          <div className="flex flex-wrap gap-2">
            {LEAD_TYPES.filter((x) => x !== 'contact').map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setType(x)}
                aria-pressed={type === x}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 ring-inset transition',
                  type === x ? 'bg-cobalt text-white ring-cobalt' : 'bg-white text-ink-soft ring-line hover:ring-cobalt/40',
                )}
              >
                {tt(`form.type.${x}`)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="lf-fullName" label={t('form.fullName')} required error={errText('fullName')}>
          <input id="lf-fullName" name="fullName" autoComplete="name" maxLength={200} className={inputCls} {...aria('fullName')} />
        </Field>
        <Field id="lf-jobTitle" label={isCareer ? t('form.position') : t('form.jobTitle')} required={isCustom || isCareer} error={errText('jobTitle')}>
          <input id="lf-jobTitle" name="jobTitle" defaultValue={isCareer ? position : undefined} autoComplete={isCareer ? 'off' : 'organization-title'} maxLength={200} className={inputCls} {...aria('jobTitle')} />
        </Field>
        {!isCareer && (
          <Field id="lf-company" label={t('form.company')} required={companyRequired} error={errText('company')}>
            <input id="lf-company" name="company" autoComplete="organization" maxLength={300} className={inputCls} {...aria('company')} />
          </Field>
        )}
        {isCareer ? null : isCustom ? (
          <Field id="lf-website" label={t('form.website')} error={errText('website')}>
            <input id="lf-website" name="website" type="text" inputMode="url" maxLength={300} placeholder="https://" className={inputCls} {...aria('website')} />
          </Field>
        ) : (
          <Field id="lf-industry" label={t('form.industry')} error={errText('industry')}>
            <select id="lf-industry" name="industry" defaultValue={initialIndustry} className={inputCls} {...aria('industry')}>
              <option value="">{t('form.select')}</option>
              {opt('industry', INDUSTRIES)}
            </select>
          </Field>
        )}
        <Field id="lf-email" label={t('form.email')} required error={errText('email')}>
          <input id="lf-email" name="email" type="email" autoComplete="email" maxLength={256} className={inputCls} {...aria('email')} />
        </Field>
        <Field id="lf-phone" label={t('form.phone')} required error={errText('phone')}>
          <input id="lf-phone" name="phone" type="tel" autoComplete="tel" maxLength={50} className={inputCls} {...aria('phone')} />
        </Field>
        {isCustom && (
          <Field id="lf-industry" label={t('form.industry')} error={errText('industry')}>
            <select id="lf-industry" name="industry" defaultValue={initialIndustry} className={inputCls} {...aria('industry')}>
              <option value="">{t('form.select')}</option>
              {opt('industry', INDUSTRIES)}
            </select>
          </Field>
        )}
        {!isContact && !isCareer && (
          <Field id="lf-companySize" label={t('form.companySize')} error={errText('companySize')}>
            <select id="lf-companySize" name="companySize" defaultValue="" className={inputCls} {...aria('companySize')}>
              <option value="">{t('form.select')}</option>
              {opt('size', SIZES)}
            </select>
          </Field>
        )}
        {showProduct && (
          <Field id="lf-productKey" label={t('form.product')} error={errText('productKey')}>
            <select id="lf-productKey" name="productKey" defaultValue={initialProduct} className={inputCls} {...aria('productKey')}>
              <option value="">{t('form.product.none')}</option>
              {Object.entries(PRODUCTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        )}
        {isDemo && (
          <>
            <Field id="lf-preferredDate" label={t('form.preferredDate')} error={errText('preferredDate')}>
              <input id="lf-preferredDate" name="preferredDate" type="date" min={new Date().toISOString().slice(0, 10)} className={inputCls} {...aria('preferredDate')} />
            </Field>
            <Field id="lf-preferredTimeSlot" label={t('form.preferredTimeSlot')} error={errText('preferredTimeSlot')}>
              <select id="lf-preferredTimeSlot" name="preferredTimeSlot" defaultValue="" className={inputCls}>
                <option value="">{t('form.select')}</option>
                {opt('slot', SLOTS)}
              </select>
            </Field>
          </>
        )}
      </div>

      {isCustom && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-soft">
            {t('form.systemTypes')}
            <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>
          </legend>
          <div id="lf-systemTypes" tabIndex={-1} className="grid grid-cols-2 gap-2 sm:grid-cols-4" {...aria('systemTypes')}>
            {SYSTEMS.map((s) => {
              const on = systems.includes(s)
              return (
                <label key={s} className={cn('flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ring-inset transition', on ? 'bg-cobalt-50 text-cobalt-600 ring-cobalt/40' : 'bg-white text-ink-soft ring-line hover:ring-cobalt/30')}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-line text-cobalt focus:ring-cyan"
                    checked={on}
                    onChange={() => setSystems((cur) => (on ? cur.filter((x) => x !== s) : [...cur, s]))}
                  />
                  {tt(`opt.system.${s}`)}
                </label>
              )
            })}
          </div>
          {errText('systemTypes') && (
            <p id="systemTypes-error" className="mt-1 text-xs font-medium text-red-600" role="alert">
              {errText('systemTypes')}
            </p>
          )}
        </fieldset>
      )}

      <Field id="lf-message" label={isCustom ? t('form.messageCustom') : isCareer ? t('form.messageCareer') : t('form.message')} required={isCustom || isContact} error={errText('message')}>
        <textarea id="lf-message" name="message" rows={isCustom ? 6 : 4} maxLength={8000} placeholder={isCareer ? t('form.messageCareerPlaceholder') : t('form.messagePlaceholder')} className={inputCls} {...aria('message')} />
      </Field>

      {isCustom && (
        <>
          <Field id="lf-currentSoftware" label={t('form.currentSoftware')} error={errText('currentSoftware')}>
            <input id="lf-currentSoftware" name="currentSoftware" maxLength={1000} placeholder={t('form.currentSoftwarePlaceholder')} className={inputCls} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="lf-budget" label={t('form.budget')} error={errText('budget')}>
              <select id="lf-budget" name="budget" defaultValue="" className={inputCls}>
                <option value="">{t('form.select')}</option>
                {opt('budget', BUDGETS)}
              </select>
            </Field>
            <Field id="lf-timeline" label={t('form.timeline')} error={errText('timeline')}>
              <select id="lf-timeline" name="timeline" defaultValue="" className={inputCls}>
                <option value="">{t('form.select')}</option>
                {opt('timeline', TIMELINES)}
              </select>
            </Field>
          </div>
        </>
      )}

      {withFiles && (
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink-soft">
            {isCareer ? t('form.cv') : t('form.attachments')}
            {isCareer && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
          </p>
          <label
            htmlFor="lf-attachments"
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-surface px-4 py-5 text-center text-sm text-ink-muted transition hover:border-cyan-400"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              addFiles(e.dataTransfer.files)
            }}
          >
            <Paperclip className="h-5 w-5 text-cobalt-500" aria-hidden="true" />
            <span className="font-medium text-cobalt-600">{isCareer ? t('form.cv') : t('form.attachments')}</span>
            <span className="text-xs">{isCareer ? t('form.cvHint') : t('form.attachmentsHint')}</span>
          </label>
          <input ref={fileInput} id="lf-attachments" type="file" multiple accept={isCareer ? '.pdf,.doc,.docx' : ACCEPT} className="sr-only" onChange={(e) => addFiles(e.target.files)} />
          {files.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {files.map((f, i) => (
                <li key={i} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-line">
                  <span className="truncate text-ink-soft">
                    {f.name} <span className="text-ink-faint">· {(f.size / 1024 / 1024).toFixed(2)} MB</span>
                  </span>
                  <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="ml-2 rounded p-1 text-ink-faint hover:text-red-600" aria-label={`${t('form.removeFile')}: ${f.name}`}>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {errText('attachments') && (
            <p id="attachments-error" className="mt-1 text-xs font-medium text-red-600" role="alert">
              {errText('attachments')}
            </p>
          )}
        </div>
      )}

      <div>
        <label className="flex items-start gap-2.5 text-sm text-ink-soft">
          <input type="checkbox" name="consent" value="true" className="mt-0.5 h-4 w-4 rounded border-line text-cobalt focus:ring-cyan" {...aria('consent')} />
          <span>
            {t('form.consent')}{' '}
            <a href={lang === 'vi' ? '/vi/chinh-sach-bao-mat' : '/en/privacy-policy'} target="_blank" rel="noopener" className="font-medium text-cobalt underline underline-offset-2">
              {t('form.privacy')}
            </a>
            <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>
          </span>
        </label>
        {errText('consent') && (
          <p id="consent-error" className="mt-1 text-xs font-medium text-red-600" role="alert">
            {errText('consent')}
          </p>
        )}
      </div>

      {(status === 'error' || status === 'ratelimit' || Object.keys(errors).length > 0) && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {status === 'ratelimit' ? t('form.errorRateLimit') : status === 'error' ? t('form.errorGeneric') : t('form.errorFix')}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-xs text-ink-muted">
          <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          {t('form.securityNote')}
        </p>
        <Button type="submit" disabled={status === 'sending'} className="sm:min-w-[180px]">
          {status === 'sending' ? (
            <>
              <Spinner className="h-4 w-4" /> {t('form.submitting')}
            </>
          ) : isContact ? (
            t('form.submitContact')
          ) : isCareer ? (
            t('form.submitCareer')
          ) : (
            t('form.submit')
          )}
        </Button>
      </div>
    </form>
  )
}
