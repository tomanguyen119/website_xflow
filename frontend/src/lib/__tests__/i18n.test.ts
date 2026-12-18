import { describe, expect, it } from 'vitest'
import { dictionaries, dictionaryKeys, translate } from '../i18n'
import { slugify } from '../../admin/pages/ContentEditor'

const VI_CHARS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i

describe('i18n dictionaries', () => {
  it('has every key in both languages', () => {
    for (const k of dictionaryKeys) {
      expect(dictionaries.vi[k], k).toBeTruthy()
      expect(dictionaries.en[k], k).toBeTruthy()
    }
  })
  it('has no Vietnamese text in the English dictionary', () => {
    // Language names are shown in their own language (endonyms), e.g. "Tiếng Việt" in the switcher.
    for (const k of dictionaryKeys.filter((k) => k !== 'lang.vi')) expect(VI_CHARS.test(dictionaries.en[k]), `${k}: ${dictionaries.en[k]}`).toBe(false)
  })
  it('applies CMS overrides', () => {
    const k = dictionaryKeys[0]
    expect(translate('en', k, { [k]: 'Custom' })).toBe('Custom')
    expect(translate('en', k)).toBe(dictionaries.en[k])
  })
})

describe('slugify', () => {
  it('converts Vietnamese titles to ASCII slugs', () => {
    expect(slugify('Phần mềm Quản trị Đa ngành')).toBe('phan-mem-quan-tri-da-nganh')
    expect(slugify('  AI & Tự động hóa!! ')).toBe('ai-tu-dong-hoa')
  })
})
