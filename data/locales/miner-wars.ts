import { de } from './miner-wars-de'
import { en } from './miner-wars-en'
import type { MinerWarsCopy } from './miner-wars-en'
import { es } from './miner-wars-es'
import { fr } from './miner-wars-fr'
import { it } from './miner-wars-it'
import { pl } from './miner-wars-pl'
import { pt } from './miner-wars-pt'
import type { Locale } from './routes'

export type { MinerWarsCopy }

// Copy for the Miner Wars calculator, one file per language so each can be read and reviewed on its own.
export const minerWarsCopy: Record<Locale, MinerWarsCopy> = { en, de, es, pt, fr, it, pl }

// The date GoMining's docs, app wording and game rules were read for the page's rules. The payouts carry their
// own dates.
export const MINER_WARS_SOURCES_READ = '2026-12-28'

// GoMining's docs language codes; Polish has none, so it links the English docs.
const docsPaths: Record<Locale, { path: string, language: Locale }> = {
  en: { path: 'en', language: 'en' },
  de: { path: 'de', language: 'de' },
  es: { path: 'es', language: 'es' },
  pt: { path: 'pt-BR', language: 'pt' },
  fr: { path: 'fr', language: 'fr' },
  it: { path: 'it', language: 'it' },
  pl: { path: 'en', language: 'en' }
}

export const GAME_RULES_PDF = 'https://storage.googleapis.com/gmt-public-prod/legal/Miner_Wars_game_rules_Terms.pdf'
// The app's English wording: home.balance.desc ("Mining reward for yesterday") and rewardsSettings.rewardProtection.desc.
export const APP_STRINGS = 'https://app.gomining.com/assets/i18n/en.json'

export type RuleSource = 'rewards' | 'miner-wars' | 'app'

export function minerWarsDocsUrl (locale: Locale, page: 'rewards' | 'miner-wars' | 'faq' | 'maintenance', anchor = '') {
  const path = {
    rewards: 'product/miners/rewards',
    'miner-wars': 'product/miners/miner-wars',
    faq: 'faq',
    maintenance: 'product/miners/maintenance-fees-and-discounts'
  }[page]
  // Anchors are the English headings' ids, so only the English docs keep them.
  const hash = anchor && docsPaths[locale].path === 'en' ? `#${anchor}` : ''
  return `https://docs.gomining.com/${docsPaths[locale].path}/${path}${hash}`
}

export function ruleSourceUrl (locale: Locale, source: RuleSource) {
  if (source === 'app') { return APP_STRINGS }
  return minerWarsDocsUrl(locale, source, source === 'rewards' ? 'miner-wars-rewards' : 'how-to-start-playing')
}

export function minerWarsSources (locale: Locale) {
  const { sources } = minerWarsCopy[locale]
  const docs = docsPaths[locale].language
  const english = 'en' as Locale
  return [
    { label: sources.rewards, url: minerWarsDocsUrl(locale, 'rewards', 'miner-wars-rewards'), language: docs },
    { label: sources.minerWars, url: minerWarsDocsUrl(locale, 'miner-wars', 'how-to-start-playing'), language: docs },
    { label: sources.faq, url: minerWarsDocsUrl(locale, 'faq'), language: docs },
    { label: sources.maintenance, url: minerWarsDocsUrl(locale, 'maintenance'), language: docs },
    { label: sources.gameRules, url: GAME_RULES_PDF, language: english },
    { label: sources.appStrings, url: APP_STRINGS, language: english },
    { label: sources.payout, url: 'https://api.gomining.com/api/nft-income-aggregation/get-last', language: english },
    { label: sources.history, url: '/api/market/history', language: english }
  ]
}
