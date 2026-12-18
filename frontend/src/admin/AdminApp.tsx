import { createContext, lazy, Suspense, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  LayoutDashboard, FileText, Package, Layers, Factory, FolderKanban, Briefcase, BookOpen, Newspaper, Tags, Image, Menu as MenuIcon,
  Inbox, ClipboardList, CalendarCheck, Users, ShieldCheck, Search, Languages, Settings, History, LogOut, ExternalLink, KeyRound, X,
} from 'lucide-react'
import { api, ApiError, resetCsrf } from '../lib/api'
import { cn } from '../lib/utils'
import { LogoMark } from '../components/Logo'
import { AdminLangProvider, ToastProvider, useAdminLang, useL, Btn, Field, Input, Loading, Modal, useToast, useErrorText } from './ui'

export interface Me {
  id: number
  email: string
  fullName: string
  role: string
  permissions: string[]
}
const MeCtx = createContext<Me | null>(null)
export const useMe = () => useContext(MeCtx)!
export const useCan = () => {
  const me = useMe()
  return (perm: string) => me.permissions.includes(perm)
}

const Dashboard = lazy(() => import('./pages/Dashboard'))
const ContentList = lazy(() => import('./pages/ContentList'))
const ContentEditor = lazy(() => import('./pages/ContentEditor'))
const Leads = lazy(() => import('./pages/Leads'))
const LeadDetail = lazy(() => import('./pages/LeadDetail'))
const Demos = lazy(() => import('./pages/Demos'))
const MediaLibrary = lazy(() => import('./pages/MediaLibrary'))
const Menus = lazy(() => import('./pages/Menus'))
const Taxonomy = lazy(() => import('./pages/Taxonomy'))
const UsersPage = lazy(() => import('./pages/Users'))
const Roles = lazy(() => import('./pages/Roles'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const UiTranslations = lazy(() => import('./pages/UiTranslations'))
const Audit = lazy(() => import('./pages/Audit'))

export default function AdminApp() {
  useEffect(() => {
    document.title = 'xFlow AI CMS'
  }, [])
  return (
    <AdminLangProvider>
      <ToastProvider>
        <Gate />
      </ToastProvider>
    </AdminLangProvider>
  )
}

function Gate() {
  const q = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('/api/auth/me'),
    retry: (n, e) => !(e instanceof ApiError && e.status === 401) && n < 2,
    staleTime: 60_000,
  })
  if (q.isLoading) return <Loading />
  if (q.error || !q.data) return <Login />
  return (
    <MeCtx.Provider value={q.data}>
      <Shell />
    </MeCtx.Provider>
  )
}

function Login() {
  const L = useL()
  const qc = useQueryClient()
  const { lang, setLang } = useAdminLang()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      resetCsrf()
      await api('/api/auth/login', { method: 'POST', json: { email, password } })
      resetCsrf()
      await qc.invalidateQueries({ queryKey: ['me'] })
    } catch (err) {
      const code = err instanceof ApiError ? err.data?.error : ''
      setError(
        code === 'locked_out'
          ? L('Tài khoản tạm khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau 15 phút.', 'Account temporarily locked after failed attempts. Try again in 15 minutes.')
          : err instanceof ApiError && err.status === 429
            ? L('Quá nhiều lần thử. Vui lòng đợi ít phút.', 'Too many attempts. Please wait a few minutes.')
            : L('Email hoặc mật khẩu không đúng.', 'Invalid email or password.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-dark p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <LogoMark className="h-10 w-10" />
          <div>
            <p className="font-display text-lg font-bold text-ink">xFlow AI CMS</p>
            <p className="text-xs text-ink-muted">{L('Đăng nhập khu vực quản trị', 'Sign in to the admin area')}</p>
          </div>
        </div>
        <div className="space-y-4">
          <Field label="Email">
            <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label={L('Mật khẩu', 'Password')}>
            <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <Btn type="submit" loading={busy} className="w-full py-2.5">
            {L('Đăng nhập', 'Sign in')}
          </Btn>
        </div>
        <div className="mt-6 flex justify-center gap-2 text-xs">
          {(['vi', 'en'] as const).map((l) => (
            <button key={l} type="button" onClick={() => setLang(l)} className={cn('rounded px-2 py-1 font-semibold', lang === l ? 'bg-cobalt text-white' : 'text-ink-muted')}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </form>
    </div>
  )
}

interface NavDef {
  to: string
  icon: typeof FileText
  vi: string
  en: string
  perm: string
  group: string
}
const NAV: NavDef[] = [
  { to: '/admin', icon: LayoutDashboard, vi: 'Tổng quan', en: 'Dashboard', perm: 'content.view', group: 'main' },
  { to: '/admin/content/page', icon: FileText, vi: 'Trang', en: 'Pages', perm: 'content.view', group: 'content' },
  { to: '/admin/content/product', icon: Package, vi: 'Sản phẩm', en: 'Products', perm: 'content.view', group: 'content' },
  { to: '/admin/content/solution', icon: Layers, vi: 'Giải pháp', en: 'Solutions', perm: 'content.view', group: 'content' },
  { to: '/admin/content/industry', icon: Factory, vi: 'Ngành nghề', en: 'Industries', perm: 'content.view', group: 'content' },
  { to: '/admin/content/project', icon: FolderKanban, vi: 'Dự án', en: 'Projects', perm: 'content.view', group: 'content' },
  { to: '/admin/content/job', icon: Briefcase, vi: 'Tuyển dụng', en: 'Job openings', perm: 'content.view', group: 'content' },
  { to: '/admin/content/knowledge', icon: BookOpen, vi: 'Bài viết kiến thức', en: 'Insights', perm: 'content.view', group: 'content' },
  { to: '/admin/content/news', icon: Newspaper, vi: 'Tin tức', en: 'News', perm: 'content.view', group: 'content' },
  { to: '/admin/categories', icon: Tags, vi: 'Danh mục & Tác giả', en: 'Categories & Authors', perm: 'content.view', group: 'content' },
  { to: '/admin/media', icon: Image, vi: 'Thư viện media', en: 'Media library', perm: 'content.view', group: 'content' },
  { to: '/admin/menus', icon: MenuIcon, vi: 'Menu', en: 'Menus', perm: 'menus.manage', group: 'content' },
  { to: '/admin/leads', icon: Inbox, vi: 'Khách hàng tiềm năng', en: 'Leads', perm: 'leads.view', group: 'sales' },
  { to: '/admin/requests', icon: ClipboardList, vi: 'Yêu cầu tư vấn & phần mềm', en: 'Consultation requests', perm: 'leads.view', group: 'sales' },
  { to: '/admin/demos', icon: CalendarCheck, vi: 'Lịch Demo', en: 'Demo bookings', perm: 'leads.view', group: 'sales' },
  { to: '/admin/users', icon: Users, vi: 'Người dùng', en: 'Users', perm: 'users.manage', group: 'system' },
  { to: '/admin/roles', icon: ShieldCheck, vi: 'Phân quyền', en: 'Roles & permissions', perm: 'content.view', group: 'system' },
  { to: '/admin/settings/seo', icon: Search, vi: 'SEO', en: 'SEO', perm: 'content.view', group: 'system' },
  { to: '/admin/languages', icon: Languages, vi: 'Ngôn ngữ', en: 'Languages', perm: 'content.view', group: 'system' },
  { to: '/admin/settings/site', icon: Settings, vi: 'Cấu hình website', en: 'Website settings', perm: 'content.view', group: 'system' },
  { to: '/admin/audit', icon: History, vi: 'Nhật ký hệ thống', en: 'Audit log', perm: 'audit.view', group: 'system' },
]
const GROUPS: Record<string, [string, string]> = { main: ['', ''], content: ['Nội dung', 'Content'], sales: ['Kinh doanh', 'Sales'], system: ['Hệ thống', 'System'] }

function Shell() {
  const me = useMe()
  const L = useL()
  const { lang, setLang } = useAdminLang()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [mobileNav, setMobileNav] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  useEffect(() => setMobileNav(false), [pathname])

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => null)
    resetCsrf()
    qc.clear()
    navigate('/admin')
  }

  const nav = NAV.filter((n) => me.permissions.includes(n.perm))
  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <LogoMark className="h-8 w-8" />
        <div>
          <p className="font-display text-sm font-bold text-white">xFlow AI CMS</p>
          <p className="text-[11px] text-slate-400">ENTERPRISE AI PLATFORM</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {Object.keys(GROUPS).map((g) => {
          const items = nav.filter((n) => n.group === g)
          if (!items.length) return null
          return (
            <div key={g} className="mb-3">
              {GROUPS[g][0] && <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{lang === 'vi' ? GROUPS[g][0] : GROUPS[g][1]}</p>}
              {items.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.to === '/admin'}
                  className={({ isActive }) => cn('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition', isActive ? 'bg-white/10 font-semibold text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white')}
                >
                  <n.icon className="h-4 w-4 shrink-0" />
                  {lang === 'vi' ? n.vi : n.en}
                </NavLink>
              ))}
            </div>
          )
        })}
      </div>
    </nav>
  )

  return (
    <MeCtx.Provider value={me}>
      <div className="min-h-screen bg-surface">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-navy lg:block">{sidebar}</aside>
        {mobileNav && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-navy/60" onClick={() => setMobileNav(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-navy">
              <button type="button" className="absolute right-3 top-5 text-slate-300" onClick={() => setMobileNav(false)} aria-label="Close">
                <X className="h-5 w-5" />
              </button>
              {sidebar}
            </aside>
          </div>
        )}
        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
            <button type="button" className="rounded p-1.5 text-ink lg:hidden" onClick={() => setMobileNav(true)} aria-label="Menu">
              <MenuIcon className="h-5 w-5" />
            </button>
            <a href="/vi" target="_blank" rel="noopener" className="hidden items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-cobalt sm:flex">
              <ExternalLink className="h-4 w-4" /> {L('Xem website', 'View website')}
            </a>
            <div className="ml-auto flex items-center gap-3">
              <div className="flex rounded-lg bg-surface p-0.5 ring-1 ring-line">
                {(['vi', 'en'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setLang(l)} className={cn('rounded-md px-2 py-0.5 text-xs font-semibold', lang === l ? 'bg-white text-cobalt shadow-sm' : 'text-ink-muted')}>
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold leading-tight text-ink">{me.fullName}</p>
                <p className="text-[11px] text-ink-muted">{me.role}</p>
              </div>
              <button type="button" onClick={() => setPwOpen(true)} className="rounded-lg p-2 text-ink-muted hover:bg-surface hover:text-cobalt" title={L('Đổi mật khẩu', 'Change password')} aria-label={L('Đổi mật khẩu', 'Change password')}>
                <KeyRound className="h-4 w-4" />
              </button>
              <button type="button" onClick={logout} className="rounded-lg p-2 text-ink-muted hover:bg-surface hover:text-red-600" title={L('Đăng xuất', 'Sign out')} aria-label={L('Đăng xuất', 'Sign out')}>
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </header>
          <main className="mx-auto max-w-[1400px] p-4 sm:p-6">
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="content/:kind" element={<ContentList />} />
                <Route path="content/:kind/new" element={<ContentEditor />} />
                <Route path="content/:kind/:id" element={<ContentEditor />} />
                <Route path="categories" element={<Taxonomy />} />
                <Route path="media" element={<MediaLibrary />} />
                <Route path="menus" element={<Guard perm="menus.manage"><Menus /></Guard>} />
                <Route path="leads" element={<Guard perm="leads.view"><Leads /></Guard>} />
                <Route path="requests" element={<Guard perm="leads.view"><Leads requests /></Guard>} />
                <Route path="leads/:id" element={<Guard perm="leads.view"><LeadDetail /></Guard>} />
                <Route path="demos" element={<Guard perm="leads.view"><Demos /></Guard>} />
                <Route path="users" element={<Guard perm="users.manage"><UsersPage /></Guard>} />
                <Route path="roles" element={<Roles />} />
                <Route path="settings/:tab" element={<SettingsPage />} />
                <Route path="languages" element={<UiTranslations />} />
                <Route path="audit" element={<Guard perm="audit.view"><Audit /></Guard>} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </Suspense>
          </main>
        </div>
        <ChangePassword open={pwOpen} onClose={() => setPwOpen(false)} />
      </div>
    </MeCtx.Provider>
  )
}

function Guard({ perm, children }: { perm: string; children: ReactNode }) {
  const can = useCan()
  const L = useL()
  if (!can(perm)) return <p className="rounded-xl bg-white p-8 text-center text-ink-muted ring-1 ring-line">{L('Bạn không có quyền truy cập mục này.', 'You do not have access to this section.')}</p>
  return <>{children}</>
}

function ChangePassword({ open, onClose }: { open: boolean; onClose: () => void }) {
  const L = useL()
  const toast = useToast()
  const errText = useErrorText()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function save() {
    setBusy(true)
    setErr('')
    try {
      await api('/api/auth/change-password', { method: 'POST', json: { currentPassword: cur, newPassword: next } })
      toast('ok', L('Đã đổi mật khẩu.', 'Password changed.'))
      setCur('')
      setNext('')
      onClose()
    } catch (e) {
      const code = e instanceof ApiError ? e.data?.error : ''
      setErr(code && String(code).startsWith('password_') ? L('Mật khẩu mới cần tối thiểu 10 ký tự, gồm chữ hoa, chữ thường và chữ số.', 'New password needs 10+ characters with upper, lower case and a digit.') : errText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={L('Đổi mật khẩu', 'Change password')}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>
            {L('Hủy', 'Cancel')}
          </Btn>
          <Btn onClick={save} loading={busy}>
            {L('Lưu', 'Save')}
          </Btn>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={L('Mật khẩu hiện tại', 'Current password')}>
          <Input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
        </Field>
        <Field label={L('Mật khẩu mới', 'New password')} hint={L('Tối thiểu 10 ký tự, gồm chữ hoa, chữ thường và chữ số.', 'At least 10 characters with upper, lower case and a digit.')}>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        {err && <p className="text-sm text-red-600">{err}</p>}
      </div>
    </Modal>
  )
}
