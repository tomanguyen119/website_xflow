import { useId } from 'react'
import { cn } from '../lib/utils'

/**
 * xFlow AI wordmark (vector rendition of the brand board: italic heavy "xFlow", gradient "AI", wave under "Flow").
 * If the official logo files are uploaded in CMS settings (logo_light_url / logo_dark_url), those are used instead.
 */
export function Logo({ variant = 'dark', className, src }: { variant?: 'dark' | 'light'; className?: string; src?: string }) {
  const id = useId().replace(/:/g, '')
  if (src) return <img src={src} alt="xFlow AI" className={cn('h-8 w-auto', className)} />
  const text = variant === 'light' ? '#FFFFFF' : '#0B1F4D'
  return (
    <svg viewBox="0 0 236 60" role="img" aria-label="xFlow AI" className={cn('h-8 w-auto', className)}>
      <defs>
        <linearGradient id={`ai-${id}`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0" stopColor={variant === 'light' ? '#33CEFF' : '#1F56B8'} />
          <stop offset="0.55" stopColor="#00C2FF" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={`wave-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#00C2FF" stopOpacity="0" />
          <stop offset="0.35" stopColor="#00C2FF" />
          <stop offset="1" stopColor="#1F56B8" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <text x="0" y="40" fontFamily="'Montserrat Variable', Montserrat, Inter, sans-serif" fontWeight="800" fontStyle="italic" fontSize="42" letterSpacing="-1.5" fill={text}>
        xFlow
        <tspan dx="8" letterSpacing="-1" fill={`url(#ai-${id})`}>
          AI
        </tspan>
      </text>
      <path d="M40 50 C 70 40, 95 58, 140 44" fill="none" stroke={`url(#wave-${id})`} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
}

export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`m-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#00C2FF" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0B3D91" />
      <path d="M17 16h9l6 10 6-10h9L36.5 32 47 48h-9l-6-10-6 10h-9l10.5-16z" fill={`url(#m-${id})`} transform="skewX(-8) translate(4 0)" />
    </svg>
  )
}
