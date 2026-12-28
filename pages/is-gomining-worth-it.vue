<script setup lang="ts">
import { INVESTMENT_BUDGETS } from '~/composables/useInvest'
import { faqJsonLd } from '~/data/faq'
import { paybackGuide, paybackSources } from '~/data/locales/payback-guide'
import { GUIDE_PATHS, HOME_PATHS, MAINTENANCE_PATHS, MARKETPLACE_PATHS, REWARDS_PATHS } from '~/data/locales/routes'
import { SITE_URL } from '~/data/site'
import { comparePayoutHistory, paybackRows } from '~/utils/worthIt'

const { locale, languageTag, formats } = useSiteLocale()
const messages = computed(() => paybackGuide[locale.value])
const sourceLanguage = computed(() => locale.value === 'fr' || locale.value === 'it' ? locale.value : 'en')
const sources = computed(() => paybackSources[locale.value === 'pl' ? 'pl' : sourceLanguage.value])
const calculatorPath = computed(() => HOME_PATHS[locale.value])
const rewardsPath = computed(() => REWARDS_PATHS[locale.value])

const [{ data: market }, { data: history }] = await Promise.all([
  useFetch('/api/market', { deep: false }),
  useFetch('/api/market/history', { key: 'payout-history', deep: false })
])
const rows = computed(() => market.value ? paybackRows(market.value) : [])
const positiveRows = computed(() => rows.value.filter(row => row.netPayoutUsd > 0).length)
const trend = computed(() => comparePayoutHistory(history.value?.points ?? [], market.value))
const gapGroups = computed(() => {
  const { archiveGaps, afterArchiveGap } = trend.value
  return [
    { label: messages.value.trend.within, gaps: archiveGaps },
    { label: messages.value.trend.after, gaps: afterArchiveGap ? [afterArchiveGap] : [] }
  ].filter(group => group.gaps.length > 0)
})

usePageMeta(() => messages.value.title, () => messages.value.description)
useHead(() => ({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      ...faqJsonLd(messages.value.faq, SITE_URL + GUIDE_PATHS[locale.value]),
      inLanguage: languageTag.value
    })
  }]
}))

const usd = (value: number, digits = 2) => formats.value.money(value, digits)
const sats = (value: number) => formats.value.number(value, 2, 2)
const whole = (value: number) => formats.value.number(value, 0)
const percent = (value: number | undefined) => value === undefined
  ? '—'
  : value.toLocaleString(formats.value.language, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const day = (value: string) => formats.value.date(value, { dateStyle: 'medium' })
const stamp = (value: string) => formats.value.date(value, { dateStyle: 'medium', timeStyle: 'short' })

const panel = 'rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]'
const heading = 'font-display text-[20px] font-[650] tracking-[-.35px]'
const copy = 'text-[14px] leading-[1.7] text-muted'
const link = 'transition-control focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text'
const stat = 'mt-1 font-display text-[23px] font-[650] tracking-[-.45px] tabular-nums'
const th = 'border-b border-border px-2.5 py-2 text-right font-medium text-muted first:pl-0 first:text-left last:pr-0 to-480:px-[3px]'
const td = 'border-b border-border px-2.5 py-2.5 text-right first:pl-0 first:text-left last:pr-0 to-480:px-[3px]'
</script>

<template>
  <article class="mx-auto max-w-[940px] pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <header class="mb-7">
      <h1 class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        {{ messages.headingBefore }}<span class="text-purple">GoMining</span>{{ messages.headingAfter }}
      </h1>
      <p class="mt-3 max-w-[670px] text-[16px] leading-[1.65] text-muted">
        {{ messages.intro }}
      </p>
    </header>

    <section v-if="market" :class="panel" class="bg-[image:radial-gradient(ellipse_at_10%_0%,#7950ad16,transparent_65%)]" aria-labelledby="market-title">
      <h2 id="market-title" :class="heading">
        {{ messages.market.title }}
      </h2>
      <p class="mt-1.5 text-[13px] leading-[1.65] text-muted">
        {{ messages.market.payoutDate }} <time :datetime="market.incomeDate">{{ day(market.incomeDate) }}</time> UTC. {{ messages.market.updated }} <time :datetime="market.fetchedAt">{{ stamp(market.fetchedAt) }} UTC</time>.
      </p>
      <p v-if="market.source === 'snapshot'" class="mt-2 text-[13px] leading-[1.6] text-[#d9c38b]">
        {{ messages.market.saved }}
      </p>
      <dl class="mt-5 grid grid-cols-[1.3fr_1fr_1fr] gap-4 border-y border-border py-4 to-600:grid-cols-2 to-600:gap-y-3">
        <div class="to-600:col-span-full">
          <dt class="text-[13px] text-muted">
            {{ messages.market.gross }}
          </dt>
          <dd :class="stat">
            {{ sats(market.rewardSatPerThDay) }} <span class="text-[14px] text-label">sat</span>
          </dd>
          <dd class="text-[13px] text-muted">
            {{ messages.market.btcRate(usd(market.rewardUsdPerThDay, 4), usd(market.btcPriceUsd)) }}
          </dd>
        </div>
        <div>
          <dt class="text-[13px] text-muted">
            {{ messages.market.electricity }}
          </dt>
          <dd :class="stat">
            {{ usd(market.kwhPriceUsd, 3) }} <span class="text-[13px] text-label">/ kWh</span>
          </dd>
        </div>
        <div>
          <dt class="text-[13px] text-muted">
            {{ messages.market.service }}
          </dt>
          <dd :class="stat">
            {{ usd(market.serviceUsdPerThDay, 4) }} <span class="text-[13px] text-label">{{ messages.market.serviceUnit }}</span>
          </dd>
        </div>
      </dl>
      <p :class="copy" class="mt-4">
        <strong v-if="positiveRows === 0" class="font-[650] text-text">{{ messages.market.none }}</strong>
        <strong v-else class="font-[650] text-text">{{ messages.market.positive(positiveRows, rows.length) }}</strong>{{ ' ' }}<a href="/api/market" :class="link">{{ messages.market.source }}</a>
      </p>
    </section>
    <p v-else :class="[panel, copy]">
      {{ messages.market.unavailable }}
    </p>

    <section v-if="market" class="mt-6" :class="panel" aria-labelledby="payback-title">
      <h2 id="payback-title" :class="heading">
        {{ messages.payback.title }}
      </h2>
      <p :class="copy" class="mt-2 max-w-[740px]">
        {{ messages.payback.intro }} <a :href="`${calculatorPath}#sources-title`" :class="link">{{ messages.payback.sources }}</a>
      </p>
      <div class="focus-ring mt-4 overflow-x-auto" role="region" aria-labelledby="payback-title" tabindex="0">
        <table class="w-full min-w-[510px] border-collapse text-[13px] tabular-nums" aria-labelledby="payback-title">
          <thead>
            <tr>
              <th scope="col" :class="th">
                {{ messages.payback.efficiency }}
              </th>
              <th v-for="budget in INVESTMENT_BUDGETS" :key="budget" scope="col" :class="th">
                {{ usd(budget, 0) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.efficiency">
              <th scope="row" :class="td" class="whitespace-nowrap font-medium text-label">
                {{ row.efficiency }} W/TH
              </th>
              <td v-for="(estimate, index) in row.estimates" :key="INVESTMENT_BUDGETS[index]" :class="td">
                <template v-if="estimate">
                  <span class="block font-medium" :class="estimate.days === null ? 'text-muted' : 'text-text'">
                    {{ estimate.days === null ? messages.payback.noPayback : messages.payback.days(whole(estimate.days)) }}
                  </span>
                  <span class="block whitespace-nowrap text-[12px] text-dim">{{ whole(estimate.power) }} TH · {{ usd(estimate.price) }}</span>
                </template>
                <span v-else class="text-muted">{{ messages.payback.belowOne }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p :class="copy" class="mt-3 max-w-[740px]">
        {{ messages.payback.formula }}
      </p>
    </section>

    <section v-if="market" class="mt-6" :class="panel" aria-labelledby="fees-title">
      <h2 id="fees-title" :class="heading">
        {{ messages.fees.title }}
      </h2>
      <p :class="copy" class="mt-2 max-w-[740px]">
        {{ messages.fees.intro }} <a :href="sources.about" :hreflang="sourceLanguage" :class="link">{{ messages.fees.formulas }}</a> · <a :href="sources.faq" :hreflang="sourceLanguage" :class="link">{{ messages.fees.payoutFaq }}</a>
      </p>
      <div class="focus-ring mt-3 overflow-x-auto" role="region" aria-labelledby="fees-title" tabindex="0">
        <table class="w-full border-collapse text-[13px] tabular-nums to-480:text-[12px]" aria-labelledby="fees-title">
          <thead>
            <tr>
              <th scope="col" :class="th">
                W/TH
              </th>
              <th scope="col" :class="th">
                {{ messages.fees.electricity }}
              </th>
              <th scope="col" :class="th">
                {{ messages.fees.total }}
              </th>
              <th scope="col" :class="th">
                {{ messages.fees.net }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.efficiency">
              <th scope="row" :class="td" class="font-medium text-label">
                {{ row.efficiency }}
              </th>
              <td :class="td" class="text-muted">
                {{ usd(row.electricityUsd, 4) }}
              </td>
              <td :class="td" class="text-muted">
                {{ usd(row.feesUsd, 4) }}
              </td>
              <td :class="td">
                {{ row.netPayoutUsd > 0 && row.netPayoutUsd < 0.0001 ? `<${usd(0.0001, 4)}` : usd(row.netPayoutUsd, 4) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="trend-title">
      <h2 id="trend-title" :class="heading">
        {{ messages.trend.title }}
      </h2>
      <template v-if="trend.first && trend.latest && trend.change">
        <p :class="copy" class="mt-2">
          {{ messages.trend.intro }}
        </p>
        <table class="mt-3 w-full border-collapse text-[13px] tabular-nums" aria-labelledby="trend-title">
          <thead>
            <tr>
              <th scope="col" :class="th">
                {{ messages.trend.payoutDate }}
              </th>
              <th scope="col" :class="th">
                sat / TH
              </th>
              <th scope="col" :class="th">
                USD / TH
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="point in [trend.first, trend.latest]" :key="point.date">
              <th scope="row" :class="td" class="font-medium text-label">
                <time :datetime="point.date">{{ day(point.date) }}</time>
              </th>
              <td :class="td">
                {{ sats(point.rewardSatPerThDay) }}
              </td>
              <td :class="td">
                {{ usd(point.rewardUsdPerThDay, 4) }}
              </td>
            </tr>
            <tr>
              <th scope="row" :class="td" class="font-medium text-label">
                {{ messages.trend.change }}
              </th>
              <td :class="td">
                {{ percent(trend.change.satChange) }}
              </td>
              <td :class="td">
                {{ percent(trend.change.usdChange) }}
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="trend.recordedThrough" :class="copy" class="mt-3">
          {{ messages.trend.archived }} <time :datetime="trend.recordedThrough.date">{{ day(trend.recordedThrough.date) }}</time> UTC.<template v-if="trend.latest.date > trend.recordedThrough.date">
            {{ ' ' }}{{ messages.trend.later }}
          </template>
        </p>
        <div v-if="gapGroups.length" class="mt-3" :class="copy">
          <h3 class="font-medium text-label">
            {{ messages.trend.missing }}
          </h3>
          <dl class="space-y-1">
            <div v-for="group in gapGroups" :key="group.label">
              <dt class="inline font-medium text-label">
                {{ group.label }}
              </dt>
              <dd class="ml-2 inline">
                <span v-for="(gap, index) in group.gaps" :key="gap.start"><template v-if="index > 0">, </template><time :datetime="gap.start">{{ day(gap.start) }}</time><template v-if="gap.end !== gap.start">{{ messages.trend.through }}<time :datetime="gap.end">{{ day(gap.end) }}</time></template></span>
              </dd>
            </div>
          </dl>
        </div>
      </template>
      <p v-else :class="copy" class="mt-2">
        {{ messages.trend.unavailable }}
      </p>
      <p :class="copy" class="mt-3">
        <a :href="rewardsPath" :class="link">{{ messages.trend.rewards }}</a> · <a href="/api/market/history" :class="link">{{ messages.trend.source }}</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="risk-title">
      <h2 id="risk-title" :class="heading">
        {{ messages.risk.title }}
      </h2>
      <div class="mt-2 max-w-[740px] space-y-3" :class="copy">
        <p>
          <strong class="font-[650] text-label">{{ messages.risk.exceeds }}</strong>{{ ' ' }}<template v-if="rows[0]">
            {{ messages.risk.threshold(rows[0].efficiency, usd(rows[0].feesUsd, 4)) }}{{ ' ' }}
          </template>
          {{ messages.risk.discounts }} <a :href="sources.maintenance" :hreflang="sourceLanguage" :class="link">{{ messages.risk.discountDocs }}</a>
          <template v-if="locale === 'de'">
            <br><a :href="MAINTENANCE_PATHS.de" hreflang="de" :class="link">Wartungskosten mit Ihren Rabatten berechnen</a>
          </template>
          <template v-else-if="locale === 'pt'">
            <br><a :href="MAINTENANCE_PATHS.pt" hreflang="pt-BR" :class="link">Calcular o custo de manutenção com seus descontos</a>
          </template>
          <template v-else-if="locale === 'fr'">
            <br><a :href="MAINTENANCE_PATHS.fr" hreflang="fr" :class="link">Calculer les frais de maintenance avec vos réductions</a>
          </template>
          <template v-else-if="locale === 'it'">
            <br><a :href="MAINTENANCE_PATHS.it" hreflang="it" :class="link">Calcola i costi di manutenzione con i tuoi sconti</a>
          </template>
          <template v-else-if="locale === 'pl'">
            <br><a :href="MAINTENANCE_PATHS.pl" hreflang="pl" :class="link">Oblicz opłaty za utrzymanie z własnymi zniżkami</a>
          </template>
        </p>
        <p>
          <strong class="font-[650] text-label">{{ messages.risk.lasts }}</strong> {{ messages.risk.costs }}
        </p>
        <p>
          <strong class="font-[650] text-label">{{ messages.risk.resale }}</strong> {{ messages.risk.resaleDetails }} <a :href="sources.terms" hreflang="en" :class="link">{{ messages.risk.terms }}</a>
          <br><a :href="MARKETPLACE_PATHS[locale]" :hreflang="languageTag" :class="link" data-guide-marketplace-link>{{ messages.risk.marketplace }}</a>
        </p>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="check-title">
      <h2 id="check-title" :class="heading">
        {{ messages.check.title }}
      </h2>
      <p :class="copy" class="mt-2 max-w-[740px]">
        {{ messages.check.intro }} <a :href="calculatorPath" :class="link">{{ messages.check.calculator }}</a>
      </p>
    </section>

    <GoMiningFaq :items="messages.faq" />
  </article>
</template>
