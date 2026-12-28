<script setup lang="ts">
import { navigationPages } from '~/data/pages'
import { LOCALES } from '~/data/locales/routes'

const { copy, locale } = useSiteLocale()
const pages = computed(() => navigationPages(locale.value, { footer: true }))
</script>

<template>
  <footer class="border-t border-[#222430]">
    <div class="mx-auto flex w-[min(1240px,calc(100%_-_96px))] flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6 text-[12px] text-dim to-1100:w-[calc(100%_-_56px)] to-800:w-[calc(100%_-_40px)] to-480:w-[calc(100%_-_32px)]">
      <span class="flex flex-wrap items-center gap-1.5">
        {{ copy.navigation.calculatorFor }}
        <GoMiningIcon class="h-[17px] w-[84px] shrink-0 text-muted" role="img" aria-label="GoMining" />
        <span class="px-0.5">·</span> {{ copy.navigation.usd }}
      </span>
      <nav :aria-label="copy.navigation.site">
        <ul class="flex flex-wrap gap-x-5 gap-y-2">
          <li v-for="page in pages" :key="page.path">
            <a :href="page.path" :hreflang="LOCALES[page.language].tag" class="transition-control focus-ring text-muted no-underline hover:text-text">
              {{ copy.navigation.labels[page.basePath] ?? page.label }}
              <span v-if="page.language !== locale" :title="copy.navigation.englishLink">(EN)</span>
            </a>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
