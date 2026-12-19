import { useEffect, useMemo } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Calendar, Clock, Eye, AlertTriangle, ArrowLeft, ArrowRight, Send, CheckCircle2 } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useSite } from '../lib/site'
import { useAlternates } from '../lib/alternates'
import { applySeo, setSimpleTitle } from '../lib/seo'
import { takeInitialPage } from '../lib/initialData'
import { renderMarkdown } from '../lib/markdown'
import { cn, formatDate } from '../lib/utils'
import type { Card, ResolvedPage } from '../lib/types'
import { Sections, PageProvider, PostCard, JobCard } from '../sections/Sections'
import { LeadForm } from '../forms/LeadForm'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { Container, SectionHeading, Spinner, Eyebrow, ButtonLink } from '../components/ui'
import { Icon } from '../components/Icon'
import { Link } from 'react-router-dom'
import { NotFound, LoadError } from './NotFound'
import { consultPath } from '../components/Header'

export function PublicPage() {
  const { pathname, search } = useLocation()
  const key = pathname + search
  const initial = useMemo(() => takeInitialPage(key), [key])
  const q = useQuery({
    queryKey: ['resolve', key],
    queryFn: () => api<ResolvedPage>(`/api/public/resolve?path=${encodeURIComponent(pathname)}${search ? '&' + search.slice(1) : ''}`),
    initialData: initial,
    staleTime: 60_000,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  })
  if (q.isLoading) return <PageSpinner />
  if (q.error) return q.error instanceof ApiError && q.error.status === 404 ? <NotFound /> : <LoadError onRetry={() => q.refetch()} />
  return q.data ? <PageView page={q.data} /> : null
}

/** Draft preview for CMS users: /preview/:id/:lang */
export function PreviewPage() {
  const { id, lang } = useParams()
  const { t } = useSite()
  const q = useQuery({
    queryKey: ['preview', id, lang],
    queryFn: () => api<ResolvedPage>(`/api/admin/content/${id}/preview?lang=${lang}`),
    retry: false,
  })
  useEffect(() => setSimpleTitle(`${t('common.preview')} | xFlow AI`), [t])
  if (q.isLoading) return <PageSpinner />
  if (q.error) return q.error instanceof ApiError && (q.error.status === 401 || q.error.status === 403) ? <NotFound /> : <LoadError onRetry={() => q.refetch()} />
  return (
    <>
      <div className="sticky top-[72px] z-30 flex items-center justify-center gap-2 bg-amber-400 px-4 py-2 text-center text-xs font-semibold text-amber-950">
        <Eye className="h-4 w-4" aria-hidden="true" />
        {t('common.previewNote')}
        {q.data?.item.isDemo && <span className="ml-2 rounded bg-amber-950/10 px-2 py-0.5">{t('common.demoNote')}</span>}
      </div>
      {q.data && <PageView page={q.data} preview />}
    </>
  )
}

function PageSpinner() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-cobalt" role="status">
      <Spinner className="h-8 w-8" />
    </div>
  )
}

function PageView({ page, preview }: { page: ResolvedPage; preview?: boolean }) {
  const { setAlternates } = useAlternates()
  useEffect(() => {
    if (!preview) {
      applySeo(page)
      setAlternates(page.alternates)
    }
    return () => setAlternates({})
  }, [page, preview, setAlternates])

  const isHome = page.kind === 'page:home'
  const sections = page.item.sections
  const lastCta = sections.length && sections[sections.length - 1].type === 'cta' ? sections.length - 1 : sections.length
  const main = sections.slice(0, lastCta)
  const tail = sections.slice(lastCta)
  // posts, projects and jobs draw their own header, with the breadcrumb trail inside it
  const ownHeader = page.item.type === 'post' || page.item.type === 'project' || page.item.type === 'job'

  return (
    <PageProvider value={page}>
      {!isHome && !ownHeader && sections[0]?.type !== 'hero' && <Breadcrumbs items={page.breadcrumbs} />}
      {page.item.type === 'post' ? (
        <PostLayout page={page} />
      ) : page.item.type === 'project' ? (
        <ProjectLayout page={page} />
      ) : page.item.type === 'job' ? (
        <JobLayout page={page} />
      ) : (
        <>
          <Sections sections={main} />
          <RelatedBlock page={page} />
          <Sections sections={tail} />
        </>
      )}
    </PageProvider>
  )
}

function RelatedBlock({ page }: { page: ResolvedPage }) {
  const { t } = useSite()
  if (!page.related.length) return null
  const type = page.item.type
  if (type !== 'product' && type !== 'industry' && type !== 'solution') return null
  const title = type === 'product' ? t('common.relatedIndustries') : t('common.relatedProducts')
  return (
    <section className="bg-surface py-16 md:py-20">
      <Container>
        <SectionHeading title={title} className="!mb-8" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {page.related.map((c) => (
            <RelatedCard key={c.id} c={c} />
          ))}
        </div>
      </Container>
    </section>
  )
}

/** Related product / industry / solution, as the ConBase "related modules" cards. */
function RelatedCard({ c }: { c: Card }) {
  const { t } = useSite()
  return (
    <Link to={c.url} className="group flex h-full flex-col rounded-2xl bg-white p-6 shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl text-white" style={{ background: c.color ?? 'linear-gradient(110deg,#0B1F4B,#2563EB)' }}>
        <Icon name={c.icon} className="h-5 w-5" />
      </span>
      {c.subtitle && <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-cobalt-500">{c.subtitle}</p>}
      <h3 className={cn('font-display text-lg font-bold text-ink group-hover:text-cobalt', c.subtitle ? 'mt-1' : 'mt-5')}>{c.title}</h3>
      {c.summary && <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">{c.summary}</p>}
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-cobalt-500">
        {t('common.learnMore')} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  )
}

function readingMinutes(md?: string) {
  const words = (md ?? '').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 220))
}

function PostLayout({ page }: { page: ResolvedPage }) {
  const { lang, t } = useSite()
  const it = page.item
  const html = useMemo(() => renderMarkdown(it.body), [it.body])
  return (
    <>
      <article>
        <header className="relative overflow-hidden bg-gradient-to-b from-cobalt-50 via-surface to-white">
          <Container className="relative pb-12 pt-8 md:pb-16 md:pt-10">
            <div className="mx-auto max-w-3xl">
              <Breadcrumbs items={page.breadcrumbs} inline />
              {it.category && (
                <Link to={`/${lang}/${lang === 'vi' ? 'kien-thuc' : 'insights'}?category=${it.category.slug}`} className="inline-block">
                  <Eyebrow>{it.category.name}</Eyebrow>
                </Link>
              )}
              <h1 className="font-display text-[2rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink [text-wrap:balance] md:text-[2.6rem]">{it.title}</h1>
              {it.summary && <p className="mt-5 text-lg leading-relaxed text-ink-muted">{it.summary}</p>}
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
                {it.author && (
                  <span>
                    {t('common.by')} <strong className="font-semibold text-ink-soft">{it.author.name}</strong>
                  </span>
                )}
                {it.publishedAt && (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    <time dateTime={it.publishedAt}>{formatDate(it.publishedAt, lang)}</time>
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  {readingMinutes(it.body)} {t('common.minRead')}
                </span>
              </div>
            </div>
          </Container>
        </header>
        {it.coverImage && (
          <Container className="-mb-4 pt-10">
            <img src={it.coverImage} alt={it.title} width={1200} height={630} {...({ fetchpriority: 'high' } as object)} className="mx-auto aspect-[1200/630] w-full max-w-4xl rounded-3xl object-cover shadow-lift" />
          </Container>
        )}
        <Container className="py-12 md:py-16">
          <div className="prose-xf mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} />
          {it.tags.length > 0 && (
            <ul className="mx-auto mt-10 flex max-w-3xl flex-wrap gap-2 border-t border-line pt-6">
              {it.tags.map((tag) => (
                <li key={tag} className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink-soft ring-1 ring-line">
                  #{tag}
                </li>
              ))}
            </ul>
          )}
          <div className="mx-auto mt-10 flex max-w-3xl flex-col items-start gap-4 rounded-2xl bg-navy p-6 text-white sm:flex-row sm:items-center sm:justify-between">
            <p className="font-display text-lg font-bold">{t('footer.ctaTitle')}</p>
            <ButtonLink href={consultPath(lang)} arrow className="shrink-0">
              {t('nav.consult')}
            </ButtonLink>
          </div>
        </Container>
      </article>
      <Sections sections={it.sections} />
      {page.related.length > 0 && (
        <section className="bg-surface py-16">
          <Container>
            <SectionHeading title={t('common.relatedArticles')} className="!mb-8" />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {page.related.map((c) => (
                <PostCard key={c.id} c={c} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  )
}

function ProjectLayout({ page }: { page: ResolvedPage }) {
  const { t } = useSite()
  const it = page.item
  const html = useMemo(() => renderMarkdown(it.body), [it.body])
  return (
    <>
      {it.isDemo && (
        <div className="flex items-center justify-center gap-2 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          {t('common.demoNote')}
        </div>
      )}
      {it.sections.length > 0 && it.sections[0].type === 'hero' ? null : (
        <header className="bg-gradient-to-b from-cobalt-50 via-surface to-white">
          <Container className="pb-12 pt-8 md:pb-16 md:pt-10">
            <Breadcrumbs items={page.breadcrumbs} inline />
            {it.subtitle && <Eyebrow>{it.subtitle}</Eyebrow>}
            <h1 className="max-w-3xl font-display text-[2rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink [text-wrap:balance] md:text-[2.6rem]">{it.title}</h1>
            {it.summary && <p className="mt-4 max-w-2xl text-lg text-ink-muted">{it.summary}</p>}
          </Container>
        </header>
      )}
      <Sections sections={it.sections} />
      {it.coverImage && (
        <Container className="pt-10">
          <img
            src={it.coverImage}
            alt={it.title}
            width={1200}
            height={630}
            {...({ fetchpriority: 'high' } as object)}
            className="mx-auto aspect-[1200/630] w-full max-w-4xl rounded-2xl object-cover shadow-card"
          />
        </Container>
      )}
      {it.body && (
        <Container className="py-12">
          <div className="prose-xf mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} />
        </Container>
      )}
      <RelatedProducts related={page.related} />
    </>
  )
}

/** A job opening: facts come from tags, the job description from the Markdown body. */
function JobLayout({ page }: { page: ResolvedPage }) {
  const { t, lang } = useSite()
  const it = page.item
  const html = useMemo(() => renderMarkdown(it.body), [it.body])
  const anchor = lang === 'vi' ? 'ung-tuyen' : 'apply'
  const listUrl = lang === 'vi' ? '/vi/tuyen-dung' : '/en/careers'
  return (
    <>
      <header className="relative overflow-hidden bg-gradient-to-b from-cobalt-50 via-surface to-white">
        <Container className="relative pb-12 pt-8 md:pb-16 md:pt-10">
          <Breadcrumbs items={page.breadcrumbs} inline />
          {it.subtitle && <Eyebrow>{it.subtitle}</Eyebrow>}
          <h1 className="max-w-3xl font-display text-[2rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink [text-wrap:balance] md:text-[2.6rem]">{it.title}</h1>
          {it.summary && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">{it.summary}</p>}
          {it.tags.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {it.tags.map((tag) => (
                <li key={tag} className="rounded-full bg-white px-3 py-1.5 text-sm text-ink-soft ring-1 ring-line">
                  {tag}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={`#${anchor}`} style="primary">
              <Send className="h-4 w-4" aria-hidden="true" /> {t('jobs.applyNow')}
            </ButtonLink>
            <ButtonLink href={listUrl} style="secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('jobs.all')}
            </ButtonLink>
          </div>
        </Container>
      </header>
      <Container className="grid grid-cols-1 gap-10 py-12 md:py-16 lg:grid-cols-[1fr_320px]">
        <div className="prose-xf min-w-0" dangerouslySetInnerHTML={{ __html: html }} />
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl bg-surface p-6 ring-1 ring-line">
            <p className="font-display font-bold text-ink">{t('jobs.facts')}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
              {it.subtitle && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-500" aria-hidden="true" /> {it.subtitle}
                </li>
              )}
              {it.tags.map((tag) => (
                <li key={tag} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-500" aria-hidden="true" /> {tag}
                </li>
              ))}
            </ul>
            <ButtonLink href={`#${anchor}`} style="primary" className="mt-6 w-full justify-center">
              {t('jobs.applyNow')}
            </ButtonLink>
          </div>
        </aside>
      </Container>
      <section id={anchor} className="scroll-mt-24 bg-surface py-16 md:py-20">
        <Container className="max-w-3xl">
          <SectionHeading title={`${t('jobs.applyFor')} ${it.title}`} subtitle={t('jobs.applyHint')} className="!mb-8" />
          <div className="rounded-3xl bg-white p-6 shadow-lift ring-1 ring-line sm:p-8">
            <LeadForm key={`${lang}-${it.id}`} formType="career" position={it.title} />
          </div>
        </Container>
      </section>
      {page.related.length > 0 && (
        <section className="py-16 md:py-20">
          <Container>
            <SectionHeading title={t('jobs.other')} className="!mb-8" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {page.related.map((c) => (
                <JobCard key={c.id} c={c} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  )
}

function RelatedProducts({ related }: { related: Card[] }) {
  const { t } = useSite()
  if (!related.length) return null
  return (
    <section className="bg-surface py-16">
      <Container>
        <SectionHeading title={t('common.relatedProducts')} className="!mb-8" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((c) => (
            <RelatedCard key={c.id} c={c} />
          ))}
        </div>
      </Container>
    </section>
  )
}
