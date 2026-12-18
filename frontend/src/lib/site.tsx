import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { translate, type DictKey } from './i18n'
import type { Bootstrap, Lang } from './types'

interface SiteCtx {
  lang: Lang
  site?: Bootstrap
  t: (key: DictKey) => string
  setting: (key: string) => string
}

const Ctx = createContext<SiteCtx | null>(null)

export function useBootstrap(lang: Lang) {
  return useQuery({
    queryKey: ['bootstrap', lang],
    queryFn: () => api<Bootstrap>(`/api/public/bootstrap?lang=${lang}`),
    staleTime: 5 * 60_000,
  })
}

export function SiteProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const { data } = useBootstrap(lang)
  const value = useMemo<SiteCtx>(
    () => ({
      lang,
      site: data,
      t: (key) => translate(lang, key, data?.ui),
      setting: (key) => data?.settings?.[key] ?? '',
    }),
    [lang, data],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSite() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSite outside SiteProvider')
  return v
}
