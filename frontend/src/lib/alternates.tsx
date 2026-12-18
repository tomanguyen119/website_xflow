import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Lang } from './types'

type Alt = Partial<Record<Lang, string>>
const Ctx = createContext<{ alternates: Alt; setAlternates: (a: Alt) => void }>({ alternates: {}, setAlternates: () => {} })

export function AlternatesProvider({ children }: { children: ReactNode }) {
  const [alternates, setAlternates] = useState<Alt>({})
  return <Ctx.Provider value={{ alternates, setAlternates }}>{children}</Ctx.Provider>
}
export const useAlternates = () => useContext(Ctx)
