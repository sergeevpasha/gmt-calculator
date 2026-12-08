import de from '~/data/locales/de'
import en from '~/data/locales/en'
import es from '~/data/locales/es'
import { localeFormats } from '~/data/locales/format'
import { findLocalizedPage, LOCALES } from '~/data/locales/routes'
import type { Locale } from '~/data/locales/routes'

const messages = { en, de, es }

export function useSiteLocale () {
  const route = useRoute()
  const localizedPage = computed(() => findLocalizedPage(route.path))
  const locale = computed<Locale>(() => localizedPage.value?.locale ?? 'en')
  const copy = computed<typeof en>(() => messages[locale.value])
  const formats = computed(() => localeFormats(locale.value))
  const otherLanguages = computed(() => {
    const page = localizedPage.value
    if (!page) { return [] }
    return (Object.keys(LOCALES) as Locale[])
      .filter(language => language !== page.locale)
      .map(language => ({ language, name: LOCALES[language].name, path: page.paths[language] }))
  })

  return { localizedPage, locale, copy, formats, otherLanguages }
}
