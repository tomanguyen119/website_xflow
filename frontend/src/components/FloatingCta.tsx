import { Phone, MessageSquareText, Mail } from 'lucide-react'
import { useSite } from '../lib/site'
import { SmartLink } from './ui'
import { ZaloIcon } from './SocialIcons'
import { consultPath } from './Header'

/** Mobile bottom action bar + desktop floating Zalo/phone bubbles. Buttons appear only when configured in CMS. */
export function FloatingCta() {
  const { lang, t, setting } = useSite()
  const phone = (setting('hotline') || setting('contact_phone')).replace(/[^+\d]/g, '')
  const zalo = setting('zalo_phone').replace(/[^\d]/g, '')
  const email = setting('contact_email')
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid auto-cols-fr grid-flow-col">
          {phone && (
            <a href={`tel:${phone}`} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-ink-soft">
              <Phone className="h-5 w-5 text-cobalt" aria-hidden="true" />
              {t('cta.call')}
            </a>
          )}
          {zalo && (
            <a href={`https://zalo.me/${zalo}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-ink-soft">
              <ZaloIcon className="h-5 w-5 text-[#0068FF]" />
              {t('cta.zalo')}
            </a>
          )}
          {!phone && !zalo && email && (
            <a href={`mailto:${email}`} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-ink-soft">
              <Mail className="h-5 w-5 text-cobalt" aria-hidden="true" />
              {t('cta.email')}
            </a>
          )}
          <SmartLink href={consultPath(lang)} className="m-1.5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-gradient px-3 py-2.5 text-sm font-semibold text-white">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            {t('nav.consult')}
          </SmartLink>
        </div>
      </div>
      {(zalo || phone) && (
        <div className="fixed bottom-6 right-6 z-40 hidden flex-col gap-3 md:flex">
          {zalo && (
            <a href={`https://zalo.me/${zalo}`} target="_blank" rel="noopener noreferrer" aria-label="Zalo" className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lift ring-1 ring-line transition hover:-translate-y-0.5">
              <ZaloIcon className="h-7 w-7 text-[#0068FF]" />
            </a>
          )}
          {phone && (
            <a href={`tel:${phone}`} aria-label={t('cta.call')} className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-gradient text-white shadow-glow transition hover:-translate-y-0.5">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </>
  )
}
