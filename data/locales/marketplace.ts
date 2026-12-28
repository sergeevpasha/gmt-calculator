import { en } from './marketplace-en'
import type { MarketplaceCopy } from './marketplace-en'
import { de } from './marketplace-de'
import { es } from './marketplace-es'
import { fr } from './marketplace-fr'
import { it } from './marketplace-it'
import { pl } from './marketplace-pl'
import { pt } from './marketplace-pt'
import { LOCALES } from './routes'
import type { Locale } from './routes'

export type { MarketplaceCopy }

// Copy for the marketplace calculator, one file per language so each can be read and reviewed on its own.
export const marketplaceCopy: Record<Locale, MarketplaceCopy> = { en, de, es, pt, fr, it, pl }

// The date GoMining's docs, app wording, code and posts were read for the page's rules and quotes. The payouts and
// the sales feed carry their own times.
export const MARKETPLACE_SOURCES_READ = '2026-12-28'

// GoMining's Telegram posts the page quotes, all in English: the switch to BTC and VIP (December 14), withdrawals
// (October 26) and Instant Funds (October 28).
export const MARKETPLACE_POSTS = { post4644: { post: 4644, date: '2026-12-14' }, post4578: { post: 4578, date: '2026-10-26' }, post4583: { post: 4583, date: '2026-10-28' } }

// GoMining's docs language codes; Polish has none, so it links the English docs.
const DOCS_PATHS: Record<Locale, string> = { en: 'en', de: 'de', es: 'es', pt: 'pt-BR', fr: 'fr', it: 'it', pl: 'en' }

export const telegramPost = (post: number) => `https://t.me/gomining/${post}`

export function marketplaceSources (locale: Locale) {
  const { sources } = marketplaceCopy[locale]
  const docs = DOCS_PATHS[locale]
  const docsLanguage = docs === 'en' ? 'en' : LOCALES[locale].tag
  const doc = (label: string, path: string) => ({ label, url: `https://docs.gomining.com/${docs}/product/miners/${path}`, hreflang: docsLanguage })
  const buying = doc(sources.buying, 'buying-and-selling')
  const secondary = doc(sources.secondary, 'marketplace/secondary-marketplace')
  const auction = doc(sources.auction, 'marketplace/step-down-auction')
  // The app's strings in the visitor's language: GoMining's own wording for each app quote on the page.
  const app = { label: sources.app, url: `https://app.gomining.com/assets/i18n/${locale}.json`, hreflang: LOCALES[locale].tag }
  return {
    buying,
    secondary,
    auction,
    app,
    list: [
      buying,
      secondary,
      auction,
      app,
      { label: sources.sales, url: 'https://api.gomining.com/api/marketplace-statistic-payment/index', hreflang: 'en' },
      { label: sources.payout, url: 'https://api.gomining.com/api/nft-income-aggregation/get-last', hreflang: 'en' },
      { label: sources.history, url: '/api/market/history', hreflang: 'en' }
    ]
  }
}
