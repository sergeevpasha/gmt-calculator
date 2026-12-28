<script setup lang="ts">
import type { UpgradeOption } from '~/composables/useInvest'
import { protectionCopy } from '~/data/locales/protection'
import { addedDecimals } from '~/utils/rewardProtection'

const { copy, formats, locale } = useSiteLocale()
const protection = computed(() => protectionCopy[locale.value])
const days = (value: number | null) => value === null ? '—' : `${formats.value.number(value, 0)} ${copy.value.results.days}`
// Payback under reward protection divides the cost by what the upgrade adds to the received payout. An upgrade
// that saves on fees but leaves the miner protected adds nothing at this payout, so it never pays back at it.
const payback = (option: UpgradeOption) => option.paybackDays === null && option.savingPerDay > 0
  ? protection.value.never
  : days(option.paybackDays)

defineProps<{ options: UpgradeOption[], showMinerValue?: boolean }>()

function formatSaving (value: number) {
  if (value > 0 && value < 0.00000001) {
    return `< ${formats.value.money(0.00000001, 8)}`
  }
  return formats.value.money(value, 2, 8)
}

// What an upgrade adds a day, to at most three significant digits and at least two decimals: $0.0726, $0.553,
// $0.000866. Payback divides by the unrounded figure.
const formatAdded = (value: number) => formats.value.money(value, 2, addedDecimals(value))

const heading = 'sticky top-0 border-b border-border bg-panel pb-2 pl-2 text-right align-bottom font-normal text-dim first:pl-0 first:text-left'
const cell = 'whitespace-nowrap border-b border-[#22252f] py-2 pl-2 text-right text-muted'
</script>

<template>
  <table class="w-full border-collapse text-[12px] tabular-nums">
    <thead>
      <tr>
        <th scope="col" :class="heading">
          {{ copy.upgradeTable.target }}
        </th>
        <th scope="col" :class="heading">
          {{ copy.upgradeTable.cost }}
        </th>
        <th scope="col" :class="heading">
          {{ copy.upgradeTable.saving }}
        </th>
        <th scope="col" :class="heading">
          {{ protection.added }}
        </th>
        <th scope="col" :class="heading">
          {{ copy.upgradeTable.payback }}
        </th>
        <th v-if="showMinerValue" scope="col" :class="heading">
          {{ copy.upgradeTable.minerValue }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="option in options" :key="option.efficiency">
        <th scope="row" class="whitespace-nowrap border-b border-[#22252f] py-2 text-left font-normal text-label">
          {{ option.efficiency }} W/TH
        </th>
        <td :class="cell">
          {{ formats.money(option.cost) }}
        </td>
        <td :class="cell">
          {{ formatSaving(option.savingPerDay) }}
        </td>
        <td :class="[cell, option.protectedAfter ? 'text-dim' : '']" data-upgrade-added>
          {{ formatAdded(option.addedPerDay) }}
        </td>
        <td :class="cell" data-upgrade-payback>
          {{ payback(option) }}
          <span v-if="option.feePaybackDays !== option.paybackDays" class="block text-[11px] text-dim" data-upgrade-payback-off>{{ protection.offPayback(days(option.feePaybackDays)) }}</span>
        </td>
        <td v-if="showMinerValue" :class="cell">
          {{ formats.money(option.minerValue) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
