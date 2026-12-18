export type Lang = 'vi' | 'en'

export interface SectionItem {
  icon?: string
  title?: string
  subtitle?: string
  description?: string
  link?: string
  image?: string
  tags?: string[]
}
export interface SectionButton {
  label?: string
  link?: string
  style?: 'primary' | 'secondary' | 'ghost' | string
}
export interface Section {
  type: string
  anchor?: string
  eyebrow?: string
  title?: string
  subtitle?: string
  body?: string
  visual?: string
  image?: string
  video?: string
  variant?: string
  source?: string
  formType?: string
  items?: SectionItem[]
  buttons?: SectionButton[]
}

export interface NavItem {
  id: number
  key: string
  title: string
  subtitle?: string
  summary?: string
  icon?: string
  color?: string
  visual?: string
  url: string
  relatedKeys?: string
  isFeatured: boolean
  tags: string[]
}
export interface Category { id: number; key: string; name: string; slug: string; description?: string }
export interface MenuItem { label: string; url?: string; mega?: 'products' | 'solutions' | 'industries'; children?: MenuItem[] }

export interface Bootstrap {
  lang: Lang
  languages: Lang[]
  settings: Record<string, string>
  menus: { header: MenuItem[]; footer: MenuItem[] }
  products: NavItem[]
  solutions: NavItem[]
  industries: NavItem[]
  categories: Category[]
  ui: Record<string, string>
}

export interface Card {
  id: number
  type: string
  key?: string
  title: string
  subtitle?: string
  summary?: string
  icon?: string
  color?: string
  visual?: string
  coverImage?: string
  url: string
  publishedAt?: string
  category?: Category
  tags: string[]
}
export interface PagedList { items: Card[]; total: number; page: number; pageSize: number }

export interface ContentItem {
  id: number
  type: string
  key?: string
  title: string
  subtitle?: string
  summary?: string
  body?: string
  sections: Section[]
  tags: string[]
  icon?: string
  color?: string
  visual?: string
  coverImage?: string
  postKind?: string
  url: string
  publishedAt?: string
  updatedAt: string
  category?: Category
  author?: { id: number; name: string; avatar?: string; jobTitle?: string; bio?: string }
  isDemo: boolean
  status: string
}

export interface ResolvedPage {
  kind: string
  lang: Lang
  path: string
  alternates: Partial<Record<Lang, string>>
  seo: { title: string; description: string; canonical: string; ogImage?: string; noIndex: boolean; ogType: string; jsonLd: unknown[] }
  item: ContentItem
  related: Card[]
  collections: Record<string, PagedList>
  breadcrumbs: { title: string; url: string }[]
}
