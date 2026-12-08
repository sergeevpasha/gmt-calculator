<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import type { MarketData } from '~/data/gomining'

const { copy, formats, locale } = useSiteLocale()

// `priceIsPayoutRate` is true when the price shown is GoMining's own payout rate, so the tile need not quote it twice.
const props = defineProps<{ market: MarketData, btcPrice: number, priceLabel: string, priceIsPayoutRate: boolean, live: boolean }>()
const { energyBonus, maxEfficiency } = useInvest(() => props.market)

const money = (value: number, digits = 2) => formats.value.money(value, digits)
const number = (value: number, digits = 2) => formats.value.number(value, digits)
const stamp = (value: string) => formats.value.date(value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) + ' UTC'

const electricityPerWatt = computed(() => props.market.kwhPriceUsd * 24 / 1000)
// What one TH is worth at each supported efficiency, straight from GoMining's valuation steps.
const energyBonuses = computed(() => Array.from({ length: maxEfficiency() - props.market.referenceEfficiency + 1 }, (_, index) => {
  const efficiency = props.market.referenceEfficiency + index
  return { efficiency, bonus: energyBonus(efficiency) }
}))

// GoMining's 365-day average payout against today's. Every return on this page is built from today's
// rate, so this says whether today is running hot or cold. normalizeMarket falls back to today's figure
// when the API omits the yearly total, which is the one case where there is nothing to compare against.
const averagePayout = computed(() => {
  const today = props.market.rewardUsdPerThDay
  const average = props.market.averageRewardUsdPerThDay
  if (!average || average === today) {
    return null
  }
  return { average, above: today >= average, deltaPercent: Math.abs((today / average - 1) * 100) }
})

const endpoints = computed(() => [
  { label: copy.value.sources.endpointPayout, value: 'POST api.gomining.com/api/nft-income-aggregation/get-last' },
  { label: copy.value.sources.endpointPrices, value: 'GET api.gomining.com/api/nft-collection/find-all-generative' },
  { label: copy.value.sources.endpointUpgrades, value: 'POST api.gomining.com/api/nft/get-upgrade-rate' },
  { label: copy.value.sources.endpointBitcoin, value: 'GET api.coingecko.com/api/v3/simple/price' }
])
const tileValue = 'mb-2 mt-[7px] block font-display text-[20px] font-[650] tracking-[-.5px] tabular-nums [overflow-wrap:anywhere] to-480:text-[18px]'
const tileText = 'text-[12px] leading-[1.6] text-dim'
const headingClass = 'mb-2.5 text-[12px] font-[550] text-label'
const summaryClass = 'focus-ring flex cursor-pointer list-none items-center gap-2 text-[12px] text-muted hover:text-text [&::-webkit-details-marker]:hidden'
const chevronClass = 'h-[15px] w-[15px] [transition:transform_.2s] group-open:rotate-180 motion-reduce:transition-none'
const thFirst = 'sticky top-0 border-b border-border bg-panel pb-1.5 text-left font-normal text-dim'
const thRest = 'sticky top-0 border-b border-border bg-panel pb-1.5 text-right font-normal text-dim'
const tdFirst = 'border-b border-[#22252f] px-0 py-[5px] text-label'
const tdRest = 'border-b border-[#22252f] px-0 py-[5px] text-right text-muted'
const listClass = 'm-0 flex list-none flex-col gap-[11px] p-0'
const listLabel = 'mb-1 block text-[12px] text-muted'
const listCode = 'block font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[11px] leading-[1.55] text-[#b9aee0] [overflow-wrap:anywhere]'
</script>
<template>
  <section class="mt-6 rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]" aria-labelledby="sources-title">
    <div class="flex items-center gap-[13px] to-800:flex-wrap">
      <span class="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-[#202030] text-[#ada1cc] to-480:hidden"><AppIcon name="info" class="h-5 w-5" /></span>
      <div class="min-w-0 flex-1">
        <h2 id="sources-title" class="text-[14px] font-[550]">
          {{ copy.sources.title }}
        </h2>
        <p class="mt-1 text-[12px] text-dim">
          {{ copy.sources.intro }}
        </p>
      </div>
      <span class="flex shrink-0 items-center gap-1.5 text-[12px] to-800:w-full" :class="live ? 'text-green' : 'text-dim'"><span class="inline-block h-[5px] w-[5px] shrink-0 rounded-[50%]" :class="live ? 'bg-green' : 'bg-[#9d8fc1]'" />{{ live ? copy.sources.live : copy.sources.snapshot }} · {{ stamp(market.fetchedAt) }}</span>
    </div>

    <div class="mt-5 grid grid-cols-3 gap-3 to-1100:grid-cols-2 to-480:grid-cols-1">
      <article class="min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]">
        <span class="block text-[12px] text-muted">{{ copy.sources.pool }}</span>
        <strong :class="tileValue">{{ number(market.rewardSatPerThDay) }} <small class="font-sans text-[12px] font-normal tracking-normal text-dim">sat / TH</small></strong>
        <p :class="tileText">
          {{ copy.sources.poolDetails(money(market.rewardUsdPerThDay, 6), stamp(market.incomeDate)) }}
        </p>
      </article>
      <article class="min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]">
        <span class="block text-[12px] text-muted">{{ copy.sources.bitcoin }}</span>
        <strong :class="tileValue">{{ money(btcPrice) }}</strong>
        <p :class="tileText">
          {{ priceLabel }}.<span v-if="!priceIsPayoutRate"> {{ copy.sources.bitcoinDetails(money(market.btcPriceUsd)) }}</span>
        </p>
      </article>
      <article class="min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]">
        <span class="block text-[12px] text-muted">{{ copy.sources.electricity }}</span>
        <strong :class="tileValue">{{ money(market.kwhPriceUsd, 3) }} <small class="font-sans text-[12px] font-normal tracking-normal text-dim">/ kWh</small></strong>
        <p :class="tileText">
          {{ copy.sources.electricityDetails(money(electricityPerWatt, 4), market.referenceEfficiency, money(electricityPerWatt * market.referenceEfficiency, 4)) }}
        </p>
      </article>
      <article class="min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]">
        <span class="block text-[12px] text-muted">{{ copy.sources.service }}</span>
        <strong :class="tileValue">{{ money(market.serviceUsdPerThDay, 4) }} <small class="font-sans text-[12px] font-normal tracking-normal text-dim">{{ copy.sources.day }}</small></strong>
        <p :class="tileText">
          {{ copy.sources.serviceDetails }}
        </p>
      </article>
      <article class="min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]">
        <span class="block text-[12px] text-muted">{{ copy.sources.basePrice }}</span>
        <strong :class="tileValue">{{ money(market.basePriceUsd) }} <small class="font-sans text-[12px] font-normal tracking-normal text-dim">/ 1 TH</small></strong>
        <p :class="tileText">
          {{ copy.sources.basePriceDetails(market.miners.some(miner => miner.power === 1), market.referenceEfficiency, market.ladders.map(l => l.efficiency).join(', ')) }}
        </p>
      </article>
      <article class="min-w-0 rounded-xl border border-border bg-[#0f111a80] px-[17px] py-[15px]">
        <span class="block text-[12px] text-muted">{{ copy.sources.average }}</span>
        <strong v-if="averagePayout" :class="tileValue">{{ averagePayout.above ? '+' : '−' }}{{ number(averagePayout.deltaPercent, 1) }}<small class="font-sans text-[12px] font-normal tracking-normal text-dim">%</small></strong>
        <strong v-else :class="tileValue">{{ money(market.rewardUsdPerThDay, 6) }} <small class="font-sans text-[12px] font-normal tracking-normal text-dim">{{ copy.sources.day }}</small></strong>
        <p v-if="averagePayout" :class="tileText">
          {{ copy.sources.averageDetails(money(averagePayout.average, 6), averagePayout.above) }}
        </p>
        <p v-else :class="tileText">
          {{ copy.sources.averageEmpty }}
        </p>
      </article>
    </div>

    <details class="group mt-[18px] border-t border-border pt-[15px]">
      <summary :class="summaryClass">
        <AppIcon name="chevron" :class="chevronClass" />{{ copy.sources.expand }}
      </summary>
      <div class="mt-[18px] grid grid-cols-3 gap-[26px] to-1100:grid-cols-2 to-1100:gap-[22px] to-480:grid-cols-1">
        <div>
          <h3 :class="headingClass">
            {{ copy.sources.priceList(market.referenceEfficiency) }}
          </h3>
          <div class="max-h-[260px] overflow-y-auto">
            <table class="w-full border-collapse text-[12px] tabular-nums">
              <thead>
                <tr>
                  <th scope="col" :class="thFirst">
                    {{ copy.nft.power }}
                  </th>
                  <th scope="col" :class="thRest">
                    {{ copy.sources.price }}
                  </th>
                  <th scope="col" :class="thRest">
                    {{ copy.sources.perTh }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="miner in market.miners" :key="miner.power">
                  <td :class="tdFirst">
                    {{ number(miner.power) }} TH
                  </td>
                  <td :class="tdRest">
                    {{ money(miner.priceUsd) }}
                  </td>
                  <td :class="tdRest">
                    {{ money(miner.priceUsd / miner.power) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <h3 :class="headingClass">
            {{ copy.sources.value }}
          </h3>
          <table class="w-full border-collapse text-[12px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" :class="thFirst">
                  W / TH
                </th>
                <th scope="col" :class="thRest">
                  {{ copy.sources.valueVs(market.referenceEfficiency) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in energyBonuses" :key="row.efficiency">
                <td :class="tdFirst">
                  {{ row.efficiency }} W / TH
                </td>
                <td :class="tdRest">
                  {{ row.bonus === 0 ? copy.sources.basis : money(row.bonus, 3) }}
                </td>
              </tr>
            </tbody>
          </table>
          <h3 :class="[headingClass, 'mt-[22px]']">
            {{ copy.sources.upgradeCost }}
          </h3>
          <table class="w-full border-collapse text-[12px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" :class="thFirst">
                  {{ copy.sources.to }}
                </th>
                <th scope="col" :class="thRest">
                  {{ copy.sources.perTh }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="step in market.efficiencyUpgradeSteps" :key="step.toLevel">
                <td :class="tdFirst">
                  {{ step.toLevel }} W / TH
                </td>
                <td :class="tdRest">
                  {{ money(step.priceUsd, 3) }}
                </td>
              </tr>
            </tbody>
          </table>
          <h3 :class="[headingClass, 'mt-[22px]']">
            {{ copy.sources.endpoints }}
          </h3>
          <ul :class="listClass">
            <li v-for="endpoint in endpoints" :key="endpoint.value">
              <span :class="listLabel">{{ endpoint.label }}</span><code :class="listCode">{{ endpoint.value }}</code>
            </li>
          </ul>
        </div>
        <div>
          <h3 :class="headingClass">
            {{ copy.sources.formulas }}
          </h3>
          <ul :class="listClass">
            <li><span :class="listLabel">{{ copy.sources.electricityDaily }}</span><code :class="listCode">{{ copy.sources.formulaElectricity(money(market.kwhPriceUsd, 3), locale === 'en' ? '1000' : formats.number(1000, 0)) }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.serviceDaily }}</span><code :class="listCode">{{ copy.sources.formulaService(money(market.serviceUsdPerThDay, 4)) }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.formulaRewardTitle }}</span><code :class="listCode">{{ copy.sources.formulaReward(number(market.rewardSatPerThDay), formats.number(100000000, 0)) }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.formulaProfitTitle }}</span><code :class="listCode">{{ copy.sources.formulaProfit }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.formulaPriceTitle }}</span><code :class="listCode">{{ copy.sources.formulaPrice(market.ladders.map(l => l.efficiency).join('/')) }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.formulaRoiTitle }}</span><code :class="listCode">{{ copy.sources.formulaRoi }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.formulaPaybackTitle }}</span><code :class="listCode">{{ copy.sources.formulaPayback }}</code></li>
            <li><span :class="listLabel">{{ copy.sources.formulaUpgradeTitle }}</span><code :class="listCode">{{ copy.sources.formulaUpgrade }}</code></li>
          </ul>
        </div>
      </div>
    </details>
  </section>
</template>
