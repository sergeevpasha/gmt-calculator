import { en } from './withdrawal-en'
import type { WithdrawalCopy } from './withdrawal-en'
import { de } from './withdrawal-de'
import { es } from './withdrawal-es'
import { fr } from './withdrawal-fr'
import { it } from './withdrawal-it'
import { pl } from './withdrawal-pl'
import { pt } from './withdrawal-pt'
import { LOCALES } from './routes'
import type { Locale } from './routes'

export type { WithdrawalCopy }

// Copy for the BTC withdrawal calculator, one file per language so each can be read and reviewed on its own.
export const withdrawalCopy: Record<Locale, WithdrawalCopy> = { en, de, es, pt, fr, it, pl }

// The date GoMining's docs, app wording and posts were read for the page's rules and quotes. The payouts carry their
// own dates.
export const WITHDRAWAL_SOURCES_READ = '2026-12-28'

// GoMining's docs language codes; Polish has none, so it links the English docs.
const DOCS_PATHS: Record<Locale, string> = { en: 'en', de: 'de', es: 'es', pt: 'pt-BR', fr: 'fr', it: 'it', pl: 'en' }

export const telegramPost = (post: number) => `https://t.me/gomining/${post}`

export function withdrawalSources (locale: Locale) {
  const { sources } = withdrawalCopy[locale]
  const docs = DOCS_PATHS[locale]
  const docsLanguage = docs === 'en' ? 'en' : LOCALES[locale].tag
  const rewards = { label: sources.rewards, url: `https://docs.gomining.com/${docs}/product/miners/rewards`, hreflang: docsLanguage }
  const withdraw = { label: sources.withdraw, url: `https://docs.gomining.com/${docs}/instruction/wallet/withdraw-crypto`, hreflang: docsLanguage }
  // The app's strings in the visitor's language: GoMining's own wording for each app quote on the page.
  const app = { label: sources.app, url: `https://app.gomining.com/assets/i18n/${locale}.json`, hreflang: LOCALES[locale].tag }
  return {
    rewards,
    withdraw,
    app,
    list: [
      rewards,
      withdraw,
      app,
      { label: sources.payout, url: 'https://api.gomining.com/api/nft-income-aggregation/get-last', hreflang: 'en' },
      { label: sources.history, url: '/api/market/history', hreflang: 'en' }
    ]
  }
}
