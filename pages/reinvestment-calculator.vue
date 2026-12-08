<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { GOMINING_DOCS } from '~/data/faq'
import { marketSnapshot } from '~/data/gomining'
import { efficiencyLevels } from '~/utils/rewards'
import { projectReinvestment } from '~/utils/reinvestment'

usePageMeta(
  'GoMining TH reinvestment calculator',
  'Compare reinvesting GoMining Bitcoin rewards into more TH with taking payouts. Estimate your mining power, daily rewards and total payouts over one or two years.'
)

const { data } = await useFetch('/api/market', { deep: false, timeout: 10000 })
const market = computed(() => data.value ?? marketSnapshot)
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

const startingChoice = ref(0)
const power = ref<number | ''>(100)
const budget = ref<number | ''>(1000)
const efficiency = ref(EFFICIENCY_RANGE.min)
const discount = ref<number | ''>(25)
const reinvestPercent = ref<number | ''>(50)
const intervalDays = ref(7)
const horizonDays = ref(365)
const startingOptions = [{ value: 0, label: 'Existing mining power' }, { value: 1, label: 'Purchase budget' }]
const intervalOptions = [{ value: 1, label: 'Daily' }, { value: 7, label: 'Every 7 days' }, { value: 30, label: 'Every 30 days' }]
const horizonOptions = [{ value: 365, label: '1 year (365 days)' }, { value: 730, label: '2 years (730 days)' }]
const efficiencies = efficiencyLevels(EFFICIENCY_RANGE)
const { maxPower, cheapestTerahash } = useInvest(() => market.value)

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const hashpower = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
function usd (value: number) {
  if (value !== 0 && Math.abs(value) < 0.01) {
    return value < 0 ? '<$0.01 loss' : '<$0.01'
  }
  return money.format(value)
}

const isPercent = (value: number | '') => value !== '' && Number.isFinite(value) && value >= 0 && value <= 100
const error = computed(() => {
  if (startingChoice.value === 0 && (!Number.isFinite(power.value) || Number(power.value) < 0.01 || Number(power.value) > maxPower())) {
    return `Enter starting power between 0.01 and ${maxPower()} TH.`
  }
  if (startingChoice.value === 1 && (!Number.isFinite(budget.value) || Number(budget.value) <= 0)) {
    return 'Enter a positive purchase budget.'
  }
  if (!isPercent(discount.value) || !isPercent(reinvestPercent.value)) {
    return 'Enter a maintenance discount and a reinvestment share from 0 to 100%.'
  }
  return ''
})

const projection = computed(() => error.value
  ? null
  : projectReinvestment(market.value, {
    starting: startingChoice.value === 0 ? { power: Number(power.value) } : { budget: Number(budget.value) },
    efficiency: efficiency.value,
    discount: Number(discount.value),
    reinvestPercent: Number(reinvestPercent.value),
    intervalDays: intervalDays.value,
    horizonDays: horizonDays.value
  }))
const end = computed(() => projection.value?.timeline.at(-1))
const payoutDate = computed(() => new Date(market.value.incomeDate).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' }))

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const cell = 'border-b border-border px-2 py-2.5 text-right first:pl-0 first:text-left last:pr-0 to-480:px-1'
const note = 'text-[13px] leading-[1.65] text-muted'
const link = 'focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <header class="mb-7">
      <h1 class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        GoMining <span class="text-purple">TH reinvestment</span> calculator
      </h1>
      <p class="mt-3 max-w-[670px] text-[16px] leading-[1.65] text-muted">
        See how buying more mining power with your Bitcoin rewards changes what you earn and what you keep.
      </p>
    </header>

    <div class="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)] items-start gap-6 to-1100:gap-[18px] to-800:grid-cols-1">
      <form :class="panel" @submit.prevent>
        <h2 class="mb-4 text-[17px] font-medium">
          Your reinvestment plan
        </h2>
        <div class="grid grid-cols-2 gap-x-3 gap-y-4">
          <div class="col-span-full">
            <BaseSelect id="reinvestment-start" v-model="startingChoice" label="Start with" :options="startingOptions" />
          </div>
          <BaseInput
            v-if="startingChoice === 0"
            id="reinvestment-power"
            v-model="power"
            label="Starting power"
            min="0.01"
            :max="maxPower()"
            step="any"
            unit="TH"
          />
          <BaseInput
            v-else
            id="reinvestment-budget"
            v-model="budget"
            label="Starting budget"
            min="0.01"
            step="any"
            unit="USD"
          />
          <BaseSelect id="reinvestment-efficiency" v-model="efficiency" label="Efficiency" :options="efficiencies" unit="W/TH" />
          <BaseInput
            id="reinvestment-discount"
            v-model="discount"
            label="Maintenance discount"
            min="0"
            max="100"
            step="any"
            unit="%"
          />
          <BaseInput
            id="reinvestment-share"
            v-model="reinvestPercent"
            label="Reward to reinvest"
            min="0"
            max="100"
            step="any"
            unit="%"
          />
          <BaseSelect id="reinvestment-frequency" v-model="intervalDays" label="Buy more TH" :options="intervalOptions" />
          <BaseSelect id="reinvestment-horizon" v-model="horizonDays" label="Time period" :options="horizonOptions" />
        </div>
      </form>

      <section :class="panel" aria-labelledby="reinvestment-results">
        <h2 id="reinvestment-results" class="font-display text-[20px] font-[650] tracking-[-.35px]">
          Reinvestment comparison
        </h2>
        <p v-if="error" class="mt-3 text-[14px] text-[#f3a2aa]" role="status">
          {{ error }}
        </p>
        <p v-else-if="projection && !projection.miner.power" :class="['mt-3', note]" role="status">
          A 1 TH miner at {{ efficiency }} W/TH costs about {{ usd(cheapestTerahash(efficiency).price) }}. Increase the starting budget to see a comparison.
        </p>
        <template v-else-if="projection && end">
          <p :class="['mt-2', note]">
            Starting with <strong class="font-medium text-label">{{ hashpower.format(projection.miner.power) }} TH</strong> at {{ usd(projection.pricePerTh) }} per TH.
            <template v-if="startingChoice === 1">
              Estimated miner cost {{ usd(projection.miner.price) }}.
            </template>
          </p>
          <p v-if="projection.miner.profit < 0" :class="['mt-2', note]">
            Maintenance exceeds rewards by {{ usd(-projection.miner.profit * horizonDays) }} over {{ horizonDays }} days. There is no payout to reinvest.
          </p>
          <div class="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
            <span class="flex items-center gap-2 text-[#cbb0ff]"><span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> With reinvestment (top)</span>
            <span class="flex items-center gap-2 text-muted"><span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> Without reinvestment (bottom)</span>
          </div>
          <div class="mt-2 overflow-x-auto">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <caption class="sr-only">
                Estimated mining power, daily net reward, and cumulative payouts with and without reinvestment
              </caption>
              <thead>
                <tr class="text-muted">
                  <th scope="col" :class="[cell, 'font-medium']">
                    Day
                  </th>
                  <th scope="col" :class="[cell, 'font-medium']">
                    Power (TH)
                  </th>
                  <th scope="col" :class="[cell, 'font-medium']">
                    Net per day
                  </th>
                  <th scope="col" :class="[cell, 'font-medium']">
                    Total paid out
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in projection.timeline" :key="row.day" class="last:bg-[#a68aff0b]">
                  <th scope="row" :class="[cell, 'font-medium text-label']">
                    {{ row.day === 0 ? 'Start' : row.day }}
                  </th>
                  <td :class="cell">
                    <span class="block text-[#cbb0ff]"><span class="sr-only">With reinvestment:</span> {{ hashpower.format(row.withReinvestment.power) }}</span>
                    <span class="block text-muted"><span class="sr-only">Without reinvestment:</span> {{ hashpower.format(row.withoutReinvestment.power) }}</span>
                  </td>
                  <td :class="cell">
                    <span class="block text-[#cbb0ff]"><span class="sr-only">With reinvestment:</span> {{ usd(row.withReinvestment.dailyNetUsd) }}</span>
                    <span class="block text-muted"><span class="sr-only">Without reinvestment:</span> {{ usd(row.withoutReinvestment.dailyNetUsd) }}</span>
                  </td>
                  <td :class="cell">
                    <span class="block text-[#cbb0ff]"><span class="sr-only">With reinvestment:</span> {{ usd(row.withReinvestment.paidOutUsd) }}</span>
                    <span class="block text-muted"><span class="sr-only">Without reinvestment:</span> {{ usd(row.withoutReinvestment.paidOutUsd) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p :class="['mt-3', note]">
            Daily net reward is the amount after maintenance at the power shown. Total paid out excludes rewards set aside for the next purchase.
            <template v-if="end.withReinvestment.pendingUsd > 0">
              At day {{ end.day }}, {{ usd(end.withReinvestment.pendingUsd) }} is set aside for the next purchase.
            </template>
          </p>
        </template>
      </section>
    </div>

    <section :class="[panel, 'mt-6']" aria-labelledby="reinvestment-assumptions">
      <h2 id="reinvestment-assumptions" class="mb-2 text-[17px] font-medium">
        What the estimate assumes
      </h2>
      <p :class="note">
        This estimate holds the latest available mining reward, Bitcoin price, catalog price per TH and maintenance fees fixed for the full period. Actual rewards, prices and fees can change. The {{ market.source === 'live' ? 'latest' : 'saved' }} reward reading is from <time :datetime="market.incomeDate">{{ payoutDate }}</time> UTC.
      </p>
      <p :class="['mt-2', note]">
        Each scheduled purchase buys fractional TH at the starting miner’s catalog price per TH and earns rewards from the following day. The model excludes automatic reinvestment minimums, miner eligibility rules, bonuses and withdrawal fees.
        <a :href="GOMINING_DOCS.rewards + '#reward-reinvestment'" :class="link">GoMining’s reinvestment rules</a>
      </p>
    </section>
  </div>
</template>
