import { Link } from 'react-router-dom'
import { useEffect, useRef, useState, type ReactNode, type AnchorHTMLAttributes } from 'react'
import { ArrowRight } from 'lucide-react'
import { cn, isExternal, isStaticFile } from '../lib/utils'

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-site px-5 sm:px-6 lg:px-8', className)}>{children}</div>
}

/** Internal links use the router; hash, mailto, tel and external links use plain anchors. */
export function SmartLink({ href, children, className, ...rest }: { href?: string; children: ReactNode; className?: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  if (!href) return <span className={className}>{children}</span>
  if (href.startsWith('#')) {
    return (
      <a
        href={href}
        className={className}
        onClick={(e) => {
          const el = document.getElementById(decodeURIComponent(href.slice(1)))
          if (el) {
            e.preventDefault()
            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
            history.replaceState(null, '', href)
          }
        }}
        {...rest}
      >
        {children}
      </a>
    )
  }
  // Static files (PDF profile, videos…) must bypass the SPA router.
  if (isStaticFile(href))
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    )
  if (isExternal(href) || href.startsWith('mailto:') || href.startsWith('tel:'))
    return (
      <a href={href} className={className} {...(isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>
        {children}
      </a>
    )
  return (
    <Link to={href} className={className} {...rest}>
      {children}
    </Link>
  )
}

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan disabled:opacity-60 disabled:cursor-not-allowed'

export const btnStyles: Record<string, string> = {
  primary: 'bg-brand-gradient text-white shadow-glow hover:brightness-110 hover:-translate-y-0.5',
  secondary: 'bg-white text-cobalt ring-1 ring-inset ring-cobalt/20 hover:ring-cobalt/40 hover:bg-cobalt-50',
  ghost: 'text-cobalt hover:text-cobalt-700 px-1',
  dark: 'bg-navy text-white hover:bg-navy-700',
  onDark: 'bg-white/10 text-white ring-1 ring-inset ring-white/25 hover:bg-white/20',
}

export function ButtonLink({ href, style = 'primary', children, className, arrow, onDark }: { href?: string; style?: string; children: ReactNode; className?: string; arrow?: boolean; onDark?: boolean }) {
  const s = onDark && style === 'secondary' ? 'onDark' : onDark && style === 'ghost' ? 'onDarkGhost' : style
  const cls = s === 'onDarkGhost' ? 'text-cyan-300 hover:text-white px-1' : btnStyles[s] ?? btnStyles.primary
  return (
    <SmartLink href={href} className={cn(btnBase, cls, className)}>
      {children}
      {(arrow || style === 'ghost') && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
    </SmartLink>
  )
}

export function Button({ children, className, variant = 'primary', ...rest }: { variant?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={cn(btnBase, btnStyles[variant] ?? btnStyles.primary, className)} {...rest}>
      {children}
    </button>
  )
}

export function Eyebrow({ children, onDark, className }: { children: ReactNode; onDark?: boolean; className?: string }) {
  return (
    <p className={cn('mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]', onDark ? 'text-cyan-300' : 'text-cobalt-500', className)}>
      <span className="h-px w-6 bg-gradient-to-r from-cyan to-violet" aria-hidden="true" />
      {children}
    </p>
  )
}

export function SectionHeading({ eyebrow, title, subtitle, center, onDark, className }: { eyebrow?: string; title?: string; subtitle?: string; center?: boolean; onDark?: boolean; className?: string }) {
  if (!eyebrow && !title && !subtitle) return null
  return (
    <div className={cn('mb-10 max-w-3xl md:mb-14', center && 'mx-auto text-center', className)}>
      {eyebrow && <Eyebrow onDark={onDark}>{eyebrow}</Eyebrow>}
      {title && <h2 className={cn('font-display text-[1.9rem] font-bold leading-tight tracking-[-0.02em] md:text-[2.5rem] md:leading-[1.15] [text-wrap:balance]', onDark ? 'text-white' : 'text-ink')}>{title}</h2>}
      {subtitle && <p className={cn('mt-4 text-lg leading-relaxed', onDark ? 'text-slate-300' : 'text-ink-muted')}>{subtitle}</p>}
    </div>
  )
}

/** Fade-up on first scroll into view; respects prefers-reduced-motion. */
export function Reveal({ children, className, delay = 0, as: Tag = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: any }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag ref={ref} className={cn(className, shown ? 'animate-fade-up' : 'opacity-0')} style={delay && shown ? { animationDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent', className)} aria-hidden="true" />
}
