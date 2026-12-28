<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { marketSnapshot } from '~/data/gomining'
import { LOCALES, REWARD_PROTECTION_PATHS } from '~/data/locales/routes'
import { telegramPost, WITHDRAWAL_SOURCES_READ, withdrawalCopy, withdrawalSources } from '~/data/locales/withdrawal'
import { readMinerLink } from '~/utils/minerLink'
import { efficiencyLevels } from '~/utils/rewards'
import { readWallet, WITHDRAWAL_DEFAULTS, withdrawalPlan } from '~/utils/withdrawal'

const { locale, formats } = useSiteLocale()
const copy = computed(() => withdrawalCopy[locale.value])
const sources = computed(() => withdrawalSources(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// The payouts gmt.guru recorded, read on the server so the page renders with them, and today's market for the
// calculator's own margin (minerDay).
const [{ data: market }, { data: history, error: historyError }] = await Promise.all([
  useFetch('/api/market', { key: 'withdrawal-market', query: { for: 'page' }, deep: false, timeout: 10000 }),
  useFetch('/api/market/history', { key: 'withdrawal-history', deep: false, timeout: 10000 })
])
const marketData = computed(() => market.value ?? marketSnapshot)
const points = computed(() => history.value?.points ?? [])
if (import.meta.server) {
  // The figures change when the daily cron records a payout, well within an hour.
  useRequestEvent()?.node.res.setHeader('Cache-Control', points.value.length ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL)
}

// A link can carry the miner (?power=100&efficiency=12&discount=20). Without one the page opens with 10 TH at
// 12 W/TH and 20% off, and the browser then fills in the visitor's remembered miner.
const { minEfficiency, maxEfficiency, maxPower, readMinerInputs } = useInvest(() => marketData.value)
const limits = { minEfficiency: minEfficiency(), maxEfficiency: maxEfficiency(), maxPower: maxPower() }
const { efficiency, power, discount, miner, typed } = useRememberedMiner(
  { efficiency: 12, power: 10, discount: 20 },
  readMinerLink(useRoute().query, limits),
  limits,
  readMinerInputs
)
const efficiencies = efficiencyLevels(EFFICIENCY_RANGE)

// The wallet isn't remembered: the balance changes every day, and the minimum and fee are GoMining's.
const balance = ref<number | ''>(WITHDRAWAL_DEFAULTS.balanceSat)
const minimum = ref<number | ''>(WITHDRAWAL_DEFAULTS.minimumSat)
const fee = ref<number | ''>(WITHDRAWAL_DEFAULTS.feeSat)
const wallet = computed(() => readWallet(balance.value, minimum.value, fee.value))

const plan = computed(() => miner.value && wallet.value ? withdrawalPlan(points.value, miner.value, marketData.value, wallet.value) : undefined)
const day = computed(() => plan.value?.day)
const protectionLink = computed(() => miner.value
  ? `${REWARD_PROTECTION_PATHS[locale.value]}?power=${miner.value.power}&efficiency=${miner.value.efficiency}&discount=${miner.value.discount}`
  : REWARD_PROTECTION_PATHS[locale.value])

const longDay = (date: string) => formats.value.date(date, { day: 'numeric', month: 'long', year: 'numeric' })
const sat = (value: number) => copy.value.sats(formats.value.number(value, 0))
const satPerDay = (value: number) => copy.value.sats(formats.value.number(value, 2, 2))
// Below $1 a day's receipt needs five decimals to show what a small miner gets ($0.05526, $0.00087).
const perDayUsd = (value: number) => formats.value.money(value, value > 0 && value < 1 ? 5 : 2)
const usd = (value: number) => formats.value.money(value, 2)
const share = (value: number) => new Intl.NumberFormat(formats.value.language, { style: 'percent', maximumFractionDigits: 2 }).format(value)
const percent = (value: number) => share(value / 100)
const wholeDays = (count: number) => copy.value.days(count, formats.value.number(count, 0))
const fractionDays = (count: number) => {
  const rounded = Number(count.toFixed(2))
  return copy.value.days(rounded, formats.value.number(count, 2, 2))
}
const satPerTh = (value: number) => formats.value.number(value, 2, 2)
const daysText = (days: number | null) => days === null ? copy.value.never : days === 0 ? copy.value.now : wholeDays(days)
const receivesNothing = computed(() => !!plan.value && !(plan.value.perDaySat > 0))
const defaultsDate = computed(() => longDay(`${WITHDRAWAL_DEFAULTS.date}T12:00:00Z`))
const sourcesRead = computed(() => formats.value.date(`${WITHDRAWAL_SOURCES_READ}T12:00:00Z`))
const minerError = computed(() => copy.value.errors.miner(limits.minEfficiency, limits.maxEfficiency, formats.value.number(limits.maxPower, 0)))
const needSource = (source: 'app' | 'rewards' | 'withdraw') => sources.value[source]
const needLabel = (source: 'app' | 'rewards' | 'withdraw') => source === 'app' ? copy.value.appWording : source === 'rewards' ? copy.value.rewardsDocs : copy.value.withdrawDocs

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
              id="withdrawal-power"
              v-model="power"
              :label="copy.power"
              min="1"
              :max="limits.maxPower"
              step="1"
              unit="TH"
            />
            <BaseSelect id="withdrawal-efficiency" v-model="efficiency" :label="copy.efficiency" :options="efficiencies" unit="W/TH" />
          </div>
          <BaseInput
            id="withdrawal-discount"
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
            {{ copy.wallet }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <BaseInput
            id="withdrawal-balance"
            v-model="balance"
            :label="copy.balance"
            min="0"
            step="1"
            unit="sat"
            :hint="copy.balanceHint"
          />
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="withdrawal-minimum"
              v-model="minimum"
              :label="copy.minimum"
              min="1"
              step="1"
              unit="sat"
            />
            <BaseInput
              id="withdrawal-fee"
              v-model="fee"
              :label="copy.fee"
              min="0"
              step="1"
              unit="sat"
            />
          </div>
          <p :class="lead" data-withdrawal-defaults>
            {{ copy.defaultsHint(defaultsDate) }}
            <a :class="link" class="whitespace-nowrap" :href="telegramPost(4484)" hreflang="en">{{ copy.postLink(defaultsDate) }}</a>
          </p>
        </fieldset>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="withdrawal-results-title" data-withdrawal-results>
          <p v-if="!miner" class="text-[14px] text-[#ffb0b6]" role="alert">
            {{ minerError }}
          </p>
          <p v-else-if="!wallet" class="text-[14px] text-[#ffb0b6]" role="alert">
            {{ copy.errors.wallet }}
          </p>
          <p v-else-if="!plan || !day" class="text-[14px] leading-[1.6] text-muted" role="status">
            {{ historyError ? copy.errors.history : copy.errors.noRecords }}
          </p>
          <template v-else>
            <h2 id="withdrawal-results-title" :class="heading">
              {{ copy.results(longDay(day.date)) }}
            </h2>
            <p class="mt-1 text-[13px] text-dim">
              {{ copy.payoutLine(satPerTh(day.point.rewardSatPerThDay), formats.money(day.point.btcPriceUsd, 2, 2)) }}
            </p>
            <dl class="mt-4 grid grid-cols-3 gap-3 to-1100:grid-cols-1" aria-live="polite">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.receivedTile }}
                </dt>
                <dd :class="tileValue" data-withdrawal-received-sat>
                  {{ satPerDay(plan.perDaySat) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted" data-withdrawal-received-usd>
                  {{ perDayUsd(plan.perDayUsd) }} · {{ copy.perDay }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.receivedHint }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.minimumTile }}
                </dt>
                <dd :class="[tileValue, plan.minimumDays === null ? 'text-[#ffd59a]' : '']" data-withdrawal-minimum-days>
                  {{ daysText(plan.minimumDays) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ plan.minimumDays === 0 ? copy.nowHint : copy.minimumHint(sat(wallet.minimumSat)) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.feeTile }}
                </dt>
                <dd :class="tileValue" data-withdrawal-fee-share>
                  {{ share(plan.minimumShare) }}
                </dd>
                <dd class="mt-1 text-[14px] text-muted">
                  {{ copy.feeShare(share(plan.minimumShare), sat(wallet.minimumSat)) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted" data-withdrawal-fee-days>
                  {{ plan.feeDays === null ? copy.feeDaysNever : copy.feeDays(fractionDays(plan.feeDays)) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.feeArrives(sat(plan.minimumArrivesSat)) }}
                </dd>
              </div>
            </dl>
            <p v-if="plan.balanceShare !== null" class="mt-3 text-[14px] text-muted" data-withdrawal-balance-share>
              {{ copy.balanceShare(share(plan.balanceShare), sat(wallet.balanceSat)) }}
            </p>
            <div v-if="receivesNothing" class="mt-4 rounded-xl border border-[#5a4a2a] bg-[#2a2216] p-4" data-withdrawal-never>
              <p class="text-[14px] leading-[1.6] text-[#ffd59a]">
                {{ day.protected ? copy.neverHint : copy.neverEven }}
              </p>
              <p v-if="day.protected" class="mt-2 text-[14px]">
                <a :class="link" :href="protectionLink" :hreflang="LOCALES[locale].tag" data-withdrawal-protection-link>{{ copy.protectionLink }}</a>
              </p>
            </div>
          </template>
        </section>

        <section v-if="miner && wallet && plan" :class="panel" aria-labelledby="withdrawal-steps-title" data-withdrawal-steps>
          <h2 id="withdrawal-steps-title" :class="heading">
            {{ copy.stepsTitle }}
          </h2>
          <div class="focus-ring mt-3 overflow-x-auto" role="region" :aria-label="copy.stepsTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <caption class="sr-only">
                {{ copy.stepsTable }}
              </caption>
              <thead class="align-bottom text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.shareColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.amountColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.usdColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.daysColumn }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="step in plan.steps" :key="step.percent" :data-fee-step="step.percent">
                  <th scope="row" :class="cell" class="whitespace-nowrap font-medium text-label">
                    {{ percent(step.percent) }}
                  </th>
                  <td v-if="step.belowMinimum" :class="cell" class="text-muted" colspan="3">
                    {{ copy.belowMinimum(percent(step.percent)) }}
                  </td>
                  <template v-else>
                    <td :class="cell" class="text-muted">
                      {{ sat(step.amountSat) }}
                    </td>
                    <td :class="cell" class="text-muted">
                      {{ usd(step.amountUsd) }}
                    </td>
                    <td :class="[cell, step.days === null ? 'text-[#ffd59a]' : 'text-text']">
                      {{ daysText(step.days) }}
                    </td>
                  </template>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3" :class="lead">
            {{ copy.stepsHint }}
          </p>
          <p class="mt-2 text-[13px] leading-[1.6] text-muted" data-withdrawal-assumptions>
            {{ copy.assumptions }}
          </p>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="withdrawal-how-title">
      <h2 id="withdrawal-how-title" :class="heading">
        {{ copy.howTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <p class="mt-2 text-[14px] text-muted">
        {{ copy.howIntro }}
      </p>
      <ol class="mt-2 max-w-[820px] list-decimal space-y-1 pl-5 text-[14px] leading-[1.6] text-muted marker:text-dim">
        <li v-for="step in copy.howSteps" :key="step">
          {{ step }}
        </li>
      </ol>
      <p class="mt-3 text-[13px] text-muted">
        {{ copy.checkQuoteIntro }}
      </p>
      <blockquote :class="quote" :cite="sources.withdraw.url">
        {{ copy.checkQuote }}
      </blockquote>
      <p class="mt-2 text-[13px]">
        <a :class="link" :href="sources.withdraw.url" :hreflang="sources.withdraw.hreflang">{{ copy.withdrawDocs }}</a>
      </p>

      <h3 class="mt-6 text-[15px] font-medium text-label">
        {{ copy.needsTitle }}
      </h3>
      <div class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 to-800:grid-cols-1" data-withdrawal-needs>
        <div v-for="need in copy.needs" :key="need.title" class="min-w-0">
          <h4 class="text-[14px] font-medium text-label">
            {{ need.title }}
          </h4>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ need.text }}
          </p>
          <blockquote v-if="need.quote" :class="quote" :cite="needSource(need.source).url">
            {{ need.quote }}
          </blockquote>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="needSource(need.source).url" :hreflang="needSource(need.source).hreflang">{{ needLabel(need.source) }}</a>
          </p>
        </div>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="withdrawal-history-title" data-withdrawal-history>
      <h2 id="withdrawal-history-title" :class="heading">
        {{ copy.historyTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <p v-if="copy.englishPost" class="mt-2" :class="lead">
        {{ copy.englishPost }}
      </p>
      <ol class="mt-3 space-y-5">
        <li v-for="entry in copy.history" :key="entry.date" class="min-w-0" :data-fee-history="entry.date">
          <h3 class="text-[14px] font-medium text-label">
            <time :datetime="entry.date">{{ longDay(`${entry.date}T12:00:00Z`) }}</time>
          </h3>
          <p class="mt-1 text-[14px] leading-[1.6] text-muted">
            {{ entry.text }}
          </p>
          <blockquote :class="quote" :cite="telegramPost(entry.post)" lang="en">
            {{ entry.quote }}
          </blockquote>
          <p class="mt-2 text-[13px]">
            <a :class="link" :href="telegramPost(entry.post)" hreflang="en">{{ copy.postLink(longDay(`${entry.date}T12:00:00Z`)) }}</a>
          </p>
        </li>
      </ol>
    </section>

    <section class="mt-6 rounded-2xl border border-[#5a4a2a] bg-[#2a2216] p-[26px] to-1100:p-[22px] to-480:p-[17px]" aria-labelledby="withdrawal-scam-title" data-withdrawal-scam>
      <h2 id="withdrawal-scam-title" class="text-[17px] font-medium text-[#ffd59a]">
        {{ copy.scamTitle }}
      </h2>
      <p class="mt-2 text-[14px] leading-[1.6] text-muted">
        {{ copy.scamText }}
      </p>
      <blockquote :class="quote" :cite="telegramPost(4578)" lang="en">
        {{ copy.scamQuote }}
      </blockquote>
      <p class="mt-2 text-[13px]">
        <a :class="link" :href="telegramPost(4578)" hreflang="en">{{ copy.postLink(longDay('2026-10-26T12:00:00Z')) }}</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="withdrawal-sources-title">
      <h2 id="withdrawal-sources-title" :class="heading">
        {{ copy.sourcesTitle(sourcesRead) }}
      </h2>
      <p v-if="copy.sourcesLanguage" class="mt-2" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li v-for="source in sources.list" :key="source.url" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" :hreflang="source.hreflang" :href="source.url">{{ source.label }}</a>
        </li>
        <li v-for="entry in copy.history" :key="entry.post" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" hreflang="en" :href="telegramPost(entry.post)">{{ copy.postLink(longDay(`${entry.date}T12:00:00Z`)) }}</a>
        </li>
        <li class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" hreflang="en" :href="telegramPost(4578)">{{ copy.postLink(longDay('2026-10-26T12:00:00Z')) }}</a>
        </li>
      </ul>
    </section>
  </div>
</template>
