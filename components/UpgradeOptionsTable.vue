<script setup lang="ts">
import type { UpgradeOption } from '~/composables/useInvest'

const { copy, formats } = useSiteLocale()

defineProps<{ options: UpgradeOption[], showMinerValue?: boolean }>()

function formatSaving (value: number) {
  if (value > 0 && value < 0.00000001) {
    return `< ${formats.value.money(0.00000001, 8)}`
  }
  return formats.value.money(value, 2, 8)
}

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
        <td :class="cell">
          {{ option.paybackDays === null ? '—' : `${formats.number(option.paybackDays, 0)} ${copy.results.days}` }}
        </td>
        <td v-if="showMinerValue" :class="cell">
          {{ formats.money(option.minerValue) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
