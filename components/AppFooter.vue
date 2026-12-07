<script setup lang="ts">
import { SITE_PAGES } from '~/data/pages'
</script>

<template>
  <footer class="border-t border-[#222430]">
    <div class="mx-auto flex w-[min(1240px,calc(100%_-_96px))] flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6 text-[12px] text-dim to-1100:w-[calc(100%_-_56px)] to-800:w-[calc(100%_-_40px)] to-480:w-[calc(100%_-_32px)]">
      <span class="flex flex-wrap items-center gap-1.5">
        Profitability calculator for
        <GoMiningIcon class="h-[17px] w-[84px] shrink-0 text-muted" role="img" aria-label="GoMining" />
        <span class="px-0.5">·</span> Estimates in USD
      </span>
      <nav aria-label="Site">
        <ul class="flex flex-wrap gap-x-5 gap-y-2">
          <li v-for="page in SITE_PAGES" :key="page.path">
            <a :href="page.path" class="transition-control focus-ring text-muted no-underline hover:text-text">
              {{ page.label }}
            </a>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
