<script setup lang="ts">
import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'

const { data } = await useFetch('/api/market/prices', { key: 'market-prices', deep: false })
const levels = computed(() => Object.keys(data.value?.pricesUsdPerTh ?? {}).map(Number))
const ladders = computed(() => data.value?.ladders ?? [])
const history = computed(() => [...(data.value?.history ?? [])].reverse())
const catalog = computed(() => {
  const bySize = new Map<number, Partial<Record<number, number>>>()
  for (const { efficiency, presets } of ladders.value) {
    for (const { power, priceUsd } of presets) {
      const prices = bySize.get(power) ?? {}
      prices[efficiency] = priceUsd
      bySize.set(power, prices)
    }
  }
  return [...bySize].sort(([a], [b]) => a - b)
})
const listedAtOneTh = computed(() => new Set(ladders.value
  .filter(ladder => ladder.presets.some(preset => preset.power === 1))
  .map(ladder => ladder.efficiency)))

if (import.meta.server) {
  const cacheControl = data.value?.source === 'daily' && data.value.history ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL
  useRequestEvent()?.node.res.setHeader('Cache-Control', cacheControl)
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const number = new Intl.NumberFormat('en-US')
const money = (value?: number) => value === undefined ? '–' : currency.format(value)
const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
})
const title = computed(() => data.value ? `GoMining price per TH (${day(data.value.date)})` : 'GoMining price per TH')
usePageMeta(title, 'Compare GoMining’s price for 1 TH from 12 to 20 W/TH, see the miner sizes GoMining sells and browse daily prices in USD.')

const panel = 'min-w-0 rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]'
const th = 'whitespace-nowrap border-b border-border bg-panel py-2 pl-3 text-right font-normal text-dim first:pl-0 first:text-left'
const td = 'whitespace-nowrap border-b border-[#22252f] py-[7px] pl-3 text-right first:pl-0 first:text-left'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 from-1600:mb-10 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:text-[28px] to-480:tracking-[-1.2px]">
        GoMining <span class="text-purple">price per TH</span>
      </h1>
      <p v-if="data" class="mt-[11px] text-[16px] leading-[1.6] text-muted">
        Catalog prices as of <time :datetime="data.date" class="text-label">{{ day(data.date) }}</time> UTC.
      </p>
      <p v-if="data?.source === 'snapshot'" class="mt-1 text-[13px] leading-[1.6] text-dim">
        Showing the saved catalog while the daily reading is unavailable.
      </p>
    </section>

    <template v-if="data">
      <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6 to-800:grid-cols-1">
        <section :class="panel" aria-labelledby="price-title">
          <h2 id="price-title" class="text-[14px] font-[550]">
            Price of 1 TH
          </h2>
          <p class="mb-3 mt-1 text-[12px] leading-[1.6] text-dim">
            Estimates use the same GoMining price ladders and valuation rates as the <a href="/" class="focus-ring text-purple underline underline-offset-[3px] hover:text-text">calculator</a>.
          </p>
          <table class="w-full border-collapse text-[13px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" :class="th">
                  Efficiency
                </th>
                <th scope="col" :class="th">
                  Price (USD)
                </th>
                <th scope="col" :class="th">
                  Basis
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="level in levels" :key="level">
                <th scope="row" :class="td" class="font-normal text-label">
                  {{ level }} W/TH
                </th>
                <td :class="td" class="font-medium">
                  {{ money(data.pricesUsdPerTh[level]) }}
                </td>
                <td :class="[td, listedAtOneTh.has(level) ? 'text-green' : 'text-dim']">
                  {{ listedAtOneTh.has(level) ? 'Listed' : 'Estimated' }}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section :class="panel" aria-labelledby="catalog-title">
          <h2 id="catalog-title" class="text-[14px] font-[550]">
            Listed miner sizes
          </h2>
          <p class="mb-3 mt-1 text-[12px] leading-[1.6] text-dim">
            GoMining’s listed price in USD for the whole miner at each available efficiency.
          </p>
          <div class="focus-ring max-h-[334px] overflow-auto" role="region" aria-labelledby="catalog-title" tabindex="0">
            <table class="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
              <thead class="sticky top-0">
                <tr>
                  <th scope="col" :class="th">
                    Miner size
                  </th>
                  <th v-for="ladder in ladders" :key="ladder.efficiency" scope="col" :class="th">
                    {{ ladder.efficiency }} W/TH
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="[power, prices] in catalog" :key="power">
                  <th scope="row" :class="td" class="font-normal text-label">
                    {{ number.format(power) }} TH
                  </th>
                  <td v-for="ladder in ladders" :key="ladder.efficiency" :class="td">
                    {{ money(prices[ladder.efficiency]) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section :class="panel" class="mt-6" aria-labelledby="history-title">
        <h2 id="history-title" class="text-[14px] font-[550]">
          Price history
        </h2>
        <template v-if="history.length > 1">
          <p class="mb-3 mt-1 text-[12px] leading-[1.6] text-dim">
            Daily readings for 1 TH in USD, by efficiency.
          </p>
          <div class="focus-ring max-h-[340px] overflow-auto" role="region" aria-labelledby="history-title" tabindex="0">
            <table class="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
              <thead class="sticky top-0 z-10">
                <tr>
                  <th scope="col" :class="th" class="sticky left-0 pr-3">
                    Date (UTC)
                  </th>
                  <th v-for="level in levels" :key="level" scope="col" :class="th">
                    {{ level }} W/TH
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="point in history" :key="point.date">
                  <th scope="row" :class="td" class="sticky left-0 bg-panel pr-3 font-normal text-label">
                    <time :datetime="point.date">{{ day(point.date) }}</time>
                  </th>
                  <td v-for="level in levels" :key="level" :class="td">
                    {{ money(point.pricesUsdPerTh[level]) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <p v-else class="mt-1 text-[12px] leading-[1.6] text-dim">
          {{ data.history ? 'Price history appears after two daily readings.' : 'Price history is temporarily unavailable.' }}
        </p>
      </section>
    </template>

    <p v-else :class="panel" class="text-[14px] leading-[1.7] text-muted">
      GoMining prices are temporarily unavailable.
    </p>
  </div>
</template>
