<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { marketSnapshot } from '~/data/gomining'
import { REWARD_PROTECTION_SOURCES_READ, rewardProtectionCopy, rewardProtectionSources } from '~/data/locales/reward-protection'
import { LOCALES, MINER_WARS_PATHS, UPGRADE_PATHS } from '~/data/locales/routes'
import { readMinerLink } from '~/utils/minerLink'
import { protectionCheck } from '~/utils/protectionCheck'
import { distinctDecimals, smallAmountDecimals } from '~/utils/rewardProtection'
import { efficiencyLevels } from '~/utils/rewards'

const { locale, formats } = useSiteLocale()
const copy = computed(() => rewardProtectionCopy[locale.value])
const sources = computed(() => rewardProtectionSources(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// The payouts gmt.guru recorded, read on the server so the page renders with them, and today's market for the
// calculator's own margin (minerDay), GoMining's upgrade targets and when the latest payout was published.
const [{ data: market }, { data: history, error: historyError }] = await Promise.all([
  useFetch('/api/market', { key: 'reward-protection-market', query: { for: 'page' }, deep: false, timeout: 10000 }),
  useFetch('/api/market/history', { key: 'reward-protection-history', deep: false, timeout: 10000 })
])
const marketData = computed(() => market.value ?? marketSnapshot)
const points = computed(() => history.value?.points ?? [])
if (import.meta.server) {
  // The figures change when the daily cron records a payout, well within an hour.
  useRequestEvent()?.node.res.setHeader('Cache-Control', points.value.length ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL)
}

// A link can carry the miner (?power=100&efficiency=20&discount=0). Without one the page opens with a 20 W/TH miner
// and no discount, and the browser then fills in the visitor's remembered miner.
const { minEfficiency, maxEfficiency, maxPower, readMinerInputs } = useInvest(() => marketData.value)
const limits = { minEfficiency: minEfficiency(), maxEfficiency: maxEfficiency(), maxPower: maxPower() }
const { efficiency, power, discount, miner, typed } = useRememberedMiner(
  { efficiency: EFFICIENCY_RANGE.max, power: 100, discount: 0 },
  readMinerLink(useRoute().query, limits),
  limits,
  readMinerInputs
)
const efficiencies = efficiencyLevels(EFFICIENCY_RANGE)

const check = computed(() => miner.value ? protectionCheck(points.value, miner.value, marketData.value) : undefined)
const latest = computed(() => check.value?.latest)
const status = computed(() => !latest.value ? null : latest.value.protected ? 'protected' : latest.value.margin > 0 ? 'earns' : 'even')
const upgradeLink = computed(() => miner.value
  ? `${UPGRADE_PATHS[locale.value]}?power=${miner.value.power}&efficiency=${miner.value.efficiency}&discount=${miner.value.discount}`
  : UPGRADE_PATHS[locale.value])

const day = (date: string) => formats.value.date(date)
const longDay = (date: string) => formats.value.date(date, { day: 'numeric', month: 'long', year: 'numeric' })
// Whole sat, with one decimal below 10 sat so a small shortfall doesn't read as a round figure.
const sat = (value: number) => copy.value.sats(formats.value.number(value, value > 0 && value < 10 ? 1 : 0))
const satPerTh = (value: number) => formats.value.number(value, 2, 2)
const rate = (value: number) => formats.value.money(value, 0)
const percent = (value: number) => new Intl.NumberFormat(formats.value.language, { style: 'percent', maximumFractionDigits: 2 }).format(value / 100)
// The reward and maintenance are compared, so they print with as many decimals as they need to differ, up to 4.
const compared = computed(() => latest.value ? distinctDecimals(latest.value.rewardUsd, latest.value.maintenanceUsd) : 2)
const comparedUsd = (value: number) => {
  const digits = Math.max(compared.value, smallAmountDecimals(value))
  return formats.value.money(value, digits, digits)
}
const smallUsd = (value: number) => {
  const digits = smallAmountDecimals(value)
  return formats.value.money(value, digits, digits)
}
const signedUsd = (value: number) => `${value < 0 ? '−' : ''}${smallUsd(Math.abs(value))}`
const rowUsd = (value: number) => formats.value.money(value, value !== 0 && Math.abs(value) < 0.01 ? 4 : 2, value !== 0 && Math.abs(value) < 0.01 ? 4 : 2)
const wattsPerTh = (value: number) => formats.value.number(value, 2, 2)

const breakevenRows = computed(() => {
  if (!check.value || !latest.value) { return [] }
  const { breakeven } = check.value
  const point = latest.value.point
  const isProtected = latest.value.protected
  return [
    { key: 'btc', label: isProtected ? copy.value.btcAbove : copy.value.btcBelow, value: formats.value.money(breakeven.btcPrice, 2, 2), hint: copy.value.btcHint(satPerTh(point.rewardSatPerThDay)) },
    { key: 'payout', label: isProtected ? copy.value.payoutAbove : copy.value.payoutBelow, value: `${satPerTh(breakeven.payout)} sat/TH`, hint: copy.value.payoutHint(rate(point.btcPriceUsd)) },
    breakeven.efficiency > 0
      ? { key: 'efficiency', label: isProtected ? copy.value.efficiencyBelow : copy.value.efficiencyAbove, value: `${wattsPerTh(breakeven.efficiency)} W/TH`, hint: copy.value.efficiencyHint(percent(miner.value?.discount ?? 0)) }
      : { key: 'efficiency', label: copy.value.efficiencyBelow, value: copy.value.efficiencyNone, hint: copy.value.efficiencyNoneHint }
  ]
})
const upgradeText = computed(() => {
  if (!check.value) { return '' }
  const { breakeven, target, bestTarget } = check.value
  if (breakeven.efficiency <= 0) { return copy.value.upgradeNoneService }
  if (target !== null) { return copy.value.upgradeNamed(String(target), wattsPerTh(breakeven.efficiency)) }
  return copy.value.upgradeNone(String(bestTarget ?? EFFICIENCY_RANGE.min), wattsPerTh(breakeven.efficiency))
})

const historyRows = computed(() => check.value?.history.rows ?? [])
const range = (start: string, end: string) => copy.value.range(day(start), day(end))
const historySummary = computed(() => {
  const summary = check.value?.history
  if (!summary || !summary.recordCount) { return [] }
  const lines = [copy.value.protectedCount(formats.value.number(summary.protectedCount, 0), formats.value.number(summary.recordCount, 0))]
  lines.push(summary.lastEarned ? copy.value.lastEarned(longDay(summary.lastEarned.date)) : copy.value.neverEarned(longDay(points.value[0]?.date ?? '')))
  if (summary.protectedSince && summary.lastEarned) { lines.push(copy.value.protectedSince(longDay(summary.protectedSince.date))) }
  if (summary.missingSinceEarned.length && (summary.protectedSince || !summary.lastEarned)) {
    lines.push(copy.value.missingSince(summary.missingSinceEarned.map(gap => range(gap.start, gap.end)).join(copy.value.and)))
  }
  return lines
})

const published = computed(() => {
  const incomeDate = marketData.value.incomeDate
  const time = new Intl.DateTimeFormat(formats.value.language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).format(new Date(incomeDate))
  return copy.value.published(time, longDay(incomeDate))
})
const sourcesRead = computed(() => day(`${REWARD_PROTECTION_SOURCES_READ}T12:00:00Z`))
const minerError = computed(() => copy.value.errors.miner(limits.minEfficiency, limits.maxEfficiency, formats.value.number(limits.maxPower, 0)))
const ruleSource = (source: 'app' | 'docs') => source === 'app' ? sources.value.app : sources.value.docs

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
      <form :class="panel" @submit.prevent>
        <fieldset class="min-w-0 space-y-4" @input="typed" @change="typed">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.miner }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="protection-power"
              v-model="power"
              :label="copy.power"
              min="1"
              :max="limits.maxPower"
              step="1"
              unit="TH"
            />
            <BaseSelect id="protection-efficiency" v-model="efficiency" :label="copy.efficiency" :options="efficiencies" unit="W/TH" />
          </div>
          <BaseInput
            id="protection-discount"
            v-model="discount"
            :label="copy.discount"
            min="0"
            max="100"
            step="any"
            unit="%"
            :hint="copy.discountHint"
          />
        </fieldset>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="protection-results-title" data-protection-check>
          <p v-if="!miner" class="text-[14px] text-[#ffb0b6]" role="alert">
            {{ minerError }}
          </p>
          <p v-else-if="!check || !latest" class="text-[14px] leading-[1.6] text-muted" role="status">
            {{ historyError ? copy.errors.history : copy.errors.noRecords }}
          </p>
          <template v-else>
            <h2 id="protection-results-title" :class="heading">
              {{ copy.results(longDay(latest.date)) }}
            </h2>
            <p class="mt-1 text-[13px] text-dim">
              {{ copy.payoutLine(satPerTh(latest.point.rewardSatPerThDay), formats.money(latest.point.btcPriceUsd, 2, 2)) }}
            </p>
            <div
              class="mt-4 rounded-xl border p-4"
              :class="status === 'protected' ? 'border-[#5a4a2a] bg-[#2a2216]' : 'border-[#2f4a40] bg-[#9fdcc00d]'"
              aria-live="polite"
              :data-protection-status="status"
            >
              <p class="text-[16px] font-medium" :class="status === 'protected' ? 'text-[#ffd59a]' : 'text-[#9fdcc0]'">
                {{ status === 'protected' ? copy.protectedTitle : status === 'earns' ? copy.earnsTitle : copy.evenTitle }}
              </p>
              <template v-if="status === 'protected'">
                <p class="mt-2 text-[13px] text-muted">
                  {{ copy.appSays }}
                </p>
                <blockquote :class="quote" :cite="sources.app.url">
                  {{ copy.protectedQuote }}
                </blockquote>
                <p class="mt-2" :class="lead">
                  {{ copy.gominingQuote(copy.gominingQuoteText) }}
                </p>
              </template>
            </div>
            <dl class="mt-4 grid grid-cols-3 gap-3 to-1100:grid-cols-1">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.rewardTile }}
                </dt>
                <dd :class="tileValue" data-protection-reward>
                  {{ comparedUsd(latest.rewardUsd) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ sat(latest.rewardSat) }} · {{ copy.perDay }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.rewardHint }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.maintenanceTile }}
                </dt>
                <dd :class="tileValue" data-protection-maintenance>
                  {{ comparedUsd(latest.maintenanceUsd) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ sat(latest.maintenanceSat) }} · {{ copy.perDay }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.maintenanceHint(formats.money(latest.point.kwhPriceUsd, 2, 4), formats.money(latest.point.serviceUsdPerThDay, 2, 4)) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ latest.protected ? copy.shortfallTile : copy.receivedTile }}
                </dt>
                <dd :class="[tileValue, latest.protected ? 'text-[#ffd59a]' : 'text-[#9fdcc0]']" data-protection-net>
                  {{ latest.protected ? smallUsd(latest.shortfallUsd) : smallUsd(latest.receivedUsd) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ sat(latest.protected ? latest.shortfallSat : latest.receivedSat) }} · {{ copy.perDay }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ latest.protected ? copy.shortfallHint : copy.receivedHint }}
                </dd>
              </div>
            </dl>
          </template>
        </section>

        <section v-if="miner && check && latest" :class="panel" aria-labelledby="protection-breakeven-title" data-protection-breakeven>
          <h2 id="protection-breakeven-title" :class="heading">
            {{ latest.protected ? copy.againTitle : copy.startsTitle }}
          </h2>
          <p v-if="latest.maintenanceUsd === 0" class="mt-3 text-[14px] leading-[1.6] text-muted">
            {{ copy.noMaintenance }}
          </p>
          <template v-else>
            <dl class="mt-3 grid grid-cols-3 gap-3 to-1100:grid-cols-1">
              <div v-for="row in breakevenRows" :key="row.key" :class="tile" :data-breakeven="row.key">
                <dt class="text-[13px] text-dim">
                  {{ row.label }}
                </dt>
                <dd :class="tileValue">
                  {{ row.value }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ row.hint }}
                </dd>
              </div>
            </dl>
            <p class="mt-3" :class="lead">
              {{ copy.otherThingsEqual }}
            </p>
            <p class="mt-3 text-[13px] text-muted">
              {{ copy.breakevenQuoteIntro }}
            </p>
            <blockquote :class="quote" :cite="sources.app.url">
              {{ copy.breakevenQuote }}
            </blockquote>
            <template v-if="latest.protected">
              <h3 class="mt-5 text-[15px] font-medium text-label">
                {{ copy.upgradeTitle }}
              </h3>
              <p class="mt-2 text-[14px] leading-[1.6] text-muted" data-protection-upgrade>
                {{ upgradeText }}
              </p>
              <p class="mt-2 text-[14px]">
                <a :class="link" :href="upgradeLink" :hreflang="LOCALES[locale].tag" data-protection-upgrade-link>{{ copy.upgradeLink }}</a>
              </p>
            </template>
          </template>
        </section>

        <section v-if="miner && latest" :class="panel" aria-labelledby="protection-off-title">
          <h2 id="protection-off-title" :class="heading">
            {{ copy.offTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
          </h2>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted" data-protection-off>
            {{ latest.protected
              ? copy.offProtected(comparedUsd(latest.rewardUsd), sat(latest.rewardSat), comparedUsd(latest.maintenanceUsd), signedUsd(latest.margin))
              : copy.offEarns }}
          </p>
          <p class="mt-3 text-[13px] text-muted">
            {{ copy.offOnly }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.offOnlyQuote }}
          </blockquote>
          <p class="mt-3 text-[13px] text-muted">
            {{ copy.offConfirmIntro }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.offConfirmQuote }}
          </blockquote>
        </section>
      </div>
    </div>

    <section v-if="miner && check && historyRows.length" class="mt-6" :class="panel" aria-labelledby="protection-history-title" data-protection-history>
      <h2 id="protection-history-title" :class="heading">
        {{ copy.historyTitle(formats.number(check.history.recordCount, 0)) }}
      </h2>
      <ul class="mt-2 max-w-[820px] space-y-1 text-[14px] leading-[1.6] text-muted">
        <li v-for="line in historySummary" :key="line">
          {{ line }}
        </li>
      </ul>
      <div class="focus-ring mt-3 overflow-x-auto" role="region" :aria-label="copy.historyTable" tabindex="0">
        <table class="w-full text-[13px] tabular-nums to-480:text-[11px]">
          <caption class="sr-only">
            {{ copy.historyTable }}
          </caption>
          <thead class="align-bottom text-dim">
            <tr>
              <th scope="col" :class="cell" class="font-normal">
                {{ copy.recordColumn }}
              </th>
              <th scope="col" :class="cell" class="font-normal">
                {{ copy.payoutColumn }}
              </th>
              <th scope="col" :class="cell" class="font-normal">
                {{ copy.rateColumn }}
              </th>
              <th scope="col" :class="cell" class="font-normal">
                {{ copy.rewardColumn }}
              </th>
              <th scope="col" :class="cell" class="font-normal">
                {{ copy.maintenanceColumn }}
              </th>
              <th scope="col" :class="cell" class="font-normal">
                {{ copy.receivedColumn }}
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-for="row in historyRows" :key="row.kind === 'record' ? row.entry.date : `missing-${row.start}`">
              <tr v-if="row.kind === 'record'" :data-record="row.entry.date">
                <th scope="row" :class="cell" class="whitespace-nowrap font-medium text-label">
                  {{ day(row.entry.date) }}
                </th>
                <td :class="cell" class="text-muted">
                  {{ satPerTh(row.entry.point.rewardSatPerThDay) }}
                </td>
                <td :class="cell" class="whitespace-nowrap text-muted">
                  {{ rate(row.entry.point.btcPriceUsd) }}
                </td>
                <td :class="cell" class="text-muted">
                  {{ rowUsd(row.entry.rewardUsd) }}
                </td>
                <td :class="cell" class="text-muted">
                  {{ rowUsd(row.entry.maintenanceUsd) }}
                </td>
                <td :class="cell" class="text-text">
                  {{ rowUsd(row.entry.receivedUsd) }}
                  <span v-if="row.entry.protected" class="block whitespace-nowrap text-[11px] text-[#ffd59a]">{{ copy.protectedMark }}</span>
                </td>
              </tr>
              <tr v-else data-record-missing>
                <td :class="cell" class="text-[#ffd59a]" colspan="6">
                  {{ copy.missingRow(range(row.start, row.end)) }}
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p class="mt-3" :class="lead">
        {{ copy.recordHint }}
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="protection-rules-title">
      <h2 id="protection-rules-title" :class="heading">
        {{ copy.rulesTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <div class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 to-800:grid-cols-1">
        <div v-for="rule in copy.rules" :key="rule.title" class="min-w-0">
          <h3 class="text-[14px] font-medium text-label">
            {{ rule.title }}
          </h3>
          <blockquote :class="quote" :cite="ruleSource(rule.source).url">
            {{ rule.quote }}
          </blockquote>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ rule.text }}
            <a :class="link" class="whitespace-nowrap text-[13px]" :href="ruleSource(rule.source).url" :hreflang="ruleSource(rule.source).hreflang">{{ rule.source === 'app' ? copy.appWording : copy.docsWording }}</a>
          </p>
        </div>
        <div class="min-w-0">
          <h3 class="text-[14px] font-medium text-label">
            {{ copy.clanTitle }}
          </h3>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ copy.clanText }}
          </p>
          <blockquote :class="quote" :cite="sources.app.url">
            {{ copy.clanQuote }}
          </blockquote>
          <p class="mt-2 text-[14px]">
            <a :class="link" :href="MINER_WARS_PATHS[locale]" :hreflang="LOCALES[locale].tag" data-protection-miner-wars>{{ copy.clanLink }}</a>
          </p>
        </div>
        <div class="min-w-0">
          <h3 class="text-[14px] font-medium text-label">
            {{ copy.publishedTitle }}
          </h3>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted" data-protection-published>
            {{ published }}
            <a :class="link" class="whitespace-nowrap text-[13px]" :href="sources.app.url" :hreflang="sources.app.hreflang">{{ copy.appWording }}</a>
          </p>
        </div>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="protection-sources-title">
      <h2 id="protection-sources-title" :class="heading">
        {{ copy.sourcesTitle(sourcesRead) }}
      </h2>
      <p v-if="copy.sourcesLanguage" class="mt-2" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li v-for="source in sources.list" :key="source.url" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" :hreflang="source.hreflang" :href="source.url">{{ source.label }}</a>
        </li>
      </ul>
    </section>
  </div>
</template>
