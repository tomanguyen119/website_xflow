import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, Menu, X, ArrowRight, Languages } from 'lucide-react'
import { useSite } from '../lib/site'
import { useAlternates } from '../lib/alternates'
import type { Lang, MenuItem, NavItem } from '../lib/types'
import { cn } from '../lib/utils'
import { Container, ButtonLink, SmartLink } from './ui'
import { Logo } from './Logo'
import { Icon } from './Icon'

const consultPath = (lang: Lang) => (lang === 'vi' ? '/vi/dang-ky-tu-van' : '/en/consultation')
const contactPath = (lang: Lang) => (lang === 'vi' ? '/vi/lien-he' : '/en/contact')
const customPath = (lang: Lang) => (lang === 'vi' ? '/vi/giai-phap/thiet-ke-phan-mem-theo-yeu-cau#yeu-cau' : '/en/solutions/custom-enterprise-software#request')

export function LanguageSwitcher({ compact }: { compact?: boolean }) {
  const { lang, site, t } = useSite()
  const { alternates } = useAlternates()
  const langs = site?.languages ?? ['vi']
  if (langs.length < 2) return null
  return (
    <div className="flex items-center rounded-lg bg-surface p-0.5 ring-1 ring-inset ring-line" role="group" aria-label={t('lang.switch')}>
      {!compact && <Languages className="ml-1.5 mr-0.5 h-4 w-4 text-ink-faint" aria-hidden="true" />}
      {langs.map((l) => {
        const target = alternates[l] ?? `/${l}`
        const active = l === lang
        return (
          <Link
            key={l}
            to={target}
            hrefLang={l}
            lang={l}
            aria-current={active ? 'true' : undefined}
            title={t(`lang.${l}` as 'lang.vi')}
            className={cn('rounded-md px-2 py-1 text-xs font-bold uppercase transition', active ? 'bg-white text-cobalt shadow-sm' : 'text-ink-muted hover:text-cobalt')}
          >
            {l}
          </Link>
        )
      })}
    </div>
  )
}

function ProductMega({ products, onNavigate }: { products: NavItem[]; onNavigate: () => void }) {
  const { lang, t } = useSite()
  return (
    <div className="grid gap-6 p-6 lg:grid-cols-[1fr_260px]">
      <div className="grid gap-2 sm:grid-cols-2">
        {products.map((p) => (
          <Link key={p.id} to={p.url} onClick={onNavigate} className="group flex gap-4 rounded-xl p-4 transition hover:bg-surface">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm" style={{ background: p.color ?? '#0B1F4B' }}>
              <Icon name={p.icon} className="h-5 w-5" />
            </span>
            <span>
              <span className="flex items-center gap-1 font-display font-bold text-ink group-hover:text-cobalt">
                {p.title}
                <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true" />
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-cobalt-400">{p.subtitle}</span>
              <span className="mt-1 line-clamp-2 block text-sm text-ink-muted">{p.summary}</span>
            </span>
          </Link>
        ))}
      </div>
      <div className="flex flex-col justify-between rounded-2xl bg-hero-dark p-6 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">xFlow AI Ecosystem</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{lang === 'vi' ? 'Bốn nền tảng chủ lực kết nối thành một hệ thống quản trị thống nhất.' : 'Four flagship platforms connected into one management system.'}</p>
        </div>
        <Link to={lang === 'vi' ? '/vi/san-pham' : '/en/products'} onClick={onNavigate} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-white">
          {t('nav.allProducts')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

function SolutionMega({ solutions, industries, onNavigate }: { solutions: NavItem[]; industries: NavItem[]; onNavigate: () => void }) {
  const { lang, t } = useSite()
  return (
    <div className="grid gap-6 p-6 lg:grid-cols-[1.1fr_1fr_250px]">
      <div>
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink-faint">{t('nav.solutions')}</p>
        {solutions.map((s) => (
          <Link key={s.id} to={s.url} onClick={onNavigate} className="group flex gap-3 rounded-xl p-3 transition hover:bg-surface">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cobalt-50 text-cobalt">
              <Icon name={s.icon} className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-ink group-hover:text-cobalt">{s.title}</span>
              <span className="line-clamp-1 block text-xs text-ink-muted">{s.subtitle}</span>
            </span>
          </Link>
        ))}
        <Link to={lang === 'vi' ? '/vi/giai-phap' : '/en/solutions'} onClick={onNavigate} className="mt-2 inline-flex items-center gap-1 px-3 text-sm font-semibold text-cobalt hover:text-cobalt-700">
          {t('nav.allSolutions')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div>
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink-faint">{t('nav.industries')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {industries.map((i) => (
            <Link key={i.id} to={i.url} onClick={onNavigate} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition hover:bg-surface hover:text-cobalt">
              <Icon name={i.icon} className="h-4 w-4 text-cobalt-400" />
              {i.title}
            </Link>
          ))}
        </div>
        <Link to={lang === 'vi' ? '/vi/nganh-nghe' : '/en/industries'} onClick={onNavigate} className="mt-2 inline-flex items-center gap-1 px-3 text-sm font-semibold text-cobalt hover:text-cobalt-700">
          {t('nav.allIndustries')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="flex flex-col justify-between rounded-2xl bg-brand-gradient p-6 text-white">
        <div>
          <Icon name="code-2" className="h-7 w-7" />
          <p className="mt-4 font-display text-lg font-bold leading-snug">{t('nav.customCta')}</p>
          <p className="mt-2 text-sm leading-relaxed text-white/85">{t('nav.customCtaText')}</p>
        </div>
        <SmartLink href={customPath(lang)} onClick={onNavigate} className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-cobalt hover:bg-cobalt-50">
          {t('nav.customCtaBtn')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SmartLink>
      </div>
    </div>
  )
}

function isActive(pathname: string, url?: string, lang?: string) {
  if (!url) return false
  if (url === `/${lang}`) return pathname === url
  return pathname === url || pathname.startsWith(url + '/')
}

export function Header() {
  const { lang, site, t, setting } = useSite()
  const { pathname } = useLocation()
  const [open, setOpen] = useState<number | null>(null)
  const [mobile, setMobile] = useState(false)
  const [mobileSub, setMobileSub] = useState<number | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const closeTimer = useRef<number>()
  const menu: MenuItem[] = (site?.menus.header as MenuItem[]) ?? []

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    setOpen(null)
    setMobile(false)
  }, [pathname])
  useEffect(() => {
    document.body.style.overflow = mobile ? 'hidden' : ''
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(null), setMobile(false))
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobile])

  const enter = (i: number) => {
    window.clearTimeout(closeTimer.current)
    setOpen(i)
  }
  const leave = () => {
    closeTimer.current = window.setTimeout(() => setOpen(null), 160)
  }
  const close = () => setOpen(null)

  const panel = (item: MenuItem) => {
    if (!site) return null
    if (item.mega === 'products') return <ProductMega products={site.products} onNavigate={close} />
    if (item.mega === 'solutions' || item.mega === 'industries') return <SolutionMega solutions={site.solutions} industries={site.industries} onNavigate={close} />
    if (item.children?.length)
      return (
        <div className="p-3">
          {item.children.map((c, i) => (
            <SmartLink key={i} href={c.url} onClick={close} className="block rounded-lg px-4 py-2.5 text-sm font-medium text-ink-soft hover:bg-surface hover:text-cobalt">
              {c.label}
            </SmartLink>
          ))}
        </div>
      )
    return null
  }

  return (
    <header className={cn('sticky top-0 z-50 transition-all duration-300', scrolled ? 'bg-white/90 shadow-[0_1px_0_rgba(11,31,75,0.08),0_8px_30px_-12px_rgba(11,31,75,0.18)] backdrop-blur-xl' : 'bg-white/95 backdrop-blur-md')}>
      <Container className="flex h-[72px] items-center justify-between gap-4">
        <Link to={`/${lang}`} className="shrink-0">
          <Logo src={setting('logo_dark_url') || undefined} className="h-8" />
        </Link>

        <nav className="hidden xl:block" aria-label="Main">
          <ul className="flex items-center gap-0.5">
            {menu.map((item, i) => {
              const hasPanel = !!item.mega || !!item.children?.length
              const active = isActive(pathname, item.url, lang) || item.children?.some((c) => isActive(pathname, c.url, lang))
              return (
                <li key={i} className="relative" onMouseEnter={() => hasPanel && enter(i)} onMouseLeave={() => hasPanel && leave()}>
                  <div className="flex items-center">
                    {item.url ? (
                      <NavLink to={item.url} className={cn('whitespace-nowrap rounded-lg px-2.5 py-2 text-[14px] font-medium transition', active ? 'text-cobalt' : 'text-ink-soft hover:text-cobalt')}>
                        {item.label}
                      </NavLink>
                    ) : (
                      <span className="whitespace-nowrap px-2.5 py-2 text-[14px] font-medium text-ink-soft">{item.label}</span>
                    )}
                    {hasPanel && (
                      <button
                        type="button"
                        className="-ml-2 rounded p-1 text-ink-faint hover:text-cobalt"
                        aria-expanded={open === i}
                        aria-label={item.label}
                        onClick={() => setOpen(open === i ? null : i)}
                      >
                        <ChevronDown className={cn('h-4 w-4 transition', open === i && 'rotate-180')} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {active && <span className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-ai-gradient" aria-hidden="true" />}
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          <ButtonLink href={contactPath(lang)} style="secondary" className="hidden whitespace-nowrap px-4 py-2.5 xl:inline-flex">
            {t('nav.contact')}
          </ButtonLink>
          <ButtonLink href={consultPath(lang)} className="hidden whitespace-nowrap px-4 py-2.5 md:inline-flex">
            {t('nav.consult')}
          </ButtonLink>
          <button type="button" className="rounded-lg p-2 text-ink xl:hidden" aria-label={t('nav.menu')} aria-expanded={mobile} onClick={() => setMobile(true)}>
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </Container>

      {/* Desktop mega panels */}
      {open !== null && menu[open] && (menu[open].mega || menu[open].children?.length) && (
        <div className="absolute inset-x-0 top-full hidden xl:block" onMouseEnter={() => enter(open)} onMouseLeave={leave}>
          <Container>
            <div className={cn('mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-lift animate-fade-up', !menu[open].mega && 'ml-auto mr-[22%] w-64')} style={{ animationDuration: '.25s' }}>
              {panel(menu[open])}
            </div>
          </Container>
        </div>
      )}

      {/* Mobile drawer: portalled to <body>. Inside the header it would be positioned against the header box, because
          backdrop-filter makes the header the containing block of fixed children (the menu collapsed on iOS Safari). */}
      {mobile && createPortal(
        <div className="fixed inset-0 z-[60] xl:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
          <div className="absolute inset-0 bg-navy/50 backdrop-blur-sm" onClick={() => setMobile(false)} />
          <div className="absolute inset-y-0 right-0 flex h-[100dvh] w-full max-w-sm flex-col bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl">
            <div className="flex h-[72px] items-center justify-between border-b border-line px-5">
              <Logo className="h-7" src={setting('logo_dark_url') || undefined} />
              <button type="button" className="rounded-lg p-2" aria-label={t('nav.close')} onClick={() => setMobile(false)}>
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Mobile">
              {menu.map((item, i) => {
                const subs: { label: string; url?: string }[] =
                  item.mega === 'products'
                    ? site?.products.map((p) => ({ label: p.title, url: p.url })) ?? []
                    : item.mega
                      ? [...(site?.solutions.map((s) => ({ label: s.title, url: s.url })) ?? []), ...(site?.industries.map((s) => ({ label: s.title, url: s.url })) ?? [])]
                      : item.children ?? []
                return (
                  <div key={i} className="border-b border-line/70 last:border-0">
                    <div className="flex items-center justify-between">
                      <SmartLink href={item.url} className="flex-1 px-3 py-3.5 text-base font-semibold text-ink">
                        {item.label}
                      </SmartLink>
                      {subs.length > 0 && (
                        <button type="button" className="p-3" aria-expanded={mobileSub === i} aria-label={item.label} onClick={() => setMobileSub(mobileSub === i ? null : i)}>
                          <ChevronDown className={cn('h-5 w-5 transition', mobileSub === i && 'rotate-180')} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {mobileSub === i && (
                      <div className="pb-3 pl-3">
                        {subs.map((s, j) => (
                          <SmartLink key={j} href={s.url} className="block rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface">
                            {s.label}
                          </SmartLink>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </nav>
            <div className="space-y-3 border-t border-line p-5">
              <LanguageSwitcher />
              <ButtonLink href={consultPath(lang)} className="w-full">
                {t('nav.consult')}
              </ButtonLink>
              <ButtonLink href={contactPath(lang)} style="secondary" className="w-full">
                {t('nav.contact')}
              </ButtonLink>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </header>
  )
}

export { consultPath, contactPath }
