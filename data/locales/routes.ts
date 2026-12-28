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
export const GUIDE_PATHS = { en: '/is-gomining-worth-it', de: '/de/lohnt-sich-gomining', es: '/es/es-rentable-gomining', pt: '/pt/gomining-vale-a-pena', fr: '/fr/gomining-est-il-rentable', it: '/it/quanto-si-guadagna-con-gomining', pl: '/pl/czy-warto-gomining' }
export const MAINTENANCE_PATHS = { en: '/maintenance-fee-calculator', de: '/de/wartungskosten-rechner', es: '/es/calculadora-tarifas-mantenimiento', pt: '/pt/calculadora-taxas-de-manutencao', fr: '/fr/calculateur-frais-de-maintenance', it: '/it/calcolatore-costi-di-manutenzione', pl: '/pl/kalkulator-oplat-za-utrzymanie' }
export const UPGRADE_PATHS = { en: '/upgrade-calculator', de: '/de/upgrade-rechner', es: '/es/calculadora-mejoras', pt: '/pt/calculadora-de-melhorias', fr: '/fr/calculateur-ameliorations', it: '/it/calcolatore-upgrade', pl: '/pl/kalkulator-ulepszen' }
export const REINVESTMENT_PATHS = { en: '/reinvestment-calculator', de: '/de/reinvestitionsrechner', es: '/es/calculadora-reinversion', pt: '/pt/calculadora-de-reinvestimento', fr: '/fr/calculateur-reinvestissement', it: '/it/calcolatore-reinvestimento', pl: '/pl/kalkulator-reinwestycji' }
export const AI_MINER_PATHS = { en: '/ai-miner-calculator', de: '/de/ai-miner-rechner', es: '/es/calculadora-ai-miner', pt: '/pt/calculadora-ai-miner', fr: '/fr/calculateur-ai-miner', it: '/it/calcolatore-ai-miner', pl: '/pl/kalkulator-ai-miner' }
export const LOCK_PATHS = { en: '/lock-calculator', de: '/de/lock-rechner', es: '/es/calculadora-bloqueo', pt: '/pt/calculadora-de-bloqueio', fr: '/fr/calculateur-blocage', it: '/it/calcolatore-blocco', pl: '/pl/kalkulator-blokady' }
export const MINER_WARS_PATHS = { en: '/miner-wars-rewards', de: '/de/miner-wars-rechner', es: '/es/calculadora-miner-wars', pt: '/pt/calculadora-miner-wars', fr: '/fr/calculateur-miner-wars', it: '/it/calcolatore-miner-wars', pl: '/pl/kalkulator-miner-wars' }
export const REWARD_PROTECTION_PATHS = { en: '/reward-protection', de: '/de/belohnungsschutz', es: '/es/proteccion-de-recompensa', pt: '/pt/protecao-de-recompensa', fr: '/fr/protection-des-recompenses', it: '/it/protezione-del-premio', pl: '/pl/ochrona-nagrod' }
export const WITHDRAWAL_PATHS = { en: '/withdrawal-calculator', de: '/de/auszahlungsrechner', es: '/es/calculadora-retiro', pt: '/pt/calculadora-de-saque', fr: '/fr/calculateur-retrait', it: '/it/calcolatore-prelievo', pl: '/pl/kalkulator-wyplaty' }
export const MARKETPLACE_PATHS = { en: '/marketplace-calculator', de: '/de/marktplatz-rechner', es: '/es/calculadora-mercado', pt: '/pt/calculadora-mercado', fr: '/fr/calculateur-place-de-marche', it: '/it/calcolatore-mercato', pl: '/pl/kalkulator-rynku' }
export const SUBSCRIPTION_PATHS = { en: '/miner-subscription-calculator', de: '/de/miner-abonnement-rechner', es: '/es/calculadora-suscripcion-minero', pt: '/pt/calculadora-assinatura-minerador', fr: '/fr/calculateur-abonnement-mineur', it: '/it/calcolatore-abbonamento-miner', pl: '/pl/kalkulator-subskrypcji-minera' }

type LocalizedPaths = { en: string } & Partial<Record<Locale, string>>
export const LOCALIZED_PATHS: LocalizedPaths[] = [HOME_PATHS, REWARDS_PATHS, GUIDE_PATHS, MAINTENANCE_PATHS, UPGRADE_PATHS, REINVESTMENT_PATHS, AI_MINER_PATHS, SUBSCRIPTION_PATHS, LOCK_PATHS, MINER_WARS_PATHS, REWARD_PROTECTION_PATHS, WITHDRAWAL_PATHS, MARKETPLACE_PATHS]

export function localizedEntries (paths: LocalizedPaths) {
  return Object.entries(paths) as Array<[Locale, string]>
}

export function findLocalizedPage (path: string) {
  const normalized = path.replace(/\/+$/, '')
  for (const paths of LOCALIZED_PATHS) {
    for (const [locale, canonicalPath] of localizedEntries(paths)) {
      if (canonicalPath.replace(/\/+$/, '') === normalized) {
        return { paths, locale, canonicalPath }
      }
    }
  }
}
