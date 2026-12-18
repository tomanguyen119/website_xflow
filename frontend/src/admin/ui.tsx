import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { cn } from '../lib/utils'
import { ApiError } from '../lib/api'

/* ------------ Admin language (UI of the CMS itself) ------------ */
export type AdminLang = 'vi' | 'en'
const LangCtx = createContext<{ lang: AdminLang; setLang: (l: AdminLang) => void }>({ lang: 'vi', setLang: () => {} })
export function AdminLangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AdminLang>(() => (localStorage.getItem('xf_admin_lang') === 'en' ? 'en' : 'vi'))
  const setLang = (l: AdminLang) => {
    localStorage.setItem('xf_admin_lang', l)
    setLangState(l)
  }
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>
}
export function useAdminLang() {
  return useContext(LangCtx)
}
/** Inline bilingual label: L('Lưu', 'Save') */
export function useL() {
  const { lang } = useAdminLang()
  return useCallback((vi: string, en: string) => (lang === 'en' ? en : vi), [lang])
}

/* ------------ Toasts ------------ */
type Toast = { id: number; kind: 'ok' | 'error'; text: string }
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn('pointer-events-auto flex items-start gap-2 rounded-xl px-4 py-3 text-sm shadow-lift ring-1', t.kind === 'ok' ? 'bg-white text-emerald-800 ring-emerald-200' : 'bg-white text-red-700 ring-red-200')}>
            {t.kind === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

/** Human readable error message for API failures. */
export function useErrorText() {
  const L = useL()
  return (e: unknown) => {
    if (e instanceof ApiError) {
      const code = e.data?.error
      const map: Record<string, string> = {
        publish_required: L('Bạn không có quyền xuất bản hoặc sửa nội dung đã xuất bản.', 'You are not allowed to publish or edit published content.'),
        slug_taken: L('Đường dẫn (slug) đã tồn tại.', 'This slug is already in use.'),
        key_taken: L('Mã (key) đã tồn tại.', 'This key is already in use.'),
        email_taken: L('Email đã được sử dụng.', 'Email already in use.'),
        cannot_demote_self: L('Không thể tự hạ quyền hoặc khóa chính mình.', 'You cannot demote or deactivate yourself.'),
        system_content: L('Không thể xóa trang hệ thống.', 'System pages cannot be deleted.'),
        in_use: L('Đang được sử dụng, không thể xóa.', 'In use; cannot delete.'),
        forbidden: L('Bạn không có quyền thực hiện thao tác này.', 'You do not have permission for this action.'),
        validation: L('Dữ liệu chưa hợp lệ, vui lòng kiểm tra các trường được đánh dấu.', 'Please check the highlighted fields.'),
        invalid_current_password: L('Mật khẩu hiện tại không đúng.', 'Current password is incorrect.'),
        locked_role: L('Vai trò Super Admin không thể chỉnh sửa.', 'The Super Admin role is locked.'),
      }
      if (code && map[code]) return map[code]
      if (e.status === 403) return map.forbidden
      if (e.status === 401) return L('Phiên đăng nhập đã hết hạn.', 'Your session has expired.')
      if (e.status === 413) return L('Tệp quá lớn.', 'File too large.')
    }
    return L('Đã có lỗi xảy ra. Vui lòng thử lại.', 'Something went wrong. Please try again.')
  }
}

/* ------------ Layout primitives ------------ */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, children, className, actions }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn('rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line', className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-muted">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

const btn = {
  primary: 'bg-cobalt text-white hover:bg-cobalt-700',
  secondary: 'bg-white text-ink-soft ring-1 ring-inset ring-line hover:bg-surface',
  danger: 'bg-white text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50',
  ghost: 'text-ink-soft hover:bg-surface',
}
export function Btn({ variant = 'primary', loading, className, children, ...rest }: { variant?: keyof typeof btn; loading?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn('inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50', btn[variant], className)}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

export const inputCls =
  'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-ink ring-1 ring-inset ring-line placeholder:text-ink-faint focus:ring-2 focus:ring-inset focus:ring-cyan-500 disabled:bg-surface disabled:text-ink-muted'

export function Field({ label, error, hint, children, className }: { label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-ink-soft">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-faint">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  )
}
export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputCls, className)} {...p} />
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputCls, className)} {...p} />
}
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputCls, 'pr-8', className)} {...p}>
      {children}
    </select>
  )
}
export function Check({ label, checked, onChange, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
      <input type="checkbox" className="h-4 w-4 rounded border-line text-cobalt focus:ring-cyan" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

const badgeTones: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  draft: 'bg-slate-100 text-slate-600 ring-slate-200',
  scheduled: 'bg-amber-50 text-amber-700 ring-amber-200',
  new: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  contacted: 'bg-cobalt-50 text-cobalt-600 ring-cobalt-200',
  qualified: 'bg-violet-50 text-violet-700 ring-violet-300',
  proposal: 'bg-amber-50 text-amber-700 ring-amber-200',
  won: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  lost: 'bg-slate-100 text-slate-600 ring-slate-200',
  spam: 'bg-red-50 text-red-600 ring-red-200',
  requested: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  confirmed: 'bg-cobalt-50 text-cobalt-600 ring-cobalt-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
  no_show: 'bg-red-50 text-red-600 ring-red-200',
  demo: 'bg-amber-50 text-amber-800 ring-amber-300',
  sent: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  failed: 'bg-red-50 text-red-600 ring-red-200',
}
export function Badge({ tone, children }: { tone?: string; children: ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset', badgeTones[tone ?? ''] ?? 'bg-slate-100 text-slate-600 ring-slate-200')}>{children}</span>
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-navy/50 p-4 backdrop-blur-sm sm:p-10" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cn('w-full rounded-2xl bg-white shadow-2xl', wide ? 'max-w-5xl' : 'max-w-lg')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-ink-faint hover:text-ink" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-ink-muted">{children}</div>
}

export function Loading() {
  return (
    <div className="flex justify-center p-10 text-cobalt">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  )
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-line">
      <table className="min-w-full divide-y divide-line text-sm">
        <thead className="bg-surface">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  )
}

export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const L = useL()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
      <span>
        {L('Tổng', 'Total')}: {total}
      </span>
      <div className="flex items-center gap-2">
        <Btn variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          ‹
        </Btn>
        <span>
          {page} / {pages}
        </span>
        <Btn variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          ›
        </Btn>
      </div>
    </div>
  )
}

export function fmtDateTime(iso?: string | null, lang: AdminLang = 'vi') {
  if (!iso) return '—'
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z')
  return d.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Converts a UTC ISO string to a value for <input type="datetime-local"> (local time) and back. */
export function toLocalInput(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z')
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export function fromLocalInput(v: string) {
  return v ? new Date(v).toISOString() : null
}
