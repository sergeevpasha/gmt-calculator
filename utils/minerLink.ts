import { SITE_URL } from '~/data/site'
import type { MinerLimits, SavedMiner } from '~/utils/savedMiner'

// A miner carried in a link, ?power=48&efficiency=15&discount=10, the same names the subscription calculator
// reads, so one link format works across the site. Nothing writes these to the address bar: a link
// only exists when someone copies or types one.

// Shown on each calculator as the example of the format.
export const EXAMPLE_MINER: SavedMiner = { efficiency: 15, power: 48, discount: 10 }

// Plain decimals only, as a person or an assistant writes them: no sign, exponent, hex or comma.
function queryNumber (value: unknown) {
  // A repeated parameter arrives as an array, which has no single reading.
  if (typeof value !== 'string') { return undefined }
  const text = value.trim()
  return /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : undefined
}

// The fields a link sets within the calculator's own bounds, the same ones the form accepts. Each value is read on
// its own: one outside the bounds or unreadable is left out, and a link with no usable value at all is no link.
export function readMinerLink (query: Record<string, unknown>, limits: MinerLimits): Partial<SavedMiner> | null {
  const link: Partial<SavedMiner> = {}
  const efficiency = queryNumber(query.efficiency)
  if (efficiency !== undefined && Number.isInteger(efficiency) && efficiency >= limits.minEfficiency && efficiency <= limits.maxEfficiency) {
    link.efficiency = efficiency
  }
  const power = queryNumber(query.power)
  if (power !== undefined && Number.isInteger(power) && power >= 1 && power <= limits.maxPower) {
    link.power = power
  }
  const discount = queryNumber(query.discount)
  if (discount !== undefined && discount <= 100) {
    link.discount = discount
  }
  return Object.keys(link).length ? link : null
}

// The address that opens `path` with this miner filled in.
export const minerLinkUrl = (path: string, { power, efficiency, discount }: SavedMiner) =>
  `${SITE_URL}${path}?power=${power}&efficiency=${efficiency}&discount=${discount}`

// Writes `text` to the clipboard and says whether it worked. There is no clipboard in an insecure context or an
// old browser, and a browser can refuse the write; the caller then shows the link to copy by hand.
export async function copyText (clipboard: Pick<Clipboard, 'writeText'> | undefined, text: string) {
  try {
    if (!clipboard) { return false }
    await clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
