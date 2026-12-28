<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import type { HistoryPoint, MarketData } from '~/data/gomining'
import { protectionCopy } from '~/data/locales/protection'
import { afterAnalyticsStart } from '~/utils/analytics'
import { firstTimeThisVisit, minerPayouts, RETURNING_VIEW_KEY } from '~/utils/savedMiner'

const { copy, formats, locale } = useSiteLocale()
const protection = computed(() => protectionCopy[locale.value])

// What a visitor's saved miner earned on the latest recorded payout day, shown when they come back. Nothing here
// renders on the server: the miner lives in the browser only, so every crawler and new visitor gets the page
// without this section, and a returning visitor sees it appear once the page is interactive. Without `points` the
// section loads the recorded series itself, and only for a visitor with a saved miner.
const props = defineProps<{ market: MarketData, points?: HistoryPoint[] }>()
const { minEfficiency, maxEfficiency, maxPower } = useInvest(() => props.market)
const { miner, returning, restore, forget } = useSavedMiner()

const loaded = ref<HistoryPoint[]>([])
const status = ref<'loading' | 'ready' | 'error'>(props.points ? 'ready' : 'loading')
const points = computed(() => props.points ?? loaded.value)
const visible = computed(() => returning.value && miner.value !== null)

const { gtag } = useGtag()
let reported = false
// One event per visit, without the miner's values, so the weekly report can count returning miners. It waits
// for the analytics plugin to grant consent: queued any earlier, it would stop nuxt-gtag from loading gtag.js.
function report () {
  if (reported) { return }
  reported = true
  afterAnalyticsStart(() => {
    let session: Storage | undefined
    try { session = window.sessionStorage } catch {}
    if (firstTimeThisVisit(session, RETURNING_VIEW_KEY)) { gtag('event', 'returning_miner_view') }
  })
}

onMounted(async () => {
  if (!restore({ minEfficiency: minEfficiency(), maxEfficiency: maxEfficiency(), maxPower: maxPower() })) { return }
  report()
  if (props.points) { return }
  try {
    loaded.value = (await $fetch('/api/market/history', { signal: AbortSignal.timeout(10000) })).points
    status.value = 'ready'
  } catch {
    status.value = 'error'
  }
})

const payouts = computed(() => miner.value ? minerPayouts(points.value, miner.value, props.market) : undefined)
const day = (value: string) => formats.value.date(value)
const discount = (value: number) => new Intl.NumberFormat(formats.value.language, { style: 'percent', maximumFractionDigits: 2 }).format(value / 100)
const minerText = computed(() => miner.value ? copy.value.returning.miner(miner.value.efficiency, formats.value.number(miner.value.power), discount(miner.value.discount)) : '')
// The same rounding as the calculator's daily net profit, so the two read alike for the same inputs.
const profitText = (value: number) => value !== 0 && Math.abs(value) < 0.01
  ? value < 0 ? copy.value.results.smallLoss : copy.value.results.smallProfit
  : formats.value.money(value)
// Day-to-day changes are often below a cent, so those keep four decimals rather than reading as zero.
const changeText = (value: number) => {
  const size = Math.abs(value)
  return `${value > 0 ? '+' : value < 0 ? '−' : '±'}${formats.value.money(size, 2, size < 0.01 ? 4 : 2)}`
}
// Beside a sub-cent change, the previous day keeps the same four decimals, so the two figures visibly add up.
const previousText = (value: number, change: number) => Math.abs(change) < 0.01 ? formats.value.money(value, 4) : profitText(value)
const percentText = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${formats.value.percent(Math.abs(value))}`
const changeClass = (value?: number) => value === undefined || Math.abs(value) < 0.00005 ? 'text-muted' : value > 0 ? 'text-green' : 'text-[#f0a0a8]'
const tile = 'min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]'
const tileValue = 'mb-2 mt-[7px] block font-display text-[20px] font-[650] tracking-[-.5px] tabular-nums [overflow-wrap:anywhere]'
const note = 'mt-[18px] text-[12px] leading-[1.6] text-dim'
</script>

<template>
  <section v-if="visible" class="rounded-2xl border border-[#9b76f040] bg-panel bg-[image:radial-gradient(ellipse_at_10%_0%,#7950ad14,transparent_60%),none] px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]" aria-labelledby="returning-title" data-returning-miner>
    <div class="flex items-center gap-[13px] to-600:flex-wrap">
      <span class="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-[#27213e] text-[#b599ff]"><AppIcon name="chip" class="h-5 w-5" /></span>
      <div class="min-w-0 flex-1">
        <h2 id="returning-title" class="text-[14px] font-[550]">
          {{ copy.returning.title }}
        </h2>
        <p class="mt-1 text-[12px] leading-[1.6] text-dim">
          <strong class="font-medium text-label">{{ minerText }}</strong> · {{ copy.returning.savedHere }}
        </p>
      </div>
      <button type="button" class="transition-control focus-ring shrink-0 rounded-lg border border-border bg-transparent px-3 py-[7px] text-[12px] text-muted hover:bg-[#28243b] hover:text-text to-600:w-full" @click="forget">
        {{ copy.returning.forget }}
      </button>
    </div>

    <p v-if="status === 'loading'" :class="note">
      {{ copy.returning.loading }}
    </p>
    <p v-else-if="status === 'error'" :class="note">
      {{ copy.returning.error }}
    </p>
    <p v-else-if="!payouts" :class="note">
      {{ copy.returning.empty }}
    </p>
    <div v-else class="mt-5 grid gap-3" :class="payouts.previous ? 'grid-cols-2 to-600:grid-cols-[minmax(0,1fr)]' : 'max-w-[420px] grid-cols-[minmax(0,1fr)]'">
      <article :class="tile" data-returning-latest>
        <span class="block text-[12px] text-muted">{{ copy.returning.latest(day(payouts.latest.point.date)) }}</span>
        <strong :class="tileValue">{{ profitText(payouts.latest.received) }} <small class="font-sans text-[12px] font-normal tracking-normal text-dim">/ {{ copy.results.dayUnit }}</small></strong>
        <p class="text-[12px] leading-[1.6] text-dim">
          {{ copy.returning.latestDetails(formats.number(payouts.latest.point.rewardSatPerThDay), formats.money(payouts.latest.point.btcPriceUsd, 0)) }}
        </p>
        <!-- Under reward protection the day is received as zero; its shortfall is the protection-off figure. -->
        <RewardProtectionNote v-if="payouts.latest.profit < 0" class="mt-3" :breakeven="payouts.latest.breakeven" :body="false">
          <p class="mt-1.5" data-protection-off>
            {{ protection.returningProtected(formats.money(-payouts.latest.profit, 2, -payouts.latest.profit < 0.01 ? 4 : 2)) }} {{ protection.offOnly }}
          </p>
        </RewardProtectionNote>
      </article>
      <article v-if="payouts.previous && payouts.change !== undefined" :class="tile" data-returning-change>
        <span class="block text-[12px] text-muted">{{ copy.returning.change(day(payouts.previous.point.date)) }}</span>
        <strong :class="[tileValue, changeClass(payouts.change)]">{{ changeText(payouts.change) }}<small v-if="payouts.relative !== undefined" class="ml-2 font-sans text-[12px] font-normal tracking-normal">{{ percentText(payouts.relative) }}</small></strong>
        <p class="text-[12px] leading-[1.6] text-dim">
          {{ copy.returning.changeDetails(previousText(payouts.previous.received, payouts.change), day(payouts.previous.point.date)) }}
        </p>
      </article>
      <p v-else class="text-[12px] leading-[1.6] text-dim">
        {{ copy.returning.oneDay }}
      </p>
    </div>
  </section>
</template>
