import { activeUpgradeOffer, msUntilOfferChange } from '~/data/offers'

// Longest delay setTimeout accepts; a later change is rescheduled when this one fires.
const MAX_TIMEOUT = 2 ** 31 - 1

// The upgrade offer running now and whether the visitor switched the tables back to list prices.
// The clock starts at the time the server rendered the page, travels in the payload so hydration
// matches the HTML, and moves to the browser's time on mount. A copy the CDN rendered during an
// offer therefore drops the note and the discount as soon as it loads after the end, and an open
// page drops them when the end arrives.
export function useUpgradeOffer () {
  const now = useState('upgrade-offer-now', () => Date.now())
  const listPrices = useState('upgrade-offer-list-prices', () => false)
  const offer = computed(() => activeUpgradeOffer(now.value))
  const percentOff = computed(() => offer.value && !listPrices.value ? offer.value.percentOff : 0)

  // Mount hooks run only in the browser.
  let timer: ReturnType<typeof setTimeout> | undefined
  const tick = () => {
    clearTimeout(timer)
    now.value = Date.now()
    const wait = msUntilOfferChange(now.value)
    if (wait !== null) {
      timer = setTimeout(tick, Math.min(wait, MAX_TIMEOUT))
    }
  }
  // A sleeping laptop or a background tab can hold a timer past the end.
  const onVisible = () => { if (document.visibilityState === 'visible') { tick() } }
  onMounted(() => {
    tick()
    document.addEventListener('visibilitychange', onVisible)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  })

  return { offer, listPrices, percentOff }
}
