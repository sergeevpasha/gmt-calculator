<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'
import { maintenanceCopy, maintenanceSources } from '~/data/locales/maintenance'
import { protectionCopy } from '~/data/locales/protection'
import { LOCALES, LOCK_PATHS } from '~/data/locales/routes'
import { MINER_WARS_REWARDS_PATH } from '~/data/pages'
import { estimateLockVotes, estimateMaintenance, estimateVip, MAX_LOCK_YEARS, optionalNumber, VIP_LEVELS } from '~/utils/maintenance'
import type { GoMinerAvatar, VipRatesByTier } from '~/utils/maintenance'
import { addedUsd, breakevenEfficiency, isProtected } from '~/utils/rewardProtection'

const { locale, formats } = useSiteLocale()
const copy = computed(() => maintenanceCopy[locale.value])
const protection = computed(() => protectionCopy[locale.value])
const sourceLocale = computed(() => locale.value === 'de' || locale.value === 'pl' ? 'en' : locale.value)
const sourceLanguage = computed(() => LOCALES[sourceLocale.value].tag)
const sources = computed(() => maintenanceSources[sourceLocale.value])

usePageMeta(() => copy.value.title, () => copy.value.description)

const { data } = await useFetch('/api/market', {
  pick: ['incomeDate', 'kwhPriceUsd', 'serviceUsdPerThDay', 'rewardUsdPerThDay', 'source'],
  timeout: 10000
})
const market = computed(() => data.value ?? marketSnapshot)
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', market.value.source === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}

const power = ref<number | ''>(100)
const farmEfficiency = ref<number | ''>(15)
const payInTokens = ref(false)
const coveredDays = ref<number | string>(0)
const streakDays = ref<number | string>(0)
const vipLevel = ref(0)
const vipRates = reactive<VipRatesByTier>({})
const miningModePercent = ref<number | string>('')
const lockedTokens = ref<number | string>(0)
const remainingYears = ref<number | string>(1)
const avatarChoice = ref(0)
const platinumPlus = ref(false)

const vipOptions = VIP_LEVELS.map((tier, value) => ({ value, label: tier.name }))
const avatars: GoMinerAvatar[] = ['none', 'human', 'cryptile', 'luminar']
const avatarOptions = computed(() => avatars.map((id, value) => ({ value, label: copy.value.avatars[id].label })))
const avatar = computed(() => avatars[avatarChoice.value])

const inRange = (value: number, min: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isFinite(value) && value >= min && value <= max
const votes = computed(() => {
  const tokens = optionalNumber(lockedTokens.value)
  const years = optionalNumber(remainingYears.value)
  return inRange(tokens, 0) && inRange(years, 0, MAX_LOCK_YEARS) ? estimateLockVotes(tokens, years) : null
})
const vip = computed(() => estimateVip(vipLevel.value, votes.value ?? 0, avatar.value, vipRates))
const manualVipPercent = computed<number | string>({
  get: () => vipRates[vip.value.tier.name] ?? '',
  set: (percent) => { vipRates[vip.value.tier.name] = percent }
})
const invalid = (error: string) => ({ estimate: null, error })

const calculation = computed(() => {
  const hashpower = Number(power.value)
  const wattsPerTh = Number(farmEfficiency.value)
  const daysCovered = payInTokens.value ? optionalNumber(coveredDays.value) : 0
  const streak = avatar.value === 'human' ? 0 : optionalNumber(streakDays.value)
  const vipRate = vip.value.discountPercent
  const miningModeRate = optionalNumber(miningModePercent.value)
  if (hashpower <= 0 || wattsPerTh <= 0 || !inRange(hashpower, 0) || !inRange(wattsPerTh, 0)) {
    return invalid(copy.value.errors.farm)
  }
  if (!inRange(daysCovered, 0) || !inRange(streak, 0) || !Number.isInteger(streak)) {
    return invalid(copy.value.errors.days)
  }
  if (votes.value === null) {
    return invalid(copy.value.errors.lock(MAX_LOCK_YEARS))
  }
  if (!inRange(vipRate, 0, 100) || !inRange(miningModeRate, 0, 100)) {
    return invalid(copy.value.errors.discount)
  }
  const estimate = estimateMaintenance(market.value, {
    farmEfficiency: wattsPerTh,
    tokenPayment: payInTokens.value,
    coveredDays: daysCovered,
    streakDays: streak,
    vipPercent: vipRate,
    miningModePercent: miningModeRate,
    avatar: avatar.value,
    platinumPlus: platinumPlus.value
  })
  return estimate ? { estimate, error: '' } : invalid(copy.value.errors.total)
})

const number = (value: number) => formats.value.number(value, 4)
const money = (value: number, perTh = false) =>
  perTh || (value > 0 && value < 0.01) ? formats.value.money(value, 4, 6) : formats.value.money(value)
const payoutDate = computed(() => formats.value.date(market.value.incomeDate))

const periods = computed(() => [
  { label: copy.value.day, days: 1 },
  { label: copy.value.month, days: 30 },
  { label: copy.value.year, days: 365 }
])
const feePeriods = computed(() => [
  { label: copy.value.perThDay, multiplier: 1, perTh: true },
  ...periods.value.map(period => ({ label: period.label, multiplier: Number(power.value) * period.days, perTh: false }))
])
const savings = computed(() => {
  const estimate = calculation.value.estimate
  if (!estimate) { return [] }
  const { discounts, discountBasis, cryptileSaving, effectiveEfficiency } = estimate
  const labels = {
    token: copy.value.tokenSaving,
    streak: avatar.value === 'human' ? copy.value.humanSaving : copy.value.streakSaving,
    vip: `VIP · ${vip.value.tier.name}${vip.value.luminarApplied ? ' (Luminar)' : ''}`,
    platinumPlus: 'Platinum+',
    miningMode: copy.value.miningModeSaving
  }
  const rows = (Object.keys(discounts) as Array<keyof typeof discounts>)
    .filter(key => key !== 'platinumPlus' || platinumPlus.value)
    .map(key => ({
      label: labels[key],
      rate: `${number(discounts[key])}${locale.value === 'de' || locale.value === 'es' || locale.value === 'fr' ? '\u00A0' : ''}%`,
      dailyUsd: discountBasis * discounts[key] / 100 * Number(power.value)
    }))
  if (avatar.value === 'cryptile') {
    rows.push({
      label: copy.value.cryptileSaving,
      rate: copy.value.effectiveEfficiency(number(effectiveEfficiency)),
      dailyUsd: cryptileSaving * Number(power.value)
    })
  }
  return rows
})
const dailySavings = computed(() => savings.value.reduce((total, row) => total + row.dailyUsd, 0))
// What the discounts add to what the farm receives under GoMining's reward protection at the latest payout:
// received with them minus received without them, neither below zero (utils/rewardProtection.ts).
const received = computed(() => {
  const estimate = calculation.value.estimate
  if (!estimate) { return null }
  const th = Number(power.value)
  const reward = market.value.rewardUsdPerThDay
  const before = (reward - estimate.electricity - estimate.service) * th
  // Both sides in the same order, so no discount adds exactly zero rather than a rounding residue.
  const after = (reward - estimate.netElectricity - estimate.netService) * th
  const maintenance = (estimate.netElectricity + estimate.netService) * th
  const discount = estimate.service > 0 ? (1 - estimate.netService / estimate.service) * 100 : 0
  return {
    addedPerDay: addedUsd(before, after),
    protectedBefore: isProtected(before),
    protectedAfter: isProtected(after),
    maintenance,
    reward: reward * th,
    breakeven: breakevenEfficiency({ rewardUsdPerTh: reward, kwhPriceUsd: market.value.kwhPriceUsd, serviceUsdPerThDay: market.value.serviceUsdPerThDay, discount })
  }
})

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const summary = 'focus-ring flex cursor-pointer list-none items-center justify-between gap-2 py-2 text-[14px] text-label hover:text-text [&::-webkit-details-marker]:hidden'
const chevron = 'h-4 w-4 shrink-0 group-open:rotate-180'
const checkbox = 'h-4 w-4 shrink-0 accent-purple'
const cell = 'border-b border-border py-2.5 pl-4 text-right first:pl-0 first:text-left to-480:pl-2 to-360:pl-1'
const link = 'focus-ring text-purple decoration-[#a68aff60] underline-offset-2 hover:text-text'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        {{ copy.headingPrefix }} <span class="text-purple">{{ copy.heading }}</span><template v-if="copy.headingSuffix">
          {{ ' ' }}{{ copy.headingSuffix }}
        </template>
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        {{ copy.intro }}
      </p>
    </section>

    <div class="grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.4fr)] items-start gap-6 to-1100:gap-[18px] to-800:grid-cols-1">
      <form :class="panel" @submit.prevent>
        <h2 class="text-[17px] font-medium">
          {{ copy.farm }}
        </h2>
        <p class="mt-2" :class="lead">
          {{ copy.farmHint }}
        </p>
        <div class="mt-4 grid grid-cols-2 gap-3">
          <BaseInput
            id="maintenance-power"
            v-model="power"
            :label="copy.power"
            min="0"
            step="any"
            unit="TH"
          />
          <BaseInput
            id="maintenance-efficiency"
            v-model="farmEfficiency"
            :label="copy.efficiency"
            min="0"
            step="any"
            unit="W/TH"
            :hint="copy.efficiencyHint"
          />
        </div>

        <fieldset class="mt-6 min-w-0 space-y-4">
          <legend class="mb-3 text-[17px] font-medium">
            {{ copy.discounts }}
          </legend>
          <div>
            <label class="flex cursor-pointer items-center gap-2.5 text-[14px] text-label">
              <input v-model="payInTokens" :class="checkbox" type="checkbox" aria-describedby="token-payment-hint">
              {{ copy.tokenPayment }}
            </label>
            <p id="token-payment-hint" class="mt-1.5" :class="lead">
              {{ copy.tokenHint }}
            </p>
          </div>
          <BaseInput
            v-if="payInTokens"
            id="maintenance-covered-days"
            v-model="coveredDays"
            :label="copy.coveredDays"
            min="0"
            step="any"
            :unit="copy.daysUnit"
            optional
            preserve-invalid
            :hint="copy.coverageHint"
          />
          <BaseInput
            v-if="avatar !== 'human'"
            id="maintenance-streak"
            v-model="streakDays"
            :label="copy.streak"
            min="0"
            step="1"
            :unit="copy.daysUnit"
            optional
            preserve-invalid
            :hint="copy.streakHint"
          />
          <BaseSelect id="maintenance-vip" v-model="vipLevel" :label="copy.vip" :options="vipOptions" />
          <BaseInput
            v-if="vip.tier.percent === null"
            id="maintenance-vip-rate"
            :key="vip.tier.name"
            v-model="manualVipPercent"
            :label="copy.vipRate(vip.tier.name)"
            min="0"
            max="100"
            step="any"
            unit="%"
            optional
            preserve-invalid
            placeholder="0"
            :hint="copy.vipHint"
          />
          <BaseInput
            id="maintenance-mining-mode"
            v-model="miningModePercent"
            :label="copy.miningMode"
            min="0"
            max="100"
            step="any"
            unit="%"
            optional
            preserve-invalid
            placeholder="0"
            :hint="copy.miningModeHint"
          />
        </fieldset>

        <details class="group mt-5 border-t border-border pt-2">
          <summary :class="summary">
            {{ copy.lock }} <AppIcon name="chevron" :class="chevron" />
          </summary>
          <p class="my-2" :class="lead">
            {{ copy.lockHint }}
          </p>
          <div class="grid grid-cols-2 gap-3">
            <BaseInput
              id="maintenance-locked-tokens"
              v-model="lockedTokens"
              :label="copy.lockedTokens"
              min="0"
              step="any"
              optional
              preserve-invalid
            />
            <BaseInput
              id="maintenance-lock-years"
              v-model="remainingYears"
              :label="copy.timeLeft"
              min="0"
              :max="MAX_LOCK_YEARS"
              step="any"
              :unit="copy.yearsUnit"
              optional
              preserve-invalid
            />
          </div>
          <p v-if="votes !== null" class="mt-2 text-[13px] text-muted">
            {{ copy.votes(number(votes)) }} · {{ vip.lockTier.name }}
          </p>
          <p class="mt-2 text-[13px]">
            <a :href="LOCK_PATHS[locale]" :hreflang="LOCALES[locale].tag" :class="link">{{ copy.lockCalculator }}</a>
          </p>
        </details>

        <details class="group mt-2 border-t border-border pt-2">
          <summary :class="summary">
            {{ copy.avatarDetails }} <AppIcon name="chevron" :class="chevron" />
          </summary>
          <div class="mt-2">
            <BaseSelect id="maintenance-avatar" v-model="avatarChoice" :label="copy.avatar" :options="avatarOptions" aria-describedby="maintenance-avatar-hint" />
            <p id="maintenance-avatar-hint" class="mt-2" :class="lead">
              {{ copy.avatars[avatar].hint }}
            </p>
            <label class="mt-4 flex cursor-pointer items-center gap-2.5 text-[14px] text-label">
              <input v-model="platinumPlus" :class="checkbox" type="checkbox" aria-describedby="platinum-plus-hint">
              {{ copy.platinumPlus }}
            </label>
            <p id="platinum-plus-hint" class="mt-1.5" :class="lead">
              {{ copy.platinumHint }}
            </p>
          </div>
        </details>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="maintenance-cost-title">
          <h2 id="maintenance-cost-title" class="text-[17px] font-medium">
            {{ copy.cost }}
          </h2>
          <p class="mt-1" :class="lead">
            {{ market.source === 'snapshot' ? copy.savedRates : copy.rates }} · {{ copy.payout(payoutDate) }}
          </p>
          <p class="mt-1" :class="lead">
            {{ copy.electricity }} {{ money(market.kwhPriceUsd, true) }} / kWh · {{ copy.service }} {{ money(market.serviceUsdPerThDay, true) }} {{ copy.serviceUnit }}
          </p>
          <p v-if="calculation.error" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
            {{ calculation.error }}
          </p>
          <template v-if="calculation.estimate">
            <p class="mb-5 mt-3 flex flex-wrap items-baseline gap-x-2 font-display text-[length:clamp(31px,4vw,46px)] font-[650] leading-tight tabular-nums" aria-live="polite">
              {{ money((calculation.estimate.netElectricity + calculation.estimate.netService) * Number(power)) }}
              <span class="font-sans text-[14px] font-normal text-muted">{{ copy.afterDiscounts }}</span>
            </p>
            <div class="focus-ring overflow-x-auto" role="region" :aria-label="copy.costTable" tabindex="0">
              <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
                <thead class="text-dim">
                  <tr>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.period }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.electricity }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.service }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal to-360:hidden">
                      {{ copy.before }}
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      {{ copy.after }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="period in feePeriods" :key="period.label">
                    <th scope="row" :class="cell" class="font-medium text-label">
                      {{ period.label }}
                    </th>
                    <td :class="cell" class="text-muted">
                      {{ money(calculation.estimate.electricity * period.multiplier, period.perTh) }}
                    </td>
                    <td :class="cell" class="text-muted">
                      {{ money(calculation.estimate.service * period.multiplier, period.perTh) }}
                    </td>
                    <td :class="cell" class="text-muted to-360:hidden">
                      {{ money((calculation.estimate.electricity + calculation.estimate.service) * period.multiplier, period.perTh) }}
                    </td>
                    <td :class="cell" class="font-medium">
                      {{ money((calculation.estimate.netElectricity + calculation.estimate.netService) * period.multiplier, period.perTh) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="mt-3" :class="lead">
              {{ copy.periodHint }}
            </p>
          </template>
        </section>

        <section v-if="calculation.estimate" :class="panel" aria-labelledby="maintenance-savings-title">
          <h2 id="maintenance-savings-title" class="text-[17px] font-medium">
            {{ copy.savings }}
          </h2>
          <div class="focus-ring mt-3 overflow-x-auto" role="region" :aria-label="copy.savingsTable" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <thead class="text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    {{ copy.discount }}
                  </th>
                  <th v-for="period in periods" :key="period.label" scope="col" :class="cell" class="font-normal">
                    {{ period.label }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in savings" :key="row.label">
                  <th scope="row" :class="cell" class="font-medium text-label">
                    {{ row.label }} <span class="block text-[12px] font-normal text-dim">{{ row.rate }}</span>
                  </th>
                  <td v-for="period in periods" :key="period.label" :class="cell" class="text-muted">
                    {{ money(row.dailyUsd * period.days) }}
                  </td>
                </tr>
              </tbody>
              <tfoot class="font-medium">
                <tr>
                  <th scope="row" :class="cell">
                    {{ copy.totalSaving }}
                  </th>
                  <td v-for="period in periods" :key="period.label" :class="cell" class="text-green">
                    {{ money(dailySavings * period.days) }}
                  </td>
                </tr>
                <tr v-if="received" data-maintenance-added>
                  <th scope="row" :class="cell">
                    {{ protection.addedRow }}
                  </th>
                  <td v-for="period in periods" :key="period.label" :class="cell" :data-added="received.addedPerDay * period.days">
                    {{ money(received.addedPerDay * period.days) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p class="mt-3" :class="lead">
            {{ copy.savingsHint }}
          </p>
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
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="maintenance-method-title">
      <h2 id="maintenance-method-title" class="text-[17px] font-medium">
        {{ copy.method }}
      </h2>
      <p class="mt-2 max-w-[820px] text-[14px] leading-[1.7] text-muted">
        {{ copy.formula }}
      </p>
      <p v-if="locale === 'en'" class="mt-3 text-[14px]">
        <a :href="MINER_WARS_REWARDS_PATH" :class="link">See how maintenance fees affect Miner Wars payouts</a>
      </p>
      <p v-if="copy.sourcesLanguage" class="mt-3" :class="lead">
        {{ copy.sourcesLanguage }}
      </p>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]" :lang="sourceLanguage">
        <li v-for="source in sources" :key="source.url">
          <a :class="link" :hreflang="sourceLanguage" :href="source.url">{{ source.label }}</a>
        </li>
        <li v-if="locale === 'de' || locale === 'pl'">
          <a :class="link" hreflang="en" href="https://docs.gomining.com/en/product/subscriptions/vip-subscription">Platinum+ subscription</a>
        </li>
      </ul>
    </section>
  </div>
</template>
