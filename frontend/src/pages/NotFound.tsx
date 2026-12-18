import { useEffect } from 'react'
import { Compass } from 'lucide-react'
import { useSite } from '../lib/site'
import { setSimpleTitle } from '../lib/seo'
import { Container, ButtonLink } from '../components/ui'
import { consultPath } from '../components/Header'

export function NotFound() {
  const { lang, t } = useSite()
  useEffect(() => setSimpleTitle(`${t('notFound.title')} | xFlow AI`), [t])
  return (
    <section className="bg-surface py-24 md:py-32">
      <Container className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow">
          <Compass className="h-8 w-8" aria-hidden="true" />
        </span>
        <p className="mt-6 font-display text-6xl font-extrabold text-cobalt-200">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink">{t('notFound.title')}</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-muted">{t('notFound.text')}</p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink href={`/${lang}`}>{t('notFound.home')}</ButtonLink>
          <ButtonLink href={consultPath(lang)} style="secondary">
            {t('nav.consult')}
          </ButtonLink>
        </div>
      </Container>
    </section>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useSite()
  return (
    <section className="bg-surface py-24">
      <Container className="text-center">
        <h1 className="font-display text-2xl font-bold text-ink">{t('error.title')}</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-muted">{t('error.text')}</p>
        <button type="button" onClick={onRetry} className="mt-6 rounded-xl bg-cobalt px-5 py-2.5 text-sm font-semibold text-white hover:bg-cobalt-700">
          {t('error.retry')}
        </button>
      </Container>
    </section>
  )
}
