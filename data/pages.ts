import { AI_MINER_PATHS, GUIDE_PATHS, LOCALIZED_PATHS, LOCK_PATHS, MAINTENANCE_PATHS, MARKETPLACE_PATHS, MINER_WARS_PATHS, REINVESTMENT_PATHS, REWARD_PROTECTION_PATHS, SUBSCRIPTION_PATHS, UPGRADE_PATHS, WITHDRAWAL_PATHS } from './locales/routes'
import type { Locale } from './locales/routes'

// Every page of the site, in the order the header and footer list them. The sitemap is generated from
// this list too, so a page added here is linked and submitted to search engines in one step.
//
// `changesWith` says what makes a page's content change, which is what its sitemap lastmod reports:
// `deploy` pages change when the site is rebuilt. `payout` and `prices` pages also change
// when the daily cron records a new payout or reads the latest catalog.
//
// `footerOnly` pages are linked from the footer and listed in the sitemap but left out of the header, whose
// row of ten links is full in every language.
export interface SitePage {
  path: string
  label: string
  changesWith: 'deploy' | 'payout' | 'prices'
  footerOnly?: boolean
}

export const MINER_WARS_REWARDS_PATH = MINER_WARS_PATHS.en

export const SITE_PAGES: SitePage[] = [
  { path: '/', label: 'Calculator', changesWith: 'deploy' },
  { path: UPGRADE_PATHS.en, label: 'Upgrades', changesWith: 'deploy' },
  { path: REINVESTMENT_PATHS.en, label: 'Reinvestment', changesWith: 'payout' },
  { path: '/rewards', label: 'Daily rewards', changesWith: 'payout' },
  { path: MINER_WARS_REWARDS_PATH, label: 'Miner Wars', changesWith: 'payout' },
  { path: '/price-per-th', label: 'Price per TH', changesWith: 'prices' },
  { path: MAINTENANCE_PATHS.en, label: 'Maintenance fees', changesWith: 'payout' },
  { path: AI_MINER_PATHS.en, label: 'AI miners', changesWith: 'prices' },
  { path: SUBSCRIPTION_PATHS.en, label: 'Subscriptions', changesWith: 'payout' },
  { path: LOCK_PATHS.en, label: 'Token locks', changesWith: 'payout', footerOnly: true },
  { path: REWARD_PROTECTION_PATHS.en, label: 'Reward protection', changesWith: 'payout', footerOnly: true },
  { path: WITHDRAWAL_PATHS.en, label: 'BTC withdrawals', changesWith: 'payout', footerOnly: true },
  { path: MARKETPLACE_PATHS.en, label: 'Marketplace', changesWith: 'payout', footerOnly: true },
  { path: GUIDE_PATHS.en, label: 'Worth it?', changesWith: 'payout' }
]

export const SITEMAP_PAGES = [
  ...SITE_PAGES,
  ...LOCALIZED_PATHS.flatMap(({ en, ...translations }) => {
    const page = SITE_PAGES.find(page => page.path === en)
    return page ? Object.values(translations).map(path => ({ ...page, path })) : []
  })
]

// The header's links by default; the footer passes `{ footer: true }` to list every page.
export function navigationPages (locale: Locale, { footer = false } = {}) {
  return SITE_PAGES.filter(page => footer || !page.footerOnly).map((page) => {
    const translation = LOCALIZED_PATHS.find(paths => paths.en === page.path)?.[locale]
    return { ...page, basePath: page.path, path: translation ?? page.path, language: translation ? locale : 'en' }
  })
}
