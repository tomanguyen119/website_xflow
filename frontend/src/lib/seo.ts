import type { ResolvedPage } from './types'

function setMeta(attr: 'name' | 'property', key: string, value?: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!value) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', value)
}

function setLink(rel: string, href: string | undefined, hreflang?: string) {
  const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`
  let el = document.head.querySelector<HTMLLinkElement>(selector)
  if (!href) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    if (hreflang) el.hreflang = hreflang
    document.head.appendChild(el)
  }
  el.href = href
}

/** Keeps head tags in sync during client-side navigation (first load is rendered by the server). */
export function applySeo(page: ResolvedPage) {
  const s = page.seo
  document.title = s.title
  document.documentElement.lang = page.lang
  setMeta('name', 'description', s.description)
  setMeta('name', 'robots', s.noIndex ? 'noindex, follow' : undefined)
  setMeta('property', 'og:title', s.title)
  setMeta('property', 'og:description', s.description)
  setMeta('property', 'og:url', s.canonical)
  setMeta('property', 'og:type', s.ogType)
  setMeta('property', 'og:image', s.ogImage)
  setMeta('name', 'twitter:title', s.title)
  setMeta('name', 'twitter:description', s.description)
  setLink('canonical', s.canonical)
  const origin = new URL(s.canonical).origin
  for (const l of ['vi', 'en', 'x-default'] as const) {
    const path = l === 'x-default' ? page.alternates.vi : page.alternates[l]
    setLink('alternate', path ? origin + path : undefined, l)
  }
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((n) => n.remove())
  for (const ld of s.jsonLd) {
    const sc = document.createElement('script')
    sc.type = 'application/ld+json'
    sc.textContent = JSON.stringify(ld)
    document.head.appendChild(sc)
  }
}

export function setSimpleTitle(title: string, noindex = true) {
  document.title = title
  setMeta('name', 'robots', noindex ? 'noindex' : undefined)
}
