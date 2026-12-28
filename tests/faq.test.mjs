import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadModule } from './load-module.mjs'

const { marketSnapshot } = loadModule('data/gomining')
const { buildFaq, answerHtml, answerText, faqJsonLd, GOMINING_DOCS, TOKEN_DISCOUNT_MAX } = loadModule('data/faq')
const { LOCALES, REWARD_PROTECTION_PATHS } = loadModule('data/locales/routes')
const PAGE_URL = 'https://gmt.guru/'

// What a search engine reads from an answer's HTML: the text, with each paragraph or list item on its own line.
const stripTags = html => html
  .replace(/<\/(p|li)>(?=<(p|ul|li)>)/g, '\n')
  .replace(/<\/ul>(?=<p>)/g, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

const links = item => item.answer.flatMap(block => 'paragraph' in block ? [block.paragraph] : block.list).flat().filter(part => typeof part !== 'string')

test('the page answers the questions people search for about GoMining', () => {
  assert.equal(JSON.stringify(buildFaq(marketSnapshot).map(item => item.question)), JSON.stringify([
    'Is GoMining profitable?',
    'How is the daily reward calculated?',
    'What are the maintenance fees?',
    'What does W/TH mean?',
    'How do the discounts work?',
    'How long is the payback?',
    'Why are rewards going down?'
  ]))
})

test('the FAQPage answers say exactly what the page shows', () => {
  const items = buildFaq(marketSnapshot)
  const data = faqJsonLd(items, PAGE_URL)
  assert.equal(data['@type'], 'FAQPage')
  assert.equal(data.mainEntity.length, items.length)
  data.mainEntity.forEach((question, index) => {
    assert.equal(question['@type'], 'Question')
    assert.equal(question.name, items[index].question)
    assert.equal(question.acceptedAnswer['@type'], 'Answer')
    assert.equal(question.acceptedAnswer.text, answerHtml(items[index].answer))
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})

test('figures in the answers come from the market data and carry its date', () => {
  const items = buildFaq(marketSnapshot)
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.match(text.profitable, /September 9, 2026/)
  assert.match(text.profitable, /\$0\.0390 per TH/)
  assert.match(text['daily-reward'], new RegExp(`${marketSnapshot.rewardSatPerThDay.toFixed(2)} satoshi`))
  assert.match(text['maintenance-fees'], /\$0\.050 per kWh/)
  assert.match(text['maintenance-fees'], /\$0\.0089 per TH a day/)
  assert.match(text.payback, /\$18\.99/)
})

test('a payout below maintenance pays nothing under reward protection and never pays back', () => {
  const lean = { ...marketSnapshot, rewardUsdPerThDay: 0.02, rewardSatPerThDay: 43.5, averageRewardUsdPerThDay: 0.0342 }
  const items = buildFaq(lean)
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.match(text.profitable, /which left nothing per TH for the day/)
  assert.doesNotMatch(text.profitable, /a loss of/)
  assert.match(text.profitable, /A day whose maintenance is higher than the reward pays nothing under GoMining's reward protection, not a loss: before discounts, maintenance was \$0\.0033 more than the reward per TH\./)
  assert.match(text.profitable, /Only a miner with protection off, which needs maintenance paid in GOMINING without reinvesting, pays that difference\./)
  assert.ok(links(items[0]).some(link => link.href === GOMINING_DOCS.rewards), 'links the rewards docs')
  assert.match(text.profitable, new RegExp(`a profit of \\$0\\.0014 with the ${TOKEN_DISCOUNT_MAX}% discount`))
  assert.match(text.payback, /before discounts, it never pays back at that payout, because maintenance is higher than the reward and reward protection pays it nothing; with a 20% discount, it pays back in [\d,]+ days/)
  assert.match(text['falling-rewards'], /42% below its 365-day average of \$0\.0342/)
})

test('the English FAQ groups payback years of 1,000 or more, as the other languages do', () => {
  // 18.99 for 1 TH at a margin of $0.000001 a day: 18,990,000 days, about 52,027.4 years.
  const thin = { ...marketSnapshot, rewardUsdPerThDay: marketSnapshot.kwhPriceUsd * 24 * 12 / 1000 + marketSnapshot.serviceUsdPerThDay + 0.000001 }
  const text = answerText(buildFaq(thin).find(item => item.id === 'payback').answer)
  assert.match(text, /\(about \d{1,3}(,\d{3})+\.\d years\)/)
  assert.doesNotMatch(text, /about \d{4,}/)
})

test('answers name the token GOMINING and link only to GoMining documentation and the reward protection page', () => {
  for (const item of buildFaq(marketSnapshot)) {
    assert.doesNotMatch(answerText(item.answer), /\bGMT\b/)
    for (const link of links(item)) {
      const ownPage = item.id === 'profitable' && link.href === 'https://gmt.guru/reward-protection'
      assert.ok(ownPage || Object.values(GOMINING_DOCS).includes(link.href), `${link.href} is not a GoMining docs page`)
    }
  }
})

test('every language’s “Is GoMining profitable?” links the reward protection page at any payout', () => {
  const lean = { ...marketSnapshot, rewardUsdPerThDay: 0.02, rewardSatPerThDay: 43.5 }
  for (const [locale, path] of Object.entries(REWARD_PROTECTION_PATHS)) {
    for (const market of [marketSnapshot, lean]) {
      const profitable = buildFaq(market, locale).find(item => item.id === 'profitable')
      const link = links(profitable).find(part => part.href === `https://gmt.guru${path}`)
      assert.ok(link, `${locale} links ${path}`)
      assert.equal(link.hreflang, LOCALES[locale].tag)
      assert.match(faqJsonLd([profitable], PAGE_URL).mainEntity[0].acceptedAnswer.text, new RegExp(`href="https://gmt.guru${path}"`))
    }
  }
})

test('the German FAQ keeps the same topics and uses localized figures from the same payout', () => {
  const items = buildFaq(marketSnapshot, 'de')
  assert.equal(JSON.stringify(items.map(item => item.id)), JSON.stringify(buildFaq(marketSnapshot).map(item => item.id)))
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.match(text.profitable, /9\. September 2026/)
  assert.match(text.profitable, /0,0390\s\$ pro TH/)
  assert.match(text['maintenance-fees'], /0,050\s\$ pro kWh/)
  assert.match(text.payback, /18,99\s\$/)
  const data = faqJsonLd(items, 'https://gmt.guru/de/')
  assert.equal(data['@id'], 'https://gmt.guru/de/#faq')
  data.mainEntity.forEach((question, index) => {
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})

test('the Spanish FAQ uses the shared payout and matches the answers in its structured data', () => {
  const items = buildFaq(marketSnapshot, 'es')
  assert.equal(JSON.stringify(items.map(item => item.id)), JSON.stringify(buildFaq(marketSnapshot).map(item => item.id)))
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.equal(items[0].question, '¿Es rentable GoMining?')
  assert.match(text.profitable, /9 de septiembre de 2026/)
  assert.match(text.profitable, /0,0390\sUS\$ por TH/)
  assert.match(text['maintenance-fees'], /0,050\sUS\$ por kWh/)
  assert.match(text.payback, /18,99\sUS\$/)
  const data = faqJsonLd(items, 'https://gmt.guru/es/')
  assert.equal(data['@id'], 'https://gmt.guru/es/#faq')
  data.mainEntity.forEach((question, index) => {
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})

test('the Brazilian Portuguese FAQ shares payout figures and covers both profit and loss', () => {
  const items = buildFaq(marketSnapshot, 'pt')
  assert.equal(JSON.stringify(items.map(item => item.id)), JSON.stringify(buildFaq(marketSnapshot).map(item => item.id)))
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.equal(items[0].question, 'GoMining vale a pena?')
  assert.match(text.profitable, /9 de setembro de 2026/)
  assert.match(text.profitable, /US\$\s0,0390 por TH/)
  assert.match(text['maintenance-fees'], /US\$\s0,050 por kWh/)

  const lean = { ...marketSnapshot, rewardUsdPerThDay: 0.02 }
  const loss = Object.fromEntries(buildFaq(lean, 'pt').map(item => [item.id, answerText(item.answer)]))
  assert.match(loss.profitable, /O resultado por TH foi de zero sem desconto/)
  assert.match(loss.profitable, /proteção de recompensa da GoMining paga zero no dia em vez de um prejuízo: antes dos descontos, a manutenção superou a recompensa em US\$\s0,0033 por TH/)
  assert.match(loss.payback, /o investimento não se paga/)

  const data = faqJsonLd(items, 'https://gmt.guru/pt/')
  assert.equal(data['@id'], 'https://gmt.guru/pt/#faq')
  data.mainEntity.forEach((question, index) => {
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})

test('the French FAQ shares the payout and presents the same answers in structured data', () => {
  const items = buildFaq(marketSnapshot, 'fr')
  assert.deepEqual(Array.from(items, item => item.id), Array.from(buildFaq(marketSnapshot), item => item.id))
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.match(text.profitable, /9 septembre 2026/)
  assert.match(text.profitable, /0,0390\s\$US par TH/)
  assert.match(text['maintenance-fees'], /0,050\s\$US par kWh/)
  const data = faqJsonLd(items, 'https://gmt.guru/fr/')
  assert.equal(data['@id'], 'https://gmt.guru/fr/#faq')
  data.mainEntity.forEach((question, index) => {
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})

test('the Italian FAQ localizes shared payout figures in visible and structured answers', () => {
  const items = buildFaq(marketSnapshot, 'it')
  assert.deepEqual(Array.from(items, item => item.id), Array.from(buildFaq(marketSnapshot), item => item.id))
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.equal(items[0].question, 'Quanto si guadagna con GoMining?')
  assert.match(text.profitable, /9 settembre 2026/)
  assert.match(text.profitable, /0,0390\sUSD per TH/)
  assert.match(text['maintenance-fees'], /0,050\sUSD per kWh/)
  const lean = answerText(buildFaq({ ...marketSnapshot, rewardUsdPerThDay: 0.02 }, 'it')[0].answer)
  assert.match(lean, /era pari a zero senza sconto/)
  assert.match(lean, /la manutenzione superava la ricompensa di 0,0033\sUSD per TH/)
  const data = faqJsonLd(items, 'https://gmt.guru/it/')
  assert.equal(data['@id'], 'https://gmt.guru/it/#faq')
  data.mainEntity.forEach((question, index) => {
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})

test('the Polish FAQ uses localized market figures and the same answers in structured data', () => {
  const items = buildFaq(marketSnapshot, 'pl')
  assert.deepEqual(Array.from(items, item => item.id), Array.from(buildFaq(marketSnapshot), item => item.id))
  const text = Object.fromEntries(items.map(item => [item.id, answerText(item.answer)]))
  assert.equal(items[0].question, 'Czy GoMining się opłaca?')
  assert.match(text.profitable, /9 września 2026/)
  assert.match(text.profitable, /0,0390\sUSD za TH/)
  assert.match(text['maintenance-fees'], /0,050\sUSD za kWh/)
  const lean = answerText(buildFaq({ ...marketSnapshot, rewardUsdPerThDay: 0.02 }, 'pl')[0].answer)
  assert.match(lean, /dawało to zerową wypłatę bez zniżki/)
  assert.match(lean, /utrzymanie było o 0,0033\sUSD na TH wyższe niż nagroda/)
  const data = faqJsonLd(items, 'https://gmt.guru/pl/')
  assert.equal(data['@id'], 'https://gmt.guru/pl/#faq')
  data.mainEntity.forEach((question, index) => {
    assert.equal(stripTags(question.acceptedAnswer.text), answerText(items[index].answer))
  })
})
