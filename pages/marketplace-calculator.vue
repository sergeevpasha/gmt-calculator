<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { marketSnapshot } from '~/data/gomining'
import { MARKETPLACE_POSTS, MARKETPLACE_SOURCES_READ, marketplaceCopy, marketplaceSources, telegramPost } from '~/data/locales/marketplace'
import { LOCALES, REWARD_PROTECTION_PATHS } from '~/data/locales/routes'
import { AUCTION_INTERVALS, auctionPlan, convertPrice, MARKETPLACE_DEFAULTS, MAX_AUCTION_DROPS, marketplacePlan, priceInUsd, readAuction, readPrice, usdToSat } from '~/utils/marketplace'
import type { PriceUnit } from '~/utils/marketplace'
import { marketplaceCacheControl, saleDifference, salesSummary } from '~/utils/marketplaceSales'
import type { MarketplaceSale, MarketplaceSales } from '~/utils/marketplaceSales'
import { readMinerLink } from '~/utils/minerLink'
import { efficiencyLevels } from '~/utils/rewards'

const { locale, formats } = useSiteLocale()
const copy = computed(() => marketplaceCopy[locale.value])
const sources = computed(() => marketplaceSources(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// The payouts gmt.guru recorded and GoMining's latest Marketplace sales, read on the server so the page renders with
// them, and today's market for the calculator's own margin (minerDay) and GoMining's price (minerPrice).
const [{ data: market }, { data: history, error: historyError }, { data: salesFeed }] = await Promise.all([
  useFetch('/api/market', { key: 'marketplace-market', query: { for: 'page' }, deep: false, timeout: 10000 }),
  useFetch('/api/market/history', { key: 'marketplace-history', deep: false, timeout: 10000 }),
  useFetch<MarketplaceSales>('/api/marketplace/sales', { key: 'marketplace-sales', deep: false, timeout: 10000 })
])
const marketData = computed(() => market.value ?? marketSnapshot)
const points = computed(() => history.value?.points ?? [])
if (import.meta.server) {
  // The figures change when the daily cron records a payout, well within an hour. Without the payouts or a reading
  // of the sales feed, the page is rebuilt within a minute.
  useRequestEvent()?.node.res.setHeader('Cache-Control', marketplaceCacheControl(points.value.length > 0, salesFeed.value?.readAt))
}

// A link can carry the miner (?power=100&efficiency=12&discount=20). Without one the page opens with 10 TH at
// 12 W/TH and 20% off, and the browser then fills in the visitor's remembered miner.
const { minEfficiency, maxEfficiency, maxPower, readMinerInputs, minerPrice } = useInvest(() => marketData.value)
const limits = { minEfficiency: minEfficiency(), maxEfficiency: maxEfficiency(), maxPower: maxPower() }
const { efficiency, power, discount, miner, typed } = useRememberedMiner(
  { efficiency: 12, power: 10, discount: 20 },
  readMinerLink(useRoute().query, limits),
  limits,
  readMinerInputs
)
const efficiencies = efficiencyLevels(EFFICIENCY_RANGE)
const intervals = computed(() => AUCTION_INTERVALS.map(hours => ({ value: hours, label: copy.value.hoursOption(hours) })))

// The listing isn't remembered: it's one listing's price, not the visitor's miner.
const unit = ref<PriceUnit>(MARKETPLACE_DEFAULTS.unit)
const price = ref<number | ''>(MARKETPLACE_DEFAULTS.price)
const start = ref<number | ''>(MARKETPLACE_DEFAULTS.start)
const drop = ref<number | ''>(MARKETPLACE_DEFAULTS.drop)
const interval = ref(MARKETPLACE_DEFAULTS.interval)
const final = ref<number | ''>(MARKETPLACE_DEFAULTS.final)

const point = computed(() => points.value.at(-1))
const rate = computed(() => point.value?.btcPriceUsd ?? marketData.value.btcPriceUsd)
// Switching the unit converts what's typed at the record's BTC rate, so the listing stays the same listing.
function setUnit (next: PriceUnit) {
  if (next === unit.value) { return }
  const convert = (value: number | '') => typeof value === 'number' ? convertPrice(value, unit.value, rate.value) : value
  price.value = convert(price.value)
  start.value = convert(start.value)
  drop.value = convert(drop.value)
  final.value = convert(final.value)
  unit.value = next
}

const listingPrice = computed(() => readPrice(price.value, unit.value))
const goMiningUsd = computed(() => miner.value ? minerPrice(miner.value.power, miner.value.efficiency) : 0)
const plan = computed(() => miner.value && listingPrice.value !== null
  ? marketplacePlan(points.value, miner.value, marketData.value, { value: listingPrice.value, unit: unit.value }, goMiningUsd.value)
  : undefined)
const day = computed(() => plan.value?.day)
const receivesNothing = computed(() => !!plan.value && !(plan.value.perDayUsd > 0))
const protectionLink = computed(() => miner.value
  ? `${REWARD_PROTECTION_PATHS[locale.value]}?power=${miner.value.power}&efficiency=${miner.value.efficiency}&discount=${miner.value.discount}`
  : REWARD_PROTECTION_PATHS[locale.value])

const auction = computed(() => readAuction(start.value, drop.value, interval.value, final.value, unit.value))
const goMiningInUnit = computed(() => unit.value === 'sat' ? usdToSat(goMiningUsd.value, rate.value) : goMiningUsd.value)
const schedule = computed(() => auction.value && miner.value ? auctionPlan(auction.value, goMiningInUnit.value, unit.value) : undefined)

const latestSales = computed(() => salesFeed.value?.latest ?? [])
// How many sales the feed returned, which the summary is over.
const salesRead = computed(() => Object.values(salesFeed.value?.byEfficiency ?? {}).reduce((total, group) => total + group.count, 0))
const saleUsd = (sat: number) => priceInUsd(sat, 'sat', rate.value)
// Outside 12–20 W/TH GoMining has no price for the miner, so the cell shows a dash.
const saleVersus = (sale: MarketplaceSale) => {
  const difference = saleDifference(sale, rate.value, minerPrice)
  return difference === null ? '—' : versus(difference)
}
const summary = computed(() => miner.value && plan.value ? salesSummary(salesFeed.value?.byEfficiency ?? {}, miner.value.efficiency, rate.value, plan.value.goMiningPerThUsd) : undefined)

const longDay = (date: string) => formats.value.date(date, { day: 'numeric', month: 'long', year: 'numeric' })
const readTime = (iso: string) => `${formats.value.date(iso, { day: 'numeric', month: 'long', year: 'numeric' })}, ${formats.value.date(iso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} UTC`
const saleTime = (iso: string) => formats.value.date(iso, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const sat = (value: number) => copy.value.sats(formats.value.number(value, 0))
const satPerDay = (value: number) => copy.value.sats(formats.value.number(value, 2, 2))
// Below $1 a day's receipt needs five decimals to show what a small miner gets ($0.05526).
const perDayUsd = (value: number) => formats.value.money(value, value > 0 && value < 1 ? 5 : 2)
const usd = (value: number) => formats.value.money(value, 2)
const inUnit = (value: number) => unit.value === 'sat' ? sat(value) : usd(value)
const percent = (value: number) => formats.value.percent(Math.abs(value), 1)
const versus = (difference: number | null) => {
  if (difference === null) { return '' }
  const rounded = Number(difference.toFixed(3))
  return rounded < 0 ? copy.value.below(percent(difference)) : rounded > 0 ? copy.value.above(percent(difference)) : copy.value.same
}
const wholeDays = (count: number) => copy.value.days(count, formats.value.number(count, 0))
const fractionDays = (count: number) => copy.value.days(Number(count.toFixed(2)), formats.value.number(count, 2, 2))
const paybackText = (days: number | null) => days === null ? copy.value.never : wholeDays(days)
const hoursText = (count: number) => copy.value.hours(count, formats.value.number(count, 0))
const satPerTh = (value: number) => formats.value.number(value, 2, 2)
const sourcesRead = computed(() => formats.value.date(`${MARKETPLACE_SOURCES_READ}T12:00:00Z`))
const postDate = (key: keyof typeof MARKETPLACE_POSTS) => longDay(`${MARKETPLACE_POSTS[key].date}T12:00:00Z`)
const minerError = computed(() => copy.value.errors.miner(limits.minEfficiency, limits.maxEfficiency, formats.value.number(limits.maxPower, 0)))
const auctionError = computed(() => copy.value.errors.auction(formats.value.number(MAX_AUCTION_DROPS, 0)))
type Source = 'app' | 'buying' | 'secondary' | 'post4578' | 'post4644'
const quoteSource = (source: Source) => source === 'post4578' || source === 'post4644'
  ? { url: telegramPost(MARKETPLACE_POSTS[source].post), hreflang: 'en', label: copy.value.postLink(postDate(source)) }
  : { ...sources.value[source], label: source === 'app' ? copy.value.appWording : source === 'buying' ? copy.value.buyingDocs : copy.value.secondaryDocs }

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const tag = 'ml-auto rounded-full border px-2 py-px text-[11px] font-normal'
const goMiningTag = `${tag} border-[#3b3456] text-[#c2b2ff]`
const yoursTag = `${tag} border-[#2f4a40] text-[#9fdcc0]`
const cell = 'border-b border-border py-2.5 pl-3 text-right first:pl-0 first:text-left to-480:pl-1.5'
const link = 'focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text'
const tile = 'min-w-0 rounded-xl border border-border p-4'
const tileValue = 'mt-1 font-display text-[22px] font-[650] tabular-nums [overflow-wrap:anywhere]'
const heading = 'flex items-center text-[17px] font-medium'
const quote = 'mt-2 border-l-2 border-[#3b3456] pl-3 text-[14px] italic leading-[1.6] text-label'
const unitButton = 'focus-ring h-[41px] flex-1 rounded-[7px] px-3 text-[14px] transition-colors motion-reduce:transition-none'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        {{ copy.headingPrefix }} <span class="text-purple">{{ copy.heading }}</span>
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        {{ copy.intro }}
      </p>
    </section>

    <div class="grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.4fr)] items-start gap-6 to-1100:gap-[18px] to-800:grid-cols-1">
      <form :class="panel" class="space-y-6" @submit.prevent>
        <fieldset class="min-w-0 space-y-4" @input="typed" @change="typed">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.miner }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="marketplace-power"
              v-model="power"
              :label="copy.power"
              min="1"
              :max="limits.maxPower"
              step="1"
              unit="TH"
            />
            <BaseSelect id="marketplace-efficiency" v-model="efficiency" :label="copy.efficiency" :options="efficiencies" unit="W/TH" />
          </div>
          <BaseInput
            id="marketplace-discount"
            v-model="discount"
            :label="copy.discount"
            min="0"
            max="100"
            step="any"
            unit="%"
            :hint="copy.discountHint"
          />
        </fieldset>
        <fieldset class="min-w-0 space-y-4">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.listing }}
          </legend>
          <div role="group" :aria-label="copy.unit">
            <p class="mb-[9px] text-[14px] text-label" aria-hidden="true">
              {{ copy.unit }}
            </p>
            <div class="flex gap-1 rounded-[9px] border border-[#343646] bg-[#0f111a] p-1">
              <button
                v-for="option in (['usd', 'sat'] as const)"
                :key="option"
                type="button"
                :class="[unitButton, unit === option ? 'bg-[#2a2340] text-text' : 'text-muted hover:text-text']"
                :aria-pressed="unit === option"
                :data-marketplace-unit="option"
                @click="setUnit(option)"
              >
                {{ copy.units[option] }}
              </button>
            </div>
          </div>
          <BaseInput
            id="marketplace-price"
            v-model="price"
            :label="copy.price"
            min="0"
            :step="unit === 'sat' ? 1 : 'any'"
            :unit="copy.units[unit]"
            :hint="copy.priceHint(formats.money(rate, 2, 2))"
          />
        </fieldset>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="marketplace-results-title" data-marketplace-results>
          <p v-if="!miner" class="text-[14px] text-[#ffb0b6]" role="alert">
            {{ minerError }}
          </p>
          <p v-else-if="listingPrice === null" class="text-[14px] text-[#ffb0b6]" role="alert">
            {{ copy.errors.price }}
          </p>
          <p v-else-if="!plan || !day" class="text-[14px] leading-[1.6] text-muted" role="status">
            {{ historyError ? copy.errors.history : copy.errors.noRecords }}
          </p>
          <template v-else>
            <h2 id="marketplace-results-title" :class="heading">
              {{ copy.results(longDay(day.date)) }}
            </h2>
            <p class="mt-1 text-[13px] text-dim">
              {{ copy.payoutLine(satPerTh(day.point.rewardSatPerThDay), formats.money(day.point.btcPriceUsd, 2, 2)) }}
            </p>
            <dl class="mt-4 grid grid-cols-2 gap-3 to-1100:grid-cols-1" aria-live="polite">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.receivedTile }}
                </dt>
                <template v-if="receivesNothing">
                  <dd :class="tileValue" class="text-[#ffd59a]" data-marketplace-nothing>
                    {{ copy.nothing }}
                  </dd>
                  <dd class="mt-1 text-[14px] tabular-nums text-muted" data-marketplace-received-usd>
                    {{ perDayUsd(0) }} · {{ satPerDay(0) }} · {{ copy.perDay }}
                  </dd>
                </template>
                <template v-else>
                  <dd :class="tileValue" data-marketplace-received-usd>
                    {{ perDayUsd(plan.perDayUsd) }}
                  </dd>
                  <dd class="mt-1 text-[14px] tabular-nums text-muted" data-marketplace-received-sat>
                    {{ satPerDay(plan.perDaySat) }} · {{ copy.perDay }}
                  </dd>
                </template>
                <dd class="mt-1" :class="lead">
                  {{ copy.receivedHint }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.goMiningTile }}
                </dt>
                <dd :class="tileValue" data-marketplace-gomining-price>
                  {{ usd(plan.goMiningUsd) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ copy.perTh(usd(plan.goMiningPerThUsd)) }} · {{ sat(usdToSat(plan.goMiningUsd, day.point.btcPriceUsd)) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.goMiningHint }}
                </dd>
              </div>
            </dl>
            <div v-if="receivesNothing" class="mt-4 rounded-xl border border-[#5a4a2a] bg-[#2a2216] p-4" data-marketplace-protected>
              <p class="text-[14px] leading-[1.6] text-[#ffd59a]">
                {{ day.protected ? copy.nothingHint : copy.nothingEven }}
              </p>
              <p v-if="day.protected" class="mt-2 text-[14px]">
                <a :class="link" :href="protectionLink" :hreflang="LOCALES[locale].tag" data-marketplace-protection-link>{{ copy.protectionLink }}</a>
              </p>
            </div>

            <h3 class="mt-6 text-[15px] font-medium text-label">
              {{ copy.sellerTitle }}
            </h3>
            <dl class="mt-3 grid grid-cols-2 gap-3 to-1100:grid-cols-1">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.receivesTile }}
                </dt>
                <dd :class="tileValue" data-marketplace-seller-receives>
                  {{ unit === 'sat' ? sat(plan.sale.receivedSat) : usd(plan.sale.receivedUsd) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ unit === 'sat' ? usd(plan.sale.receivedUsd) : sat(plan.sale.receivedSat) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.feeLine(unit === 'sat' ? sat(plan.priceSat - plan.sale.receivedSat) : usd(plan.sale.feeUsd)) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ plan.sale.rewardDays === null ? copy.keepTile : copy.daysTile }}
                </dt>
                <template v-if="plan.sale.rewardDays === null">
                  <dd :class="tileValue" class="text-[#ffd59a]" data-marketplace-reward-days>
                    {{ copy.nothing }}
                  </dd>
                  <dd class="mt-1 text-[14px] leading-[1.6] text-muted">
                    {{ copy.keepNothing }}
                  </dd>
                </template>
                <template v-else>
                  <dd :class="tileValue" data-marketplace-reward-days>
                    {{ fractionDays(plan.sale.rewardDays) }}
                  </dd>
                  <dd v-if="plan.sale.fullPriceDays !== null" class="mt-1" :class="lead" data-marketplace-full-days>
                    {{ copy.fullPriceDays(fractionDays(plan.sale.fullPriceDays)) }}
                  </dd>
                </template>
              </div>
            </dl>

            <h3 class="mt-6 text-[15px] font-medium text-label">
              {{ copy.buyerTitle }}
            </h3>
            <dl class="mt-3 grid grid-cols-3 gap-3 to-1100:grid-cols-1">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.perThTile }}
                </dt>
                <dd :class="tileValue" data-marketplace-per-th>
                  {{ usd(plan.buy.perThUsd) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ copy.goMiningPerTh(usd(plan.goMiningPerThUsd)) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.differenceTile }}
                </dt>
                <dd :class="tileValue" data-marketplace-difference>
                  {{ versus(plan.buy.difference) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.paybackTile }}
                </dt>
                <dd :class="[tileValue, plan.buy.paybackDays === null ? 'text-[#ffd59a]' : '']" data-marketplace-payback>
                  {{ paybackText(plan.buy.paybackDays) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted" data-marketplace-gomining-payback>
                  {{ copy.goMiningPayback(paybackText(plan.buy.goMiningPaybackDays)) }}
                </dd>
              </div>
            </dl>
            <p class="mt-3 text-[14px] text-muted">
              {{ copy.buyerPays }}
            </p>
            <p class="mt-2 text-[13px] leading-[1.6] text-muted" data-marketplace-assumptions>
              {{ copy.assumptions }}
            </p>
          </template>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="marketplace-auction-title" data-marketplace-auction>
      <h2 id="marketplace-auction-title" :class="heading">
        {{ copy.auctionTitle }}
      </h2>
      <p class="mt-2 max-w-[820px] text-[14px] leading-[1.6] text-muted">
        {{ copy.auctionIntro }}
      </p>
      <div class="mt-4 grid grid-cols-4 gap-3 to-1100:grid-cols-2 to-480:grid-cols-1">
        <BaseInput
          id="marketplace-start"
          v-model="start"
          :label="copy.start"
          min="0"
          :step="unit === 'sat' ? 1 : 'any'"
          :unit="copy.units[unit]"
        />
        <BaseInput
          id="marketplace-drop"
          v-model="drop"
          :label="copy.drop"
          min="0"
          :step="unit === 'sat' ? 1 : 'any'"
          :unit="copy.units[unit]"
        />
        <BaseSelect id="marketplace-interval" v-model="interval" :label="copy.interval" :options="intervals" />
        <BaseInput
          id="marketplace-final"
          v-model="final"
          :label="copy.final"
          min="0"
          :step="unit === 'sat' ? 1 : 'any'"
          :unit="copy.units[unit]"
        />
      </div>
      <p v-if="!auction" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
        {{ auctionError }}
      </p>
      <template v-else-if="schedule">
        <p class="mt-4 text-[15px] text-text" data-marketplace-auction-drops>
          {{ copy.auctionDrops(copy.dropCount(schedule.drops, formats.number(schedule.drops, 0)), hoursText(schedule.hours)) }}
        </p>
        <p class="mt-1 text-[14px] text-muted" data-marketplace-auction-below>
          <template v-if="!schedule.firstBelow">
            {{ copy.neverBelow }}
          </template>
          <template v-else-if="schedule.firstBelow.drop === 0">
            {{ copy.startBelow }}
          </template>
          <template v-else>
            {{ copy.firstBelow(formats.number(schedule.firstBelow.drop, 0), inUnit(schedule.firstBelow.price), hoursText(schedule.firstBelow.hours)) }}
          </template>
        </p>
        <div class="focus-ring mt-3 max-h-[460px] overflow-auto" role="region" :aria-label="copy.stepsTable" tabindex="0">
          <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
            <caption class="sr-only">
              {{ copy.stepsTable }}
            </caption>
            <thead class="sticky top-0 bg-panel align-bottom text-dim">
              <tr>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.dropColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.afterColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.priceColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.receivedColumn }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="step in schedule.steps" :key="step.drop" :data-auction-drop="step.drop" :class="schedule.firstBelow?.drop === step.drop ? 'bg-[#1d2a24]' : ''">
                <th scope="row" :class="cell" class="whitespace-nowrap font-medium text-label">
                  {{ step.drop === 0 ? copy.startRow : formats.number(step.drop, 0) }}
                </th>
                <td :class="cell" class="text-muted">
                  {{ hoursText(step.hours) }}
                </td>
                <td :class="cell" class="text-text">
                  {{ inUnit(step.price) }}
                  <span v-if="schedule.firstBelow?.drop === step.drop" class="block text-[11px] text-[#9fdcc0]">{{ copy.belowMark }}</span>
                </td>
                <td :class="cell" class="text-muted">
                  {{ inUnit(step.received) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-3" :class="lead">
          {{ copy.auctionHint }}
        </p>
      </template>
      <p class="mt-2 text-[13px]">
        <a :class="link" :href="sources.auction.url" :hreflang="sources.auction.hreflang">{{ sources.auction.label }}</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="marketplace-sales-title" data-marketplace-sales>
      <h2 id="marketplace-sales-title" :class="heading">
        {{ copy.salesTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <p v-if="!salesFeed?.readAt" class="mt-2 text-[14px] text-muted" role="status">
        {{ copy.salesError }}
      </p>
      <p v-else-if="!latestSales.length" class="mt-2 text-[14px] text-muted" role="status">
        {{ copy.salesEmpty }}
      </p>
      <template v-else>
        <p class="mt-2 text-[13px] leading-[1.6] text-muted" data-marketplace-sales-read>
          {{ copy.salesIntro(readTime(salesFeed.readAt)) }}
        </p>
        <p v-if="summary && miner" class="mt-2 text-[14px] text-text" data-marketplace-sales-summary>
          {{ summary.count && summary.medianPerThUsd !== null
            ? copy.salesSummary(copy.salesCount(summary.count, formats.number(summary.count, 0), formats.number(salesRead, 0)), miner.efficiency, copy.perTh(usd(summary.medianPerThUsd)), versus(summary.difference))
            : copy.salesNone(miner.efficiency, formats.number(salesRead, 0)) }}
        </p>
        <div class="focus-ring mt-3 overflow-x-auto" role="region" :aria-label="copy.salesTable" tabindex="0">
          <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
            <caption class="sr-only">
              {{ copy.salesTable }}
            </caption>
            <thead class="align-bottom text-dim">
              <tr>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.whenColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.minerColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.salePriceColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.salePerThColumn }}
                </th>
                <th scope="col" :class="cell" class="font-normal">
                  {{ copy.versusColumn }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="sale in latestSales" :key="`${sale.at}-${sale.sat}`" data-marketplace-sale>
                <th scope="row" :class="cell" class="whitespace-nowrap font-normal text-muted">
                  <time :datetime="sale.at">{{ saleTime(sale.at) }}</time>
                </th>
                <td :class="cell" class="whitespace-nowrap text-muted">
                  {{ formats.number(sale.power, 2) }} TH · {{ formats.number(sale.efficiency, 2) }} W/TH
                </td>
                <td :class="cell" class="text-text">
                  {{ sat(sale.sat) }}
                  <span class="block text-[11px] text-dim">{{ usd(saleUsd(sale.sat)) }}</span>
                </td>
                <td :class="cell" class="text-text">
                  {{ usd(saleUsd(sale.sat) / sale.power) }}
                </td>
                <td :class="cell" class="text-muted">
                  {{ saleVersus(sale) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="marketplace-how-title">
      <h2 id="marketplace-how-title" :class="heading">
        {{ copy.howTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <div class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 to-800:grid-cols-1">
        <div class="min-w-0">
          <h3 class="text-[15px] font-medium text-label">
            {{ copy.sellTitle }}
          </h3>
          <ol class="mt-2 list-decimal space-y-1 pl-5 text-[14px] leading-[1.6] text-muted marker:text-dim">
            <li v-for="step in copy.sellSteps" :key="step">
              {{ step }}
            </li>
          </ol>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.listedQuote }}
          </blockquote>
          <p class="mt-3 text-[14px] text-muted">
            {{ copy.getgemsText }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.getgemsQuote }}
          </blockquote>
          <p class="mt-3 text-[14px] text-muted">
            {{ copy.dealText }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.dealQuote }}
          </blockquote>
          <p class="mt-3 text-[14px] text-muted">
            {{ copy.elsewhereText }}
          </p>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="sources.app.url" :hreflang="sources.app.hreflang">{{ copy.appWording }}</a>
            ·
            <a :class="link" :href="sources.buying.url" :hreflang="sources.buying.hreflang">{{ copy.buyingDocs }}</a>
          </p>
        </div>
        <div class="min-w-0">
          <h3 class="text-[15px] font-medium text-label">
            {{ copy.buyTitle }}
          </h3>
          <ol class="mt-2 list-decimal space-y-1 pl-5 text-[14px] leading-[1.6] text-muted marker:text-dim">
            <li v-for="step in copy.buySteps" :key="step">
              {{ step }}
            </li>
          </ol>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="sources.secondary.url" :hreflang="sources.secondary.hreflang">{{ copy.secondaryDocs }}</a>
          </p>
        </div>
      </div>

      <div class="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 to-800:grid-cols-1">
        <div class="min-w-0" data-marketplace-fee>
          <h3 class="text-[15px] font-medium text-label">
            {{ copy.feeTitle }}
          </h3>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ copy.feeText }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.feeQuote }}
          </blockquote>
          <p class="mt-3 text-[14px] text-muted">
            {{ copy.feeWhyText }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.feeWhyQuote }}
          </blockquote>
          <p class="mt-3 text-[14px] leading-[1.6] text-muted">
            {{ copy.feeOldText }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.feeOldQuote }}
          </blockquote>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="sources.app.url" :hreflang="sources.app.hreflang">{{ copy.appWording }}</a>
          </p>
        </div>
        <div class="min-w-0" data-marketplace-btc>
          <h3 class="text-[15px] font-medium text-label">
            {{ copy.btcTitle }}
          </h3>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ copy.btcText }}
          </p>
          <blockquote :class="quote" :cite="telegramPost(4644)" lang="en">
            {{ copy.btcQuote }}
          </blockquote>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="telegramPost(4644)" hreflang="en">{{ copy.postLink(postDate('post4644')) }}</a>
          </p>
        </div>
      </div>

      <h3 class="mt-6 text-[15px] font-medium text-label">
        {{ copy.blocksTitle }}
      </h3>
      <div class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 to-800:grid-cols-1" data-marketplace-blocks>
        <div v-for="block in copy.blocks" :key="block.title" class="min-w-0">
          <h4 class="text-[14px] font-medium text-label">
            {{ block.title }}
          </h4>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ block.text }}
          </p>
          <blockquote v-if="block.quote" :class="quote" :cite="quoteSource(block.source).url">
            {{ block.quote }}
          </blockquote>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="quoteSource(block.source).url" :hreflang="quoteSource(block.source).hreflang">{{ quoteSource(block.source).label }}</a>
          </p>
        </div>
      </div>

      <h3 class="mt-6 text-[15px] font-medium text-label">
        {{ copy.boughtTitle }}
      </h3>
      <p v-if="copy.englishPost" class="mt-2" :class="lead">
        {{ copy.englishPost }}
      </p>
      <div class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 to-800:grid-cols-1" data-marketplace-bought>
        <div v-for="item in copy.bought" :key="item.title" class="min-w-0">
          <h4 class="text-[14px] font-medium text-label">
            {{ item.title }}
          </h4>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ item.text }}
          </p>
          <blockquote :class="quote" :cite="quoteSource(item.source).url" lang="en">
            {{ item.quote }}
          </blockquote>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="quoteSource(item.source).url" hreflang="en">{{ quoteSource(item.source).label }}</a>
          </p>
        </div>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="marketplace-instant-title" data-marketplace-instant>
      <h2 id="marketplace-instant-title" :class="heading">
        {{ copy.instantTitle }}
      </h2>
      <p class="mt-2 text-[14px] leading-[1.6] text-muted">
        {{ copy.instantText }}
      </p>
      <blockquote :class="quote" :cite="telegramPost(4583)" lang="en">
        {{ copy.instantQuote }}
      </blockquote>
      <p class="mt-2 text-[13px]">
        <a :class="link" :href="telegramPost(4583)" hreflang="en">{{ copy.postLink(postDate('post4583')) }}</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="marketplace-sources-title">
      <h2 id="marketplace-sources-title" :class="heading">
        {{ copy.sourcesTitle(sourcesRead) }}
      </h2>
      <p v-if="copy.sourcesLanguage" class="mt-2" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li v-for="source in sources.list" :key="source.url" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" :hreflang="source.hreflang" :href="source.url">{{ source.label }}</a>
        </li>
        <li v-for="key in (['post4644', 'post4578', 'post4583'] as const)" :key="key" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" hreflang="en" :href="telegramPost(MARKETPLACE_POSTS[key].post)">{{ copy.postLink(postDate(key)) }}</a>
        </li>
      </ul>
    </section>
  </div>
</template>
