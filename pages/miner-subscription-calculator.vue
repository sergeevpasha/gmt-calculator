<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'
import { LOCALES } from '~/data/locales/routes'
import { SUBSCRIPTION_SOURCES_READ, subscriptionCopy, subscriptionDocsUrl, subscriptionSources } from '~/data/locales/subscription'
import { optionalNumber } from '~/utils/maintenance'
import { electricityUsdPerThDay, minerFeeUsd } from '~/utils/minerFees'
import { ELIGIBLE_EFFICIENCY_ABOVE, ELIGIBLE_POWER_BELOW, estimateSubscription, isValidSubscription, MAX_MONTHS, SUBSCRIPTION_BONUS_PERCENTS } from '~/utils/subscription'

const { locale, formats } = useSiteLocale()
const copy = computed(() => subscriptionCopy[locale.value])
const sources = computed(() => subscriptionSources(locale.value))
const docsUrl = computed(() => subscriptionDocsUrl(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// The same reading the homepage renders from: live GoMining data within the route's deadline, else the
// newest stored reading. Only the payout and the fees are needed here.
const { data } = await useFetch('/api/market', {
  key: 'subscription-market',
  query: { for: 'page' },
  pick: ['source', 'fetchedAt', 'incomeDate', 'rewardUsdPerThDay', 'kwhPriceUsd', 'serviceUsdPerThDay'],
  deep: false,
  timeout: 10000
})
const market = computed(() => data.value ?? marketSnapshot)
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

// A plan can be opened from a link: ?power=100&efficiency=15&discount=5&price=99.99&th=4&months=12&upgrade=24,
// amounts with a decimal point. Anything missing or unreadable starts with its default or blank.
const query = useRoute().query
const fromQuery = (key: string, fallback: number | '' = ''): number | '' => {
  const value = query[key]
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  return Number.isFinite(number) && number >= 0 ? number : fallback
}

const power = ref<number | string>(fromQuery('power', 100))
const efficiency = ref<number | string>(fromQuery('efficiency', 15))
const discount = ref<number | string>(fromQuery('discount'))
const price = ref<number | string>(fromQuery('price'))
const firstTh = ref<number | string>(fromQuery('th'))
const months = ref<number | string>(fromQuery('months', 12))
const upgradePrice = ref<number | string>(fromQuery('upgrade'))

const toNumber = (value: number | string) => value === '' ? NaN : optionalNumber(value)
const inputs = computed(() => ({
  power: toNumber(power.value),
  efficiency: toNumber(efficiency.value),
  discountPercent: optionalNumber(discount.value),
  priceUsd: toNumber(price.value),
  firstPaymentTh: toNumber(firstTh.value),
  months: toNumber(months.value),
  upgradePricePerTh: upgradePrice.value === '' ? undefined : optionalNumber(upgradePrice.value)
}))

const validMiner = computed(() => {
  const { power, efficiency } = inputs.value
  return Number.isFinite(power) && power >= 0 && Number.isFinite(efficiency) && efficiency > 0
})
const validDiscount = computed(() => {
  const percent = inputs.value.discountPercent
  return Number.isFinite(percent) && percent >= 0 && percent <= 100
})

// GoMining's figures at the visitor's efficiency, shown before a plan is entered.
const feesPerTh = computed(() => {
  if (!validMiner.value || !validDiscount.value) { return null }
  const percent = inputs.value.discountPercent
  const electricity = minerFeeUsd(electricityUsdPerThDay(market.value.kwhPriceUsd, inputs.value.efficiency), 1, percent)
  const service = minerFeeUsd(market.value.serviceUsdPerThDay, 1, percent)
  return { electricity, service, net: Math.max(0, market.value.rewardUsdPerThDay - electricity - service) }
})

// Nothing to project until the plan's price and TH are entered; a malformed or out-of-range entry says what to fix.
const calculation = computed(() => {
  if (!validMiner.value) { return { estimate: null, error: copy.value.errors.miner } }
  if (!validDiscount.value) { return { estimate: null, error: copy.value.errors.discount } }
  if (price.value === '' || firstTh.value === '') { return { estimate: null, error: '' } }
  if (!isValidSubscription(inputs.value)) { return { estimate: null, error: copy.value.errors.plan(number(MAX_MONTHS, 0)) } }
  return { estimate: estimateSubscription(inputs.value, market.value), error: '' }
})

const number = (value: number, digits = 2) => formats.value.number(value, digits)
const th = (value: number) => number(value, 2)
// Per-TH amounts need more than two decimals to show at all.
const money = (value: number, precise = false) =>
  precise || (value > 0 && value < 0.01) ? formats.value.money(value, 4, 6) : formats.value.money(value)
// GoMining's bonuses are whole percentages.
const percent = (value: number) => formats.value.percent(value / 100, 0)
const readAt = computed(() => `${formats.value.date(market.value.fetchedAt, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
})} UTC`)
const sourcesRead = computed(() => formats.value.date(`${SUBSCRIPTION_SOURCES_READ}T12:00:00Z`))
const monthsLabel = computed(() => number(inputs.value.months, 0))

const bonusRows = computed(() => SUBSCRIPTION_BONUS_PERCENTS.map((bonus, index) => ({
  payment: index === SUBSCRIPTION_BONUS_PERCENTS.length - 1 ? copy.value.paymentOnward(number(index + 1, 0)) : copy.value.payment(number(index + 1, 0)),
  bonus: bonus ? `+${percent(bonus)}` : copy.value.noBonus
})))

// Which option ends the period ahead, on TH and on net reward. Differences below a cent or 0.005 TH count as equal.
const verdict = computed(() => {
  const estimate = calculation.value.estimate
  if (!estimate) { return null }
  const { subscription, oneTime } = estimate
  const thGap = subscription.th - oneTime.th
  const netGap = subscription.netUsd - oneTime.netUsd
  const name = (gap: number) => gap > 0 ? copy.value.subscriptionColumn : copy.value.oneTimeColumn
  return {
    th: Math.abs(thGap) < 0.005 ? copy.value.sameTh : copy.value.moreTh(name(thGap), th(Math.abs(thGap))),
    net: Math.abs(netGap) < 0.01 ? copy.value.sameNet : copy.value.moreNet(name(netGap), money(Math.abs(netGap))),
    thWinner: Math.abs(thGap) < 0.005 ? null : thGap > 0 ? 'subscription' : 'oneTime',
    netWinner: Math.abs(netGap) < 0.01 ? null : netGap > 0 ? 'subscription' : 'oneTime'
  }
})
const payback = (days: number | null) => days === null ? '–' : copy.value.paybackDays(number(days, 0))

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const tag = 'ml-auto rounded-full border px-2 py-px text-[11px] font-normal'
const goMiningTag = `${tag} border-[#3b3456] text-[#c2b2ff]`
const yoursTag = `${tag} border-[#2f4a40] text-[#9fdcc0]`
const cell = 'border-b border-border py-2.5 pl-4 text-right first:pl-0 first:text-left to-480:pl-2 to-360:pl-1'
const link = 'focus-ring text-purple decoration-[#a68aff60] underline-offset-2 hover:text-text'
const tile = 'rounded-xl border border-border p-4'
const tileValue = 'mt-1 font-display text-[24px] font-[650] tabular-nums [overflow-wrap:anywhere]'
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
        <fieldset class="min-w-0 space-y-4">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.miner }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="subscription-power"
              v-model="power"
              :label="copy.power"
              min="0"
              step="any"
              unit="TH"
              preserve-invalid
            />
            <BaseInput
              id="subscription-efficiency"
              v-model="efficiency"
              :label="copy.efficiency"
              min="0"
              step="any"
              unit="W/TH"
              preserve-invalid
            />
          </div>
          <p class="!mt-2" :class="lead">
            {{ copy.powerHint }}
          </p>
          <p v-if="calculation.estimate && !calculation.estimate.eligible.power" class="!mt-2 text-[12px] leading-[1.6] text-[#ffd59a]">
            {{ copy.ineligiblePower(number(ELIGIBLE_POWER_BELOW, 0)) }}
          </p>
          <p v-if="calculation.estimate && !calculation.estimate.eligible.efficiency" class="!mt-2 text-[12px] leading-[1.6] text-[#ffd59a]">
            {{ copy.ineligibleEfficiency(number(ELIGIBLE_EFFICIENCY_ABOVE, 0)) }}
          </p>
          <BaseInput
            id="subscription-discount"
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
        </fieldset>

        <fieldset class="mt-6 min-w-0 space-y-4">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.plan }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <p :class="lead">
            {{ copy.planHint }}
          </p>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="subscription-price"
              v-model="price"
              :label="copy.price"
              min="0"
              step="any"
              unit="USD"
              preserve-invalid
            />
            <BaseInput
              id="subscription-th"
              v-model="firstTh"
              :label="copy.firstTh"
              min="0"
              step="any"
              unit="TH"
              preserve-invalid
            />
          </div>
          <p class="!mt-2" :class="lead">
            {{ copy.firstThHint }}
          </p>
          <BaseInput
            id="subscription-months"
            v-model="months"
            :label="copy.months"
            min="1"
            :max="MAX_MONTHS"
            step="1"
            :unit="copy.monthsUnit"
            preserve-invalid
            :hint="copy.monthsHint(number(MAX_MONTHS, 0))"
          />
          <BaseInput
            id="subscription-upgrade"
            v-model="upgradePrice"
            :label="copy.upgradePrice"
            min="0"
            step="any"
            unit="USD"
            optional
            preserve-invalid
            :hint="copy.upgradeHint(calculation.estimate ? money(calculation.estimate.planPricePerTh) : '–')"
          />
        </fieldset>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="subscription-results-title">
          <h2 id="subscription-results-title" class="text-[17px] font-medium">
            {{ copy.results }}
          </h2>
          <p v-if="calculation.error" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
            {{ calculation.error }}
          </p>
          <p v-else-if="!calculation.estimate" class="mt-3 text-[14px] leading-[1.6] text-muted">
            {{ copy.empty }}
          </p>
          <template v-if="calculation.estimate">
            <p class="mt-3 text-[13px] text-dim">
              {{ copy.thAdded(monthsLabel) }}
            </p>
            <p class="flex flex-wrap items-baseline gap-x-2 font-display text-[length:clamp(31px,4vw,46px)] font-[650] leading-tight tabular-nums" aria-live="polite">
              {{ th(calculation.estimate.subscription.th) }} TH
              <span class="font-sans text-[14px] font-normal text-muted">{{ copy.withBonus(th(calculation.estimate.subscription.th - inputs.firstPaymentTh * inputs.months)) }}</span>
            </p>

            <dl class="mt-5 grid grid-cols-3 gap-3 to-1100:grid-cols-1">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.totalPaid }}
                </dt>
                <dd :class="tileValue">
                  {{ money(calculation.estimate.totalPaidUsd) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.netEarned(monthsLabel) }}
                </dt>
                <dd :class="tileValue">
                  {{ money(calculation.estimate.subscription.netUsd) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.payback }}
                </dt>
                <dd :class="tileValue">
                  {{ payback(calculation.estimate.subscription.paybackDays) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ calculation.estimate.subscription.paybackDays === null ? copy.paybackNever : copy.paybackHint }}
                </dd>
              </div>
            </dl>

            <h3 class="mt-6 text-[14px] font-medium text-label">
              {{ copy.compare(monthsLabel) }}
            </h3>
            <div class="focus-ring mt-2 overflow-x-auto" role="region" :aria-label="copy.compare(monthsLabel)" tabindex="0">
              <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
                <thead class="text-dim">
                  <tr>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.option }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.subscriptionColumn }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.oneTimeColumn }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" :class="cell" class="font-medium text-label">
                      {{ copy.thRow }}
                    </th>
                    <td :class="[cell, verdict?.thWinner === 'subscription' ? 'text-green' : 'text-muted']">
                      {{ th(calculation.estimate.subscription.th) }} TH
                    </td>
                    <td :class="[cell, verdict?.thWinner === 'oneTime' ? 'text-green' : 'text-muted']">
                      {{ th(calculation.estimate.oneTime.th) }} TH
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" :class="cell" class="font-medium text-label">
                      {{ copy.netRow }}
                    </th>
                    <td :class="[cell, verdict?.netWinner === 'subscription' ? 'text-green' : 'text-muted']">
                      {{ money(calculation.estimate.subscription.netUsd) }}
                    </td>
                    <td :class="[cell, verdict?.netWinner === 'oneTime' ? 'text-green' : 'text-muted']">
                      {{ money(calculation.estimate.oneTime.netUsd) }}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" :class="cell" class="font-medium text-label">
                      {{ copy.paybackRow }}
                    </th>
                    <td :class="cell" class="text-muted">
                      {{ payback(calculation.estimate.subscription.paybackDays) }}
                    </td>
                    <td :class="cell" class="text-muted">
                      {{ payback(calculation.estimate.oneTime.paybackDays) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="verdict" class="mt-3 text-[14px] leading-[1.6] text-muted">
              {{ verdict.th }} {{ verdict.net }}
            </p>
            <p class="mt-2" :class="lead">
              {{ copy.compareHint(money(calculation.estimate.totalPaidUsd), money(calculation.estimate.upgradePricePerTh)) }}
            </p>
          </template>
        </section>

        <section v-if="calculation.estimate" :class="panel" aria-labelledby="subscription-schedule-title">
          <h2 id="subscription-schedule-title" class="text-[17px] font-medium">
            {{ copy.schedule }}
          </h2>
          <div class="focus-ring mt-3 max-h-[520px] overflow-auto" role="region" :aria-label="copy.scheduleTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <thead class="sticky top-0 bg-panel align-bottom text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.monthColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.bonusColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.addedColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.minerColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.paidColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.minerNetColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.subscribedNetColumn }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in calculation.estimate.timeline" :key="row.month">
                  <th scope="row" :class="cell" class="font-medium text-label">
                    {{ number(row.month, 0) }}
                  </th>
                  <td :class="cell" class="text-muted">
                    {{ row.bonusPercent ? `+${percent(row.bonusPercent)}` : '–' }}
                  </td>
                  <td :class="cell" class="text-muted">
                    {{ th(row.addedTh) }}
                  </td>
                  <td :class="cell" class="text-muted">
                    {{ th(row.minerTh) }}
                  </td>
                  <td :class="cell" class="text-muted">
                    {{ money(row.paidUsd) }}
                  </td>
                  <td :class="cell" class="text-muted">
                    {{ money(row.minerNetUsd) }}
                  </td>
                  <td :class="[cell, row.subscribedNetUsd >= row.paidUsd ? 'text-green' : 'text-muted']">
                    {{ money(row.subscribedNetUsd) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3" :class="lead">
            {{ copy.scheduleHint }}
          </p>
        </section>

        <section :class="panel" aria-labelledby="subscription-figures-title">
          <h2 id="subscription-figures-title" class="flex items-center text-[17px] font-medium">
            {{ copy.figures }} <span :class="goMiningTag">{{ copy.goMining }}</span>
          </h2>
          <p class="mt-1" :class="lead">
            {{ copy.figuresRead(readAt) }}
          </p>
          <dl class="mt-3 grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <div :class="tile">
              <dt class="text-[13px] text-dim">
                {{ copy.payout }}
              </dt>
              <dd :class="tileValue">
                {{ money(market.rewardUsdPerThDay, true) }}
              </dd>
            </div>
            <div v-if="feesPerTh" :class="tile">
              <dt class="text-[13px] text-dim">
                {{ copy.netPerTh }}
              </dt>
              <dd :class="tileValue">
                {{ money(feesPerTh.net, true) }}
              </dd>
              <dd class="mt-1" :class="lead">
                {{ copy.netPerThHint }}
              </dd>
            </div>
            <div v-if="feesPerTh" :class="tile">
              <dt class="text-[13px] text-dim">
                {{ copy.electricity(number(inputs.efficiency)) }}
              </dt>
              <dd :class="tileValue">
                {{ money(feesPerTh.electricity, true) }}
              </dd>
            </div>
            <div v-if="feesPerTh" :class="tile">
              <dt class="text-[13px] text-dim">
                {{ copy.service }}
              </dt>
              <dd :class="tileValue">
                {{ money(feesPerTh.service, true) }}
              </dd>
            </div>
          </dl>

          <h3 class="mt-6 flex items-center text-[14px] font-medium text-label">
            {{ copy.bonusTable }} <span :class="goMiningTag">{{ copy.goMining }}</span>
          </h3>
          <p class="mt-1" :class="lead">
            {{ copy.bonusRead(sourcesRead) }}
          </p>
          <div class="focus-ring mt-2 overflow-x-auto" role="region" :aria-label="copy.bonusTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <thead class="text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.paymentColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.bonusColumn }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in bonusRows" :key="row.payment">
                  <th scope="row" :class="cell" class="font-medium text-label">
                    {{ row.payment }}
                  </th>
                  <td :class="cell" class="text-muted">
                    {{ row.bonus }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3" :class="lead">
            {{ copy.bonusNote }}
          </p>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="subscription-rules-title">
      <h2 id="subscription-rules-title" class="flex items-center text-[17px] font-medium">
        {{ copy.rules }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <div class="mt-3 grid grid-cols-2 gap-6 to-800:grid-cols-1">
        <ul class="list-disc space-y-1.5 pl-5 text-[14px] leading-[1.6] text-muted">
          <li v-for="rule in copy.eligibility" :key="rule">
            {{ rule }}
          </li>
        </ul>
        <div>
          <h3 class="text-[14px] font-medium text-label">
            {{ copy.restrictionsTitle }}
          </h3>
          <ul class="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-[1.6] text-muted">
            <li v-for="rule in copy.restrictions" :key="rule">
              {{ rule }}
            </li>
          </ul>
        </div>
      </div>
      <p class="mt-4 text-[13px]" :lang="locale === 'pl' ? 'en' : undefined">
        <a :class="link" :hreflang="LOCALES[sources[0].language].tag" :href="docsUrl">{{ copy.sources.docs }}</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="subscription-method-title">
      <h2 id="subscription-method-title" class="text-[17px] font-medium">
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
