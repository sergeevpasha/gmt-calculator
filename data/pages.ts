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

export const SITE_PAGES: SitePage[] = [
  { path: '/', label: 'Calculator', changesWith: 'deploy' },
  { path: '/upgrade-calculator', label: 'Upgrades', changesWith: 'deploy' },
  { path: '/reinvestment-calculator', label: 'Reinvestment', changesWith: 'payout' },
  { path: '/rewards', label: 'Daily rewards', changesWith: 'payout' },
  { path: '/price-per-th', label: 'Price per TH', changesWith: 'prices' },
  { path: '/maintenance-fee-calculator', label: 'Maintenance fees', changesWith: 'payout' },
  { path: '/is-gomining-worth-it', label: 'Worth it?', changesWith: 'payout' }
]
