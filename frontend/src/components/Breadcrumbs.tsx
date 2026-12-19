import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '../lib/utils'
import { Container } from './ui'

/** Breadcrumb trail. `inline` renders it inside a page hero (as on the ConBase website); otherwise as a thin strip. */
export function Breadcrumbs({ items, inline, onDark }: { items: { title: string; url: string }[]; inline?: boolean; onDark?: boolean }) {
  if (items.length < 2) return null
  const list = (
    <ol className={cn('flex flex-wrap items-center gap-1 text-[13px]', onDark ? 'text-white/65' : 'text-ink-muted', !inline && 'py-3')}>
      {items.map((c, i) => (
        <li key={c.url} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
          {i === items.length - 1 ? (
            <span aria-current="page" className={cn('font-medium', onDark ? 'text-white' : 'text-ink')}>{c.title}</span>
          ) : (
            <Link to={c.url} className={onDark ? 'hover:text-white' : 'hover:text-cobalt-500'}>{c.title}</Link>
          )}
        </li>
      ))}
    </ol>
  )
  if (inline) return <nav aria-label="Breadcrumb" className="mb-7">{list}</nav>
  return (
    <nav aria-label="Breadcrumb" className="border-b border-line/60 bg-white">
      <Container>{list}</Container>
    </nav>
  )
}
