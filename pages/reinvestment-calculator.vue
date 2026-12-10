<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { GOMINING_DOCS } from '~/data/faq'
import { marketSnapshot } from '~/data/gomining'
import { reinvestmentCopy } from '~/data/locales/reinvestment'
import { getReinvestmentLocale } from '~/data/locales/routes'
import { efficiencyLevels } from '~/utils/rewards'
import { projectReinvestment } from '~/utils/reinvestment'

const { locale, formats } = useSiteLocale()
const copy = computed(() => reinvestmentCopy[getReinvestmentLocale(locale.value)])
const localizedRulesUrls: Partial<Record<typeof locale.value, string>> = {
  es: 'https://docs.gomining.com/es/product/miners/rewards#reinversi%C3%B3n-de-recompensas',
  pt: 'https://docs.gomining.com/pt-BR/product/miners/rewards#reinvestimento-de-recompensas'
}
const rulesUrl = computed(() => localizedRulesUrls[locale.value] ?? GOMINING_DOCS.rewards + '#reward-reinvestment')
usePageMeta(() => copy.value.title, () => copy.value.description)

const { data } = await useFetch('/api/market', { deep: false, timeout: 10000 })
const market = computed(() => data.value ?? marketSnapshot)
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

const startingChoice = ref(0)
const power = ref<number | string>(100)
const budget = ref<number | string>(1000)
const efficiency = ref(EFFICIENCY_RANGE.min)
const discount = ref<number | string>(25)
const reinvestPercent = ref<number | string>(50)
const intervalDays = ref(7)
const horizonDays = ref(365)
const startingOptions = computed(() => [0, 1].map((value, i) => ({ value, label: copy.value.startingOptions[i] })))
const intervalOptions = computed(() => [1, 7, 30].map((value, i) => ({ value, label: copy.value.intervalOptions[i] })))
const horizonOptions = computed(() => [365, 730].map((value, i) => ({ value, label: copy.value.horizonOptions[i] })))
const efficiencies = efficiencyLevels(EFFICIENCY_RANGE)
const { maxPower, cheapestTerahash } = useInvest(() => market.value)

function usd (value: number) {
  if (value !== 0 && Math.abs(value) < 0.01) {
    const cent = formats.value.money(0.01)
    return value < 0 ? copy.value.subcentLoss(cent) : `<${cent}`
  }
  return formats.value.money(value)
}

const isPercent = (value: number | string) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
const error = computed(() => {
  if (startingChoice.value === 0 && (!Number.isFinite(power.value) || Number(power.value) < 0.01 || Number(power.value) > maxPower())) {
    return copy.value.powerError(formats.value.number(0.01), formats.value.number(maxPower()))
  }
  if (startingChoice.value === 1 && (!Number.isFinite(budget.value) || Number(budget.value) <= 0)) {
    return copy.value.budgetError
  }
  if (!isPercent(discount.value) || !isPercent(reinvestPercent.value)) {
    return copy.value.percentError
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
const payoutDate = computed(() => formats.value.date(market.value.incomeDate, { dateStyle: 'medium' }))

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const cell = 'border-b border-border px-2 py-2.5 text-right first:pl-0 first:text-left last:pr-0 to-480:px-1'
const note = 'text-[13px] leading-[1.65] text-muted'
const link = 'focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <header class="mb-7">
      <h1 class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        {{ copy.headingPrefix }}<span class="text-purple">{{ copy.headingHighlight }}</span>{{ copy.headingSuffix }}
      </h1>
      <p class="mt-3 max-w-[670px] text-[16px] leading-[1.65] text-muted">
        {{ copy.intro }}
      </p>
    </header>

    <div class="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)] items-start gap-6 to-1100:gap-[18px] to-800:grid-cols-1">
      <form :class="panel" @submit.prevent>
        <h2 class="mb-4 text-[17px] font-medium">
          {{ copy.plan }}
        </h2>
        <div class="grid grid-cols-2 gap-x-3 gap-y-4">
          <div class="col-span-full">
            <BaseSelect id="reinvestment-start" v-model="startingChoice" :label="copy.startWith" :options="startingOptions" />
          </div>
          <BaseInput
            v-if="startingChoice === 0"
            id="reinvestment-power"
            v-model="power"
            :label="copy.power"
            min="0.01"
            :max="maxPower()"
            preserve-invalid
            step="any"
            unit="TH"
            class="!pr-10"
          />
          <BaseInput
            v-else
            id="reinvestment-budget"
            v-model="budget"
            :label="copy.budget"
            min="0.01"
            preserve-invalid
            step="any"
            unit="USD"
            class="!pr-12"
          />
          <BaseSelect
            id="reinvestment-efficiency"
            v-model="efficiency"
            :label="copy.efficiency"
            :options="efficiencies"
            unit="W/TH"
            class="!pr-9"
          />
          <BaseInput
            id="reinvestment-discount"
            v-model="discount"
            :label="copy.discount"
            min="0"
            max="100"
            preserve-invalid
            step="any"
            unit="%"
            class="!pr-9"
          />
          <BaseInput
            id="reinvestment-share"
            v-model="reinvestPercent"
            :label="copy.share"
            min="0"
            max="100"
            preserve-invalid
            step="any"
            unit="%"
            class="!pr-9"
          />
          <div class="col-span-full grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-2 gap-y-4">
            <BaseSelect id="reinvestment-frequency" v-model="intervalDays" :label="copy.frequency" :options="intervalOptions" />
            <BaseSelect id="reinvestment-horizon" v-model="horizonDays" :label="copy.horizon" :options="horizonOptions" class="!pr-9" />
          </div>
        </div>
      </form>

      <section :class="panel" aria-labelledby="reinvestment-results">
        <h2 id="reinvestment-results" class="font-display text-[20px] font-[650] tracking-[-.35px]">
          {{ copy.comparison }}
        </h2>
        <p v-if="error" class="mt-3 text-[14px] text-[#f3a2aa]" role="status">
          {{ error }}
        </p>
        <p v-else-if="projection && !projection.miner.power" :class="['mt-3', note]" role="status">
          {{ copy.lowBudget(formats.number(efficiency), usd(cheapestTerahash(efficiency).price)) }}
        </p>
        <template v-else-if="projection && end">
          <p :class="['mt-2', note]">
            {{ copy.startingSummary(formats.number(projection.miner.power), usd(projection.pricePerTh)) }}
            <template v-if="startingChoice === 1">
              {{ copy.minerCost(usd(projection.miner.price)) }}
            </template>
          </p>
          <p v-if="projection.miner.profit < 0" :class="['mt-2', note]">
            {{ copy.loss(usd(-projection.miner.profit * horizonDays), formats.number(horizonDays)) }}
          </p>
          <div class="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
            <span class="flex items-center gap-2 text-[#cbb0ff]"><span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> {{ copy.withLegend }}</span>
            <span class="flex items-center gap-2 text-muted"><span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> {{ copy.withoutLegend }}</span>
          </div>
          <div class="mt-2 overflow-x-auto">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <caption class="sr-only">
                {{ copy.caption }}
              </caption>
              <thead>
                <tr class="text-muted">
                  <th scope="col" :class="[cell, 'font-medium']">
                    {{ copy.day }}
                  </th>
                  <th scope="col" :class="[cell, 'font-medium']">
                    {{ copy.tablePower }}
                  </th>
                  <th scope="col" :class="[cell, 'font-medium']">
                    {{ copy.tableNet }}
                  </th>
                  <th scope="col" :class="[cell, 'font-medium']">
                    {{ copy.tablePayout }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in projection.timeline" :key="row.day" class="last:bg-[#a68aff0b]">
                  <th scope="row" :class="[cell, 'font-medium text-label']">
                    {{ row.day === 0 ? copy.start : formats.number(row.day) }}
                  </th>
                  <td :class="cell">
                    <span class="block text-[#cbb0ff]"><span class="sr-only">{{ copy.withReinvestment }}:</span> {{ formats.number(row.withReinvestment.power) }}</span>
                    <span class="block text-muted"><span class="sr-only">{{ copy.withoutReinvestment }}:</span> {{ formats.number(row.withoutReinvestment.power) }}</span>
                  </td>
                  <td :class="cell">
                    <span class="block text-[#cbb0ff]"><span class="sr-only">{{ copy.withReinvestment }}:</span> {{ usd(row.withReinvestment.dailyNetUsd) }}</span>
                    <span class="block text-muted"><span class="sr-only">{{ copy.withoutReinvestment }}:</span> {{ usd(row.withoutReinvestment.dailyNetUsd) }}</span>
                  </td>
                  <td :class="cell">
                    <span class="block text-[#cbb0ff]"><span class="sr-only">{{ copy.withReinvestment }}:</span> {{ usd(row.withReinvestment.paidOutUsd) }}</span>
                    <span class="block text-muted"><span class="sr-only">{{ copy.withoutReinvestment }}:</span> {{ usd(row.withoutReinvestment.paidOutUsd) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p :class="['mt-3', note]">
            {{ copy.payoutNote }}
            <template v-if="end.withReinvestment.pendingUsd > 0">
              {{ copy.pending(formats.number(end.day), usd(end.withReinvestment.pendingUsd)) }}
            </template>
          </p>
        </template>
      </section>
    </div>

    <section v-if="copy.example" :class="[panel, 'mt-6']" aria-labelledby="reinvestment-example">
      <h2 id="reinvestment-example" class="mb-2 text-[17px] font-medium">
        {{ copy.example.title }}
      </h2>
      <p :class="note">
        {{ copy.example.rewards }}
      </p>
      <p :class="['mt-2', note]">
        {{ copy.example.purchase }}
      </p>
    </section>

    <section :class="[panel, 'mt-6']" aria-labelledby="reinvestment-assumptions">
      <h2 id="reinvestment-assumptions" class="mb-2 text-[17px] font-medium">
        {{ copy.assumptionsHeading }}
      </h2>
      <p :class="note">
        {{ copy.assumptions }} {{ market.source === 'live' ? copy.liveReading : copy.savedReading }} <time :datetime="market.incomeDate">{{ payoutDate }}</time> UTC.
      </p>
      <p :class="['mt-2', note]">
        {{ copy.purchaseModel }}
        <a :href="rulesUrl" :class="link">{{ copy.rules }}</a>
      </p>
    </section>
  </div>
</template>
