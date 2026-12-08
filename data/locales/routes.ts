export const LOCALES = {
  en: { name: 'English', format: 'en-US', openGraph: 'en_US' },
  de: { name: 'Deutsch', format: 'de-DE', openGraph: 'de_DE' }
}

export type Locale = keyof typeof LOCALES

export const HOME_PATHS = { en: '/', de: '/de/' }
export const REWARDS_PATHS = { en: '/rewards', de: '/de/rewards' }
export const LOCALIZED_PATHS = [HOME_PATHS, REWARDS_PATHS]

export function findLocalizedPage (path: string) {
  const normalized = path.replace(/\/+$/, '')
  for (const paths of LOCALIZED_PATHS) {
    for (const locale of Object.keys(LOCALES) as Locale[]) {
      if (paths[locale].replace(/\/+$/, '') === normalized) {
        return { paths, locale }
      }
    }
  }
}
