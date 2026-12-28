// The questions people search for about GoMining, answered from the same market data the calculators use.
//
// One list feeds both the visible section and the FAQPage structured data, so the two cannot say different
// things: the page renders the parts as text and links, and faqJsonLd turns the same parts into the HTML
// Google accepts in an answer. Strip the tags from one and you get the other, word for word.
//
// Facts about GoMining come from its own documentation, linked from the answers. Figures come from `market`,
// so they always carry the date of the payout they describe and change whenever the page's data does.
import { localeFormats } from './locales/format'
import { buildGermanFaq } from './locales/faq-de'
import { buildSpanishFaq } from './locales/faq-es'
import { buildFrenchFaq } from './locales/faq-fr'
import { buildItalianFaq } from './locales/faq-it'
import { buildPolishFaq } from './locales/faq-pl'
import { buildPortugueseFaq } from './locales/faq-pt'
import { REWARD_PROTECTION_PATHS } from './locales/routes'
import type { Locale } from './locales/routes'
import type { MarketData } from './gomining'
import { SITE_URL } from './site'
import { estimatePaybackDays } from '~/composables/useInvest'
import { TOKEN_DISCOUNT_MAX } from '~/utils/maintenance'

export { TOKEN_DISCOUNT_MAX }

export const GOMINING_DOCS = {
  maintenance: 'https://docs.gomining.com/en/product/miners/maintenance-fees-and-discounts',
  about: 'https://docs.gomining.com/en/product/miners/about',
  efficiency: 'https://docs.gomining.com/en/product/miners/energy-efficiency',
  rewards: 'https://docs.gomining.com/en/product/miners/rewards'
}

export interface FaqLink { text: string, href: string, hreflang?: string }
export type FaqText = Array<string | FaqLink>
export type FaqBlock = { paragraph: FaqText } | { list: FaqText[] }
export interface FaqItem { id: string, question: string, answer: FaqBlock[] }

const usd = (value: number, digits: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
const whole = (value: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)
const tenths = (value: number) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)
const day = (value: string) => new Date(value).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

// "a profit of $0.0157", or "nothing" when maintenance was higher: GoMining's reward protection pays such a day
// zero rather than a loss (utils/rewardProtection.ts).
const result = (value: number) => value >= 0 ? `a profit of ${usd(value, 4)}` : 'nothing'

function payback (days: number | null) {
  if (days === null) {
    return 'it never pays back at that payout, because maintenance is higher than the reward and reward protection pays it nothing'
  }
  return `it pays back in ${whole(days)} days` + (days < 730 ? '' : ` (about ${tenths(days / 365)} years)`)
}

function faqValues (market: MarketData) {
  const efficiency = market.referenceEfficiency
  const perWatt = market.kwhPriceUsd * 24 / 1000
  const electricity = perWatt * efficiency
  const maintenance = electricity + market.serviceUsdPerThDay
  const discounted = maintenance * (1 - TOKEN_DISCOUNT_MAX / 100)
  const net = market.rewardUsdPerThDay - maintenance
  const netDiscounted = market.rewardUsdPerThDay - discounted
  const average = market.averageRewardUsdPerThDay
  const change = average > 0 && average !== market.rewardUsdPerThDay ? (market.rewardUsdPerThDay / average - 1) * 100 : 0

  const paybackDays = estimatePaybackDays(market.basePriceUsd, net)
  const discountedPaybackDays = estimatePaybackDays(market.basePriceUsd, netDiscounted)
  return { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }
}

export type FaqValues = ReturnType<typeof faqValues>

export function buildFaq (market: MarketData, locale: Locale = 'en'): FaqItem[] {
  const values = faqValues(market)
  if (locale === 'de') {
    return buildGermanFaq(market, values, localeFormats(locale), TOKEN_DISCOUNT_MAX, GOMINING_DOCS)
  }
  if (locale === 'es') {
    return buildSpanishFaq(market, values, localeFormats(locale), TOKEN_DISCOUNT_MAX, GOMINING_DOCS)
  }
  if (locale === 'pt') {
    return buildPortugueseFaq(market, values, localeFormats(locale), TOKEN_DISCOUNT_MAX, GOMINING_DOCS)
  }
  if (locale === 'fr') {
    return buildFrenchFaq(market, values, localeFormats(locale), TOKEN_DISCOUNT_MAX, GOMINING_DOCS)
  }
  if (locale === 'it') {
    return buildItalianFaq(market, values, localeFormats(locale), TOKEN_DISCOUNT_MAX, GOMINING_DOCS)
  }
  if (locale === 'pl') {
    return buildPolishFaq(market, values, localeFormats(locale), TOKEN_DISCOUNT_MAX, GOMINING_DOCS)
  }
  const date = day(market.incomeDate)
  const { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays } = values

  return [
    {
      id: 'profitable',
      question: 'Is GoMining profitable?',
      answer: [
        { paragraph: ['It depends on the Bitcoin price, the network difficulty and your discounts, and all three change every day.'] },
        {
          paragraph: [
            `On ${date}, GoMining paid ${usd(market.rewardUsdPerThDay, 4)} per TH. Maintenance for a ${efficiency} W/TH miner was ${usd(maintenance, 4)} per TH before discounts, `,
            `which left ${result(net)} per TH for the day, or ${result(netDiscounted)} with the ${TOKEN_DISCOUNT_MAX}% discount for paying in GOMINING tokens. `,
            ...(net < 0
              ? [
                  'A day whose maintenance is higher than the reward pays nothing under ',
                  { text: "GoMining's reward protection", href: GOMINING_DOCS.rewards },
                  `, not a loss: before discounts, maintenance was ${usd(-net, 4)} more than the reward per TH. Only a miner with protection off, which needs maintenance paid in GOMINING without reinvesting, pays that difference. `
                ]
              : []),
            'Under reward protection, a miner whose maintenance is higher than its reward receives nothing that day: ',
            { text: 'see why, and when yours earns again', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.en}`, hreflang: 'en' },
            '. Past payouts do not tell you future ones, so check the calculators above with your own numbers before you buy.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: 'How is the daily reward calculated?',
      answer: [
        {
          paragraph: [
            "GoMining's pool mines Bitcoin and shares each day's reward by hashrate, so a miner earns the pool's payout per TH times its TH. ",
            'Maintenance is then taken off: net reward = pool reward − (electricity + service) × (1 − discounts), as ',
            { text: "GoMining's documentation", href: GOMINING_DOCS.maintenance },
            ' puts it.'
          ]
        },
        {
          paragraph: [
            `On ${date} the payout was ${market.rewardSatPerThDay.toFixed(2)} satoshi (${usd(market.rewardUsdPerThDay, 4)}) per TH. `,
            'In Mining mode, rewards are credited once a day, roughly between 02:00 and 05:00 UTC. When the fees are larger than the reward, ',
            { text: 'the day pays zero', href: GOMINING_DOCS.rewards },
            ' rather than a negative amount.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: 'What are the maintenance fees?',
      answer: [
        {
          paragraph: [
            'Two daily fees are taken from the reward: electricity and service. Both are set in US dollars and converted at the day\'s Bitcoin rate. ',
            { text: 'GoMining explains both formulas', href: GOMINING_DOCS.about },
            '.'
          ]
        },
        {
          list: [
            [`Electricity: kWh price × 24 ÷ 1000 × W/TH × TH. GoMining charges ${usd(market.kwhPriceUsd, 3)} per kWh, which is ${usd(perWatt, 4)} per W/TH per TH a day, or ${usd(electricity, 4)} a day for 1 TH at ${efficiency} W/TH.`],
            [`Service: a flat ${usd(market.serviceUsdPerThDay, 4)} per TH a day, whatever the efficiency.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: 'What does W/TH mean?',
      answer: [
        {
          paragraph: [
            'Watts per terahash: how much power a miner draws for each TH of hashrate. The lower the number, the less electricity it uses and ',
            { text: 'the lower its electricity fee', href: GOMINING_DOCS.efficiency },
            '. ',
            `Each W/TH costs ${usd(perWatt, 4)} per TH a day, so a ${efficiency + 3} W/TH miner pays ${usd(perWatt * 3, 4)} more per TH a day than a ${efficiency} W/TH one. `,
            `${efficiency} W/TH is the best GoMining sells today. Owners can pay to improve a miner's efficiency, and the NFT calculator above shows how long each upgrade takes to pay for itself.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: 'How do the discounts work?',
      answer: [
        {
          paragraph: [
            'Discounts cut the electricity and service fees by the same percentage, and ',
            { text: 'GoMining adds them together', href: GOMINING_DOCS.maintenance },
            ':'
          ]
        },
        {
          list: [
            [`Paying maintenance in GOMINING tokens: 1% for every 18 days of fees your wallet balance and eligible locked tokens cover, up to ${TOKEN_DISCOUNT_MAX}% at 360 days.`],
            ['VIP level: up to 6% at Elite. Your level can come from mining power, veGOMINING votes or referral activity.'],
            ['The Service button in the Mining farm: 0.3% for each day in a row you press it, up to 3% after 10 days. Missing a day starts it again.'],
            ['Mining mode: an extra discount for everyone in Mining mode, outside the trial period. GoMining does not publish its size.']
          ]
        },
        { paragraph: ['Enter your total in the discount field of either calculator.'] }
      ]
    },
    {
      id: 'payback',
      question: 'How long is the payback?',
      answer: [
        {
          paragraph: [
            "Payback is the miner's price divided by what it earns each day after maintenance. ",
            `1 TH at ${efficiency} W/TH ${market.miners.some(miner => miner.power === 1) ? 'costs' : 'is estimated at'} ${usd(market.basePriceUsd, 2)}. At the payout of ${date}, before discounts, ${payback(paybackDays)}; `,
            `with a ${TOKEN_DISCOUNT_MAX}% discount, ${payback(discountedPaybackDays)}. `,
            'That assumes the Bitcoin price and the payout stay where they are, which they will not. The investment calculator above works it out for your budget.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: 'Why are rewards going down?',
      answer: [
        {
          paragraph: [
            "Mostly because Bitcoin's network difficulty keeps rising. As more mining power joins the network, each TH wins a smaller share of the blocks, and ",
            { text: 'GoMining names it as the main factor', href: GOMINING_DOCS.about },
            ' in the size of the reward. ',
            'The block reward also halves about every four years; the last halving, in April 2024, cut it from 6.25 to 3.125 BTC. ',
            'And because rewards are paid in Bitcoin while fees are set in dollars, a lower Bitcoin price leaves less after maintenance.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `On ${date}, GoMining paid ${usd(market.rewardUsdPerThDay, 4)} per TH.`
              : `On ${date}, GoMining paid ${usd(market.rewardUsdPerThDay, 4)} per TH, ${Math.abs(change).toFixed(0)}% ${change < 0 ? 'below' : 'above'} its 365-day average of ${usd(average, 4)}.`
          ]
        }
      ]
    }
  ]
}

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const textHtml = (parts: FaqText) => parts.map(part => typeof part === 'string' ? escape(part) : `<a href="${escape(part.href)}">${escape(part.text)}</a>`).join('')
const textPlain = (parts: FaqText) => parts.map(part => typeof part === 'string' ? part : part.text).join('')

// An answer as HTML, in the tags Google accepts inside FAQPage text: paragraphs, lists and links.
export const answerHtml = (answer: FaqBlock[]) => answer
  .map(block => 'paragraph' in block ? `<p>${textHtml(block.paragraph)}</p>` : `<ul>${block.list.map(item => `<li>${textHtml(item)}</li>`).join('')}</ul>`)
  .join('')

// An answer as the reader sees it, one block per line.
export const answerText = (answer: FaqBlock[]) => answer
  .map(block => 'paragraph' in block ? textPlain(block.paragraph) : block.list.map(textPlain).join('\n'))
  .join('\n')

export const faqJsonLd = (items: FaqItem[], pageUrl: string) => ({
  '@type': 'FAQPage',
  '@id': `${pageUrl}#faq`,
  url: pageUrl,
  mainEntity: items.map(item => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: answerHtml(item.answer) }
  }))
})
