import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Container } from './ui'

export function Breadcrumbs({ items }: { items: { title: string; url: string }[] }) {
  if (items.length < 2) return null
  return (
    <nav aria-label="Breadcrumb" className="border-b border-line/60 bg-white">
      <Container>
        <ol className="flex flex-wrap items-center gap-1 py-3 text-xs text-ink-muted">
          {items.map((c, i) => (
            <li key={c.url} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3 text-ink-faint" aria-hidden="true" />}
              {i === items.length - 1 ? (
                <span aria-current="page" className="font-medium text-ink-soft">{c.title}</span>
              ) : (
                <Link to={c.url} className="hover:text-cobalt">{c.title}</Link>
              )}
            </li>
          ))}
        </ol>
      </Container>
    </nav>
  )
}
