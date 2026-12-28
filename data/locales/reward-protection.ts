import { en } from './reward-protection-en'
import type { RewardProtectionCopy } from './reward-protection-en'
import { de } from './reward-protection-de'
import { es } from './reward-protection-es'
import { fr } from './reward-protection-fr'
import { it } from './reward-protection-it'
import { pl } from './reward-protection-pl'
import { pt } from './reward-protection-pt'
import { LOCALES } from './routes'
import type { Locale } from './routes'

export type { RewardProtectionCopy }

// Copy for the reward protection page, one file per language so each can be read and reviewed on its own.
export const rewardProtectionCopy: Record<Locale, RewardProtectionCopy> = { en, de, es, pt, fr, it, pl }

// The date GoMining's docs and app wording were read for the page's rules and quotes. The payouts carry their own
// dates.
export const REWARD_PROTECTION_SOURCES_READ = '2026-12-28'

// GoMining's docs language codes; Polish has none, so it links the English docs.
const DOCS_PATHS: Record<Locale, string> = { en: 'en', de: 'de', es: 'es', pt: 'pt-BR', fr: 'fr', it: 'it', pl: 'en' }

export function rewardProtectionSources (locale: Locale) {
  const { sources } = rewardProtectionCopy[locale]
  const docs = DOCS_PATHS[locale]
  return {
    docs: { label: sources.docs, url: `https://docs.gomining.com/${docs}/product/miners/rewards`, hreflang: docs === 'en' ? 'en' : LOCALES[locale].tag },
    // The app's strings in the visitor's language: GoMining's own wording for each quote on the page.
    app: { label: sources.app, url: `https://app.gomining.com/assets/i18n/${locale}.json`, hreflang: LOCALES[locale].tag },
    list: [
      { label: sources.docs, url: `https://docs.gomining.com/${docs}/product/miners/rewards`, hreflang: docs === 'en' ? 'en' : LOCALES[locale].tag },
      { label: sources.app, url: `https://app.gomining.com/assets/i18n/${locale}.json`, hreflang: LOCALES[locale].tag },
      { label: sources.upgrades, url: 'https://api.gomining.com/api/nft/get-upgrade-rate', hreflang: 'en' },
      { label: sources.payout, url: 'https://api.gomining.com/api/nft-income-aggregation/get-last', hreflang: 'en' },
      { label: sources.history, url: '/api/market/history', hreflang: 'en' }
    ]
  }
}
