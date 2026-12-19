import { useId } from 'react'
import { cn } from '../lib/utils'

/**
 * xFlow AI wordmark (vector rendition of the brand board: italic heavy "xFlow", gradient "AI", wave under "Flow").
 * If the official logo files are uploaded in CMS settings (logo_light_url / logo_dark_url), those are used instead.
 */
export function Logo({ variant = 'dark', className, src }: { variant?: 'dark' | 'light'; className?: string; src?: string }) {
  const id = useId().replace(/:/g, '')
  if (src) return <img src={src} alt="xFlow AI" className={cn('h-8 w-auto', className)} />
  // Brand board: "xFlow" in navy #0B1F4B (white on dark backgrounds), "AI" in a blue → cyan gradient.
  const text = variant === 'light' ? '#FFFFFF' : '#0B1F4B'
  return (
    <svg viewBox="0 0 228 54" role="img" aria-label="xFlow AI" className={cn('h-8 w-auto', className)}>
      <defs>
        <linearGradient id={`ai-${id}`} gradientUnits="userSpaceOnUse" x1="152" y1="8" x2="224" y2="44">
          <stop offset="0" stopColor={variant === 'light' ? '#3B82F6' : '#2563EB'} />
          <stop offset="1" stopColor={variant === 'light' ? '#22D3EE' : '#06B6D4'} />
        </linearGradient>
      </defs>
      <text x="0" y="42" fontFamily="'Montserrat Variable', Montserrat, Inter, sans-serif" fontWeight="800" fontStyle="italic" fontSize="44" letterSpacing="-1.8" fill={text}>
        xFlow
        <tspan dx="9" letterSpacing="-1" fill={`url(#ai-${id})`}>
          AI
        </tspan>
      </text>
    </svg>
  )
}

export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`m-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0B1F4B" />
      <path d="M17 16h9l6 10 6-10h9L36.5 32 47 48h-9l-6-10-6 10h-9l10.5-16z" fill={`url(#m-${id})`} transform="skewX(-8) translate(4 0)" />
    </svg>
  )
}
