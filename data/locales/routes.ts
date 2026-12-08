export const LOCALES = {
  en: { name: 'English', tag: 'en', format: 'en-US', openGraph: 'en_US' },
  de: { name: 'Deutsch', tag: 'de', format: 'de-DE', openGraph: 'de_DE' },
  es: { name: 'Español', tag: 'es', format: 'es-ES', openGraph: 'es_ES' },
  pt: { name: 'Português', tag: 'pt-BR', format: 'pt-BR', openGraph: 'pt_BR' },
  fr: { name: 'Français', tag: 'fr', format: 'fr-FR', openGraph: 'fr_FR' },
  it: { name: 'Italiano', tag: 'it', format: 'it-IT', openGraph: 'it_IT' },
  pl: { name: 'Polski', tag: 'pl', format: 'pl-PL', openGraph: 'pl_PL' }
}

export type Locale = keyof typeof LOCALES

export const HOME_PATHS = { en: '/', de: '/de/', es: '/es/', pt: '/pt/', fr: '/fr/', it: '/it/', pl: '/pl/' }
export const REWARDS_PATHS = { en: '/rewards', de: '/de/rewards', es: '/es/rewards', pt: '/pt/rewards', fr: '/fr/rewards', it: '/it/rewards', pl: '/pl/rewards' }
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
