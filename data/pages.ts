import { AI_MINER_PATHS, GUIDE_PATHS, LOCALIZED_PATHS, MAINTENANCE_PATHS, REINVESTMENT_PATHS, SUBSCRIPTION_PATHS, UPGRADE_PATHS } from './locales/routes'
import type { Locale } from './locales/routes'

// Every page of the site, in the order the header and footer list them. The sitemap is generated from
// this list too, so a page added here is linked and submitted to search engines in one step.
//
// `changesWith` says what makes a page's content change, which is what its sitemap lastmod reports:
// `deploy` pages change when the site is rebuilt. `payout` and `prices` pages also change
// when the daily cron records a new payout or reads the latest catalog.
export interface SitePage {
  path: string
  label: string
  changesWith: 'deploy' | 'payout' | 'prices'
}

export const MINER_WARS_REWARDS_PATH = '/miner-wars-rewards'

export const SITE_PAGES: SitePage[] = [
  { path: '/', label: 'Calculator', changesWith: 'deploy' },
  { path: UPGRADE_PATHS.en, label: 'Upgrades', changesWith: 'deploy' },
  { path: REINVESTMENT_PATHS.en, label: 'Reinvestment', changesWith: 'payout' },
  { path: '/rewards', label: 'Daily rewards', changesWith: 'payout' },
  { path: MINER_WARS_REWARDS_PATH, label: 'Miner Wars', changesWith: 'deploy' },
  { path: '/price-per-th', label: 'Price per TH', changesWith: 'prices' },
  { path: MAINTENANCE_PATHS.en, label: 'Maintenance fees', changesWith: 'payout' },
  { path: AI_MINER_PATHS.en, label: 'AI miners', changesWith: 'prices' },
  { path: SUBSCRIPTION_PATHS.en, label: 'Subscriptions', changesWith: 'payout' },
  { path: GUIDE_PATHS.en, label: 'Worth it?', changesWith: 'payout' }
]

export const SITEMAP_PAGES = [
  ...SITE_PAGES,
  ...LOCALIZED_PATHS.flatMap(({ en, ...translations }) => {
    const page = SITE_PAGES.find(page => page.path === en)
    return page ? Object.values(translations).map(path => ({ ...page, path })) : []
  })
]

export function navigationPages (locale: Locale) {
  return SITE_PAGES.map((page) => {
    const translation = LOCALIZED_PATHS.find(paths => paths.en === page.path)?.[locale]
    return { ...page, basePath: page.path, path: translation ?? page.path, language: translation ? locale : 'en' }
  })
}
