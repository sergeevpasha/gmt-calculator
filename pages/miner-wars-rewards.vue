<script setup lang="ts">
import { useInvest } from '~/composables/useInvest'
import { CDN_CACHE_CONTROL, SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { marketSnapshot } from '~/data/gomining'
import { GAME_RULES_PDF, MINER_WARS_SOURCES_READ, minerWarsCopy, minerWarsSources, ruleSourceUrl } from '~/data/locales/miner-wars'
import { LOCALES, MAINTENANCE_PATHS, REWARD_PROTECTION_PATHS, REWARDS_PATHS } from '~/data/locales/routes'
import { DAY_MS } from '~/utils/lock'
import { compareModes, CYCLE_DAYS, cycleDays, dayTime, miningModeCycle, settledCycles, switchCost } from '~/utils/minerWars'
import { readMinerLink } from '~/utils/minerLink'
import { efficiencyLevels } from '~/utils/rewards'

const { locale, formats } = useSiteLocale()
const copy = computed(() => minerWarsCopy[locale.value])
const sources = computed(() => minerWarsSources(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// The payouts gmt.guru recorded, read on the server so the page renders with them, and today's market for the
// calculator's own net (minerDay), which takes each day's fees from its record.
const [{ data: market }, { data: history, error: historyError }] = await Promise.all([
  useFetch('/api/market', { key: 'miner-wars-market', query: { for: 'page' }, deep: false, timeout: 10000 }),
  useFetch('/api/market/history', { key: 'miner-wars-history', deep: false, timeout: 10000 })
])
const marketData = computed(() => market.value ?? marketSnapshot)
const points = computed(() => history.value?.points ?? [])
if (import.meta.server) {
  // The figures change when the daily cron records a payout and when a Cycle settles, both well within an hour.
  useRequestEvent()?.node.res.setHeader('Cache-Control', points.value.length ? CDN_CACHE_CONTROL : SHORT_CDN_CACHE_CONTROL)
}

// The moment the settled Cycles are read at, taken once on the server and reused by the browser, so both list
// the same Cycles.
const now = useState('miner-wars-now', () => Date.now()).value
const cycles = computed(() => settledCycles(points.value, now))

// A link can carry the miner (?power=100&efficiency=12&discount=20), the Cycle (?cycle=2026-12-15, its Tuesday)
// and the Miner Wars BTC (?minerWars=0.00004). Anything missing or unreadable starts with its default.
const query = useRoute().query
const { minEfficiency, maxEfficiency, maxPower, readMinerInputs } = useInvest(() => marketData.value)
const limits = { minEfficiency: minEfficiency(), maxEfficiency: maxEfficiency(), maxPower: maxPower() }
const { efficiency, power, discount, miner, typed } = useRememberedMiner(
  { efficiency: EFFICIENCY_RANGE.min, power: 100, discount: 20 },
  readMinerLink(query, limits),
  limits,
  readMinerInputs
)
const queryText = (key: string) => typeof query[key] === 'string' ? (query[key] as string).trim() : ''
const linkedCycle = dayTime(queryText('cycle'))
const cycle = ref<number>(cycles.value.includes(linkedCycle) ? linkedCycle : cycles.value[0] ?? 0)
const linkedBtc = queryText('minerWars')
const minerWarsBtc = ref<number | string>(/^\d+(?:\.\d+)?$/.test(linkedBtc) ? Number(linkedBtc) : '')

const efficiencies = efficiencyLevels(EFFICIENCY_RANGE)
const day = (date: string | number) => formats.value.date(typeof date === 'number' ? new Date(date).toISOString() : date)
const weekday = (date: string) => formats.value.date(date, { weekday: 'short', day: 'numeric', month: 'short' })
const recorded = computed(() => new Set(points.value.map(point => point.date)))
const cycleOptions = computed(() => cycles.value.map((start) => {
  const label = copy.value.cycleOption(day(start), day(start + CYCLE_DAYS * DAY_MS))
  const complete = cycleDays(start).every(({ recordDate }) => recorded.value.has(recordDate))
  return { value: start, label: complete ? label : copy.value.cycleMissing(label) }
}))

const result = computed(() => miner.value && cycles.value.includes(cycle.value)
  ? miningModeCycle(points.value, cycle.value, miner.value, marketData.value)
  : null)
// Every day of the Cycle, with its recorded payout or none.
const dailyRows = computed(() => result.value
  ? cycleDays(result.value.start).map(({ day }) => ({ day, entry: result.value?.days.find(entry => entry.day === day) }))
  : [])
const latest = computed(() => points.value.at(-1))
const switching = computed(() => miner.value && latest.value ? switchCost(latest.value, miner.value, marketData.value) : null)

// Text that isn't a number, or a number below zero, is an entry the comparison can't use.
const minerWarsError = computed(() => typeof minerWarsBtc.value === 'string'
  ? minerWarsBtc.value !== ''
  : !Number.isFinite(minerWarsBtc.value) || minerWarsBtc.value < 0)
const enteredBtc = computed(() => typeof minerWarsBtc.value === 'number' && Number.isFinite(minerWarsBtc.value) && minerWarsBtc.value >= 0 ? minerWarsBtc.value : null)
const comparison = computed(() => result.value?.totalBtc !== undefined && enteredBtc.value !== null
  ? compareModes(result.value.totalBtc, enteredBtc.value)
  : null)

const btc = (value: number) => `${formats.value.number(value, 8, 8)} BTC`
const usd = (value: number) => value > 0 && value < 0.01 ? formats.value.money(value, 4, 4) : formats.value.money(value)
const percent = (value: number) => formats.value.percent(value, 1)
const latestBtcPrice = computed(() => latest.value?.btcPriceUsd ?? marketData.value.btcPriceUsd)
const missingDays = computed(() => result.value?.missing.map(weekday).join(', ') ?? '')
const sourcesRead = computed(() => day(`${MINER_WARS_SOURCES_READ}T12:00:00Z`))
const minerError = computed(() => copy.value.errors.miner(limits.minEfficiency, limits.maxEfficiency, formats.value.number(limits.maxPower, 0)))

// The guide's two-win example: hypothetical seven-day fee inputs in sats at average round power.
const fund = 40_000_000
const multiplierSum = 2_000
const averageRoundPower = 200_000
const memberShare = 44 / 880
const serviceAtAveragePower = 5_000_000
const rounds = [
  { multiplier: 8, power: 220_000, electricityAtAveragePower: 30_000_000 },
  { multiplier: 4, power: 180_000, electricityAtAveragePower: 40_000_000 }
].map(({ multiplier, power, electricityAtAveragePower }) => {
  const share = (multiplier / multiplierSum) * (power / averageRoundPower) * memberShare
  const gross = Math.round(fund * share)
  const electricity = Math.round(electricityAtAveragePower * share)
  const service = Math.round(serviceAtAveragePower * share)
  return { multiplier, gross, electricity, service, credited: Math.max(0, gross - electricity - service) }
})
const exampleRows = computed(() => (['gross', 'electricity', 'service', 'credited'] as const).map((key) => {
  const values = rounds.map(round => round[key])
  return { key, label: copy.value.exampleRows[key], amounts: [...values, values.reduce((total, value) => total + value, 0)] }
}))
const exampleBtc = (sats: number) => formats.value.number(sats / 100_000_000, 8, 8)

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const tag = 'ml-auto rounded-full border px-2 py-px text-[11px] font-normal'
const goMiningTag = `${tag} border-[#3b3456] text-[#c2b2ff]`
const yoursTag = `${tag} border-[#2f4a40] text-[#9fdcc0]`
const cell = 'border-b border-border py-2.5 pl-3 text-right first:pl-0 first:text-left to-480:pl-1.5'
const link = 'focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text'
const tile = 'min-w-0 rounded-xl border border-border p-4'
const tileValue = 'mt-1 font-display text-[22px] font-[650] tabular-nums [overflow-wrap:anywhere]'
const body = 'mt-3 max-w-[820px] text-[14px] leading-[1.7] text-muted'
const heading = 'flex items-center text-[17px] font-medium'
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
              id="miner-wars-power"
              v-model="power"
              :label="copy.power"
              min="1"
              :max="limits.maxPower"
              step="1"
              unit="TH"
            />
            <BaseSelect id="miner-wars-efficiency" v-model="efficiency" :label="copy.efficiency" :options="efficiencies" unit="W/TH" />
          </div>
          <BaseInput
            id="miner-wars-discount"
            v-model="discount"
            :label="copy.discount"
            min="0"
            max="100"
            step="any"
            unit="%"
            :hint="copy.discountHint"
          />
        </fieldset>

        <div class="mt-6 min-w-0 space-y-4 border-t border-border pt-6">
          <template v-if="cycleOptions.length">
            <BaseSelect id="miner-wars-cycle" v-model="cycle" :label="copy.cycle" :options="cycleOptions" aria-describedby="miner-wars-cycle-hint" />
            <p id="miner-wars-cycle-hint" :class="lead">
              {{ copy.cycleHint }}
            </p>
          </template>
          <p v-else class="text-[14px] text-[#ffb0b6]" role="alert">
            {{ historyError ? copy.errors.history : copy.errors.noCycles }}
          </p>
          <BaseInput
            id="miner-wars-btc"
            v-model="minerWarsBtc"
            :label="copy.minerWarsBtc"
            min="0"
            step="any"
            unit="BTC"
            :hint="copy.minerWarsHint"
            optional
            preserve-invalid
          >
            <template #label-extra>
              <span :class="yoursTag">{{ copy.yours }}</span>
            </template>
          </BaseInput>
          <p v-if="minerWarsError" class="text-[13px] text-[#ffb0b6]" role="alert">
            {{ copy.errors.minerWars }}
          </p>
        </div>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="miner-wars-results-title">
          <h2 id="miner-wars-results-title" :class="heading">
            {{ copy.results }}
          </h2>
          <p v-if="!miner" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
            {{ minerError }}
          </p>
          <template v-else-if="result">
            <p class="mt-1 text-[13px] text-dim">
              {{ copy.cycleOption(day(result.start), day(result.end)) }}
            </p>
            <div v-if="result.missing.length" class="mt-4 rounded-xl border border-[#5a4a2a] bg-[#2a2216] p-4" role="status">
              <h3 class="text-[14px] font-medium text-[#ffd59a]">
                {{ copy.missingTitle }}
              </h3>
              <p class="mt-1 text-[14px] leading-[1.6] text-muted">
                {{ copy.missingText(missingDays) }}
              </p>
            </div>
            <dl v-else class="mt-4 grid grid-cols-2 gap-3 to-1100:grid-cols-1" aria-live="polite">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.miningTotal }}
                </dt>
                <dd :class="tileValue">
                  {{ btc(result.totalBtc ?? 0) }}
                </dd>
                <dd class="mt-1 text-[14px] tabular-nums text-muted">
                  {{ usd(result.totalUsd ?? 0) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.miningTotalHint(formats.number(result.days.length, 0)) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="flex items-center text-[13px] text-dim">
                  {{ copy.minerWarsPaid }} <span :class="yoursTag">{{ copy.yours }}</span>
                </dt>
                <template v-if="enteredBtc !== null">
                  <dd :class="tileValue">
                    {{ btc(enteredBtc) }}
                  </dd>
                  <dd class="mt-1" :class="lead">
                    {{ copy.enteredHint }}
                  </dd>
                </template>
                <dd v-else class="mt-2 text-[14px] leading-[1.6] text-muted">
                  {{ copy.enterMinerWars }}
                </dd>
              </div>
            </dl>
            <div v-if="comparison" class="mt-4 rounded-xl border border-[#3b3456] bg-[#9b76f012] p-4" aria-live="polite">
              <p class="text-[16px] font-medium text-text">
                {{ comparison.better === 'equal' ? copy.equal : comparison.better === 'minerWars' ? copy.betterMinerWars : copy.betterMining }}
                <template v-if="comparison.better !== 'equal'">
                  {{ copy.byAmount(btc(comparison.difference), usd(comparison.difference * latestBtcPrice)) }}
                </template>
              </p>
              <p v-if="comparison.better !== 'equal' && comparison.relative !== undefined" class="mt-1 text-[13px] text-muted">
                {{ copy.byPercent(percent(Math.abs(comparison.relative))) }}
              </p>
            </div>
            <p class="mt-3" :class="lead">
              {{ copy.wholeCycle }}
            </p>
          </template>
          <p v-else class="mt-4 text-[14px] leading-[1.6] text-muted" role="status">
            {{ historyError ? copy.errors.history : copy.errors.noCycles }}
          </p>
        </section>

        <section v-if="miner && switching" :class="panel" aria-labelledby="miner-wars-switch-title">
          <h2 id="miner-wars-switch-title" :class="heading">
            {{ copy.switchTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
          </h2>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ copy.switchIntro(day(switching.day.day)) }}
          </p>
          <dl class="mt-3 grid grid-cols-2 gap-3 to-1100:grid-cols-1">
            <div v-for="direction in (['join', 'leave'] as const)" :key="direction" :class="tile">
              <dt class="text-[13px] text-dim">
                {{ direction === 'join' ? copy.joinTitle : copy.leaveTitle }}
              </dt>
              <dd :class="tileValue">
                {{ btc(switching[direction].btc) }}
              </dd>
              <dd class="mt-1 text-[14px] tabular-nums text-muted">
                {{ copy.days(switching[direction].days) }} · {{ usd(switching[direction].usd) }}
              </dd>
              <dd class="mt-1" :class="lead">
                {{ direction === 'join' ? copy.joinText : copy.leaveText }}
              </dd>
            </div>
          </dl>
          <p v-if="switching.day.protected" class="mt-3" :class="lead">
            {{ copy.switchZero }}
          </p>
        </section>

        <section v-if="result" :class="panel" aria-labelledby="miner-wars-daily-title">
          <h2 id="miner-wars-daily-title" :class="heading">
            {{ copy.dailyTitle }}
          </h2>
          <div class="focus-ring mt-3 overflow-x-auto" role="region" :aria-label="copy.dailyTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[11px]">
              <caption class="sr-only">
                {{ copy.dailyTable }}
              </caption>
              <thead class="align-bottom text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.dayColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.rewardColumn }} (BTC)
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.maintenanceColumn }} (BTC)
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.netColumn }} (BTC)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in dailyRows" :key="row.day">
                  <th scope="row" :class="cell" class="whitespace-nowrap font-medium text-label">
                    {{ weekday(row.day) }}
                  </th>
                  <template v-if="row.entry">
                    <td :class="cell" class="text-muted">
                      {{ formats.number(row.entry.rewardBtc, 8, 8) }}
                    </td>
                    <td :class="cell" class="text-muted">
                      {{ formats.number(row.entry.maintenanceBtc, 8, 8) }}
                    </td>
                    <td :class="cell" class="text-text">
                      {{ formats.number(row.entry.netBtc, 8, 8) }}
                      <a v-if="row.entry.protected" :href="REWARD_PROTECTION_PATHS[locale]" :hreflang="LOCALES[locale].tag" class="block text-[11px] text-[#ffd59a] underline decoration-[#ffd59a66] underline-offset-2 hover:text-text" data-protection-link>{{ copy.protected }}</a>
                    </td>
                  </template>
                  <td v-else :class="cell" class="text-[#ffd59a]" colspan="3">
                    {{ copy.noRecord }}
                  </td>
                </tr>
                <tr v-if="result.totalBtc !== undefined">
                  <th scope="row" :class="cell" class="font-medium text-text">
                    {{ copy.totalRow }}
                  </th>
                  <td :class="cell" class="text-muted">
                    {{ formats.number(result.days.reduce((total, entry) => total + entry.rewardBtc, 0), 8, 8) }}
                  </td>
                  <td :class="cell" class="text-muted">
                    {{ formats.number(result.days.reduce((total, entry) => total + entry.maintenanceBtc, 0), 8, 8) }}
                  </td>
                  <td :class="cell" class="font-medium text-text">
                    {{ formats.number(result.totalBtc, 8, 8) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3" :class="lead" data-rounded-note>
            {{ copy.roundedNote }}
          </p>
          <p class="mt-3" :class="lead">
            {{ copy.dailyHint }}
          </p>
          <p class="mt-2" :class="lead">
            {{ copy.protectionOff }}
          </p>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="miner-wars-rules-title">
      <h2 id="miner-wars-rules-title" :class="heading">
        {{ copy.rulesTitle }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <div class="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 to-800:grid-cols-1">
        <div v-for="rule in copy.rules" :key="rule.title" class="min-w-0">
          <h3 class="text-[14px] font-medium text-label">
            {{ rule.title }}
          </h3>
          <p class="mt-1 text-[14px] leading-[1.6] text-muted">
            {{ rule.text }}
            <a :class="link" class="whitespace-nowrap text-[13px]" :href="ruleSourceUrl(locale, rule.source)">{{ copy.ruleSource[rule.source] }}</a>
          </p>
        </div>
      </div>
      <p class="mt-4 max-w-[820px] text-[13px] leading-[1.6] text-label">
        {{ copy.noForecast }}
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="miner-wars-guide-title">
      <h2 id="miner-wars-guide-title" :class="heading">
        {{ copy.guideTitle }}
      </h2>
      <p :class="body">
        {{ copy.guideIntro }}
      </p>

      <h3 class="mt-5 text-[15px] font-medium text-label">
        {{ copy.findTitle }}
      </h3>
      <ol class="mt-2 max-w-[820px] list-decimal space-y-1.5 pl-5 text-[14px] leading-[1.6] text-muted">
        <li v-for="step in copy.findSteps" :key="step">
          {{ step }}
        </li>
      </ol>

      <h3 class="mt-5 text-[15px] font-medium text-label">
        {{ copy.formulaTitle }}
      </h3>
      <p :class="body">
        {{ copy.formulaIntro }}
      </p>
      <dl class="mt-3 max-w-[820px] divide-y divide-border rounded-xl border border-border bg-[#14141f] px-4 text-[14px]">
        <div v-for="factor in copy.factors" :key="factor.term" class="grid grid-cols-[1fr_2fr] gap-x-4 py-2.5 to-480:grid-cols-1">
          <dt class="font-medium text-text">
            {{ factor.term }}
          </dt>
          <dd class="text-muted">
            {{ factor.text }}
          </dd>
        </div>
      </dl>
      <p :class="body">
        {{ copy.formulaFees }}
      </p>

      <h3 class="mt-5 text-[15px] font-medium text-label">
        {{ copy.exampleTitle }}
      </h3>
      <p :class="body">
        {{ copy.exampleSetup }}
      </p>
      <ul class="mt-2 max-w-[820px] list-disc space-y-1 pl-5 text-[14px] leading-[1.6] tabular-nums text-muted [overflow-wrap:anywhere]">
        <li v-for="line in copy.exampleGross" :key="line">
          {{ line }}
        </li>
      </ul>
      <p :class="body">
        {{ copy.exampleFees }}
      </p>
      <div class="focus-ring mt-4 max-w-[820px] overflow-x-auto rounded-lg border border-border to-480:-mx-[17px] to-480:rounded-none to-480:border-x-0" role="region" aria-labelledby="example-caption" tabindex="0">
        <table class="w-full border-collapse text-right text-[14px] tabular-nums to-480:text-[12px]">
          <caption id="example-caption" class="sr-only">
            {{ copy.exampleTable }}
          </caption>
          <thead class="bg-[#211a32] text-label">
            <tr>
              <th scope="col" class="px-3 py-2.5 text-left font-medium to-480:px-[3px]">
                {{ copy.amountColumn }}
              </th>
              <th v-for="round in rounds" :key="round.multiplier" scope="col" class="px-3 py-2.5 font-medium to-480:px-[3px]">
                {{ copy.winColumn(`×${round.multiplier}`) }}
              </th>
              <th scope="col" class="px-3 py-2.5 font-medium to-480:px-[3px]">
                {{ copy.cycleColumn }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in exampleRows" :key="row.key" class="border-t border-border last:bg-[#9b76f012] last:text-text">
              <th scope="row" class="px-3 py-2.5 text-left font-medium to-480:px-[3px]">
                {{ row.label }}
              </th>
              <td v-for="(amount, index) in row.amounts" :key="index" class="px-3 py-2.5 to-480:px-[3px]">
                <span class="block whitespace-nowrap font-medium text-text to-480:text-[11px]">{{ exampleBtc(amount) }}</span>
                <span class="block whitespace-nowrap text-[12px] text-muted">{{ copy.sats(formats.number(amount, 0)) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p :class="body">
        {{ copy.exampleResult }}
      </p>

      <h3 class="mt-5 text-[15px] font-medium text-label">
        {{ copy.feesTitle }}
      </h3>
      <p v-for="paragraph in copy.feesText" :key="paragraph" :class="body">
        {{ paragraph }}
      </p>

      <h3 class="mt-5 text-[15px] font-medium text-label">
        {{ copy.needTitle }}
      </h3>
      <ul class="mt-2 max-w-[820px] list-disc space-y-1.5 pl-5 text-[14px] leading-[1.6] text-muted">
        <li v-for="item in copy.needList" :key="item">
          {{ item }}
        </li>
      </ul>
      <p :class="body">
        {{ copy.needSupport }}
      </p>
      <p class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
        <a :class="link" :href="REWARDS_PATHS[locale]" :hreflang="LOCALES[locale].tag">{{ copy.rewardsLink }}</a>
        <a :class="link" :href="MAINTENANCE_PATHS[locale]" :hreflang="LOCALES[locale].tag">{{ copy.maintenanceLink }}</a>
        <a :class="link" :href="`${GAME_RULES_PDF}#page=8`" hreflang="en">{{ copy.sources.gameRules }}</a>
      </p>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="miner-wars-sources-title">
      <h2 id="miner-wars-sources-title" :class="heading">
        {{ copy.sourcesTitle(sourcesRead) }}
      </h2>
      <p v-if="copy.sourcesLanguage" class="mt-2" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li v-for="source in sources" :key="source.url" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" :hreflang="LOCALES[source.language].tag" :href="source.url">{{ source.label }}</a>
        </li>
      </ul>
      <p v-if="latest" class="mt-3" :class="lead">
        {{ copy.payoutRead(day(latest.date)) }}
      </p>
    </section>
  </div>
</template>
