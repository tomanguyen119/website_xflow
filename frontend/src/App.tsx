import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { SiteProvider, useSite } from './lib/site'
import { AlternatesProvider } from './lib/alternates'
import type { Lang } from './lib/types'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { FloatingCta } from './components/FloatingCta'
import { Spinner } from './components/ui'
import { PublicPage, PreviewPage } from './pages/PublicPage'
import { NotFound } from './pages/NotFound'

const AdminApp = lazy(() => import('./admin/AdminApp'))

function ScrollManager() {
  const { pathname, search, hash } = useLocation()
  useEffect(() => {
    // Remember campaign parameters for lead attribution during the session.
    const q = new URLSearchParams(search)
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const v = q.get(k)
      if (v) sessionStorage.setItem(k, v.slice(0, 200))
    }
  }, [search])
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
      return () => clearTimeout(t)
    }
    window.scrollTo({ top: 0 })
  }, [pathname, hash])
  return null
}

function SkipLink() {
  const { t } = useSite()
  return (
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-cobalt focus:shadow-lift">
      {t('nav.skip')}
    </a>
  )
}

function PublicLayout({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <SiteProvider lang={lang}>
      <AlternatesProvider>
        <ScrollManager />
        <SkipLink />
        <Header />
        <main id="main" className="min-h-[60vh] pb-16 md:pb-0">
          {children}
        </main>
        <Footer />
        <FloatingCta />
      </AlternatesProvider>
    </SiteProvider>
  )
}

const isLang = (l?: string): l is Lang => l === 'vi' || l === 'en'

function LangRoute() {
  const { lang } = useParams()
  if (!isLang(lang))
    return (
      <PublicLayout lang="vi">
        <NotFound />
      </PublicLayout>
    )
  return (
    <PublicLayout lang={lang}>
      <PublicPage />
    </PublicLayout>
  )
}

function PreviewRoute() {
  const { lang } = useParams()
  return (
    <PublicLayout lang={isLang(lang) ? lang : 'vi'}>
      <PreviewPage />
    </PublicLayout>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/vi" replace />} />
      <Route
        path="/admin/*"
        element={
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center text-cobalt">
                <Spinner className="h-8 w-8" />
              </div>
            }
          >
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="/preview/:id/:lang" element={<PreviewRoute />} />
      <Route path="/:lang/*" element={<LangRoute />} />
      <Route
        path="*"
        element={
          <PublicLayout lang="vi">
            <NotFound />
          </PublicLayout>
        }
      />
    </Routes>
  )
}
