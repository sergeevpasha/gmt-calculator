<script setup lang="ts">
import type { UpgradeOption } from '~/composables/useInvest'

defineProps<{ options: UpgradeOption[], showMinerValue?: boolean }>()

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const heading = 'sticky top-0 border-b border-border bg-panel pb-2 pl-2 text-right align-bottom font-normal text-dim first:pl-0 first:text-left'
const cell = 'whitespace-nowrap border-b border-[#22252f] py-2 pl-2 text-right text-muted'
</script>

<template>
  <table class="w-full border-collapse text-[12px] tabular-nums">
    <thead>
      <tr>
        <th scope="col" :class="heading">
          Target
        </th>
        <th scope="col" :class="heading">
          Upgrade cost
        </th>
        <th scope="col" :class="heading">
          Saves / day
        </th>
        <th scope="col" :class="heading">
          Payback
        </th>
        <th v-if="showMinerValue" scope="col" :class="heading">
          Miner value
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="option in options" :key="option.efficiency">
        <th scope="row" class="whitespace-nowrap border-b border-[#22252f] py-2 text-left font-normal text-label">
          {{ option.efficiency }} W/TH
        </th>
        <td :class="cell">
          {{ usd.format(option.cost) }}
        </td>
        <td :class="cell">
          {{ usd.format(option.savingPerDay) }}
        </td>
        <td :class="cell">
          {{ option.paybackDays === null ? '—' : `${option.paybackDays.toLocaleString('en-US')} days` }}
        </td>
        <td v-if="showMinerValue" :class="cell">
          {{ usd.format(option.minerValue) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
