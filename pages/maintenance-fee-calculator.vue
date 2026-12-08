<script setup lang="ts">
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { marketSnapshot } from '~/data/gomining'
import { estimateLockVotes, estimateMaintenance, estimateVip, MAX_LOCK_YEARS, VIP_LEVELS } from '~/utils/maintenance'
import type { GoMinerAvatar, VipRatesByTier } from '~/utils/maintenance'

usePageMeta(
  'GoMining maintenance fee and discount calculator',
  'Estimate GoMining electricity and service fees per TH, day, month and year. See what GOMINING payments, the Service streak and veGOMINING locks save.'
)

const { data } = await useFetch('/api/market', {
  pick: ['incomeDate', 'kwhPriceUsd', 'serviceUsdPerThDay', 'source'],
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
const coveredDays = ref<number | ''>(0)
const streakDays = ref<number | ''>(0)
const vipLevel = ref(0)
const vipRates = reactive<VipRatesByTier>({})
const miningModePercent = ref<number | ''>('')
const lockedTokens = ref<number | ''>(0)
const remainingYears = ref<number | ''>(1)
const avatarChoice = ref(0)
const platinumPlus = ref(false)

const vipOptions = VIP_LEVELS.map((tier, value) => ({ value, label: tier.name }))
const avatars: Array<{ id: GoMinerAvatar, label: string, hint: string }> = [
  { id: 'none', label: 'None', hint: 'Choose the avatar set as your GoMining profile picture.' },
  { id: 'human', label: 'Human', hint: 'Automatically applies the full 3% Service discount.' },
  { id: 'cryptile', label: 'Cryptile', hint: 'Reduces your farm’s average W/TH by up to 1, down to 20 W/TH.' },
  { id: 'luminar', label: 'Luminar', hint: 'Raises your VIP level by one tier, up to Elite.' }
]
const avatarOptions = avatars.map((choice, value) => ({ value, label: choice.label }))
const avatar = computed(() => avatars[avatarChoice.value])

const inRange = (value: number, min: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isFinite(value) && value >= min && value <= max
const votes = computed(() => {
  const tokens = Number(lockedTokens.value)
  const years = Number(remainingYears.value)
  return inRange(tokens, 0) && inRange(years, 0, MAX_LOCK_YEARS) ? estimateLockVotes(tokens, years) : null
})
const vip = computed(() => estimateVip(vipLevel.value, votes.value ?? 0, avatar.value.id, vipRates))
const manualVipPercent = computed<number | ''>({
  get: () => vipRates[vip.value.tier.name] ?? '',
  set: (percent) => { vipRates[vip.value.tier.name] = percent }
})
const invalid = (error: string) => ({ estimate: null, error })

const calculation = computed(() => {
  const hashpower = Number(power.value)
  const wattsPerTh = Number(farmEfficiency.value)
  const daysCovered = payInTokens.value ? Number(coveredDays.value) : 0
  const streak = avatar.value.id === 'human' ? 0 : Number(streakDays.value)
  const vipRate = vip.value.discountPercent
  const miningModeRate = Number(miningModePercent.value)
  if (hashpower <= 0 || wattsPerTh <= 0 || !inRange(hashpower, 0) || !inRange(wattsPerTh, 0)) {
    return invalid('Enter positive numbers for mining power and energy efficiency.')
  }
  if (!inRange(daysCovered, 0) || !inRange(streak, 0) || !Number.isInteger(streak)) {
    return invalid('Enter a nonnegative number of covered days and a whole number of streak days.')
  }
  if (votes.value === null) {
    return invalid(`Enter a nonnegative locked amount and up to ${MAX_LOCK_YEARS} years remaining.`)
  }
  if (!inRange(vipRate, 0, 100) || !inRange(miningModeRate, 0, 100)) {
    return invalid('Enter discount percentages from 0 to 100.')
  }
  const estimate = estimateMaintenance(market.value, {
    farmEfficiency: wattsPerTh,
    tokenPayment: payInTokens.value,
    coveredDays: daysCovered,
    streakDays: streak,
    vipPercent: vipRate,
    miningModePercent: miningModeRate,
    avatar: avatar.value.id,
    platinumPlus: platinumPlus.value
  })
  return estimate ? { estimate, error: '' } : invalid('The combined discount can be at most 100%.')
})

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const smallCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 6 })
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })
const money = (value: number, perTh = false) => (perTh || (value > 0 && value < 0.01) ? smallCurrency : currency).format(value)
const payoutDate = computed(() => new Date(market.value.incomeDate).toLocaleDateString('en-US', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
}))

const periods = [
  { label: 'Day', days: 1 },
  { label: 'Month', days: 30 },
  { label: 'Year', days: 365 }
]
const feePeriods = computed(() => [
  { label: 'Per TH / day', multiplier: 1, perTh: true },
  ...periods.map(period => ({ label: period.label, multiplier: Number(power.value) * period.days, perTh: false }))
])
const savings = computed(() => {
  const estimate = calculation.value.estimate
  if (!estimate) { return [] }
  const { discounts, discountBasis, cryptileSaving, effectiveEfficiency } = estimate
  const labels = {
    token: 'GOMINING payment',
    streak: avatar.value.id === 'human' ? 'Service (Human)' : 'Service streak',
    vip: `VIP · ${vip.value.tier.name}${vip.value.luminarApplied ? ' (Luminar)' : ''}`,
    platinumPlus: 'Platinum+',
    miningMode: 'Mining mode'
  }
  const rows = (Object.keys(discounts) as Array<keyof typeof discounts>)
    .filter(key => key !== 'platinumPlus' || platinumPlus.value)
    .map(key => ({
      label: labels[key],
      rate: `${number.format(discounts[key])}%`,
      dailyUsd: discountBasis * discounts[key] / 100 * Number(power.value)
    }))
  if (avatar.value.id === 'cryptile') {
    rows.push({
      label: 'Cryptile electricity saving',
      rate: `${number.format(effectiveEfficiency)} W/TH effective`,
      dailyUsd: cryptileSaving * Number(power.value)
    })
  }
  return rows
})
const dailySavings = computed(() => savings.value.reduce((total, row) => total + row.dailyUsd, 0))

const panel = 'min-w-0 rounded-2xl border border-border bg-panel p-[26px] to-1100:p-[22px] to-480:p-[17px]'
const lead = 'text-[12px] leading-[1.6] text-dim'
const summary = 'focus-ring flex cursor-pointer list-none items-center justify-between gap-2 py-2 text-[14px] text-label hover:text-text [&::-webkit-details-marker]:hidden'
const chevron = 'h-4 w-4 shrink-0 group-open:rotate-180'
const checkbox = 'h-4 w-4 shrink-0 accent-purple'
const cell = 'border-b border-border py-2.5 pl-4 text-right first:pl-0 first:text-left to-480:pl-2'
const link = 'focus-ring text-purple decoration-[#a68aff60] underline-offset-2 hover:text-text'
</script>

<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 to-480:mb-[25px]" aria-labelledby="page-title">
      <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:tracking-[-1.2px]">
        GoMining <span class="text-purple">maintenance fee</span> calculator
      </h1>
      <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
        See what your mining farm costs to run and how much you save with GOMINING payments, the daily Service button and VIP benefits.
      </p>
    </section>

    <div class="grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.4fr)] items-start gap-6 to-1100:gap-[18px] to-800:grid-cols-1">
      <form :class="panel" @submit.prevent>
        <h2 class="text-[17px] font-medium">
          Your mining farm
        </h2>
        <p class="mt-2" :class="lead">
          For a single-miner farm, enter the miner’s own power and efficiency.
        </p>
        <div class="mt-4 grid grid-cols-2 gap-3">
          <BaseInput
            id="maintenance-power"
            v-model="power"
            label="Total mining power"
            min="0"
            step="any"
            unit="TH"
          />
          <BaseInput
            id="maintenance-efficiency"
            v-model="farmEfficiency"
            label="Average efficiency"
            min="0"
            step="any"
            unit="W/TH"
            hint="Divide total watts by total TH to get the average before the Cryptile perk."
          />
        </div>

        <fieldset class="mt-6 min-w-0 space-y-4">
          <legend class="mb-3 text-[17px] font-medium">
            Discounts
          </legend>
          <div>
            <label class="flex cursor-pointer items-center gap-2.5 text-[14px] text-label">
              <input v-model="payInTokens" :class="checkbox" type="checkbox" aria-describedby="token-payment-hint">
              Pay maintenance in GOMINING
            </label>
            <p id="token-payment-hint" class="mt-1.5" :class="lead">
              GoMining applies this when token payments are enabled and your virtual wallet has enough spendable tokens for the day’s fee.
            </p>
          </div>
          <BaseInput
            v-if="payInTokens"
            id="maintenance-covered-days"
            v-model="coveredDays"
            label="Maintenance covered"
            min="0"
            step="any"
            unit="days"
            optional
            hint="Use the coverage shown in GoMining, including eligible locked tokens. Each 18 days adds 1%, up to 20%."
          />
          <BaseInput
            v-if="avatar.id !== 'human'"
            id="maintenance-streak"
            v-model="streakDays"
            label="Service button streak"
            min="0"
            step="1"
            unit="days"
            optional
            hint="Each consecutive UTC day adds 0.3%, up to 3% at 10 days. A missed day resets the streak."
          />
          <BaseSelect id="maintenance-vip" v-model="vipLevel" label="Base VIP level" :options="vipOptions" />
          <BaseInput
            v-if="vip.tier.percent === null"
            id="maintenance-vip-rate"
            :key="vip.tier.name"
            v-model="manualVipPercent"
            :label="`${vip.tier.name} VIP discount`"
            min="0"
            max="100"
            step="any"
            unit="%"
            optional
            placeholder="0"
            hint="Enter the GoMining rate for this tier. Leave blank to apply 0%."
          />
          <BaseInput
            id="maintenance-mining-mode"
            v-model="miningModePercent"
            label="Mining mode discount"
            min="0"
            max="100"
            step="any"
            unit="%"
            optional
            placeholder="0"
            hint="Enter the rate from your GoMining account. It varies with voting. Leave blank for trial miners."
          />
        </fieldset>

        <details class="group mt-5 border-t border-border pt-2">
          <summary :class="summary">
            Estimate VIP from a veGOMINING lock <AppIcon name="chevron" :class="chevron" />
          </summary>
          <p class="my-2" :class="lead">
            Compare the VIP level from a lock with your base level. The higher level is used.
          </p>
          <div class="grid grid-cols-2 gap-3">
            <BaseInput
              id="maintenance-locked-tokens"
              v-model="lockedTokens"
              label="GOMINING locked"
              min="0"
              step="any"
              optional
            />
            <BaseInput
              id="maintenance-lock-years"
              v-model="remainingYears"
              label="Time left"
              min="0"
              :max="MAX_LOCK_YEARS"
              step="any"
              unit="years"
              optional
            />
          </div>
          <p v-if="votes !== null" class="mt-2 text-[13px] text-muted">
            About {{ number.format(votes) }} veGOMINING votes · {{ vip.lockTier.name }}
          </p>
        </details>

        <details class="group mt-2 border-t border-border pt-2">
          <summary :class="summary">
            GoMiner avatar and Platinum+ <AppIcon name="chevron" :class="chevron" />
          </summary>
          <div class="mt-2">
            <BaseSelect id="maintenance-avatar" v-model="avatarChoice" label="Active GoMiner avatar" :options="avatarOptions" aria-describedby="maintenance-avatar-hint" />
            <p id="maintenance-avatar-hint" class="mt-2" :class="lead">
              {{ avatar.hint }}
            </p>
            <label class="mt-4 flex cursor-pointer items-center gap-2.5 text-[14px] text-label">
              <input v-model="platinumPlus" :class="checkbox" type="checkbox" aria-describedby="platinum-plus-hint">
              Active Platinum+ subscription
            </label>
            <p id="platinum-plus-hint" class="mt-1.5" :class="lead">
              Applies the Platinum I rate if it is higher than your VIP rate.
            </p>
          </div>
        </details>
      </form>

      <div class="min-w-0 space-y-5">
        <section :class="panel" aria-labelledby="maintenance-cost-title">
          <h2 id="maintenance-cost-title" class="text-[17px] font-medium">
            Maintenance cost
          </h2>
          <p class="mt-1" :class="lead">
            {{ market.source === 'snapshot' ? 'Saved GoMining rates' : 'GoMining rates' }} · payout {{ payoutDate }}
          </p>
          <p class="mt-1" :class="lead">
            Electricity {{ money(market.kwhPriceUsd, true) }} / kWh · Service {{ money(market.serviceUsdPerThDay, true) }} / TH / day
          </p>
          <p v-if="calculation.error" class="mt-4 text-[14px] text-[#ffb0b6]" role="alert">
            {{ calculation.error }}
          </p>
          <template v-if="calculation.estimate">
            <p class="mb-5 mt-3 flex flex-wrap items-baseline gap-x-2 font-display text-[length:clamp(31px,4vw,46px)] font-[650] leading-tight tabular-nums" aria-live="polite">
              {{ money((calculation.estimate.netElectricity + calculation.estimate.netService) * Number(power)) }}
              <span class="font-sans text-[14px] font-normal text-muted">per day after discounts</span>
            </p>
            <div class="focus-ring overflow-x-auto" role="region" aria-label="Maintenance cost table" tabindex="0">
              <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
                <thead class="text-dim">
                  <tr>
                    <th scope="col" :class="cell" class="font-normal">
                      Period
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      Electricity
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      Service
                    </th>
                    <th scope="col" :class="cell" class="font-normal to-360:hidden">
                      Before
                    </th>
                    <th scope="col" :class="cell" class="font-normal">
                      After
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
              Electricity and service show the fees before discounts in USD. A month is 30 days and a year is 365 days at the displayed rates.
            </p>
          </template>
        </section>

        <section v-if="calculation.estimate" :class="panel" aria-labelledby="maintenance-savings-title">
          <h2 id="maintenance-savings-title" class="text-[17px] font-medium">
            Savings by discount
          </h2>
          <div class="focus-ring mt-3 overflow-x-auto" role="region" aria-label="Discount savings table" tabindex="0">
            <table class="w-full text-[13px] tabular-nums to-480:text-[12px]">
              <thead class="text-dim">
                <tr>
                  <th scope="col" :class="cell" class="font-normal">
                    Discount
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
                    Total saved
                  </th>
                  <td v-for="period in periods" :key="period.label" :class="cell" class="text-green">
                    {{ money(dailySavings * period.days) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p class="mt-3" :class="lead">
            Percentages add together and apply to electricity and service. A Cryptile changes the farm’s electricity use before the percentages apply.
          </p>
        </section>
      </div>
    </div>

    <section class="mt-6" :class="panel" aria-labelledby="maintenance-method-title">
      <h2 id="maintenance-method-title" class="text-[17px] font-medium">
        How GoMining maintenance is calculated
      </h2>
      <p class="mt-2 max-w-[820px] text-[14px] leading-[1.7] text-muted">
        Daily electricity is TH × W/TH × 24 ÷ 1,000 × the price per kWh. The daily service fee is the service rate per TH multiplied by your TH. This calculator covers standard Bitcoin miners in Mining mode.
      </p>
      <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <li><a :class="link" href="https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts">Maintenance rules</a></li>
        <li><a :class="link" href="https://gomining.com/vip">VIP thresholds</a></li>
        <li><a :class="link" href="https://docs.gomining.com/en/product/gomining-token/tokenomics/vegomining-and-locks">veGOMINING locks</a></li>
        <li><a :class="link" href="https://docs.gomining.com/en/product/miners/collections/gominers-avatars">GoMiner abilities</a></li>
      </ul>
    </section>
  </div>
</template>
