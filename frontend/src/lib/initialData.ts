import type { ResolvedPage } from './types'

/** Page data embedded by the server in the first HTML response; consumed once for the matching URL. */
let initial: { key: string; page: ResolvedPage } | null | undefined

export function takeInitialPage(key: string): ResolvedPage | undefined {
  if (initial === undefined) {
    initial = null
    const el = typeof document !== 'undefined' ? document.getElementById('xf-data') : null
    if (el?.textContent) {
      try {
        const page = JSON.parse(el.textContent) as ResolvedPage
        initial = { key: location.pathname + location.search, page }
      } catch {
        initial = null
      }
      el.remove()
    }
  }
  if (initial && initial.key === key) {
    const p = initial.page
    initial = null
    return p
  }
  return undefined
}
