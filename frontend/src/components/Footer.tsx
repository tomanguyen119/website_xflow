import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin, Globe, ArrowUpRight } from 'lucide-react'
import { useSite } from '../lib/site'
import type { MenuItem } from '../lib/types'
import { Container, SmartLink } from './ui'
import { Logo } from './Logo'
import { FacebookIcon, LinkedinIcon, YoutubeIcon, ZaloIcon } from './SocialIcons'

export function Footer() {
  const { lang, site, t, setting } = useSite()
  const groups = (site?.menus.footer as MenuItem[]) ?? []
  const legal = groups.find((g) => /pháp lý|legal/i.test(g.label))
  const columns = groups.filter((g) => g !== legal)
  const description = setting(`company_description_${lang}`)
  const email = setting('contact_email')
  const phone = setting('contact_phone') || setting('hotline')
  const address = setting(`address_${lang}`)
  const website = setting('website_url')
  const socials = [
    { href: setting('social_facebook'), label: 'Facebook', I: FacebookIcon },
    { href: setting('social_linkedin'), label: 'LinkedIn', I: LinkedinIcon },
    { href: setting('social_youtube'), label: 'YouTube', I: YoutubeIcon },
    { href: setting('social_zalo_oa'), label: 'Zalo OA', I: ZaloIcon },
  ].filter((s) => s.href)
  const legalName = setting('company_legal_name') || setting('site_name') || 'xFlow AI'

  return (
    <footer className="relative overflow-hidden bg-navy text-slate-300">
      <div className="pointer-events-none absolute inset-0 bg-hero-dark opacity-80" aria-hidden="true" />
      <Container className="relative">
        <div className="grid gap-10 py-14 lg:grid-cols-[1.3fr_repeat(3,1fr)]">
          <div>
            <Link to={`/${lang}`} aria-label="xFlow AI">
              <Logo variant="light" src={setting('logo_light_url') || undefined} className="h-9" />
            </Link>
            <p className="mt-2 text-[11px] font-semibold tracking-[0.35em] text-cyan-300">{t('footer.tagline')}</p>
            {description && <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">{description}</p>}
            {(email || phone || address || website) && (
              <ul className="mt-6 space-y-2.5 text-sm">
                {email && (
                  <li className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
                  </li>
                )}
                {phone && (
                  <li className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="hover:text-white">{phone}</a>
                  </li>
                )}
                {address && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                    <span>{address}</span>
                  </li>
                )}
                {website && (
                  <li className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <a href={website} className="hover:text-white" target="_blank" rel="noopener noreferrer">{website.replace(/^https?:\/\//, '')}</a>
                  </li>
                )}
              </ul>
            )}
            {socials.length > 0 && (
              <div className="mt-6 flex gap-2" aria-label={t('footer.follow')}>
                {socials.map(({ href, label, I }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
                    <I className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>
          {columns.map((g, i) => (
            <div key={i}>
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-white">{g.label}</p>
              <ul className="space-y-2.5">
                {(g.children ?? []).map((c, j) => (
                  <li key={j}>
                    <SmartLink href={c.url} className="group inline-flex items-center gap-1 text-sm text-slate-400 transition hover:text-white">
                      {c.label}
                      <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
                    </SmartLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-xs text-slate-500 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {legalName}. {t('footer.rights')}
            {setting('tax_code') && <span className="ml-2">{t('footer.taxCode')}: {setting('tax_code')}</span>}
          </p>
          {legal && (
            <ul className="flex flex-wrap gap-5">
              {(legal.children ?? []).map((c, j) => (
                <li key={j}>
                  <SmartLink href={c.url} className="hover:text-white">{c.label}</SmartLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Container>
    </footer>
  )
}
