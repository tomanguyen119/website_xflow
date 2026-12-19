import { createContext, useContext, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronLeft, ChevronRight, ArrowRight, Mail, Phone, MapPin, Clock, Globe, Quote, Calendar } from 'lucide-react'
import type { Card, NavItem, ResolvedPage, Section, SectionButton } from '../lib/types'
import { useSite } from '../lib/site'
import { renderMarkdown } from '../lib/markdown'
import { cn, formatDate } from '../lib/utils'
import { Container, ButtonLink, SectionHeading, Reveal, Eyebrow, SmartLink } from '../components/ui'
import { Icon } from '../components/Icon'
import { ZaloIcon } from '../components/SocialIcons'
import { Visual } from '../visuals/Visuals'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { LeadForm } from '../forms/LeadForm'

const PageCtx = createContext<ResolvedPage | null>(null)
export const PageProvider = PageCtx.Provider
const usePage = () => useContext(PageCtx)

type Tone = 'white' | 'surface'
interface SP {
  s: Section
  tone: Tone
  /** first section of the page: an inner-page hero then carries the breadcrumb trail */
  first?: boolean
}

function Shell({ s, tone, children, className, id }: { s?: Section; tone: Tone; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id ?? s?.anchor} className={cn('scroll-mt-24 py-16 md:py-24', tone === 'surface' ? 'bg-surface' : 'bg-white', className)}>
      <Container>{children}</Container>
    </section>
  )
}

function Buttons({ buttons, onDark, className }: { buttons?: SectionButton[]; onDark?: boolean; className?: string }) {
  if (!buttons?.length) return null
  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      {buttons.map((b, i) => (
        <ButtonLink key={i} href={b.link} style={b.style ?? (i === 0 ? 'primary' : 'secondary')} onDark={onDark} arrow={i === 0 && b.style !== 'ghost'}>
          {b.label}
        </ButtonLink>
      ))}
    </div>
  )
}


/* ------------------------------ HERO ------------------------------ */
function Hero({ s, first }: SP) {
  const v = s.variant ?? 'page'
  const { t } = useSite()
  const page = usePage()
  const [params] = useSearchParams()
  const crumbs = first && v !== 'home' && v !== 'thanks' ? page?.breadcrumbs : undefined
  if (v === 'compact' || v === 'thanks') {
    const code = v === 'thanks' ? params.get('code') : null
    const validCode = code && /^XF\d{6}-[A-Z0-9]{5}$/.test(code) ? code : null
    // job applications land on the same thank-you page but need recruitment wording
    const career = v === 'thanks' && params.get('type') === 'career'
    const title = career ? t('thanks.careerTitle') : s.title
    const subtitle = career ? t('thanks.careerSubtitle') : s.subtitle
    return (
      <section className="relative overflow-hidden bg-surface">
        <div className="pointer-events-none absolute inset-0 bg-brand-gradient-soft" aria-hidden="true" />
        <Container className={cn('relative pb-14 md:pb-20', crumbs ? 'pt-8 md:pt-10' : 'pt-14 md:pt-20', v === 'thanks' && 'text-center')}>
          {crumbs && <Breadcrumbs items={crumbs} inline />}
          {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
          <h1 className={cn('max-w-3xl font-display text-3xl font-bold leading-tight tracking-tight text-ink md:text-5xl md:leading-[1.1] [text-wrap:balance]', v === 'thanks' && 'mx-auto')}>
            {title}
          </h1>
          {subtitle && <p className={cn('mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted', v === 'thanks' && 'mx-auto')}>{subtitle}</p>}
          {validCode && (
            <div className="mx-auto mt-8 inline-flex flex-col items-center rounded-2xl bg-white px-8 py-5 shadow-card ring-1 ring-line">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">{career ? t('thanks.careerCode') : t('thanks.code')}</span>
              <span className="mt-1 font-display text-2xl font-bold tracking-wider text-cobalt" data-testid="lead-code">{validCode}</span>
            </div>
          )}
          <Buttons buttons={s.buttons} className={cn('mt-8', v === 'thanks' && 'justify-center')} />
        </Container>
      </section>
    )
  }

  if (v !== 'home') return <PageHero s={s} crumbs={crumbs} />
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div className="pointer-events-none absolute inset-0 bg-hero-dark" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        aria-hidden="true"
      />
      <Container className="relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.05fr_1fr] lg:py-28">
        <div className="animate-fade-up">
          {s.eyebrow && <Eyebrow onDark>{s.eyebrow}</Eyebrow>}
          <h1 className="font-display text-[2.15rem] font-extrabold uppercase leading-[1.1] tracking-tight [text-wrap:balance] sm:text-5xl lg:text-[3.1rem] xl:text-[3.35rem]">
            <GradientTail text={s.title ?? ''} />
          </h1>
          {s.subtitle && <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 md:text-lg">{s.subtitle}</p>}
          <Buttons buttons={s.buttons} onDark className="mt-8" />
          {!!s.items?.length && (
            <ul className="mt-10 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
              {s.items.map((it, i) => (
                <li key={i} className="flex flex-col gap-2 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                  <Icon name={it.icon} className="h-5 w-5 text-cyan-300" />
                  <span className="text-xs font-semibold leading-snug text-slate-200">{it.title}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {s.visual && (
          <div className="relative animate-fade-up [animation-delay:150ms]">
            <Visual name={s.visual} />
          </div>
        )}
      </Container>
    </section>
  )
}

/** Inner-page hero, laid out like the ConBase website: light background, breadcrumb trail on top, navy headline,
 *  lead text, check-marked key points, actions; the illustration (if any) on the right. */
function PageHero({ s, crumbs }: { s: Section; crumbs?: { title: string; url: string }[] }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-cobalt-50 via-surface to-white">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-cyan/10 blur-3xl" aria-hidden="true" />
      <Container className={cn('relative pb-14 md:pb-20', crumbs ? 'pt-8 md:pt-10' : 'pt-14 md:pt-20')}>
        {crumbs && <Breadcrumbs items={crumbs} inline />}
        <div className={s.visual ? 'grid grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_1.1fr]' : 'max-w-3xl'}>
          <div className="animate-fade-up">
            {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
            <h1 className="font-display text-[2rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink [text-wrap:balance] sm:text-[2.6rem] lg:text-[2.75rem]">{s.title}</h1>
            {s.subtitle && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">{s.subtitle}</p>}
            {!!s.items?.length && (
              <ul className="mt-6 space-y-2.5">
                {s.items.map((it, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-soft">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-500" strokeWidth={2.5} aria-hidden="true" />
                    {it.title}
                  </li>
                ))}
              </ul>
            )}
            <Buttons buttons={s.buttons} className="mt-8" />
          </div>
          {s.visual && (
            <div
              className={cn(
                'relative animate-fade-up [animation-delay:150ms]',
                // The ecosystem diagram is drawn for a dark surface.
                s.visual === 'ecosystem' && 'rounded-3xl bg-navy bg-hero-dark p-5 shadow-card md:p-7',
              )}
            >
              <Visual name={s.visual} />
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}

/** Highlights the last two words of the home headline with the brand gradient. */
function GradientTail({ text }: { text: string }) {
  const words = text.split(' ')
  if (words.length < 4) return <>{text}</>
  const tail = words.splice(-2).join(' ')
  return (
    <>
      {words.join(' ')}{' '}
      <span className="bg-gradient-to-r from-cyan-300 via-cyan to-violet-400 bg-clip-text text-transparent">{tail}</span>
    </>
  )
}

/* ------------------------------ FEATURES ------------------------------ */
function Features({ s, tone }: SP) {
  const v = s.variant ?? 'cards'
  const items = s.items ?? []
  const cols = items.length === 4 || items.length === 8 ? 'lg:grid-cols-4' : items.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
  const withImages = items.some((it) => it.image)
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      {v === 'numbered' ? (
        <ol className={cn('grid grid-cols-1 gap-5 sm:grid-cols-2', cols)}>
          {items.map((it, i) => (
            <Reveal as="li" key={i} delay={i * 60} className="relative rounded-2xl bg-white p-6 shadow-card ring-1 ring-line">
              <span className="font-display text-4xl font-extrabold text-transparent [-webkit-text-stroke:1.5px_#B3C9F1]">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-3 font-display text-lg font-bold text-ink">{it.title}</h3>
              {it.description && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{it.description}</p>}
            </Reveal>
          ))}
        </ol>
      ) : v === 'compact' ? (
        <div className={cn('grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2', cols)}>
          {items.map((it, i) => (
            <Reveal key={i} delay={i * 50} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-gradient-soft text-cobalt-500 ring-1 ring-cobalt/10">
                <Icon name={it.icon} className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-semibold text-ink">{it.title}</h3>
                {it.description && <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{it.description}</p>}
              </div>
            </Reveal>
          ))}
        </div>
      ) : (
        <div className={cn('grid grid-cols-1 gap-5 sm:grid-cols-2', cols)}>
          {items.map((it, i) => {
            const inner = (
              <>
                {it.image ? (
                  <img
                    src={it.image}
                    alt={it.title ?? ''}
                    loading="lazy"
                    decoding="async"
                    width={800}
                    height={600}
                    className="-mx-6 -mt-6 mb-5 aspect-[4/3] w-[calc(100%+3rem)] max-w-none rounded-t-2xl bg-white object-contain"
                  />
                ) : withImages ? (
                  // keep cards aligned when only some items have a photo
                  <div className="-mx-6 -mt-6 mb-5 flex aspect-[4/3] w-[calc(100%+3rem)] items-center justify-center rounded-t-2xl bg-brand-gradient-soft" aria-hidden="true">
                    <Icon name={it.icon} className="h-20 w-20 text-cobalt-300" />
                  </div>
                ) : null}
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt-500 ring-1 ring-cobalt-100">
                  <Icon name={it.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold leading-snug text-ink">{it.title}</h3>
                {it.subtitle && <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-cobalt-500">{it.subtitle}</p>}
                {it.description && <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-muted">{it.description}</p>}
                {it.link && (
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-cobalt group-hover:text-cyan-700">
                    <ReadMore />
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                )}
              </>
            )
            const cls = 'group flex h-full flex-col rounded-2xl bg-white p-6 shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift'
            return (
              <Reveal key={i} delay={i * 60}>
                {it.link ? (
                  <SmartLink href={it.link} className={cls}>
                    {inner}
                  </SmartLink>
                ) : (
                  <div className={cls}>{inner}</div>
                )}
              </Reveal>
            )
          })}
        </div>
      )}
      <Buttons buttons={s.buttons} className="mt-10" />
    </Shell>
  )
}

function ReadMore() {
  const { t } = useSite()
  return <>{t('common.learnMore')}</>
}

/* ------------------------------ CHECKLIST ------------------------------ */
function Checklist({ s, tone }: SP) {
  const items = s.items ?? []
  const two = !s.visual && items.length > 3
  return (
    <Shell s={s} tone={tone}>
      <div className={cn('grid grid-cols-1 items-center gap-12', s.visual && 'lg:grid-cols-2')}>
        <div>
          <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="mb-8 md:mb-10" />
          <ul className={cn('grid grid-cols-1 gap-3', two && 'sm:grid-cols-2')}>
            {items.map((it, i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-white px-4 py-3.5 shadow-card ring-1 ring-line">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white">
                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="text-sm leading-relaxed text-ink-soft">
                  {it.title && <strong className="font-semibold text-ink">{it.title}</strong>}
                  {it.description && <span className="block text-ink-muted">{it.description}</span>}
                </span>
              </li>
            ))}
          </ul>
          <Buttons buttons={s.buttons} className="mt-8" />
        </div>
        {s.visual && (
          <Reveal>
            <Visual name={s.visual} />
          </Reveal>
        )}
      </div>
    </Shell>
  )
}

/* ------------------------------ STEPS ------------------------------ */
function Steps({ s, tone }: SP) {
  const { lang } = useSite()
  const items = s.items ?? []
  // variant "timeline": each item's subtitle is a year/period shown in place of the step number
  const timeline = s.variant === 'timeline'
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      <ol className={cn('relative grid gap-4 sm:grid-cols-2', items.length >= 7 ? 'lg:grid-cols-4 xl:grid-cols-7' : items.length === 6 ? 'lg:grid-cols-3' : items.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
        {items.map((it, i) => (
          <Reveal as="li" key={i} delay={i * 60} className="relative flex flex-col rounded-2xl bg-white p-5 shadow-card ring-1 ring-line">
            <div className="flex items-center gap-3">
              {timeline && it.subtitle ? (
                <span className="rounded-full bg-brand-gradient px-3.5 py-1.5 font-display text-sm font-bold text-white">{it.subtitle}</span>
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy font-display text-sm font-bold text-white">{i + 1}</span>
              )}
              {it.icon && <Icon name={it.icon} className="h-5 w-5 text-cobalt-400" />}
            </div>
            {!timeline && <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-cobalt-500">{lang === 'vi' ? 'Bước' : 'Step'} {i + 1}</p>}
            <h3 className={cn('font-display text-base font-bold leading-snug text-ink', timeline ? 'mt-4' : 'mt-1')}>{it.title}</h3>
            {it.subtitle && !timeline && <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-cobalt-500">{it.subtitle}</p>}
            {it.description && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{it.description}</p>}
          </Reveal>
        ))}
      </ol>
      <Buttons buttons={s.buttons} className="mt-10" />
    </Shell>
  )
}

/* ------------------------------ GROUPS (A–G) ------------------------------ */
function Groups({ s, tone }: SP) {
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {(s.items ?? []).map((it, i) => (
          <Reveal key={i} delay={(i % 3) * 60} className="group relative flex flex-col overflow-hidden rounded-2xl bg-white p-6 shadow-card ring-1 ring-line transition hover:shadow-lift">
            <span className="pointer-events-none absolute -right-2 -top-6 font-display text-[7rem] font-extrabold leading-none text-cobalt-50 transition group-hover:text-cyan-50" aria-hidden="true">
              {it.subtitle}
            </span>
            <div className="relative flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient text-white">
                <Icon name={it.icon} className="h-5 w-5" />
              </span>
              <div>
                {it.subtitle && <p className="text-xs font-bold text-cobalt-500">{it.subtitle}.</p>}
                <h3 className="font-display text-lg font-bold text-ink">{it.title}</h3>
              </div>
            </div>
            {it.description && <p className="relative mt-3 text-sm text-ink-muted">{it.description}</p>}
            {!!it.tags?.length && (
              <ul className="relative mt-5 flex flex-wrap gap-1.5">
                {it.tags.map((tag) => (
                  <li key={tag} className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-soft ring-1 ring-line">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
        ))}
      </div>
    </Shell>
  )
}

/* ------------------------------ SPLIT ------------------------------ */
function Split({ s, tone }: SP) {
  const left = s.variant === 'left'
  return (
    <Shell s={s} tone={tone}>
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className={cn(left && 'lg:order-2')}>
          {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
          {s.title && <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-ink md:text-4xl [text-wrap:balance]">{s.title}</h2>}
          {s.subtitle && <p className="mt-4 text-lg text-ink-muted">{s.subtitle}</p>}
          {s.body && <div className="prose-xf mt-5" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />}
          {!!s.items?.length && (
            <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
              {s.items.map((it, i) => (
                <li key={i} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-sm font-medium text-ink-soft ring-1 ring-line">
                  <Icon name={it.icon} className="h-4 w-4 shrink-0 text-cobalt-500" />
                  {it.title}
                </li>
              ))}
            </ul>
          )}
          <Buttons buttons={s.buttons} className="mt-8" />
        </div>
        <Reveal className={cn(left && 'lg:order-1')}>
          {s.image ? (
            <img src={s.image} alt={s.title ?? ''} loading="lazy" decoding="async" className="mx-auto w-full max-w-xl rounded-3xl object-cover shadow-lift ring-1 ring-line" />
          ) : s.visual ? (
            <Visual name={s.visual} />
          ) : null}
        </Reveal>
      </div>
    </Shell>
  )
}

/* ------------------------------ RICHTEXT ------------------------------ */
function RichText({ s, tone }: SP) {
  return (
    <Shell s={s} tone={tone}>
      <div className="mx-auto max-w-3xl">
        {s.title && <h2 className="mb-6 font-display text-3xl font-bold text-ink">{s.title}</h2>}
        <div className="prose-xf" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />
      </div>
    </Shell>
  )
}

/* ------------------------------ CTA ------------------------------ */
function Cta({ s }: SP) {
  const dark = s.variant === 'dark'
  return (
    <section id={s.anchor} className={cn('relative overflow-hidden text-white', dark ? 'bg-navy' : 'bg-brand-gradient')}>
      <div className={cn('pointer-events-none absolute inset-0', dark ? 'bg-hero-dark' : 'bg-[radial-gradient(700px_320px_at_90%_0%,rgba(255,255,255,0.18),transparent_60%)]')} aria-hidden="true" />
      <Container className="relative grid items-center gap-8 py-14 md:py-20 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
        <div>
          {s.eyebrow && <Eyebrow onDark>{s.eyebrow}</Eyebrow>}
          <h2 className="font-display text-[1.75rem] font-bold leading-tight tracking-[-0.02em] [text-wrap:balance] md:text-[2.25rem]">{s.title}</h2>
          {s.subtitle && <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 md:text-lg">{s.subtitle}</p>}
        </div>
        {!!s.buttons?.length && (
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            {s.buttons.map((b, i) => (
              <ButtonLink
                key={i}
                href={b.link}
                style={i === 0 ? 'secondary' : 'onDark'}
                className={cn('w-full justify-center', i === 0 && '!bg-white !text-cobalt-700 !ring-0 hover:!bg-cobalt-50')}
                arrow={i === 0}
              >
                {b.label}
              </ButtonLink>
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}

/* ------------------------------ FAQ ------------------------------ */
function Faq({ s, tone }: SP) {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <Shell s={s} tone={tone}>
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
        <div className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
          {(s.items ?? []).map((it, i) => {
            const isOpen = open === i
            return (
              <div key={i}>
                <h3>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink hover:text-cobalt"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    {it.title}
                    <ChevronDown className={cn('h-5 w-5 shrink-0 text-ink-faint transition', isOpen && 'rotate-180 text-cobalt')} aria-hidden="true" />
                  </button>
                </h3>
                <div id={`faq-${i}`} hidden={!isOpen} className="px-5 pb-5 text-sm leading-relaxed text-ink-muted">
                  {it.description}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Shell>
  )
}

/* ------------------------------ STATEMENT ------------------------------ */
function Statement({ s }: SP) {
  return (
    <section id={s.anchor} className="relative overflow-hidden bg-navy py-16 text-white md:py-24">
      <div className="pointer-events-none absolute inset-0 bg-hero-dark" aria-hidden="true" />
      <Container className="relative">
        <div className="mx-auto max-w-4xl text-center">
          <Quote className="mx-auto h-10 w-10 text-cyan-300" aria-hidden="true" />
          {s.eyebrow && <Eyebrow onDark className="mt-4 justify-center">{s.eyebrow}</Eyebrow>}
          <p className="mt-2 font-display text-2xl font-bold leading-snug md:text-4xl md:leading-tight [text-wrap:balance]">{s.title}</p>
          {s.body && <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 md:text-lg">{s.body}</p>}
          <Buttons buttons={s.buttons} onDark className="mt-8 justify-center" />
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------ FORM ------------------------------ */
function FormSection({ s, tone }: SP) {
  const { t, setting, lang } = useSite()
  const email = setting('sales_email') || setting('contact_email')
  const phone = setting('hotline') || setting('contact_phone')
  const isContact = s.formType === 'contact'
  return (
    <Shell s={s} tone={tone === 'white' ? 'surface' : 'white'}>
      <div className={cn('grid grid-cols-1 gap-10', !isContact && 'lg:grid-cols-[0.85fr_1.15fr]')}>
        {!isContact && (
          <div>
            <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="mb-6" />
            {s.body && <div className="prose-xf" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />}
            {!!s.items?.length && (
              <ul className="mt-6 space-y-3">
                {s.items.map((it, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-ink-soft">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white">
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-semibold text-ink">{it.title}</strong>
                      {it.description && <span className="block text-ink-muted">{it.description}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {(email || phone) && (
              <div className="mt-8 rounded-2xl bg-white p-5 ring-1 ring-line">
                <p className="text-sm font-semibold text-ink">{t('contact.quick')}</p>
                <div className="mt-3 space-y-2 text-sm">
                  {phone && (
                    <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="flex items-center gap-2 text-ink-soft hover:text-cobalt">
                      <Phone className="h-4 w-4 text-cobalt-500" aria-hidden="true" /> {phone}
                    </a>
                  )}
                  {email && (
                    <a href={`mailto:${email}`} className="flex items-center gap-2 text-ink-soft hover:text-cobalt">
                      <Mail className="h-4 w-4 text-cobalt-500" aria-hidden="true" /> {email}
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        <div className={cn('rounded-3xl bg-white p-6 shadow-lift ring-1 ring-line sm:p-8', isContact && 'mx-auto w-full max-w-3xl')}>
          {isContact && (s.title || s.subtitle) && (
            <div className="mb-6">
              {s.title && <h2 className="font-display text-2xl font-bold text-ink">{s.title}</h2>}
              {s.subtitle && <p className="mt-1 text-sm text-ink-muted">{s.subtitle}</p>}
            </div>
          )}
          <LeadForm key={`${lang}-${s.formType}`} formType={s.formType} />
        </div>
      </div>
    </Shell>
  )
}

/* ------------------------------ GRIDS FROM BOOTSTRAP ------------------------------ */
function ProductCard({ p, detailed }: { p: NavItem; detailed?: boolean }) {
  const { t } = useSite()
  return (
    <Link to={p.url} className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white p-6 shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift">
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: p.color ?? '#06B6D4' }} aria-hidden="true" />
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: p.color ?? '#0B1F4B' }}>
          <Icon name={p.icon} className="h-6 w-6" />
        </span>
        <div>
          <h3 className="font-display text-xl font-bold text-ink">{p.title}</h3>
          {p.subtitle && <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{p.subtitle}</p>}
        </div>
      </div>
      {p.summary && <p className="mt-4 text-sm leading-relaxed text-ink-muted">{p.summary}</p>}
      {detailed && p.tags.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {p.tags.map((f) => (
            <li key={f} className="flex items-center gap-2 text-xs text-ink-soft">
              <Check className="h-3.5 w-3.5 shrink-0" style={{ color: p.color }} strokeWidth={2.5} aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>
      )}
      <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-cobalt group-hover:text-cyan-700">
        {t('common.explore')} {p.title}
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  )
}

function ProductGrid({ s, tone }: SP) {
  const { site } = useSite()
  const products = site?.products ?? []
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      <div className={cn('grid grid-cols-1 gap-5 sm:grid-cols-2', s.variant !== 'detailed' && 'lg:grid-cols-4')}>
        {products.map((p, i) => (
          <Reveal key={p.id} delay={i * 60}>
            <ProductCard p={p} detailed={s.variant === 'detailed'} />
          </Reveal>
        ))}
      </div>
      <Buttons buttons={s.buttons} className="mt-10" />
    </Shell>
  )
}

function SimpleCard({ item, compact }: { item: { title: string; summary?: string; icon?: string; url: string; color?: string }; compact?: boolean }) {
  return (
    <Link to={item.url} className="group flex h-full flex-col rounded-2xl bg-white p-4 sm:p-5 shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient-soft text-cobalt-500 ring-1 ring-cobalt/10 transition group-hover:bg-brand-gradient group-hover:text-white">
        <Icon name={item.icon} className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display text-base font-bold text-ink">{item.title}</h3>
      {!compact && item.summary && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-muted sm:line-clamp-3 sm:text-sm">{item.summary}</p>}
      <ArrowRight className="mt-auto h-4 w-4 translate-y-3 text-cobalt opacity-60 transition group-hover:translate-x-1 group-hover:opacity-100" aria-hidden="true" />
    </Link>
  )
}

function IndustryGrid({ s, tone }: SP) {
  const { site } = useSite()
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
        {(site?.industries ?? []).map((it, i) => (
          <Reveal key={it.id} delay={(i % 5) * 50}>
            <SimpleCard item={it} />
          </Reveal>
        ))}
      </div>
      <Buttons buttons={s.buttons} className="mt-10" />
    </Shell>
  )
}

function SolutionGrid({ s, tone }: SP) {
  const { site } = useSite()
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {(site?.solutions ?? []).map((it, i) => (
          <Reveal key={it.id} delay={i * 60}>
            <Link to={it.url} className="group flex h-full gap-5 rounded-2xl bg-white p-6 shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: it.color ?? '#0B1F4B' }}>
                <Icon name={it.icon} className="h-7 w-7" />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold text-ink">{it.title}</h3>
                {it.subtitle && <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-cobalt-500">{it.subtitle}</p>}
                {it.summary && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{it.summary}</p>}
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cobalt">
                  <ReadMore />
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </Shell>
  )
}

/* ------------------------------ POSTS & PROJECTS ------------------------------ */
export function PostCard({ c }: { c: Card }) {
  const { lang } = useSite()
  return (
    <Link to={c.url} className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[16/9] overflow-hidden bg-navy">
        {c.coverImage ? (
          <img src={c.coverImage} alt="" width={1200} height={630} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-hero-dark">
            <Icon name={c.icon ?? 'sparkles'} className="h-12 w-12 text-cyan-300/80" />
          </div>
        )}
        {(c.category?.name ?? (c.type === 'project' ? c.subtitle : undefined)) && (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-cobalt-600 backdrop-blur">
            {c.category?.name ?? c.subtitle}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {c.publishedAt && (
          <p className="flex items-center gap-1.5 text-xs text-ink-faint">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <time dateTime={c.publishedAt}>{formatDate(c.publishedAt, lang)}</time>
          </p>
        )}
        <h3 className="mt-2 line-clamp-2 font-display text-lg font-bold leading-snug text-ink group-hover:text-cobalt">{c.title}</h3>
        {c.summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted">{c.summary}</p>}
      </div>
    </Link>
  )
}

function PostList({ s, tone }: SP) {
  const page = usePage()
  const { t, site } = useSite()
  const [params] = useSearchParams()
  const kind = s.source === 'news' ? 'news' : 'knowledge'
  const data = page?.collections[`posts:${kind}`]
  const paged = s.variant === 'paged'
  const activeCat = params.get('category') ?? ''
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  const base = page?.path ?? ''
  const href = (p: number, cat = activeCat) => {
    const q = new URLSearchParams()
    if (cat) q.set('category', cat)
    if (p > 1) q.set('page', String(p))
    const qs = q.toString()
    return qs ? `${base}?${qs}` : base
  }
  if (!paged && !data?.items.length) return null
  return (
    <Shell s={s} tone={tone}>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="md:mb-14" />
        {!paged && <Buttons buttons={s.buttons} className="mb-8 md:mb-14" />}
      </div>
      {paged && kind === 'knowledge' && (site?.categories.length ?? 0) > 0 && (
        <nav aria-label="Categories" className="-mt-4 mb-8 flex flex-wrap gap-2">
          {[{ slug: '', name: t('common.all') }, ...(site?.categories ?? [])].map((c) => (
            <Link
              key={c.slug}
              to={href(1, c.slug)}
              aria-current={activeCat === c.slug ? 'page' : undefined}
              className={cn('rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 ring-inset transition', activeCat === c.slug ? 'bg-cobalt text-white ring-cobalt' : 'bg-white text-ink-soft ring-line hover:ring-cobalt/40')}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}
      {data?.items.length ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((c, i) => (
            <Reveal key={c.id} delay={(i % 3) * 60}>
              <PostCard c={c} />
            </Reveal>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-white p-10 text-center text-ink-muted ring-1 ring-line">{t('common.noPosts')}</p>
      )}
      {paged && pages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-2" aria-label={t('common.page')}>
          {data!.page > 1 && (
            <Link to={href(data!.page - 1)} className="flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-medium text-ink-soft ring-1 ring-line hover:ring-cobalt/40">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              {t('common.prev')}
            </Link>
          )}
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              to={href(p)}
              aria-current={p === data!.page ? 'page' : undefined}
              className={cn('flex h-10 w-10 items-center justify-center rounded-xl text-sm font-semibold ring-1', p === data!.page ? 'bg-cobalt text-white ring-cobalt' : 'text-ink-soft ring-line hover:ring-cobalt/40')}
            >
              {p}
            </Link>
          ))}
          {data!.page < pages && (
            <Link to={href(data!.page + 1)} className="flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-medium text-ink-soft ring-1 ring-line hover:ring-cobalt/40">
              {t('common.next')}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </nav>
      )}
    </Shell>
  )
}

function ProjectGrid({ s, tone }: SP) {
  const page = usePage()
  const { t } = useSite()
  const items = page?.collections['projects']?.items ?? []
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      {items.length ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <PostCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-cobalt-200 bg-white p-10 text-center">
          <Icon name="folder-kanban" className="mx-auto h-10 w-10 text-cobalt-300" />
          <p className="mx-auto mt-4 max-w-xl text-ink-muted">{t('common.noProjects')}</p>
        </div>
      )}
    </Shell>
  )
}

/* ------------------------------ JOB LIST ------------------------------ */
export function JobCard({ c }: { c: Card }) {
  const { t } = useSite()
  return (
    <Link
      to={c.url}
      className="group flex h-full flex-col rounded-2xl bg-white p-6 shadow-card ring-1 ring-line transition hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white">
          <Icon name={c.icon ?? 'briefcase'} className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          {c.subtitle && <p className="text-xs font-semibold uppercase tracking-wider text-cobalt-500">{c.subtitle}</p>}
          <h3 className="mt-1 font-display text-lg font-bold leading-snug text-ink group-hover:text-cobalt">{c.title}</h3>
        </div>
      </div>
      {c.summary && <p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">{c.summary}</p>}
      {c.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {c.tags.slice(0, 4).map((tag) => (
            <li key={tag} className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-soft ring-1 ring-line">
              {tag}
            </li>
          ))}
        </ul>
      )}
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-cobalt group-hover:text-cyan-700">
        {t('jobs.view')}
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  )
}

function JobList({ s, tone }: SP) {
  const page = usePage()
  const { t } = useSite()
  const items = page?.collections['jobs']?.items ?? []
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      {items.length ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <JobCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-cobalt-200 bg-white p-10 text-center text-ink-muted">{t('jobs.none')}</p>
      )}
      <Buttons buttons={s.buttons} className="mt-10 justify-center" />
    </Shell>
  )
}

/* ------------------------------ SHOWCASE ------------------------------ */
function Showcase({ s, tone }: SP) {
  return (
    <Shell s={s} tone={tone} className="overflow-hidden">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="!mb-0" />
        <Reveal className="relative">
          <div className="pointer-events-none absolute -inset-10 -z-0 rounded-[3rem] bg-brand-gradient-soft blur-2xl" aria-hidden="true" />
          <div className="relative">
            <Visual name={s.visual} />
          </div>
        </Reveal>
      </div>
    </Shell>
  )
}

/* ------------------------------ CONTACT INFO ------------------------------ */
function ContactInfo({ s, tone }: SP) {
  const { t, setting, lang } = useSite()
  const rows = [
    { I: Mail, label: t('contact.email'), value: setting('contact_email'), href: (v: string) => `mailto:${v}` },
    { I: Phone, label: t('contact.hotline'), value: setting('hotline'), href: (v: string) => `tel:${v.replace(/[^+\d]/g, '')}` },
    { I: Phone, label: t('contact.phone'), value: setting('contact_phone'), href: (v: string) => `tel:${v.replace(/[^+\d]/g, '')}` },
    { I: ZaloIcon, label: t('contact.zalo'), value: setting('zalo_phone'), href: (v: string) => `https://zalo.me/${v.replace(/\D/g, '')}` },
    { I: MapPin, label: t('contact.address'), value: setting(`address_${lang}`) },
    { I: Clock, label: t('contact.hours'), value: setting(`business_hours_${lang}`) },
    { I: Globe, label: t('contact.website'), value: setting('website_url'), href: (v: string) => v },
  ].filter((r) => r.value)
  const map = setting('map_embed_url')
  const safeMap = /^https:\/\/(www\.)?google\.com\/maps\/embed/.test(map) ? map : ''
  if (!rows.length && !safeMap) return null
  return (
    <Shell s={s} tone={tone} className="!pb-0">
      {s.title && <h2 className="mb-8 font-display text-2xl font-bold text-ink md:text-3xl">{s.title}</h2>}
      <div className={cn('grid grid-cols-1 gap-6', safeMap && 'lg:grid-cols-2')}>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {rows.map(({ I, label, value, href }, i) => (
            <li key={i} className="flex items-start gap-3 rounded-2xl bg-white p-5 shadow-card ring-1 ring-line">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient-soft text-cobalt-500">
                <I className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
                {href ? (
                  <a href={href(value)} className="mt-0.5 block break-words font-semibold text-ink hover:text-cobalt" {...(href(value).startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    {value}
                  </a>
                ) : (
                  <p className="mt-0.5 font-semibold text-ink">{value}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
        {safeMap && <iframe src={safeMap} title={t('contact.address')} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-80 w-full rounded-2xl ring-1 ring-line" />}
      </div>
    </Shell>
  )
}

/* ------------------------------ STATS ------------------------------ */
/** Key figures: item.title = value (e.g. "5.000+"), item.description = label. */
function Stats({ s }: SP) {
  const items = s.items ?? []
  return (
    <section className="relative overflow-hidden bg-hero-dark py-14 text-white md:py-16">
      <div className="pointer-events-none absolute inset-0 bg-brand-gradient opacity-20" aria-hidden="true" />
      <Container className="relative">
        {(s.eyebrow || s.title) && (
          <div className="mb-10 text-center">
            {s.eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">{s.eyebrow}</p>}
            {s.title && <h2 className="mt-2 font-display text-2xl font-bold md:text-3xl">{s.title}</h2>}
          </div>
        )}
        <dl className={cn('grid grid-cols-1 gap-8 text-center sm:grid-cols-2', items.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
          {items.map((it, i) => (
            <Reveal key={i} delay={i * 80} className="flex flex-col items-center">
              <dt className="order-2 mt-2 max-w-[16rem] text-sm text-white/75">{it.description}</dt>
              <dd className="order-1 bg-gradient-to-r from-white via-cyan-200 to-violet-200 bg-clip-text font-display text-4xl font-extrabold text-transparent md:text-5xl">{it.title}</dd>
            </Reveal>
          ))}
        </dl>
        {s.subtitle && <p className="mx-auto mt-8 max-w-2xl text-center text-xs text-white/55">{s.subtitle}</p>}
      </Container>
    </section>
  )
}

/* ------------------------------ LOGOS ------------------------------ */
function Logos({ s, tone }: SP) {
  const items = (s.items ?? []).filter((it) => it.image)
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} center />
      <ul className="flex flex-wrap justify-center gap-3">
        {items.map((it, i) => {
          const img = <img src={it.image} alt={it.title ?? ''} loading="lazy" decoding="async" width={360} height={180} className="h-full w-full object-contain" />
          return (
            <Reveal as="li" key={i} delay={(i % 6) * 40} className="flex aspect-[2/1] w-[calc(50%-0.375rem)] items-center justify-center rounded-xl bg-white p-3 ring-1 ring-line transition hover:shadow-card sm:w-[calc(33.333%-0.5rem)] md:w-[calc(25%-0.5625rem)] lg:w-[calc(16.666%-0.625rem)]">
              {it.link ? (
                <SmartLink href={it.link} className="block h-full w-full" aria-label={it.title}>
                  {img}
                </SmartLink>
              ) : (
                img
              )}
            </Reveal>
          )
        })}
      </ul>
      <Buttons buttons={s.buttons} className="mt-10 justify-center" />
    </Shell>
  )
}

/* ------------------------------ TESTIMONIALS ------------------------------ */
/** item.description = quote, item.title = person, item.subtitle = role & company, item.link = case study. */
function Testimonials({ s, tone }: SP) {
  const { t } = useSite()
  const items = s.items ?? []
  return (
    <Shell s={s} tone={tone}>
      <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} />
      <div className={cn('grid grid-cols-1 gap-6', items.length >= 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2')}>
        {items.map((it, i) => (
          <Reveal key={i} delay={i * 80} className="flex h-full flex-col rounded-2xl bg-white p-7 shadow-card ring-1 ring-line">
            <Quote className="h-8 w-8 text-cyan-400" aria-hidden="true" />
            <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink-soft">{it.description}</blockquote>
            <figcaption className="mt-6 flex items-center gap-3 border-t border-line pt-5">
              {it.image ? (
                <img src={it.image} alt="" loading="lazy" className="h-11 w-11 rounded-full object-cover ring-1 ring-line" />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-gradient font-display text-sm font-bold text-white" aria-hidden="true">
                  {(it.title ?? '?').trim().split(/\s+/).slice(-1)[0]?.[0]}
                </span>
              )}
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{it.title}</span>
                {it.subtitle && <span className="block text-sm text-ink-muted">{it.subtitle}</span>}
              </span>
            </figcaption>
            {it.link && (
              <SmartLink href={it.link} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-cobalt hover:text-cyan-700">
                {t('common.readCaseStudy')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </SmartLink>
            )}
          </Reveal>
        ))}
      </div>
      <Buttons buttons={s.buttons} className="mt-10 justify-center" />
    </Shell>
  )
}

/* ------------------------------ VIDEO ------------------------------ */
function VideoSection({ s, tone }: SP) {
  if (!s.video) return null
  return (
    <Shell s={s} tone={tone}>
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <div>
          <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="!mb-0" />
          <Buttons buttons={s.buttons} className="mt-8" />
        </div>
        <Reveal className="overflow-hidden rounded-3xl bg-navy shadow-lift ring-1 ring-line">
          <video src={s.video} poster={s.image} controls playsInline preload="none" className="aspect-video w-full" aria-label={s.title} />
        </Reveal>
      </div>
    </Shell>
  )
}

/* ------------------------------ RENDERER ------------------------------ */
const renderers: Record<string, (p: SP) => JSX.Element | null> = {
  hero: Hero,
  features: Features,
  checklist: Checklist,
  steps: Steps,
  groups: Groups,
  split: Split,
  richtext: RichText,
  cta: Cta,
  faq: Faq,
  statement: Statement,
  form: FormSection,
  'product-grid': ProductGrid,
  'industry-grid': IndustryGrid,
  'solution-grid': SolutionGrid,
  'post-list': PostList,
  'project-grid': ProjectGrid,
  'job-list': JobList,
  showcase: Showcase,
  'contact-info': ContactInfo,
  stats: Stats,
  logos: Logos,
  testimonials: Testimonials,
  video: VideoSection,
}
const selfBackground = new Set(['hero', 'cta', 'statement', 'stats'])

export function Sections({ sections }: { sections: Section[] }) {
  let n = 0
  return (
    <>
      {sections.map((s, i) => {
        const R = renderers[s.type]
        if (!R) return null
        let tone: Tone = 'white'
        if (!selfBackground.has(s.type)) {
          tone = n % 2 === 0 ? 'white' : 'surface'
          n++
        } else n = 0
        return <R key={i} s={s} tone={tone} first={i === 0} />
      })}
    </>
  )
}

