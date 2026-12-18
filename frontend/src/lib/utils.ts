export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

export function formatDate(iso: string | undefined, lang: string) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Site-relative link to a downloadable/static file rather than a page route. */
export function isStaticFile(href?: string) {
  return !!href && href.startsWith('/') && /\.(pdf|mp4|webm|zip|docx?|xlsx?|pptx?)$/i.test(href.split(/[?#]/)[0])
}

export function isExternal(href?: string) {
  return !!href && /^(https?:)?\/\//i.test(href)
}
