<script setup lang="ts">
import { HOME_PATHS, LOCALES } from '~/data/locales/routes'
import { navigationPages } from '~/data/pages'

const { copy, locale, localizedPage, otherLanguages } = useSiteLocale()

// Plain links rather than NuxtLink: every page is server-rendered and served from the CDN, so a full load is
// quick, and NuxtLink would add about 4 kB of gzipped JavaScript to every page, the calculator's included.
const route = useRoute()
const pages = computed(() => navigationPages(locale.value))
const currentPath = computed(() => localizedPage.value?.paths[locale.value] ?? route.path)
const hasLongLabels = computed(() => locale.value !== 'en')
</script>

<template>
  <header class="border-b border-border">
    <div class="mx-auto flex min-h-[88px] w-[min(1240px,calc(100%_-_96px))] flex-wrap items-center justify-between gap-x-6 to-1100:w-[calc(100%_-_56px)] to-800:min-h-[74px] to-800:w-[calc(100%_-_40px)] to-800:gap-x-4 to-480:w-[calc(100%_-_32px)] to-480:gap-x-3">
      <a :href="HOME_PATHS[locale]" class="transition-control focus-ring flex items-center gap-[14px] text-text no-underline to-1340:min-h-[74px] to-480:gap-[11px]" :class="{ 'min-h-[74px]': hasLongLabels }" :aria-label="copy.navigation.home">
        <AppLogo class="h-[26px] w-[37px] shrink-0 to-480:h-[22px] to-480:w-[31px]" />
        <span class="whitespace-nowrap font-display text-[17px] font-bold tracking-[-.3px] to-480:text-[15px]">GMT <span class="font-medium text-muted">Calculator</span></span>
      </a>
      <!-- Beside the logo on wide screens; on tablets and phones a row of its own under the logo and the GoMining badge. -->
      <nav class="flex gap-6 self-stretch to-1340:order-last to-1340:mr-0 to-1340:w-full to-1340:flex-wrap to-1340:gap-y-0 to-1340:border-t to-1340:border-border to-1340:pl-0 to-480:gap-x-4" :class="hasLongLabels ? 'order-last w-full flex-wrap gap-y-0 border-t border-border' : 'mr-auto pl-3'" :aria-label="copy.navigation.pages">
        <a
          v-for="page in pages"
          :key="page.path"
          :href="page.path"
          :hreflang="LOCALES[page.language].tag"
          class="transition-control focus-ring relative flex items-center whitespace-nowrap text-[14px] no-underline hover:text-text to-1340:py-3 to-480:text-[13px]"
          :class="[
            currentPath === page.path ? 'text-text after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-purple' : 'text-muted',
            { 'py-3': hasLongLabels }
          ]"
          :aria-current="currentPath === page.path ? 'page' : undefined"
        >
          {{ locale === 'en' ? page.label : copy.navigation.labels[page.basePath] }}
          <span v-if="page.language !== locale" class="ml-1 text-[11px] text-dim" :title="copy.navigation.englishLink">(EN)</span>
        </a>
      </nav>
      <div class="flex max-w-full shrink-0 items-center gap-4 to-480:gap-2">
        <nav v-if="otherLanguages.length" :aria-label="copy.navigation.language" class="flex flex-wrap gap-2">
          <a
            v-for="language in otherLanguages"
            :key="language.tag"
            :href="language.path"
            :lang="language.tag"
            :hreflang="language.tag"
            class="transition-control focus-ring rounded-md border border-border px-2.5 py-1.5 text-[12px] text-muted hover:text-text"
          >{{ language.name }}</a>
        </nav>
        <div :class="{ 'to-480:hidden': otherLanguages.length }" class="flex shrink-0 items-center gap-3 rounded-[999px] border border-[#33304a] bg-[#17192580] py-[9px] pl-[15px] pr-4 text-[12px] tracking-[.2px] text-text to-800:gap-2.5 to-800:px-[13px] to-800:py-2 to-480:px-3 to-480:py-[7px]">
          <span class="whitespace-nowrap text-dim to-480:hidden">{{ copy.navigation.builtFor }}</span>
          <GoMiningIcon class="h-[25px] w-[124px] shrink-0 to-800:h-[22px] to-800:w-[110px] to-480:h-[20px] to-480:w-[100px]" role="img" aria-label="GoMining" />
        </div>
      </div>
    </div>
  </header>
</template>
