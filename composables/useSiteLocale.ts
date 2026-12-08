import de from '~/data/locales/de'
import en from '~/data/locales/en'
import es from '~/data/locales/es'
import fr from '~/data/locales/fr'
import it from '~/data/locales/it'
import pl from '~/data/locales/pl'
import pt from '~/data/locales/pt'
import { localeFormats } from '~/data/locales/format'
import { findLocalizedPage, localizedEntries, LOCALES } from '~/data/locales/routes'
import type { Locale } from '~/data/locales/routes'

const messages = { en, de, es, pt, fr, it, pl }

export function useSiteLocale () {
  const route = useRoute()
  const localizedPage = computed(() => findLocalizedPage(route.path))
  const locale = computed<Locale>(() => localizedPage.value?.locale ?? 'en')
  const languageTag = computed(() => LOCALES[locale.value].tag)
  const copy = computed<typeof en>(() => messages[locale.value])
  const formats = computed(() => localeFormats(locale.value))
  const otherLanguages = computed(() => {
    const page = localizedPage.value
    if (!page) { return [] }
    return localizedEntries(page.paths)
      .filter(([language]) => language !== page.locale)
      .map(([language, path]) => ({ tag: LOCALES[language].tag, name: LOCALES[language].name, path }))
  })

  return { localizedPage, locale, languageTag, copy, formats, otherLanguages }
}
