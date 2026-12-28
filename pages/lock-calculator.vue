<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'
import { LOCK_SOURCES_READ, lockCopy, lockSources } from '~/data/locales/lock'
import { LOCALES, MAINTENANCE_PATHS } from '~/data/locales/routes'
import { combinedLevel, DAY_MS, discountSaving, keepLevel, latestEnd, levelDrops, MAX_LOCKS, nextEnd, snapEnd, totalVotes, voteLevel, weeklyDecrease, weeklyVotes, WEEK_MS } from '~/utils/lock'
import type { Lock } from '~/utils/lock'
import { optionalNumber, VIP_LEVELS } from '~/utils/maintenance'
import { protectionCopy } from '~/data/locales/protection'
import { addedUsd, breakevenEfficiency, isProtected } from '~/utils/rewardProtection'

const { locale, formats } = useSiteLocale()
const copy = computed(() => lockCopy[locale.value])
const sources = computed(() => lockSources(locale.value))

usePageMeta(() => copy.value.title, () => copy.value.description)

// Electricity and service, from the same reading the other calculators render: live GoMining data within the
// route's deadline, else the newest stored reading.
const { data } = await useFetch('/api/market', {
  key: 'lock-market',
  query: { for: 'page' },
  pick: ['source', 'fetchedAt', 'incomeDate', 'kwhPriceUsd', 'serviceUsdPerThDay', 'rewardUsdPerThDay'],
  deep: false,
  timeout: 10000
})
const market = computed(() => data.value ?? marketSnapshot)
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

// The moment the votes are read at, taken once on the server and reused by the browser, so both render the same
// figures and the allowed end dates match.
const now = useState('lock-now', () => Date.now()).value

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const parseDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN
// A lock already held can end on any coming Thursday, the next one included.
const firstEnd = nextEnd(now)
const lastEnd = latestEnd(now)

// Locks can be opened from a link: ?locks=10000:2030-12-26,2500:2027-06-03&vip=0&keep=7&until=2027-12-30&power=100&efficiency=15,
// amounts with a decimal point. Anything missing or unreadable starts with its default.
const query = useRoute().query
const queryText = (key: string) => typeof query[key] === 'string' ? query[key] as string : ''
const fromQuery = (key: string, fallback: number | '' = ''): number | '' => {
  const text = queryText(key).trim()
  const number = text === '' ? NaN : Number(text)
  return Number.isFinite(number) && number >= 0 ? number : fallback
}
const levelFromQuery = (key: string, fallback: number) => {
  const level = fromQuery(key)
  return level !== '' && Number.isInteger(level) && level < VIP_LEVELS.length ? level : fallback
}

let lockIds = 0
const queryLocks = queryText('locks').split(',').filter(Boolean).slice(0, MAX_LOCKS).map((entry) => {
  const [tokens = '', date = ''] = entry.split(':')
  const amount = Number(tokens)
  return { id: lockIds++, tokens: tokens.trim() !== '' && Number.isFinite(amount) ? amount : '' as number | string, date: date.trim() }
})
const lockRows = ref(queryLocks.length ? queryLocks : [{ id: lockIds++, tokens: 10000 as number | string, date: isoDay(lastEnd) }])

const addLock = () => {
  if (lockRows.value.length < MAX_LOCKS) { lockRows.value.push({ id: lockIds++, tokens: '', date: isoDay(lastEnd) }) }
}
const removeLock = (id: number) => { lockRows.value = lockRows.value.filter(row => row.id !== id) }

const baseLevel = ref(levelFromQuery('vip', 0))
const power = ref<number | string>(fromQuery('power', 100))
const efficiency = ref<number | string>(fromQuery('efficiency', 15))
const toNumber = (value: number | string) => value === '' ? NaN : optionalNumber(value)

// Each lock with the end GoMining would give it: a picked date moves to the nearest allowed Thursday, and one
// whose nearest Thursday has passed is a lock that has ended.
const locks = computed(() => lockRows.value.map((row) => {
  const tokens = toNumber(row.tokens)
  const picked = parseDay(row.date)
  const end = Number.isFinite(picked) ? snapEnd(picked, now) : NaN
  return { id: row.id, tokens, end: end ?? NaN, ended: end === null }
}))
const endedError = computed(() => copy.value.errors.ended(day(firstEnd)))
const lockError = computed(() => {
  if (locks.value.some(lock => !Number.isFinite(lock.tokens) || lock.tokens <= 0)) { return copy.value.errors.tokens }
  if (locks.value.some(lock => lock.ended)) { return endedError.value }
  if (locks.value.some(lock => !Number.isFinite(lock.end))) { return copy.value.errors.date }
  return ''
})
const validLocks = computed<Lock[]>(() => lockError.value ? [] : locks.value.map(({ tokens, end }) => ({ tokens, end })))

const votes = computed(() => totalVotes(validLocks.value, now))
const levelFromVotes = computed(() => voteLevel(votes.value))
const level = computed(() => combinedLevel(baseLevel.value, votes.value))
const discountOf = (index: number) => VIP_LEVELS[index].percent

const drops = computed(() => levelDrops(validLocks.value, now).map(drop => ({
  ...drop,
  after: combinedLevel(baseLevel.value, totalVotes(validLocks.value, drop.at + 1))
})))
const finalEnd = computed(() => validLocks.value.length ? Math.max(...validLocks.value.map(lock => lock.end)) : null)

// The level to keep starts at the one the votes give now, or Bronze II when they give none.
const keepIndex = ref(levelFromQuery('keep', Math.max(1, levelFromVotes.value)))
const untilDay = ref(queryText('until') || isoDay(Math.floor((now + 365 * DAY_MS) / DAY_MS) * DAY_MS))
const until = computed(() => parseDay(untilDay.value))
const untilError = computed(() => Number.isFinite(until.value) && until.value > now && until.value <= lastEnd
  ? ''
  : copy.value.errors.until(day(now + DAY_MS), day(lastEnd)))
const keep = computed(() => lockError.value || untilError.value
  ? null
  : keepLevel(validLocks.value, VIP_LEVELS[keepIndex.value].votes, until.value, now))

const validMiner = computed(() => toNumber(power.value) > 0 && toNumber(efficiency.value) > 0)
const saving = computed(() => {
  const percent = discountOf(keepIndex.value)
  if (!validMiner.value || percent === null) { return null }
  return discountSaving(market.value, toNumber(power.value), toNumber(efficiency.value), percent)
})

// What the level's discount adds to what the miner receives under GoMining's reward protection at the latest
// payout: received with the discount minus received without it, neither below zero (utils/rewardProtection.ts).
const protection = computed(() => protectionCopy[locale.value])
const payoutDate = computed(() => formats.value.date(market.value.incomeDate))
const received = computed(() => {
  const value = saving.value
  if (!value) { return null }
  const reward = market.value.rewardUsdPerThDay * toNumber(power.value)
  const before = reward - value.fullPerDay
  const after = before + value.perDay
  return {
    addedPerDay: addedUsd(before, after),
    protectedBefore: isProtected(before),
    protectedAfter: isProtected(after),
    maintenance: value.fullPerDay - value.perDay,
    reward,
    breakeven: breakevenEfficiency({ rewardUsdPerTh: market.value.rewardUsdPerThDay, kwhPriceUsd: market.value.kwhPriceUsd, serviceUsdPerThDay: market.value.serviceUsdPerThDay, discount: discountOf(keepIndex.value) ?? 0 })
  }
})

const schedule = computed(() => weeklyVotes(validLocks.value, now).map(row => ({ ...row, level: combinedLevel(baseLevel.value, row.votes) })))

const number = (value: number, digits = 2) => formats.value.number(value, digits)
// Votes always show two decimals, so a week's column lines up.
const voteCount = (value: number) => formats.value.number(value, 2, 2)
// Token amounts to add round up to the cent, so the suggestion is never a hair short.
const tokensUp = (value: number) => number(Math.ceil(value * 100 - 1e-6) / 100)
const money = (value: number) => value > 0 && value < 0.01 ? formats.value.money(value, 4, 6) : formats.value.money(value)
const percent = (value: number) => formats.value.percent(value / 100, 1)
function day (time: number) {
  return formats.value.date(new Date(time).toISOString())
}
const weekday = (time: number) => formats.value.date(new Date(time).toISOString(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const readAt = computed(() => `${formats.value.date(market.value.fetchedAt, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
})} UTC`)
const sourcesRead = computed(() => formats.value.date(`${LOCK_SOURCES_READ}T12:00:00Z`))

const levelOptions = VIP_LEVELS.map((tier, value) => ({ value, label: tier.name }))
const keepOptions = computed(() => levelOptions.slice(1).map(option => ({ ...option, label: `${option.label} · ${formats.value.number(VIP_LEVELS[option.value].votes, 0)}` })))
const lockNumber = (index: number) => number(index + 1, 0)

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const tag = 'ml-auto rounded-full border px-2 py-px text-[11px] font-normal'
const goMiningTag = `${tag} border-[#3b3456] text-[#c2b2ff]`
const yoursTag = `${tag} border-[#2f4a40] text-[#9fdcc0]`
const cell = 'border-b border-border py-2.5 pl-4 text-right first:pl-0 first:text-left to-480:pl-2 to-360:pl-1'
const link = 'focus-ring text-purple decoration-[#a68aff60] underline-offset-2 hover:text-text'
const tile = 'rounded-xl border border-border p-4'
const tileValue = 'mt-1 font-display text-[24px] font-[650] tabular-nums [overflow-wrap:anywhere]'
const fieldLabel = 'mb-[9px] block text-[14px] text-label'
const dateInput = 'h-[49px] w-full min-w-0 rounded-[9px] border border-[#343646] bg-[#0f111a] px-[15px] text-[16px] text-text [color-scheme:dark] [transition:border-color_.2s] hover:border-[#565064] focus:border-purple focus:outline focus:outline-[3px] focus:outline-offset-0 focus:outline-[#9674f51a] motion-reduce:transition-none'
const button = 'focus-ring rounded-[9px] border border-border px-3 py-1.5 text-[13px] text-muted hover:border-[#565064] hover:text-text'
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
            {{ copy.locks }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <p :class="lead">
            {{ copy.locksHint }}
          </p>
          <div v-for="(row, index) in lockRows" :key="row.id" class="min-w-0 border-t border-border pt-3 first-of-type:border-t-0 first-of-type:pt-0">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h3 class="text-[14px] font-medium text-label">
                {{ copy.lockLabel(lockNumber(index)) }}
              </h3>
              <button v-if="lockRows.length > 1" type="button" :class="button" @click="removeLock(row.id)">
                {{ copy.removeLock(lockNumber(index)) }}
              </button>
            </div>
            <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
              <BaseInput
                :id="`lock-tokens-${row.id}`"
                v-model="row.tokens"
                :label="copy.tokens"
                min="0"
                step="any"
                unit="GOMINING"
                preserve-invalid
              />
              <div class="min-w-0">
                <label :for="`lock-end-${row.id}`" :class="fieldLabel">{{ copy.endDate }}</label>
                <input
                  :id="`lock-end-${row.id}`"
                  v-model="row.date"
                  type="date"
                  :class="dateInput"
                  :min="isoDay(firstEnd)"
                  :max="isoDay(lastEnd)"
                  step="7"
                  required
                  :aria-describedby="`lock-end-${row.id}-hint`"
                >
              </div>
            </div>
            <p :id="`lock-end-${row.id}-hint`" class="mt-2 text-[13px] text-muted">
              {{ Number.isFinite(locks[index]?.end) ? copy.endsAt(weekday(locks[index].end)) : locks[index]?.ended ? endedError : copy.errors.date }}
            </p>
          </div>
          <p :class="lead">
            {{ copy.endRange(day(firstEnd), day(lastEnd)) }}
          </p>
          <button v-if="lockRows.length < MAX_LOCKS" type="button" :class="button" @click="addLock">
            + {{ copy.addLock }}
          </button>
        </fieldset>

        <fieldset class="mt-6 min-w-0 space-y-3">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.vipLevel }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <BaseSelect id="lock-base-level" v-model="baseLevel" :label="copy.baseLevel" :options="levelOptions" aria-describedby="lock-base-level-hint" />
          <p id="lock-base-level-hint" :class="lead">
            {{ copy.baseLevelHint }}
          </p>
        </fieldset>

        <fieldset class="mt-6 min-w-0 space-y-3">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.keep }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseSelect id="lock-keep-level" v-model="keepIndex" :label="copy.keepLevel" :options="keepOptions" />
            <div class="min-w-0">
              <label for="lock-keep-until" :class="fieldLabel">{{ copy.keepUntil }}</label>
              <input
                id="lock-keep-until"
                v-model="untilDay"
                type="date"
                :class="dateInput"
                :min="isoDay(now + DAY_MS)"
                :max="isoDay(lastEnd)"
                required
                aria-describedby="lock-keep-until-hint"
              >
            </div>
          </div>
          <p id="lock-keep-until-hint" :class="lead">
            {{ copy.keepHint(day(lastEnd)) }}
          </p>
        </fieldset>

        <fieldset class="mt-6 min-w-0 space-y-3">
          <legend class="mb-1 flex w-full items-center text-[17px] font-medium">
            {{ copy.miner }} <span :class="yoursTag">{{ copy.yours }}</span>
          </legend>
          <div class="grid grid-cols-2 gap-3 to-480:grid-cols-1">
            <BaseInput
              id="lock-power"
              v-model="power"
              :label="copy.power"
              min="0"
              step="any"
              unit="TH"
              preserve-invalid
            />
            <BaseInput
              id="lock-efficiency"
              v-model="efficiency"
              :label="copy.efficiency"
              min="0"
              step="any"
              unit="W/TH"
              preserve-invalid
            />
          </div>
          <p :class="lead">
            {{ copy.minerHint }}
          </p>
        </fieldset>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="lock-results-title">
          <h2 id="lock-results-title" class="text-[17px] font-medium">
            {{ copy.results }}
          </h2>
          <p v-if="lockError" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
            {{ lockError }}
          </p>
          <template v-else>
            <p class="mt-3 text-[13px] text-dim">
              {{ copy.votesNow }}
            </p>
            <p class="font-display text-[length:clamp(31px,4vw,46px)] font-[650] leading-tight tabular-nums" aria-live="polite">
              {{ voteCount(votes) }}
            </p>
            <dl class="mt-5 grid grid-cols-3 gap-3 to-1100:grid-cols-1">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.weekly }}
                </dt>
                <dd :class="tileValue">
                  {{ voteCount(weeklyDecrease(validLocks, now)) }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ copy.weeklyHint }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.vipLevel }}
                </dt>
                <dd :class="tileValue">
                  {{ VIP_LEVELS[level].name }}
                </dd>
                <dd class="mt-1" :class="lead">
                  {{ level > levelFromVotes ? copy.fromBase : copy.fromVotes(VIP_LEVELS[levelFromVotes].name) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.discount }}
                </dt>
                <dd :class="tileValue">
                  {{ discountOf(level) === null ? copy.notPublished : percent(discountOf(level) ?? 0) }}
                </dd>
                <dd v-if="discountOf(level) === null" class="mt-1" :class="lead">
                  {{ copy.notPublishedHint }}
                </dd>
              </div>
            </dl>

            <h3 class="mt-6 text-[14px] font-medium text-label">
              {{ copy.drops }}
            </h3>
            <p class="mt-1" :class="lead">
              {{ copy.dropsHint }}
            </p>
            <p v-if="!drops.length" class="mt-3 text-[14px] text-muted">
              {{ copy.noDrops }}
            </p>
            <div v-else class="focus-ring mt-2 overflow-x-auto" role="region" :aria-label="copy.drops" tabindex="0">
              <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
                <thead class="text-dim">
                  <tr>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.levelColumn }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.thresholdColumn }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.dropColumn }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.afterColumn }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="drop in drops" :key="drop.level">
                    <th scope="row" :class="cell" class="font-medium text-label">
                      {{ VIP_LEVELS[drop.level].name }}
                    </th>
                    <td :class="cell" class="text-muted">
                      {{ number(VIP_LEVELS[drop.level].votes, 0) }}
                    </td>
                    <td :class="cell" class="text-text">
                      {{ day(drop.at) }}
                    </td>
                    <td :class="[cell, drop.after < level ? 'text-[#ffd59a]' : 'text-muted']">
                      {{ VIP_LEVELS[drop.after].name }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="finalEnd" class="mt-3" :class="lead">
              {{ copy.lastEnd(day(finalEnd)) }}
            </p>
          </template>
        </section>

        <section v-if="!lockError" :class="panel" aria-labelledby="lock-keep-title">
          <h2 id="lock-keep-title" class="text-[17px] font-medium">
            {{ copy.keepTitle(VIP_LEVELS[keepIndex].name, untilError ? '…' : day(until)) }}
          </h2>
          <p v-if="untilError" class="mt-3 text-[14px] text-[#ffb0b6]" role="alert">
            {{ untilError }}
          </p>
          <template v-else-if="keep">
            <p class="mt-3 text-[14px] leading-[1.6] text-muted">
              {{ copy.votesOn(day(until), voteCount(keep.votes), VIP_LEVELS[voteLevel(keep.votes)].name) }}
              <template v-if="!keep.missing">
                {{ copy.kept }}
              </template>
              <template v-else-if="baseLevel >= keepIndex">
                {{ copy.keptByBase }}
              </template>
            </p>
            <template v-if="keep.missing && baseLevel < keepIndex">
              <p class="mt-2 text-[14px] leading-[1.6] text-muted">
                {{ copy.missing(voteCount(keep.missing)) }}
              </p>
              <ul class="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-[1.6] text-text">
                <li v-if="keep.addTo">
                  {{ copy.addTo(tokensUp(keep.addTo.tokens), lockNumber(keep.addTo.index), day(validLocks[keep.addTo.index].end)) }}
                </li>
                <li v-if="keep.newLock">
                  {{ copy.newLock(tokensUp(keep.newLock.tokens), day(keep.newLock.end)) }}
                </li>
                <li v-for="extension in keep.extensions" :key="extension.index">
                  {{ extension.end === null
                    ? copy.cannotExtend(lockNumber(extension.index))
                    : copy.extend(lockNumber(extension.index), day(extension.end), number((extension.end - validLocks[extension.index].end) / WEEK_MS, 0)) }}
                </li>
              </ul>
              <p class="mt-2" :class="lead">
                {{ copy.keepNote }}
              </p>
            </template>
          </template>

          <h3 class="mt-6 flex items-center text-[14px] font-medium text-label">
            {{ copy.saving(VIP_LEVELS[keepIndex].name) }}
          </h3>
          <p v-if="!validMiner" class="mt-2 text-[14px] text-[#ffb0b6]" role="alert">
            {{ copy.errors.miner }}
          </p>
          <p v-else-if="discountOf(keepIndex) === null" class="mt-2 text-[14px] text-muted">
            {{ copy.noSaving(VIP_LEVELS[keepIndex].name) }}
          </p>
          <template v-else-if="saving">
            <dl class="mt-2 grid grid-cols-2 gap-3 to-480:grid-cols-1">
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.perDay }}
                </dt>
                <dd :class="tileValue">
                  {{ money(saving.perDay) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ copy.perMonth }}
                </dt>
                <dd :class="tileValue">
                  {{ money(saving.perMonth) }}
                </dd>
              </div>
            </dl>
            <p class="mt-2" :class="lead">
              {{ copy.savingHint(percent(discountOf(keepIndex) ?? 0), readAt) }}
            </p>
            <dl v-if="received" class="mt-3 grid grid-cols-2 gap-3 to-480:grid-cols-1" data-lock-added>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ protection.addedRow }} · {{ copy.perDay }}
                </dt>
                <dd :class="tileValue">
                  {{ money(received.addedPerDay) }}
                </dd>
              </div>
              <div :class="tile">
                <dt class="text-[13px] text-dim">
                  {{ protection.addedRow }} · {{ copy.perMonth }}
                </dt>
                <dd :class="tileValue">
                  {{ money(received.addedPerDay * 30) }}
                </dd>
              </div>
            </dl>
            <p v-if="received" class="mt-2" :class="lead">
              {{ protection.addedHint(payoutDate) }}
            </p>
            <RewardProtectionNote
              v-if="received?.protectedAfter"
              class="mt-3"
              :maintenance="received.maintenance"
              :reward="received.reward"
              :breakeven="received.breakeven"
            >
              <p class="mt-1.5" data-protection-discount>
                {{ protection.addsNothing(payoutDate) }}
              </p>
            </RewardProtectionNote>
            <p v-else-if="received?.protectedBefore" class="mt-2" :class="lead" data-protection-discount>
              {{ protection.addsPart(payoutDate) }}
            </p>
          </template>
          <p class="mt-3 text-[13px]">
            <a :class="link" :href="MAINTENANCE_PATHS[locale]" :hreflang="LOCALES[locale].tag">{{ copy.maintenanceLink }}</a>
          </p>
        </section>

        <section v-if="!lockError && schedule.length" :class="panel" aria-labelledby="lock-schedule-title">
          <h2 id="lock-schedule-title" class="text-[17px] font-medium">
            {{ copy.schedule }}
          </h2>
          <div class="focus-ring mt-3 max-h-[520px] overflow-auto" role="region" :aria-label="copy.scheduleTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <thead class="sticky top-0 bg-panel align-bottom text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.weekColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.votesColumn }}
                  </th>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.vipLevel }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in schedule" :key="row.time">
                  <th scope="row" :class="cell" class="font-medium text-label">
                    {{ day(row.time) }}
                  </th>
                  <td :class="cell" class="text-muted">
                    {{ voteCount(row.votes) }}
                  </td>
                  <td :class="[cell, row.level < level ? 'text-[#ffd59a]' : 'text-muted']">
                    {{ VIP_LEVELS[row.level].name }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3" :class="lead">
            {{ copy.scheduleHint }}
          </p>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="lock-rules-title">
      <h2 id="lock-rules-title" class="flex items-center text-[17px] font-medium">
        {{ copy.rules }} <span :class="goMiningTag">{{ copy.goMining }}</span>
      </h2>
      <div class="mt-3 grid grid-cols-2 gap-6 to-800:grid-cols-1">
        <ul class="list-disc space-y-1.5 pl-5 text-[14px] leading-[1.6] text-muted">
          <li v-for="rule in copy.rulesList" :key="rule">
            {{ rule }}
          </li>
        </ul>
        <div>
          <h3 class="text-[14px] font-medium text-label">
            {{ copy.rewards }}
          </h3>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            {{ copy.rewardsText }}
          </p>
        </div>
      </div>
    </section>

    <section class="mt-6" :class="panel" aria-labelledby="lock-method-title">
      <h2 id="lock-method-title" class="text-[17px] font-medium">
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
        <li v-for="source in sources" :key="source.url" :lang="locale === 'pl' ? 'en' : undefined" class="min-w-0 [overflow-wrap:anywhere]">
          <a :class="link" :hreflang="LOCALES[source.language].tag" :href="source.url">{{ source.label }}</a>
        </li>
      </ul>
      <p class="mt-2" :class="lead">
        {{ copy.appCodeNote }}
      </p>
    </section>
  </div>
</template>
