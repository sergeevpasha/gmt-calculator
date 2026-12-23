// Promo codes GoMining announces for energy-efficiency upgrades. get-upgrade-rate keeps returning list
// prices while one runs, so the upgrade tables apply the code themselves between `startsAt` and `endsAt`.
// The next offer is a new entry here; nothing else needs to change.
export interface UpgradeOffer {
  // The code an owner enters at checkout.
  code: string
  // Percent taken off every efficiency upgrade.
  percentOff: number
  // ISO 8601 times in UTC. The offer applies from `startsAt` up to, not including, `endsAt`.
  startsAt: string
  endsAt: string
  // GoMining's announcement.
  url: string
}

export const UPGRADE_OFFERS: UpgradeOffer[] = [
  {
    code: 'NY2027',
    percentOff: 25,
    startsAt: '2026-12-22T15:00:00Z',
    endsAt: '2027-01-04T15:00:00Z',
    url: 'https://gomining.com/blog/next-bitcoin-cycle-energy-efficiency'
  }
]

export function activeUpgradeOffer (now: number, offers: UpgradeOffer[] = UPGRADE_OFFERS) {
  return offers.find(offer => now >= Date.parse(offer.startsAt) && now < Date.parse(offer.endsAt)) ?? null
}

// Milliseconds until the next offer starts or ends, or null when none is still to come.
export function msUntilOfferChange (now: number, offers: UpgradeOffer[] = UPGRADE_OFFERS) {
  const upcoming = offers
    .flatMap(offer => [Date.parse(offer.startsAt), Date.parse(offer.endsAt)])
    .filter(time => time > now)
  return upcoming.length ? Math.min(...upcoming) - now : null
}
