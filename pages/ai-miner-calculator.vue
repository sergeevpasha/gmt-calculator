<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'
import { AI_MINER_SOURCES_READ, aiCreditSources, aiMinerCopy, aiMinerSources } from '~/data/locales/ai-miner'
import { LOCALES } from '~/data/locales/routes'
import { AI_CREDIT_RATE, aiCreditsPerDay, DAYS_PER_MONTH, DAYS_PER_YEAR, estimateAiMiner, isValidDeal, isValidMiner, netPerTfDayToPayBack } from '~/utils/aiMiner'
import { optionalNumber } from '~/utils/maintenance'

const { locale, formats } = useSiteLocale()
const copy = computed(() => aiMinerCopy[locale.value])
const sources = computed(() => aiMinerSources(locale.value))
const creditSources = computed(() => aiCreditSources(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// The same reading the homepage renders from: live GoMining data within the route's deadline, else the
// newest stored reading. Only the catalog is needed here.
const { data } = await useFetch('/api/market', {
  key: 'ai-miner-market',
  query: { for: 'page' },
  pick: ['source', 'fetchedAt', 'aiMiners'],
  deep: false,
  timeout: 10000
})
const market = computed(() => data.value ?? marketSnapshot)
// Stored readings from before the AI miner page have no AI rows.
const catalog = computed(() => market.value.aiMiners ?? [])
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live' && catalog.value.length
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

// A deal can be opened from a link: ?size=16&rate=0.07&energy=0.05&service=0.002&discount=5&term=12, amounts
// with a decimal point. Anything missing or unreadable starts blank.
const query = useRoute().query
const fromQuery = (key: string): number | '' => {
  const value = query[key]
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  return Number.isFinite(number) && number >= 0 ? number : ''
}

const OTHER_SIZE = -1
const DEFAULT_SIZE = 16
const requestedSize = fromQuery('size')
const listedIndex = catalog.value.findIndex(miner => miner.power === (requestedSize === '' ? DEFAULT_SIZE : requestedSize))
const sizeIndex = ref(listedIndex >= 0 ? listedIndex : requestedSize === '' && catalog.value.length ? 0 : OTHER_SIZE)
const customPower = ref<number | string>(requestedSize === '' ? DEFAULT_SIZE : requestedSize)
const customPrice = ref<number | string>(fromQuery('price'))
const customWatts = ref<number | string>(catalog.value[0]?.wattsPerTf ?? '')

const rate = ref<number | string>(fromQuery('rate'))
const energyRate = ref<number | string>(fromQuery('energy'))
const service = ref<number | string>(fromQuery('service'))
const discount = ref<number | string>(fromQuery('discount'))
const term = ref<number | string>(fromQuery('term'))

const listedMiner = computed(() => catalog.value[sizeIndex.value])
const miner = computed(() => listedMiner.value ?? {
  power: Number(customPower.value === '' ? NaN : customPower.value),
  priceUsd: Number(customPrice.value === '' ? NaN : customPrice.value),
  wattsPerTf: optionalNumber(customWatts.value)
})
const deal = computed(() => ({
  rateUsdPerTfDay: optionalNumber(rate.value),
  energyRateUsdPerKwh: optionalNumber(energyRate.value),
  serviceUsdPerTfDay: optionalNumber(service.value),
  discountPercent: optionalNumber(discount.value),
  termMonths: term.value === '' ? undefined : optionalNumber(term.value)
}))

// Nothing to show until the deal's rate, and for another size its price, are entered; a malformed or
// out-of-range entry says what to fix.
const calculation = computed(() => {
  if (!isValidDeal(deal.value)) { return { estimate: null, error: copy.value.errors.deal } }
  if (!listedMiner.value && customPrice.value === '') { return { estimate: null, error: '' } }
  if (!isValidMiner(miner.value)) { return { estimate: null, error: copy.value.errors.miner } }
  if (rate.value === '') { return { estimate: null, error: '' } }
  return { estimate: estimateAiMiner(miner.value, deal.value), error: '' }
})

const number = (value: number, digits = 2) => formats.value.number(value, digits)
// Per-TF rates and sub-cent amounts need more than two decimals to show at all.
const money = (value: number, precise = false) =>
  precise || (value > 0 && value < 0.01) ? formats.value.money(value, 4, 6) : formats.value.money(value)
const percent = (value: number) => formats.value.percent(value)
const readAt = computed(() => `${formats.value.date(market.value.fetchedAt, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
})} UTC`)
const sourcesRead = computed(() => formats.value.date(`${AI_MINER_SOURCES_READ}T12:00:00Z`))
// What the miner brings without a deal: GoMining's AI credits, from the size alone and before any deal is entered.
// GoMining's rate is already after maintenance, so the discount field doesn't move it, and credits have no USD value.
const creditsPerDay = computed(() => aiCreditsPerDay(miner.value.power))
const creditRate = computed(() => number(AI_CREDIT_RATE.creditsPerTfDay, 3))
const creditRateRead = computed(() => formats.value.date(`${AI_CREDIT_RATE.read}T12:00:00Z`))
const watts = computed(() => number(miner.value.wattsPerTf || catalog.value[0]?.wattsPerTf || 0))

const sizeOptions = computed(() => [
  ...catalog.value.map((preset, value) => ({ value, label: `${number(preset.power)} TF · ${money(preset.priceUsd)}` })),
  { value: OTHER_SIZE, label: copy.value.otherSize }
])

const periods = computed(() => [
  { label: copy.value.day, days: 1 },
  { label: copy.value.month, days: DAYS_PER_MONTH },
  { label: copy.value.year, days: DAYS_PER_YEAR }
])
const rows = computed(() => {
  const estimate = calculation.value.estimate
  if (!estimate) { return [] }
  // Maintenance is a subtotal: electricity plus service, less the discount. It comes off the payout.
  return [
    { label: copy.value.payout, daily: estimate.payout, sign: '', part: false },
    { label: copy.value.maintenance, daily: estimate.maintenance, sign: '−', part: false },
    { label: copy.value.electricity, daily: estimate.electricity, sign: '', part: true },
    { label: copy.value.serviceRow, daily: estimate.service, sign: '', part: true },
    { label: copy.value.discountRow, daily: estimate.discount, sign: '−', part: true }
  ]
})

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const tag = 'ml-auto rounded-full border px-2 py-px text-[11px] font-normal'
const goMiningTag = `${tag} border-[#3b3456] text-[#c2b2ff]`
const yoursTag = `${tag} border-[#2f4a40] text-[#9fdcc0]`
const cell = 'border-b border-border py-2.5 pl-4 text-right first:pl-0 first:text-left to-480:pl-2 to-360:pl-1'
const link = 'focus-ring text-purple decoration-[#a68aff60] underline-offset-2 hover:text-text'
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
      <form :class="panel" @submit.prevent>
        <h2 class="text-[17px] font-medium">
          {{ copy.miner }}
        </h2>
        <div class="mt-4 space-y-4">
          <div>
            <BaseSelect id="ai-miner-size" v-model="sizeIndex" :label="copy.size" :options="sizeOptions" aria-describedby="ai-miner-size-source" />
            <p id="ai-miner-size-source" class="mt-2 flex items-center gap-2" :class="lead">
              <template v-if="listedMiner">
                {{ copy.catalogRead(readAt) }} · {{ number(listedMiner.wattsPerTf) }} W/TF
                <span :class="goMiningTag">{{ copy.goMining }}</span>
              </template>
              <template v-else>
                {{ catalog.length ? copy.otherHint : copy.catalogMissing }}
                <span :class="yoursTag">{{ copy.yours }}</span>
              </template>
            </p>
          </div>
          <div v-if="!listedMiner" class="grid grid-cols-2 gap-3">
            <BaseInput
              id="ai-miner-power"
              v-model="customPower"
              :label="copy.power"
              min="0"
              step="any"
              unit="TF"
              preserve-invalid
            />
            <BaseInput
              id="ai-miner-price"
              v-model="customPrice"
              :label="copy.price"
              min="0"
              step="any"
              unit="USD"
              preserve-invalid
            />
            <div class="col-span-2">
              <BaseInput
                id="ai-miner-watts"
                v-model="customWatts"
                :label="copy.wattsPerTf"
                min="0"
                step="any"
                unit="W/TF"
                optional
                preserve-invalid
              />
            </div>
          </div>
        </div>

        <fieldset class="mt-6 min-w-0 space-y-4">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.deal }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <p :class="lead">
            {{ copy.dealHint }}
          </p>
          <BaseInput
            id="ai-miner-rate"
            v-model="rate"
            :label="copy.rate"
            min="0"
            step="any"
            unit="USD"
            optional
            preserve-invalid
            :hint="copy.rateHint"
          />
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="ai-miner-energy-rate"
              v-model="energyRate"
              :label="copy.energyRate"
              min="0"
              step="any"
              unit="USD/kWh"
              optional
              preserve-invalid
              placeholder="0"
            />
            <BaseInput
              id="ai-miner-service"
              v-model="service"
              :label="copy.service"
              min="0"
              step="any"
              unit="USD"
              optional
              preserve-invalid
              placeholder="0"
            />
          </div>
          <p class="!mt-2" :class="lead">
            {{ copy.energyHint(watts) }} {{ copy.serviceHint }}
          </p>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="ai-miner-discount"
              v-model="discount"
              :label="copy.discount"
              min="0"
              max="100"
              step="any"
              unit="%"
              optional
              preserve-invalid
              placeholder="0"
              :hint="copy.discountHint"
            />
            <BaseInput
              id="ai-miner-term"
              v-model="term"
              :label="copy.term"
              min="0"
              step="any"
              :unit="copy.termUnit"
              optional
              preserve-invalid
              :hint="copy.termHint"
            />
          </div>
        </fieldset>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="ai-miner-results-title">
          <h2 id="ai-miner-results-title" class="text-[17px] font-medium">
            {{ copy.results }}
          </h2>
          <p v-if="calculation.error" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
            {{ calculation.error }}
          </p>
          <p v-else-if="!calculation.estimate" class="mt-3 text-[14px] leading-[1.6] text-muted">
            {{ copy.empty }}
          </p>
          <template v-if="calculation.estimate">
            <p class="mb-5 mt-3 flex flex-wrap items-baseline gap-x-2 font-display text-[length:clamp(31px,4vw,46px)] font-[650] leading-tight tabular-nums" aria-live="polite">
              {{ money(calculation.estimate.net) }}
              <span class="font-sans text-[14px] font-normal text-muted">{{ copy.netPerDay }}</span>
            </p>
            <div class="focus-ring overflow-x-auto" role="region" :aria-label="copy.breakdown" tabindex="0">
              <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
                <thead class="text-dim">
                  <tr>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.item }}
                    </th>
                    <th v-for="period in periods" :key="period.label" scope="col" :class="cell" class="font-normal">
                      {{ period.label }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.label">
                    <th scope="row" :class="[cell, row.part ? 'font-normal text-dim' : 'font-medium text-label']">
                      <span :class="{ 'pl-3': row.part }">{{ row.label }}</span>
                    </th>
                    <td v-for="period in periods" :key="period.label" :class="[cell, row.part ? 'text-dim' : 'text-muted']">
                      {{ row.daily > 0 ? row.sign : '' }}{{ money(row.daily * period.days) }}
                    </td>
                  </tr>
                </tbody>
                <tfoot class="font-medium">
                  <tr>
                    <th scope="row" :class="cell">
                      {{ copy.net }}
                    </th>
                    <td v-for="period in periods" :key="period.label" :class="cell" class="text-green">
                      {{ money(calculation.estimate.net * period.days) }}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p class="mt-3" :class="lead">
              {{ copy.periodHint }}
            </p>

            <dl class="mt-5 grid grid-cols-2 gap-3 to-480:grid-cols-1">
              <div class="rounded-xl border border-border p-4">
                <dt class="text-[13px] text-dim">
                  {{ copy.roi }}
                </dt>
                <dd class="mt-1 font-display text-[24px] font-[650] tabular-nums">
                  {{ percent(calculation.estimate.annualRoiPercent / 100) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.roiHint }}
                </dd>
              </div>
              <div class="rounded-xl border border-border p-4">
                <dt class="text-[13px] text-dim">
                  {{ copy.payback }}
                </dt>
                <dd class="mt-1 font-display text-[24px] font-[650] tabular-nums">
                  {{ calculation.estimate.paybackDays === null ? '–' : copy.paybackDays(number(calculation.estimate.paybackDays, 0)) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ calculation.estimate.paybackDays === null ? copy.paybackNever : copy.paybackHint }}
                </dd>
              </div>
              <div v-if="calculation.estimate.term" class="col-span-2 rounded-xl border border-border p-4 to-480:col-span-1">
                <dt class="text-[13px] text-dim">
                  {{ copy.termNet(number(Number(deal.termMonths))) }}
                </dt>
                <dd class="mt-1 font-display text-[24px] font-[650] tabular-nums">
                  {{ money(calculation.estimate.term.net) }}
                  <span class="font-sans text-[14px] font-normal text-muted">{{ copy.termShare(percent(calculation.estimate.term.priceShare)) }}</span>
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ calculation.estimate.term.priceShare >= 1 ? copy.termCovers : copy.termShort }}
                </dd>
              </div>
            </dl>
          </template>
        </section>

        <section :class="panel" aria-labelledby="ai-miner-credits-title">
          <h2 id="ai-miner-credits-title" class="flex items-center text-[17px] font-medium">
            {{ copy.creditsTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
          </h2>
          <template v-if="creditsPerDay !== null">
            <p class="mt-3 flex flex-wrap items-baseline gap-x-2 font-display text-[length:clamp(26px,3vw,34px)] font-[650] leading-tight tabular-nums" aria-live="polite">
              {{ formats.number(creditsPerDay, 1, 1) }}
              <span class="font-sans text-[14px] font-normal text-muted">{{ copy.creditsPerDay }}</span>
            </p>
            <p class="mt-2" :class="lead">
              {{ copy.creditsHint(creditRate, creditRateRead) }}
            </p>
          </template>
          <p v-else class="mt-3 text-[14px] leading-[1.6] text-muted">
            {{ copy.creditsMissing }}
          </p>
        </section>

        <section :class="panel" aria-labelledby="ai-miner-catalog-title">
          <h2 id="ai-miner-catalog-title" class="flex items-center text-[17px] font-medium">
            {{ copy.catalog }} <span :class="goMiningTag">{{ copy.goMining }}</span>
          </h2>
          <p class="mt-1" :class="lead">
            {{ catalog.length ? copy.catalogHint(readAt, number(catalog[0].wattsPerTf)) : copy.catalogMissing }}
          </p>
          <div v-if="catalog.length" class="focus-ring mt-3 max-h-[420px] overflow-auto" role="region" :aria-label="copy.catalogTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <thead class="sticky top-0 bg-panel text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.sizeColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.priceColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.perTfColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.breakEvenColumn }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="preset in catalog" :key="preset.power">
                  <th scope="row" :class="cell" class="whitespace-nowrap font-medium text-label">
                    {{ number(preset.power) }} TF
                  </th>
                  <td :class="cell" class="text-muted">
                    {{ money(preset.priceUsd) }}
                  </td>
                  <td :class="cell" class="text-muted">
                    {{ money(preset.priceUsd / preset.power) }}
                  </td>
                  <td :class="cell">
                    {{ money(netPerTfDayToPayBack(preset), true) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="catalog.length" class="mt-3" :class="lead">
            {{ copy.breakEvenHint }}
          </p>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="ai-miner-choice-title">
      <h2 id="ai-miner-choice-title" class="text-[17px] font-medium">
        {{ copy.choiceTitle }}
      </h2>
      <ul class="mt-2 max-w-[820px] list-disc space-y-1.5 pl-5 text-[14px] leading-[1.7] text-muted">
        <li v-for="rule in copy.choice" :key="rule">
          {{ rule }}
        </li>
      </ul>
      <h3 class="mt-5 text-[14px] font-medium text-label">
        {{ copy.choiceSources(creditRateRead) }}
      </h3>
      <p v-if="copy.sourcesLanguage" class="mt-2" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li v-for="source in creditSources" :key="source.url" :lang="locale === 'pl' ? 'en' : undefined">
          <a :class="link" :hreflang="LOCALES[source.language].tag" :href="source.url">{{ source.label }}</a>
        </li>
      </ul>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="ai-miner-method-title">
      <h2 id="ai-miner-method-title" class="text-[17px] font-medium">
        {{ copy.method }}
      </h2>
      <p v-for="paragraph in copy.formula" :key="paragraph" class="mt-2 max-w-[820px] text-[14px] leading-[1.7] text-muted">
        {{ paragraph }}
      </p>
      <h3 class="mt-5 text-[14px] font-medium text-label">
        {{ copy.sourcesTitle(sourcesRead) }}
      </h3>
      <p v-if="copy.sourcesLanguage" class="mt-2" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li v-for="source in sources" :key="source.url" :lang="locale === 'pl' ? 'en' : undefined">
          <a :class="link" :hreflang="LOCALES[source.language].tag" :href="source.url">{{ source.label }}</a>
        </li>
      </ul>
    </section>
  </div>
</template>
