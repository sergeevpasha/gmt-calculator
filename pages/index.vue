<script setup lang="ts">
import { buildFaq, faqJsonLd } from '~/data/faq'
import { SHORT_CDN_CACHE_CONTROL } from '~/data/cache'
import { SITE_NAME, SITE_URL } from '~/data/site'
import { englishHomeMeta } from '~/data/locales/en'
import { GUIDE_PATHS, HOME_PATHS, LOCALES, MAINTENANCE_PATHS, REINVESTMENT_PATHS, REWARDS_PATHS, UPGRADE_PATHS } from '~/data/locales/routes'
import { MINER_WARS_REWARDS_PATH } from '~/data/pages'
import { useInvest } from '~/composables/useInvest'
import { isRecord } from '~/utils/isRecord'
import { readMinerLink } from '~/utils/minerLink'

const { copy, formats, locale, languageTag } = useSiteLocale()
const guideLocale = computed(() => locale.value === 'de' ? 'en' : locale.value)

const { market, status: marketStatus, pending: marketPending, load: loadServedMarket, refresh: refreshMarket } = useMarketData()
await loadServedMarket()
if (import.meta.server) {
  useRequestEvent()?.node.res.setHeader('Cache-Control', marketStatus.value === 'live'
    ? 'public, max-age=0, s-maxage=600'
    : SHORT_CDN_CACHE_CONTROL)
}
// Start from the served reading, so the HTML, the hydrated page and the FAQ all show the same payout.
const servedMarket = marketStatus.value !== 'loading'
const btcPrice = ref<number | ''>(Math.round(market.value.btcPriceUsd * 100) / 100)
const reward = ref<number | ''>(market.value.rewardSatPerThDay)
// A link with a miner (?power=48&efficiency=15&discount=10) opens the NFT calculator with it, on the server too.
const { minEfficiency, maxEfficiency, maxPower } = useInvest(() => market.value)
const minerLink = readMinerLink(useRoute().query, { minEfficiency: minEfficiency(), maxEfficiency: maxEfficiency(), maxPower: maxPower() })
const activeTab = ref<'investment' | 'nft'>(minerLink ? 'nft' : 'investment')
// A visitor who saved their miner on an earlier visit lands on the NFT calculator with it filled in.
const { returning } = useSavedMiner()
watch(returning, (value) => { if (value) { activeTab.value = 'nft' } })
// The selected tab's colour and the underline drawn beneath it.
const activeTabClass = 'text-[#b599ff] after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-purple'
const priceStatus = ref<'loading' | 'live' | 'gomining' | 'cached' | 'sample' | 'custom'>(servedMarket ? 'gomining' : 'loading')
const rewardStatus = ref<'loading' | 'live' | 'snapshot' | 'custom'>(servedMarket ? marketStatus.value as 'live' | 'snapshot' : 'loading')
const fetchingPrice = ref(false)
let priceEdited = false
let rewardEdited = false
let priceRequest: AbortController | undefined

const formatDate = (value: string) => formats.value.date(value, { day: 'numeric', month: 'short' })
const pageUrl = computed(() => SITE_URL + HOME_PATHS[locale.value])

const priceLabel = computed(() => ({
  loading: copy.value.home.priceLoading,
  live: copy.value.home.priceLive,
  gomining: copy.value.home.priceGoMining(formatDate(market.value.incomeDate)),
  cached: copy.value.home.priceCached,
  sample: copy.value.home.priceSample,
  custom: copy.value.home.priceCustom
}[priceStatus.value]))

const rewardLabel = computed(() => ({
  loading: copy.value.home.rewardLoading,
  live: copy.value.home.rewardLive(formatDate(market.value.incomeDate)),
  snapshot: copy.value.home.rewardSnapshot(formatDate(market.value.incomeDate)),
  custom: copy.value.home.rewardCustom
}[rewardStatus.value]))

const marketLabel = computed(() => ({
  loading: copy.value.home.marketLoading,
  live: copy.value.home.marketLive,
  snapshot: copy.value.home.marketSnapshot(formatDate(market.value.fetchedAt))
}[marketStatus.value]))

function useGoMiningRate () {
  // 'gomining' too: a page rendered from a stored reading takes the live rate once GoMining answers.
  if (priceEdited || !['loading', 'sample', 'gomining'].includes(priceStatus.value) || marketStatus.value !== 'live') { return }
  btcPrice.value = Math.round(market.value.btcPriceUsd * 100) / 100
  priceStatus.value = 'gomining'
}

async function getCurrentBTCPrice () {
  if (fetchingPrice.value) { return }
  fetchingPrice.value = true
  priceEdited = false
  priceRequest = new AbortController()
  const timeout = setTimeout(() => priceRequest?.abort(), 8000)
  try {
    const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd', { signal: priceRequest.signal })
    if (!response.ok) { throw new Error('Price unavailable') }
    const data: unknown = await response.json()
    const usd = isRecord(data) && isRecord(data.bitcoin) ? data.bitcoin.usd : undefined
    if (typeof usd !== 'number' || usd <= 0) { throw new Error('Invalid price') }
    if (!priceEdited) {
      btcPrice.value = usd
      priceStatus.value = 'live'
    }
  } catch {
    if (!priceEdited && priceStatus.value !== 'custom') {
      priceStatus.value = ['live', 'cached'].includes(priceStatus.value) ? 'cached' : priceStatus.value === 'gomining' ? 'gomining' : 'sample'
      useGoMiningRate()
    }
  } finally {
    clearTimeout(timeout)
    fetchingPrice.value = false
  }
}

async function loadMarket () {
  await refreshMarket()
  if (!rewardEdited) {
    reward.value = market.value.rewardSatPerThDay
    rewardStatus.value = marketStatus.value === 'live' ? 'live' : 'snapshot'
  }
  useGoMiningRate()
}

function refreshAll () {
  rewardEdited = false
  return Promise.all([getCurrentBTCPrice(), loadMarket()])
}

function updatePrice () {
  priceEdited = true
  priceStatus.value = 'custom'
}

function updateReward () {
  rewardEdited = true
  rewardStatus.value = 'custom'
}

function switchTab (event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { return }
  event.preventDefault()
  activeTab.value = event.key === 'Home' ? 'investment' : event.key === 'End' ? 'nft' : activeTab.value === 'investment' ? 'nft' : 'investment'
  nextTick(() => document.getElementById(`${activeTab.value}-tab`)?.focus())
}

// The common questions, answered from the same data the calculators show. The section and the FAQPage entry
// below are both built from this list, so they change together when the live data replaces the snapshot.
const faq = computed(() => buildFaq(market.value, locale.value))
const description = computed(() => copy.value.home.description)
const homeMeta = computed(() => locale.value === 'en' ? englishHomeMeta : copy.value.home)
usePageMeta(() => homeMeta.value.title, () => homeMeta.value.description)

useHead(() => ({
  meta: [{ name: 'msvalidate.01', content: '8248D0077829945AD51A897248819E7E' }],
  // Describe only what the page actually offers and readers can check on the page itself.
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${pageUrl.value}#website`,
          url: pageUrl.value,
          name: SITE_NAME,
          description: description.value,
          inLanguage: languageTag.value
        },
        {
          '@type': 'WebApplication',
          '@id': `${pageUrl.value}#calculator`,
          url: pageUrl.value,
          name: copy.value.home.appName,
          description: description.value,
          inLanguage: languageTag.value,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Any',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          isPartOf: { '@id': `${pageUrl.value}#website` }
        },
        { ...faqJsonLd(faq.value, pageUrl.value), inLanguage: languageTag.value, isPartOf: { '@id': `${pageUrl.value}#website` } }
      ]
    })
  }]
}))

onMounted(refreshAll)
onBeforeUnmount(() => priceRequest?.abort())
</script>
<template>
  <div class="pb-[34px] pt-[43px] from-1600:pt-[60px] to-800:pt-[30px]">
    <section class="mb-8 flex items-center justify-between from-1600:mb-10 to-480:mb-[25px]" aria-labelledby="page-title">
      <div>
        <h1 id="page-title" class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] to-480:text-[28px] to-480:tracking-[-1.2px]">
          GoMining<span v-if="locale === 'fr'">&#8239;:</span><span v-else-if="locale === 'es' || locale === 'pt' || locale === 'pl'">:</span> <span class="text-purple">{{ copy.home.heading }}</span>
        </h1>
        <p class="mt-[11px] max-w-[760px] text-[16px] leading-[1.6] text-muted">
          {{ copy.home.intro }} <a :href="UPGRADE_PATHS[locale]" :hreflang="languageTag" class="focus-ring rounded-sm text-purple underline underline-offset-2">{{ copy.home.upgradeLink }}</a> {{ copy.home.upgradeLead }}
        </p>
        <a :href="GUIDE_PATHS[guideLocale]" :hreflang="LOCALES[guideLocale].tag" class="focus-ring mt-3 inline-block rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">{{ copy.home.worthLink }}</a>
        <a v-if="locale === 'en'" :href="MINER_WARS_REWARDS_PATH" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Compare Miner Wars with solo mining</a>
        <a v-if="locale === 'de'" :href="MAINTENANCE_PATHS.de" hreflang="de" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Wartungskosten und Rabatte berechnen</a>
        <a v-else-if="locale === 'pt'" :href="MAINTENANCE_PATHS.pt" hreflang="pt-BR" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Calcular taxas de manutenção e descontos</a>
        <a v-else-if="locale === 'fr'" :href="MAINTENANCE_PATHS.fr" hreflang="fr" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Calculer les frais de maintenance et les réductions</a>
        <a v-else-if="locale === 'it'" :href="MAINTENANCE_PATHS.it" hreflang="it" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Calcola i costi di manutenzione e gli sconti</a>
        <a v-else-if="locale === 'pl'" :href="MAINTENANCE_PATHS.pl" hreflang="pl" class="focus-ring mt-3 block w-fit rounded-sm text-[14px] text-purple underline underline-offset-4 hover:text-text">Oblicz opłaty za utrzymanie i oszczędności dzięki zniżkom</a>
      </div>
      <div class="grid h-[67px] w-[67px] place-items-center rounded-[20px] border border-[#9b76f030] bg-[linear-gradient(140deg,#9b76f016,#9b76f002)] to-800:hidden">
        <GoMiningMark class="h-[38px] w-[38px]" role="img" aria-label="GoMining" />
      </div>
    </section>

    <section class="grid grid-cols-[.95fr_1.2fr_1fr] gap-6 rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-1100:grid-cols-[.85fr_1.2fr_1fr] to-1100:gap-4 to-1100:p-5 to-800:grid-cols-[1fr_1fr] to-800:gap-[18px] to-600:grid-cols-[1fr] to-480:gap-4 to-480:p-[17px]" :aria-label="copy.home.marketAssumptions">
      <div class="flex items-center gap-[13px] to-800:col-span-full to-800:border-b to-800:border-border to-800:pb-4">
        <span class="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-[#202030] text-[#ada1cc] to-1100:hidden to-800:grid"><AppIcon name="settings" class="h-5 w-5" /></span>
        <div>
          <h2 class="text-[14px] font-[550]">
            {{ copy.home.marketAssumptions }}
          </h2>
          <p id="market-edit-hint" class="mt-1 text-[12px] text-dim">
            {{ copy.home.editHint }}
          </p>
          <p class="mt-1 flex items-start gap-1.5 text-[12px] leading-[1.5] text-dim">
            <span class="mt-[6px] inline-block h-[5px] w-[5px] shrink-0 rounded-[50%]" :class="marketStatus === 'live' ? 'bg-green' : 'bg-[#9d8fc1]'" />{{ marketLabel }}
          </p>
          <p class="mt-1 text-[12px] leading-[1.5] text-dim">
            {{ copy.home.electricity }} <strong class="font-medium text-label">{{ formats.money(market.kwhPriceUsd, 2, 4) }}</strong> / kWh · {{ copy.home.service }} <strong class="font-medium text-label">{{ formats.money(market.serviceUsdPerThDay, 2, 4) }}</strong> {{ copy.home.day }}
          </p>
        </div>
      </div>
      <div class="flex min-w-0 items-center gap-[13px] border-l border-border pl-[27px] to-1100:gap-[9px] to-1100:pl-[18px] to-800:border-0 to-800:pl-0 to-480:items-start to-480:gap-2">
        <span class="grid h-9 w-9 shrink-0 place-items-center rounded-[50%] bg-[#33271c] text-[22px] text-[#efb577] to-600:self-center">₿</span>
        <div class="min-w-0 flex-1">
          <label for="btc-price" class="mb-2 flex items-baseline gap-2 text-[14px] text-label to-1100:block">{{ copy.home.bitcoin }} <span class="text-[12px] text-dim to-1100:ml-1 to-600:inline to-600:ml-[5px]">USD</span></label>
          <div class="relative text-[21px] font-[550]">
            <span aria-hidden="true" class="pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2 text-[#b3afc5]">$</span><LocalizedNumberInput
              id="btc-price"
              v-model="btcPrice"
              class="no-spinner block h-[49px] w-full min-w-0 cursor-text text-ellipsis rounded-[9px] border border-[#68617c] bg-[#0f111a] pl-[31px] pr-[13px] text-[21px] font-[550] leading-[1.5] text-text tabular-nums [transition:border-color_.2s,box-shadow_.2s] hover:border-[#a18cbf] focus:border-purple focus:outline focus:outline-[3px] focus:outline-offset-0 focus:outline-[#9674f52b] motion-reduce:transition-none"
              min="0.01"
              max="10000000"
              step="any"
              inputmode="decimal"
              aria-describedby="market-edit-hint btc-price-status"
              @input="updatePrice"
            />
          </div>
          <span id="btc-price-status" class="mt-[7px] flex items-center gap-[5px] text-[12px] leading-[1.5]" :class="priceStatus === 'live' ? 'text-green' : 'text-dim'"><span v-if="priceStatus === 'live'" class="inline-block h-1 w-1 shrink-0 rounded-[50%] bg-green" />{{ priceLabel }}</span>
        </div>
        <button class="transition-control focus-ring grid h-8 w-8 place-items-center rounded-lg border border-border bg-transparent text-muted hover:bg-[#28243b] hover:text-purple disabled:cursor-wait disabled:opacity-[.55] to-600:h-9 to-600:w-9 to-600:shrink-0 to-600:self-center" type="button" :aria-label="copy.home.refresh" :disabled="fetchingPrice || marketPending" @click="refreshAll">
          <AppIcon name="refresh" class="h-[15px] w-[15px] shrink-0" :class="{ 'animate-spin-slow motion-reduce:animate-none': fetchingPrice || marketPending }" />
        </button>
      </div>
      <div class="flex min-w-0 items-center gap-[13px] border-l border-border pl-[27px] to-1100:gap-[9px] to-1100:pl-[18px] to-600:border-l-0 to-600:border-t to-600:pb-0 to-600:pl-0 to-600:pr-0 to-600:pt-4 to-480:items-start to-480:gap-2">
        <span class="grid h-9 w-9 shrink-0 place-items-center rounded-[50%] bg-[#27213e] text-[22px] text-[#b599ff] to-600:self-center"><AppIcon name="bolt" class="h-[18px] w-[18px]" /></span>
        <div class="min-w-0 flex-1">
          <label for="satoshi-reward" class="mb-2 flex items-baseline gap-2 text-[14px] text-label to-1100:block">{{ copy.home.reward }} <span class="whitespace-nowrap text-[12px] text-dim to-1100:ml-1 to-600:inline to-600:ml-[5px]">sat / TH</span></label>
          <LocalizedNumberInput
            id="satoshi-reward"
            v-model="reward"
            class="no-spinner block h-[49px] w-full min-w-0 cursor-text text-ellipsis rounded-[9px] border border-[#68617c] bg-[#0f111a] px-[13px] text-[21px] font-[550] leading-[1.5] text-text tabular-nums [transition:border-color_.2s,box-shadow_.2s] hover:border-[#a18cbf] focus:border-purple focus:outline focus:outline-[3px] focus:outline-offset-0 focus:outline-[#9674f52b] motion-reduce:transition-none"
            min="0"
            max="1000000"
            step="any"
            inputmode="decimal"
            aria-describedby="market-edit-hint satoshi-reward-hint"
            @input="updateReward"
          />
          <span id="satoshi-reward-hint" class="mt-[7px] flex items-center gap-[5px] text-[12px] leading-[1.5]" :class="rewardStatus === 'live' ? 'text-green' : 'text-dim'"><span v-if="rewardStatus === 'live'" class="inline-block h-1 w-1 shrink-0 rounded-[50%] bg-green" />{{ rewardLabel }}</span>
        </div>
      </div>
    </section>

    <ReturningMiner :market="market" class="mt-6" />

    <div class="my-6 flex gap-[31px] border-b border-border to-480:mt-[19px] to-480:gap-[18px] to-360:gap-[14px]" role="tablist" :aria-label="copy.home.calculatorType" @keydown="switchTab">
      <button
        id="investment-tab"
        class="transition-control focus-ring relative flex items-center gap-[9px] border-0 bg-transparent pb-[19px] pt-[13px] text-[14px] hover:text-text to-480:gap-[7px] to-360:text-[12px]"
        :class="activeTab === 'investment' ? activeTabClass : 'text-muted'"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'investment'"
        aria-controls="investment-panel"
        :tabindex="activeTab === 'investment' ? 0 : -1"
        @click="activeTab = 'investment'"
      >
        <AppIcon name="chart" class="h-[17px] w-[17px] shrink-0 to-480:h-[15px] to-480:w-[15px]" />{{ copy.home.investmentTab }}
      </button>
      <button
        id="nft-tab"
        class="transition-control focus-ring relative flex items-center gap-[9px] border-0 bg-transparent pb-[19px] pt-[13px] text-[14px] hover:text-text to-480:gap-[7px] to-360:text-[12px]"
        :class="activeTab === 'nft' ? activeTabClass : 'text-muted'"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'nft'"
        aria-controls="nft-panel"
        :tabindex="activeTab === 'nft' ? 0 : -1"
        @click="activeTab = 'nft'"
      >
        <AppIcon name="chip" class="h-[17px] w-[17px] shrink-0 to-480:h-[15px] to-480:w-[15px]" />{{ copy.home.nftTab }}
      </button>
    </div>
    <div v-show="activeTab === 'investment'" id="investment-panel" role="tabpanel" aria-labelledby="investment-tab">
      <InvestmentCalculatorForm :btc-price="Number(btcPrice)" :reward="reward === '' ? null : reward" :market="market" />
    </div>
    <div v-show="activeTab === 'nft'" id="nft-panel" role="tabpanel" aria-labelledby="nft-tab">
      <NFTCalculatorForm :btc-price="Number(btcPrice)" :reward="reward === '' ? null : reward" :market="market" :link="minerLink" />
    </div>

    <PayoutHistory :more-link="REWARDS_PATHS[locale]" />

    <CalculationSources
      :market="market"
      :btc-price="Number(btcPrice)"
      :price-label="priceLabel"
      :price-is-payout-rate="priceStatus === 'gomining'"
      :live="marketStatus === 'live'"
    />

    <GoMiningFaq :items="faq" />

    <div class="mt-6 flex items-start gap-2.5 rounded-[10px] border border-[#242733] bg-[#13162080] px-[18px] py-[15px] to-480:p-[13px]">
      <AppIcon name="info" class="mt-0.5 h-[17px] w-[17px] shrink-0 text-dim" /><p class="text-[12px] leading-[1.7] text-dim">
        {{ copy.home.disclaimer }}
        {{ copy.home.reinvestLead }} <a :href="REINVESTMENT_PATHS[locale]" :hreflang="languageTag" class="focus-ring rounded-sm text-purple underline decoration-[#a68aff80] underline-offset-4 hover:text-text">{{ copy.home.reinvestLink }}</a>.
      </p>
    </div>
  </div>
</template>
